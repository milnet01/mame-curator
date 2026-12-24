"""mame-curator-1260 — GET and DELETE /api/media/cache.

Contract: ``src/mame_curator/api/spec.md`` § Media proxy.
"""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Any

import pytest

from mame_curator.api.routes import media_cache as media_cache_routes
from mame_curator.media import CacheCleared, CacheSize

HASH = "ab" * 32


def test_the_size_names_the_configured_folder(client: Any, media_cache_dir: Path) -> None:
    (media_cache_dir / f"{HASH}.png").write_bytes(b"12345")
    reply = client.get("/api/media/cache")
    assert reply.status_code == 200
    assert reply.json() == {"folder": str(media_cache_dir), "files": 1, "bytes": 5}


def test_a_clear_deletes_only_downloads_and_keeps_every_choice(
    client: Any, media_cache_dir: Path, config_file: Path
) -> None:
    saved = client.put("/api/games/pacman/picture", json={"source": "libretro", "kind": "title"})
    assert saved.status_code == 200, saved.text
    data = config_file.parent
    before = {p: p.read_bytes() for p in data.rglob("*") if p.is_file()}
    picture = media_cache_dir / f"{HASH}.png"
    picture.write_bytes(b"12345")

    reply = client.delete("/api/media/cache")
    assert reply.status_code == 200
    assert reply.json() == {"files": 1, "bytes": 5, "failed": 0}
    assert not picture.exists()
    assert {p: p.read_bytes() for p in data.rglob("*") if p.is_file()} == before
    assert client.get("/api/media/cache").json()["files"] == 0


def test_an_unreadable_folder_is_said_plainly(client: Any, media_cache_dir: Path) -> None:
    media_cache_dir.rmdir()
    media_cache_dir.write_bytes(b"a file, not a folder")
    for reply in (client.get("/api/media/cache"), client.delete("/api/media/cache")):
        assert reply.status_code == 502
        assert reply.json()["code"] == "media_cache_unreadable"


def test_neither_runs_on_the_event_loop(client: Any, monkeypatch: pytest.MonkeyPatch) -> None:
    """A folder of many thousand pictures must not hold up the other requests."""
    ran_on: list[int] = []

    def size(_: Path) -> CacheSize:
        ran_on.append(threading.get_ident())
        return CacheSize(files=0, bytes=0)

    def clear(_: Path) -> CacheCleared:
        ran_on.append(threading.get_ident())
        return CacheCleared(files=0, bytes=0, failed=0)

    monkeypatch.setattr(media_cache_routes, "cache_size", size)
    monkeypatch.setattr(media_cache_routes, "clear_cache", clear)

    async def loop_thread() -> int:
        return threading.get_ident()

    client.get("/api/media/cache")
    client.delete("/api/media/cache")
    assert len(ran_on) == 2
    assert client.portal.call(loop_thread) not in ran_on
