"""R29–R34 shape tests + L12 / L13 behavioral + S01–S03 sandbox-grant tests.

Per ``docs/specs/P04-http-api.md`` § Routes (Filesystem browser) and § Filesystem sandbox.
"""

from __future__ import annotations

import os
import stat
import sys
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from mame_curator.api.routes import fs as fs_routes

# ---- Per-route shape tests --------------------------------------------------


def test_route_r29_shape_fs_list_within_home(client: Any) -> None:
    home = str(Path.home())
    response = client.get(f"/api/fs/list?path={home}")
    assert response.status_code == 200
    body = response.json()
    for key in ("path", "entries", "parent"):
        assert key in body


def test_route_r29_shape_fs_list_outside_allowlist(client: Any) -> None:
    response = client.get("/api/fs/list?path=/etc/passwd")
    assert response.status_code == 403
    assert response.json()["code"] == "fs_sandboxed"


def test_route_r30_shape_fs_home(client: Any) -> None:
    response = client.get("/api/fs/home")
    assert response.status_code == 200
    assert "path" in response.json()


def test_route_r31_shape_fs_drive_roots(client: Any) -> None:
    """R31 — informational drive roots, distinct from R32 allowlist."""
    response = client.get("/api/fs/roots")
    assert response.status_code == 200
    body = response.json()
    assert "roots" in body
    assert isinstance(body["roots"], list)


def test_route_r32_shape_fs_allowed_roots_list(client: Any) -> None:
    response = client.get("/api/fs/allowed-roots")
    assert response.status_code == 200
    body = response.json()
    assert "roots" in body
    for root in body["roots"]:
        assert root["source"] in ("config", "granted")


def test_route_r33_shape_fs_grant_root(client: Any, tmp_path: Path) -> None:
    grant_dir = tmp_path / "grant_target"
    grant_dir.mkdir()
    response = client.post("/api/fs/allowed-roots", json={"path": str(grant_dir)})
    assert response.status_code == 200

    nonexistent = client.post("/api/fs/allowed-roots", json={"path": "/definitely/not/a/path"})
    assert nonexistent.status_code == 400


def test_route_r34_shape_fs_revoke_root(client: Any, tmp_path: Path) -> None:
    grant_dir = tmp_path / "revoke_target"
    grant_dir.mkdir()
    granted = client.post("/api/fs/allowed-roots", json={"path": str(grant_dir)}).json()
    new_root = next(r for r in granted["roots"] if r["source"] == "granted")
    response = client.delete(f"/api/fs/allowed-roots/{new_root['id']}")
    assert response.status_code == 200

    not_found = client.delete("/api/fs/allowed-roots/nonexistent_id")
    assert not_found.status_code == 404


# ---- Behavioral tests (L12, L13) --------------------------------------------


def test_fs_list_sandboxed(client: Any, tmp_path: Path) -> None:
    """L12 — rejects /etc/passwd, ../../etc/passwd, and symlink-to-/etc."""
    # Direct absolute traversal.
    direct = client.get("/api/fs/list?path=/etc/passwd")
    assert direct.status_code == 403
    assert direct.json()["code"] == "fs_sandboxed"

    # Relative traversal, with as many ../ as the current folder needs.
    relative = client.get("/api/fs/list", params={"path": os.path.relpath("/etc/passwd")})
    assert relative.status_code == 403
    assert relative.json()["code"] == "fs_sandboxed"

    # Symlink traversal — grant the parent directory as a root, drop a
    # symlink to /etc inside it, and verify the route still refuses to
    # follow the symlink out of the sandbox. FP31: previous version of
    # this block created the symlink but never issued an HTTP request,
    # so the security property went un-asserted.
    symlink = tmp_path / "evil_link"
    try:
        symlink.symlink_to("/etc")
    except OSError:
        pytest.skip("symlink creation not supported on this platform")
    grant = client.post("/api/fs/allowed-roots", json={"path": str(tmp_path)})
    assert grant.status_code == 200, grant.text
    symlink_traversal = client.get(f"/api/fs/list?path={symlink}")
    assert symlink_traversal.status_code in (403, 404), (
        f"FP31: symlink traversal must be refused via 403 (sandbox) or 404 "
        f"(non-existent post-resolution); got {symlink_traversal.status_code}"
    )


