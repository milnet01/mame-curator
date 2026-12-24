"""mame-curator-1292 — which theme files are accepted, refused and warned about.

Per ``docs/specs/mame-curator-1292-importable-themes.md`` §4.2, INV-3 to INV-5.
"""

from __future__ import annotations

import copy
import json
import re
from pathlib import Path
from typing import Any

import pytest

from mame_curator.api.themes import (
    COLOR_NAMES,
    CONTRAST_PAIRS,
    MAX_FILE_BYTES,
    STARTER,
    parse_theme,
    weak_pairs,
)

_FRONTEND = Path(__file__).resolve().parents[2] / "frontend" / "src"
_NOT_A_THEME = "This is not a MAME Curator theme file."


def _theme(**changes: Any) -> dict[str, Any]:
    return {**copy.deepcopy(STARTER), **changes}


def _with_colors(**colors: Any) -> dict[str, Any]:
    """The starter with colours changed; ``card_foreground`` names card-foreground."""
    renamed = {name.replace("_", "-"): value for name, value in colors.items()}
    return _theme(colors={**STARTER["colors"], **renamed})


def _without(key: str) -> dict[str, Any]:
    theme = _theme()
    del theme[key]
    return theme


def _refusal(client: Any, text: str) -> str:
    """The ``detail`` both routes refuse ``text`` with, checked to be one line."""
    details = set()
    for path in ("/api/themes/check", "/api/themes"):
        reply = client.post(path, json={"text": text})
        assert reply.status_code == 422, reply.text
        assert reply.json()["code"] == "theme_invalid"
        details.add(reply.json()["detail"])
    assert len(details) == 1
    detail = str(details.pop())
    assert detail.isprintable()
    assert client.get("/api/themes").json() == {"themes": []}
    return detail


# ---- INV-3: only a file meeting every rule ----------------------------------


def test_the_starter_file_is_accepted_and_raises_no_warning(client: Any) -> None:
    starter = client.get("/api/themes/starter")
    assert 'filename="my-theme.json"' in starter.headers["content-disposition"]
    reply = client.post("/api/themes/check", json={"text": starter.text})
    assert reply.status_code == 200, reply.text
    assert reply.json() == {"theme": STARTER, "warnings": [], "replaces": False}


@pytest.mark.parametrize(
    ("text", "says"),
    [
        ("[]", _NOT_A_THEME),
        ('"dark"', _NOT_A_THEME),
        ("{}", _NOT_A_THEME),
        (json.dumps({"config": {}, "notes": {}}), _NOT_A_THEME),
        ("[" * 8000 + "]" * 8000, _NOT_A_THEME),
        ('{"format": ' + "9" * 5000 + "}", _NOT_A_THEME),
        (json.dumps(_theme(format=True)), _NOT_A_THEME),
        (json.dumps(_theme(format=1.0)), _NOT_A_THEME),
        (json.dumps(_theme(format="1")), _NOT_A_THEME),
        (json.dumps(_theme(format=0)), _NOT_A_THEME),
        ('{"format": 2, "shape": "new"}', "made for a newer version of MAME Curator"),
        ("", "Line 1 cannot be read"),
        ('{\n"format": 1\n"name": "x"}', "Line 3 cannot be read"),
        (json.dumps(STARTER) + " " * MAX_FILE_BYTES, "too big"),
        (json.dumps(_theme(name="Caf\N{REPLACEMENT CHARACTER}"), ensure_ascii=False), "UTF-8"),
    ],
    ids=lambda value: value[:30],
)
def test_a_file_that_is_not_a_theme_is_refused(client: Any, text: str, says: str) -> None:
    assert says in _refusal(client, text)


@pytest.mark.parametrize(
    ("theme", "says"),
    [
        *((_without(key), f"{key}: this setting is missing") for key in STARTER if key != "format"),
        (_theme(font="Comic Sans"), "'font' is not a setting"),
        (_theme(**{"a\nb" + "c" * 60: 1}), "'a\\nb" + "c" * 37 + "' is not a setting"),
        (_theme(name=""), "name: write a name of 1 to 40"),
        (_theme(name="   "), "name: write a name of 1 to 40"),
        (_theme(name="x" * 41), "name: write a name of 1 to 40"),
        (_theme(name=7), "name: write a name of 1 to 40"),
        (_theme(name="a\nb"), "name: 'a\\nb' holds a character"),
        (_theme(base="sf2"), "base: 'sf2' is not a choice"),
        (_theme(base=["dark"]), "base: a list in [ ] is not a choice"),
        (_theme(corner_radius=25), "corner_radius: 25 does not fit"),
        (_theme(corner_radius=-1), "corner_radius: -1 does not fit"),
        (_theme(corner_radius=8.0), "corner_radius: 8.0 does not fit"),
        (_theme(corner_radius=True), "corner_radius: true does not fit"),
        (_theme(corner_radius="8"), "corner_radius: '8' does not fit"),
        (_theme(colors=[]), "colors: write the colours inside { }"),
        (_theme(colors={**STARTER["colors"], "glow": "#ffffff"}), "'glow' is not a colour"),
        (
            _with_colors(card="red"),
            "card: 'red' is not a colour this app can read. Write it like #ff0000.",
        ),
        (_with_colors(card="red;}body{display:none"), "card: 'red;}body{display:none' is not"),
        (_with_colors(card="#abc"), "card: '#abc' is not"),
        (_with_colors(card="#ff0000\n"), "card: '#ff0000\\n' is not"),
        (_with_colors(card="rgb(0, 0, 0)"), "card: 'rgb(0, 0, 0)' is not"),
        (_with_colors(card={"r": 1}), "card: a group in { } is not"),
        (_with_colors(card=None), "card: null is not"),
    ],
)
def test_a_theme_breaking_a_rule_is_refused_by_name(
    client: Any, theme: dict[str, Any], says: str
) -> None:
    assert says in _refusal(client, json.dumps(theme))


