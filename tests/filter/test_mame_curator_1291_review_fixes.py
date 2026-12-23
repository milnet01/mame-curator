"""mame-curator-1291 — review fixes in the filter/ YAML loaders."""

from __future__ import annotations

from pathlib import Path

import pytest

from mame_curator.filter import OverridesError, SessionsError, load_overrides, load_sessions


def _bomb(levels: int = 6) -> str:
    """A few hundred bytes that walk as 9**levels items through YAML aliases."""
    lines = ["a0: &a0 [x, x, x, x, x, x, x, x, x]"]
    for i in range(1, levels):
        lines.append(f"a{i}: &a{i} [{', '.join([f'*a{i - 1}'] * 9)}]")
    return "\n".join(lines) + "\n"


def test_sessions_refuses_yaml_aliases(tmp_path: Path) -> None:
    path = tmp_path / "sessions.yaml"
    path.write_text(_bomb() + "sessions:\n  s:\n    include_genres: *a5\n", encoding="utf-8")
    with pytest.raises(SessionsError, match="aliases"):
        load_sessions(path)


def test_overrides_refuses_a_merge_key_alias(tmp_path: Path) -> None:
    path = tmp_path / "overrides.yaml"
    path.write_text("base: &b {a: b}\noverrides:\n  <<: *b\n", encoding="utf-8")
    with pytest.raises(OverridesError, match="aliases"):
        load_overrides(path)


def test_an_anchor_nothing_refers_to_still_loads(tmp_path: Path) -> None:
    path = tmp_path / "overrides.yaml"
    path.write_text("overrides: &unused\n  pacman: puckman\n", encoding="utf-8")
    assert load_overrides(path).entries == {"pacman": "puckman"}
