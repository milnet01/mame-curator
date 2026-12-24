"""Typed API exceptions + FastAPI exception handler.

Per ``docs/specs/P04-http-api.md`` § Error envelope. ``ApiException`` is the throwable;
``ApiErrorBody`` is the wire shape rendered by the global handler.
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any, ClassVar

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict

if TYPE_CHECKING:
    from fastapi import FastAPI

logger = logging.getLogger(__name__)


class FieldError(BaseModel):
    """One field-level validation error inside an ApiErrorBody."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    loc: str
    msg: str
    type: str


class ApiErrorBody(BaseModel):
    """Wire shape of every non-2xx response."""

    model_config = ConfigDict(frozen=True, extra="forbid")
    detail: str
    code: str
    fields: tuple[FieldError, ...] = ()


class ApiException(Exception):
    """Base for all typed API exceptions; rendered into ApiErrorBody by the handler."""

    code: ClassVar[str] = "internal"
    status_code: ClassVar[int] = 500

    def __init__(self, detail: str, *, fields: tuple[FieldError, ...] = ()) -> None:
        """Build an ApiException with a single-line ``detail`` and optional field list."""
        super().__init__(detail)
        self.detail = detail
        self.fields = fields


class ConfigError(ApiException):
    """422 — config validation failed (PATCH /api/config, import, etc.)."""

    code = "config_invalid"
    status_code = 422


class FsSandboxError(ApiException):
    """403 — requested path is outside the allowlist."""

    code = "fs_sandboxed"
    status_code = 403


class FsAlreadyCoveredError(ApiException):
    """409 — granted path is already covered by an existing root."""

    code = "fs_already_covered"
    status_code = 409


class FsFolderExistsError(ApiException):
    """409 — a new folder's name is already taken where it would go."""

    code = "fs_folder_exists"
    status_code = 409


class FsPathInvalidError(ApiException):
    """400 — empty / NUL-byte / non-directory path."""

    code = "fs_path_invalid"
    status_code = 400


class FsTooWideError(ApiException):
    """403 — a grant for the whole disk or a system folder."""

    code = "fs_too_wide"
    status_code = 403


class FsNotFoundError(ApiException):
    """404 — path does not exist on disk."""

    code = "fs_not_found"
    status_code = 404


class FsRootNotFoundError(ApiException):
    """404 — allowlist root id unknown."""

    code = "fs_root_not_found"
    status_code = 404


class FsConfigRootNotRevocableError(ApiException):
    """400 — config-derived roots cannot be deleted via the grant API."""

    code = "fs_config_root_not_revocable"
    status_code = 400


class JobAlreadyRunningError(ApiException):
    """409 — another copy job is already in flight."""

    code = "job_already_running"
    status_code = 409


class JobNotFoundError(ApiException):
    """404 — no active copy job for the requested operation."""

    code = "job_not_found"
    status_code = 404


class CopyReportCorruptError(ApiException):
    """502 — copy-history report exists but cannot be parsed as CopyReport."""

    code = "copy_report_corrupt"
    status_code = 502


class ActivityUnreadableError(ApiException):
    """502 — ``activity.jsonl`` is there but cannot be opened or read."""

    code = "activity_unreadable"
    status_code = 502


class PlaylistConflictCancelledError(ApiException):
    """409 — CANCEL strategy aborted the start because a playlist exists."""

    code = "playlist_conflict_cancelled"
    status_code = 409


class PlaylistUnreadableError(ApiException):
    """409 — APPEND would lose the entries of a playlist it cannot read."""

    code = "playlist_unreadable"
    status_code = 409


class CopyNamesUnknownError(ApiException):
    """422 — a copy request names something the library does not hold."""

    code = "copy_names_unknown"
    status_code = 422


class CopySetupRequiredError(ApiException):
    """409 — a copy was asked for in setup mode, which has no library to copy from."""

    code = "copy_setup_required"
    status_code = 409


class CopyNothingSelectedError(ApiException):
    """422 — a copy request names no games, which would only rewrite the playlist."""

    code = "copy_nothing_selected"
    status_code = 422


class SnapshotUnusableError(ApiException):
    """422 — a snapshot would not load, so the files it replaced were put back."""

    code = "snapshot_unusable"
    status_code = 422


class SnapshotNotFoundError(ApiException):
    """404 — snapshot id unknown."""

    code = "snapshot_not_found"
    status_code = 404


class GameNotFoundError(ApiException):
    """404 — short_name not present in the loaded DAT."""

    code = "game_not_found"
    status_code = 404


class OverrideNotFoundError(ApiException):
    """404 — no override registered for the requested parent."""

    code = "override_not_found"
    status_code = 404


class OverrideRejectedError(ApiException):
    """422 — the choice would not take effect, so nothing was saved."""

    code = "override_rejected"
    status_code = 422


class SessionNotFoundError(ApiException):
    """404 — session name unknown."""

    code = "session_not_found"
    status_code = 404


class SessionNameInvalidError(ApiException):
    """422 — session name fails the leading-character regex."""

    code = "session_name_invalid"
    status_code = 422


class HelpTopicNotFoundError(ApiException):
    """404 — help topic slug unknown or path-traversal-shaped."""

    code = "help_topic_not_found"
    status_code = 404


