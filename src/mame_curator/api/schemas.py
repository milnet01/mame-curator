"""Pydantic wire-models for the API.

Every model is ``frozen=True, extra="forbid"`` per project convention. Where a
type comes from ``parser/`` / ``filter/`` / ``copy/`` we re-export rather than
re-declare; see ``docs/specs/P04-http-api.md`` § Schemas.

**DS02 A5 — file split.** This module now holds only the Config schema +
small per-route request bodies. Games / Overrides / Copy / Activity /
Filesystem / Setup / Help models live in sibling modules and are
re-exported below so existing
``from mame_curator.api.schemas import GameCard, ...`` callers keep
working unchanged.
"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic_core import PydanticSerializationError

from mame_curator.api.schemas_games import NOTE_MAX_CHARS
from mame_curator.filter.config import FilterConfig, drop_repeats
from mame_curator.media import Kind  # P10 chunk 9 — source-chain kind vocabulary

# ---------------------------------------------------------------------------
# Config schema
# ---------------------------------------------------------------------------


class PathsConfig(BaseModel):
    """The ``paths:`` section of ``config.yaml``.

    Includes both the real-data paths used by the copy pipeline AND the
    reference-data paths the lifespan parses on startup. The latter are
    grouped here (rather than under a dedicated ``reference_files:`` block)
    to mirror ``config.example.yaml`` as it ships and the conftest fixture.
    """

    model_config = ConfigDict(frozen=True, extra="forbid")
    source_roms: Path
    source_dat: Path
    dest_roms: Path
    retroarch_playlist: Path
    catver: Path | None = None
    languages: Path | None = None
    bestgames: Path | None = None
    mature: Path | None = None
    series: Path | None = None
    listxml: Path | None = None
    # FP19: optional RetroArch invocation paths for the in-app "Launch"
    # button. Both must be set for the launch route to succeed; absent
    # configuration → POST /api/games/{name}/launch returns 422.
    retroarch: Path | None = None
    retroarch_core: Path | None = None


class LaunchResponse(BaseModel):
    """FP19: outcome of POST /api/games/{name}/launch."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    pid: int
    rom_path: str
    argv: tuple[str, ...]


class ServerConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    host: str = "127.0.0.1"
    port: int = 8080
    open_browser_on_start: bool = True


class FsConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    granted_roots: tuple[Path, ...] = ()


class MediaConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    # Nothing reads this and Settings does not show it. It stays so an existing
    # config.yaml keeps its value (docs/standards/versioning-overrides.md item 1).
    fetch_videos: bool = False
    cache_dir: Path = Path("./data/media-cache")
    # mame-curator-1081 — local progettoSnaps pack root. `refresh-snaps`
    # downloads/extracts the pack under `snaps_dir/snap/`, and the
    # progettoSnaps media source reads its PNGs from the same `snaps_dir/snap/`.
    # Binding both to one config field means relocating the pack can't leave
    # the reader pointed at the old (fixed) path. Default mirrors the CLI's
    # historical `--dest` default (./data/snaps).
    snaps_dir: Path = Path("./data/snaps")
    # mame-curator-1126 — folders another tool already filled with artwork:
    # an ES-DE `downloaded_media/<system>` folder and a RetroArch
    # `thumbnails/<playlist>` folder. Unset leaves each source off.
    esde_media_dir: Path | None = None
    retroarch_thumbnails_dir: Path | None = None
    # P10 chunk 4 — ArcadeDB scraper rate-limit knob. Default 30 req/min;
    # the public service has no documented hard cap but is a hobby site,
    # so we cap ourselves at a courteous rate. Configurable so ops can
    # tune without a spec rev if upstream policy changes.
    # At least 1: `TokenBucket` refuses 0, and it is built at the next start.
    arcadedb_rate_limit_per_min: int = Field(default=30, ge=1)
    # P10 chunk 6 — MobyGames lookup rate-limit knob. MobyGames documents
    # 360 req/hr for free accounts; 5 req/min (= 300/hr) leaves a 60%
    # margin. Configurable for users on a higher-tier key.
    mobygames_rate_limit_per_min: int = Field(default=5, ge=1)
    # P10 chunk 7 — the fallback source order. First tried first; a source
    # not listed is disabled (no chain entry); an unknown name logs a
    # one-time WARNING and is skipped. Users reorder to change priority.
    # "libretro" is always appended as the baseline even if omitted here.
    sources: tuple[str, ...] = (
        # Local folders first: instant, and the user's own curated art.
        "esde",
        "retroarchThumbnails",
        "libretro",
        "progettoSnaps",
        "arcadeDB",
        "wikipediaImage",
        "mobyGames",
    )

    @field_validator("sources")
    @classmethod
    def _one_of_each_source(cls, value: tuple[str, ...]) -> tuple[str, ...]:
        return drop_repeats(value, "media.sources")


