"""mame-curator-1291: copy-engine findings of the 2026-12-07 code review.

Each test names the finding it locks. The playlist findings are in
`test_mame_curator_1291_copy_playlist.py`.
"""

from __future__ import annotations

import errno
import os
import threading
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, NamedTuple

import pytest

from mame_curator.copy import executor, run_recycle, runner
from mame_curator.copy.activity import append_activity, read_activity
from mame_curator.copy.controller import CopyController
from mame_curator.copy.errors import CopyExecutionError
from mame_curator.copy.types import (
    ActivityEvent,
    ActivityEventType,
    AppendDecision,
    AppendDecisionKind,
    ConflictStrategy,
    CopyPlan,
    CopyReportStatus,
    RecyclePurgedDetails,
)
from tests.copy._runner_helpers import _machine, _plan
from tests.copy.conftest import _seed_existing_playlist


def _src(tmp_path: Path, *names: str) -> Path:
    src = tmp_path / "src"
    src.mkdir(exist_ok=True)
    for name in names:
        (src / f"{name}.zip").write_bytes(name.encode() * 100)
    return src


def _dest(tmp_path: Path, *old: str) -> Path:
    dest = tmp_path / "dest"
    dest.mkdir(exist_ok=True)
    for name in old:
        (dest / f"{name}.zip").write_bytes(b"old " + name.encode())
    return dest


def _plan_for(src: Path, dest: Path, *winners: str, **kwargs: Any) -> CopyPlan:
    return _plan(
        winners=winners,
        machines={w: _machine(w) for w in winners},
        bios_chain={},
        source_dir=src,
        dest_dir=dest,
        **kwargs,
    )


def _recycle_sf2_plan(src: Path, dest: Path, **kwargs: Any) -> CopyPlan:
    return _plan_for(
        src,
        dest,
        "sf2ce",
        conflict_strategy=ConflictStrategy.APPEND,
        append_decisions={
            "sf2ce": AppendDecision(kind=AppendDecisionKind.REPLACE_AND_RECYCLE, replaces="sf2")
        },
        **kwargs,
    )


# ---- 04.3: a file the drive cannot read ---------------------------------------


def _unreadable(monkeypatch: pytest.MonkeyPatch, bad: Path) -> None:
    """Make ``bad`` fail as on Python 3.12, where exists() raises what stat() does."""
    for method in ("exists", "stat"):
        real = getattr(Path, method)

        def failing(self: Path, *, _real: Any = real, **kwargs: Any) -> Any:
            if self == bad:
                raise OSError(errno.EIO, os.strerror(errno.EIO), str(self))
            return _real(self, **kwargs)

        monkeypatch.setattr(Path, method, failing)


