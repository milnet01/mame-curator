"""INI refresh with a preview (mame-curator-1010 §4.6).

Preview downloads the INI files into ``data/ini-staging/`` and reports how
the library's winners would change; apply moves exactly what was previewed
onto the configured paths. Neither step runs without the other's consent:
apply refuses without a staged preview.
"""

from __future__ import annotations

import asyncio
import copy
import hashlib
import logging
import shutil
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import yaml
from fastapi import APIRouter, Request

from mame_curator._atomic import atomic_write_bytes
from mame_curator.api.persist import snapshot_files, write_yaml_atomic
from mame_curator.api.routes._deps import set_world
from mame_curator.api.schemas import IniPreview
from mame_curator.api.state import (
    WorldState,
    ini_context_fields,
    replace_world,
    validate_app_config,
)
from mame_curator.copy.activity import append_activity
from mame_curator.copy.errors import ActivityLogError
from mame_curator.copy.types import ActivityEvent, ActivityEventType, IniRefreshedDetails
from mame_curator.filter import FilterContext, run_filter
from mame_curator.parser import ParserError
from mame_curator.updates.app import UpdateError
from mame_curator.updates.ini import INI_CONFIG_FIELDS, refresh_inis

logger = logging.getLogger(__name__)
router = APIRouter()


@dataclass(frozen=True)
class _Staged:
    changed: tuple[str, ...]
    ctx: FilterContext
    preview: IniPreview
    # CR-07-5: the world the preview was made from. `ctx` is built on it, so
    # applying after the world changed would put back what the preview saw.
    world: WorldState


def _live_paths(world: WorldState) -> dict[str, Path | None]:
    return {name: getattr(world.config.paths, field) for name, field in INI_CONFIG_FIELDS.items()}


def _differs(staged: Path, live: Path | None) -> bool:
    return live is None or not live.exists() or live.read_bytes() != staged.read_bytes()


def _sha(path: Path | None) -> str:
    if path is None or not path.exists():
        return ""
    return hashlib.sha256(path.read_bytes()).hexdigest()


@router.post("/api/updates/ini/preview", response_model=IniPreview)
async def ini_preview(request: Request) -> IniPreview:
    """Stage fresh INI files and report the winners they would add and remove."""
    state = request.app.state
    async with _ini_turn(state):
        return await _preview(state)


def _ini_turn(state: Any) -> asyncio.Lock:
    """Preview rewrites the staging folder apply reads: one of them at a time."""
    lock: asyncio.Lock = state.ini_lock
    if lock.locked():
        raise UpdateError("update_in_progress", 409, "an INI refresh is already running")
    return lock


async def _preview(state: Any) -> IniPreview:
    world: WorldState = state.world
    staging = world.data_dir / "ini-staging"
    # Whatever happens next, the previous preview's files are gone.
    state.ini_staged = None
    shutil.rmtree(staging, ignore_errors=True)
    report = await refresh_inis(
        dest_dir=staging, client=state.updates_client, sources=state.ini_sources
    )

    live = _live_paths(world)
    failed = list(report.failed)
    changed = tuple(sorted(n for n in report.updated if _differs(staging / n, live.get(n))))
    effective = {n: (staging / n if n in changed else live.get(n)) for n in INI_CONFIG_FIELDS}
    # Typed as Any: ini_context_fields also takes a bool, which a Path dict is not.
    paths: dict[str, Any] = {INI_CONFIG_FIELDS[name]: path for name, path in effective.items()}
    try:
        fields = await asyncio.to_thread(lambda: ini_context_fields(**paths))
    except ParserError as e:
        shutil.rmtree(staging, ignore_errors=True)
        raise UpdateError("ini_parse_failed", 502, f"an INI file did not parse: {e}") from e
    new_ctx = world.ctx.model_copy(update=fields)
    result = await asyncio.to_thread(
        run_filter, world.machines, new_ctx, world.config.filters, world.overrides, world.sessions
    )
    before, after = set(world.filter_result.winners), set(result.winners)
    preview = IniPreview(
        changed_files=changed,
        failed=tuple(failed),
        winners_added=tuple(sorted(after - before)),
        winners_removed=tuple(sorted(before - after)),
    )
    state.ini_staged = _Staged(changed=changed, ctx=new_ctx, preview=preview, world=world)
    return preview


_Originals = dict[str, bytes | None]


