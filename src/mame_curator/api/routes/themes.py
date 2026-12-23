"""mame-curator-1292 — list, check, import and delete the user's themes.

Per ``docs/specs/mame-curator-1292-importable-themes.md`` §4.4. Choosing a
theme is a config save (``ui.custom_theme``), not a route here.
"""

from __future__ import annotations

import json
import secrets

from fastapi import APIRouter, Depends, Request, Response

from mame_curator.api.errors import ThemeInvalidError, ThemeNotFoundError
from mame_curator.api.routes._deps import get_world, set_world
from mame_curator.api.schemas_themes import (
    SavedTheme,
    ThemeCheck,
    ThemeImport,
    ThemesListing,
    ThemeWarning,
)
from mame_curator.api.state import WorldState, replace_world
from mame_curator.api.themes import (
    MAX_THEMES,
    STARTER,
    ThemeFile,
    ThemeStore,
    parse_theme,
    weak_pairs,
    write_themes,
)

router = APIRouter()


def _warnings(theme: ThemeFile) -> tuple[ThemeWarning, ...]:
    return tuple(ThemeWarning(text=t, on=on, ratio=r) for t, on, r in weak_pairs(theme))


def _saved(theme_id: str, theme: ThemeFile) -> SavedTheme:
    return SavedTheme(id=theme_id, theme=theme, warnings=_warnings(theme))


def _listing(store: ThemeStore) -> ThemesListing:
    by_name = sorted(store.themes.items(), key=lambda item: (item[1].name.casefold(), item[0]))
    return ThemesListing(themes=tuple(_saved(i, theme) for i, theme in by_name))


def _swap_themes(request: Request, world: WorldState, store: ThemeStore) -> None:
    """Write the themes, then swap the world; a failed write changes nothing."""
    write_themes(world.data_dir, store)
    set_world(request, replace_world(base=world, themes=store))


@router.get("/api/themes", response_model=ThemesListing)
def list_themes(world: WorldState = Depends(get_world)) -> ThemesListing:
    return _listing(world.themes)


@router.get("/api/themes/starter")
def get_starter() -> Response:
    """A theme file to change and import back."""
    return Response(
        json.dumps(STARTER, indent=2) + "\n",
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="my-theme.json"'},
    )


@router.post("/api/themes/check", response_model=ThemeCheck)
def check_theme(body: ThemeImport, world: WorldState = Depends(get_world)) -> ThemeCheck:
    """Say whether a file may be imported; write nothing."""
    theme = parse_theme(body.text)
    return ThemeCheck(
        theme=theme,
        warnings=_warnings(theme),
        replaces=world.themes.id_of(theme.name) is not None,
    )


@router.post("/api/themes", response_model=SavedTheme)
async def save_theme(body: ThemeImport, request: Request) -> SavedTheme:
    """Import a file; it replaces a saved theme of the same name and keeps its id."""
    theme = parse_theme(body.text)
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        theme_id = world.themes.id_of(theme.name)
        if theme_id is None:
            if len(world.themes.themes) >= MAX_THEMES:
                raise ThemeInvalidError(
                    f"You already have {MAX_THEMES} themes, the most this app keeps. "
                    "Delete one first."
                )
            theme_id = secrets.token_hex(8)
        _swap_themes(request, world, world.themes.with_themes({theme_id: theme}))
        return _saved(theme_id, theme)


@router.delete("/api/themes/{theme_id}", response_model=ThemesListing)
async def delete_theme(theme_id: str, request: Request) -> ThemesListing:
    """Remove a theme. If it is still chosen, the page shows its base (§6)."""
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        if theme_id not in world.themes.themes:
            raise ThemeNotFoundError(f"theme not found: {theme_id!r}")
        store = ThemeStore(themes={i: t for i, t in world.themes.themes.items() if i != theme_id})
        _swap_themes(request, world, store)
        return _listing(store)
