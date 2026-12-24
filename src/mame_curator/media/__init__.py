"""Media subsystem — libretro-thumbnails URL builder and lazy-fetch disk cache.

Public surface per ``docs/specs/P05-media.md`` + ``docs/specs/P10-media-coverage.md``:

P05 (image cache):

- ``escape_libretro`` — apply the libretro-thumbnails filename escape rule.
- ``urls_for`` — build boxart / title / snap URLs for a ``Machine``.
- ``MediaUrls`` — frozen Pydantic model holding the three URLs.
- ``fetch_with_cache`` — async download-or-hit-cache helper.
- ``cache_path_for`` — pure helper exposing the sha256 → path mapping.
- ``refuse_private_hosts`` — request hook keeping fetches off local and
  private addresses (mame-curator-1225).
- ``MediaError`` / ``MediaFetchError`` — exception hierarchy.

P10 chunk 1 (foundations for the source-chain expansion):

- ``TokenBucket`` — per-source rate limiter; injectable clock.
- ``MediaRateLimited`` — typed exception sources raise on empty bucket.
- ``fetch_text_with_cache`` — text/JSON sibling of ``fetch_with_cache``.
- ``DEFAULT_TEXT_MAX_BYTES`` — public cap (256 KiB) callers may override.

P10 chunk 2 (source protocol + libretro carried under it):

- ``Kind`` — the source-chain kind literal ("boxart" | "title" | "snap").
- ``MediaSource`` — Protocol every source implements (runtime_checkable).
- ``LibretroSource`` — P05 baseline, re-homed under the new shape.

P10 chunk 3b (progettoSnaps local-pack source):

- ``ProgettoSnapsSource`` — file:// source for snap kind only; reads
  ``data/snaps/snap/<name>.png`` produced by ``mame-curator
  refresh-snaps``.

P10 chunk 4 (ArcadeDB JSON scraper):

- ``ArcadeDBSource`` — two-step lookup against ArcadeDB's scraper
  endpoint; parse-before-trust JSON handling; per-source token bucket.

P10 chunk 5 (Wikipedia REST summary, image-only):

- ``WikipediaImageSource`` — REST summary endpoint, boxart kind only;
  title canonicalisation drops trailing parenthesised qualifier.
- ``_build_user_agent`` — descriptive UA string the lifespan client sends
  per Wikipedia's API:Etiquette guidance (``mame-curator/{VERSION}
  (+https://github.com/milnet01/mame-curator)``). Underscore-prefixed
  because it's an implementation helper, not a stable consumer API —
  callers should let the lifespan client own the header.

P10 chunk 6 (MobyGames key-handling — lives in ``mobygames.py``):

- ``MobyGamesSource`` — port-cover source, boxart only; resolves an API key
  (env var / mode-0600 dotfile), self-disables when no key resolves, and
  flips a process-wide disabled flag on a 401/403. It looks a cover up by
  title for the Arcade platform (``media/spec.md`` § MobyGames cover lookup).
- ``SourceDisabledFlag`` — injectable holder for a source's process-wide
  runtime-disabled reason (survives per-request source re-creation while
  keeping ``media/`` free of any ``api/`` import).

P10 chunk 7 (registry + orchestrator):

- ``MediaSourceRegistry`` — orders + filters configured sources into a
  per-kind fallback chain (lives in ``sources.py``).
- ``resolve_image`` — the orchestrator: walks the chain, serves the first
  hit, handles the ``file://`` short-circuit for the local snap pack.
- ``build_registry`` — composition root that constructs the configured
  sources from one ``SourceDeps`` (the app-state limiters, disabled flag and
  folders). Both live in ``resolve.py``.

P10 chunk 8 (Wikipedia flavor-text endpoint):

- ``WikipediaExtract`` — frozen wire model (title / extract / url / license)
  for the Alternatives-drawer "About" paragraph.
- ``resolve_wikipedia_extract`` — fetches + parses the Wikipedia REST summary
  (shared cache slot + rate-limit bucket with ``WikipediaImageSource``).
  Both live in ``wikipedia.py``.

mame-curator-1146 (the picture choice — lives in ``candidates.py``):

- ``resolve_pair`` — one source's picture for one kind.
- ``resolve_image_found`` — ``resolve_image`` naming the source that answered.
- ``list_candidates`` — every picture the chain holds, for the picture guide.
- ``LIMITED_SOURCES`` — the sources with a rate limit.
- ``Found`` / ``CandidateList`` — what those return.

mame-curator-1143 (remembered misses — lives in ``misses.py``):

- ``resolve_image_remembered`` — ``resolve_image``, but a game with no
  picture is not asked again for ``MISS_DAYS``.
- ``forget_lookups`` — drop the sources' cached replies about a game.
- ``forget_misses`` — drop a game's remembered misses at once.

mame-curator-1260 (the cache's size — lives in ``cache_clear.py``):

- ``cache_size`` / ``clear_cache`` — measure and empty the download cache,
  touching only files the cache itself named.
- ``CacheSize`` / ``CacheCleared`` / ``MediaCacheError`` — what those return
  and raise.
"""

