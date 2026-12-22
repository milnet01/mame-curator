"""mame-curator-1274: the copy-run findings of the 2026-11-30 code review.

Each test names the finding it locks. The theme: a run that is cancelled, or
whose playlist write fails, must leave the playlist naming files still there.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mame_curator.copy import run_recycle, run_state, runner
from mame_curator.copy.activity import append_activity
from mame_curator.copy.controller import CopyController
from mame_curator.copy.errors import ActivityLogError, CopyExecutionError, PlaylistError
from mame_curator.copy.executor import copy_one
from mame_curator.copy.recyclebin import recycle_file
from mame_curator.copy.types import (
    ActivityEvent,
    ActivityEventType,
    AppendDecision,
    AppendDecisionKind,
    ConflictStrategy,
    CopyReportStatus,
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


def _paths(dest: Path) -> list[str]:
    items = json.loads((dest / "mame.lpl").read_text(encoding="utf-8"))["items"]
    return sorted(Path(it["path"]).name for it in items)


def _overwrite_plan(src: Path, dest: Path, *winners: str) -> Any:
    return _plan(
        winners=winners,
        machines={w: _machine(w) for w in winners},
        bios_chain={},
        source_dir=src,
        dest_dir=dest,
        conflict_strategy=ConflictStrategy.OVERWRITE,
        delete_existing_zips=True,
    )


def _replace_plan(src: Path, dest: Path, *winners: str) -> Any:
    return _plan(
        winners=winners,
        machines={w: _machine(w) for w in winners},
        bios_chain={},
        source_dir=src,
        dest_dir=dest,
        conflict_strategy=ConflictStrategy.APPEND,
        append_decisions={
            "sf2ce": AppendDecision(kind=AppendDecisionKind.REPLACE_AND_RECYCLE, replaces="sf2")
        },
    )


# ---- RC30-01-1: a cancel during the clear-out --------------------------------


def test_a_cancel_during_the_clear_out_still_finishes_the_run(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-1: the cancel was read twice, so one landing mid-clear-out skipped the playlist."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path, "pacman")
    _seed_existing_playlist(dest, [{"path": str(dest / "pacman.zip"), "label": "Pac-Man"}])
    ctl = CopyController()
    real_recycle = recycle_file

    def cancel_then_recycle(path: Path, **kwargs: Any) -> Path:
        ctl.cancel(recycle_partial=True)
        return real_recycle(path, **kwargs)

    monkeypatch.setattr(run_recycle, "recycle_file", cancel_then_recycle)

    report = runner.run_copy(
        _overwrite_plan(src, dest, "mslug"), controller=ctl, data_dir=tmp_path / "data"
    )

    assert report.status is CopyReportStatus.OK
    assert (dest / "mslug.zip").exists()
    assert _paths(dest) == ["mslug.zip"]


# ---- RC30-01-2: recycling before the playlist is written ---------------------


def _failing_write(*_args: Any, **_kwargs: Any) -> None:
    raise PlaylistError("disk full")


def test_a_failed_playlist_write_recycles_nothing_on_overwrite(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-2: the clear-out ran first, so the kept old playlist named recycled zips."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path, "pacman")
    monkeypatch.setattr(runner, "write_lpl", _failing_write)

    with pytest.raises(PlaylistError):
        runner.run_copy(_overwrite_plan(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert (dest / "pacman.zip").exists()


def test_a_failed_playlist_write_recycles_nothing_on_replace(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-2: REPLACE_AND_RECYCLE moved the old zip before the playlist was written."""
    src = _src(tmp_path, "sf2ce")
    dest = _dest(tmp_path, "sf2")
    _seed_existing_playlist(dest, [{"path": str(dest / "sf2.zip"), "label": "Old SF2"}])
    monkeypatch.setattr(runner, "write_lpl", _failing_write)

    with pytest.raises(PlaylistError):
        runner.run_copy(_replace_plan(src, dest, "sf2ce"), data_dir=tmp_path / "data")

    assert (dest / "sf2.zip").exists()


# ---- RC30-01-3: a cancel after a replacement ----------------------------------


