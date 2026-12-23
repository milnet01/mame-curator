"""mame-curator-1278 — the picture-lookup findings of the 2026-11-30 code review.

Per ``src/mame_curator/media/spec.md``: odd upstream shapes are a silent
no-match, the wiki route never 500s, a vanished or unreadable local picture
is a miss, a Windows network-share picture resolves, a Wikipedia title with
``/`` reaches its page, and a MobyGames reply has a time limit.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

import httpx
import pytest
import respx

from mame_curator.media import MediaFetchError, MobyGamesSource, SourceDisabledFlag
from mame_curator.media import candidates as candidates_mod
from mame_curator.media import mobygames as mobygames_mod
from mame_curator.media import resolve as resolve_mod
from mame_curator.media.cache import fetch_with_cache
from mame_curator.media.cache_text import fetch_json_object
from mame_curator.media.candidates import Found
from mame_curator.media.wikipedia_titles import summary_url
from tests.media.conftest import _machine, _make_unbounded_limiter

KEY = "secret-key-123"


def _moby(cache_dir: Path, monkeypatch: pytest.MonkeyPatch) -> MobyGamesSource:
    monkeypatch.setenv("MOBYGAMES_API_KEY", KEY)
    return MobyGamesSource(
        limiter=_make_unbounded_limiter(),
        cache_dir=cache_dir,
        disabled_flag=SourceDisabledFlag(),
        secrets_dir=cache_dir / "none",
    )


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("search", "covers", "asks_covers"),
    [
        ({"games": [{"game_id": 2, "platforms": 5}]}, {"cover_groups": []}, False),
        (
            {
                "games": [
                    {"game_id": 2, "platforms": [{"platform_id": 143, "platform_name": "Arcade"}]}
                ]
            },
            {"cover_groups": [{"covers": True}]},
            True,
        ),
    ],
)
async def test_mobygames_odd_nested_shape_is_a_silent_no_match(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    search: object,
    covers: object,
    asks_covers: bool,
) -> None:
    """A truthy non-list ``platforms`` or ``covers`` finds nothing, never a TypeError."""
    src = _moby(tmp_path, monkeypatch)
    async with httpx.AsyncClient() as client:
        with respx.mock(assert_all_called=False) as mock:
            mock.get(host="api.mobygames.com", path="/v1/games").mock(
                return_value=httpx.Response(200, json=search)
            )
            route = mock.get(host="api.mobygames.com", path="/v1/games/2/platforms/143/covers")
            route.mock(return_value=httpx.Response(200, json=covers))
            await src.prepare(_machine(), client=client)
    assert route.called is asks_covers
    assert src.url_for(_machine(), "boxart") is None


@pytest.mark.asyncio
async def test_mobygames_slow_reply_is_cut_off(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A reply that drips past the time limit raises MediaFetchError, key redacted."""
    monkeypatch.setattr(mobygames_mod, "DOWNLOAD_DEADLINE_S", 0.05)

    async def drip() -> AsyncIterator[bytes]:
        yield b"{"
        await asyncio.sleep(1)
        yield b"}"

    src = _moby(tmp_path, monkeypatch)
    async with httpx.AsyncClient() as client:
        with respx.mock() as mock:
            mock.get(host="api.mobygames.com", path="/v1/games").mock(
                return_value=httpx.Response(200, content=drip())
            )
            with pytest.raises(MediaFetchError, match="BodyTooSlow") as info:
                await src.prepare(_machine(), client=client)
    assert KEY not in str(info.value)


def test_wikipedia_title_slash_is_encoded() -> None:
    """A ``/`` inside a title is sent as ``%2F``, so the REST route finds the page."""
    url = summary_url("Ms. Pac-Man/Galaga - Class of 1981")
    assert url.endswith("/page/summary/Ms.%20Pac-Man%2FGalaga%20-%20Class%20of%201981")


@pytest.mark.asyncio
async def test_wiki_slot_that_cannot_be_dropped_still_raises_media_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A locked cache slot holding bad JSON raises MediaFetchError, not OSError."""
    url = "https://en.wikipedia.org/api/rest_v1/page/summary/X"

    def locked(self: Path, missing_ok: bool = False) -> None:
        raise PermissionError("locked")

    async with httpx.AsyncClient() as client:
        with respx.mock() as mock:
            mock.get(url).mock(return_value=httpx.Response(200, text="not json"))
            monkeypatch.setattr(Path, "unlink", locked)
            with pytest.raises(MediaFetchError):
                await fetch_json_object(
                    url, tmp_path, client=client, before_network=None, label="wiki X"
                )


@pytest.mark.asyncio
async def test_vanished_local_picture_does_not_end_the_listing(tmp_path: Path) -> None:
    """A picture gone before its bytes are read is skipped (INV-8)."""
    listing = candidates_mod._Listing()
    await listing.keep(Found(source="esde", kind="boxart", path=tmp_path / "gone.png"))
    assert listing.found == []


@pytest.mark.asyncio
async def test_unreadable_local_picture_is_a_miss(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """``is_file`` raising (EACCES, a stale share) answers a miss, not an error."""

    class Local:
        name = "esde"

        def url_for(self, machine: object, kind: object) -> str:
            return (tmp_path / "x.png").as_uri()

    def denied(self: Path) -> bool:
        raise PermissionError("denied")

    monkeypatch.setattr(Path, "is_file", denied)
    local: Any = Local()
    async with httpx.AsyncClient() as client:
        got = await resolve_mod.answer_from(
            local,
            _machine(),
            "boxart",
            cache_dir=tmp_path,
            client=client,
        )
    assert got is None


@pytest.mark.asyncio
async def test_unreadable_cache_slot_raises_media_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A cache slot whose existence cannot be checked raises MediaFetchError."""

    def denied(self: Path, *, follow_symlinks: bool = True) -> bool:
        raise PermissionError("denied")

    monkeypatch.setattr(Path, "exists", denied)
    async with httpx.AsyncClient() as client:
        with respx.mock(), pytest.raises(MediaFetchError, match="could not be checked"):
            await fetch_with_cache("https://example.com/a.png", tmp_path, client=client)


def test_windows_network_share_url_keeps_its_host(monkeypatch: pytest.MonkeyPatch) -> None:
    r"""``file://nas/share/x.png`` reaches ``url2pathname`` as ``//nas/share/x.png``.

    On Windows that converts to ``\\nas\share\x.png``; a ``localhost`` or empty
    host is dropped, as before.
    """
    monkeypatch.setattr(resolve_mod, "url2pathname", lambda path: path)
    assert resolve_mod.file_url_to_path("file://nas/share/x.png") == Path("//nas/share/x.png")
    assert resolve_mod.file_url_to_path("file:///C:/pics/x.png") == Path("/C:/pics/x.png")
    assert resolve_mod.file_url_to_path("file://localhost/C:/x.png") == Path("/C:/x.png")
