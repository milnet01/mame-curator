"""mame-curator-1294: the setup check says what loaded, a main type finds its kinds,
and games with no known BIOS are one line, not one each.
"""

from __future__ import annotations

import asyncio
import re
import shutil
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from mame_curator.api import create_app
from mame_curator.api.jobs import JobManager
from mame_curator.copy import BIOSResolutionWarning
from tests.api.conftest import LOCAL_URL
from tests.api.test_mame_curator_1291_copy_jobs import _job


def _files(config_file: Path) -> dict[str, dict[str, Any]]:
    client: Any
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as client:
        files: dict[str, dict[str, Any]] = client.get("/api/setup/check").json()["reference_files"]
        return files


def _set_path(config_file: Path, key: str, value: Path) -> None:
    text = config_file.read_text(encoding="utf-8")
    text, count = re.subn(rf"(?m)^  {key}: .*$", lambda _m: f"  {key}: {value}", text)
    assert count == 1
    config_file.write_text(text, encoding="utf-8")


@pytest.mark.parametrize("key", ["catver", "languages", "bestgames", "mature"])
def test_an_ini_that_gave_no_data_is_there_but_not_loaded(
    config_file: Path, tmp_path: Path, key: str
) -> None:
    assert _files(config_file)[key]["loaded"] is True

    bad = tmp_path / f"bad-{key}.ini"
    bad.write_bytes(b"\x00\xff\xfe not an ini")
    _set_path(config_file, key, bad)

    status = _files(config_file)[key]
    assert (status["exists"], status["loaded"]) == (True, False)


def test_a_listxml_moved_after_the_start_is_still_loaded(
    config_file: Path, listxml: Path, tmp_path: Path
) -> None:
    own = tmp_path / "own-listxml.xml"
    shutil.copy2(listxml, own)
    _set_path(config_file, "listxml", own)
    client: Any
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as client:
        own.unlink()
        status = client.get("/api/setup/check").json()["reference_files"]["listxml"]
    assert (status["exists"], status["loaded"]) == (False, True)


def _names(client: Any, genre: str) -> set[str]:
    reply = client.get("/api/games", params={"genre": genre, "page_size": 500})
    assert reply.status_code == 200, reply.text
    return {item["short_name"] for item in reply.json()["items"]}


@pytest.mark.parametrize(
    ("category", "genre", "found"),
    [
        ("Shooter / Gallery", "Shooter", True),
        ("Shooter", "Shooter", True),
        ("Shooter / Gallery", "Shooter / Gallery", True),
        ("Shooter / Gun", "Shooter / Gallery", False),
        ("Shooter Games / Gun", "Shooter", False),
        ("Maze / Shooter", "Shooter", False),
    ],
)
def test_a_main_type_finds_every_kind_of_it(
    client: Any, category: str, genre: str, found: bool
) -> None:
    world = client.app.state.world
    (game,) = world.filter_result.winners
    client.app.state.world = world.model_copy(
        update={"ctx": world.ctx.model_copy(update={"category": {game: category}})}
    )

    assert _names(client, genre) == ({game} if found else set())


@pytest.mark.asyncio
@pytest.mark.parametrize("games", [1, 3])
async def test_games_not_in_the_listxml_are_one_event(tmp_path: Path, games: int) -> None:
    manager = JobManager(tmp_path / "history", loop=asyncio.get_running_loop())
    job = _job(tmp_path)
    manager._current = job

    manager._emit_start_events(
        job,
        tuple(
            BIOSResolutionWarning(name=f"game{n}", kind="missing_from_listxml")
            for n in range(games)
        ),
    )

    sent = [e.payload for e in job.lifecycle_history if e.event == "bios_warning"]
    assert sent == [{"name": "game0", "kind": "missing_from_listxml", "count": games}]
