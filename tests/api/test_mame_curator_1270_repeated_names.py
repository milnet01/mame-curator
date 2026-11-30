"""mame-curator-1270: a name written twice in region_priority or
media.sources is dropped, keeping the first, with a warning.

Settings' reorder list keys its rows by name, so a repeat gave two rows one
React key. Dropping rather than refusing keeps loading a config.yaml that
loaded before (docs/standards/versioning-overrides.md).
"""

from __future__ import annotations

import logging

import pytest

from mame_curator.api.schemas import MediaConfig
from mame_curator.filter.config import FilterConfig


def test_a_repeated_region_is_dropped_with_a_warning(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.WARNING):
        config = FilterConfig(region_priority=("USA", "World", "USA", "Japan", "World"))
    assert config.region_priority == ("USA", "World", "Japan")
    assert "region_priority" in caplog.text and "'USA'" in caplog.text


def test_a_repeated_source_is_dropped_with_a_warning(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.WARNING):
        config = MediaConfig(sources=("libretro", "esde", "libretro"))
    assert config.sources == ("libretro", "esde")
    assert "sources" in caplog.text and "'libretro'" in caplog.text


def test_a_list_without_repeats_is_kept_quietly(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.WARNING):
        FilterConfig(region_priority=("USA", "World"))
        MediaConfig(sources=("esde", "libretro"))
    assert caplog.text == ""
