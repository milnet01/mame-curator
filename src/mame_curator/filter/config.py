"""Pydantic schema for the filter+picker subset of config.yaml."""

from __future__ import annotations

import logging

from pydantic import BaseModel, ConfigDict, field_validator

logger = logging.getLogger(__name__)


def drop_repeats(values: tuple[str, ...], field: str) -> tuple[str, ...]:
    """``values`` with each repeat dropped, keeping the first; warns once.

    For a list that names things in order (mame-curator-1270): Settings' reorder
    list keys its rows by name. Dropped rather than refused, so a config.yaml
    that loaded before still loads (docs/standards/versioning-overrides.md).
    """
    kept = tuple(dict.fromkeys(values))
    if len(kept) < len(values):
        repeated = sorted({v for v in values if values.count(v) > 1})
        logger.warning("%s names %s more than once; the later ones are dropped", field, repeated)
    return kept


class FilterConfig(BaseModel):
    """The `filters:` and `picker:` sections of config.yaml.

    The defaults are the ones written below. `drop_categories` defaults to
    empty; `config.example.yaml` carries the starter list.
    """

    model_config = ConfigDict(frozen=True, extra="forbid")

    drop_bios_devices_mechanical: bool = True
    drop_categories: tuple[str, ...] = ()
    drop_genres: tuple[str, ...] = ()
    drop_publishers: tuple[str, ...] = ()
    drop_developers: tuple[str, ...] = ()
    drop_year_before: int | None = None
    drop_year_after: int | None = None
    drop_japanese_only_text: bool = True
    drop_preliminary_emulation: bool = True
    drop_chd_required: bool = True
    drop_mature: bool = True
    drop_multigame: bool = False
    # mame-curator-1217: empty keeps every language.
    keep_languages: tuple[str, ...] = ()

    region_priority: tuple[str, ...] = ("World", "USA", "Europe", "Japan", "Asia", "Brazil")

    @field_validator("region_priority")
    @classmethod
    def _one_of_each_region(cls, value: tuple[str, ...]) -> tuple[str, ...]:
        return drop_repeats(value, "filters.region_priority")

    preferred_genres: tuple[str, ...] = ()
    preferred_publishers: tuple[str, ...] = ()
    preferred_developers: tuple[str, ...] = ()
    prefer_parent_over_clone: bool = True
    prefer_good_driver: bool = True
