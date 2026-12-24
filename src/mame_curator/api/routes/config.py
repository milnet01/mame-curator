"""R14-R17 — config GET/PATCH and snapshots; export/import are in ``backup.py``."""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError

from mame_curator.api.disk_check import check_paths
from mame_curator.api.errors import (
    ConfigError,
    FieldError,
    SnapshotNotFoundError,
    SnapshotUnusableError,
)
from mame_curator.api.notes import load_notes_or_set_aside
from mame_curator.api.persist import (
    is_snapshot_id,
    list_snapshots,
    restore_snapshot,
    snapshot_files,
    user_files,
    write_yaml_atomic,
)
from mame_curator.api.pictures import load_pictures
from mame_curator.api.routes._deps import get_world, set_world
from mame_curator.api.schemas import (
    AppConfig,
    AppConfigPatch,
    AppConfigResponse,
    Snapshot,
    SnapshotsListing,
)
from mame_curator.api.state import (
    WorldState,
    deep_merge,
    filter_relevant_changed,
    load_app_config,
    references_changed,
    reload_references,
    replace_world,
    retry_setup,
)
from mame_curator.api.themes import load_themes
from mame_curator.filter import (
    FilterError,
    load_overrides,
    load_review_state,
    load_sessions,
)
from mame_curator.parser import ParserError, parse_dat

router = APIRouter()


# The page shows `msg` for this type; a `path_` type reads "could not be found".
_SAME_FOLDER_WORDS = "Please choose a different folder from the one holding your games."
_NOT_A_GAME_LIST_WORDS = "That file could not be read as a game list. Please choose another."
_GRANTS_NOT_PATCHABLE = FieldError(
    loc="fs.granted_roots",
    msg="Folder access is given in the folder picker, not here.",
    type="not_patchable",
)


def _to_response(
    config: AppConfig, *, restart_required: bool, setup_ended: bool = False
) -> AppConfigResponse:
    return AppConfigResponse(
        paths=config.paths,
        server=config.server,
        filters=config.filters,
        media=config.media,
        ui=config.ui,
        updates=config.updates,
        fs=config.fs,
        restart_required=restart_required,
        setup_ended=setup_ended,
    )


def _restart_required(request: Request) -> bool:
    """Mame-curator-1145 §4.1: asked of the server, so a refetch keeps the prompt."""
    state = request.app.state
    world: WorldState = state.world
    return bool(
        world.config.server != state.started_server
        or (world.setup_required and state.setup_save_kept)
    )


async def swap_in_and_reply(request: Request, new_world: WorldState) -> AppConfigResponse:
    """Swap in a save, restore or import; in setup mode, retry the DAT.

    mame-curator-1145 §4.1, INV-4, INV-15: the swap comes first, so an
    unexpected failure in the retry cannot leave the running config behind the
    file. Off the event loop, because a full DAT takes seconds to read. Outside
    setup mode, a new game list, listxml or reference INI is re-read the same
    way (mame-curator-1257, mame-curator-1261).
    """
    state = request.app.state
    previous: WorldState = state.world
    set_world(request, new_world)
    setup_ended = False
    if new_world.setup_required:
        retried = await asyncio.to_thread(retry_setup, new_world)
        if retried.setup_required:
            state.setup_save_kept = True
        else:
            set_world(request, retried)
            # Computed from the empty library; applying it would put its
            # context over the one just built.
            state.ini_staged = None
            setup_ended = True
    elif references_changed(previous.config, new_world.config):
        reloaded = await asyncio.to_thread(reload_references, new_world)
        if reloaded is not new_world:
            set_world(request, reloaded)
            # Previewed against the old files.
            state.ini_staged = None
    return _to_response(
        new_world.config,
        restart_required=_restart_required(request),
        setup_ended=setup_ended,
    )


def _nul_path_errors(config: AppConfig) -> tuple[FieldError, ...]:
    """A NUL byte reaches `resolve()`, which raises (mame-curator-1145 §4.1)."""
    return tuple(
        FieldError(loc=f"paths.{name}", msg="path holds a NUL byte", type="path_invalid")
        for name, value in config.paths
        if isinstance(value, Path) and "\0" in str(value)
    )


def _same_folder(config: AppConfig, previous: AppConfig) -> bool:
    """Would this save newly make the games folder the destination too?

    A save that changes neither path is not asked, and loading a config never
    runs this, so a config already naming one folder twice keeps working
    (mame-curator-1145 INV-11).
    """
    new, old = config.paths, previous.paths
    if new.source_roms == old.source_roms and new.dest_roms == old.dest_roms:
        return False
    source, dest = check_paths((new.source_roms, new.dest_roms))
    return source is not None and dest is not None and source.path == dest.path


