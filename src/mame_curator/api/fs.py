"""Filesystem sandbox: allowlist composition, path validation, drive-root enumeration.

Per ``docs/specs/P04-http-api.md`` § Filesystem sandbox.
"""

from __future__ import annotations

import contextlib
import hashlib
import logging
import os
import re
import string
import sys
from pathlib import Path, PurePath

from mame_curator.api.disk_check import check_paths, where_it_leads
from mame_curator.api.errors import (
    FsNotFoundError,
    FsPathInvalidError,
    FsSandboxError,
)
from mame_curator.api.schemas import AppConfig, FsAllowedRoot

logger = logging.getLogger(__name__)


def _hash_root_id(p: Path) -> str:
    """Stable 12-char id for a resolved absolute path."""
    return hashlib.sha256(str(p).encode("utf-8")).hexdigest()[:12]


def _config_roots(config: AppConfig, *, log_level: int) -> dict[Path, FsAllowedRoot]:
    """The home folder and the folders the settings name, by resolved path.

    A settings path that is the whole disk or a system folder gives no root:
    a backup from someone else can name any path (mame-curator-1291).
    """
    paths = config.paths
    home, *named = check_paths(
        (
            Path.home(),
            paths.source_roms,
            paths.source_dat.parent,
            paths.dest_roms,
            paths.retroarch_playlist.parent,
        )
    )
    found = [home.path] if home is not None else []
    for folder in (f.path for f in named if f is not None):
        if is_system_folder(folder):
            logger.log(log_level, "not opening system folder %s to the folder picker", folder)
        else:
            found.append(folder)
    return {p: FsAllowedRoot(id=_hash_root_id(p), path=str(p), source="config") for p in found}


def compose_allowlist(config: AppConfig, *, log_stale: bool = True) -> tuple[FsAllowedRoot, ...]:
    """Build the allowlist: home + 4 config-derived paths + granted roots.

    Each entry is resolved to a canonical absolute path. Granted roots that
    overlap a config-derived root take the ``"config"`` source label. A dropped
    root logs at INFO when ``log_stale``, else at DEBUG: ``replace_world``
    runs this on every save, and an unchanged list needs no new INFO line.
    """
    log_level = logging.INFO if log_stale else logging.DEBUG
    config_roots = _config_roots(config, log_level=log_level)

    granted: dict[Path, FsAllowedRoot] = {}
    for found in check_paths(config.fs.granted_roots):
        if found is None:
            continue
        resolved = found.path
        # FP20-D: drop granted entries whose target is no longer an existing
        # directory. ``resolve(strict=False)`` is happy with ghosts, but
        # admitting a ghost means anything later created (file, symlink,
        # re-made dir) is silently inside the sandbox without an explicit
        # re-grant. The INFO log gives the Settings UI a signal to surface
        # "your granted root ``<path>`` is gone" to the user.
        if not found.is_folder:
            logger.log(
                log_level,
                "compose_allowlist: dropping stale granted root %s "
                "(no longer an existing directory)",
                resolved,
            )
            continue
        if resolved in config_roots or resolved in granted:
            continue
        granted[resolved] = FsAllowedRoot(
            id=_hash_root_id(resolved), path=str(resolved), source="granted"
        )

    return tuple(config_roots.values()) + tuple(granted.values())


def missing_granted_roots(config: AppConfig) -> tuple[FsAllowedRoot, ...]:
    """The granted roots ``compose_allowlist`` drops: no longer an existing directory.

    mame-curator-1175: listed so the user can see them and revoke them; they
    are never in the sandbox. One that is also a settings folder is left out:
    ``compose_allowlist`` lists it, under the same id.
    """
    config_roots = _config_roots(config, log_level=logging.DEBUG)
    missing: dict[Path, FsAllowedRoot] = {}
    for found in check_paths(config.fs.granted_roots):
        if found is None:
            continue
        resolved = found.path
        if not found.is_folder and resolved not in config_roots:
            missing[resolved] = FsAllowedRoot(
                id=_hash_root_id(resolved), path=str(resolved), source="granted"
            )
    return tuple(missing.values())


def grants_without(config: AppConfig, root: FsAllowedRoot) -> tuple[Path, ...]:
    """The saved grants, less every one that leads to ``root``."""
    saved = config.fs.granted_roots
    return tuple(
        raw
        for raw, found in zip(saved, check_paths(saved), strict=True)
        if found is None or str(found.path) != root.path
    )


