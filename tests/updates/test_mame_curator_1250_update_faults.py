"""mame-curator-1250 — faults in downloads, the snap pack and the app update.

Findings from the 2026-11-11 code review: CR-03-11a/b/c (downloads),
CR-04-1, CR-04-5 and RL-17 (snap pack), RL-20, CR-04-9, CR-04-10, CR-04-11
and RL-19 (app update).
"""

from __future__ import annotations

import asyncio
import hashlib
import io
import sys
import zipfile
from pathlib import Path
from typing import Any

import httpx
import pytest
import respx

import mame_curator.updates.app as app
from mame_curator.downloads import DEFAULT_MAX_BYTES, ManualFallback, download
from mame_curator.updates import snaps
from mame_curator.updates.app import (
    ReleaseAsset,
    ReleaseInfo,
    UpdateError,
    apply_git_update,
    download_bundle,
    rollback_git_update,
)
from tests.updates.gitrepo import Recorder, git, make_clone


@pytest.fixture(autouse=True)
def _no_sleep(no_sleep: None) -> None:
    """A retry backs off; do not actually sleep."""


# --- downloads ----------------------------------------------------------------


async def test_a_missing_file_is_not_retried(tmp_path: Path) -> None:
    """CR-03-11b: a 404 will not change on a retry, so the next mirror is tried."""
    url = "https://example.test/gone.ini"
    with respx.mock() as mock:
        route = mock.get(url).mock(
            side_effect=[httpx.Response(404), httpx.Response(200, content=b"x")]
        )
        async with httpx.AsyncClient() as client:
            result = await download(url=url, dest=tmp_path / "f", client=client)
    assert isinstance(result, ManualFallback)
    assert route.call_count == 1


async def test_an_uppercase_digest_matches(tmp_path: Path) -> None:
    """CR-03-11a: a digest is the same number in either case."""
    body = b"content"
    url = "https://example.test/f.ini"
    with respx.mock() as mock:
        mock.get(url).mock(return_value=httpx.Response(200, content=body))
        async with httpx.AsyncClient() as client:
            result = await download(
                url=url,
                dest=tmp_path / "f.ini",
                client=client,
                sha256=hashlib.sha256(body).hexdigest().upper(),
            )
    assert result == tmp_path / "f.ini"