def import_path_errors(config: AppConfig, previous: AppConfig) -> tuple[FieldError, ...]:
    """The save's checks a kept backup can fairly be held to (mame-curator-1177).

    Not existence: a backup may come from another machine, and setup mode or
    the next save reports a folder that is not there.
    """
    nul_errs = _nul_path_errors(config)
    if nul_errs or not _same_folder(config, previous):
        return nul_errs
    return (FieldError(loc="paths.dest_roms", msg=_SAME_FOLDER_WORDS, type="same_folder"),)


def _validate_paths(
    config: AppConfig, previous: AppConfig, *, setup_required: bool = False
) -> tuple[FieldError, ...]:
    """Collect `path_not_found` / `path_invalid` errors for the configured paths.

    mame-curator-1095 § 4.2a: while `setup_required` is true the
    `source_dat` check is **skipped entirely** — the starter config points
    at a DAT that by construction does not exist, so collecting it would
    reject every PATCH the user needs to make to fix it. Every other path
    error stays fatal in setup mode, and the check applies again as soon as
    the DAT parses. The missing DAT is already reported through
    `setup_required` on `SetupCheck` and `build_world`'s warning.
    """
    nul_errs = _nul_path_errors(config)
    if nul_errs:
        return nul_errs
    p = config.paths
    gone = "path does not exist"
    # (field, path, message, type); each must be there, and retroarch must run.
    wanted: list[tuple[str, Path, str, str]] = [
        ("source_roms", p.source_roms, gone, "path_not_found"),
        ("dest_roms", p.dest_roms, gone, "path_not_found"),
        (
            "retroarch_playlist",
            p.retroarch_playlist.parent,
            "parent directory does not exist",
            "path_not_found",
        ),
    ]
    if not setup_required:
        wanted.insert(1, ("source_dat", p.source_dat, gone, "path_not_found"))
    # FP28 C1: gates the launch-RetroArch path in games.launch_game — any PATCH
    # that lands a non-executable retroarch path here would otherwise hit
    # subprocess.run with a bad arg. retroarch_core is a shared library
    # (.so / .dll / .dylib) loaded via dlopen / LoadLibrary, so only
    # existence is checked.
    if p.retroarch is not None:
        wanted.append(("retroarch", p.retroarch, "path is not an executable file", "path_invalid"))
    if p.retroarch_core is not None:
        wanted.append(("retroarch_core", p.retroarch_core, gone, "path_invalid"))
    checks = check_paths(path for _name, path, _msg, _type in wanted)
    errs = [
        FieldError(loc=f"paths.{name}", msg=msg, type=error_type)
        for (name, _path, msg, error_type), found in zip(wanted, checks, strict=True)
        if found is None or not (found.is_program if name == "retroarch" else found.exists)
    ]
    if not errs and _same_folder(config, previous):
        errs.append(FieldError(loc="paths.dest_roms", msg=_SAME_FOLDER_WORDS, type="same_folder"))
    return tuple(errs)


def _require_game_list(dat: Path) -> None:
    """Refuse a new game list that will not read, while the old one still works.

    Kept, it would leave the app running the old games and starting in setup
    mode next time (mame-curator-1261).
    """
    try:
        parse_dat(dat)
    except (ParserError, OSError) as exc:
        unreadable = FieldError(
            loc="paths.source_dat", msg=_NOT_A_GAME_LIST_WORDS, type="game_list_unreadable"
        )
        raise ConfigError(f"game list not saved: {exc}", fields=(unreadable,)) from exc


@router.get("/api/config", response_model=AppConfigResponse)
def get_config(request: Request, world: WorldState = Depends(get_world)) -> AppConfigResponse:
    return _to_response(world.config, restart_required=_restart_required(request))


