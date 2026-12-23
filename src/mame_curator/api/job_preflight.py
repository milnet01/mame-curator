"""The playlist check a copy job passes before it starts."""

from __future__ import annotations

from mame_curator.api.errors import PlaylistConflictCancelledError, PlaylistUnreadableError
from mame_curator.copy import ConflictStrategy, CopyPlan, PlaylistError, preflight, read_lpl
from mame_curator.copy.run_playlist import should_cancel_for_playlist_conflict


def check_playlist_conflict(plan: CopyPlan) -> None:
    """Pre-flight: raise if CANCEL would abort or APPEND cannot read the playlist.

    The API answers here rather than from the worker so the refusal is the
    start's own error, before any file is touched.
    """
    if not plan.playlist_file.exists():
        return
    if plan.conflict_strategy is ConflictStrategy.APPEND:
        try:
            read_lpl(plan.playlist_file)
        except PlaylistError as exc:
            raise PlaylistUnreadableError(str(exc)) from exc
        return
    if plan.conflict_strategy is not ConflictStrategy.CANCEL:
        return
    # The run's own test, so the start never accepts a job the worker refuses.
    if should_cancel_for_playlist_conflict(plan, preflight(plan)):
        raise PlaylistConflictCancelledError(
            f"existing playlist at {str(plan.playlist_file)!r}; "
            "use APPEND or OVERWRITE conflict strategy"
        )
