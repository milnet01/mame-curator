"""HTTP download primitive: sha256-verified, atomic, with retry and manual fallback.

The caller supplies the ``httpx.AsyncClient`` (project convention — see
``media/cache.py``) so a single client is reused across many downloads.

Contract:

- Returns the destination ``Path`` on success.
- Returns ``ManualFallback`` (sentinel) on total failure — caller surfaces the
  URL to the user for manual download.
- Atomic: streams into a uniquely named ``.tmp`` sibling, checks the sha256,
  then renames, so the destination is never partially written. The ``.tmp`` is
  deleted on every other way out; one a killed process left is deleted by the
  next download of the same destination a day or more later.
- Retry with exponential backoff on network errors, server errors (5xx),
  408 and 429; a ``Retry-After`` in seconds replaces the back-off, capped at
  ``RETRY_AFTER_CAP_SECONDS``.
  Any other client error (4xx, such as a 404) or a checksum mismatch does NOT retry
  the same URL, since asking again will not change the answer, but DOES try
  the next mirror, as a malformed URL does. A digest is compared without
  regard to case.
- An error from this disk, such as a full one, is a total failure at once.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import logging
import os
import re
import secrets
import ssl
import stat
import time
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import httpx

from mame_curator._atomic import fsync_file, fsync_parent_dir, replace_retrying
from mame_curator._http import ALLOWED_URL_SCHEMES, BodyTooLarge, refused_scheme, stream_capped

logger = logging.getLogger(__name__)


class DownloadError(Exception):
    """Base class for download failures."""


class InvalidUrlError(DownloadError):
    """FP20-F: URL scheme is not in the http/https allowlist."""


def _check_scheme(u: str) -> None:
    try:
        scheme = refused_scheme(u)
    except ValueError as exc:  # urlparse on, say, an unclosed `[`
        raise InvalidUrlError(f"download(): not a valid URL ({exc}): {u!r}") from exc
    if scheme is not None:
        raise InvalidUrlError(
            f"download(): URL scheme {scheme!r} not allowed (expected one of "
            f"{sorted(ALLOWED_URL_SCHEMES)}): {u!r}"
        )


@dataclass(frozen=True)
class ManualFallback:
    """All retries exhausted. Caller surfaces ``url`` to the user."""

    url: str
    reason: str


# FP21-P: cap on download body size. Today's INI sources are < 1 MB; a
# future listxml (~50 MB) needs streaming + a cap to prevent runaway
# responses from a misbehaving mirror from blowing up worker memory.
# 100 MB is generous for our use cases (DAT files, listxml, INIs) while
# still defending against gigabyte-scale exfiltration attacks.
DEFAULT_MAX_BYTES = 100 * 1024 * 1024

# RFC 9110 § 15.5.9 and RFC 6585 § 4: a timeout or a rate limit passes, so
# asking again is worth it, unlike any other 4xx.
_RETRYABLE_CLIENT_ERRORS = frozenset({408, 429})
# A server asking for longer does not hold an INI refresh hostage.
RETRY_AFTER_CAP_SECONDS = 60.0
# A temporary file untouched for this long belongs to a download that was killed.
_TMP_STALE_S = 24 * 3600.0


def _retry_after(response: httpx.Response) -> float | None:
    """``Retry-After`` in seconds, capped; None for an HTTP date or nonsense."""
    try:
        seconds = float(int(response.headers.get("Retry-After", "")))
    except ValueError:
        return None
    return min(seconds, RETRY_AFTER_CAP_SECONDS) if seconds >= 0 else None


def remove_stale_tmps(folder: Path, name_of_ours: re.Pattern[str]) -> None:
    """Delete the temporary files that killed downloads left in ``folder``.

    Only a file whose whole name matches and that is untouched for a day, so a
    download in progress stays. A failure is logged and the caller goes on.
    """
    cutoff = time.time() - _TMP_STALE_S
    try:
        names = [n for n in os.listdir(folder) if name_of_ours.fullmatch(n)]
    except OSError as exc:
        logger.warning("downloads: cannot look for old temporary files: %s", exc)
        return
    for name in names:
        tmp = folder / name
        try:
            st = tmp.lstat()
            if stat.S_ISREG(st.st_mode) and st.st_mtime < cutoff:
                tmp.unlink()
        except OSError as exc:
            logger.warning("downloads: cannot remove an old temporary file: %s", exc)


async def download(
    *,
    url: str,
    dest: Path,
    client: httpx.AsyncClient,
    sha256: str | None = None,
    mirrors: Sequence[str] = (),
    max_attempts: int = 4,
    max_bytes: int = DEFAULT_MAX_BYTES,
) -> Path | ManualFallback:
    """Download ``url`` to ``dest`` atomically.

    Verifies sha256 if given. Retries each URL with exponential backoff
    (1s, 2s, 4s before retries 1/2/3) up to ``max_attempts`` per URL. On a
    client error (4xx) other than 408 or 429, or a checksum mismatch, falls
    through to the next mirror immediately.

    FP21-P: body bytes are streamed and summed against ``max_bytes``;
    the request is aborted if the running total exceeds the cap. The
    Content-Length header (when present) is also pre-checked so an
    obviously oversized download fails fast without consuming bandwidth.

    Returns the dest ``Path`` on success or ``ManualFallback`` on total
    failure. The caller-supplied ``AsyncClient`` is reused; lifecycle is
    the caller's responsibility.
    """
    urls_to_try = [url, *mirrors]
    # FP20-F: validate every URL up-front so a poisoned mirror can't
    # trigger a transport-level attack on fallback.
    for u in urls_to_try:
        _check_scheme(u)

    dest.parent.mkdir(parents=True, exist_ok=True)
    # The name used below, or `.tmp` alone as up to v1.5.1.
    ours = re.compile(re.escape(dest.name) + r"(\.[0-9a-f]{16})?\.tmp")
    remove_stale_tmps(dest.parent, ours)
    # Unique, so two downloads of one file cannot write into each other's
    # (mame-curator-1291). Named by hand: `mkstemp` would leave it 0o600.
    tmp = dest.with_name(f"{dest.name}.{secrets.token_hex(8)}.tmp")
    try:
        return await _first_that_works(
            urls_to_try,
            tmp=tmp,
            dest=dest,
            client=client,
            expected=sha256.lower() if sha256 is not None else None,
            max_attempts=max_attempts,
            max_bytes=max_bytes,
        )
    finally:
        # Every way out, Ctrl-C included: no later run reuses this name.
        with contextlib.suppress(OSError):
            tmp.unlink(missing_ok=True)


async def _first_that_works(
    urls: Sequence[str],
    *,
    tmp: Path,
    dest: Path,
    client: httpx.AsyncClient,
    expected: str | None,
    max_attempts: int,
    max_bytes: int,
) -> Path | ManualFallback:
    """Try each URL in turn through ``tmp``, which the caller removes."""
    last_error = "no attempts made"
    for u in urls:
        wait: float | None = None
        for attempt in range(max_attempts):
            if attempt > 0:
                await asyncio.sleep(wait if wait is not None else 2 ** (attempt - 1))
                wait = None
            hasher = hashlib.sha256()
            try:
                await _fetch(client, u, tmp, max_bytes=max_bytes, hasher=hasher)
                if expected is None or hasher.hexdigest() == expected:
                    replace_retrying(tmp, dest)
                    fsync_parent_dir(dest)
                    return dest
            except BodyTooLarge as e:
                last_error = str(e)
                logger.warning("downloads: %s", last_error)
                break  # next mirror; the same URL won't shrink
            except (httpx.HTTPError, httpx.InvalidURL, ssl.SSLError, ConnectionError) as e:
                # The last two are OSErrors, but a dropped connection's: httpx
                # does not wrap every one. They must come before OSError.
                last_error = f"{type(e).__name__}: {e}"
                logger.warning(
                    "downloads: attempt %d/%d for %s failed: %s",
                    attempt + 1,
                    max_attempts,
                    u,
                    last_error,
                )
                if isinstance(e, httpx.InvalidURL):
                    break
                if isinstance(e, httpx.HTTPStatusError) and e.response.status_code < 500:
                    if e.response.status_code not in _RETRYABLE_CLIENT_ERRORS:
                        # mame-curator-1250 CR-03-11b: a 4xx such as a 404 will
                        # answer the same again, so try the next mirror.
                        break
                    wait = _retry_after(e.response)
            except OSError as e:
                # This disk: asking again, or a mirror, cannot help
                # (mame-curator-1291).
                last_error = f"{type(e).__name__}: {e}"
                logger.warning("downloads: could not save %s: %s", dest, last_error)
                return ManualFallback(url=urls[0], reason=last_error)
            else:
                last_error = f"ChecksumMismatch: {u}: expected {expected}, got {hasher.hexdigest()}"
                logger.warning("downloads: %s", last_error)
                break  # Server is serving wrong content; same URL won't fix it.

    return ManualFallback(url=urls[0], reason=last_error)


async def _fetch(
    client: httpx.AsyncClient, url: str, tmp: Path, *, max_bytes: int, hasher: hashlib._Hash
) -> None:
    """Stream ``url``'s body into ``tmp``, on disk when this returns.

    Raises ``BodyTooLarge`` before reading a body whose Content-Length is over
    ``max_bytes``, and while reading one that grows past it.
    """
    async with client.stream("GET", url) as response:
        response.raise_for_status()
        declared = response.headers.get("Content-Length")
        # A malformed header is left to the cap on the body itself.
        with contextlib.suppress(ValueError):
            if declared is not None and int(declared) > max_bytes:
                raise BodyTooLarge(
                    f"BodyTooLarge: {url}: Content-Length {declared} exceeds cap {max_bytes}"
                )
        with tmp.open("wb") as tmp_handle:
            await stream_capped(response, tmp_handle, url=url, max_bytes=max_bytes, hasher=hasher)
            tmp_handle.flush()
            fsync_file(tmp_handle.fileno())
