"""mame-curator-1291 — the server core's review findings (01.*) and the Activity log.

Each test names the finding it covers; the contract is ``api/spec.md``.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import threading
import time
from collections.abc import Callable, Iterator
from datetime import datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from mame_curator.api import persist
from mame_curator.api.errors import ConfigError
from mame_curator.api.schemas_games import NOTE_MAX_CHARS

# ---- 01.1: a rate limit of zero --------------------------------------------


@pytest.mark.parametrize("key", ["arcadedb_rate_limit_per_min", "mobygames_rate_limit_per_min"])
@pytest.mark.parametrize("value", [0, -1])
def test_a_save_refuses_a_picture_rate_limit_below_one(client: Any, key: str, value: int) -> None:
    before = client.get("/api/config").json()["media"][key]

    reply = client.patch("/api/config", json={"media": {key: value}})

    assert reply.status_code == 422, reply.text
    assert reply.json()["fields"][0]["loc"] == f"media.{key}"
    assert client.get("/api/config").json()["media"][key] == before


def test_a_start_with_a_zero_rate_limit_is_a_config_error(app: Any, config_file: Path) -> None:
    """A hand edit: `serve` can report it in one line, not as a crash."""
    text = config_file.read_text(encoding="utf-8")
    config_file.write_text(
        text.replace("media:\n", "media:\n  arcadedb_rate_limit_per_min: 0\n", 1), encoding="utf-8"
    )

    with pytest.raises(ConfigError, match="arcadedb_rate_limit_per_min"), TestClient(app):
        pass

    assert isinstance(app.state.startup_error, ConfigError)


# ---- 01.3: two snapshots in one clock tick ---------------------------------


def test_two_snapshots_in_one_clock_tick_stay_apart(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    class StoppedClock(datetime):
        @classmethod
        def now(cls, tz: Any = None) -> StoppedClock:
            return cls(2026, 12, 23, 12, 0, 0, 999_999, tzinfo=tz)

    monkeypatch.setattr(persist, "datetime", StoppedClock)
    snapshots, config = tmp_path / "snapshots", tmp_path / "config.yaml"

    config.write_text("first", encoding="utf-8")
    first = persist.snapshot_files(snapshots, {"config.yaml": config})
    config.write_text("second", encoding="utf-8")
    second = persist.snapshot_files(snapshots, {"config.yaml": config})

    assert (snapshots / first / "config.yaml").read_text(encoding="utf-8") == "first"
    assert (snapshots / second / "config.yaml").read_text(encoding="utf-8") == "second"
    assert persist.is_snapshot_id(second)
    assert first < second, "the later snapshot must sort as the newer one"


# ---- 01.4, 02.6: a failed rebuild leaves the files alone -------------------


def _user_files(config_file: Path) -> dict[str, bytes]:
    names = ("config.yaml", "overrides.yaml", "sessions.yaml", "data/notes.json")
    paths = [config_file.parent / name for name in names]
    return {p.name: p.read_bytes() for p in paths if p.exists()}


def _bundle(client: Any) -> dict[str, Any]:
    bundle: dict[str, Any] = client.post("/api/config/export").json()
    bundle["config"]["ui"]["theme"] = "light"
    bundle["notes"] = {"pacman": "from the backup"}
    return bundle


_SAVES: dict[str, Callable[[Any, Path], Any]] = {
    "settings": lambda c, _p: c.patch("/api/config", json={"ui": {"theme": "light"}}),
    "import": lambda c, _p: c.post("/api/config/import", json=_bundle(c)),
    "forget-choice": lambda c, _p: c.delete("/api/overrides/pacman"),
    "new-session": lambda c, _p: c.post(
        "/api/sessions", json={"name": "s2", "session": {"include_genres": ["X"]}}
    ),
    "grant": lambda c, p: c.post("/api/fs/allowed-roots", json={"path": str(p / "new")}),
    "revoke": lambda c, _p: c.delete(
        "/api/fs/allowed-roots/"
        + next(
            r["id"]
            for r in c.get("/api/fs/allowed-roots").json()["roots"]
            if r["source"] == "granted"
        )
    ),
    "restore": lambda c, _p: c.post(
        "/api/config/snapshots/"
        + c.get("/api/config/snapshots").json()["items"][-1]["id"]
        + "/restore"
    ),
}


@pytest.mark.parametrize("save", _SAVES)
def test_a_save_whose_rebuild_fails_leaves_disk_and_memory_as_they_were(
    client: Any, config_file: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, save: str
) -> None:
    for folder in ("old", "new"):
        (tmp_path / folder).mkdir()
    ready = [
        client.post("/api/fs/allowed-roots", json={"path": str(tmp_path / "old")}),
        client.post("/api/overrides", json={"parent": "pacman", "winner": "pacmanf"}),
        client.post("/api/sessions", json={"name": "s1", "session": {"include_genres": ["X"]}}),
    ]
    assert [r.status_code for r in ready] == [200, 200, 200], [r.text for r in ready]
    files, world = _user_files(config_file), client.app.state.world

    def broken_filter(*_args: Any, **_kwargs: Any) -> Any:
        raise RuntimeError("the filter broke")

    monkeypatch.setattr("mame_curator.api.state.run_filter", broken_filter)
    with pytest.raises(RuntimeError, match="the filter broke"):
        _SAVES[save](client, tmp_path)

    assert _user_files(config_file) == files
    assert client.app.state.world is world


# ---- a settings folder on a network drive that does not answer -------------


@pytest.fixture
def dead_roms(client: Any, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[list[bool]]:
    """The games folder's drive stops answering; yields, per check, "was it on the event loop?"."""
    from mame_curator.api import disk_check

    drive = tmp_path / "nas"
    drive.mkdir()
    saved = client.patch("/api/config", json={"paths": {"source_roms": str(drive)}})
    assert saved.status_code == 200, saved.text
    release = threading.Event()
    on_loop: list[bool] = []

    def blocking(real: Callable[..., Any]) -> Callable[..., Any]:
        def call(path: Any, *args: Any, **kwargs: Any) -> Any:
            if str(path) == str(drive):
                try:
                    asyncio.get_running_loop()
                    on_loop.append(True)
                except RuntimeError:
                    on_loop.append(False)
                release.wait(timeout=4)
            return real(path, *args, **kwargs)

        return call

    monkeypatch.setattr(os.path, "isdir", blocking(os.path.isdir))
    monkeypatch.setattr(Path, "exists", blocking(Path.exists))
    monkeypatch.setattr(Path, "resolve", blocking(Path.resolve))
    monkeypatch.setattr(disk_check, "WAIT_S", 0.2)
    yield on_loop
    release.set()


