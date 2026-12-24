"""mame-curator-1292 — the themes a user imports: the file, its checks, its storage.

Per ``docs/specs/mame-curator-1292-importable-themes.md`` §4.2 and §4.3. A
theme is named colours and a corner size, never CSS. Every way in, an import,
``themes.json`` or a backup, goes through ``theme_from_data``.
"""

from __future__ import annotations

import json
import logging
import math
import re
from collections.abc import Mapping
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

from mame_curator.api.errors import ThemeInvalidError
from mame_curator.api.persist import snapshot_files, write_json_atomic

logger = logging.getLogger(__name__)

FORMAT: Literal[1] = 1
MAX_FILE_BYTES = 16 * 1024
MAX_THEMES = 50
_MAX_NAME = 40
_MAX_CORNER_RADIUS = 24
_MAX_PROBLEMS = 5
_MAX_QUOTED = 40

# The file "Save a starter file" gives: the built-in dark theme.
STARTER: dict[str, Any] = {
    "format": FORMAT,
    "name": "My theme",
    "base": "dark",
    "corner_radius": 8,
    "colors": {
        "background": "#07070c",
        "foreground": "#f1f1f5",
        "card": "#111117",
        "card-foreground": "#f1f1f5",
        "popover": "#111117",
        "popover-foreground": "#f1f1f5",
        "primary": "#09d895",
        "primary-foreground": "#07070c",
        "secondary": "#26262c",
        "secondary-foreground": "#f1f1f5",
        "muted": "#1f1f24",
        "muted-foreground": "#9e9ea5",
        "accent": "#26262c",
        "accent-foreground": "#f1f1f5",
        "destructive": "#f9423d",
        "destructive-foreground": "#07070c",
        "border": "#26262c",
        "input": "#26262c",
        "ring": "#09d895",
    },
}
COLOR_NAMES: tuple[str, ...] = tuple(STARTER["colors"])

_COLOR_RE = re.compile(r"#[0-9a-fA-F]{6}")
_THEME_ID_RE = re.compile(r"[0-9a-f]{16}")

# WCAG 2.2: 3:1 is the lowest limit for any text, 4.5:1 the one for normal text.
_REFUSED_BELOW = 3.0
_WARNED_BELOW = 4.5
_MAIN_PAIR = ("foreground", "background")
# (text colour, what it is drawn on), as the app draws them.
CONTRAST_PAIRS: tuple[tuple[str, str], ...] = (
    *(("foreground", on) for on in ("background", "card", "popover", "muted")),
    *(
        (f"{on}-foreground", on)
        for on in ("card", "popover", "primary", "secondary", "muted", "accent", "destructive")
    ),
    *(("muted-foreground", on) for on in ("background", "card", "popover")),
    *(("destructive", on) for on in ("background", "card", "popover")),
)


class ThemeFile(BaseModel):
    """One theme. Build it with ``theme_from_data``, which checks every rule."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    format: Literal[1]
    name: str
    base: Literal["dark", "light"]
    corner_radius: int
    colors: dict[str, str]


class ThemeStore(BaseModel):
    """Every imported theme by id: the whole of ``themes.json``."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    themes: dict[str, ThemeFile] = {}

    def id_of(self, name: str) -> str | None:
        """The id of the theme with this name, ignoring case."""
        wanted = name.casefold()
        return next((i for i, t in self.themes.items() if t.name.casefold() == wanted), None)

    def with_themes(self, incoming: Mapping[str, ThemeFile]) -> ThemeStore:
        """This store with ``incoming`` in place of any with their ids or names."""
        names = {t.name.casefold() for t in incoming.values()}
        kept = {i: t for i, t in self.themes.items() if t.name.casefold() not in names}
        return ThemeStore(themes={**kept, **incoming})


# ---- The file ---------------------------------------------------------------


