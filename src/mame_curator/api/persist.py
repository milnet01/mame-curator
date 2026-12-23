"""Atomic-write + snapshot helpers shared across config / overrides / sessions / notes routes.

Per ``docs/specs/P04-http-api.md`` § Atomic-write protocol.
"""

from __future__ import annotations

import contextlib
import json
import logging
import re
import shutil
from collections.abc import Mapping
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import yaml

from mame_curator._atomic import atomic_write_bytes, replace_keeping_links
from mame_curator.api.errors import SnapshotNotFoundError

logger = logging.getLogger(__name__)


# FP21-M: cap on the number of snapshot directories kept on disk. Every
# PATCH / override / session / notes / grant / import creates a new
# snapshot dir; without an LRU bound a long-running server fills the
# data directory indefinitely. ``200`` covers roughly six months of
# moderate use (1 mutation per day) and keeps disk usage trivial.
MAX_SNAPSHOTS = 200


# Names a snapshot covered, whether or not each file existed at the time.
# Restore deletes only a covered name the snapshot holds no file for, so a
# snapshot of config.yaml alone never touches the other restore targets.
_COVERS = ".covers.json"

_SNAPSHOT_ID_FORMAT = "%Y%m%dT%H%M%S_%fZ"
_SNAPSHOT_ID_RE = re.compile(r"\d{8}T\d{6}_\d{6}Z", re.ASCII)


def user_files(config_path: Path, data_dir: Path) -> dict[str, Path]:
    """The user's files, keyed by the bare name a snapshot stores each under.

    The one list that restore, an update's rollback and a backup import use
    (mame-curator-1229); a caller that leaves one out says why.
    """
    # Imported here: both modules import this one.
    from mame_curator.api.pictures import pictures_path
    from mame_curator.api.themes import themes_path

    parent = config_path.parent
    return {
        "config.yaml": config_path,
        "overrides.yaml": parent / "overrides.yaml",
        "sessions.yaml": parent / "sessions.yaml",
        "notes.json": data_dir / "notes.json",
        "state.yaml": data_dir / "state.yaml",
        "pictures.json": pictures_path(data_dir),
        "themes.json": themes_path(data_dir),
    }


def is_snapshot_id(text: str) -> bool:
    """Is `text` in the form `snapshot_files` names a snapshot? Never a path part."""
    return _SNAPSHOT_ID_RE.fullmatch(text) is not None


def _new_snapshot_dir(snapshots_dir: Path) -> Path:
    """An empty folder named for now, or for the next free microsecond after it.

    A coarse clock (Windows) can give two saves the same time, and sharing a
    folder would lose the first one's files.
    """
    # Made first: a file in its place must raise here, not look like a taken name.
    snapshots_dir.mkdir(parents=True, exist_ok=True)
    when = datetime.now(UTC)
    while True:
        snap_dir = snapshots_dir / when.strftime(_SNAPSHOT_ID_FORMAT)
        try:
            snap_dir.mkdir()
        except FileExistsError:
            when += timedelta(microseconds=1)
        else:
            return snap_dir


def snapshot_files(
    snapshots_dir: Path, files: Mapping[str, Path], *, keep: str | None = None
) -> str:
    """Snapshot any files that currently exist into a new timestamped directory.

    Returns the snapshot id (timestamp string). Files that don't exist are
    skipped (e.g. first PATCH before any user-side overrides.yaml exists).

    FP21-M: after creating the new snapshot dir, prune oldest siblings
    that exceed ``MAX_SNAPSHOTS``. Best-effort — a stat / rmtree failure
    is logged but doesn't fail the snapshot itself. ``keep`` names a snapshot
    the prune must spare: the one a restore is about to read.
    """
    snap_dir = _new_snapshot_dir(snapshots_dir)
    snap_id = snap_dir.name
    unread: set[str] = set()
    for name, src in files.items():
        if not src.exists():
            continue
        try:
            data = src.read_bytes()
        except OSError:
            logger.exception("snapshot read failed for %r", str(src))
            # Not covered: restore would otherwise delete the live file
            # (mame-curator-1229).
            unread.add(name)
            continue
        atomic_write_bytes(snap_dir / name, data)
    covered = sorted(set(files) - unread)
    atomic_write_bytes(snap_dir / _COVERS, json.dumps(covered).encode("utf-8"))
    _prune_old_snapshots(snapshots_dir, spare={snap_id, keep})
    return snap_id


def _covers_config(snap_dir: Path) -> bool:
    """Does this snapshot hold a ``config.yaml``?"""
    return (snap_dir / "config.yaml").is_file()


