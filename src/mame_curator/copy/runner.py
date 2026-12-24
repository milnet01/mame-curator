"""Top-level orchestrator: run a CopyPlan, return a CopyReport.

The run's record and its report are in `run_state.py`, the playlist's entries
in `run_playlist.py`, and the end-of-run recycle passes in `run_recycle.py`.
"""

from __future__ import annotations

import functools
import logging
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from mame_curator.copy.bios import resolve_bios_dependencies
from mame_curator.copy.controller import CopyController
from mame_curator.copy.errors import CopyError, UnsafeShortNameError
from mame_curator.copy.executor import copy_one, remove_stale_tmps
from mame_curator.copy.paths import is_safe_short_name, zip_path
from mame_curator.copy.playlist import write_lpl
from mame_curator.copy.preflight import preflight
from mame_curator.copy.run_playlist import (
    any_game_arrived,
    build_playlist_entries,
    existing_playlist,
    should_cancel_for_playlist_conflict,
)
from mame_curator.copy.run_recycle import (
    recycle_partial_copy,
    recycle_replaced_zips,
    recycle_unwritten_zips,
)
from mame_curator.copy.run_state import (
    RunState,
    finish_early,
    finish_report,
    log_started,
    make_plan_summary,
    new_session_id,
    record_crash,
)
from mame_curator.copy.types import (
    AppendDecision,
    AppendDecisionKind,
    ConflictStrategy,
    CopyOutcome,
    CopyOutcomeStatus,
    CopyPlan,
    CopyReport,
    CopyReportStatus,
    OverwriteRecord,
)

logger = logging.getLogger(__name__)

# Typed as Literal so CopyOutcome.role narrows without `# type: ignore`.
_Role = Literal["winner", "bios"]
_Progress = Callable[[str, int, int], None]


def run_copy(
    plan: CopyPlan,
    *,
    controller: CopyController | None = None,
    on_progress: _Progress | None = None,
    data_dir: Path = Path("data"),
    on_crash: Callable[[CopyReport], None] | None = None,
) -> CopyReport:
    """Execute a CopyPlan; return a CopyReport. See spec.md for the full contract.

    mame-curator-1157: an unexpected exception after `copy_started` adds a
    `copy_aborted` event and hands an `ERROR` report of the files done so far
    to ``on_crash``; then the exception propagates unchanged.
    """
    state = RunState(started_at=datetime.now(UTC), session_id=new_session_id())
    try:
        return _run_copy(
            plan,
            ctl=controller or CopyController(),
            on_progress=on_progress,
            data_dir=data_dir,
            state=state,
        )
    except Exception as exc:
        if state.started:
            record_crash(state, exc, plan=plan, data_dir=data_dir, on_crash=on_crash)
        raise


def _run_copy(
    plan: CopyPlan,
    *,
    ctl: CopyController,
    on_progress: _Progress | None,
    data_dir: Path,
    state: RunState,
) -> CopyReport:
    bios_set, bios_warnings = resolve_bios_dependencies(plan.winners, plan.bios_chain)
    plan_summary = make_plan_summary(plan, len(bios_set))
    state.plan_summary, state.bios_set = plan_summary, bios_set

    # mame-curator-1152: before copy_started, so a refused playlist leaves no
    # started copy in the activity log and no file touched.
    pre = preflight(plan)
    appending = plan.conflict_strategy is ConflictStrategy.APPEND
    playlist_at_start = existing_playlist(plan) if appending else None
    log_started(plan, state, plan_summary, data_dir=data_dir)

    # repr: the BIOS name comes from DAT data.
    state.warnings.extend(f"{w.name!r}: {w.kind}" for w in bios_warnings)

    if should_cancel_for_playlist_conflict(plan, pre):
        status = CopyReportStatus.CANCELLED_PLAYLIST_CONFLICT
        return finish_early(plan, state, plan_summary, status, data_dir=data_dir)
    if ctl.should_cancel():  # cancelled before any work
        return finish_early(
            plan, state, plan_summary, CopyReportStatus.CANCELLED, data_dir=data_dir
        )

    if not plan.dry_run:
        remove_stale_tmps(plan.dest_dir)

    # Winners first (preserves the "winner" role), then BIOS.
    work: list[tuple[str, _Role]] = [(w, "winner") for w in sorted(plan.winners)]
    work += [(b, "bios") for b in sorted(bios_set)]
    for short, role in work:
        ctl.wait_if_paused()  # pause boundary
        if ctl.should_cancel():
            break
        _copy_item(plan, short, role, state=state, on_progress=on_progress, data_dir=data_dir)

    # mame-curator-1274: the cancel is read once, here. A cancel after this
    # point does not stop the run's finish.
    cancelled_mid = ctl.should_cancel()
    if cancelled_mid:
        # Nothing old was moved and the playlist is not written, so the old
        # playlist still names files that are there, and no entry was replaced.
        state.overwritten.clear()
        if ctl.recycle_partial and not plan.dry_run:
            recycle_partial_copy(state, data_dir=data_dir)
    elif not plan.dry_run:
        _finish_files(plan, state, playlist_at_start, data_dir=data_dir)

    return finish_report(plan, state, plan_summary, cancelled=cancelled_mid, data_dir=data_dir)


