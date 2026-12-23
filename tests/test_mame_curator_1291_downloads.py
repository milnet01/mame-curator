"""mame-curator-1291 group 07: faults in the shared downloader.

Each test names the finding it locks.
"""

from __future__ import annotations

import asyncio
import errno
import os
import ssl
import time
from pathlib import Path
from typing import Any

import httpx
import pytest
import respx

from mame_curator._http import stream_capped
from mame_curator.downloads import ManualFallback, download

_URL = "https://example.test/catver.ini"


@pytest.fixture(autouse=True)
def _no_sleep(no_sleep: None) -> None:
    """Retries do not wait."""


async def _download(dest: Path, url: str = _URL, **kwargs: Any) -> Path | ManualFallback:
    async with httpx.AsyncClient() as client:
        return await download(url=url, dest=dest, client=client, **kwargs)


async def test_another_downloads_temporary_file_is_left_alone(tmp_path: Path) -> None:
    """07.1: a fixed `.tmp` name lets two downloads of one file tear each other."""
    dest = tmp_path / "catver.ini"
    other = tmp_path / "catver.ini.tmp"
    other.write_bytes(b"another download, half written")
    with respx.mock() as mock:
        mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        assert await _download(dest) == dest
    assert dest.read_bytes() == b"whole"
    assert other.read_bytes() == b"another download, half written"


async def test_a_cancelled_download_leaves_no_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """07.1: no later run reuses the name, so Ctrl-C must not leave the file behind."""

    async def cancelled(_response: Any, out: Any, **_kwargs: Any) -> int:
        out.write(b"half")
        raise asyncio.CancelledError

    monkeypatch.setattr("mame_curator.downloads.stream_capped", cancelled)
    with respx.mock() as mock:
        mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        with pytest.raises(asyncio.CancelledError):
            await _download(tmp_path / "catver.ini")
    assert list(tmp_path.iterdir()) == []


async def test_a_killed_downloads_leftovers_are_removed_a_day_later(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """07.1: a kill skips the clean-up, and one leftover can hold a 500 MB pack."""
    dest = tmp_path / "pack.zip"
    old = "0123456789abcdef"
    leftovers = [f"pack.zip.{old}.tmp", "pack.zip.tmp"]  # the second as v1.5.1 named it
    not_ours = [f"other.zip.{old}.tmp", f"my-pack.zip.{old}.tmp", "pack.zip.backup.tmp"]
    in_use = "pack.zip.fedcba9876543210.tmp"
    for name in [*leftovers, *not_ours, in_use]:
        (tmp_path / name).write_bytes(b"half")
    (tmp_path / "pack.zip.aaaaaaaaaaaaaaaa.tmp").mkdir()
    two_days_on = time.time() + 48 * 3600
    os.utime(tmp_path / in_use, (two_days_on, two_days_on))
    monkeypatch.setattr(time, "time", lambda: two_days_on)

    with respx.mock() as mock:
        mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        assert await _download(dest) == dest

    kept = [*not_ours, in_use, "pack.zip", "pack.zip.aaaaaaaaaaaaaaaa.tmp"]
    assert sorted(p.name for p in tmp_path.iterdir()) == sorted(kept)


async def test_a_folder_that_cannot_be_listed_does_not_stop_the_download(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """07.1: a leftover does no harm but take space."""

    def refused(_folder: Any) -> list[str]:
        raise PermissionError(errno.EACCES, "Permission denied")

    monkeypatch.setattr(os, "listdir", refused)
    dest = tmp_path / "catver.ini"
    with respx.mock() as mock:
        mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        assert await _download(dest) == dest


async def test_a_filesystem_without_fsync_still_gets_the_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """07.5: EINVAL from fsync means "not supported here", not a failed write."""

    def unsupported(_fd: int) -> None:
        raise OSError(errno.EINVAL, "Invalid argument")

    monkeypatch.setattr(os, "fsync", unsupported)
    dest = tmp_path / "catver.ini"
    with respx.mock() as mock:
        mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        assert await _download(dest) == dest


async def test_a_full_disk_is_not_downloaded_to_again(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """07.7: asking again, here or at a mirror, cannot make room on this disk."""

    async def full(*_args: Any, **_kwargs: Any) -> int:
        raise OSError(errno.ENOSPC, "No space left on device")

    monkeypatch.setattr("mame_curator.downloads.stream_capped", full)
    mirror = "https://example.org/catver.ini"
    with respx.mock(assert_all_called=False) as mock:
        first = mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        second = mock.get(mirror).mock(return_value=httpx.Response(200, content=b"whole"))
        result = await _download(tmp_path / "catver.ini", mirrors=[mirror])
    assert isinstance(result, ManualFallback)
    assert "No space left" in result.reason
    assert (first.call_count, second.call_count) == (1, 0)
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("dropped", [ssl.SSLError(1, "bad record mac"), ConnectionResetError()])
async def test_a_dropped_connection_is_tried_again_then_at_the_mirror(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, dropped: OSError
) -> None:
    """07.7: these are OSErrors httpx can let through, and no fault of this disk."""

    async def drops(response: httpx.Response, *args: Any, **kwargs: Any) -> int:
        if response.url.host == "example.test":
            raise dropped
        return await stream_capped(response, *args, **kwargs)

    monkeypatch.setattr("mame_curator.downloads.stream_capped", drops)
    mirror = "https://example.org/catver.ini"
    dest = tmp_path / "catver.ini"
    with respx.mock() as mock:
        first = mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        mock.get(mirror).mock(return_value=httpx.Response(200, content=b"whole"))
        assert await _download(dest, mirrors=[mirror], max_attempts=3) == dest
    assert first.call_count == 3


async def test_a_malformed_address_is_a_failed_download(tmp_path: Path) -> None:
    """07.8: `httpx.InvalidURL` is no `HTTPError`, so it escaped as a traceback."""
    bad = "https://exa\x01mple.test/catver.ini"
    dest = tmp_path / "catver.ini"
    assert isinstance(await _download(dest, bad), ManualFallback)
    with respx.mock() as mock:
        mock.get(_URL).mock(return_value=httpx.Response(200, content=b"whole"))
        assert await _download(dest, bad, mirrors=[_URL]) == dest
