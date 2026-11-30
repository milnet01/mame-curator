"""The Library's order: Settings' Default sort (mame-curator-1249 CR-07-2).

Every order ends in the game's title, then its short name, so games that
tie keep one stable order. A game missing the sort's value comes last.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping
from typing import Any, Literal

from mame_curator.filter.picker import tier_rank
from mame_curator.parser.models import Machine

SortKey = Literal["name", "year", "manufacturer", "rating"]


def library_order(
    names: Iterable[str],
    machines: Mapping[str, Machine],
    tiers: Mapping[str, str],
    key: SortKey,
) -> list[str]:
    """``names`` in the order ``key`` sets; ``tiers`` is bestgames' band per game."""

    def title(m: Machine) -> tuple[str, str]:
        return (m.description.casefold(), m.name)

    orders: dict[SortKey, Callable[[Machine], tuple[Any, ...]]] = {
        "name": title,
        "year": lambda m: (m.year is None, m.year or 0, *title(m)),
        "manufacturer": lambda m: (
            not m.manufacturer_raw,
            (m.manufacturer_raw or "").casefold(),
            *title(m),
        ),
        "rating": lambda m: (-tier_rank(tiers.get(m.name, "")), *title(m)),
    }
    order = orders[key]
    return sorted(names, key=lambda name: order(machines[name]))
