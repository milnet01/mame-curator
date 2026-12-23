"""mame-curator-1275: the copy edge-case findings of the 2026-11-30 code review.

Each test names the finding it locks.
"""

from __future__ import annotations

import importlib
import logging
import shutil
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, NamedTuple

import pytest

from mame_curator.copy import run_recycle, runner
from mame_curator.copy.errors import CopyExecutionError, RecycleError
from mame_curator.copy.run_state import RunState
from mame_curator.copy.types import ConflictStrategy
from tests.copy._runner_helpers import _machine, _plan

# `mame_curator.copy.preflight` the attribute is the function; this is the module.
preflight = importlib.import_module("mame_curator.copy.preflight")


def _src(tmp_path: Path, *names: str) -> Path:
    src = tmp_path / "src"
    src.mkdir(exist_ok=True)
    for name in names:
        (src / f"{name}.zip").write_bytes(name.encode() * 100)
    return src


def _dest(tmp_path: Path) -> Path:
    dest = tmp_path / "dest"
    dest.mkdir(exist_ok=True)
    return dest


def _plan_for(src: Path, dest: Path, *winners: str, **kwargs: Any) -> Any:
    return _plan(
        winners=winners,
        machines={w: _machine(w) for w in winners},
        bios_chain={},
        source_dir=src,
        dest_dir=dest,
        **kwargs,
    )


def _clear_out_plan(src: Path, dest: Path, *winners: str) -> Any:
    return _plan_for(
        src,
        dest,
        *winners,
        conflict_strategy=ConflictStrategy.OVERWRITE,
        delete_existing_zips=True,
    )


# ---- RC30-01-6: preflight never raises ---------------------------------------


def test_preflight_survives_a_file_vanishing_mid_check(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-6: a stat() failing between checks escaped preflight as a raw OSError."""
    src = _src(tmp_path, "pacman")
    dest = _dest(tmp_path)

    def vanished(_src: Path, _dst: Path) -> bool:
        raise FileNotFoundError("gone")

    monkeypatch.setattr(preflight, "_is_idempotent", vanished)

    result = preflight.preflight(_plan_for(src, dest, "pacman"))

    assert result.already_copied == ()


# ---- RC30-01-7: the clear-out matches .ZIP in any case --------------------------


def test_the_clear_out_catches_an_upper_case_zip(tmp_path: Path) -> None:
    """RC30-01-7: `glob("*.zip")` is case-sensitive on Linux and macOS."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path)
    (dest / "OLDGAME.ZIP").write_bytes(b"old")

    report = runner.run_copy(_clear_out_plan(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert not (dest / "OLDGAME.ZIP").exists()
    assert [r.original_path.name for r in report.recycled] == ["OLDGAME.ZIP"]


# ---- RC30-01-8: the recycle bin's drive must have room --------------------------


class _Usage(NamedTuple):
    total: int
    used: int
    free: int


def test_the_clear_out_is_skipped_when_the_recycle_drive_is_too_full(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-8 (user ruling 2026-11-30): skip the clear-out, warn, move nothing."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path)
    (dest / "pacman.zip").write_bytes(b"x" * 500)
    data = tmp_path / "data"
    data.mkdir()

    def other_drives(path: Path) -> int:
        return 1 if dest in (path, *path.parents) else 2

    monkeypatch.setattr(run_recycle, "_drive_of", other_drives)
    monkeypatch.setattr(
        "mame_curator.copy.run_recycle.shutil.disk_usage", lambda _p: _Usage(1000, 900, 100)
    )

    report = runner.run_copy(_clear_out_plan(src, dest, "mslug"), data_dir=data)

    assert (dest / "pacman.zip").exists()
    assert report.recycled == ()
    assert any("not enough free space" in w for w in report.warnings)


def test_the_clear_out_needs_no_room_on_the_same_drive(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-8: a move within one drive is a rename, so free space does not matter."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path)
    (dest / "pacman.zip").write_bytes(b"x" * 500)
    monkeypatch.setattr(
        "mame_curator.copy.run_recycle.shutil.disk_usage", lambda _p: _Usage(1000, 1000, 0)
    )

    report = runner.run_copy(_clear_out_plan(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert [r.original_path.name for r in report.recycled] == ["pacman.zip"]


# ---- RC30-01-13: names reach the log quoted --------------------------------------


def test_a_failed_recycle_logs_the_name_quoted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """RC30-01-13: an escape code in a file name reached the log raw."""

    def refuse(path: Path, **_kwargs: Any) -> Path:
        raise RecycleError("locked", path=path)

    monkeypatch.setattr(run_recycle, "recycle_file", refuse)
    state = RunState(started_at=datetime.now(UTC), session_id="s")
    with caplog.at_level(logging.WARNING):
        run_recycle.recycle_and_record(
            tmp_path / "bad\x1b[2Jname.zip", "TEST", state, data_dir=tmp_path
        )

    assert caplog.messages
    assert all("\x1b" not in m for m in caplog.messages)


@pytest.mark.skipif(sys.platform == "win32", reason="Windows refuses an escape code in a file name")
def test_a_failed_copy_logs_the_name_quoted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """RC30-01-13: the same, for a game whose copy fails."""
    short = "bad\x1b[2Jname"
    src = _src(tmp_path, short)

    def failing_copy(src_path: Path, *_args: Any, **_kwargs: Any) -> Any:
        raise CopyExecutionError("disk full", path=src_path)

    monkeypatch.setattr(runner, "copy_one", failing_copy)
    with caplog.at_level(logging.ERROR):
        runner.run_copy(
            _plan_for(src, _dest(tmp_path), short, conflict_strategy=ConflictStrategy.OVERWRITE),
            data_dir=tmp_path / "data",
        )

    assert caplog.messages
    # caplog.text holds the traceback too; caplog.messages does not.
    assert "\x1b" not in caplog.text


# ---- RC30-01-14: an unmeasured free space is unknown, not zero -------------------


def test_free_space_that_cannot_be_measured_is_unknown(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-14: a failed measurement reported 0, which reads as enough space."""

    def broken(_path: Any) -> Any:
        raise OSError("no statfs")

    monkeypatch.setattr(shutil, "disk_usage", broken)

    result = preflight.preflight(_plan_for(_src(tmp_path, "pacman"), _dest(tmp_path), "pacman"))

    assert result.free_space_gap_bytes is None


def test_free_space_is_measured_from_the_nearest_folder_there(tmp_path: Path) -> None:
    """RC30-01-14: a destination two folders below a missing one was never measured."""
    src = _src(tmp_path, "pacman")
    dest = tmp_path / "not" / "yet" / "dest"

    result = preflight.preflight(_plan_for(src, dest, "pacman"))

    # Before the fix this read 0: nothing measured. Any real drive has room for 100 bytes.
    assert result.free_space_gap_bytes is not None
    assert result.free_space_gap_bytes > 0
