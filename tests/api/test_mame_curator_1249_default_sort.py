"""mame-curator-1249 (CR-07-2): Settings' Default sort orders the Library.

User decision 2026-11-11: make Default sort work. Each order ends in the
game's name, so games that tie keep one stable order.
"""

from __future__ import annotations

from typing import Any

import pytest

from mame_curator.parser.models import Machine


def _m(name: str, description: str, **kw: Any) -> Machine:
    return Machine(name=name, description=description, **kw)


MACHINES = {
    m.name: m
    for m in (
        _m("zz", "alpha", year=1990, manufacturer_raw="Sega"),
        _m("aa", "Zeta", year=1981, manufacturer_raw="capcom"),
        _m("mm", "Mid", year=None, manufacturer_raw=None),
        _m("bb", "beta", year=1981, manufacturer_raw="Atari"),
    )
}
TIERS = {"aa": "40 to 50 (Average)", "bb": "90 to 100 (Best Games)"}


@pytest.mark.parametrize(
    ("key", "expected"),
    [
        # By title, not short name, and ignoring case.
        ("name", ["zz", "bb", "mm", "aa"]),
        # A game with no year last; equal years by title.
        ("year", ["bb", "aa", "zz", "mm"]),
        # Ignoring case; no maker last.
        ("manufacturer", ["bb", "aa", "zz", "mm"]),
        # Best rated first; unrated by title.
        ("rating", ["bb", "aa", "zz", "mm"]),
    ],
)
def test_each_default_sort(key: str, expected: list[str]) -> None:
    from mame_curator.api.library_order import library_order

    assert library_order(sorted(MACHINES), MACHINES, TIERS, key) == expected  # type: ignore[arg-type]


def test_the_library_is_ordered_by_the_setting(
    client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    import mame_curator.api.routes.games as games

    asked: list[str] = []

    def spy(names: Any, machines: Any, tiers: Any, key: str) -> list[str]:
        asked.append(key)
        return list(names)

    monkeypatch.setattr(games, "library_order", spy, raising=False)
    patched = client.patch("/api/config", json={"ui": {"default_sort": "year"}})
    assert patched.status_code == 200, patched.text
    assert client.get("/api/games").status_code == 200
    assert asked == ["year"]
