"""mame-curator-1291: the playlist findings of the 2026-12-07 copy-engine review.

Each test names the finding it locks. The theme: a copy never drops what the
user or RetroArch put in the playlist.
"""

from __future__ import annotations

import contextlib
import errno
import json
import os
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mame_curator.copy import runner
from mame_curator.copy.errors import PlaylistError
from mame_curator.copy.types import (
    AppendDecision,
    AppendDecisionKind,
    ConflictStrategy,
    CopyPlan,
    CopyReportStatus,
)
from tests.copy._runner_helpers import _machine, _plan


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


def _current(src: Path, dest: Path, *names: str) -> None:
    """Put each game at ``dest`` as an earlier copy left it."""
    for name in names:
        shutil.copy2(src / f"{name}.zip", dest / f"{name}.zip")


def _entry(path: Path, **fields: Any) -> dict[str, Any]:
    return {"path": str(path), "label": path.stem, "core_path": "/cores/mame.so", **fields}


def _write(dest: Path, *items: Any) -> bytes:
    """A playlist as RetroArch leaves it: its own settings, and its own layout."""
    doc = {"version": "1.5", "default_core_path": "/cores/mame.so", "items": list(items)}
    data = json.dumps(doc).encode()
    (dest / "mame.lpl").write_bytes(data)
    return data


def _during_the_copy(act: Callable[[], object]) -> Callable[[str, int, int], None]:
    def on_progress(_short: str, _done: int, _total: int) -> None:
        act()

    return on_progress


def _read(dest: Path) -> dict[str, Any]:
    doc: dict[str, Any] = json.loads((dest / "mame.lpl").read_text(encoding="utf-8"))
    return doc


# ---- 04.4: a re-run under CANCEL -------------------------------------------------


