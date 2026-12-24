"""Which entries a copy run's `mame.lpl` gets, and what it keeps of the old one."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from mame_curator.copy.errors import PlaylistError
from mame_curator.copy.paths import is_same_file
from mame_curator.copy.playlist import read_lpl_document
from mame_curator.copy.types import (
    ConflictStrategy,
    CopyOutcome,
    CopyOutcomeStatus,
    CopyPlan,
    PlaylistEntry,
    PreflightResult,
)

# A winner with one of these is at its destination.
_ARRIVED = frozenset({CopyOutcomeStatus.SUCCEEDED, CopyOutcomeStatus.SKIPPED_IDEMPOTENT})
# A winner with one of these did not arrive; an older copy may still be there.
_NOT_ARRIVED = frozenset({CopyOutcomeStatus.SKIPPED_MISSING_SOURCE, CopyOutcomeStatus.FAILED})


def any_game_arrived(succeeded: list[CopyOutcome], skipped: list[CopyOutcome]) -> bool:
    """Is at least one winner at its destination after this run?"""
    return any(o.role == "winner" and o.status in _ARRIVED for o in (*succeeded, *skipped))


def _entry_path(item: Any) -> str:
    """The file a playlist entry names, or "" when it names none."""
    raw = item.get("path") if isinstance(item, dict) else None
    return raw if isinstance(raw, str) else ""


def playlist_holds_only_winners(plan: CopyPlan) -> bool:
    """Does every entry of the existing playlist name one of the plan's winners?

    A CANCEL re-run is a no-op only when this holds (mame-curator-1230). A
    playlist that cannot be read does not, nor does an entry naming no file.
    """
    try:
        items = read_lpl_document(plan.playlist_file)["items"]
    except PlaylistError:
        return False
    winners = set(plan.winners)
    return all(Path(_entry_path(it)).stem in winners for it in items)


def should_cancel_for_playlist_conflict(plan: CopyPlan, pre: PreflightResult) -> bool:
    """True iff CANCEL strategy + existing playlist + the run is not a no-op.

    A no-op re-run (design § 6.4) has every winner already at dest (matching
    size+mtime) and a playlist naming only winners; such a rerun proceeds
    without asking for ``--conflict append``.
    """
    if not (
        pre.existing_playlist
        and not plan.dry_run
        and plan.conflict_strategy is ConflictStrategy.CANCEL
    ):
        return False
    every_winner_present = set(pre.already_copied) >= set(plan.winners)
    return not (every_winner_present and playlist_holds_only_winners(plan))


def existing_playlist(plan: CopyPlan) -> dict[str, Any] | None:
    """The destination playlist as it is now, settings and items; None if there is none.

    None under OVERWRITE too, which discards it. A playlist that cannot be
    read raises ``PlaylistError``: the other strategies promise to keep its
    entries, so the copy must not replace them.
    """
    if plan.conflict_strategy is ConflictStrategy.OVERWRITE:
        return None
    try:
        plan.playlist_file.stat()
    except (FileNotFoundError, NotADirectoryError):
        return None
    except OSError:
        pass  # It is there but unreadable; reading it below raises the typed error.
    return read_lpl_document(plan.playlist_file)


def build_playlist_entries(
    plan: CopyPlan,
    succeeded: list[CopyOutcome],
    skipped: list[CopyOutcome],
    failed: list[CopyOutcome],
    existing_items: list[Any],
    replaced_shorts: frozenset[str],
) -> tuple[list[PlaylistEntry], list[Any]]:
    """Compose mame.lpl: ``(new entries, old items kept)``.

    Only winners present at ``dst`` become entries, per spec § "Which winners
    become entries": the ones that arrived, and under OVERWRITE also the ones
    that did not but have an older copy there, as the old playlist is dropped
    (mame-curator-1298). ``replaced_shorts`` names only replacements that
    arrived (mame-curator-1230).
    """
    present = [o for o in (*succeeded, *skipped) if o.status in _ARRIVED]
    if plan.conflict_strategy is ConflictStrategy.OVERWRITE:
        # os.path.isfile answers False, not an error, for a file it cannot see.
        present += [
            o for o in (*skipped, *failed) if o.status in _NOT_ARRIVED and os.path.isfile(o.dst)
        ]
    entries: list[PlaylistEntry] = []
    for o in present:
        if o.role != "winner":
            continue
        machine = plan.machines.get(o.short_name)
        if machine is None:
            continue
        entries.append(
            PlaylistEntry(
                short_name=o.short_name,
                description=machine.description,
                abs_path=o.dst.resolve(),
            )
        )

    replaced = [plan.dest_dir / f"{short}.zip" for short in replaced_shorts]
    return _merge_into(_without(existing_items, replaced), entries)


def _names(entry_path: Path, zip_name: str, zip_file: Path) -> bool:
    """Is ``entry_path`` the game kept as ``zip_name``, in this folder or another?

    On a drive that ignores case, `PACMAN.ZIP` is `pacman.zip` too, so a name
    that differs only in case counts when it is the same file as ``zip_file``.
    """
    if entry_path.name == zip_name:
        return True
    same_folded = entry_path.name.casefold() == zip_name.casefold()
    return same_folded and is_same_file(entry_path, zip_file)


def _without(items: list[Any], replaced: list[Path]) -> list[Any]:
    """The old items that name none of the ``replaced`` files, unchanged."""
    by_folded_name = {p.name.casefold(): p for p in replaced}
    kept: list[Any] = []
    for it in items:
        old = Path(_entry_path(it))
        gone = by_folded_name.get(old.name.casefold())
        if gone is None or not _names(old, gone.name, gone):
            kept.append(it)
    return kept


def _is_gone(path: Path) -> bool:
    """Is there certainly no file at ``path``? False when that cannot be checked."""
    if not path.is_absolute():
        return False  # RetroArch's folder, not this app's, says where it leads
    try:
        path.stat()
    except (FileNotFoundError, NotADirectoryError):
        return True
    except (OSError, ValueError):  # ValueError: a NUL in the path
        return False
    return False


def _merge_into(
    items: list[Any], entries: list[PlaylistEntry]
) -> tuple[list[PlaylistEntry], list[Any]]:
    """Keep every old item, and add an entry only for a game that has none.

    An item for the game in another folder does not count while its file is
    still there: it may be another set, opened with another core. When that
    file is gone, the first such item is pointed at the copied file and keeps
    its core and other fields.
    """
    by_folded_name = {f"{e.short_name}.zip".casefold(): e for e in entries}
    kept = list(items)
    listed: set[str] = set()
    moved: dict[str, tuple[int, PlaylistEntry]] = {}
    for i, it in enumerate(items):
        old = Path(_entry_path(it))
        entry = by_folded_name.get(old.name.casefold())
        if entry is None or not _names(old, f"{entry.short_name}.zip", entry.abs_path):
            continue
        if old == entry.abs_path or is_same_file(old, entry.abs_path):
            listed.add(entry.short_name)
        elif _is_gone(old):
            moved.setdefault(entry.short_name, (i, entry))
    for short, (i, entry) in moved.items():
        if short not in listed:
            kept[i] = {**items[i], "path": str(entry.abs_path)}
            listed.add(short)
    return [e for e in entries if e.short_name not in listed], kept