def _check_path_text(raw: str) -> None:
    if not raw:
        raise FsPathInvalidError(f"path is empty: {raw!r}")
    if "\0" in raw:
        raise FsPathInvalidError(f"path contains NUL byte: {raw!r}")


def existing_folder(raw: str) -> Path:
    """Where a user-supplied path leads; refuse one that is not a folder there now."""
    _check_path_text(raw)
    [found] = check_paths([Path(raw)])
    if found is None or not found.is_folder:
        raise FsPathInvalidError(f"path is not an existing directory: {raw!r}")
    return found.path


def resolve_path(raw: str) -> Path:
    """Resolve a user-supplied path; reject empty / NUL-byte inputs."""
    _check_path_text(raw)
    return where_it_leads(raw)


def validate_within_allowlist(requested: Path, allowlist: tuple[FsAllowedRoot, ...]) -> None:
    """Raise ``FsSandboxError`` if ``requested`` is outside every allowlist root."""
    for root in allowlist:
        try:
            if requested.is_relative_to(Path(root.path)):
                return
        except ValueError:  # different drive on Windows
            continue
    raise FsSandboxError(f"path outside allowlist: {str(requested)!r}")


def validate_fs_path(
    raw: str, allowlist: tuple[FsAllowedRoot, ...], *, require_dir: bool = False
) -> Path:
    """Combined resolve + sandbox + existence + is-dir check."""
    if len(raw) >= 2 and all(c in "/\\" for c in raw[:2]):
        # review-code 2026-12-07: on Windows, resolve() opens a network path
        # (two leading slashes of either kind), connecting to that host and
        # maybe sending the user's login. So its plain text must already be
        # inside the sandbox.
        validate_within_allowlist(Path(os.path.abspath(raw)), allowlist)
    requested = resolve_path(raw)
    validate_within_allowlist(requested, allowlist)
    if not requested.exists():
        raise FsNotFoundError(f"path does not exist: {str(requested)!r}")
    if require_dir and not requested.is_dir():
        raise FsPathInvalidError(f"path is not a directory: {str(requested)!r}")
    return requested


def validate_configured_path(
    raw: str, allowlist: tuple[FsAllowedRoot, ...], config: AppConfig, *, require_dir: bool = False
) -> tuple[Path, tuple[FsAllowedRoot, ...]]:
    """``validate_fs_path``, and the allowed roots the path was accepted by.

    A path outside ``allowlist`` is judged again by a list made now. A drive
    that was slow to answer when ``allowlist`` was made is missing from it, or
    is there by a link's name and not by the path the link leads to.
    """
    try:
        return validate_fs_path(raw, allowlist, require_dir=require_dir), allowlist
    except FsSandboxError:
        now = compose_allowlist(config, log_stale=False)
        if now == allowlist:
            raise
        return validate_fs_path(raw, now, require_dir=require_dir), now


_PROC_MOUNTS = Path("/proc/mounts")
_VOLUMES = Path("/Volumes")

# Filesystems that hold no user files.
_PSEUDO_FS = frozenset(
    {
        "autofs", "binfmt_misc", "bpf", "cgroup", "cgroup2", "configfs", "debugfs",
        "devpts", "devtmpfs", "efivarfs", "fuse.gvfsd-fuse", "fuse.portal", "fusectl",
        "hugetlbfs", "mqueue", "nsfs", "overlay", "proc", "pstore", "ramfs",
        "rpc_pipefs", "securityfs", "selinuxfs", "squashfs", "sysfs", "tmpfs", "tracefs",
    }
)  # fmt: skip
# The system's own folders. Granting one would let the app see system files.
_SYSTEM_PREFIXES = (
    "/.snapshots", "/Library", "/System", "/bin", "/boot", "/dev", "/etc", "/lib",
    "/lib64", "/opt", "/private/etc", "/proc", "/root", "/run", "/sbin", "/snap",
    "/srv", "/sys", "/sysroot", "/usr", "/var",
)  # fmt: skip
# Each of these covers far more than one drive.
_TOO_WIDE = frozenset({"/", "/Users", "/home", "/private", "/private/var"})
# Inside the system's folders, but people keep games in the folders under these:
# USB drives, server data, and Linux packages of MAME. On Bazzite and Silverblue
# /home, /mnt, /opt, /srv and /usr/local are links into /var.
_USER_PLACES = (
    "/opt", "/run/media", "/srv", "/usr/local", "/usr/share", "/var/games",
    "/var/home", "/var/lib", "/var/mnt", "/var/opt", "/var/srv", "/var/usrlocal",
)  # fmt: skip
# Where a file manager mounts a network share, in a folder of its own such as gvfs.
_IN_A_USERS_RUN_FOLDER = re.compile(r"/run/user/[^/]+/.")


