"""R29-R34 — sandbox listing + allowed-roots grant API."""

from __future__ import annotations

import asyncio
import os
import stat
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, Request

from mame_curator.api.errors import (
    FsAlreadyCoveredError,
    FsConfigRootNotRevocableError,
    FsFolderExistsError,
    FsPathInvalidError,
    FsRootNotFoundError,
    FsSandboxError,
    FsTooWideError,
)
from mame_curator.api.fs import (
    compose_allowlist,
    existing_folder,
    grants_without,
    is_system_folder,
    missing_granted_roots,
    os_drive_roots,
    validate_configured_path,
    validate_within_allowlist,
)
from mame_curator.api.routes._deps import get_world, set_world
from mame_curator.api.routes.config import save_config
from mame_curator.api.schemas import (
    FsAllowedRoot,
    FsAllowedRoots,
    FsConfig,
    FsDriveRoots,
    FsEntry,
    FsGrantRootRequest,
    FsListing,
    FsMakeFolderRequest,
    FsPath,
)
from mame_curator.api.state import WorldState, replace_world

router = APIRouter()

# Above any MAME set, so only a folder that is not one is cut.
_MAX_LISTED = 100_000


def is_hidden(name: str, st: object) -> bool:
    """Hidden as the user's own system counts it: a dot, or its mark on the file."""
    return (
        name.startswith(".")
        or bool(getattr(st, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_HIDDEN)  # Windows
        or bool(getattr(st, "st_flags", 0) & stat.UF_HIDDEN)  # macOS
    )


def _leads_outside(child: Path, allowed: tuple[FsAllowedRoot, ...]) -> bool:
    """Is this a link (or a Windows junction) to somewhere the app may not look?"""
    if not (child.is_symlink() or child.is_junction()):
        return False
    try:
        validate_within_allowlist(child.resolve(strict=False), allowed)
    except FsSandboxError:
        return True
    return False


def _fs_entry(child: Path, allowed: tuple[FsAllowedRoot, ...]) -> FsEntry | None:
    """One row, or None for one the picker cannot show. One odd entry never stops a listing.

    A link out of the allowed folders says only whether it leads to a folder,
    so the picker can open it and ask for a grant.
    """
    try:
        child.name.encode("utf-8")  # A name that is not UTF-8 cannot travel as JSON.
        st = child.stat()
        is_dir = stat.S_ISDIR(st.st_mode)
        outside = _leads_outside(child, allowed)
        if outside:
            st = child.lstat()
    except (OSError, UnicodeEncodeError):
        return None
    try:
        mtime = datetime.fromtimestamp(st.st_mtime, tz=UTC)
    except (OverflowError, OSError, ValueError):
        # A date the clock cannot express says nothing about the file, so it stays.
        mtime = datetime.fromtimestamp(0, tz=UTC)
    return FsEntry(
        name=child.name,
        path=str(child),
        is_dir=is_dir,
        hidden=is_hidden(child.name, st),
        size=None if is_dir or outside else st.st_size,
        mtime=mtime,
    )


def _children(folder: Path) -> tuple[list[Path], bool]:
    """The folder's entries by name, and whether ``_MAX_LISTED`` cut some.

    Files are cut before folders, so the picker can still go further in.
    """
    children = sorted(folder.iterdir())
    if len(children) <= _MAX_LISTED:
        return children, False
    folders_first = sorted(children, key=lambda child: not os.path.isdir(child))
    return sorted(folders_first[:_MAX_LISTED]), True


# exclude_unset: `truncated` travels only when true, so the page's strict schema
# meets the key only for a folder past the limit.
@router.get("/api/fs/list", response_model=FsListing, response_model_exclude_unset=True)
def fs_list(path: str, world: WorldState = Depends(get_world)) -> FsListing:
    requested, allowed = validate_configured_path(
        path, world.allowed_roots, world.config, require_dir=True
    )
    try:
        children, truncated = _children(requested)
    except OSError as exc:
        # FP09 A1: repr-quote `exc` so a multi-line OSError str can't break
        # the FP06-FP08 single-line `detail` invariant.
        raise FsPathInvalidError(f"failed to list {str(requested)!r}: {exc!r}") from exc

    entries = [entry for child in children if (entry := _fs_entry(child, allowed))]

    # FP09 B7: simplified from a dead-branch for-else. `parent` is the next
    # navigable ancestor — None when at an allowlist root, or when going up
    # would leave the sandbox (the Browse UI mustn't offer a click that
    # immediately 403s).
    parent: str | None = None
    is_root = any(str(requested) == r.path for r in allowed)
    if not is_root and requested.parent != requested:
        candidate = requested.parent
        if any(candidate.is_relative_to(Path(r.path)) for r in allowed):
            parent = str(candidate)
    listing = FsListing(path=str(requested), entries=tuple(entries), parent=parent)
    return listing.model_copy(update={"truncated": True}) if truncated else listing


# ext4's limit, in bytes. NTFS and APFS count characters, so allow at least this.
_MAX_NAME_BYTES = 255


def _check_folder_name(name: str) -> None:
    """One folder's name, the same on every system the app runs on."""
    try:
        fits = len(name.encode("utf-8")) <= _MAX_NAME_BYTES
    except UnicodeEncodeError:  # A lone surrogate can arrive in JSON; no disk takes it.
        fits = False
    if (
        not name
        or not fits
        # ":" too: on Windows, parent / "D:x" is "D:x", on another drive.
        or any(c in name for c in '/\\\0:*?"<>|')
        # Covers "." and "..". Windows drops a trailing dot or space, so the
        # folder made would not be the one named.
        or name.endswith((".", " "))
    ):
        raise FsPathInvalidError(f"not a usable folder name: {name!r}")


@router.post("/api/fs/folders", response_model=FsPath)
def fs_make_folder(body: FsMakeFolderRequest, world: WorldState = Depends(get_world)) -> FsPath:
    """mame-curator-1169: make one folder, only inside an allowed root."""
    parent, _ = validate_configured_path(
        body.parent, world.allowed_roots, world.config, require_dir=True
    )
    _check_folder_name(body.name)
    target = parent / body.name
    try:
        target.mkdir()
    except FileExistsError as exc:
        raise FsFolderExistsError(f"already there: {str(target)!r}") from exc
    except OSError as exc:
        raise FsPathInvalidError(f"failed to make {str(target)!r}: {exc!r}") from exc
    return FsPath(path=str(target))


@router.get("/api/fs/home", response_model=FsPath)
def fs_home() -> FsPath:
    return FsPath(path=str(Path.home()))


@router.get("/api/fs/roots", response_model=FsDriveRoots)
def fs_drive_roots() -> FsDriveRoots:
    return FsDriveRoots(roots=os_drive_roots())


@router.get("/api/fs/allowed-roots", response_model=FsAllowedRoots)
def fs_allowed_roots(world: WorldState = Depends(get_world)) -> FsAllowedRoots:
    return _roots_reply(world)


def _roots_reply(world: WorldState) -> FsAllowedRoots:
    """Every saved grant in exactly one list, as config and the disk say now.

    mame-curator-1175: worked out fresh, not from ``world.allowed_roots``, which
    is fixed at the last world build. A folder that went and came back since
    would otherwise be in neither list, so it could not be removed.
    """
    return FsAllowedRoots(
        roots=compose_allowlist(world.config, log_stale=False),
        missing=missing_granted_roots(world.config),
    )


@router.post("/api/fs/allowed-roots", response_model=FsAllowedRoots)
async def fs_grant_root(
    body: FsGrantRootRequest,
    request: Request,
) -> FsAllowedRoots:
    """FP20-C: async + world_lock-guarded read-merge-write-set_world."""
    # Off the event loop: a sleeping or dead drive answers slowly. A network
    # path is allowed; the cross-site guard keeps other sites from naming one.
    candidate = await asyncio.to_thread(existing_folder, body.path)
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        for root in world.allowed_roots:
            try:
                if candidate.is_relative_to(Path(root.path)):
                    raise FsAlreadyCoveredError(
                        f"path already covered by allowlist root {root.path!r}"
                    )
            except ValueError:
                continue
        if is_system_folder(candidate):
            raise FsTooWideError(
                f"{str(candidate)!r} holds the system's own files, so the app may not use it. "
                "Choose the folder your games are in."
            )

        return await _save_grants(request, world, (*world.config.fs.granted_roots, candidate))


async def _save_grants(
    request: Request, world: WorldState, granted: tuple[Path, ...]
) -> FsAllowedRoots:
    """Build the new world, write the config, swap, and reply with both lists."""
    new_config = world.config.model_copy(update={"fs": FsConfig(granted_roots=granted)})
    new_world = await asyncio.to_thread(replace_world, base=world, config=new_config)
    save_config(world, new_config)
    set_world(request, new_world)
    return await asyncio.to_thread(_roots_reply, new_world)


@router.delete("/api/fs/allowed-roots/{root_id}", response_model=FsAllowedRoots)
async def fs_revoke_root(
    root_id: str,
    request: Request,
) -> FsAllowedRoots:
    """FP20-C: async + world_lock-guarded read-merge-write-set_world."""
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        target: FsAllowedRoot | None = None
        # mame-curator-1175: a grant whose folder is gone can be revoked too.
        listed = await asyncio.to_thread(_roots_reply, world)
        for r in (*listed.roots, *listed.missing):
            if r.id == root_id:
                target = r
                break
        if target is None:
            raise FsRootNotFoundError(f"allowlist root not found: {root_id!r}")
        if target.source == "config":
            raise FsConfigRootNotRevocableError(
                f"config-derived roots are not user-revocable: {root_id!r}"
            )

        granted = await asyncio.to_thread(grants_without, world.config, target)
        return await _save_grants(request, world, granted)
