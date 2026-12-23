"""mame-curator-1291 — review fixes in media/."""

from __future__ import annotations

from pathlib import Path

import httpx
import pytest
import respx

from mame_curator.media import (
    ArcadeDBSource,
    EsdeSource,
    MediaSourceRegistry,
    MobyGamesSource,
    ProgettoSnapsSource,
    SourceDisabledFlag,
    escape_libretro,
)
from mame_curator.media.cache import MediaFetchError
from mame_curator.media.misses import forget_misses, miss_marker, resolve_image_remembered
from tests.media.conftest import _machine, _make_unbounded_limiter


def _unreadable(self: Path) -> bool:
    raise PermissionError(13, "Permission denied", str(self))


@pytest.mark.parametrize("name", ["esde", "progettoSnaps"])
def test_an_unreadable_local_picture_is_a_failed_source(
    name: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source = (
        EsdeSource(media_dir=tmp_path) if name == "esde" else ProgettoSnapsSource(snap_dir=tmp_path)
    )
    monkeypatch.setattr(Path, "is_file", _unreadable)
    with pytest.raises(MediaFetchError, match="could not be read"):
        source.url_for(_machine(), "snap")


async def test_an_unreadable_local_folder_is_not_remembered_as_a_miss(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source = EsdeSource(media_dir=tmp_path)
    registry = MediaSourceRegistry(("esde",), {"esde": source})
    monkeypatch.setattr(Path, "is_file", _unreadable)
    async with httpx.AsyncClient() as client:
        found = await resolve_image_remembered(
            _machine(),
            "boxart",
            registry=registry,
            cache_dir=tmp_path / "cache",
            client=client,
            settings="s",
        )
    assert found is None
    assert not miss_marker(tmp_path / "cache", "pacman", "boxart").exists()


def test_the_backtick_is_escaped_for_libretro() -> None:
    assert escape_libretro("a`b") == "a_b"


def test_arcadedb_quotes_the_game_name() -> None:
    url = ArcadeDBSource._scraper_url(_machine(name="a&b#c=d"))
    assert url.endswith("game_name=a%26b%23c%3Dd")


def test_forget_misses_survives_a_marker_that_cannot_be_deleted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def _refuse(self: Path, missing_ok: bool = False) -> None:
        raise PermissionError(13, "Permission denied", str(self))

    monkeypatch.setattr(Path, "unlink", _refuse)
    forget_misses(tmp_path, "pacman")


async def test_a_rejected_mobygames_key_is_not_remembered_as_a_miss(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("MOBYGAMES_API_KEY", "bad-key")
    source = MobyGamesSource(
        limiter=_make_unbounded_limiter(),
        cache_dir=tmp_path,
        disabled_flag=SourceDisabledFlag(),
        secrets_dir=tmp_path / "none",
    )
    registry = MediaSourceRegistry(("mobyGames",), {"mobyGames": source})
    async with httpx.AsyncClient() as client:
        with respx.mock(assert_all_called=True) as mock:
            mock.get(host="api.mobygames.com").mock(return_value=httpx.Response(401))
            await resolve_image_remembered(
                _machine(),
                "boxart",
                registry=registry,
                cache_dir=tmp_path,
                client=client,
                settings="s",
            )
    assert source.disabled_reason is not None
    assert not miss_marker(tmp_path, "pacman", "boxart").exists()