def _finish_files(
    plan: CopyPlan, state: RunState, at_start: dict[str, Any] | None, *, data_dir: Path
) -> None:
    """Write the playlist, then recycle the old files the run asked to remove."""
    overwriting = plan.conflict_strategy is ConflictStrategy.OVERWRITE
    # mame-curator-1298: an unplugged source would otherwise empty the playlist,
    # and recycle the old games with it.
    if overwriting and plan.winners and not any_game_arrived(state.succeeded, state.skipped):
        state.nothing_copied = True
        state.warnings.append(
            "No game was copied. The playlist was left as it was, and no old file was removed."
        )
        return
    _write_playlist(plan, state, at_start)
    # Old files go only after the new playlist is written, so a failed
    # write leaves the old playlist naming files still there.
    if overwriting and plan.delete_existing_zips:
        recycle_unwritten_zips(plan, state, data_dir=data_dir)
    recycle_replaced_zips(plan, state, data_dir=data_dir)


def _write_playlist(plan: CopyPlan, state: RunState, at_start: dict[str, Any] | None) -> None:
    """Write the run's playlist; only replacements that arrived drop their old entries.

    Only arrived replacements are recorded (mame-curator-1230). The playlist
    is read again here, as the user or RetroArch may have changed it during a
    long copy; ``at_start`` stands in when it has gone since. One still
    there with nothing to change is not written.
    """
    current = existing_playlist(plan)
    playlist = current or at_start
    replaced = frozenset(r.old_short for r in state.overwritten)
    old_items = playlist["items"] if playlist is not None else []
    entries, kept = build_playlist_entries(
        plan, state.succeeded, state.skipped, state.failed, old_items, replaced
    )
    if current is not None and not entries and kept == old_items:
        return
    write_lpl(plan.playlist_file, entries, kept=kept, base=playlist)


def _record_failure(
    plan: CopyPlan,
    short: str,
    role: _Role,
    exc: Exception,
    *,
    paths: tuple[Path, Path] | None = None,
    state: RunState,
    on_progress: _Progress | None,
) -> None:
    """Record a file that failed; without ``paths``, its folders stand in for them."""
    src, dst = paths or (plan.source_dir, plan.dest_dir)
    failure = CopyOutcome(
        short_name=short,
        role=role,
        status=CopyOutcomeStatus.FAILED,
        src=src,
        dst=dst,
        error=str(exc),
    )
    _record_unfinished(state.failed, failure, on_progress)


def _record_unfinished(
    bucket: list[CopyOutcome], outcome: CopyOutcome, on_progress: _Progress | None
) -> None:
    """Record a file that was skipped or failed, and tick it done.

    mame-curator-1103: a skipped or failed file reports one done == total
    tick so a progress consumer counts it as processed and the counter can
    reach files_total.
    """
    bucket.append(outcome)
    if on_progress is not None:
        on_progress(outcome.short_name, 0, 0)


