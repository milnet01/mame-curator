"""mame-curator-1276: the file-saving helper findings from the 2026-11-30 review.

RC30-02-1 a failed fsync no longer lets a damaged file replace a good one;
RC30-02-2 a briefly locked file on Windows is retried; RC30-02-3 a symlink
loop raises OSError on every Python; RC30-02-4 a picture download has an
overall time limit; RC30-04-7 the MobyGames cache is written atomically.
"""

from __future__ import annotations

import asyncio
import errno
import os
import sys
import time
from collections.abc import AsyncIterator, Callable
from pathlib import Path

import httpx
import pytest
import respx

from mame_curator._atomic import atomic_write_bytes, replace_keeping_links
from mame_curator.media import MediaFetchError, MobyGamesSource, SourceDisabledFlag
from mame_curator.media.cache import download_into
from tests.media.conftest import _make_unbounded_limiter


def _leftovers(folder: Path) -> list[Path]:
    return [p for p in folder.iterdir() if p.name.endswith(".tmp")]


# ---- RC30-02-1: a failed fsync keeps the old file --------------------------------


def test_a_failed_fsync_keeps_the_old_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """RC30-02-1: EIO from fsync means the bytes may not be on disk; keep the old file."""
    target = tmp_path / "config.yaml"
    target.write_bytes(b"good")

    def broken(_fd: int) -> None:
        raise OSError(errno.EIO, "I/O error")

    monkeypatch.setattr(os, "fsync", broken)

    with pytest.raises(OSError, match="I/O error"):
        atomic_write_bytes(target, b"maybe torn")

    assert target.read_bytes() == b"good"
    assert _leftovers(tmp_path) == []


def test_a_filesystem_without_fsync_still_saves(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-02-1: EINVAL means "no fsync here", not a failed write."""
    target = tmp_path / "config.yaml"

    def unsupported(_fd: int) -> None:
        raise OSError(errno.EINVAL, "not supported")

    monkeypatch.setattr(os, "fsync", unsupported)

    atomic_write_bytes(target, b"new")

    assert target.read_bytes() == b"new"


# ---- RC30-02-2: a briefly locked file on Windows ---------------------------------


def _flaky_replace(monkeypatch: pytest.MonkeyPatch, failures: int) -> list[int]:
    """Make ``os.replace`` refuse ``failures`` times, as a virus scanner does."""
    real = os.replace
    calls: list[int] = []

    def flaky(src: object, dst: object) -> None:
        calls.append(1)
        if len(calls) <= failures:
            raise PermissionError(errno.EACCES, "Access is denied")
        real(src, dst)  # type: ignore[arg-type]  # str or Path, as os.replace takes

    monkeypatch.setattr(os, "replace", flaky)
    monkeypatch.setattr("mame_curator._atomic.sys.platform", "win32")
    monkeypatch.setattr(time, "sleep", lambda _s: None)
    return calls


def test_a_briefly_locked_file_is_retried_on_windows(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-02-2: a scanner holding the new file for a moment no longer fails the save."""
    target = tmp_path / "config.yaml"
    calls = _flaky_replace(monkeypatch, failures=2)

    atomic_write_bytes(target, b"new")

    assert target.read_bytes() == b"new"
    assert len(calls) == 3


def test_a_file_that_stays_locked_still_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-02-2: the retry gives up, and leaves no tmp file behind."""
    target = tmp_path / "config.yaml"
    target.write_bytes(b"good")
    _flaky_replace(monkeypatch, failures=1000)

    with pytest.raises(PermissionError):
        atomic_write_bytes(target, b"new")

    assert target.read_bytes() == b"good"
    assert _leftovers(tmp_path) == []


# ---- RC30-02-3: a symlink loop -----------------------------------------------------


@pytest.mark.skipif(not hasattr(os, "symlink") or os.name == "nt", reason="needs POSIX symlinks")
def test_a_symlink_loop_raises_oserror(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """RC30-02-3: Python 3.12 raised RuntimeError, which callers catching OSError missed."""
    src = tmp_path / "src"
    src.write_bytes(b"x")
    writers: list[Callable[[Path], None]] = [
        lambda target: atomic_write_bytes(target, b"x"),
        lambda target: replace_keeping_links(src, target),
    ]
    for number, write in enumerate(writers):
        # A fresh loop each time: a write that succeeds replaces the link.
        a, b = tmp_path / f"a{number}", tmp_path / f"b{number}"
        os.symlink(b, a)
        os.symlink(a, b)
        # 3.12 refuses the loop; 3.13 resolves it to the link itself.
        if sys.version_info < (3, 13):
            with pytest.raises(OSError):
                write(a)
        else:
            write(a)
            assert not a.is_symlink() and a.read_bytes() == b"x"

    def refuse_as_3_12_does(self: Path, strict: bool = False) -> Path:
        raise RuntimeError(f"Symlink loop from {str(self)!r}")

    monkeypatch.setattr(Path, "resolve", refuse_as_3_12_does)
    for write in writers:
        with pytest.raises(OSError):
            write(tmp_path / "loop")


# ---- RC30-02-4: a picture download has an overall time limit ---------------------


async def test_a_slow_drip_picture_download_is_refused(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-02-4: a server sending a byte now and then no longer holds the request open."""
    monkeypatch.setattr("mame_curator.media.cache.DOWNLOAD_DEADLINE_S", 0.2)

    async def drip() -> AsyncIterator[bytes]:
        for _ in range(100):
            await asyncio.sleep(0.05)
            yield b"x"

    url = "https://example.com/pic.png"
    path = tmp_path / "pic.png"

    async with httpx.AsyncClient() as client:
        with respx.mock(assert_all_called=True) as mock:
            mock.get(url).mock(return_value=httpx.Response(200, content=drip()))
            with pytest.raises(MediaFetchError):
                await download_into(url, path, client=client, max_bytes=1024)

    assert not path.exists()
    assert _leftovers(tmp_path) == []


# ---- RC30-04-7: the MobyGames cache is written atomically ------------------------


def test_the_mobygames_cache_is_written_atomically(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-04-7: a crash mid-write left a torn JSON file in place of the old one."""
    monkeypatch.setenv("MOBYGAMES_API_KEY", "k")
    src = MobyGamesSource(
        limiter=_make_unbounded_limiter(),
        cache_dir=tmp_path,
        disabled_flag=SourceDisabledFlag(),
        secrets_dir=tmp_path / "none",
    )
    renamed_onto: list[Path] = []
    real = os.replace

    def spy(a: object, b: object) -> None:
        renamed_onto.append(Path(str(b)))
        real(a, b)  # type: ignore[arg-type]  # str or Path, as os.replace takes

    monkeypatch.setattr(os, "replace", spy)

    src._store("search:pacman", {"games": []})

    assert [p.parent.name for p in renamed_onto] == ["mobygames"]
