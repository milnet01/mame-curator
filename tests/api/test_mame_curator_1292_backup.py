"""mame-curator-1292 — imported themes in Backup export, import and restore.

Per ``docs/specs/mame-curator-1292-importable-themes.md`` §4.7, INV-9.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mame_curator.api.themes import STARTER


def _import(client: Any, **changes: Any) -> str:
    reply = client.post("/api/themes", json={"text": json.dumps({**STARTER, **changes})})
    assert reply.status_code == 200, reply.text
    return str(reply.json()["id"])


def _themes(client: Any) -> dict[str, str]:
    """The saved themes' names, by id."""
    return {t["id"]: t["theme"]["name"] for t in client.get("/api/themes").json()["themes"]}


def _export(client: Any) -> dict[str, Any]:
    bundle: dict[str, Any] = client.post("/api/config/export").json()
    return bundle


def _files(folder: Path) -> dict[Path, bytes]:
    return {p: p.read_bytes() for p in folder.rglob("*") if p.is_file()}


def test_export_holds_themes_exactly_when_there_are_some(client: Any) -> None:
    assert "themes" not in _export(client)
    theme_id = _import(client)
    assert _export(client)["themes"] == {"themes": {theme_id: STARTER}}


def test_a_backup_brings_its_theme_and_the_choice_back(client: Any) -> None:
    theme_id = _import(client)
    client.patch("/api/config", json={"ui": {"custom_theme": theme_id}})
    bundle = _export(client)
    client.delete(f"/api/themes/{theme_id}")
    client.patch("/api/config", json={"ui": {"custom_theme": None}})

    assert client.post("/api/config/import", json=bundle).status_code == 200

    assert _themes(client) == {theme_id: "My theme"}
    assert client.get("/api/config").json()["ui"]["custom_theme"] == theme_id


def test_import_replaces_the_same_id_or_name_and_leaves_the_rest(client: Any) -> None:
    by_id = _import(client, name="By id")
    _import(client, name="By name")
    other = _import(client, name="Other")
    bundle = _export(client)
    new_id = "0123456789abcdef"
    bundle["themes"] = {
        "themes": {
            by_id: {**STARTER, "name": "Renamed"},
            new_id: {**STARTER, "name": "BY NAME"},
        }
    }
    assert client.post("/api/config/import", json=bundle).status_code == 200
    assert _themes(client) == {by_id: "Renamed", new_id: "BY NAME", other: "Other"}


def test_a_choice_that_is_not_text_is_refused(client: Any, config_file: Path) -> None:
    """JSON can carry half a character, which no reply could then send back."""
    before = config_file.read_bytes()
    bundle = _export(client)
    bundle["config"]["ui"]["custom_theme"] = chr(0xD800)
    patch = {"ui": {"custom_theme": chr(0xD800)}}
    for method, path, body in (
        ("PATCH", "/api/config", patch),
        ("POST", "/api/config/import", bundle),
    ):
        # json.dumps writes it as an escape; the client's own encoder cannot.
        sent = {"content": json.dumps(body), "headers": {"content-type": "application/json"}}
        reply = client.request(method, path, **sent)
        assert reply.status_code == 422, reply.text
        assert reply.json()["code"] == "config_invalid"
    assert config_file.read_bytes() == before


def test_a_backup_from_before_themes_leaves_them(client: Any, config_file: Path) -> None:
    old = _export(client)
    del old["config"]["ui"]["custom_theme"]
    theme_id = _import(client)
    stored = (config_file.parent / "data" / "themes.json").read_bytes()
    assert client.post("/api/config/import", json=old).status_code == 200
    assert _themes(client) == {theme_id: "My theme"}
    assert (config_file.parent / "data" / "themes.json").read_bytes() == stored


@pytest.mark.parametrize(
    ("themes", "says"),
    [
        ({}, "no themes object"),
        ({"themes": []}, "no themes object"),
        ({"themes": {"../../x": STARTER}}, "'../../x' is not a theme id"),
        (
            {"themes": {"0123456789abcdef": {**STARTER, "corner_radius": 99}}},
            "theme 0123456789abcdef ('My theme'): corner_radius: 99 does not fit",
        ),
    ],
)
def test_an_invalid_theme_refuses_the_whole_backup(
    client: Any, config_file: Path, themes: dict[str, Any], says: str
) -> None:
    _import(client)
    bundle = _export(client)
    bundle["config"]["ui"]["theme"] = "light"
    bundle["themes"] = themes
    before = _files(config_file.parent)

    reply = client.post("/api/config/import", json=bundle)

    assert reply.status_code == 422
    assert reply.json()["code"] == "config_invalid"
    assert f"invalid themes: {says}" in reply.json()["detail"]
    assert _files(config_file.parent) == before


def test_restore_returns_the_snapshots_themes(client: Any, config_file: Path) -> None:
    first = _import(client, name="First")
    _import(client, name="Second")  # Snapshots the file holding only the first.
    snapshots = config_file.parent / "data" / "snapshots"
    newest = max(p.parent.name for p in snapshots.glob("*/themes.json"))
    reply = client.post(f"/api/config/snapshots/{newest}/restore")
    assert reply.status_code == 200, reply.text
    assert _themes(client) == {first: "First"}