# P10 chunk 9 — media source readiness surface (GET /api/media/sources) +
# secret write (PUT /api/media/sources/{name}/secret).
class SourceReadinessRow(BaseModel):
    """Per-source readiness for the Settings → Media tab."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    name: str
    enabled: bool  # True iff disabled_reason is None
    in_chain: bool  # True iff name appears in config.media.sources
    kinds: tuple[Kind, ...]  # sorted(source.kinds) — frozenset has no order
    license_compatible: bool
    disabled_reason: str | None  # non-None iff !enabled
    needs_config: bool  # True for value-paste sources (currently mobyGames)


class SourceReadiness(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    sources: tuple[SourceReadinessRow, ...]


class SourceSecret(BaseModel):
    """Request body for PUT /api/media/sources/{name}/secret."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    secret: str = Field(min_length=1)  # empty / whitespace-only → 422 before any write

    @field_validator("secret", mode="before")
    @classmethod
    def _strip_secret(cls, v: object) -> object:
        # Keys are pasted; a trailing newline or surrounding spaces would be
        # written verbatim to the 0600 dotfile and break the upstream auth
        # header. Strip first — a whitespace-only paste then fails min_length=1
        # → 422 (before any write). (FP33 L4)
        return v.strip() if isinstance(v, str) else v


class UiConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    theme: Literal["dark", "light", "double_dragon", "pacman", "sf2", "neogeo"] = "dark"
    # mame-curator-1292: the id of an imported theme. Its own key, because an
    # older release refuses a `theme` outside its list but drops an unknown
    # key; `theme` then holds the imported theme's base.
    custom_theme: str | None = None
    layout: Literal["masonry", "list", "covers"] = "masonry"
    default_sort: Literal["name", "year", "manufacturer", "rating"] = "name"
    show_alternatives_indicator: bool = True
    cards_per_row_hint: Literal["auto", 4, 5, 6, 8] = "auto"
    cart_clear_on_copy: Literal["always", "on_success", "never"] = "on_success"

    @field_validator("layout", mode="before")
    @classmethod
    def _grouped_is_masonry(cls, v: object) -> object:
        # mame-curator-1155: "grouped" drew the same grid as masonry and was
        # removed. A config.yaml or Backup file saved before then still loads.
        return "masonry" if v == "grouped" else v


class UpdatesConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    channel: Literal["stable", "dev"] = "stable"
    check_on_startup: bool = True
    ini_check_on_startup: bool = True