from __future__ import annotations

from mame_curator.media.cache import (
    MediaError,
    MediaFetchError,
    cache_path_for,
    fetch_with_cache,
    refuse_private_hosts,
)
from mame_curator.media.cache_clear import (
    CacheCleared,
    CacheSize,
    MediaCacheError,
    cache_size,
    clear_cache,
)
from mame_curator.media.cache_text import (
    DEFAULT_TEXT_MAX_BYTES,
    fetch_text_with_cache,
)
from mame_curator.media.candidates import (
    LIMITED_SOURCES,
    CandidateList,
    Found,
    file_digest,
    list_candidates,
    resolve_image_found,
    resolve_pair,
)
from mame_curator.media.local_folders import EsdeSource, RetroArchThumbnailsSource
from mame_curator.media.misses import (
    MISS_DAYS,
    forget_lookups,
    forget_misses,
    resolve_image_remembered,
)
from mame_curator.media.mobygames import (
    MobyGamesSource,
    SourceDisabledFlag,
    mobygames_key_path,
)
from mame_curator.media.rate_limit import MediaRateLimited, TokenBucket
from mame_curator.media.resolve import (
    SourceDeps,
    build_all_sources,
    build_registry,
    resolve_image,
)
from mame_curator.media.sources import (
    ArcadeDBSource,
    Kind,
    LibretroSource,
    MediaSource,
    MediaSourceRegistry,
    ProgettoSnapsSource,
)
from mame_curator.media.urls import MediaUrls, escape_libretro, urls_for
from mame_curator.media.wikipedia import WikipediaExtract, resolve_wikipedia_extract
from mame_curator.media.wikipedia_image import WikipediaImageSource


def _build_user_agent() -> str:
    """Return the User-Agent string the media client identifies as.

    Per Wikipedia's API:Etiquette: include the project name, version,
    and a contact URL. Single source of truth so both the lifespan
    constructor and any future test that pins the UA shape agree.
    """
    from mame_curator import __version__

    return f"mame-curator/{__version__} (+https://github.com/milnet01/mame-curator)"


__all__ = [
    "DEFAULT_TEXT_MAX_BYTES",
    "LIMITED_SOURCES",
    "MISS_DAYS",
    "ArcadeDBSource",
    "CacheCleared",
    "CacheSize",
    "CandidateList",
    "EsdeSource",
    "Found",
    "Kind",
    "LibretroSource",
    "MediaCacheError",
    "MediaError",
    "MediaFetchError",
    "MediaRateLimited",
    "MediaSource",
    "MediaSourceRegistry",
    "MediaUrls",
    "MobyGamesSource",
    "ProgettoSnapsSource",
    "RetroArchThumbnailsSource",
    "SourceDeps",
    "SourceDisabledFlag",
    "TokenBucket",
    "WikipediaExtract",
    "WikipediaImageSource",
    "_build_user_agent",
    "build_all_sources",
    "build_registry",
    "cache_path_for",
    "cache_size",
    "clear_cache",
    "escape_libretro",
    "fetch_text_with_cache",
    "fetch_with_cache",
    "file_digest",
    "forget_lookups",
    "forget_misses",
    "list_candidates",
    "mobygames_key_path",
    "refuse_private_hosts",
    "resolve_image",
    "resolve_image_found",
    "resolve_image_remembered",
    "resolve_pair",
    "resolve_wikipedia_extract",
    "urls_for",
]
