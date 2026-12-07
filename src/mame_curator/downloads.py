"""HTTP download primitive: sha256-verified, atomic, with retry and manual fallback.

The caller supplies the ``httpx.AsyncClient`` (project convention — see
``media/cache.py``) so a single client is reused across many downloads.

Contract:

- Returns the destination ``Path`` on success.
- Returns ``ManualFallback`` (sentinel) on total failure — caller surfaces the
  URL to the user for manual download.
- Atomic: streams into a ``.tmp`` sibling, checks the sha256, then renames, so
  the destination is never partially written. A body that fails the check has
  its ``.tmp`` deleted and never reaches the destination.
- Retry with exponential backoff on network errors, server errors (5xx),
  408 and 429; a ``Retry-After`` in seconds replaces the back-off, capped at
  ``RETRY_AFTER_CAP_SECONDS``.
  Any other client error (4xx, such as a 404) or a checksum mismatch does NOT retry
  the same URL, since asking again will not change the answer, but DOES try
  the next mirror. A digest is compared without regard to case.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import logging
import os
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import httpx

from mame_curator._atomic import fsync_parent_dir, replace_retrying
from mame_curator._http import ALLOWED_URL_SCHEMES, BodyTooLarge, refused_scheme, stream_capped

logger = logging.getLogger(__name__)


class DownloadError(Exception):
    """Base class for download failures."""


class InvalidUrlError(DownloadError):
    """FP20-F: URL scheme is not in the http/https allowlist."""


def _check_scheme(u: str) -> None:
    scheme = refused_scheme(u)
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


def _retry_after(response: httpx.Response) -> float | None:
    """``Retry-After`` in seconds, capped; None for an HTTP date or nonsense."""
    try:
        seconds = float(int(response.headers.get("Retry-After", "")))
    except ValueError:
        return None
    return min(seconds, RETRY_AFTER_CAP_SECONDS) if seconds >= 0 else None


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
    expected = sha256.lower() if sha256 is not None else None
    # FP20-F: validate every URL up-front so a poisoned mirror can't
    # trigger a transport-level attack on fallback.
    for u in urls_to_try:
        _check_scheme(u)

    last_error = ""

    # FP27 B3 (closing-review cluster R1): `tmp` is bound once outside
    # the attempt loop so every cleanup path can reach it (including a
    # flush/fsync OSError that escapes the streaming `try`). dest is
    # required + stable across attempts, so the `.tmp` sibling path
    # is the same for every retry.
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".tmp")
    for u in urls_to_try:
        wait: float | None = None
        for attempt in range(max_attempts):
            if attempt > 0:
                await asyncio.sleep(wait if wait is not None else 2 ** (attempt - 1))
                wait = None
            try:
                # FP21-P: stream-mode request so we can enforce the
                # byte cap incrementally and avoid buffering oversized
                # bodies in memory.
                async with client.stream("GET", u) as response:
                    response.raise_for_status()
                    declared = response.headers.get("Content-Length")
                    if declared is not None:
                        try:
                            if int(declared) > max_bytes:
                                last_error = (
                                    f"BodyTooLarge: {u}: Content-Length "
                                    f"{declared} exceeds cap {max_bytes}"
                                )
                                logger.warning("downloads: %s", last_error)
                                break  # next mirror; same URL won't shrink
                        except ValueError:
                            pass  # malformed header; fall through to streaming cap
                    # FP27 B3: stream chunks straight into the `.tmp`
                    # sibling instead of buffering into RAM. Sha256 is
                    # verified incrementally as bytes flow past.
                    hasher = hashlib.sha256() if sha256 is not None else None
                    try:
                        with tmp.open("wb") as tmp_handle:
                            await stream_capped(
                                response, tmp_handle, url=u, max_bytes=max_bytes, hasher=hasher
                            )
                            tmp_handle.flush()
                            os.fsync(tmp_handle.fileno())
                    except BodyTooLarge as e:
                        last_error = str(e)
                        logger.warning("downloads: %s", last_error)
                        with contextlib.suppress(OSError):
                            tmp.unlink(missing_ok=True)
                        break  # next mirror
            except (httpx.HTTPError, OSError) as e:
                # FP27 B3 cluster R1: include OSError so a flush/fsync
                # failure on the streaming-write success path is caught
                # here too — without this, a partial `.tmp` outlived
                # the failure and orphaned on disk.
                last_error = f"{type(e).__name__}: {e}"
                logger.warning(
                    "downloads: attempt %d/%d for %s failed: %s",
                    attempt + 1,
                    max_attempts,
                    u,
                    last_error,
                )
                # Clean up any partial .tmp from this attempt so the
                # next attempt doesn't see a stale sibling.
                with contextlib.suppress(OSError):
                    tmp.unlink(missing_ok=True)
                if isinstance(e, httpx.HTTPStatusError) and e.response.status_code < 500:
                    if e.response.status_code in _RETRYABLE_CLIENT_ERRORS:
                        wait = _retry_after(e.response)
                        continue
                    # mame-curator-1250 CR-03-11b: a 4xx such as a 404 will
                    # answer the same again, so try the next mirror.
                    break
                continue

            if expected is not None and hasher is not None:
                actual = hasher.hexdigest()
                if actual != expected:
                    last_error = f"ChecksumMismatch: {u}: expected {expected}, got {actual}"
                    logger.warning("downloads: %s", last_error)
                    with contextlib.suppress(OSError):
                        tmp.unlink(missing_ok=True)
                    # Server is serving wrong content; same URL won't fix it.
                    break

            try:
                replace_retrying(tmp, dest)
            except OSError as e:
                # CR-03-11c: the caller is promised a path or a ManualFallback.
                last_error = f"{type(e).__name__}: {e}"
                logger.warning("downloads: could not move %s into place: %s", dest, last_error)
                with contextlib.suppress(OSError):
                    tmp.unlink(missing_ok=True)
                return ManualFallback(url=url, reason=last_error)
            fsync_parent_dir(dest)
            return dest

    return ManualFallback(url=url, reason=last_error or "no attempts made")
