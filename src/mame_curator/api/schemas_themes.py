"""Wire models of the theme routes (mame-curator-1292 §4.4)."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict

from mame_curator.api.themes import ThemeFile


class ThemeImport(BaseModel):
    """A theme file's text, unparsed, so the server reads every rule."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    text: str


class ThemeWarning(BaseModel):
    """A pair of colours under 4.5:1; ``ratio`` is rounded down to one decimal."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    text: str
    on: str
    ratio: float


class ThemeCheck(BaseModel):
    """A file that may be imported; ``replaces``: a saved theme has its name."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    theme: ThemeFile
    warnings: tuple[ThemeWarning, ...]
    replaces: bool


class SavedTheme(BaseModel):
    """An imported theme and the id ``ui.custom_theme`` names it by."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    id: str
    theme: ThemeFile
    warnings: tuple[ThemeWarning, ...]


class ThemesListing(BaseModel):
    """Every imported theme, by name."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    themes: tuple[SavedTheme, ...]
