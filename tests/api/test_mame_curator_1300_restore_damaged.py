"""mame-curator-1300 — a restore refuses a damaged themes or pictures snapshot."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mame_curator.api.themes import STARTER

_ID = "20200101T000000_000000Z"


def _snapshot(config_file: Path, name: str, content: str) -> None:
    folder = config_file.parent / "data" / "snapshots" / _ID
    folder.mkdir(parents=True)
    (folder / name).write_text(content, encoding="utf-8")
    (folder / ".covers.json").write_text(json.dumps([name]))


@pytest.mark.parametrize("name", ["themes.json", "pictures.json"])
@pytest.mark.parametrize(
    "content",
    ["{not json", '{"unexpected": 1}', "[" * 100_000],
    ids=["not-json", "wrong-shape", "too-deep"],
)
def test_a_damaged_snapshot_is_refused_and_the_live_file_kept(
    client: Any, config_file: Path, name: str, content: str
) -> None:
    live = config_file.parent / "data" / name
    live.parent.mkdir(exist_ok=True)
    live.write_text("held before the restore", encoding="utf-8")
    _snapshot(config_file, name, content)

    reply = client.post(f"/api/config/snapshots/{_ID}/restore")

    assert reply.status_code == 422, reply.text
    assert reply.json()["code"] == "snapshot_unusable"
    assert live.read_text(encoding="utf-8") == "held before the restore"


def test_one_bad_theme_in_a_good_snapshot_is_skipped(client: Any, config_file: Path) -> None:
    entries = {"0123456789abcdef": STARTER, "fedcba9876543210": {"name": "broken"}}
    _snapshot(config_file, "themes.json", json.dumps({"themes": entries}))

    reply = client.post(f"/api/config/snapshots/{_ID}/restore")

    assert reply.status_code == 200, reply.text
    names = [t["theme"]["name"] for t in client.get("/api/themes").json()["themes"]]
    assert names == [STARTER["name"]]
