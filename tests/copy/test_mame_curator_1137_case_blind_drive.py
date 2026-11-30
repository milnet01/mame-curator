"""mame-curator-1137 (+CR-02-5): OVERWRITE's clear-out keeps every file this
run wrote, however the drive spells its name.

A FAT or exFAT drive may list `pacman.zip`, just written, under the old
entry's name `Pacman.zip`. A hard link is the same file under a second
name, so it stands in for that drive here; the second name differs by more
than case, since a Mac's own drive refuses a link differing only in case.
Matching names with case folded would be wrong on a drive that keeps case:
there `Pacman.zip` is a different, old file.
"""

from __future__ import annotations

import os
import sys
from datetime import UTC, datetime
from pathlib import Path

import pytest

from mame_curator.copy.run_recycle import recycle_unwritten_zips
from mame_curator.copy.run_state import RunState
from mame_curator.copy.types import (
    ConflictStrategy,
    CopyOutcome,
    CopyOutcomeStatus,
    CopyPlan,
)


def _plan(dest: Path) -> CopyPlan:
    return CopyPlan(
        winners=("pacman",),
        machines={},
        bios_chain={},
        source_dir=dest.parent / "src",
        dest_dir=dest,
        conflict_strategy=ConflictStrategy.OVERWRITE,
        delete_existing_zips=True,
    )


def _state(dest: Path) -> RunState:
    state = RunState(started_at=datetime.now(UTC), session_id="s")
    state.succeeded.append(
        CopyOutcome(
            short_name="pacman",
            role="winner",
            status=CopyOutcomeStatus.SUCCEEDED,
            src=dest.parent / "src" / "pacman.zip",
            dst=dest / "pacman.zip",
        )
    )
    return state


def _recycled(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    names: list[str] = []

    def spy(path: Path, **_kw: object) -> Path:
        names.append(path.name)
        return path

    monkeypatch.setattr("mame_curator.copy.run_recycle.recycle_file", spy)
    return names


@pytest.mark.skipif(sys.platform == "win32", reason="hard links stand in for a FAT listing")
def test_the_file_just_written_is_kept_under_another_name(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dest = tmp_path / "dest"
    dest.mkdir()
    (dest / "pacman.zip").write_bytes(b"new")
    os.link(dest / "pacman.zip", dest / "old-entry-name.zip")
    names = _recycled(monkeypatch)
    recycle_unwritten_zips(_plan(dest), _state(dest), data_dir=tmp_path)
    assert names == []


def test_an_old_file_differing_only_in_case_is_still_recycled(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dest = tmp_path / "dest"
    dest.mkdir()
    (dest / "pacman.zip").write_bytes(b"new")
    old = dest / "Pacman.zip"
    old.write_bytes(b"old")
    if not (dest / "pacman.zip").samefile(old) and (dest / "pacman.zip").read_bytes() == b"new":
        names = _recycled(monkeypatch)
        recycle_unwritten_zips(_plan(dest), _state(dest), data_dir=tmp_path)
        assert names == ["Pacman.zip"]
    else:
        pytest.skip("this filesystem ignores case: the two names are one file")