class MediaKindInvalidError(ApiException):
    """400 — media kind not in the supported set."""

    code = "media_kind_invalid"
    status_code = 400


class MediaUpstreamNotFoundError(ApiException):
    """404 — upstream returned 404 for the requested media."""

    code = "media_upstream_not_found"
    status_code = 404


class MediaCacheUnreadableError(ApiException):
    """502 — the picture cache folder is there but cannot be read (mame-curator-1260)."""

    code = "media_cache_unreadable"
    status_code = 502


class MediaSourceUnknownError(ApiException):
    """422 — a media source name the route cannot use.

    P10 chunk 9: the secret-write route only supports config-bearing sources
    (currently ``mobyGames``); any other name is unprocessable input.
    mame-curator-1146: ``/media/{name}/{kind}?source=`` and the picture save
    refuse a source outside ``registry.chain_for(kind)``.
    """

    code = "media_source_unknown"
    status_code = 422


class RetroArchNotConfiguredError(ApiException):
    """422 — POST /api/games/{name}/launch called without RetroArch paths.

    FP21-J: typed-error replacement for the bare ``HTTPException(422)``
    in ``launch_game``. The ``code`` field lets ``toastApiError`` map to
    a friendly message via ``strings.errors.byCode.retroarch_not_configured``
    instead of surfacing the raw ``detail`` string. Pairs with FP22-D
    (the deferred byCode entry now lands beside the code it describes).
    """

    code = "retroarch_not_configured"
    status_code = 422


class RomFileNotFoundError(ApiException):
    """404 — POST /api/games/{name}/launch couldn't find the ROM file on disk.

    FP21-J: typed-error replacement for the bare ``HTTPException(404)``.
    Distinct from ``GameNotFoundError`` (DAT-level miss); this is "DAT
    has the entry but no .zip in dest_roms or source_roms."
    """

    code = "rom_file_not_found"
    status_code = 404


class ThemeInvalidError(ApiException):
    """422 — a theme file breaks a rule; ``detail`` says what to fix."""

    code = "theme_invalid"
    status_code = 422


class ThemeNotFoundError(ApiException):
    """404 — theme id unknown."""

    code = "theme_not_found"
    status_code = 404


class CrossSiteBlockedError(ApiException):
    """403 — a browser request from another site, or via a rebound hostname.

    mame-curator-1083. Raised by nothing: ``OriginGuard`` runs outside
    the exception middleware and renders it itself via ``render_error``.
    """

    code = "cross_site_blocked"
    status_code = 403


def render_error(exc: ApiException) -> JSONResponse:
    """Render ``exc`` as an ``ApiErrorBody`` response."""
    body = ApiErrorBody(detail=exc.detail, code=exc.code, fields=exc.fields)
    return JSONResponse(status_code=exc.status_code, content=body.model_dump(mode="json"))


def install_handlers(app: FastAPI) -> None:
    """Register the global ApiException + fallback Exception handlers on the app."""

    async def _api_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        if not isinstance(exc, ApiException):  # pragma: no cover - guard
            raise exc
        return render_error(exc)

    async def _fallback_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled API error", exc_info=exc)
        body = ApiErrorBody(detail="internal error", code="internal")
        return JSONResponse(status_code=500, content=body.model_dump(mode="json"))

    async def _validation_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        from fastapi.exceptions import RequestValidationError

        if not isinstance(exc, RequestValidationError):  # pragma: no cover - guard
            raise exc
        # FastAPI puts `"body"` in front of a request-body location; only that
        # leading part goes, so a field that is itself named `body` keeps it.
        fields = tuple(
            FieldError(
                loc=".".join(
                    str(p) for p in (err["loc"][1:] if err["loc"][:1] == ("body",) else err["loc"])
                ),
                msg=err.get("msg", ""),
                type=err.get("type", ""),
            )
            for err in exc.errors()
        )
        body = ApiErrorBody(
            detail="request validation failed",
            code="validation_error",
            fields=fields,
        )
        return JSONResponse(status_code=422, content=body.model_dump(mode="json"))

    app.add_exception_handler(ApiException, _api_exception_handler)
    app.add_exception_handler(Exception, _fallback_exception_handler)

    # FastAPI's default RequestValidationError handler returns the standard
    # `{detail: [...]}` shape; we override to return our envelope.
    from fastapi.exceptions import RequestValidationError

    app.add_exception_handler(RequestValidationError, _validation_exception_handler)


def field_errors_from_pydantic(errors: Any) -> tuple[FieldError, ...]:
    """Convert Pydantic ``ValidationError.errors()`` output into FieldError tuple.

    Typed as ``Any`` because Pydantic v2's ``ErrorDetails`` TypedDict isn't
    re-exported from ``pydantic`` in a stable way; consumers always pass the
    direct return of ``exc.errors()``. Unlike a request-validation location,
    a model's own location starts at the field, so nothing is stripped.
    """
    return tuple(
        FieldError(
            loc=".".join(str(p) for p in err["loc"]),
            msg=err.get("msg", ""),
            type=err.get("type", ""),
        )
        for err in errors
    )
