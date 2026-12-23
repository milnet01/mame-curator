"""mame-curator-1250 — the update routes' faults (2026-11-11 code review).

CR-07-6 (a rollback's record), CR-07-5 (a stale INI preview), CR-07-10 (a
failed put-back) and CR-07-11 (a config that will not load).
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import pytest

import mame_curator.api.routes.updates as routes
import mame_curator.api.routes.updates_ini as ini_routes
from tests.api import test_routes_updates as _updates
from tests.api import test_routes_updates_ini as _ini
from tests.updates.gitrepo import Recorder, git, make_clone

# The fixtures those files define, shared rather than copied.
gh = _updates.gh
winner, upstream = _ini.winner, _ini.upstream
catver_ini, mature_ini = _ini.catver_ini, _ini.mature_ini


@pytest.fixture(autouse=True)
def _no_sleep(no_sleep: None) -> None:
    """A failed download retries with back-off; do not actually sleep."""


@pytest.mark.skipif(sys.platform == "win32", reason="drives git; POSIX-only")
def test_a_rollback_whose_record_will_not_write_still_says_it_rolled_back(
    client: Any,
    gh: _updates.FakeGitHub,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """CR-07-6: the tree already went back; the answer must say so."""
    monkeypatch.setattr(routes, "install_kind", lambda: "git")
    repo = make_clone(tmp_path / "git")
    gh.tag = "v1.1.0"
    monkeypatch.setattr(routes, "__version__", "1.0.0")
    client.app.state.update_repo, client.app.state.update_run = repo, Recorder()
    assert client.post("/api/updates/apply").status_code == 200

    def disk_full(*_a: Any, **_k: Any) -> None:
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(routes, "_write_record", disk_full)
    response = client.post("/api/updates/rollback")
    assert response.status_code == 200, response.text
    assert git(repo, "rev-parse", "HEAD") == git(repo, "rev-parse", "v1.0.0")


def test_a_preview_made_before_a_settings_change_is_not_applied(
    client: Any,
    winner: str,
    upstream: dict[str, bytes],
    mature_ini: Path,
) -> None:
    """CR-07-5: applying it would put back the settings the preview saw."""
    live_before = mature_ini.read_bytes()
    assert client.post("/api/updates/ini/preview").status_code == 200
    changed = client.patch("/api/config", json={"filters": {"drop_mature": False}})
    assert changed.status_code == 200, changed.text

    response = client.post("/api/updates/ini/apply")

    assert response.status_code == 409
    assert response.json()["code"] == "ini_preview_missing"
    assert mature_ini.read_bytes() == live_before
    assert client.app.state.world.config.filters.drop_mature is False


def test_a_failed_put_back_still_raises_the_first_error(
    client: Any,
    winner: str,
    upstream: dict[str, bytes],
    catver_ini: Path,
    mature_ini: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """CR-07-10: the write that failed is the cause; a put-back failing is not."""
    upstream["catver.ini"] += b"\n"
    assert client.post("/api/updates/ini/preview").json()["changed_files"] == [
        "catver.ini",
        "mature.ini",
    ]
    from mame_curator._atomic import atomic_write_bytes as real

    calls: list[Path] = []

    def fail_second_and_third(path: Path, data: bytes) -> None:
        calls.append(path)
        if len(calls) == 2:
            raise OSError(28, "No space left on device")
        if len(calls) == 3:
            raise OSError(5, "Input/output error")
        real(path, data)

    monkeypatch.setattr(ini_routes, "atomic_write_bytes", fail_second_and_third)
    with pytest.raises(OSError) as err:
        client.post("/api/updates/ini/apply")
    assert err.value.errno == 28


def test_a_config_that_will_not_load_writes_nothing(
    client: Any,
    winner: str,
    upstream: dict[str, bytes],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """CR-07-11: checked before any file is written, so disk and memory agree."""
    from mame_curator.api.errors import ConfigError
    from mame_curator.api.schemas import AppConfig

    assert client.patch("/api/config", json={"paths": {"mature": None}}).status_code == 200
    world = client.app.state.world
    config_before = world.config_path.read_bytes()
    assert "mature.ini" in client.post("/api/updates/ini/preview").json()["changed_files"]

    def refuse(*_a: Any, **_k: Any) -> None:
        raise ConfigError("config validation failed")

    monkeypatch.setattr(AppConfig, "model_validate", refuse)
    response = client.post("/api/updates/ini/apply")

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "config_invalid"

    assert not (world.data_dir / "ini" / "mature.ini").exists()
    assert world.config_path.read_bytes() == config_before
    assert client.app.state.world is world
