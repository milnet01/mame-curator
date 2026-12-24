"""R18-R19 — Backup export and import, moved out of ``config.py``.

mame-curator-1146 §4.7: a backup holds the picture choices under
``pictures`` only when there are some, so a backup without choices still
opens in an older release. Importing one without them clears the choices;
the snapshot taken first keeps them.

mame-curator-1292 §4.7: imported themes travel under ``themes`` the same way,
but an import adds or replaces the ones it holds and leaves the rest.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ValidationError

from mame_curator.api.errors import ConfigError, SessionNameInvalidError, ThemeInvalidError
from mame_curator.api.persist import (
    restore_snapshot,
    snapshot_files,
    user_files,
    write_json_atomic,
    write_yaml_atomic,
)
from mame_curator.api.pictures import PictureChoices, pictures_path
from mame_curator.api.routes._deps import get_world
from mame_curator.api.routes.config import (
    config_to_yaml,
    import_path_errors,
    swap_in_and_reply,
)
from mame_curator.api.schemas import (
    AppConfig,
    AppConfigResponse,
    ConfigExportBundle,
)
from mame_curator.api.schemas_games import NOTE_MAX_CHARS
from mame_curator.api.state import WorldState, normalise_raw_config, replace_world
from mame_curator.api.themes import ThemeStore, store_entries, theme_from_entry
from mame_curator.filter import Overrides, Sessions

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/api/config/export", response_model=ConfigExportBundle)
def export_config(world: WorldState = Depends(get_world)) -> JSONResponse:
    """The whole setup; ``pictures`` and ``themes`` only when there are some."""
    extra: dict[str, Any] = {}
    if world.pictures.pictures:
        extra["pictures"] = world.pictures.model_dump(mode="json")
    if world.themes.themes:
        extra["themes"] = world.themes.model_dump(mode="json")
    bundle = ConfigExportBundle(
        config=world.config.model_dump(mode="json"),
        overrides={"overrides": dict(world.overrides.entries)},
        sessions=_sessions_dump(world.sessions),
        notes=dict(world.notes),
        **extra,
    )
    # exclude_unset drops only what `extra` left out; exclude_none would also
    # drop the nulls inside `config`, which the backup holds.
    return JSONResponse(bundle.model_dump(mode="json", exclude_unset=True))


def _sessions_dump(sessions: Sessions) -> dict[str, Any]:
    return {
        "active": sessions.active,
        "sessions": {
            k: v.model_dump(mode="json", exclude_defaults=True)
            for k, v in sessions.sessions.items()
        },
    }


def _validated[M: BaseModel](model: type[M], data: object, what: str) -> M:
    """``model`` from ``data``, or 422 naming ``what`` with its field errors."""
    try:
        return model.model_validate(data)
    except ValidationError as exc:
        from mame_curator.api.errors import field_errors_from_pydantic

        raise ConfigError(
            f"config import: invalid {what}",
            fields=field_errors_from_pydantic(exc.errors()),
        ) from exc


@dataclass(frozen=True)
class _Bundle:
    """A backup that passed every check, ready to write."""

    config: AppConfig
    overrides: Overrides
    sessions: Sessions
    notes: dict[str, str]
    pictures: PictureChoices
    # None: the backup holds no themes, so the saved ones stay as they are.
    themes: ThemeStore | None


def _with_backup_themes(saved: ThemeStore, raw: object) -> ThemeStore:
    """``saved`` with a backup's themes added, or 422 naming the bad one.

    Each keeps its own id, so the backup's ``ui.custom_theme`` still finds it.
    """
    try:
        incoming = {i: theme_from_entry(i, data) for i, data in store_entries(raw).items()}
    except (ValueError, ThemeInvalidError) as exc:
        raise ConfigError(f"config import: invalid themes: {exc}") from exc
    return saved.with_themes(incoming)


def _capped_notes(notes: Mapping[str, str]) -> dict[str, str]:
    """The backup's notes, each cut to the length a save allows.

    Cut, not refused: an export holds a hand-edited long note whole, and that
    backup must still open.
    """
    too_long = sorted(name for name, text in notes.items() if len(text) > NOTE_MAX_CHARS)
    if too_long:
        logger.warning(
            "config import: cut the notes to %d characters for %r", NOTE_MAX_CHARS, too_long
        )
    return {name: text[:NOTE_MAX_CHARS] for name, text in notes.items()}


def _check_bundle(bundle: ConfigExportBundle, world: WorldState) -> _Bundle:
    """Validate every part before anything is written."""
    # versioning-overrides item 1: the same old forms load_app_config reads.
    try:
        raw_config = normalise_raw_config(dict(bundle.config), "config import")
    except ValueError as exc:
        raise ConfigError(f"config import: {exc}") from exc
    imported = _validated(AppConfig, raw_config, "config")
    # mame-curator-1297: Launch runs these two, so a file from elsewhere never
    # sets them; the ones in use stay.
    in_use = world.config.paths
    paths = imported.paths.model_copy(
        update={"retroarch": in_use.retroarch, "retroarch_core": in_use.retroarch_core}
    )
    # mame-curator-1225 (user decision 2026-11-11): a restore never grants
    # folder access; the grants in force stay, and the user approves again.
    new_config = imported.model_copy(update={"fs": world.config.fs, "paths": paths})
    new_overrides = _validated(Overrides, bundle.overrides, "overrides")
    new_sessions = _validated(Sessions, bundle.sessions, "sessions")
    # Absent means no choices (1146 §4.7).
    pictures = _validated(PictureChoices, bundle.pictures or {}, "pictures")
    themes = None if bundle.themes is None else _with_backup_themes(world.themes, bundle.themes)

    # FP09 A3: R11 (POST /api/sessions) enforces `SESSION_NAME_RE`; R19's
    # import path was bypassing it, so a malicious bundle could write a
    # session named `_deactivate` (or any reserved control name) into
    # sessions.yaml. Re-apply the regex per session-name on import.
    from mame_curator.api.routes.curate import SESSION_NAME_RE

    for name in new_sessions.sessions:
        if not SESSION_NAME_RE.fullmatch(name):
            raise SessionNameInvalidError(f"session name invalid in import: {name!r}")

    path_errs = import_path_errors(new_config, world.config)
    if path_errs:
        raise ConfigError("config import: invalid paths", fields=path_errs)
    notes = _capped_notes(bundle.notes)
    return _Bundle(new_config, new_overrides, new_sessions, notes, pictures, themes)


def _write_bundle(world: WorldState, new: _Bundle) -> None:
    """Snapshot every target, then write each; a failure puts them back.

    Each write is atomic but together they are not. A crash between
    writes leaves a mixed set, and that snapshot, listed in Settings, is the
    way back.
    """
    snapshots_dir = world.data_dir / "snapshots"
    pictures_file = pictures_path(world.data_dir)
    # A backup carries no review marks (ConfigExportBundle has no field for
    # them), so an import leaves state.yaml as it is.
    targets = {
        name: path
        for name, path in user_files(world.config_path, world.data_dir).items()
        if name != "state.yaml"
    }
    undo_id = snapshot_files(snapshots_dir, targets)
    try:
        write_yaml_atomic(world.config_path, config_to_yaml(new.config))
        write_yaml_atomic(targets["overrides.yaml"], {"overrides": dict(new.overrides.entries)})
        write_yaml_atomic(targets["sessions.yaml"], _sessions_dump(new.sessions))
        write_json_atomic(targets["notes.json"], new.notes)
        if new.pictures.pictures or pictures_file.exists():
            write_json_atomic(pictures_file, new.pictures.model_dump(mode="json"))
        if new.themes is not None:
            write_json_atomic(targets["themes.json"], new.themes.model_dump(mode="json"))
    except OSError:
        restore_snapshot(snapshots_dir, undo_id, targets)
        raise


@router.post("/api/config/import", response_model=AppConfigResponse)
async def import_config(
    bundle: ConfigExportBundle,
    request: Request,
) -> AppConfigResponse:
    """FP20-C: async + world_lock-guarded read-merge-write-set_world."""
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        new = await asyncio.to_thread(_check_bundle, bundle, world)
        # Built before any file is written, so a failure here changes nothing.
        new_world = await asyncio.to_thread(
            replace_world,
            base=world,
            config=new.config,
            overrides=new.overrides,
            sessions=new.sessions,
            notes=new.notes,
            pictures=new.pictures,
            themes=new.themes,
            rerun_filter=True,
        )
        _write_bundle(world, new)
        return await swap_in_and_reply(request, new_world)
