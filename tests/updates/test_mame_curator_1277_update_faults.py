"""mame-curator-1277 — faults in the bundle download and the shared downloader.

RC30-03-7 (a disk error while hashing or preparing the bundle) and RC30-03-9
(408 and 429 are worth retrying) from the 2026-11-30 code review.
"""

from __future__ import annotations

import asyncio
import hashlib
from pathlib import Path
from typing import Any

import httpx
import pytest
import respx

import mame_curator.updates.app as app
from mame_curator.downloads import download
from mame_curator.updates.app import ReleaseAsset, ReleaseInfo, UpdateError, download_bundle

NAME = "MAME_Curator-9.9.0-x86_64.AppImage"
BODY = b"bundle bytes"


def _bundle(tmp_path: Path) -> Path:
    release = ReleaseInfo(
        version="9.9.0",
        tag="v9.9.0",
        notes_markdown="",
        html_url="https://example.test/r",
        assets=(
            ReleaseAsset(
                name=NAME, url="https://example.test/a", sha256=hashlib.sha256(BODY).hexdigest()
            ),
        ),
    )
    client = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, content=BODY))
    )
    dest: Path = asyncio.run(download_bundle(release, name=NAME, folder=tmp_path, client=client))
    return dest


def test_a_disk_error_while_hashing_leaves_no_partial(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-03-7: INV-9, and the error is a failed download, not a 500."""

    def unreadable(_path: Path) -> str:
        raise OSError(5, "Input/output error")

    monkeypatch.setattr(app, "_sha256_of", unreadable)
    with pytest.raises(UpdateError) as err:
        _bundle(tmp_path)
    assert err.value.code == "update_download_failed"
    assert list(tmp_path.iterdir()) == []


def test_a_folder_that_cannot_be_made_is_a_failed_download(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-03-7: download()'s own mkdir failing is the same answer."""

    async def no_room(**_k: Any) -> Path:
        raise OSError(30, "Read-only file system")

    monkeypatch.setattr(app, "download", no_room)
    with pytest.raises(UpdateError) as err:
        _bundle(tmp_path)
    assert err.value.code == "update_download_failed"


@pytest.mark.parametrize("status", [408, 429])
async def test_a_busy_server_is_retried(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, status: int
) -> None:
    """RC30-03-9: 408 and 429 pass, so they are retried, honouring Retry-After."""
    waits: list[float] = []

    async def record(delay: float) -> None:
        waits.append(delay)

    monkeypatch.setattr("mame_curator.downloads.asyncio.sleep", record)
    url = "https://example.test/busy.ini"
    with respx.mock() as mock:
        route = mock.get(url).mock(
            side_effect=[
                httpx.Response(status, headers={"Retry-After": "7"}),
                httpx.Response(200, content=b"x"),
            ]
        )
        async with httpx.AsyncClient() as client:
            result = await download(url=url, dest=tmp_path / "f.ini", client=client)
    assert result == tmp_path / "f.ini"
    assert route.call_count == 2
    assert waits == [7.0]


async def test_a_long_retry_after_is_capped(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-03-9: a server asking for an hour does not hold the refresh that long."""
    waits: list[float] = []

    async def record(delay: float) -> None:
        waits.append(delay)

    monkeypatch.setattr("mame_curator.downloads.asyncio.sleep", record)
    url = "https://example.test/busy.ini"
    with respx.mock() as mock:
        mock.get(url).mock(
            side_effect=[
                httpx.Response(429, headers={"Retry-After": "3600"}),
                httpx.Response(200, content=b"x"),
            ]
        )
        async with httpx.AsyncClient() as client:
            await download(url=url, dest=tmp_path / "f.ini", client=client)
    assert waits and waits[0] <= 60
