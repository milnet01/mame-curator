"""mame-curator-1292 — saving, choosing and loading imported themes.

Per ``docs/specs/mame-curator-1292-importable-themes.md`` §4.3 and §4.4,
INV-6 to INV-8.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any

import pytest
import yaml

from mame_curator.api.state import build_world
from mame_curator.api.themes import MAX_THEMES, STARTER

_ID = "0123456789abcdef"


def _themes_file(config_file: Path) -> Path:
    return config_file.parent / "data" / "themes.json"


def _import(client: Any, **changes: Any) -> dict[str, Any]:
    reply = client.post("/api/themes", json={"text": json.dumps({**STARTER, **changes})})
    assert reply.status_code == 200, reply.text
    saved: dict[str, Any] = reply.json()
    return saved


def _names(client: Any) -> list[str]:
    return [t["theme"]["name"] for t in client.get("/api/themes").json()["themes"]]


def _files(folder: Path) -> set[Path]:
    return {p.relative_to(folder) for p in folder.rglob("*") if p.is_file()}


# ---- INV-6: checking and saving ---------------------------------------------


def test_check_writes_nothing(client: Any, config_file: Path) -> None:
    before = _files(config_file.parent)
    assert client.post("/api/themes/check", json={"text": json.dumps(STARTER)}).status_code == 200
    assert _files(config_file.parent) == before
    assert _names(client) == []


def test_a_themes_name_never_reaches_a_path(client: Any, config_file: Path) -> None:
    before = _files(config_file.parent)
    saved = _import(client, name="../../config")
    assert re.fullmatch(r"[0-9a-f]{16}", saved["id"])
    assert _files(config_file.parent) - before == {Path("data/themes.json")}
    stored = json.loads(_themes_file(config_file).read_text(encoding="utf-8"))
    assert stored == {"themes": {saved["id"]: {**STARTER, "name": "../../config"}}}


def test_importing_the_same_name_replaces_it_and_keeps_the_old_file(
    client: Any, config_file: Path
) -> None:
    first = _import(client, name="Arcade")
    held = _themes_file(config_file).read_bytes()
    check = client.post(
        "/api/themes/check", json={"text": json.dumps({**STARTER, "name": "ARCADE"})}
    )
    assert check.json()["replaces"] is True

    second = _import(client, name="ARCADE", corner_radius=0)

    assert second["id"] == first["id"]
    listed = client.get("/api/themes").json()["themes"]
    assert [(t["id"], t["theme"]["name"]) for t in listed] == [(first["id"], "ARCADE")]
    snapshots = config_file.parent / "data" / "snapshots"
    assert held in [p.read_bytes() for p in snapshots.glob("*/themes.json")]


def test_themes_are_listed_by_name(client: Any) -> None:
    for name in ("beta", "Alpha", "Gamma"):
        _import(client, name=name)
    assert _names(client) == ["Alpha", "beta", "Gamma"]


def test_one_theme_too_many_is_refused_but_a_replacement_is_not(client: Any) -> None:
    for i in range(MAX_THEMES):
        _import(client, name=f"Theme {i}")
    reply = client.post("/api/themes", json={"text": json.dumps(STARTER)})
    assert reply.status_code == 422
    assert reply.json()["code"] == "theme_invalid"
    assert "Delete one first" in reply.json()["detail"]
    _import(client, name="Theme 7", corner_radius=0)
    assert len(_names(client)) == MAX_THEMES


def test_deleting_a_theme(client: Any) -> None:
    keep = _import(client, name="Keep")
    gone = _import(client, name="Gone")
    reply = client.delete(f"/api/themes/{gone['id']}")
    assert [t["id"] for t in reply.json()["themes"]] == [keep["id"]]
    again = client.delete(f"/api/themes/{gone['id']}")
    assert (again.status_code, again.json()["code"]) == (404, "theme_not_found")


# ---- INV-7: a bad file never stops the app ----------------------------------


def test_a_missing_themes_file_is_no_themes_and_no_warning(
    config_file: Path, fake_home: Path, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.WARNING, logger="mame_curator.api.themes")
    assert build_world(config_file).themes.themes == {}
    assert not [r for r in caplog.records if r.name == "mame_curator.api.themes"]


@pytest.mark.parametrize(
    "content",
    [b"\xff\xfe not utf-8", b"not json", b"[]", b'{"themes": []}', b"[" * 200_000, None],
    ids=["not-utf8", "not-json", "a-list", "no-object", "deep", "a-folder"],
)
def test_a_damaged_themes_file_is_no_themes(
    config_file: Path, fake_home: Path, content: bytes | None, caplog: pytest.LogCaptureFixture
) -> None:
    path = _themes_file(config_file)
    path.parent.mkdir(exist_ok=True)
    if content is None:
        path.mkdir()
    else:
        path.write_bytes(content)
    caplog.set_level(logging.WARNING, logger="mame_curator.api.themes")

    assert build_world(config_file).themes.themes == {}

    assert len([r for r in caplog.records if r.name == "mame_curator.api.themes"]) == 1
    if content is not None:
        assert path.read_bytes() == content


def test_one_bad_entry_does_not_hide_the_others(
    config_file: Path, fake_home: Path, caplog: pytest.LogCaptureFixture
) -> None:
    path = _themes_file(config_file)
    path.parent.mkdir(exist_ok=True)
    entries = {"../../x": STARTER, "f" * 16: {**STARTER, "base": "sf2"}, _ID: STARTER}
    path.write_text(json.dumps({"themes": entries}), encoding="utf-8")
    caplog.set_level(logging.WARNING, logger="mame_curator.api.themes")

    assert set(build_world(config_file).themes.themes) == {_ID}

    assert len([r for r in caplog.records if r.name == "mame_curator.api.themes"]) == 2


def test_a_save_keeps_the_entries_it_could_not_read(config_file: Path, client: Any) -> None:
    """A theme from a newer version, or one with a typing mistake, is not erased."""
    path = _themes_file(config_file)
    path.parent.mkdir(exist_ok=True)
    unread = {"e" * 16: {**STARTER, "name": "Newer", "glow": True}, "f" * 16: "a mistake"}
    path.write_text(json.dumps({"themes": unread}), encoding="utf-8")

    saved = _import(client, name="Another")
    client.delete(f"/api/themes/{saved['id']}")

    assert json.loads(path.read_text(encoding="utf-8"))["themes"] == unread
    assert _names(client) == []


def test_a_choice_with_no_theme_still_starts(config_file: Path, fake_home: Path) -> None:
    raw = yaml.safe_load(config_file.read_text(encoding="utf-8"))
    raw["ui"]["custom_theme"] = "no-such-theme"
    config_file.write_text(yaml.safe_dump(raw), encoding="utf-8")
    assert build_world(config_file).config.ui.custom_theme == "no-such-theme"


# ---- INV-8: going back a version --------------------------------------------


def test_choosing_a_theme_leaves_a_config_an_older_version_reads(
    client: Any, config_file: Path
) -> None:
    """v1.4.x drops ``custom_theme`` and reads ``theme``, from its six names."""
    saved = _import(client, base="light")
    chosen = {"custom_theme": saved["id"], "theme": "light"}
    assert client.patch("/api/config", json={"ui": chosen}).status_code == 200
    ui = yaml.safe_load(config_file.read_text(encoding="utf-8"))["ui"]
    assert (ui["custom_theme"], ui["theme"]) == (saved["id"], "light")

    refused = client.patch("/api/config", json={"ui": {"theme": saved["id"]}})
    assert refused.status_code == 422

    built_in = client.patch("/api/config", json={"ui": {"custom_theme": None, "theme": "sf2"}})
    assert built_in.status_code == 200, built_in.text
    ui = yaml.safe_load(config_file.read_text(encoding="utf-8"))["ui"]
    assert (ui["custom_theme"], ui["theme"]) == (None, "sf2")
