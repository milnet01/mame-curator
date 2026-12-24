"""mame-curator-1300 — looking again asks the sources, not their cached "no picture".

Contract: ``src/mame_curator/media/spec.md`` § Remembered misses. ArcadeDB is the
real source over a mock transport, so its reply goes through the text cache.
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

import httpx
import pytest

from mame_curator.media import (
    ArcadeDBSource,
    MediaSourceRegistry,
    MobyGamesSource,
    SourceDisabledFlag,
    TokenBucket,
    cache_path_for,
    forget_lookups,
)
from mame_curator.media.misses import MISS_DAYS, miss_marker, resolve_image_remembered
from mame_curator.media.wikipedia_titles import candidate_titles, summary_url
from tests.media.conftest import _machine

_PICTURE = "https://pictures.test/pacman.png"


class _Upstream:
    """ArcadeDB has no picture until ``has_art``; libretro never has one."""

    def __init__(self) -> None:
        self.has_art = False

    def __call__(self, request: httpx.Request) -> httpx.Response:
        if "service_scraper" in str(request.url):
            result = [{"url_image_flyer": _PICTURE}] if self.has_art else []
            return httpx.Response(200, json={"release": len(result), "result": result})
        if str(request.url) == _PICTURE:
            return httpx.Response(200, content=b"png", headers={"content-type": "image/png"})
        return httpx.Response(404)


@pytest.fixture
def upstream() -> _Upstream:
    return _Upstream()


async def test_a_miss_that_ran_out_asks_the_source_again(
    tmp_path: Path, upstream: _Upstream
) -> None:
    async def look() -> Path | None:
        source = ArcadeDBSource(limiter=TokenBucket(rate=10.0, capacity=10), cache_dir=tmp_path)
        async with httpx.AsyncClient(transport=httpx.MockTransport(upstream)) as client:
            return await resolve_image_remembered(
                _machine(),
                "boxart",
                registry=MediaSourceRegistry(("arcadeDB",), {"arcadeDB": source}),
                cache_dir=tmp_path,
                client=client,
                settings="",
            )

    assert await look() is None
    upstream.has_art = True
    assert await look() is None  # still remembered
    old = time.time() - MISS_DAYS * 24 * 60 * 60 - 1
    os.utime(miss_marker(tmp_path, "pacman", "boxart"), (old, old))
    assert await look() is not None


def test_forget_lookups_drops_wikipedia_and_mobygames_replies(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    machine = _machine()
    monkeypatch.setenv("MOBYGAMES_API_KEY", "key")
    moby = MobyGamesSource(
        limiter=TokenBucket(rate=10.0, capacity=10),
        cache_dir=tmp_path,
        disabled_flag=SourceDisabledFlag(),
    )
    platform = {"platform_name": "Arcade", "platform_id": 143}
    search = {"games": [{"game_id": 7, "platforms": [platform]}]}
    moby._store(f"search:{machine.description}", search)
    moby._store("covers:7:143", {"cover_groups": []})
    pages = [cache_path_for(summary_url(t), tmp_path) for t in candidate_titles(machine)]
    for page in pages:
        page.write_text(json.dumps({"type": "standard"}))
    picture = cache_path_for(_PICTURE, tmp_path)
    picture.write_bytes(b"png")

    forget_lookups(tmp_path, machine)

    assert list((tmp_path / "mobygames").iterdir()) == []
    assert not any(page.exists() for page in pages)
    assert picture.exists()
