"""mame-curator-1292 INV-14 — the Themes help page matches the theme format."""

from __future__ import annotations

import re
from pathlib import Path

from mame_curator.api.themes import COLOR_NAMES, STARTER, parse_theme, weak_pairs

_ROOT = Path(__file__).resolve().parents[2]
_PAGE = (_ROOT / "docs" / "help" / "06-themes.md").read_text(encoding="utf-8")
_PROSE, _, _EXAMPLE = _PAGE.partition("```json\n")


def test_every_key_and_colour_is_explained() -> None:
    explained = set(re.findall(r"`([a-z_-]+)`", " ".join(re.findall(r"^- (.*?):", _PROSE, re.M))))
    assert explained >= {*COLOR_NAMES, *STARTER}


def test_the_example_imports_without_a_warning() -> None:
    assert weak_pairs(parse_theme(_EXAMPLE.split("```")[0])) == ()


def test_settings_links_to_the_page() -> None:
    section = _ROOT / "frontend" / "src" / "components" / "settings" / "ThemeSection.tsx"
    assert "/help?topic=06-themes" in section.read_text(encoding="utf-8")
