"""mame-curator-1277 — the update routes' findings from the 2026-11-30 code review.

RC30-03-1 (rollback over moved commits), RC30-03-2 (the rollback point
recorded before the tree moves), RC30-03-3 (a no-op apply), RC30-03-4 (a
record that will not write), RC30-03-5 and RC30-03-6 (the INI apply's late
failures) and RC30-03-8 (a dev check during an update).
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

import mame_curator.api.routes.updates as routes
import mame_curator.api.routes.updates_ini as ini_routes
from mame_curator.api.schemas import AppUpdateInfo
from tests.api import test_routes_updates as _updates
from tests.api import test_routes_updates_ini as _ini
from tests.updates.gitrepo import Recorder, commit, git, make_clone

# The fixtures those files define, shared rather than copied.
gh = _updates.gh
winner, upstream = _ini.winner, _ini.upstream
mature_ini = _ini.mature_ini

posix_only = pytest.mark.skipif(sys.platform == "win32", reason="drives git; POSIX-only")


def _git_install(client: Any, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Path:
    """A clone on v1.0.0 behind a release v1.1.0, wired into the app."""
    monkeypatch.setattr(routes, "install_kind", lambda: "git")
    monkeypatch.setattr(routes, "__version__", "1.0.0")  # the clone predates v1.1.0
    repo = make_clone(tmp_path / "git")
    state = client.app.state
    state.update_repo, state.update_run = repo, Recorder()
    state.started_commit = git(repo, "rev-parse", "HEAD")
    return repo


def _block_activity_log(client: Any) -> None:
    """Make every activity append fail the way it really does: a folder holds the name."""
    (client.app.state.world.data_dir / "activity.jsonl").mkdir(parents=True)


def _record(client: Any) -> dict[str, Any]:
    path = client.app.state.world.data_dir / "update-state.json"
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return data


@posix_only
def test_rollback_refuses_when_the_clone_moved_on(
    client: Any, gh: _updates.FakeGitHub, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """RC30-03-1: a commit made after the update is not thrown away."""
    repo = _git_install(client, monkeypatch, tmp_path)
    gh.tag = "v1.1.0"
    assert client.post("/api/updates/apply").status_code == 200
    commit(repo, "mine.txt")
    head = git(repo, "rev-parse", "HEAD")

    response = client.post("/api/updates/rollback")

    assert response.status_code == 409, response.text
    assert response.json()["code"] == "update_head_moved"
    assert git(repo, "rev-parse", "HEAD") == head


class _Killed(RuntimeError):
    """Stands in for the server dying while ``uv sync`` runs."""


class _DiesInSync(Recorder):
    def __call__(self, args: Any, **kwargs: Any) -> subprocess.CompletedProcess[str]:
        if args[0] == "uv":
            raise _Killed("killed during uv sync")
        return super().__call__(args, **kwargs)


@posix_only
def test_the_rollback_point_is_recorded_before_the_tree_moves(
    client: Any, gh: _updates.FakeGitHub, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """RC30-03-2: an update cut short in the sync still leaves a way back."""
    repo = _git_install(client, monkeypatch, tmp_path)
    old = git(repo, "rev-parse", "HEAD")
    client.app.state.update_run = _DiesInSync()
    gh.tag = "v1.1.0"

    with pytest.raises(_Killed):
        client.post("/api/updates/apply")

    record = _record(client)
    assert record["previous_commit"] == old
    assert record["to_commit"] == git(repo, "rev-parse", "v1.1.0")


@posix_only
def test_a_refused_merge_keeps_the_earlier_record(
    client: Any, gh: _updates.FakeGitHub, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """RC30-03-2: the record written ahead of the merge is withdrawn when HEAD stays."""
    repo = _git_install(client, monkeypatch, tmp_path)
    data_dir = client.app.state.world.data_dir
    data_dir.mkdir(parents=True, exist_ok=True)
    earlier = {"previous_commit": "a" * 40, "to_commit": git(repo, "rev-parse", "HEAD")}
    (data_dir / "update-state.json").write_text(json.dumps(earlier), encoding="utf-8")
    (repo / "b.txt").write_text("in the way")
    gh.tag = "v1.1.0"

    response = client.post("/api/updates/apply")

    assert response.json()["code"] == "update_merge_refused"
    assert _record(client) == earlier


def test_a_pending_record_is_not_a_pending_restart(
    client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    """RC30-03-2: an update cut short before its merge must not hide Update."""
    monkeypatch.setattr(routes, "install_kind", lambda: "git")
    state = client.app.state
    state.started_commit = "a" * 40
    data_dir = state.world.data_dir
    data_dir.mkdir(parents=True, exist_ok=True)
    pending = {"previous_commit": "a" * 40, "to_commit": "b" * 40, "pending": True}
    (data_dir / "update-state.json").write_text(json.dumps(pending), encoding="utf-8")
    state.update_cache["stable"] = (
        float("inf"),
        AppUpdateInfo(current_version="1.0.0", latest_version=None, update_available=False),
    )

    assert client.get("/api/updates/check").json()["app"]["restart_pending"] is False


@posix_only
def test_a_second_apply_keeps_the_rollback_point(
    client: Any, gh: _updates.FakeGitHub, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """RC30-03-3: applying again before a restart is refused, not recorded."""
    repo = _git_install(client, monkeypatch, tmp_path)
    old = git(repo, "rev-parse", "HEAD")
    gh.tag = "v1.1.0"
    assert client.post("/api/updates/apply").status_code == 200

    again = client.post("/api/updates/apply")

    assert again.status_code == 409, again.text
    assert again.json()["code"] == "update_not_available"
    assert _record(client)["previous_commit"] == old


@posix_only
def test_a_record_that_will_not_write_keeps_rollback(
    client: Any, gh: _updates.FakeGitHub, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """RC30-03-4: the closing write failing leaves the way back in place."""
    repo = _git_install(client, monkeypatch, tmp_path)
    old = git(repo, "rev-parse", "HEAD")
    real = routes._write_record

    def only_the_closing_write_fails(world: Any, record: dict[str, Any]) -> None:
        if not record.get("pending"):
            raise OSError(28, "No space left on device")
        real(world, record)

    monkeypatch.setattr(routes, "_write_record", only_the_closing_write_fails)
    gh.tag = "v1.1.0"
    assert client.post("/api/updates/apply").status_code == 200
    monkeypatch.setattr(routes, "_write_record", real)

    assert client.get("/api/updates/check").json()["app"]["rollback_available"]
    assert client.post("/api/updates/rollback").status_code == 200
    assert git(repo, "rev-parse", "HEAD") == old


@posix_only
def test_an_update_whose_activity_will_not_write_still_succeeds(
    client: Any, gh: _updates.FakeGitHub, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """mame-curator-1291: the tree already moved, so apply and rollback both say so."""
    repo = _git_install(client, monkeypatch, tmp_path)
    old = git(repo, "rev-parse", "HEAD")
    gh.tag = "v1.1.0"
    _block_activity_log(client)

    applied = client.post("/api/updates/apply")
    assert applied.status_code == 200, applied.text
    rolled = client.post("/api/updates/rollback")
    assert rolled.status_code == 200, rolled.text
    assert git(repo, "rev-parse", "HEAD") == old


@posix_only
def test_a_dev_check_does_not_fetch_during_an_update(
    client: Any, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """RC30-03-8: the check stays out of git while an apply holds the clone."""
    _git_install(client, monkeypatch, tmp_path)
    assert client.patch("/api/config", json={"updates": {"channel": "dev"}}).status_code == 200
    first = client.get("/api/updates/check").json()["app"]
    rec = Recorder()
    state = client.app.state
    state.update_run = rec

    class Held:
        def locked(self) -> bool:
            return True

    monkeypatch.setattr(state, "update_lock", Held())
    answer = client.get("/api/updates/check", params={"refresh": True}).json()["app"]

    assert not any(args[1] == "fetch" for args, _ in rec.calls)
    assert answer["latest_version"] == first["latest_version"]


def test_an_ini_apply_whose_activity_will_not_write_still_succeeds(
    client: Any,
    winner: str,
    upstream: dict[str, bytes],
    mature_ini: Path,
) -> None:
    """RC30-03-5: the files and the world already changed; the answer says so."""
    assert client.post("/api/updates/ini/preview").status_code == 200

    _block_activity_log(client)
    response = client.post("/api/updates/ini/apply")

    assert response.status_code == 200, response.text
    assert client.app.state.ini_staged is None


def test_a_failed_world_swap_puts_the_inis_back(
    client: Any,
    winner: str,
    upstream: dict[str, bytes],
    mature_ini: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """RC30-03-6: disk goes back to what the running world was built from."""
    before = mature_ini.read_bytes()
    assert client.post("/api/updates/ini/preview").status_code == 200

    def broken(*_a: Any, **_k: Any) -> None:
        raise OSError(5, "Input/output error")

    monkeypatch.setattr(ini_routes, "replace_world", broken)
    with pytest.raises(OSError):
        client.post("/api/updates/ini/apply")

    assert mature_ini.read_bytes() == before


def test_a_failed_world_swap_puts_the_config_back(
    client: Any,
    winner: str,
    upstream: dict[str, bytes],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """RC30-03-6: a new INI path written into the config is taken out again."""
    assert client.patch("/api/config", json={"paths": {"mature": None}}).status_code == 200
    world = client.app.state.world
    config_before = world.config_path.read_bytes()
    assert "mature.ini" in client.post("/api/updates/ini/preview").json()["changed_files"]

    def broken(*_a: Any, **_k: Any) -> None:
        raise OSError(5, "Input/output error")

    monkeypatch.setattr(ini_routes, "replace_world", broken)
    with pytest.raises(OSError):
        client.post("/api/updates/ini/apply")

    assert not (world.data_dir / "ini" / "mature.ini").exists()
    assert world.config_path.read_bytes() == config_before
