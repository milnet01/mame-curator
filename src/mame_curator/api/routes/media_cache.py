"""mame-curator-1260 — the download cache's size, and the button that empties it.

What counts as the app's own file is ``media/cache_clear.py``'s to decide.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from mame_curator.api.errors import MediaCacheUnreadableError
from mame_curator.api.routes._deps import get_world
from mame_curator.api.schemas import MediaCacheCleared, MediaCacheUsage
from mame_curator.api.state import WorldState
from mame_curator.media import MediaCacheError, cache_size, clear_cache

router = APIRouter()


# Both are plain ``def`` on purpose: FastAPI runs those in a worker thread, so
# a cache of many thousand files never holds up the event loop.


@router.get("/api/media/cache", response_model=MediaCacheUsage)
def media_cache_usage(world: WorldState = Depends(get_world)) -> MediaCacheUsage:
    """How many files the app has downloaded, their size, and where they are."""
    cache_dir = world.config.media.cache_dir
    try:
        size = cache_size(cache_dir)
    except MediaCacheError as exc:
        raise MediaCacheUnreadableError(str(exc)) from exc
    return MediaCacheUsage(folder=str(cache_dir.absolute()), files=size.files, bytes=size.bytes)


@router.delete("/api/media/cache", response_model=MediaCacheCleared)
def media_cache_clear(world: WorldState = Depends(get_world)) -> MediaCacheCleared:
    """Delete the app's own downloaded files; everything else stays."""
    try:
        cleared = clear_cache(world.config.media.cache_dir)
    except MediaCacheError as exc:
        raise MediaCacheUnreadableError(str(exc)) from exc
    return MediaCacheCleared(files=cleared.files, bytes=cleared.bytes, failed=cleared.failed)