def _put_back(targets: dict[str, Path], originals: _Originals, names: list[str]) -> None:
    """Restore each named file as it was; a put-back that fails is only logged.

    CR-07-10: the error that started the put-back is the one to raise.
    """
    for name in names:
        old = originals[name]
        try:
            if old is None:
                targets[name].unlink(missing_ok=True)
            else:
                atomic_write_bytes(targets[name], old)
        except OSError:
            logger.exception("could not put back %s after a failed INI apply", name)


def _replace_all(targets: dict[str, Path], staging: Path) -> _Originals:
    """Write every staged file over its target, or put back all of them.

    Returns what each target held before, for a later put-back.
    """
    originals = {name: t.read_bytes() if t.exists() else None for name, t in targets.items()}
    written: list[str] = []
    try:
        for name, target in targets.items():
            atomic_write_bytes(target, (staging / name).read_bytes())
            written.append(name)
    except OSError:
        _put_back(targets, originals, written)
        raise
    return originals


def _config_with_paths(config_path: Path, new_paths: dict[str, Path]) -> dict[str, Any]:
    """``config.yaml`` with each unset INI path set to its new file, as the CLI does."""
    data: dict[str, Any] = yaml.safe_load(config_path.read_text(encoding="utf-8")) or {}
    paths = data.setdefault("paths", {})
    for field, path in new_paths.items():
        paths[field] = str(path)
    return data


@router.post("/api/updates/ini/apply", response_model=IniPreview)
async def ini_apply(request: Request) -> IniPreview:
    """Move the previewed files into place and swap the world to match."""
    state = request.app.state
    async with _ini_turn(state), state.world_lock:
        staged: _Staged | None = state.ini_staged
        if staged is None:
            raise UpdateError("ini_preview_missing", 409, "preview the INI refresh first")
        world: WorldState = state.world
        if staged.world is not world:
            raise UpdateError(
                "ini_preview_missing", 409, "the settings changed since the preview; preview again"
            )
        staging = world.data_dir / "ini-staging"
        live = _live_paths(world)
        targets = {n: live[n] or world.data_dir / "ini" / n for n in staged.changed}
        snapshot_files(
            world.data_dir / "ini-snapshots",
            {n: p for n, p in targets.items() if live[n] is not None},
        )
        old_sha = {n: _sha(live[n]) for n in staged.changed}
        unset = {INI_CONFIG_FIELDS[n]: targets[n] for n in staged.changed if live[n] is None}
        new_config = None
        if unset:
            # CR-07-11: checked before any file is written, so a config that
            # will not load leaves disk and memory as they were.
            data = _config_with_paths(world.config_path, unset)
            new_config = validate_app_config(copy.deepcopy(data), str(world.config_path))
        config_before = world.config_path.read_bytes() if unset else None
        originals = _replace_all(targets, staging)
        try:
            if unset:
                # api/spec.md: a snapshot precedes every config mutation.
                snapshot_files(world.data_dir / "snapshots", {"config.yaml": world.config_path})
                write_yaml_atomic(world.config_path, data)
            new_world = await asyncio.to_thread(
                replace_world, base=world, config=new_config, ctx=staged.ctx, rerun_filter=True
            )
        except BaseException:
            # RC30-03-6: disk goes back to what the running world was built
            # from, so the next start does not silently adopt the new INIs.
            _put_back(targets, originals, list(targets))
            if config_before is not None:
                try:
                    atomic_write_bytes(world.config_path, config_before)
                except OSError:
                    logger.exception("could not put back config.yaml after a failed INI apply")
            raise
        set_world(request, new_world)
        try:
            for name in staged.changed:
                append_activity(
                    ActivityEvent(
                        timestamp=datetime.now(UTC),
                        event_type=ActivityEventType.INI_REFRESHED,
                        summary=f"refreshed {name}",
                        session_id="",
                        details=IniRefreshedDetails(
                            ini_name=name, sha256_old=old_sha[name], sha256_new=_sha(targets[name])
                        ),
                    ),
                    log_path=world.data_dir / "activity.jsonl",
                )
        except (OSError, ActivityLogError):
            # RC30-03-5: the files and the world already changed; say so.
            logger.exception("INI apply done but its activity entry could not be written")
        state.ini_staged = None
        shutil.rmtree(staging, ignore_errors=True)
        return staged.preview