def test_a_cancel_after_a_replacement_keeps_the_old_game(tmp_path: Path) -> None:
    """RC30-01-3: the old zip went mid-run, then the cancel left its entry in the playlist."""
    src = _src(tmp_path, "sf2ce", "zzz")
    dest = _dest(tmp_path, "sf2")
    _seed_existing_playlist(dest, [{"path": str(dest / "sf2.zip"), "label": "Old SF2"}])
    ctl = CopyController()

    def cancel_after_sf2ce(short: str, done: int, total: int) -> None:
        if short == "sf2ce" and done == total:
            ctl.cancel()

    report = runner.run_copy(
        _replace_plan(src, dest, "sf2ce", "zzz"),
        controller=ctl,
        on_progress=cancel_after_sf2ce,
        data_dir=tmp_path / "data",
    )

    assert report.status is CopyReportStatus.CANCELLED
    assert (dest / "sf2.zip").read_bytes() == b"old sf2"
    assert _paths(dest) == ["sf2.zip"]
    assert report.recycled == ()
    assert report.overwritten == ()


# ---- RC30-01-5: the clear-out spares a game this run could not copy -----------


def test_the_clear_out_spares_a_failed_or_missing_source_game(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-01-5 (user ruling 2026-11-30): only zips the plan does not name are cleared out."""
    src = _src(tmp_path, "kof94", "mslug")  # "neogeo" has no source
    dest = _dest(tmp_path, "kof94", "neogeo", "pacman")
    real_copy = copy_one

    def fail_kof(src_path: Path, *args: Any, **kwargs: Any) -> Any:
        if src_path.stem == "kof94":
            raise CopyExecutionError("read error", path=src_path)
        return real_copy(src_path, *args, **kwargs)

    monkeypatch.setattr(runner, "copy_one", fail_kof)

    report = runner.run_copy(
        _overwrite_plan(src, dest, "kof94", "mslug", "neogeo"), data_dir=tmp_path / "data"
    )

    assert (dest / "kof94.zip").read_bytes() == b"old kof94"
    assert (dest / "neogeo.zip").read_bytes() == b"old neogeo"
    assert not (dest / "pacman.zip").exists()
    assert [r.original_path.name for r in report.recycled] == ["pacman.zip"]


# ---- mame-curator-1291: the closing activity entry -----------------------------


def _only_the_start_is_logged(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail_at_the_end(event: ActivityEvent, **kwargs: Any) -> None:
        if event.event_type is not ActivityEventType.COPY_STARTED:
            raise ActivityLogError("failed to write activity event")
        append_activity(event, **kwargs)

    monkeypatch.setattr(run_state, "append_activity", fail_at_the_end)


def test_a_finished_copy_stays_finished_when_its_entry_will_not_write(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """mame-curator-1291: every file and the playlist were written, yet it was an ERROR."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path)
    _only_the_start_is_logged(monkeypatch)

    report = runner.run_copy(_overwrite_plan(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert report.status is CopyReportStatus.OK
    assert _paths(dest) == ["mslug.zip"]
    assert any("activity log" in w for w in report.warnings)


def test_an_early_cancel_stays_a_cancel_when_its_entry_will_not_write(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """mame-curator-1291: the same for a copy cancelled before its first file."""
    src = _src(tmp_path, "mslug")
    dest = _dest(tmp_path)
    ctl = CopyController()
    ctl.cancel()
    _only_the_start_is_logged(monkeypatch)

    report = runner.run_copy(
        _overwrite_plan(src, dest, "mslug"), controller=ctl, data_dir=tmp_path / "data"
    )

    assert report.status is CopyReportStatus.CANCELLED
    assert any("activity log" in w for w in report.warnings)


# ---- RC30-01-9: a second cancel ----------------------------------------------


def test_a_second_cancel_does_not_undo_a_recycle_request() -> None:
    """RC30-01-9: the second call replaced the first call's recycle_partial."""
    ctl = CopyController()
    ctl.cancel(recycle_partial=True)
    ctl.cancel()

    assert ctl.recycle_partial is True


# ---- RC30-01-10: a winner named twice ----------------------------------------


def test_a_winner_named_twice_is_copied_once(tmp_path: Path) -> None:
    """RC30-01-10: it was copied twice, listed twice, and given two playlist entries."""
    src = _src(tmp_path, "mslug", "pacman")
    dest = _dest(tmp_path)
    plan = _overwrite_plan(src, dest, "pacman", "mslug", "pacman")

    report = runner.run_copy(plan, data_dir=tmp_path / "data")

    assert plan.winners == ("pacman", "mslug")
    assert report.plan_summary.winners_count == 2
    assert [o.short_name for o in report.succeeded] == ["mslug", "pacman"]
    assert report.skipped == ()
    assert _paths(dest) == ["mslug.zip", "pacman.zip"]