async def test_a_failed_rename_is_a_manual_fallback(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """CR-03-11c: the caller is promised a path or a ManualFallback, never a raise."""
    url = "https://example.test/f.ini"

    def refuse(*_a: Any) -> None:
        raise OSError(13, "Permission denied")

    monkeypatch.setattr("mame_curator._atomic.os.replace", refuse)
    with respx.mock() as mock:
        mock.get(url).mock(return_value=httpx.Response(200, content=b"x"))
        async with httpx.AsyncClient() as client:
            result = await download(url=url, dest=tmp_path / "f.ini", client=client)
    assert isinstance(result, ManualFallback)
    assert list(tmp_path.iterdir()) == []


# --- the snap pack ------------------------------------------------------------

PACK_URL = "https://example.test/pS_snap_fullset_999.zip"


def _pack(entries: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data in entries.items():
            zf.writestr(name, data)
    return buf.getvalue()


async def _refresh(dest_dir: Path, body: bytes) -> snaps.SnapsRefreshReport:
    headers = {"content-length": str(len(body))}
    with respx.mock() as mock:
        mock.head(PACK_URL).mock(return_value=httpx.Response(200, headers=headers))
        mock.get(PACK_URL).mock(return_value=httpx.Response(200, content=body))
        async with httpx.AsyncClient() as client:
            return await snaps.refresh_snaps(dest_dir=dest_dir, url=PACK_URL, client=client)


async def test_a_first_run_into_new_folders_measures_an_existing_one(tmp_path: Path) -> None:
    """CR-04-1: neither the snaps folder nor its parent exists yet."""
    dest = tmp_path / "data" / "media" / "snaps"
    report = await _refresh(dest, _pack({"pacman.png": b"pac"}))
    assert report.error is None
    assert (dest / "snap" / "pacman.png").read_bytes() == b"pac"


async def test_the_pack_is_deleted_once_unpacked(tmp_path: Path) -> None:
    """RL-17: the pack is roughly 500 MB, and nothing reads it again."""
    report = await _refresh(tmp_path, _pack({"pacman.png": b"pac"}))
    assert report.files_extracted == 1
    assert sorted(p.name for p in tmp_path.iterdir()) == ["snap"]


def test_an_interrupted_unpack_leaves_no_cut_short_picture(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """CR-04-5: a later run skips a file already there, so a cut-short one would stay."""
    pack = tmp_path / "pack.zip"
    pack.write_bytes(_pack({"pacman.png": b"pac" * 100}))
    snap_dir = tmp_path / "snap"
    snap_dir.mkdir()

    def cut_short(src: Any, dst: Any, *_a: Any) -> None:
        dst.write(src.read(10))
        raise OSError(28, "No space left on device")

    monkeypatch.setattr("mame_curator.updates.snaps.shutil.copyfileobj", cut_short)
    with pytest.raises(OSError):
        snaps._extract_pack(pack, snap_dir, force=False)
    assert list(snap_dir.iterdir()) == []


# --- updating a git clone -----------------------------------------------------

git_only = pytest.mark.skipif(sys.platform == "win32", reason="drives git; POSIX-only")


@git_only
def test_an_unreadable_head_is_a_git_failure_not_a_merge(tmp_path: Path) -> None:
    """RL-20: the UI must not show a merge message for it."""
    clone = make_clone(tmp_path)
    with pytest.raises(UpdateError) as err:
        apply_git_update(
            clone, target="v1.1.0", before_move=lambda: "s", run=Recorder(fail_git=("rev-parse",))
        )
    assert err.value.code == "update_git_failed"
    # Resolving the target runs rev-parse too, with the same code.
    assert err.value.detail == "git could not read HEAD"


@git_only
def test_a_failed_reset_is_a_git_failure_not_a_merge(tmp_path: Path) -> None:
    """RL-20: rolling back reset nothing, and no merge was involved."""
    clone = make_clone(tmp_path)
    head = git(clone, "rev-parse", "HEAD")
    with pytest.raises(UpdateError) as err:
        rollback_git_update(
            clone,
            previous_commit="0" * 40,
            expected_head=head,
            run=Recorder(fail_git=("reset",)),
        )
    assert err.value.code == "update_git_failed"


@git_only
def test_a_target_git_does_not_know_is_not_called_behind(tmp_path: Path) -> None:
    """CR-04-9: merge-base exits 128 for an unknown revision, 1 for not-an-ancestor."""
    clone = make_clone(tmp_path)
    with pytest.raises(UpdateError) as err:
        apply_git_update(clone, target="v9.9.9", before_move=lambda: "s", run=Recorder())
    assert err.value.code == "update_git_failed"
    assert "v9.9.9" in (err.value.output or "")


# --- downloading a bundle -----------------------------------------------------

NAME = "MAME_Curator-9.9.0-x86_64.AppImage"
BODY = b"bundle"


def _release(sha: str) -> ReleaseInfo:
    return ReleaseInfo(
        version="9.9.0",
        tag="v9.9.0",
        notes_markdown="",
        html_url="https://example.test/r",
        assets=(ReleaseAsset(name=NAME, url="https://example.test/a", sha256=sha),),
    )


def _bundle(tmp_path: Path, sha: str) -> Path:
    client = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, content=BODY))
    )
    dest: Path = asyncio.run(
        download_bundle(_release(sha), name=NAME, folder=tmp_path, client=client)
    )
    return dest


def test_a_bundle_may_be_larger_than_an_ini(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """CR-04-11: a release bundle passes 100 MiB; the INI cap must not apply."""
    caps: list[int] = []

    async def spy(*, url: str, dest: Path, client: Any, max_bytes: int = DEFAULT_MAX_BYTES) -> Path:
        caps.append(max_bytes)
        dest.write_bytes(BODY)
        return dest

    monkeypatch.setattr(app, "download", spy)
    _bundle(tmp_path, hashlib.sha256(BODY).hexdigest())
    assert caps and caps[0] > DEFAULT_MAX_BYTES


def test_a_failed_rename_leaves_no_partial_and_says_why(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """CR-04-10: INV-9, every failure leaves no file."""

    def refuse(*_a: Any) -> None:
        raise OSError(13, "Permission denied")

    # Not os.replace: that is the global one, which download() renames with too.
    monkeypatch.setattr(app, "replace_retrying", refuse)
    with pytest.raises(UpdateError) as err:
        _bundle(tmp_path, hashlib.sha256(BODY).hexdigest())
    assert err.value.code == "update_download_failed"
    assert err.value.detail == "the download could not be put in place"
    assert list(tmp_path.iterdir()) == []


def test_a_mismatch_is_reported_even_when_the_partial_will_not_delete(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RL-19: a failed clean-up must not hide the digest mismatch."""
    real_unlink = Path.unlink

    def stuck(self: Path, missing_ok: bool = False) -> None:
        if self.name.endswith(".partial"):
            raise OSError(16, "Device or resource busy")
        real_unlink(self, missing_ok=missing_ok)

    monkeypatch.setattr(Path, "unlink", stuck)
    with pytest.raises(UpdateError) as err:
        _bundle(tmp_path, "00" * 32)
    assert err.value.code == "update_digest_mismatch"