def test_fs_roots_per_platform(
    client: Any, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """L13 — Linux and macOS list mounted drives, never '/' (mame-curator-1170); Windows letters."""
    drive = tmp_path / "drive"
    drive.mkdir()
    mounts = tmp_path / "mounts"
    mounts.write_text(f"/dev/sda1 / ext4 rw 0 0\n/dev/sdb1 {drive} ext4 rw 0 0\n", encoding="utf-8")
    monkeypatch.setattr("mame_curator.api.fs._PROC_MOUNTS", mounts)
    response = client.get("/api/fs/roots")
    assert response.status_code == 200
    roots = response.json()["roots"]
    if os.name == "posix":
        assert roots == [str(drive)]
    elif os.name == "nt":
        assert any(r.endswith(":\\") or r.endswith(":") for r in roots)


# ---- Additional sandbox tests (S01–S03) -------------------------------------


def test_fs_list_allowed_within_home(client: Any) -> None:
    """S01 — listing under $HOME succeeds."""
    response = client.get(f"/api/fs/list?path={Path.home()}")
    assert response.status_code == 200
    assert "entries" in response.json()


def test_fs_grant_root_then_list(client: Any, tmp_path: Path) -> None:
    """S02 — POST grant; subsequent list under the granted root succeeds."""
    grant_dir = tmp_path / "fixture_grant"
    grant_dir.mkdir()
    (grant_dir / "marker.txt").write_text("hi")

    grant = client.post("/api/fs/allowed-roots", json={"path": str(grant_dir)})
    assert grant.status_code == 200

    listed = client.get(f"/api/fs/list?path={grant_dir}")
    assert listed.status_code == 200
    names = [e["name"] for e in listed.json()["entries"]]
    assert "marker.txt" in names


def test_fs_revoke_config_root_rejected(client: Any) -> None:
    """S03 — DELETE on a config-derived root returns 400."""
    roots = client.get("/api/fs/allowed-roots").json()["roots"]
    config_roots = [r for r in roots if r["source"] == "config"]
    assert config_roots, "config-derived roots must be present"
    response = client.delete(f"/api/fs/allowed-roots/{config_roots[0]['id']}")
    assert response.status_code == 400


# ---- FP20-D: compose_allowlist drops stale granted_roots --------------------


def test_compose_allowlist_drops_nonexistent_granted_roots(
    config_file: Path, fake_home: Path, tmp_path: Path
) -> None:
    """FP20-D: granted_roots pointing at missing paths or non-dirs are dropped.

    Threat: a config persisted to disk preserves ``granted_roots`` across
    sessions. If the user (or another process) later deletes the
    underlying directory, the allowlist entry survives ``resolve(strict=
    False)``. If anything is then created at that name — file, symlink,
    re-created directory — it is silently inside the sandbox without the
    user re-granting it. The fix filters the allowlist build to entries
    that satisfy both ``exists()`` and ``is_dir()`` at composition time.
    """
    from mame_curator.api.fs import compose_allowlist
    from mame_curator.api.schemas import FsConfig
    from mame_curator.api.state import load_app_config

    existing = tmp_path / "exists"
    existing.mkdir()
    not_a_dir = tmp_path / "file.txt"
    not_a_dir.write_text("hi")
    nonexistent = tmp_path / "ghost"  # never created

    base = load_app_config(config_file)
    config = base.model_copy(
        update={"fs": FsConfig(granted_roots=(existing, not_a_dir, nonexistent))}
    )

    roots = compose_allowlist(config)
    granted_paths = {Path(r.path) for r in roots if r.source == "granted"}

    assert existing.resolve() in granted_paths
    assert not_a_dir.resolve() not in granted_paths
    assert nonexistent.resolve() not in granted_paths


def test_compose_allowlist_logs_info_on_dropped_granted_root(
    config_file: Path,
    fake_home: Path,
    tmp_path: Path,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """FP20-D: dropped granted roots emit an INFO log naming the path.

    The Settings UI surfaces "your granted root <path> is gone" using
    these log records; without the log there is no audit trail and the
    user has no signal that their config has drifted out of date.
    """
    from mame_curator.api.fs import compose_allowlist
    from mame_curator.api.schemas import FsConfig
    from mame_curator.api.state import load_app_config

    nonexistent = tmp_path / "ghost-missing-dir"

    base = load_app_config(config_file)
    config = base.model_copy(update={"fs": FsConfig(granted_roots=(nonexistent,))})

    with caplog.at_level("INFO", logger="mame_curator.api.fs"):
        compose_allowlist(config)

    assert any(str(nonexistent) in r.message for r in caplog.records), (
        f"expected INFO log naming {nonexistent}; got {[r.message for r in caplog.records]}"
    )


# ---- One odd entry must not stop a listing (mame-curator-1145 review) --------


def _granted(client: Any, tmp_path: Path) -> Path:
    folder = tmp_path / "listed"
    folder.mkdir()
    assert client.post("/api/fs/allowed-roots", json={"path": str(folder)}).status_code == 200
    return folder


@pytest.mark.skipif(
    sys.platform in ("win32", "darwin"),
    reason="Cannot make a file with this byte name: macOS refuses it (errno 92) "
    "and Windows does not name files in bytes (open() fails to decode it).",
)
def test_fs_list_leaves_out_a_name_it_cannot_send(client: Any, tmp_path: Path) -> None:
    """A name that is not valid UTF-8 cannot go in JSON; the rest still list."""
    folder = _granted(client, tmp_path)
    (folder / "good.zip").write_text("")
    with open(os.fsencode(folder) + b"/bad\xff.zip", "w"):
        pass

    listed = client.get("/api/fs/list", params={"path": str(folder)})

    assert listed.status_code == 200
    assert [e["name"] for e in listed.json()["entries"]] == ["good.zip"]


@pytest.mark.parametrize("error", [OverflowError, ValueError, OSError])
def test_fs_list_keeps_a_file_with_an_impossible_date(
    client: Any, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, error: type[Exception]
) -> None:
    """A date the clock cannot express says nothing about the file, so it stays."""
    folder = _granted(client, tmp_path)
    (folder / "old.zip").write_text("")

    class FussyDatetime(datetime):
        @classmethod
        def fromtimestamp(cls, *args: Any, **kwargs: Any) -> Any:
            if args and args[0] != 0:
                raise error("out of range")
            return datetime.fromtimestamp(*args, **kwargs)

    monkeypatch.setattr(fs_routes, "datetime", FussyDatetime)

    listed = client.get("/api/fs/list", params={"path": str(folder)})

    assert listed.status_code == 200
    entry = listed.json()["entries"][0]
    assert entry["name"] == "old.zip"
    assert entry["mtime"].startswith("1970-01-01")


def test_fs_list_says_which_entries_are_hidden(client: Any, tmp_path: Path) -> None:
    folder = _granted(client, tmp_path)
    (folder / ".config").mkdir()
    (folder / "games").mkdir()
    (folder / ".dotfile").write_text("")

    listed = client.get("/api/fs/list", params={"path": str(folder)})

    hidden = {e["name"]: e.get("hidden") for e in listed.json()["entries"]}
    assert hidden == {".config": True, ".dotfile": True, "games": False}


@pytest.mark.parametrize(
    ("name", "marks", "expected"),
    [
        ("games", {}, False),
        (".config", {}, True),
        # What os.stat gives on Windows, with no dot in the name.
        ("AppData", {"st_file_attributes": stat.FILE_ATTRIBUTE_HIDDEN}, True),
        ("$RECYCLE.BIN", {"st_file_attributes": 0x16}, True),
        ("Games", {"st_file_attributes": stat.FILE_ATTRIBUTE_DIRECTORY}, False),
        # What os.stat gives on macOS.
        ("Library", {"st_flags": stat.UF_HIDDEN}, True),
        ("Applications", {"st_flags": 0}, False),
    ],
)
def test_is_hidden_reads_each_system_s_mark(
    name: str, marks: dict[str, int], expected: bool
) -> None:
    assert fs_routes.is_hidden(name, SimpleNamespace(**marks)) is expected


def test_a_stale_root_is_reported_with_no_memory_between_calls(
    config_file: Path, fake_home: Path, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    """Coding-standards §3: the old dedupe was a module-level set."""
    from mame_curator.api.fs import compose_allowlist
    from mame_curator.api.schemas import FsConfig
    from mame_curator.api.state import load_app_config

    base = load_app_config(config_file)
    config = base.model_copy(update={"fs": FsConfig(granted_roots=(tmp_path / "ghost",))})

    with caplog.at_level("INFO", logger="mame_curator.api.fs"):
        compose_allowlist(config)
        compose_allowlist(config)

    assert len(caplog.records) == 2


def test_a_save_that_keeps_the_granted_roots_does_not_repeat_the_line(
    client: Any, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    # mame-curator-1225: a settings save cannot grant, so the grant goes
    # through the picker and the folder then disappears.
    ghost = tmp_path / "ghost"
    ghost.mkdir()
    grant = client.post("/api/fs/allowed-roots", json={"path": str(ghost)})
    assert grant.status_code == 200, grant.text
    ghost.rmdir()
    with caplog.at_level("INFO", logger="mame_curator.api.fs"):
        assert client.patch("/api/config", json={"ui": {"theme": "light"}}).status_code == 200

    assert not caplog.records


@pytest.mark.parametrize(
    "raw",
    [
        "\\\\evil\\share\\x",
        "//evil/share/x",
        "\\\\?\\UNC\\evil\\x",
        # Windows reads / and \\ alike, so mixed slashes are a network path too.
        "/\\evil\\share\\x",
        "\\/evil/share/x",
    ],
)
def test_a_network_path_outside_the_sandbox_is_refused_before_it_is_opened(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, raw: str
) -> None:
    """review-code 2026-12-07: on Windows, resolving \\\\host\\share connects to
    that host (and may send the user's login), so the sandbox check on the
    plain text comes first. Linux CI stands in by failing any look at the disk."""
    from mame_curator.api.errors import FsSandboxError
    from mame_curator.api.fs import validate_fs_path
    from mame_curator.api.schemas import FsAllowedRoot

    root = FsAllowedRoot(id="r", path=str(tmp_path), source="granted")

    def _no_resolve(raw: str | Path) -> Path:
        raise AssertionError(f"resolved {raw!s} before the sandbox check")

    monkeypatch.setattr("mame_curator.api.fs.where_it_leads", _no_resolve)
    with pytest.raises(FsSandboxError):
        validate_fs_path(raw, (root,))