def test_a_save_with_the_games_on_a_dead_drive_is_refused_in_time(
    client: Any, dead_roms: list[bool]
) -> None:
    started = time.monotonic()
    reply = client.patch("/api/config", json={"ui": {"theme": "light"}})

    assert time.monotonic() - started < 3
    assert reply.status_code == 422, reply.text
    assert [(f["loc"], f["type"]) for f in reply.json()["fields"]] == [
        ("paths.source_roms", "path_not_found")
    ]
    assert dead_roms
    assert not any(dead_roms), "a folder check ran on the event loop"


def test_an_import_checks_its_folders_off_the_event_loop(
    client: Any, dead_roms: list[bool], tmp_path: Path
) -> None:
    bundle = client.post("/api/config/export").json()
    bundle["config"]["paths"]["dest_roms"] = str(tmp_path / "elsewhere")

    started = time.monotonic()
    assert client.post("/api/config/import", json=bundle).status_code == 200

    assert time.monotonic() - started < 3
    assert dead_roms
    assert not any(dead_roms), "a folder check ran on the event loop"


# ---- 01.5: a backup's long notes -------------------------------------------


def test_an_import_cuts_a_note_to_the_length_a_save_allows(
    client: Any, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    """Cut, not refused: an export may hold a hand-edited long note."""
    bundle = client.post("/api/config/export").json()
    bundle["notes"] = {"pacman": "x" * (NOTE_MAX_CHARS + 1), "neogeo": "short"}

    with caplog.at_level(logging.WARNING, logger="mame_curator.api.routes.backup"):
        assert client.post("/api/config/import", json=bundle).status_code == 200

    saved = client.post("/api/config/export").json()["notes"]
    assert saved == {"pacman": "x" * NOTE_MAX_CHARS, "neogeo": "short"}
    assert any("pacman" in r.getMessage() for r in caplog.records)


# ---- 01.7: setup checks that arrive together -------------------------------


def test_setup_checks_that_arrive_together_read_the_list_once(
    client: Any, mini_dat: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from mame_curator.api.routes import stubs

    dat = tmp_path / "other.dat.xml"
    dat.write_bytes(mini_dat.read_bytes())
    reads: list[Path] = []

    def slow_parse_dat(path: Path) -> dict[str, Any]:
        reads.append(path)
        time.sleep(0.2)
        return {}

    monkeypatch.setattr(stubs, "parse_dat", slow_parse_dat)
    answers: list[bool] = []
    world = client.app.state.world
    checks = [
        threading.Thread(target=lambda: answers.append(stubs._dat_parses(dat, world)))
        for _ in range(4)
    ]
    for check in checks:
        check.start()
    for check in checks:
        check.join(timeout=10)

    assert answers == [True] * 4
    assert reads == [dat]


# ---- The Activity log that is there but cannot be opened -------------------


def test_an_activity_log_that_cannot_be_opened_is_a_plain_error(
    client: Any, tmp_path: Path
) -> None:
    """A folder of that name stands in for any file the system will not open."""
    (tmp_path / "data" / "activity.jsonl").mkdir(parents=True)

    reply = client.get("/api/activity")

    assert reply.status_code == 502, reply.text
    assert reply.json()["code"] == "activity_unreadable"
    assert re.match(r"The activity log could not be read", reply.json()["detail"])
    assert "\n" not in reply.json()["detail"]