def test_an_unreadable_source_fails_alone(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """04.3: the check ran outside any `try`, so one bad file stopped the whole run."""
    src = _src(tmp_path, "aaa", "mslug")
    dest = _dest(tmp_path)
    _unreadable(monkeypatch, src / "aaa.zip")

    report = runner.run_copy(_plan_for(src, dest, "aaa", "mslug"), data_dir=tmp_path / "data")

    assert report.status is CopyReportStatus.PARTIAL_FAILURE
    assert [o.short_name for o in report.failed] == ["aaa"]
    assert "aaa.zip" in (report.failed[0].error or "")
    assert [o.short_name for o in report.succeeded] == ["mslug"]


def test_an_unreadable_replaced_game_becomes_a_warning(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.3: the same check on the replaced game turned a finished copy into an error."""
    src = _src(tmp_path, "sf2ce")
    dest = _dest(tmp_path, "sf2")
    _unreadable(monkeypatch, dest / "sf2.zip")

    report = runner.run_copy(_recycle_sf2_plan(src, dest), data_dir=tmp_path / "data")

    assert report.status is CopyReportStatus.OK
    assert any("sf2.zip" in w for w in report.warnings)


# ---- 04.5: a preview writes nothing ---------------------------------------------


@pytest.mark.parametrize("cancelled", [False, True])
def test_a_dry_run_writes_no_activity(tmp_path: Path, cancelled: bool) -> None:
    """04.5: a preview made the data folder and logged a copy that never ran."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    ctl = CopyController()
    if cancelled:
        ctl.cancel()

    runner.run_copy(
        _plan_for(src, dest, "mslug", dry_run=True), controller=ctl, data_dir=tmp_path / "data"
    )

    assert not (tmp_path / "data").exists()


# ---- 04.7: the recycle bin's drive must have room --------------------------------


class _Usage(NamedTuple):
    total: int
    used: int
    free: int


def _recycle_bin_on_a_full_drive(monkeypatch: pytest.MonkeyPatch, dest: Path) -> None:
    def other_drives(path: Path) -> int:
        return 1 if dest in (path, *path.parents) else 2

    monkeypatch.setattr(run_recycle, "_drive_of", other_drives)
    monkeypatch.setattr(
        "mame_curator.copy.run_recycle.shutil.disk_usage", lambda _p: _Usage(1000, 999, 1)
    )


def test_a_cancel_moves_nothing_to_a_full_recycle_drive(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.7: the undo copied every finished file onto the app's own drive, however full."""
    src, dest = _src(tmp_path, "aaa", "mslug"), _dest(tmp_path)
    _recycle_bin_on_a_full_drive(monkeypatch, dest)
    ctl = CopyController()

    report = runner.run_copy(
        _plan_for(src, dest, "aaa", "mslug"),
        controller=ctl,
        on_progress=lambda *_tick: ctl.cancel(recycle_partial=True),
        data_dir=tmp_path / "data",
    )

    assert (dest / "aaa.zip").exists()
    assert report.recycled == ()
    assert [o.short_name for o in report.succeeded] == ["aaa"]
    assert any("not enough free space" in w for w in report.warnings)


def test_a_replaced_game_stays_when_the_recycle_drive_is_full(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.7: REPLACE_AND_RECYCLE had no room check either."""
    src, dest = _src(tmp_path, "sf2ce"), _dest(tmp_path, "sf2")
    _recycle_bin_on_a_full_drive(monkeypatch, dest)

    report = runner.run_copy(_recycle_sf2_plan(src, dest), data_dir=tmp_path / "data")

    assert (dest / "sf2.zip").exists()
    assert report.recycled == ()
    assert any("not enough free space" in w for w in report.warnings)


# ---- 04.8: the last progress tick --------------------------------------------------


@pytest.mark.parametrize(("size", "total"), [(0, 0), (10, 10), (10, 25), (10, 4)])
def test_every_copied_file_ticks_done_once(tmp_path: Path, size: int, total: int) -> None:
    """04.8: an empty file, or one whose size changed mid-copy, never ticked done."""
    src = tmp_path / "game.zip"
    src.write_bytes(b"x" * size)
    ticks: list[tuple[int, int]] = []

    executor._chunked_copy(src, tmp_path / "out", total, lambda *tick: ticks.append(tick))

    assert [done for done, of in ticks if done == of] == [size]


# ---- 04.9: what a killed run left behind --------------------------------------------


def test_a_run_removes_an_old_part_copied_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.9: each run names its tmp files afresh, so a killed run's stayed for ever."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    left_behind = dest / "pacman.zip.a1b2_c3d.tmp"
    left_behind.write_bytes(b"half a game")
    monkeypatch.setattr(executor, "_TMP_STALE_S", -60.0, raising=False)  # any age is old

    runner.run_copy(_plan_for(src, dest, "mslug", dry_run=True), data_dir=tmp_path / "data")
    assert left_behind.exists()  # a preview deletes nothing
    runner.run_copy(_plan_for(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert not left_behind.exists()


def test_the_clean_up_spares_live_copies_and_other_files(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.9: another run's copy may be in progress, and other files are not ours."""
    dest = _dest(tmp_path, "mslug")
    live = dest / "pacman.zip.a1b2_c3d.tmp"
    live.write_bytes(b"half a game")
    os.utime(live, (0, 0))  # copy_one gives it the source's old time just before the rename

    executor.remove_stale_tmps(dest)
    assert live.exists()

    others = ["pacman.zip.tmp", "notes.a1b2_c3d.tmp", "pacman.zip.A1B2-C3D.tmp"]
    for name in others:
        (dest / name).write_bytes(b"mine")
    (dest / "folder.zip.a1b2_c3d.tmp").mkdir()
    monkeypatch.setattr(executor, "_TMP_STALE_S", -60.0)
    executor.remove_stale_tmps(dest)

    assert sorted(p.name for p in dest.iterdir()) == sorted(
        [*others, "folder.zip.a1b2_c3d.tmp", "mslug.zip"]
    )


# ---- 04.10: the error names the file that failed ---------------------------------------


def test_a_write_failure_names_the_destination(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.10: a full destination was reported against the source file."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)

    def full(_src: Path, _dst: Path) -> None:
        raise OSError(errno.ENOSPC, os.strerror(errno.ENOSPC))

    monkeypatch.setattr(executor, "replace_retrying", full)
    with pytest.raises(CopyExecutionError) as caught:
        executor.copy_one(src / "mslug.zip", dest / "mslug.zip", short_name="mslug", role="winner")

    assert caught.value.path == dest / "mslug.zip"


def test_a_read_failure_names_the_source(tmp_path: Path) -> None:
    """04.10: a source that cannot be read is still named as the source."""
    folder = tmp_path / "mslug.zip"
    folder.mkdir()  # opening a folder to read it fails on every platform
    with pytest.raises(CopyExecutionError) as caught:
        executor.copy_one(folder, _dest(tmp_path) / "mslug.zip", short_name="mslug", role="winner")

    assert caught.value.path == folder


# ---- 04.15: two threads logging at once ---------------------------------------------------


def test_two_threads_never_write_the_activity_log_at_once(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """04.15: on Windows an append is a seek then a write, so two at once lose a line."""
    log = tmp_path / "activity.jsonl"
    writing = threading.Lock()
    overlaps: list[int] = []
    real_write = os.write

    def slow_write(fd: int, data: Any) -> int:
        if not writing.acquire(blocking=False):
            overlaps.append(fd)
            return real_write(fd, data)
        try:
            time.sleep(0.02)
            return real_write(fd, data)
        finally:
            writing.release()

    event = ActivityEvent(
        timestamp=datetime.now(UTC),
        event_type=ActivityEventType.RECYCLE_PURGED,
        summary="purged",
        session_id="s",
        details=RecyclePurgedDetails(dirs_purged=1, bytes_freed=2),
    )
    monkeypatch.setattr("mame_curator.copy.activity.os.write", slow_write)
    threads = [threading.Thread(target=append_activity, args=(event, log)) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert overlaps == []
    assert len(list(read_activity(log))) == 4


# ---- 04.16: a replacement naming a game this run copies --------------------------------------


@pytest.mark.parametrize("replaces", ["sf2", "sf2ce"])
def test_a_game_being_copied_is_never_the_one_replaced(tmp_path: Path, replaces: str) -> None:
    """04.16: the run recycled the file it had just copied, after listing it."""
    src, dest = _src(tmp_path, "sf2", "sf2ce"), _dest(tmp_path)
    _seed_existing_playlist(dest, [])
    plan = _plan_for(
        src,
        dest,
        "sf2",
        "sf2ce",
        conflict_strategy=ConflictStrategy.APPEND,
        append_decisions={
            "sf2ce": AppendDecision(kind=AppendDecisionKind.REPLACE_AND_RECYCLE, replaces=replaces)
        },
    )

    report = runner.run_copy(plan, data_dir=tmp_path / "data")

    assert (dest / "sf2.zip").exists()
    assert (dest / "sf2ce.zip").exists()
    assert report.recycled == ()
    assert report.overwritten == ()
    assert any(repr(replaces) in w for w in report.warnings)