def _copy_item(
    plan: CopyPlan,
    short: str,
    role: _Role,
    *,
    state: RunState,
    on_progress: _Progress | None,
    data_dir: Path,
) -> None:
    """Copy, skip or fail one file of the run, recording its outcome in ``state``."""
    try:
        src, dst = zip_path(plan.source_dir, short), zip_path(plan.dest_dir, short)
    except UnsafeShortNameError as exc:
        _record_failure(plan, short, role, exc, state=state, on_progress=on_progress)
        return

    def skip(status: CopyOutcomeStatus) -> None:
        outcome = CopyOutcome(short_name=short, role=role, status=status, src=src, dst=dst)
        _record_unfinished(state.skipped, outcome, on_progress)

    try:
        size = src.stat().st_size
    except (FileNotFoundError, NotADirectoryError):
        skip(CopyOutcomeStatus.SKIPPED_MISSING_SOURCE)
        return
    except OSError as exc:  # there but unreadable, as on a failing or unplugged drive
        logger.warning("cannot read %r: %s", str(src), exc)
        _record_failure(
            plan, short, role, exc, paths=(src, dst), state=state, on_progress=on_progress
        )
        return

    decision = _append_decision(plan, short, role)
    if decision is not None and decision.kind is AppendDecisionKind.KEEP_EXISTING:
        skip(CopyOutcomeStatus.SKIPPED_EXISTING_VERSION)
        return

    if plan.dry_run:
        # Pretend success without writing.
        state.succeeded.append(
            CopyOutcome(
                short_name=short,
                role=role,
                status=CopyOutcomeStatus.SUCCEEDED,
                src=src,
                dst=dst,
                bytes=size,
            )
        )
        state.bytes_copied += size
        if on_progress is not None:
            on_progress(short, size, size)
        arrived = True
    else:
        arrived = _copy_file(plan, short, role, src, dst, state=state, on_progress=on_progress)

    # The old version goes only once the new one is in place, so a failed
    # copy never loses the game (mame-curator-1230).
    if decision is not None and arrived:
        _replace_existing(plan, short, decision, state=state)


def _append_decision(plan: CopyPlan, short: str, role: _Role) -> AppendDecision | None:
    """The caller's decision for a winner that conflicts with the APPEND playlist.

    Presence of `short` in plan.append_decisions IS the conflict signal;
    `replaces` names which existing entry is targeted. Absent, as from every
    caller today (copy/spec.md), the winner is added alongside existing entries.
    """
    if role != "winner" or plan.conflict_strategy is not ConflictStrategy.APPEND:
        return None
    return plan.append_decisions.get(short)


def _replace_existing(
    plan: CopyPlan, short: str, decision: AppendDecision, *, state: RunState
) -> None:
    """REPLACE / REPLACE_AND_RECYCLE: record the replaced entry.

    Without `replaces`, no record is made (the winner still copies normally);
    nor when it names a game this run copies, whose file and entry must stay.
    The old zip is recycled by `recycle_replaced_zips`, after the playlist is
    written (mame-curator-1274).
    """
    if decision.replaces is None:
        return
    replaced_short = decision.replaces
    if replaced_short in plan.winners or replaced_short in state.bios_set:
        state.warnings.append(f"not replacing {replaced_short!r}: this copy includes it")
        return
    state.overwritten.append(OverwriteRecord(old_short=replaced_short, new_short=short))
    if not is_safe_short_name(replaced_short):
        state.warnings.append(f"not recycling {replaced_short!r}: not a plain game name")


def _copy_file(
    plan: CopyPlan,
    short: str,
    role: _Role,
    src: Path,
    dst: Path,
    *,
    state: RunState,
    on_progress: _Progress | None,
) -> bool:
    """Copy one file for real; a copy error fails that file and the run goes on.

    Returns whether the file is now at ``dst`` (copied, or already current).
    """
    per_file_progress: Callable[[int, int], None] | None = (
        functools.partial(on_progress, short) if on_progress is not None else None
    )
    try:
        # Inside the try: before 3.14, exists() can raise on EACCES or EIO.
        existed = dst.exists()
        outcome = copy_one(src, dst, short_name=short, role=role, progress=per_file_progress)
    except (OSError, CopyError) as exc:
        # FP05 A3: narrowed from `except Exception`. CopyError is the
        # project's typed failure mode (`copy/spec.md` § Errors); OSError
        # is defense-in-depth for any path that doesn't transit
        # CopyExecutionError. MemoryError, RecursionError, and other
        # non-OSError Exceptions propagate — continuing the loop after
        # OOM is exactly wrong.
        logger.exception("copy_one(short=%r, role=%s) failed", short, role)
        _record_failure(
            plan, short, role, exc, paths=(src, dst), state=state, on_progress=on_progress
        )
        return False

    if outcome.status is CopyOutcomeStatus.SUCCEEDED:
        state.succeeded.append(outcome)
        if existed:
            state.replaced_at_dst.add(dst)
        state.bytes_copied += outcome.bytes
        return True
    if outcome.status is CopyOutcomeStatus.SKIPPED_IDEMPOTENT:
        state.skipped.append(outcome)
        if on_progress is not None:
            on_progress(short, outcome.bytes, outcome.bytes)
        return True
    # The source went missing after the runner's own check; it was left
    # out of the report altogether before (mame-curator-1230).
    _record_unfinished(state.skipped, outcome, on_progress)
    return False
