"""Setup / updates / help wire-models.

FP24-EE: extracted out of ``schemas.py`` (over the 500-line hard cap
per coding-standards § 2). ``schemas.py`` re-exports these names so
existing ``from mame_curator.api.schemas import SetupCheck`` callers
keep working.
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

from mame_curator import __version__

# ---------------------------------------------------------------------------
# Setup and update responses
# ---------------------------------------------------------------------------


class SetupPathStatus(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    path: str
    exists: bool
    readable: bool
    writable: bool
    dat_parses: bool | None = None


class SetupPaths(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    source_roms: SetupPathStatus
    source_dat: SetupPathStatus
    dest_roms: SetupPathStatus


class SetupReferenceStatus(BaseModel):
    """One reference file: is it there, and does the app hold its data?

    ``loaded`` stays true when the file moves after it was read
    (mame-curator-1294). Nothing is kept from series.ini, so there it repeats
    ``exists``.
    """

    model_config = ConfigDict(frozen=True, extra="forbid")
    path: str
    exists: bool
    loaded: bool


class SetupReferenceFiles(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    catver: SetupReferenceStatus
    languages: SetupReferenceStatus
    bestgames: SetupReferenceStatus
    mature: SetupReferenceStatus
    series: SetupReferenceStatus
    listxml: SetupReferenceStatus


class DatCheck(BaseModel):
    """mame-curator-1208: does a file start as a game list? For the wizard's list step."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    path: str
    parses: bool


class SetupCheck(BaseModel):
    """Setup-check response model.

    FP24-BB: the derived ``listxml_available`` boolean was removed —
    no consumer ever used it because ListxmlBanner re-derives the
    file-missing vs parsed-empty distinction from the raw fields to
    pick a different body for each.

    FP22-A: ``retroarch_configured`` is the AND of ``paths.retroarch``
    and ``paths.retroarch_core`` both being non-null. The frontend
    Launch button (FP19) gates on this so a misconfigured user sees
    a disabled button and inline pointer to Settings → Paths instead
    of a 422 toast after click. The Setup banner mirrors the same
    bit for at-a-glance config state.
    """

    model_config = ConfigDict(frozen=True, extra="forbid")
    config_present: bool
    paths: SetupPaths
    reference_files: SetupReferenceFiles
    cloneof_map_size: int
    # mame-curator-1262: the MAME version that wrote the listxml, if it says.
    listxml_build: str | None = None
    retroarch_configured: bool
    # mame-curator-1095 § 4.2: true while the DAT could not be read at
    # startup, so the empty library is setup rather than a filter result.
    setup_required: bool
    # Settings → About shows it (design.md); the running backend's version.
    app_version: str = __version__


class AppUpdateInfo(BaseModel):
    """mame-curator-1010 §4.2 — the version check's answer."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    current_version: str
    latest_version: str | None
    update_available: bool
    install_kind: Literal["git", "bundle", "package"] = "package"
    can_apply: bool = False
    notes_html: str | None = None
    release_url: str | None = None
    check_error: str | None = None
    restart_pending: bool = False
    rollback_available: bool = False


class UpdateApplyResult(BaseModel):
    """mame-curator-1010 §4.3 — what apply and rollback did."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    install_kind: Literal["git", "bundle"]
    from_version: str
    to_version: str
    rolled_back: bool = False
    sync_failed: bool = False
    restart_required: bool = False
    snapshot_id: str | None = None
    downloaded_path: str | None = None
    output: str | None = None


class IniPreview(BaseModel):
    """mame-curator-1010 §4.6 — what a staged INI refresh would change."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    changed_files: tuple[str, ...]
    failed: tuple[tuple[str, str], ...]
    winners_added: tuple[str, ...]
    winners_removed: tuple[str, ...]


class UpdatesCheck(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    app: AppUpdateInfo
    ini: tuple[Any, ...] = ()


# ---------------------------------------------------------------------------
# Help
# ---------------------------------------------------------------------------


class HelpTopic(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    slug: str
    title: str


class HelpIndex(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    topics: tuple[HelpTopic, ...]


class HelpContent(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    slug: str
    title: str
    html: str
