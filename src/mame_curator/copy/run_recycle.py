"""The recycle passes that end a copy run.

OVERWRITE's clear-out, REPLACE_AND_RECYCLE's old games and a cancel's undo.
"""

from __future__ import annotations

import logging
import os
import shutil
from pathlib import Path

from mame_curator.copy.errors import CopyError
from mame_curator.copy.paths import file_id, is_safe_short_name, zip_path
from mame_curator.copy.recyclebin import recycle_file
from mame_curator.copy.run_state import RunState
from mame_curator.copy.types import AppendDecisionKind, CopyOutcome, CopyPlan, RecycleRecord

logger = logging.getLogger(__name__)


def recycle_and_record(path: Path, reason: str, state: RunState, *, data_dir: Path) -> bool:
    """Recycle ``path`` and record it in ``state``; return whether it moved.

    A failure becomes a report warning and the run goes on: the copies it is
    tidying up after are done. OSError too, because the session lock can
    raise a raw PermissionError (mame-curator-1192). repr: the name comes
    from DAT data.
    """
    try:
        new_path = recycle_file(
            path, reason=reason, session_id=state.session_id, recycle_root=data_dir / "recycle"
        )
    except (OSError, CopyError) as exc:
        logger.warning("recycle of %r failed (%s): %s", str(path), reason, exc)
        state.warnings.append(f"recycle of {path.name!r} failed: {exc}")
        return False
    state.recycled.append(RecycleRecord(original_path=path, recycled_path=new_path, reason=reason))
    return True


def recycle_unwritten_zips(plan: CopyPlan, state: RunState, *, data_dir: Path) -> None:
    """OVERWRITE with delete_existing_zips: recycle every dest zip the plan does not name."""
    # Every planned file is this run's: one copied or already current is in
    # the new playlist, and one that failed or had no source keeps its old
    # copy, which may be a BIOS the copied games need (mame-curator-1274).
    ours = [*state.succeeded, *state.skipped, *state.failed]
    wrote = {o.dst.name for o in ours}
    # mame-curator-1137: a FAT or exFAT drive may list a file this run wrote
    # under the old entry's spelling (`Pacman.zip` for `pacman.zip`), so a
    # file is also ours when it is the same file. Folding case instead would
    # spare an old file on a drive that keeps case.
    wrote_ids = {file_id(o.dst) for o in ours} - {None}
    # Any case: `PACMAN.ZIP` is a zip on every platform (mame-curator-1275).
    old = [
        existing
        for existing in plan.dest_dir.glob("*.zip", case_sensitive=False)
        if existing.name not in wrote and file_id(existing) not in wrote_ids
    ]
    if old and not _recycle_bin_has_room(plan.dest_dir, data_dir, old):
        state.warnings.append(
            "old files left in place: not enough free space for them in the recycle bin"
        )
        return
    for existing in old:
        recycle_and_record(existing, "OVERWRITE_DELETE_EXISTING", state, data_dir=data_dir)


def recycle_replaced_zips(plan: CopyPlan, state: RunState, *, data_dir: Path) -> None:
    """REPLACE_AND_RECYCLE: move each replaced game's old zip, after the playlist is written."""
    old: list[Path] = []
    for record in state.overwritten:
        decision = plan.append_decisions.get(record.new_short)
        if decision is None or decision.kind is not AppendDecisionKind.REPLACE_AND_RECYCLE:
            continue
        if not is_safe_short_name(record.old_short):
            continue  # warned when the replacement was recorded
        old_zip = zip_path(plan.dest_dir, record.old_short)
        try:
            old_zip.stat()
        except (FileNotFoundError, NotADirectoryError):
            continue  # listed in the playlist, but not on the drive
        except OSError:
            pass  # there but unreadable: the move fails and its warning says why
        if old_zip not in old:
            old.append(old_zip)
    if old and not _recycle_bin_has_room(plan.dest_dir, data_dir, old):
        state.warnings.append(
            "replaced games left in place: not enough free space for them in the recycle bin"
        )
        return
    for old_zip in old:
        recycle_and_record(old_zip, "REPLACE_AND_RECYCLE", state, data_dir=data_dir)


def _drive_of(path: Path) -> int | None:
    """The device ``path``, or its nearest existing parent, lives on; None if unknown."""
    for p in [path, *path.parents]:
        try:
            return os.stat(p).st_dev
        except OSError:
            continue
    return None


def _recycle_bin_has_room(dest_dir: Path, data_dir: Path, files: list[Path]) -> bool:
    """Can the recycle bin take ``files`` without filling the app's own drive?

    A move within one drive is a rename and needs no room. Across drives it
    is a copy, and a full data drive breaks the activity log and config
    saves, so the caller moves none of them instead (mame-curator-1275).
    """
    dest_drive, data_drive = _drive_of(dest_dir), _drive_of(data_dir)
    if dest_drive is not None and dest_drive == data_drive:
        return True
    needed = 0
    for f in files:
        try:
            needed += f.stat().st_size
        except OSError:
            continue  # gone already; nothing to move
    anchor = next((p for p in [data_dir, *data_dir.parents] if os.path.exists(p)), None)
    try:
        free = shutil.disk_usage(anchor).free if anchor is not None else 0
    except OSError:
        return False
    return needed < free


def recycle_partial_copy(state: RunState, *, data_dir: Path) -> None:
    """Undo a cancelled run: recycle every file it copied, winners and BIOS alike.

    copy/spec.md § Pause / resume / cancel. A file that could not be recycled
    is still at the destination, so it stays in ``succeeded`` (mame-curator-1230).
    So does one that overwrote a file already there: that file is gone, and
    the old playlist may name it (mame-curator-1285). With too little room in
    the recycle bin for them all, every file stays.
    """
    undo = [o.dst for o in state.succeeded if o.dst not in state.replaced_at_dst]
    if undo and not _recycle_bin_has_room(undo[0].parent, data_dir, undo):
        state.warnings.append(
            "copied files left in place: not enough free space for them in the recycle bin"
        )
        return
    stayed: list[CopyOutcome] = []
    for outcome in tuple(state.succeeded):
        if outcome.dst in state.replaced_at_dst:
            state.warnings.append(
                f"kept {outcome.dst.name!r}: it replaced an older copy that is now gone"
            )
            stayed.append(outcome)
        elif not recycle_and_record(
            outcome.dst, "CANCELLED_RECYCLE_PARTIAL", state, data_dir=data_dir
        ):
            stayed.append(outcome)
    state.succeeded[:] = stayed
