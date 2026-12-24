"""mame-curator-1260 — sizing and emptying the download cache.

Contract: ``src/mame_curator/media/spec.md`` § Clearing the cache. The folder
can be one the user chose, holding their own files, so most of these tests are
about what must survive.
"""

from __future__ import annotations

import os
import sys
import time
from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import pytest
import respx

from mame_curator.media import MediaCacheError, cache_path_for, cache_size, clear_cache
from mame_curator.media.cache import fetch_with_cache
from mame_curator.media.cache_clear import STALE_PART_S
from mame_curator.media.misses import miss_marker

HASH = "ab" * 32
URL = "https://pictures.test/pacman.png"


def _put(path: Path, body: bytes = b"12345") -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(body)
    return path


def _links_or_skip(link: Path, target: Path, *, folder: bool = False) -> None:
    try:
        link.symlink_to(target, target_is_directory=folder)
    except OSError:  # Windows without the right to make links
        pytest.skip("this system cannot make symbolic links")


def test_everything_the_cache_writes_is_counted_and_deleted(tmp_path: Path) -> None:
    saved = [
        _put(cache_path_for(URL, tmp_path)),
        _put(cache_path_for("https://pictures.test/a.JPG", tmp_path)),
        _put(cache_path_for("https://api.test/summary", tmp_path)),
        _put(tmp_path / "mobygames" / f"{HASH}.json"),
    ]
    miss = _put(miss_marker(tmp_path, "pacman", "boxart"))

    size = cache_size(tmp_path)
    assert (size.files, size.bytes) == (4, 20)  # a remembered miss is no download

    cleared = clear_cache(tmp_path)
    assert (cleared.files, cleared.bytes, cleared.failed) == (4, 20, 0)
    assert not any(path.exists() for path in [*saved, miss])
    assert cache_size(tmp_path).files == 0


def test_the_users_own_files_in_the_folder_stay(tmp_path: Path) -> None:
    own = [
        _put(tmp_path / "holiday.png"),
        _put(tmp_path / f"{HASH[:-1]}.png"),  # one character short
        _put(tmp_path / f"{HASH}.txt"),
        _put(tmp_path / f"{HASH}.png.bak"),
        _put(tmp_path / f"copy of {HASH}.png"),
        _put(tmp_path / f"{HASH.upper()}.png"),  # the cache writes lower case
        _put(tmp_path / "Pictures" / f"{HASH}.png"),
        _put(tmp_path / "mobygames" / "notes.json"),
        _put(tmp_path / "misses" / "readme.txt"),
        _put(tmp_path / "snap" / "pacman.png"),
    ]
    assert cache_size(tmp_path).files == 0
    clear_cache(tmp_path)
    assert [path for path in own if not path.exists()] == []


def test_no_link_inside_the_cache_is_followed_or_deleted(tmp_path: Path) -> None:
    cache, outside = tmp_path / "cache", tmp_path / "outside"
    cache.mkdir()
    kept = _put(outside / f"{HASH}.json")
    _links_or_skip(cache / f"{HASH}.png", kept)
    _links_or_skip(cache / "mobygames", outside, folder=True)
    marker = miss_marker(outside, "pacman", "boxart")
    _put(marker)
    _links_or_skip(cache / "misses", outside / "misses", folder=True)

    assert cache_size(cache).files == 0
    clear_cache(cache)
    assert kept.exists()
    assert marker.exists()
    assert (cache / f"{HASH}.png").is_symlink()


def test_a_cache_folder_that_is_itself_a_link_is_cleared(tmp_path: Path) -> None:
    """The user's choice of folder is honoured, as the downloads honour it."""
    real, link = tmp_path / "big-drive", tmp_path / "cache"
    saved = _put(real / f"{HASH}.png")
    _links_or_skip(link, real, folder=True)
    assert clear_cache(link).files == 1
    assert not saved.exists()
    assert link.is_symlink()


def test_a_folder_named_like_a_picture_is_left_alone(tmp_path: Path) -> None:
    (tmp_path / f"{HASH}.png").mkdir()
    assert clear_cache(tmp_path) == clear_cache(tmp_path / "not-made-yet")
    assert (tmp_path / f"{HASH}.png").is_dir()


async def test_a_download_running_during_the_clear_still_saves_its_picture(
    tmp_path: Path, respx_mock: respx.MockRouter
) -> None:
    earlier = _put(tmp_path / f"{HASH}.png")

    async def body() -> AsyncIterator[bytes]:
        yield b"first half, "
        assert clear_cache(tmp_path).files == 1
        yield b"second half"

    respx_mock.get(URL).mock(return_value=httpx.Response(200, content=body()))
    async with httpx.AsyncClient() as client:
        path = await fetch_with_cache(URL, tmp_path, client=client)
    assert path is not None
    assert path.read_bytes() == b"first half, second half"
    assert not earlier.exists()


def test_a_part_file_left_by_a_crash_goes_once_it_is_old(tmp_path: Path) -> None:
    part = _put(tmp_path / f"{HASH}.png.a1b2c3_4.tmp")
    assert cache_size(tmp_path).files == 0
    old = time.time() - STALE_PART_S - 60
    os.utime(part, (old, old))
    assert clear_cache(tmp_path).files == 1
    assert not part.exists()


def test_a_file_that_will_not_go_is_counted_and_the_rest_still_go(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    stuck = _put(tmp_path / f"{HASH}.png")
    other = _put(tmp_path / f"{'cd' * 32}.png")
    unlink = Path.unlink

    def refuse(self: Path, missing_ok: bool = False) -> None:
        if self == stuck:
            raise PermissionError("in use")
        unlink(self, missing_ok=missing_ok)

    monkeypatch.setattr(Path, "unlink", refuse)
    cleared = clear_cache(tmp_path)
    assert (cleared.files, cleared.bytes, cleared.failed) == (1, 5, 1)
    assert stuck.exists()
    assert not other.exists()
    assert stuck.name in caplog.text


@pytest.mark.skipif(
    sys.platform == "win32" or (hasattr(os, "geteuid") and os.geteuid() == 0),
    reason="needs a folder this user cannot read",
)
def test_an_unreadable_folder_is_an_error_and_nothing_is_deleted(tmp_path: Path) -> None:
    saved = _put(tmp_path / f"{HASH}.png")
    locked = tmp_path / "mobygames"
    locked.mkdir()
    locked.chmod(0)
    try:
        with pytest.raises(MediaCacheError, match="mobygames"):
            cache_size(tmp_path)
        with pytest.raises(MediaCacheError):
            clear_cache(tmp_path)
    finally:
        locked.chmod(0o755)
    assert saved.exists()


def test_a_cache_folder_that_is_a_file_is_an_error(tmp_path: Path) -> None:
    with pytest.raises(MediaCacheError):
        cache_size(_put(tmp_path / "a-file"))