def parse_theme(text: str) -> ThemeFile:
    """The theme in a file's text, or ``ThemeInvalidError`` saying what to fix."""
    if len(text.encode("utf-8", "surrogatepass")) > MAX_FILE_BYTES:
        raise ThemeInvalidError("This file is too big for a theme. The limit is 16 KiB.")
    if "\N{REPLACEMENT CHARACTER}" in text:
        # What the browser puts where the file's bytes are not UTF-8.
        raise ThemeInvalidError(
            "This file is not saved as UTF-8 text. Save the file as UTF-8 and try again."
        )
    repeated: list[str] = []

    def note_repeats(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for key, value in pairs:
            if key in out:
                repeated.append(key)
            out[key] = value
        return out

    try:
        data = json.loads(
            text.removeprefix("\N{ZERO WIDTH NO-BREAK SPACE}"),  # A byte order mark.
            object_pairs_hook=note_repeats,
        )
    except json.JSONDecodeError as exc:
        raise ThemeInvalidError(
            f"Line {exc.lineno} cannot be read ({exc.msg}). "
            "Look there, and on the line above, for a missing comma or quote mark."
        ) from exc
    except (ValueError, RecursionError) as exc:  # A number too long; nesting too deep.
        raise ThemeInvalidError("This is not a MAME Curator theme file.") from exc
    return theme_from_data(data, repeated=repeated)


def theme_from_data(data: object, *, repeated: list[str] | None = None) -> ThemeFile:
    """The theme in parsed JSON, or ``ThemeInvalidError`` listing the problems."""
    version = data.get("format") if isinstance(data, dict) else None
    # type(), not isinstance: True is an int, and 1.0 == 1.
    if not isinstance(data, dict) or type(version) is not int or version < FORMAT:
        raise ThemeInvalidError("This is not a MAME Curator theme file.")
    if version > FORMAT:
        raise ThemeInvalidError("This theme was made for a newer version of MAME Curator.")

    problems = [f"{_shown(k)} is there twice. Remove one." for k in repeated or ()]
    problems += _key_problems(data, tuple(STARTER), "setting")
    problems += _value_problems(data)
    colors = data.get("colors")
    if isinstance(colors, dict):
        problems += _color_problems(colors)
    elif "colors" in data:
        problems.append("colors: write the colours inside { }, as in the starter file.")
    if problems:
        more = len(problems) - _MAX_PROBLEMS
        tail = [f"Problems not listed here: {more}."] if more > 0 else []
        raise ThemeInvalidError(" ".join(problems[:_MAX_PROBLEMS] + tail))

    theme = ThemeFile(
        format=FORMAT,
        name=data["name"].strip(),
        base=data["base"],
        corner_radius=data["corner_radius"],
        colors={name: data["colors"][name].lower() for name in COLOR_NAMES},
    )
    main = contrast(theme.colors, *_MAIN_PAIR)
    if main < _REFUSED_BELOW:
        raise ThemeInvalidError(
            "foreground on background: the text would be nearly invisible, at "
            f"{round_down(main)} to 1. Make one of the two lighter or darker, "
            "until they reach at least 3 to 1."
        )
    return theme


def _shown(value: object) -> str:
    """``value`` from the file, short and on one line."""
    if isinstance(value, str):
        return repr(value[:_MAX_QUOTED])
    if isinstance(value, dict):
        return "a group in { }"
    if isinstance(value, list):
        return "a list in [ ]"
    return json.dumps(value)[:_MAX_QUOTED]


def _key_problems(data: Mapping[str, Any], expected: tuple[str, ...], what: str) -> list[str]:
    missing = [
        f"{k}: this {what} is missing. Copy its line from the starter file."
        for k in expected
        if k not in data
    ]
    unknown = [
        f"{_shown(k)} is not a {what} this app knows. Remove it." for k in data if k not in expected
    ]
    return missing + unknown


def _value_problems(data: Mapping[str, Any]) -> list[str]:
    problems = []
    if "name" in data:
        name = data["name"]
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= _MAX_NAME:
            problems.append(
                f'name: write a name of 1 to {_MAX_NAME} characters in quotes, like "My theme".'
            )
        elif not name.strip().isprintable():
            problems.append(
                f"name: {_shown(name)} holds a character that cannot be shown. "
                "Use letters, numbers, spaces and punctuation."
            )
    if "base" in data and data["base"] not in ("dark", "light"):
        problems.append(
            f'base: {_shown(data["base"])} is not a choice here. Write "dark" or "light".'
        )
    if "corner_radius" in data:
        radius = data["corner_radius"]
        if type(radius) is not int or not 0 <= radius <= _MAX_CORNER_RADIUS:
            problems.append(
                f"corner_radius: {_shown(radius)} does not fit. "
                f"Write a whole number from 0 to {_MAX_CORNER_RADIUS}, without quotes."
            )
    return problems


def _color_problems(colors: Mapping[str, Any]) -> list[str]:
    bad = [
        f"{name}: {_shown(colors[name])} is not a colour this app can read. Write it like #ff0000."
        for name in COLOR_NAMES
        if name in colors
        and not (isinstance(colors[name], str) and _COLOR_RE.fullmatch(colors[name]))
    ]
    return _key_problems(colors, COLOR_NAMES, "colour") + bad


# ---- Contrast ---------------------------------------------------------------


def _luminance(color: str) -> float:
    """WCAG 2.2 relative luminance of a ``#rrggbb`` colour."""
    channels = [int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(colors: Mapping[str, str], text: str, on: str) -> float:
    """WCAG 2.2 contrast ratio between two of a theme's colours, unrounded."""
    darker, lighter = sorted((_luminance(colors[text]), _luminance(colors[on])))
    return (lighter + 0.05) / (darker + 0.05)


def round_down(ratio: float) -> float:
    """One decimal, never up, so a shown ratio cannot reach a limit it misses."""
    return math.floor(ratio * 10) / 10


def weak_pairs(theme: ThemeFile) -> tuple[tuple[str, str, float], ...]:
    """``(text, on, ratio)`` for each pair that is hard to read."""
    ratios = ((text, on, contrast(theme.colors, text, on)) for text, on in CONTRAST_PAIRS)
    return tuple((text, on, round_down(r)) for text, on, r in ratios if r < _WARNED_BELOW)


# ---- Storage ----------------------------------------------------------------


def themes_path(data_dir: Path) -> Path:
    """Where the themes live; the literal name ``versioning-overrides.md`` greps."""
    return data_dir / "themes.json"


def store_entries(raw: object) -> dict[str, Any]:
    """The unchecked entries of a ``themes.json`` object; ValueError if it is not one."""
    entries = raw.get("themes") if isinstance(raw, dict) else None
    if not isinstance(entries, dict):
        raise ValueError("no themes object")
    return entries


def theme_from_entry(theme_id: str, data: object) -> ThemeFile:
    """One ``themes.json`` entry, held to an import's rules; a refusal names it."""
    if not _THEME_ID_RE.fullmatch(theme_id):
        raise ThemeInvalidError(f"{_shown(theme_id)} is not a theme id.")
    try:
        return theme_from_data(data)
    except ThemeInvalidError as exc:
        name = data.get("name") if isinstance(data, dict) else None
        raise ThemeInvalidError(f"theme {theme_id} ({_shown(name)}): {exc.detail}") from exc


def load_themes(path: Path, *, strict: bool = False) -> ThemeStore:
    """The stored themes; none when the file is missing, unreadable or invalid.

    A bad file, or a bad entry in a good one, logs a WARNING. Loading leaves
    the file as it is.
    """
    try:
        entries = store_entries(json.loads(path.read_bytes().decode("utf-8")))
    except FileNotFoundError:
        return ThemeStore()
    except (OSError, ValueError, RecursionError) as exc:  # ValueError: bad JSON or UTF-8.
        if strict:  # a snapshot restore refuses the file; a bad entry is still skipped
            raise
        logger.warning("themes unreadable, using none: %r: %s", str(path), exc)
        return ThemeStore()
    themes: dict[str, ThemeFile] = {}
    for theme_id, data in entries.items():
        try:
            themes[theme_id] = theme_from_entry(theme_id, data)
        except ThemeInvalidError as exc:
            logger.warning("skipped: %s", exc.detail)
    return ThemeStore(themes=themes)


def _unread_entries(path: Path) -> dict[str, Any]:
    """The entries in the file that ``load_themes`` skips, as they are."""
    try:
        entries = store_entries(json.loads(path.read_bytes().decode("utf-8")))
    except (OSError, ValueError, RecursionError):  # The whole file is bad: nothing to keep.
        return {}
    unread: dict[str, Any] = {}
    for theme_id, data in entries.items():
        try:
            theme_from_entry(theme_id, data)
        except ThemeInvalidError:
            unread[theme_id] = data
    return unread


def write_themes(data_dir: Path, store: ThemeStore) -> None:
    """Snapshot the current file, when there is one, then write ``store``.

    An entry this version cannot read, such as one a newer version wrote, stays
    in the file: a save must not erase what it did not understand.
    """
    path = themes_path(data_dir)
    unread: dict[str, Any] = {}
    if path.exists():
        snapshot_files(data_dir / "snapshots", {"themes.json": path})
        unread = _unread_entries(path)
    write_json_atomic(path, {"themes": {**unread, **store.model_dump(mode="json")["themes"]}})
