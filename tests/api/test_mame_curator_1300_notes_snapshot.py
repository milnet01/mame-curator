"""mame-curator-1300 — a note save keeps the file it replaces."""

from __future__ import annotations

from pathlib import Path
from typing import Any


def test_a_note_save_snapshots_the_notes_it_replaces(client: Any, config_file: Path) -> None:
    data = config_file.parent / "data"
    assert client.put("/api/games/pacman/notes", json={"notes": "first"}).status_code == 200
    held = (data / "notes.json").read_bytes()

    assert client.put("/api/games/pacman/notes", json={"notes": ""}).status_code == 200

    snaps = sorted((data / "snapshots").glob("*/notes.json"))
    assert [p.read_bytes() for p in snaps] == [held]
    reply = client.post(f"/api/config/snapshots/{snaps[0].parent.name}/restore")
    assert reply.status_code == 200, reply.text
    assert client.get("/api/games/pacman/notes").json()["notes"] == "first"