@router.patch("/api/config", response_model=AppConfigResponse)
async def patch_config(
    request: Request,
    body: AppConfigPatch,
) -> AppConfigResponse:
    """FP20-C: async + ``world_lock``-guarded read-merge-write-set_world.

    The Depends(get_world) injection is dropped on purpose — under the
    lock we re-read ``request.app.state.world`` so the merge sees the
    most recent committed state, not whatever was current when FastAPI
    started building the dependency graph.

    FP21-N: ``body`` is validated through ``AppConfigPatch`` (per spec
    line 647) before reaching ``deep_merge``. Unknown top-level keys are
    rejected at the FastAPI boundary so bare-dict ingestion can't ship
    arbitrary payloads into the merge. The merge itself is depth-capped
    via ``_MERGE_MAX_DEPTH`` as defence-in-depth.
    """
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        base = world.config.model_dump(mode="json")
        base_dat = world.config.paths.source_dat
        body_dict = body.model_dump(mode="json", exclude_none=True)
        merged = deep_merge(base, body_dict)
        try:
            new_config = AppConfig.model_validate(merged)
        except ValidationError as exc:
            from mame_curator.api.errors import field_errors_from_pydantic

            raise ConfigError(
                "config validation failed",
                fields=field_errors_from_pydantic(exc.errors()),
            ) from exc

        if new_config.fs != world.config.fs:
            # mame-curator-1225: folder access changes only through the folder
            # picker's grant and revoke, never a settings save.
            raise ConfigError("config validation failed", fields=(_GRANTS_NOT_PATCHABLE,))
        path_errs = await asyncio.to_thread(
            _validate_paths, new_config, world.config, setup_required=world.setup_required
        )
        if path_errs:
            raise ConfigError("config validation failed", fields=path_errs)

        if not world.setup_required and new_config.paths.source_dat != base_dat:
            await asyncio.to_thread(_require_game_list, new_config.paths.source_dat)

        # FP09 B6: short-circuit no-op PATCH so the world (and its
        # filter_result / allowed_roots) preserves identity. Spec § "What does
        # NOT trigger a re-run" plus the P01 hypothesis property. Not in setup
        # mode: a DAT dropped at the configured path is found by this save
        # (mame-curator-1145 INV-3).
        if new_config == world.config and not world.setup_required:
            return _to_response(world.config, restart_required=_restart_required(request))

        # Built before the file is written, so a failure here changes nothing.
        rerun = filter_relevant_changed(world.config, new_config)
        new_world = await asyncio.to_thread(
            replace_world, base=world, config=new_config, rerun_filter=rerun
        )
        save_config(world, new_config)
        # mame-curator-1145 §4.1: in setup mode ANY save retries the DAT,
        # deliberately not just a `source_dat` change: the likeliest recovery
        # leaves the path string unchanged (mame-curator-1095 § 4.2b).
        return await swap_in_and_reply(request, new_world)


@router.get("/api/config/snapshots", response_model=SnapshotsListing)
def list_config_snapshots(world: WorldState = Depends(get_world)) -> SnapshotsListing:
    items = tuple(Snapshot(**raw) for raw in list_snapshots(world.data_dir / "snapshots"))
    return SnapshotsListing(items=items)


@router.post("/api/config/snapshots/{snap_id}/restore", response_model=AppConfigResponse)
async def restore_config_snapshot(
    snap_id: str,
    request: Request,
) -> AppConfigResponse:
    """FP20-C: async + world_lock-guarded read-merge-write-set_world."""
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        snapshots_dir = world.data_dir / "snapshots"
        snap_dir = snapshots_dir / snap_id
        if not is_snapshot_id(snap_id) or not snap_dir.is_dir():
            raise SnapshotNotFoundError(f"snapshot id not found: {snap_id!r}")

        # A snapshot that does not cover a name (one from before
        # pictures.json, mame-curator-1146) leaves that file alone.
        targets = user_files(world.config_path, world.data_dir)
        # The restore is itself undoable: keep what it is about to replace.
        undo_id = snapshot_files(snapshots_dir, targets, keep=snap_id)

        try:
            restore_snapshot(snapshots_dir, snap_id, targets)
            new_config = load_app_config(world.config_path)
            new_overrides = load_overrides(targets["overrides.yaml"])
            new_sessions = load_sessions(targets["sessions.yaml"])
            new_notes = load_notes_or_set_aside(targets["notes.json"])
            new_review_state = load_review_state(targets["state.yaml"])
            new_pictures = load_pictures(targets["pictures.json"], strict=True)
            new_themes = load_themes(targets["themes.json"], strict=True)
        except (ConfigError, FilterError, OSError, ValueError, RecursionError) as exc:
            # Otherwise the next save would write the old config over the
            # restored files around it (mame-curator-1145 INV-16). This is also
            # the answer to a snapshot from an older schema (mame-curator-1132).
            restore_snapshot(snapshots_dir, undo_id, targets)
            raise SnapshotUnusableError(f"snapshot {snap_id!r} not restored: {exc!r}") from exc
        try:
            new_world = await asyncio.to_thread(
                replace_world,
                base=world,
                config=new_config,
                overrides=new_overrides,
                sessions=new_sessions,
                notes=new_notes,
                review_state=new_review_state,
                pictures=new_pictures,
                themes=new_themes,
                rerun_filter=True,
            )
        except BaseException:
            # The world is read from the restored files, so they come first;
            # with no world, the files go back to what the running one holds.
            restore_snapshot(snapshots_dir, undo_id, targets)
            raise
        return await swap_in_and_reply(request, new_world)


def config_to_yaml(config: AppConfig) -> dict[str, Any]:
    """Dump AppConfig ready for a YAML write; `mode="json"` turns Paths into str."""
    return config.model_dump(mode="json")


def save_config(world: WorldState, new_config: AppConfig) -> None:
    """Snapshot the current config.yaml, if there is one, then write `new_config`."""
    if world.config_path.exists():
        snapshot_files(world.data_dir / "snapshots", {"config.yaml": world.config_path})
    write_yaml_atomic(world.config_path, config_to_yaml(new_config))