class AppConfig(BaseModel):
    """Top-level config.yaml schema."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    paths: PathsConfig
    server: ServerConfig = ServerConfig()
    filters: FilterConfig = FilterConfig()
    media: MediaConfig = MediaConfig()
    ui: UiConfig = UiConfig()
    updates: UpdatesConfig = UpdatesConfig()
    fs: FsConfig = FsConfig()

    @model_validator(mode="after")
    def _can_be_sent_back(self) -> AppConfig:
        # JSON can carry half a character (a lone surrogate). Saved, it would
        # fail every later reply that holds the config (mame-curator-1292).
        try:
            self.model_dump_json()
        except PydanticSerializationError as exc:
            raise ValueError("a setting holds a character that cannot be saved") from exc
        return self


class AppConfigPatch(BaseModel):
    """FP21-N: typed PATCH body for ``/api/config``.

    Per P04 spec lines 645-657. Each section is optional and accepts a
    ``dict[str, Any]`` (the section's own validation runs on the merged
    full ``AppConfig`` after ``deep_merge``). ``extra="forbid"`` rejects
    unknown top-level keys so typos / malicious sections never reach the
    merge step. Combined with ``deep_merge``'s ``_MERGE_MAX_DEPTH`` cap
    this closes the bare-dict-ingestion DoS surface.
    """

    model_config = ConfigDict(extra="forbid")
    paths: dict[str, Any] | None = None
    server: dict[str, Any] | None = None
    filters: dict[str, Any] | None = None
    picker: dict[str, Any] | None = None
    media: dict[str, Any] | None = None
    ui: dict[str, Any] | None = None
    updates: dict[str, Any] | None = None
    fs: dict[str, Any] | None = None

    @model_validator(mode="before")
    @classmethod
    def _merge_picker_into_filters(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        return merge_picker_into_filters(data)


def merge_picker_into_filters(data: dict[str, Any]) -> dict[str, Any]:
    """YAML alias: ``picker:`` keys merge into ``filters:`` (single FilterConfig).

    Shared by ``AppConfigPatch`` and the startup loader (mame-curator-1135).
    Raises ``ValueError`` when ``picker:``, or ``filters:`` beside it, is
    neither a mapping nor empty, so a bad value is refused, not dropped.
    """
    picker = data.pop("picker", None)
    if picker is not None:
        if not isinstance(picker, dict):
            raise ValueError("`picker:` must be a mapping")
        filters = data.get("filters")
        if filters is None:
            filters = {}
        elif not isinstance(filters, dict):
            raise ValueError("`filters:` must be a mapping")
        data["filters"] = {**filters, **picker}
    return data


# ---------------------------------------------------------------------------
# Config snapshots / export-import
# ---------------------------------------------------------------------------


class Snapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    id: str
    ts: datetime
    files: tuple[str, ...]


class SnapshotsListing(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    items: tuple[Snapshot, ...]


class ConfigExportBundle(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    config: dict[str, Any]
    overrides: dict[str, Any]
    sessions: dict[str, Any]
    notes: dict[str, str]
    # mame-curator-1146 §4.7: the whole pictures.json object; absent when the
    # user has made no choice, so such a backup still opens in older releases.
    pictures: dict[str, Any] | None = None
    # mame-curator-1292 §4.7: the whole themes.json object; absent when the
    # user has imported none.
    themes: dict[str, Any] | None = None


class AppConfigResponse(BaseModel):
    """``AppConfig`` plus what R15, restore and import report about it.

    ``restart_required``: ``server`` differs from what this process started
    with, or a save in setup mode left setup mode on. ``setup_ended``: this
    reply's save ended setup mode (mame-curator-1145 §4.1).
    """

    model_config = ConfigDict(frozen=True, extra="forbid")
    paths: PathsConfig
    server: ServerConfig
    filters: FilterConfig
    media: MediaConfig
    ui: UiConfig
    updates: UpdatesConfig
    fs: FsConfig
    restart_required: bool = False
    setup_ended: bool = False


# ---------------------------------------------------------------------------
# Per-route request bodies (small singletons).
# ---------------------------------------------------------------------------


class NotesPutRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    notes: str = Field(max_length=NOTE_MAX_CHARS)


class OverridePostRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    parent: str
    winner: str


class EmptyBody(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


# ---------------------------------------------------------------------------
# Filesystem / Setup / Updates / Help — re-exported from sibling modules.
# Extracted by FP24-EE; further sibling-modules added in DS02 A5.
# ---------------------------------------------------------------------------

from mame_curator.api.pictures import PictureChoice  # noqa: E402
from mame_curator.api.schemas_copy import (  # noqa: E402
    ActivityPage,
    CopyAbortRequest,
    CopyJobRequest,
    DryRunReport,
    HistoryItem,
    HistoryListing,
    JobAccepted,
    JobEvent,
    JobStatus,
)
from mame_curator.api.schemas_fs import (  # noqa: E402
    FsAllowedRoot,
    FsAllowedRoots,
    FsDriveRoots,
    FsEntry,
    FsGrantRootRequest,
    FsListing,
    FsMakeFolderRequest,
    FsPath,
)
from mame_curator.api.schemas_games import (  # noqa: E402
    Alternatives,
    Badge,
    Explanation,
    GameCard,
    GameDetail,
    GamesPage,
    LibraryFacets,
    Notes,
    Stats,
    ValidateRequest,
    ValidateResponse,
)
from mame_curator.api.schemas_overrides import (  # noqa: E402
    OverridesEntry,
    OverridesView,
    SessionsListing,
    SessionUpsertRequest,
    StatePostRequest,
    StateView,
)
from mame_curator.api.schemas_pictures import (  # noqa: E402
    MediaCacheCleared,
    MediaCacheUsage,
    PictureCandidate,
    PictureCandidates,
    PictureChoiceView,
    PictureRetry,
)
from mame_curator.api.schemas_setup import (  # noqa: E402
    AppUpdateInfo,
    DatCheck,
    HelpContent,
    HelpIndex,
    HelpTopic,
    IniPreview,
    SetupCheck,
    SetupPaths,
    SetupPathStatus,
    SetupReferenceFiles,
    SetupReferenceStatus,
    UpdateApplyResult,
    UpdatesCheck,
)

# Explicit __all__ so mypy --strict's no_implicit_reexport flags this
# module as a public re-export point. Existing callers of
# `from mame_curator.api.schemas import SetupCheck, GameCard, ...`
# keep working unchanged.
__all__ = (
    "ActivityPage",
    "Alternatives",
    "AppConfig",
    "AppConfigPatch",
    "AppConfigResponse",
    "AppUpdateInfo",
    "Badge",
    "ConfigExportBundle",
    "CopyAbortRequest",
    "CopyJobRequest",
    "DatCheck",
    "DryRunReport",
    "EmptyBody",
    "Explanation",
    "FsAllowedRoot",
    "FsAllowedRoots",
    "FsConfig",
    "FsDriveRoots",
    "FsEntry",
    "FsGrantRootRequest",
    "FsListing",
    "FsMakeFolderRequest",
    "FsPath",
    "GameCard",
    "GameDetail",
    "GamesPage",
    "HelpContent",
    "HelpIndex",
    "HelpTopic",
    "HistoryItem",
    "HistoryListing",
    "IniPreview",
    "JobAccepted",
    "JobEvent",
    "JobStatus",
    "LaunchResponse",
    "LibraryFacets",
    "MediaCacheCleared",
    "MediaCacheUsage",
    "MediaConfig",
    "Notes",
    "NotesPutRequest",
    "OverridePostRequest",
    "OverridesEntry",
    "OverridesView",
    "PathsConfig",
    "PictureCandidate",
    "PictureCandidates",
    "PictureChoice",
    "PictureChoiceView",
    "PictureRetry",
    "ServerConfig",
    "SessionUpsertRequest",
    "SessionsListing",
    "SetupCheck",
    "SetupPathStatus",
    "SetupPaths",
    "SetupReferenceFiles",
    "SetupReferenceStatus",
    "Snapshot",
    "SnapshotsListing",
    "StatePostRequest",
    "StateView",
    "Stats",
    "UiConfig",
    "UpdateApplyResult",
    "UpdatesCheck",
    "UpdatesConfig",
    "ValidateRequest",
    "ValidateResponse",
)
