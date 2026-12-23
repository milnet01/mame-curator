"""mame-curator-1257: a new listxml or reference INI saved in Settings takes effect at once.

The save used to keep the clone groups, BIOS chains and INI data read at
start-up, and Settings said the new file was read at the next start.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
import yaml
from fastapi.testclient import TestClient

from mame_curator.api import create_app
from mame_curator.api import state as state_mod
from tests.api.conftest import LOCAL_URL


def _clone_groups(client: Any) -> int:
    size: int = client.get("/api/setup/check").json()["cloneof_map_size"]
    return size


def test_a_new_listxml_is_read_by_the_save(
    config_file: Path, listxml: Path, tmp_path: Path
) -> None:
    client: Any
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as client:
        assert _clone_groups(client) > 0

        gone = tmp_path / "no-such-listxml.xml"
        saved = client.patch("/api/config", json={"paths": {"listxml": str(gone)}})
        assert saved.status_code == 200, saved.text
        assert _clone_groups(client) == 0

        saved = client.patch("/api/config", json={"paths": {"listxml": str(listxml)}})
        assert saved.status_code == 200, saved.text
        assert _clone_groups(client) > 0


def test_a_new_reference_ini_is_read_by_the_save(config_file: Path, tmp_path: Path) -> None:
    client: Any
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as client:
        assert client.app.state.world.ctx.category

        gone = tmp_path / "no-such-catver.ini"
        saved = client.patch("/api/config", json={"paths": {"catver": str(gone)}})
        assert saved.status_code == 200, saved.text
        assert client.app.state.world.ctx.category == {}


def test_a_save_naming_no_new_reference_file_reads_nothing_again(
    config_file: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The re-read takes seconds on a full listxml, so other saves skip it."""
    client: Any
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as client:
        calls: list[Path] = []
        monkeypatch.setattr(state_mod, "build_world", lambda path: calls.append(path))
        saved = client.patch("/api/config", json={"ui": {"theme": "light"}})
        assert saved.status_code == 200, saved.text
        assert calls == []


def test_a_failed_re_read_keeps_the_save(
    config_file: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The file is written and swapped in first, as the setup-mode retry does."""
    client: Any
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as client:
        read: list[Path] = []

        def broken(path: Path) -> state_mod.WorldState:
            read.append(path)
            raise OSError("disk went away")

        monkeypatch.setattr(state_mod, "build_world", broken)
        gone = tmp_path / "no-such-listxml.xml"
        saved = client.patch("/api/config", json={"paths": {"listxml": str(gone)}})

        assert saved.status_code == 200, saved.text
        assert read == [config_file]
        assert client.app.state.world.config.paths.listxml == gone
        on_disk = yaml.safe_load(config_file.read_text(encoding="utf-8"))
        assert on_disk["paths"]["listxml"] == str(gone)
