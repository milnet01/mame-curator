"""The http/https scheme guard and the size-capped body stream.

Shared by ``downloads.py`` and the media caches (``media/cache.py``,
``media/cache_text.py``), so the URL rule and the byte cap are written once.
Each caller raises its own error type from these answers.
"""

from __future__ import annotations

import asyncio
import hashlib
from typing import BinaryIO
from urllib.parse import urlparse

import httpx

# FP20-F: everything else (file, data, ftp, javascript, gopher, …) is refused
# before any request. A ``file://`` URL could otherwise read local files, and a
# ``data:`` URL could inject an arbitrary body.
ALLOWED_URL_SCHEMES = frozenset({"http", "https"})

_CHUNK_BYTES = 64 * 1024


class BodyTooLarge(Exception):
    """A body grew past its byte cap; the message names the URL and the cap."""


class BodyTooSlow(Exception):
    """A body took longer than its deadline; the message names the URL and the limit."""


def refused_scheme(url: str) -> str | None:
    """``url``'s scheme when it is not http or https, else ``None``."""
    scheme = urlparse(url).scheme
    return None if scheme in ALLOWED_URL_SCHEMES else scheme


async def stream_capped(
    response: httpx.Response,
    out: BinaryIO,
    *,
    url: str,
    max_bytes: int,
    hasher: hashlib._Hash | None = None,
    deadline_s: float | None = None,
) -> int:
    """Write ``response``'s body to ``out`` and return its size in bytes.

    Raises ``BodyTooLarge`` as soon as the running total passes
    ``max_bytes``, so an oversized body is never held in memory whole.
    ``hasher``, when given, is fed every chunk written. ``deadline_s``, when
    given, raises ``BodyTooSlow`` once the body has taken longer than that, so
    a server sending a byte now and then cannot hold the request open.
    """
    total = 0
    try:
        async with asyncio.timeout(deadline_s):
            async for chunk in response.aiter_bytes(chunk_size=_CHUNK_BYTES):
                total += len(chunk)
                if total > max_bytes:
                    raise BodyTooLarge(
                        f"BodyTooLarge: {url}: streamed {total} bytes exceeds cap {max_bytes}"
                    )
                out.write(chunk)
                if hasher is not None:
                    hasher.update(chunk)
    except TimeoutError as exc:
        raise BodyTooSlow(f"BodyTooSlow: {url}: body took longer than {deadline_s:g} s") from exc
    return total
