"""Preflight: validate a CopyPlan against source/destination filesystems."""

from __future__ import annotations

import contextlib
import os
import shutil
import tempfile
from pathlib import Path

from mame_curator.copy.bios import resolve_bios_dependencies

# The copy's own "already there" test, so the estimate and the copy agree.
from mame_curator.copy.executor import _is_idempotent
from mame_curator.copy.paths import is_safe_short_name
from mame_curator.copy.types import CopyPlan, PreflightResult


def _can_write_in(folder: Path) -> bool:
    """Create and remove a uniquely named file in ``folder``; True if both work.

    mame-curator-1153: ``os.access`` misreports on some network and FUSE
    filesystems and ignores Windows ACLs, so the probe really writes.
    """
    try:
        fd, name = tempfile.mkstemp(prefix=".mame-curator-write-test-", dir=folder)
    except OSError:
        return False
    try:
        os.close(fd)
    finally:
        with contextlib.suppress(OSError):
            Path(name).unlink()
    return True


def _can_create_dir(target: Path) -> bool:
    # The nearest existing folder (the target itself, or its first existing
    # parent) must be a folder this process can write into.
    for parent in [target, *target.parents]:
        if os.path.exists(parent):
            return os.path.isdir(parent) and _can_write_in(parent)
    return False


def _size_or_zero(p: Path) -> int:
    try:
        return p.stat().st_size if p.exists() else 0
    except OSError:
        return 0


def _already_at_dest(plan: CopyPlan, short: str) -> bool:
    """Is ``short``'s zip at dest and current, by the copy's own size+mtime test?"""
    src = plan.source_dir / f"{short}.zip"
    return src.exists() and _is_idempotent(src, plan.dest_dir / f"{short}.zip")


def _nearest_existing(path: Path) -> Path | None:
    """``path`` or its nearest parent that exists, where free space can be measured."""
    return next((p for p in [path, *path.parents] if os.path.exists(p)), None)


def preflight(plan: CopyPlan) -> PreflightResult:
    """Check source/destination filesystems; return PreflightResult (never raises).

    A file that cannot be read counts as missing, or as not already copied.
    """
    missing: list[str] = []
    already: list[str] = []
    for short in plan.winners:
        if not is_safe_short_name(short):
            # copy/spec.md § CopyPlan: preflight counts it missing; the run fails it.
            missing.append(short)
            continue
        src = plan.source_dir / f"{short}.zip"
        # os.path never raises; Path.exists() can before Python 3.14 (mame-curator-1275).
        if not os.path.exists(src):
            missing.append(short)
            continue
        try:
            if _is_idempotent(src, plan.dest_dir / f"{short}.zip"):
                already.append(short)
        except OSError:  # gone or unreadable since the exists() check (mame-curator-1275)
            continue

    dest_writable = _can_create_dir(plan.dest_dir)
    existing_playlist = os.path.exists(plan.playlist_file)

    # None: not measured, which must not read as "enough space" (mame-curator-1275).
    free_space_gap: int | None = None
    if dest_writable:
        try:
            # FP21-E: include BIOS-chain zips in total_needed. ``run_copy``
            # transfers ``winners | bios_set``; summing only winners
            # under-counted by the BIOS chain's size — a 50 MB neogeo
            # missing from the estimate could shadow an ENOSPC failure
            # later. Subtract ``already_copied`` so re-runs report a
            # meaningful gap instead of phantom shortfall.
            bios_set, _bios_warnings = resolve_bios_dependencies(plan.winners, plan.bios_chain)
            transfer_set: set[str] = set(plan.winners) | bios_set
            # A BIOS already at dest needs no space either (mame-curator-1230).
            already_set = set(already) | {
                b for b in bios_set if is_safe_short_name(b) and _already_at_dest(plan, b)
            }
            total_needed = sum(
                _size_or_zero(plan.source_dir / f"{short}.zip")
                for short in transfer_set
                if short not in already_set and is_safe_short_name(short)
            )
            anchor = _nearest_existing(plan.dest_dir)
            if anchor is not None:
                free_space_gap = shutil.disk_usage(anchor).free - total_needed
        except OSError:
            free_space_gap = None

    return PreflightResult(
        missing_source=tuple(sorted(missing)),
        dest_writable=dest_writable,
        free_space_gap_bytes=free_space_gap,
        existing_playlist=existing_playlist,
        already_copied=tuple(sorted(already)),
    )
