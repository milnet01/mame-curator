"""mame-curator-1297: a Backup file never sets the program Launch runs.

``paths.retroarch`` and ``paths.retroarch_core`` are run by
``POST /api/games/{name}/launch``, so an import keeps the ones in use.
A snapshot is the user's own earlier file, so restoring one still brings
them back. Contract: ``api/spec.md`` § Config persistence + snapshots.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import pytest
import yaml


def _set_launch_paths(client: Any, core: Path) -> dict[str, str]:
    """Set RetroArch in Settings, as the user would; returns the two paths."""
    core.write_bytes(b"core")
    wanted = {"retroarch": sys.executable, "retroarch_core": str(core)}
    assert client.patch("/api/config", json={"paths": wanted}).status_code == 200
    return wanted


def _bundle_naming(client: Any, tmp_path: Path) -> dict[str, Any]:
    bundle: dict[str, Any] = client.post("/api/config/export").json()
    bundle["config"]["paths"]["retroarch"] = str(tmp_path / "someone-elses-program")
    bundle["config"]["paths"]["retroarch_core"] = str(tmp_path / "someone-elses-core")
    return bundle


def test_an_import_keeps_the_retroarch_program_and_core_in_use(
    client: Any, config_file: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    in_use = _set_launch_paths(client, tmp_path / "mine.so")

    reply = client.post("/api/config/import", json=_bundle_naming(client, tmp_path))

    assert reply.status_code == 200
    saved = yaml.safe_load(config_file.read_text(encoding="utf-8"))["paths"]
    for name, value in in_use.items():
        assert reply.json()["paths"][name] == value
        assert saved[name] == value

    started: list[list[str]] = []

    class _Started:
        pid = 1

    def fake_popen(argv: list[str], **_: Any) -> _Started:
        started.append(argv)
        return _Started()

    monkeypatch.setattr("mame_curator.api.routes.games.subprocess.Popen", fake_popen)
    assert client.post("/api/games/pacman/launch").status_code == 200
    assert started[0][0] == in_use["retroarch"]
    assert started[0][2] == in_use["retroarch_core"]


def test_an_import_sets_no_program_where_none_was_set(client: Any, tmp_path: Path) -> None:
    reply = client.post("/api/config/import", json=_bundle_naming(client, tmp_path))

    assert reply.status_code == 200
    assert reply.json()["paths"]["retroarch"] is None
    assert reply.json()["paths"]["retroarch_core"] is None
    assert client.post("/api/games/pacman/launch").json()["code"] == "retroarch_not_configured"


def test_a_snapshot_restore_still_brings_back_the_retroarch_paths(
    client: Any, tmp_path: Path
) -> None:
    earlier = _set_launch_paths(client, tmp_path / "earlier.so")
    _set_launch_paths(client, tmp_path / "later.so")
    newest = client.get("/api/config/snapshots").json()["items"][0]["id"]

    reply = client.post(f"/api/config/snapshots/{newest}/restore")

    assert reply.status_code == 200
    assert reply.json()["paths"]["retroarch_core"] == earlier["retroarch_core"]
    assert reply.json()["paths"]["retroarch"] == earlier["retroarch"]
