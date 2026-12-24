"""mame-curator-1261 — the setup questions again, once games are loaded.

The page saves through PATCH /api/config. A new game list used to be written
down but not read until a restart, which nothing asked for. Contract:
``src/mame_curator/api/spec.md`` and
``docs/specs/mame-curator-1145-setup-wizard.md`` §4.6.
"""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Any

import pytest

from mame_curator.parser import parse_dat


@pytest.fixture
def other_dat(tmp_path: Path, mini_dat: Path) -> Path:
    """The mini list with Pac-Man under another short name."""
    path = tmp_path / "other.dat.xml"
    text = mini_dat.read_text(encoding="utf-8").replace('"pacman"', '"puckman"')
    path.write_text(text, encoding="utf-8")
    return path


def _has(client: Any, name: str) -> bool:
    return bool(client.get(f"/api/games/{name}").status_code == 200)


def test_a_new_game_list_loads_its_games_at_once(client: Any, other_dat: Path) -> None:
    assert _has(client, "pacman")
    reply = client.patch("/api/config", json={"paths": {"source_dat": str(other_dat)}})
    assert reply.status_code == 200, reply.text
    assert reply.json()["restart_required"] is False
    assert _has(client, "puckman")
    assert not _has(client, "pacman")


def test_a_list_that_will_not_read_is_refused_and_nothing_changes(
    client: Any, config_file: Path, tmp_path: Path, dest_dir: Path
) -> None:
    """It starts as a game list, so only reading it all finds the damage."""
    broken = tmp_path / "broken.dat.xml"
    broken.write_text("<datafile><machine name='pacman'></machine><mach", encoding="utf-8")
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    before = config_file.read_bytes()

    reply = client.patch(
        "/api/config",
        json={"paths": {"source_dat": str(broken), "dest_roms": str(elsewhere)}},
    )
    assert reply.status_code == 422
    (field,) = reply.json()["fields"]
    assert field["loc"] == "paths.source_dat"
    assert field["msg"] == "That file could not be read as a game list. Please choose another."
    assert config_file.read_bytes() == before
    assert client.get("/api/config").json()["paths"]["dest_roms"] == str(dest_dir)
    assert _has(client, "pacman")


def test_a_backup_naming_another_game_list_loads_it(client: Any, other_dat: Path) -> None:
    bundle = client.post("/api/config/export").json()
    bundle["config"]["paths"]["source_dat"] = str(other_dat)
    reply = client.post("/api/config/import", json=bundle)
    assert reply.status_code == 200, reply.text
    assert _has(client, "puckman")


def test_answering_again_touches_no_choice_note_or_picture(
    client: Any, config_file: Path, other_dat: Path, tmp_path: Path
) -> None:
    for method, url, body in (
        ("PUT", "/api/games/pacman/notes", {"notes": "my favourite"}),
        ("PUT", "/api/games/pacman/picture", {"source": "libretro", "kind": "title"}),
        ("POST", "/api/overrides", {"parent": "pacman", "winner": "pacmanf"}),
        ("POST", "/api/sessions", {"name": "maze", "session": {"include_genres": ["Maze*"]}}),
    ):
        saved = client.request(method, url, json=body)
        assert saved.status_code < 300, f"{url}: {saved.text}"
    folder = config_file.parent

    def held() -> dict[Path, bytes]:
        return {
            path: path.read_bytes()
            for name in ("overrides.yaml", "sessions.yaml", "notes.json", "pictures.json")
            for path in folder.rglob(name)
            if "snapshots" not in path.parts
        }

    before = held()
    assert len(before) == 4
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    reply = client.patch(
        "/api/config",
        json={"paths": {"source_dat": str(other_dat), "dest_roms": str(elsewhere)}},
    )
    assert reply.status_code == 200, reply.text
    assert held() == before


def test_the_new_list_is_checked_off_the_event_loop(
    client: Any, other_dat: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ran_on: list[int] = []

    def recorded(path: Path) -> Any:
        ran_on.append(threading.get_ident())
        return parse_dat(path)

    async def loop_thread() -> int:
        return threading.get_ident()

    monkeypatch.setattr("mame_curator.api.routes.config.parse_dat", recorded)
    client.patch("/api/config", json={"paths": {"source_dat": str(other_dat)}})
    assert len(ran_on) == 1
    assert client.portal.call(loop_thread) not in ran_on