@pytest.mark.parametrize("name", COLOR_NAMES)
def test_every_colour_is_required(client: Any, name: str) -> None:
    colors = {k: v for k, v in STARTER["colors"].items() if k != name}
    detail = _refusal(client, json.dumps(_theme(colors=colors)))
    assert detail.startswith(f"{name}: this colour is missing")


@pytest.mark.parametrize("key", ["name", "card"])
def test_a_repeated_key_is_refused(client: Any, key: str) -> None:
    line = f'"{key}": '
    text = json.dumps(STARTER).replace(line, f'{line}"x", {line}', 1)
    assert f"'{key}' is there twice" in _refusal(client, text)


def test_at_most_five_problems_are_listed(client: Any) -> None:
    theme = _with_colors(**{name.replace("-", "_"): "red" for name in COLOR_NAMES})
    detail = _refusal(client, json.dumps(theme))
    assert detail.count("is not a colour this app can read") == 5
    assert detail.endswith(f"Problems not listed here: {len(COLOR_NAMES) - 5}.")


def test_a_byte_order_mark_spaces_and_capitals_are_accepted() -> None:
    theme = _with_colors(card="#0A0A0F")
    theme["name"] = "  Café 日本  "
    text = "\N{ZERO WIDTH NO-BREAK SPACE}" + json.dumps(theme, ensure_ascii=False)
    parsed = parse_theme(text)
    assert parsed.name == "Café 日本"
    assert parsed.colors["card"] == "#0a0a0f"


# ---- INV-4: one list of colours ---------------------------------------------


def test_the_colour_names_match_the_frontend() -> None:
    schemas = (_FRONTEND / "api" / "schemas_themes.ts").read_text(encoding="utf-8")
    listed = re.search(r"ThemeColorSchema = z\.enum\(\[(.*?)\]\)", schemas, re.DOTALL)
    assert listed
    assert tuple(re.findall(r'"([^"]+)"', listed.group(1))) == COLOR_NAMES


def test_the_colour_names_match_every_built_in_theme() -> None:
    css = (_FRONTEND / "index.css").read_text(encoding="utf-8")
    blocks = re.findall(r'^\[data-theme="(\w+)"\] \{(.*?)^\}', css, re.DOTALL | re.MULTILINE)
    assert len(blocks) == 6
    for theme, body in blocks:
        names = set(re.findall(r"^\s*--([\w-]+):", body, re.MULTILINE)) - {"radius"}
        assert names == set(COLOR_NAMES), theme


# ---- INV-5: contrast --------------------------------------------------------

# On black, #595959 is 2.998:1 and #5a5a5a 3.04:1; #747474 is 4.495:1 and
# #757575 4.56:1. Rounded to one decimal, both low ones would pass.


def _on_black(foreground: str) -> dict[str, Any]:
    return _with_colors(background="#000000", foreground=foreground)


def test_nearly_invisible_main_text_is_refused(client: Any) -> None:
    detail = _refusal(client, json.dumps(_on_black("#595959")))
    assert detail.startswith("foreground on background: ")
    assert "at 2.9 to 1" in detail


def test_main_text_above_the_lowest_limit_is_a_warning(client: Any) -> None:
    reply = client.post("/api/themes/check", json={"text": json.dumps(_on_black("#5a5a5a"))})
    assert reply.status_code == 200, reply.text
    main = {"text": "foreground", "on": "background", "ratio": 3.0}
    assert reply.json()["warnings"].count(main) == 1


@pytest.mark.parametrize(("color", "warned"), [("#747474", True), ("#757575", False)])
def test_the_warning_limit_is_compared_unrounded(color: str, warned: bool) -> None:
    pairs = [(t, on) for t, on, _ in weak_pairs(parse_theme(json.dumps(_on_black(color))))]
    assert (("foreground", "background") in pairs) is warned


def test_the_checked_pairs_are_the_specs() -> None:
    assert len(set(CONTRAST_PAIRS)) == len(CONTRAST_PAIRS) == 17


@pytest.mark.parametrize(("text", "on"), CONTRAST_PAIRS)
def test_each_hard_to_read_pair_warns_once_and_still_imports(
    client: Any, text: str, on: str
) -> None:
    # Mid grey on a slightly lighter grey, everything else black on white.
    dark_names = {t for t, _ in CONTRAST_PAIRS} - {"destructive"}
    colors = {n: "#000000" if n in dark_names else "#ffffff" for n in COLOR_NAMES}
    colors["destructive"] = "#a00000"
    colors["destructive-foreground"] = "#ffffff"
    assert weak_pairs(parse_theme(json.dumps(_theme(colors=colors)))) == ()
    # 3.5:1 on white: weak, yet above the main text's refusal.
    colors[text] = "#888888"
    colors[on] = colors[on] if on != "destructive" else "#ffffff"

    reply = client.post("/api/themes", json={"text": json.dumps(_theme(colors=colors))})

    assert reply.status_code == 200, reply.text
    warned = [(w["text"], w["on"]) for w in reply.json()["warnings"]]
    assert warned.count((text, on)) == 1
