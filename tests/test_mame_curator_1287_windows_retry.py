"""mame-curator-1287: the streaming writers retry a briefly locked file on Windows.

mame-curator-1276 gave the small-file writer the retry. The copy, the
downloader, the picture cache, the app update and the snap pack each write
their own tmp file and rename it; on Windows a virus scanner holding the new
file for a moment failed them.
"""

from __future__ import annotations

import errno
import hashlib
import io
import os
import sys
import time
import zipfile
from pathlib import Path

import httpx
import pytest

from mame_curator.copy.executor import copy_one
from mame_curator.downloads import download
from mame_curator.media.cache import download_into
from mame_curator.updates import snaps
from mame_curator.updates.app import ReleaseAsset, ReleaseInfo, download_bundle

BODY = b"new bytes"
LOCKED_TIMES = 2


@pytest.fixture
def locked_briefly(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """``os.replace`` refuses twice per target, as a scanner holding the file does, on Windows."""
    real = os.replace
    calls: list[str] = []

    def flaky(src: object, dst: object) -> None:
        calls.append(str(dst))
        if calls.count(str(dst)) <= LOCKED_TIMES:
            raise PermissionError(errno.EACCES, "Access is denied")
        real(src, dst)  # type: ignore[arg-type]  # str or Path, as os.replace takes

    monkeypatch.setattr(os, "replace", flaky)
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setattr(time, "sleep", lambda _s: None)
    return calls


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.MockTransport(lambda _r: httpx.Response(200, content=BODY))
    )


def test_the_copy_retries(tmp_path: Path, locked_briefly: list[str]) -> None:
    src = tmp_path / "pacman.zip"
    src.write_bytes(BODY)
    dst = tmp_path / "out" / "pacman.zip"

    copy_one(src, dst, short_name="pacman", role="winner")

    assert dst.read_bytes() == BODY
    assert locked_briefly.count(str(dst)) == LOCKED_TIMES + 1


async def test_the_downloader_retries(tmp_path: Path, locked_briefly: list[str]) -> None:
    dest = tmp_path / "mame.ini"
    async with _client() as client:
        got = await download(url="https://example.test/mame.ini", dest=dest, client=client)

    assert got == dest
    assert dest.read_bytes() == BODY


async def test_the_picture_cache_retries(tmp_path: Path, locked_briefly: list[str]) -> None:
    path = tmp_path / "pic.png"
    async with _client() as client:
        assert await download_into(
            "https://example.test/pic.png", path, client=client, max_bytes=1024
        )

    assert path.read_bytes() == BODY


async def test_the_app_update_retries(tmp_path: Path, locked_briefly: list[str]) -> None:
    name = "MAME_Curator-1.4.0-x86_64.exe"
    release = ReleaseInfo(
        version="1.4.0",
        tag="v1.4.0",
        notes_markdown="",
        html_url="https://example.test/r",
        assets=(
            ReleaseAsset(
                name=name, url="https://example.test/asset", sha256=hashlib.sha256(BODY).hexdigest()
            ),
        ),
    )
    async with _client() as client:
        dest = await download_bundle(release, name=name, folder=tmp_path, client=client)

    assert dest.read_bytes() == BODY


def test_the_snap_pack_retries(tmp_path: Path, locked_briefly: list[str]) -> None:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("pacman.png", BODY)
    pack = tmp_path / "snaps.zip"
    pack.write_bytes(buf.getvalue())
    snap_dir = tmp_path / "snap"
    snap_dir.mkdir()

    extracted, _ = snaps._extract_pack(pack, snap_dir, force=False)

    assert extracted == 1
    assert (snap_dir / "pacman.png").read_bytes() == BODY
