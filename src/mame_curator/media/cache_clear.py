"""mame-curator-1260 — how big the download cache is, and emptying it.

The user can point ``media.cache_dir`` at any folder, one holding their own
files included. So nothing here deletes a folder or follows a link inside the
cache: only files named the way the cache names them, in the places the cache
puts them, are counted or deleted. Contract: ``media/spec.md`` § Clearing the
cache. Both functions read the disk, so call them off the event loop.
"""

from __future__ import annotations

import logging
import re
import stat
import time
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import get_args

from mame_curator.media.cache import _PICTURE_SUFFIXES, MediaError
from mame_curator.media.sources import Kind

logger = logging.getLogger(__name__)

# A part-written download older than this was left by a crash. A younger one may
# belong to a download still running, which ends well inside this
# (``cache.DOWNLOAD_DEADLINE_S``), so it is left alone.
STALE_PART_S = 60 * 60

_PART = r"(?P<part>\.[a-z0-9_]{8}\.tmp)?"  # ``tempfile``'s own naming


def _named(suffix: str) -> re.Pattern[str]:
    return re.compile(rf"[0-9a-f]{{64}}{suffix}{_PART}")


_PICTURE = "|".join(re.escape(suffix) for suffix in sorted(_PICTURE_SUFFIXES))
_DOWNLOADS = (
    ((), _named(rf"(?i:{_PICTURE})?")),  # ``cache.cache_path_for``
    (("mobygames",), _named(r"\.json")),
)
_MISSES = tuple((("misses", kind), _named(r"\.miss")) for kind in get_args(Kind))


class MediaCacheError(MediaError):
    """The cache folder is there but cannot be read."""


@dataclass(frozen=True)
class CacheSize:
    """Downloaded files and their total size in bytes."""

    files: int
    bytes: int


@dataclass(frozen=True)
class CacheCleared:
    """What a clear deleted, and how many downloaded files would not go."""

    files: int
    bytes: int
    failed: int


def cache_size(cache_dir: Path) -> CacheSize:
    """Count the downloaded files; a folder not made yet holds none."""
    sizes = [size for _path, size in _saved(cache_dir, _DOWNLOADS)]
    return CacheSize(files=len(sizes), bytes=sum(sizes))


def clear_cache(cache_dir: Path) -> CacheCleared:
    """Delete the downloaded files and the remembered misses; keep all else.

    Everything is listed before anything is deleted, so a folder that cannot be
    read raises ``MediaCacheError`` with nothing gone. The folders stay, so a
    download running now can still save its file.
    """
    downloads = list(_saved(cache_dir, _DOWNLOADS))
    misses = list(_saved(cache_dir, _MISSES))
    deleted = [size for path, size in downloads if _delete(path)]
    for path, _size in misses:
        _delete(path)
    return CacheCleared(
        files=len(deleted), bytes=sum(deleted), failed=len(downloads) - len(deleted)
    )


def _delete(path: Path) -> bool:
    try:
        path.unlink(missing_ok=True)
    except OSError as exc:  # read-only, or open in another program on Windows
        logger.warning("media: could not delete %s: %s", path, exc)
        return False
    return True


def _saved(
    cache_dir: Path, places: tuple[tuple[tuple[str, ...], re.Pattern[str]], ...]
) -> Iterator[tuple[Path, int]]:
    """Each file the cache wrote in ``places``, with its size."""
    for parts, name in places:
        folder = cache_dir
        linked = False
        for part in parts:
            folder = folder / part
            # The cache makes real folders, so a link here leads somewhere else.
            linked = linked or folder.is_symlink() or folder.is_junction()
        if linked:
            continue
        try:
            for path in folder.iterdir():
                size = _own_size(path, name)
                if size is not None:
                    yield path, size
        except FileNotFoundError:
            continue
        except OSError as exc:
            raise MediaCacheError(f"cannot read the picture cache {folder}: {exc}") from exc


def _own_size(path: Path, name: re.Pattern[str]) -> int | None:
    """The size of a real file the cache named; None for anything else."""
    match = name.fullmatch(path.name)
    if match is None:
        return None
    try:
        info = path.lstat()
    except FileNotFoundError:  # replaced or deleted since it was listed
        return None
    if not stat.S_ISREG(info.st_mode):
        return None
    if match["part"] is not None and time.time() - info.st_mtime < STALE_PART_S:
        return None
    return info.st_size