def _unescape_mount(field: str) -> str:
    r"""``/proc/mounts`` writes a space as ``\040``, a tab as ``\011``, and so on."""
    return re.sub(r"\\([0-7]{3})", lambda m: chr(int(m.group(1), 8)), field)


def _fold(path: str) -> str:
    """The path as the system compares it: macOS ignores case, so /USERS is /Users."""
    return path.casefold() if sys.platform == "darwin" else path


def _is_system_mount(point: str) -> bool:
    # Where udisks mounts a USB drive, and where Bazzite's /mnt leads.
    if point.startswith(("/run/media/", "/var/mnt/")):
        return False
    point = _fold(point)
    return any(point == _fold(p) for p in _TOO_WIDE) or any(
        point == _fold(p) or point.startswith(_fold(p) + "/") for p in _SYSTEM_PREFIXES
    )


def _is_windows_system_folder(folder: PurePath, windows: PurePath) -> bool:
    # A whole drive may be granted: the picker reaches C:\ROMs only through C:\.
    return folder.is_relative_to(windows) or folder == windows.parent / "Users"


def is_system_folder(folder: Path) -> bool:
    """Is this the whole disk, everyone's home folders, or a folder of the system's own?"""
    if os.name == "nt":
        return _is_windows_system_folder(folder, Path(os.environ.get("SYSTEMROOT", r"C:\Windows")))
    point = str(folder)
    if any(_fold(point).startswith(_fold(place) + "/") for place in _USER_PLACES):
        return False
    if _IN_A_USERS_RUN_FOLDER.match(point):
        return False
    return _is_system_mount(point)


def mount_roots(mounts_text: str) -> tuple[str, ...]:
    """The user's drives in a ``/proc/mounts`` text, first mention first.

    mame-curator-1170: offered instead of ``/``, so a grant covers one drive.
    """
    roots: list[str] = []
    for line in mounts_text.splitlines():
        fields = line.split()
        if len(fields) < 3:
            continue
        source, point, fstype = fields[0], _unescape_mount(fields[1]), fields[2]
        if fstype in _PSEUDO_FS or source.startswith("/dev/loop"):  # A loop is a snap.
            continue
        if _is_system_mount(point) or point in roots:
            continue
        roots.append(point)
    return tuple(roots)


def _posix_drive_roots() -> tuple[str, ...]:
    try:
        candidates = mount_roots(_PROC_MOUNTS.read_text(encoding="utf-8", errors="replace"))
    except OSError:  # No /proc: macOS mounts each drive under /Volumes.
        try:
            candidates = tuple(
                str(p) for p in sorted(_VOLUMES.iterdir()) if where_it_leads(p) != Path("/")
            )
        except OSError:
            return ()
    checks = check_paths(Path(p) for p in candidates)
    # Where each leads, once: on Bazzite /mnt/Games and /var/mnt/Games are one drive.
    return tuple(dict.fromkeys(str(f.path) for f in checks if f is not None and f.is_folder))


def os_drive_roots() -> tuple[str, ...]:
    """OS drive/mount roots for the Browse picker (informational only).

    Windows: the drive letters. Elsewhere: the mounted drives, never ``/``.
    """
    if os.name == "nt":
        roots: list[str] = []
        # Python 3.12+ exposes os.listdrives() on Windows.
        listdrives = getattr(os, "listdrives", None)
        if callable(listdrives):
            with contextlib.suppress(OSError):
                roots.extend(listdrives())
        if not roots:
            for letter in string.ascii_uppercase:
                p = Path(f"{letter}:\\")
                if p.exists():
                    roots.append(str(p))
        return tuple(roots)
    return _posix_drive_roots()