def test_a_rerun_with_nothing_new_leaves_the_playlist_alone(tmp_path: Path) -> None:
    """04.4: the CLI's default re-run reset the playlist's settings and every game's core."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _current(src, dest, "mslug")
    before = _write(dest, _entry(dest / "mslug.zip"))

    report = runner.run_copy(_plan_for(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert report.status is CopyReportStatus.OK
    assert (dest / "mame.lpl").read_bytes() == before


def test_a_rerun_adds_only_the_games_the_playlist_lacks(tmp_path: Path) -> None:
    """04.4: a winner already copied but not listed is added; the rest stays as it was."""
    src, dest = _src(tmp_path, "mslug", "pacman"), _dest(tmp_path)
    _current(src, dest, "mslug", "pacman")
    old = _entry(dest / "mslug.zip")
    _write(dest, old)

    runner.run_copy(_plan_for(src, dest, "mslug", "pacman"), data_dir=tmp_path / "data")

    doc = _read(dest)
    assert old in doc["items"]
    assert sorted(Path(it["path"]).name for it in doc["items"]) == ["mslug.zip", "pacman.zip"]
    assert doc["default_core_path"] == "/cores/mame.so"


def test_a_rerun_after_a_move_points_the_entry_at_the_new_folder(tmp_path: Path) -> None:
    """04.4: an entry naming the old folder is corrected and keeps its core."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _current(src, dest, "mslug")
    _write(dest, _entry(tmp_path / "old folder" / "mslug.zip"))

    runner.run_copy(_plan_for(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert _read(dest)["items"] == [_entry((dest / "mslug.zip").resolve())]


def test_a_playlist_made_during_a_first_copy_is_kept(tmp_path: Path) -> None:
    """04.4: CANCEL promises to replace no playlist, one made mid-copy included."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    scanned = _entry(tmp_path / "elsewhere" / "pacman.zip")

    runner.run_copy(
        _plan_for(src, dest, "mslug"),
        on_progress=_during_the_copy(lambda: _write(dest, scanned)),
        data_dir=tmp_path / "data",
    )

    items = _read(dest)["items"]
    assert scanned in items
    assert [Path(it["path"]).name for it in items if it != scanned] == ["mslug.zip"]


# ---- 04.6: an edit made during an APPEND copy ----------------------------------------


def _append(src: Path, dest: Path, *winners: str) -> CopyPlan:
    return _plan_for(src, dest, *winners, conflict_strategy=ConflictStrategy.APPEND)


def test_append_keeps_an_edit_made_during_the_copy(tmp_path: Path) -> None:
    """04.6: the playlist was read once, at the start, and written back hours later."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _write(dest, _entry(dest / "sf2.zip"))
    edited = _entry(dest / "sf2.zip", core_path="/cores/fbneo.so")

    runner.run_copy(
        _append(src, dest, "mslug"),
        on_progress=_during_the_copy(lambda: _write(dest, edited)),
        data_dir=tmp_path / "data",
    )

    assert edited in _read(dest)["items"]


def test_append_leaves_a_playlist_it_can_no_longer_read(tmp_path: Path) -> None:
    """04.6: a playlist that broke during the copy is refused, not replaced."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _write(dest, _entry(dest / "sf2.zip"))

    with pytest.raises(PlaylistError):
        runner.run_copy(
            _append(src, dest, "mslug"),
            on_progress=_during_the_copy(
                lambda: (dest / "mame.lpl").write_bytes(b"not a playlist")
            ),
            data_dir=tmp_path / "data",
        )

    assert (dest / "mame.lpl").read_bytes() == b"not a playlist"
    assert (dest / "mslug.zip").exists()


def test_append_keeps_the_old_entries_when_the_playlist_vanishes(tmp_path: Path) -> None:
    """04.6: a playlist gone by the end is rebuilt from what the copy read at the start."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    old = _entry(dest / "sf2.zip")
    _write(dest, old)

    runner.run_copy(
        _append(src, dest, "mslug"),
        on_progress=_during_the_copy((dest / "mame.lpl").unlink),
        data_dir=tmp_path / "data",
    )

    assert old in _read(dest)["items"]


def test_append_rewrites_a_vanished_playlist_with_nothing_to_add(tmp_path: Path) -> None:
    """With every game already listed, the write was skipped and no playlist was left."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    old = _entry(dest / "mslug.zip")
    _write(dest, old)

    runner.run_copy(
        _append(src, dest, "mslug"),
        on_progress=_during_the_copy((dest / "mame.lpl").unlink),
        data_dir=tmp_path / "data",
    )

    doc = _read(dest)
    assert doc["items"] == [old]
    assert doc["default_core_path"] == "/cores/mame.so"


# ---- a game APPEND finds already listed -------------------------------------------------


@pytest.mark.parametrize("already_copied", [True, False])
def test_append_leaves_a_listed_game_as_it_was(tmp_path: Path, already_copied: bool) -> None:
    """Its entry was rewritten, which put the core chosen for it back to DETECT."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    if already_copied:
        _current(src, dest, "mslug")
    before = _write(dest, _entry(dest / "mslug.zip"))

    runner.run_copy(_append(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert (dest / "mslug.zip").exists()
    assert (dest / "mame.lpl").read_bytes() == before


def test_append_after_a_move_points_the_entry_at_the_new_folder(tmp_path: Path) -> None:
    """The entry follows the game to the new ROM folder and keeps its core."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _write(dest, _entry(tmp_path / "old folder" / "mslug.zip"))

    runner.run_copy(_append(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert _read(dest)["items"] == [_entry((dest / "mslug.zip").resolve())]


@pytest.mark.parametrize("strategy", [ConflictStrategy.APPEND, ConflictStrategy.CANCEL])
def test_a_game_still_in_another_folder_keeps_its_entry(
    tmp_path: Path, strategy: ConflictStrategy
) -> None:
    """The entry was pointed at the new file, so the old game was lost and its core misused."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _current(src, dest, "mslug")
    (tmp_path / "mame 2003").mkdir()
    (tmp_path / "mame 2003" / "mslug.zip").write_bytes(b"an older set")
    old = _entry(tmp_path / "mame 2003" / "mslug.zip", core_path="/cores/mame2003.so")
    _write(dest, old)

    runner.run_copy(
        _plan_for(src, dest, "mslug", conflict_strategy=strategy), data_dir=tmp_path / "data"
    )

    new, kept = _read(dest)["items"]
    assert kept == old
    assert new["path"] == str((dest / "mslug.zip").resolve())
    assert new["core_path"] == "DETECT"


@pytest.mark.parametrize("folder", ["unreadable", "relative"])
def test_an_entry_whose_file_cannot_be_checked_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, folder: str
) -> None:
    """Only a file known to be gone lets its entry be pointed elsewhere."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    listed = Path("roms/mslug.zip") if folder == "relative" else tmp_path / folder / "mslug.zip"
    old = _entry(listed)
    _write(dest, old)
    real_stat = Path.stat

    def stat(self: Path, **kwargs: Any) -> os.stat_result:
        if folder == "unreadable" and self == listed:
            raise PermissionError(errno.EACCES, os.strerror(errno.EACCES), str(self))
        return real_stat(self, **kwargs)

    monkeypatch.setattr(Path, "stat", stat)
    runner.run_copy(_append(src, dest, "mslug"), data_dir=tmp_path / "data")

    items = _read(dest)["items"]
    assert old in items
    assert len(items) == 2


def test_append_does_not_list_a_game_twice_after_a_move(tmp_path: Path) -> None:
    """With the copied file listed too, the old folder's entry is not turned into a second one."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    before = _write(dest, _entry(tmp_path / "old folder" / "mslug.zip"), _entry(dest / "mslug.zip"))

    runner.run_copy(_append(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert (dest / "mame.lpl").read_bytes() == before


# ---- 04.12: a drive that ignores case --------------------------------------------------


def test_append_lists_a_file_spelled_in_capitals_only_once(tmp_path: Path) -> None:
    """04.12: on a drive that ignores case, `PACMAN.ZIP` and `pacman.zip` are one file."""
    src, dest = _src(tmp_path, "pacman"), _dest(tmp_path)
    _current(src, dest, "pacman")
    with contextlib.suppress(FileExistsError):  # this drive ignores case already
        os.link(dest / "pacman.zip", dest / "PACMAN.ZIP")
    old = _entry(dest / "PACMAN.ZIP")
    _write(dest, old)

    runner.run_copy(_append(src, dest, "pacman"), data_dir=tmp_path / "data")

    assert _read(dest)["items"] == [old]


def test_a_replaced_entry_spelled_in_capitals_goes(tmp_path: Path) -> None:
    """04.12: the same for the entry a REPLACE names."""
    src, dest = _src(tmp_path, "sf2ce"), _dest(tmp_path, "sf2")
    with contextlib.suppress(FileExistsError):
        os.link(dest / "sf2.zip", dest / "SF2.ZIP")
    _write(dest, _entry(dest / "SF2.ZIP"))
    plan = _plan_for(
        src,
        dest,
        "sf2ce",
        conflict_strategy=ConflictStrategy.APPEND,
        append_decisions={"sf2ce": AppendDecision(kind=AppendDecisionKind.REPLACE, replaces="sf2")},
    )

    runner.run_copy(plan, data_dir=tmp_path / "data")

    assert [Path(it["path"]).name for it in _read(dest)["items"]] == ["sf2ce.zip"]


def test_append_keeps_another_game_that_shares_the_file(tmp_path: Path) -> None:
    """04.12: two names hard-linked to one file are still two games."""
    src, dest = _src(tmp_path, "pacman"), _dest(tmp_path)
    _current(src, dest, "pacman")
    os.link(dest / "pacman.zip", dest / "puckman.zip")
    twin = _entry(dest / "puckman.zip")
    _write(dest, twin)

    runner.run_copy(_append(src, dest, "pacman"), data_dir=tmp_path / "data")

    assert twin in _read(dest)["items"]


# ---- 04.13: entries this app does not understand ------------------------------------------


_ODD_ENTRIES = ["a note", {"label": "no path"}, {"path": 5}, {"path": "", "label": "empty"}]


def test_append_keeps_entries_it_does_not_understand(tmp_path: Path) -> None:
    """04.13: they were dropped, though the spec promises them back exactly as read."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _write(dest, *_ODD_ENTRIES)

    runner.run_copy(_append(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert _read(dest)["items"][1:] == _ODD_ENTRIES


@pytest.mark.parametrize("odd", _ODD_ENTRIES)
def test_an_odd_entry_makes_a_rerun_a_conflict(tmp_path: Path, odd: Any) -> None:
    """04.13: it names no winner, so CANCEL does not treat the re-run as a no-op."""
    src, dest = _src(tmp_path, "mslug"), _dest(tmp_path)
    _current(src, dest, "mslug")
    before = _write(dest, _entry(dest / "mslug.zip"), odd)

    report = runner.run_copy(_plan_for(src, dest, "mslug"), data_dir=tmp_path / "data")

    assert report.status is CopyReportStatus.CANCELLED_PLAYLIST_CONFLICT
    assert (dest / "mame.lpl").read_bytes() == before