def _prune_old_snapshots(snapshots_dir: Path, *, spare: set[str | None]) -> None:
    """FP21-M: enforce ``MAX_SNAPSHOTS`` by removing the oldest siblings.

    Never removed (mame-curator-1229): the snapshots named in ``spare`` (the
    one just taken, which a clock change can make sort oldest, and one a
    restore is about to read), and the newest that holds ``config.yaml``, so
    frequent overrides or picture saves cannot push out every config one.
    """
    try:
        all_dirs = [p for p in snapshots_dir.iterdir() if p.is_dir()]
    except OSError:
        return
    if len(all_dirs) <= MAX_SNAPSHOTS:
        return
    # Sort oldest-first by name (the id is a timestamp).
    all_dirs.sort(key=lambda p: p.name)
    newest_config = next((p.name for p in reversed(all_dirs) if _covers_config(p)), None)
    kept = spare | {newest_config}
    overflow = len(all_dirs) - MAX_SNAPSHOTS
    for victim in [p for p in all_dirs if p.name not in kept][:overflow]:
        try:
            shutil.rmtree(victim)
        except OSError:
            logger.exception("snapshot prune failed for %r", str(victim))


def list_snapshots(snapshots_dir: Path) -> list[dict[str, Any]]:
    """List snapshot directories, newest-first."""
    if not snapshots_dir.exists():
        return []
    items: list[dict[str, Any]] = []
    for child in sorted(snapshots_dir.iterdir(), reverse=True):
        if not child.is_dir():
            continue
        try:
            mtime = datetime.fromtimestamp(child.stat().st_mtime, tz=UTC)
        except OSError:
            continue
        files = tuple(
            sorted(p.name for p in child.iterdir() if p.is_file() and not p.name.startswith("."))
        )
        items.append({"id": child.name, "ts": mtime, "files": files})
    return items


def restore_snapshot(snapshots_dir: Path, snap_id: str, targets: Mapping[str, Path]) -> None:
    """Copy the named files from ``snapshots_dir/<id>/`` back to their targets.

    A target the snapshot covered but holds no file for is deleted, so the
    restore reverts cleanly to the snapshot state. A target the snapshot did
    not cover is left alone: every settings save snapshots config.yaml by
    itself, and restoring one must not delete overrides, sessions or notes.
    A snapshot written before the covers record existed is read as covering
    only the files it holds.

    Stage, then promote (FP27 B2). Every snapshot file is first copied into
    a staging folder; only once all of them are staged are the live files
    replaced (``replace_keeping_links``) and the absent ones deleted. A
    failure while staging leaves the live files untouched. A failure while
    promoting can still leave a half-restored set, since each file is
    replaced on its own.
    """
    snap_dir = snapshots_dir / snap_id
    if not snap_dir.exists() or not snap_dir.is_dir():
        raise SnapshotNotFoundError(f"snapshot id not found: {snap_id!r}")

    # Stage every snapshot file into a sibling staging dir. The stage
    # writes use the existing atomic-write helper, so a crash inside
    # the stage step leaves no half-written staging file behind.
    covers_path = snap_dir / _COVERS
    try:
        covered = set(json.loads(covers_path.read_text(encoding="utf-8")))
    except (OSError, ValueError):
        covered = {p.name for p in snap_dir.iterdir() if p.is_file()}

    staging_dir = snap_dir / "_restore_staging"
    staging_dir.mkdir(parents=True, exist_ok=True)
    stage_paths: dict[str, Path] = {}  # name → staging path
    unlink_names: list[str] = []
    try:
        for name, _dst in targets.items():
            src = snap_dir / name
            if src.exists():
                stage_path = staging_dir / name
                atomic_write_bytes(stage_path, src.read_bytes())
                stage_paths[name] = stage_path
            elif name in covered:
                unlink_names.append(name)

        # Promote: replace live targets, then unlink absentees. The
        # order within each phase is best-effort; once we're here,
        # every stage write succeeded and the bytes are safely on disk.
        for name, stage_path in stage_paths.items():
            replace_keeping_links(stage_path, targets[name])
        for name in unlink_names:
            dst = targets[name]
            if dst.exists():
                try:
                    dst.unlink()
                except OSError:
                    logger.exception("failed to remove %r during restore", str(dst))
    finally:
        # Clean up the staging dir whether we succeeded or aborted.
        # Any staging files still present (mid-failure) are orphans
        # the next restore call would step on; remove them now.
        with contextlib.suppress(OSError):
            shutil.rmtree(staging_dir)


def write_yaml_atomic(path: Path, data: Mapping[str, Any]) -> None:
    """Atomically write a YAML file (Path values stringified, keys sorted)."""
    text = yaml.safe_dump(_jsonify(dict(data)), sort_keys=True, default_flow_style=False)
    atomic_write_bytes(path, text.encode("utf-8"))


def write_json_atomic(path: Path, data: Mapping[str, Any]) -> None:
    """Atomically write a JSON file (Path values stringified, keys sorted)."""
    text = json.dumps(_jsonify(dict(data)), indent=2, sort_keys=True)
    atomic_write_bytes(path, text.encode("utf-8"))


def _jsonify(obj: Any) -> Any:
    """Best-effort JSON/YAML-serialisable conversion (Path → str, etc.)."""
    if isinstance(obj, dict):
        return {str(k): _jsonify(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_jsonify(v) for v in obj]
    if isinstance(obj, Path):
        return str(obj)
    if hasattr(obj, "value"):  # StrEnum
        try:
            return obj.value
        except AttributeError:
            return str(obj)
    return obj
