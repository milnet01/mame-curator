# api/ spec

## Contract

The FastAPI HTTP surface that exposes the curation engine
(`parser/` + `filter/` + `copy/` + `media/`) to the React SPA and to any
HTTP client. The API is a **thin route layer** over an immutable
in-memory world: it parses + validates requests, calls library code, and
serialises typed Pydantic responses. Business logic lives in the library
modules, not here.

Four cross-cutting contracts bind every route and are the audit surface
of this spec:

1. **One frozen `WorldState`** lives on `app.state.world`. Reads borrow it;
   writes build a *new* `WorldState` and swap it wholesale under a lock.
2. **One uniform error envelope** (`ApiErrorBody`: `detail` / `code` /
   `fields[]`) is returned for every non-2xx response, with a stable
   machine-readable `code`.
3. **At most one copy job** runs at a time (`JobManager` singleton on
   `app.state.job`); progress streams over Server-Sent Events.
4. **All filesystem access is sandboxed** to a composed allowlist; a path
   outside it is a `403 fs_sandboxed`, never an open read.

Layering: `api/ ← parser/ + filter/ + copy/ + media/` (all of the
above). The CLI launches the server; this spec owns the HTTP contract,
not the launch wiring (see `cli/spec.md`). The long-form design is
`docs/specs/P04-http-api.md`; this file is the co-located, audit-facing contract.

## App factory + lifespan

`create_app(config_path: Path, *, bind_host: str | None = None) -> FastAPI`
builds a configured instance; `bind_host` feeds the cross-site guard
(§ Cross-site guard).
The async **lifespan** populates `app.state` once at startup:

| `app.state.*` | Type | Built from |
|---|---|---|
| `world` | `WorldState` | `build_world(config_path)` |
| `job` | `JobManager` | `history_dir = world.data_dir / "copy-history"` |
| `world_lock` | `asyncio.Lock` | guards every world-mutating route (below) |
| `media_client` | `httpx.AsyncClient` | shared; `timeout=10s`, `follow_redirects=True`, descriptive `User-Agent` |
| `arcadedb_limiter` | `TokenBucket` (`mame_curator.media`) | `rate = N/60` per s, `capacity = N`, where `N = config.media.arcadedb_rate_limit_per_min` |
| `wikipedia_limiter` | `TokenBucket` (`mame_curator.media`) | `rate = 1.0` per s, `capacity = 60` — 60 req/min hardcoded courtesy cap |

When `build_world` raises `ConfigError`, `ParserError` or `FilterError`, the
lifespan sets `app.state.startup_error` to it and re-raises, so `serve` can
report it in one line (`cli/spec.md` § Exit codes).

On shutdown the lifespan closes `media_client` and, if a copy job is
in flight, cancels its controller and joins the worker thread with a
5-second timeout (logging a warning if it does not exit — the daemon
thread is then reaped at interpreter exit).

The order of registration is load-bearing: `install_handlers(app)` →
`include_router(api_router)` → (only if `frontend/dist/` exists) mount
the SPA at `/`. The SPA mount is **last** so `/api/*` and `/media/*`
keep routing precedence over the catch-all.

## WorldState model

`WorldState` is a **frozen** Pydantic model (`frozen=True`,
`extra="forbid"`) — the single source of truth for one server process.
It bundles the parsed DAT (`machines`), the listxml joins (`cloneof_map`,
`bios_chain`, `chd_required`), the `FilterContext` + `FilterResult`,
curation state (`overrides`, `sessions`, `review_state`, `notes`), the
chosen `pictures` and imported `themes`, the
composed `allowed_roots`, the resolved `config` + `config_path` +
`data_dir`, the DS02 precomputed `bytes_by_machine` map, and the
`setup_required` flag (default `False`) that records whether the DAT was
readable at startup.

- **`build_world(config_path)`** — called at startup, by `retry_setup` on
  a save in setup mode (mame-curator-1145 §4.1), and by `reload_references`
  on a save naming a new game list or reference file (mame-curator-1257). Parses the DAT,
  the five reference INIs (each optional in config), and the listxml joins;
  runs the filter; composes the allowlist; returns the assembled world.
  A `source_dat` that raises `ParserError` or `OSError` (missing, truncated
  or not a DAT) **degrades to setup mode** rather than aborting the
  lifespan: `machines` is empty, `setup_required` is `True`, and the rest of
  world construction runs unchanged so every field is populated. Any other
  exception still propagates — the catch names classes for that reason
  (mame-curator-1095 § 4.2, INV-7 / INV-8). `GET /api/setup/check` reports
  the flag as `SetupCheck.setup_required`, the page's signal that an empty
  library is setup rather than a filter result. Each of its `reference_files`
  has `exists` and `loaded`. `loaded` says whether the app holds the file's
  data, so it is false for a file that could not be read, and true for one
  moved after it was read (mame-curator-1294).
  A `paths.listxml` that raises `ListxmlError` (missing or will not parse) is
  **skipped** with a WARNING naming the path: the world builds with empty
  `cloneof_map`, `bios_chain` and `chd_required`, as if none were set, so a
  bad listxml saved through Settings no longer stops the next start
  (mame-curator-1168). The Library's listxml banner then says the file could
  not be read or lists no clone games, under the title "MAME listxml gave no
  clone data" (mame-curator-1200).
  A reference INI (`catver`, `languages`, `bestgames`, `mature`, `series`)
  that raises `INIError` (missing or cannot be read) is skipped the same way:
  `ini_context_fields(..., skip_unreadable=True)` logs a WARNING naming the
  path and gives that INI's empty default (mame-curator-1200). The INI
  refresh preview leaves `skip_unreadable` off, so it still reports
  `ini_parse_failed`.
  `dat_stamp` holds the DAT's path, mtime and size, taken before the parse,
  when it parsed. `GET /api/setup/check` answers `dat_parses` from it while
  the file is unchanged, and otherwise from the last probe of the same
  stamp, so an unchanged game list is not read again (mame-curator-1172). An
  `OSError` during a probe is not kept: it may pass next time.
- **`load_app_config(config_path)`** — reads `config.yaml` for
  `build_world`, the snapshot-restore and INI-apply routes, and
  `refresh-snaps`. It folds a top-level `picker:` section into `filters:`, as
  `AppConfigPatch` does (mame-curator-1135). It then **drops keys
  `AppConfig` has no field for**, at any depth, and logs one WARNING naming
  them, so a rollback to older code still starts (mame-curator-1131). The
  next Settings save that changes a value writes the file without them, and so
  does any save in setup mode, a same-value one included. A bad
  value for a known key still raises `ConfigError`. `PATCH /api/config` and
  import still refuse unknown keys.
- **`ui.layout: grouped`** is read as `masonry`, by `load_app_config`, import
  and `PATCH /api/config` alike, because `UiConfig` maps it before validating.
  Grouped drew the same grid as Masonry and was removed (mame-curator-1155).
- **`replace_world(*, base, ...)`** — builds a *new* world from `base` with
  selected fields swapped. It is the only mutation path. Recompute triggers:
  - `filter_result` is re-run **only** when `config`, `overrides`,
    `sessions` or `ctx` changed (or `rerun_filter=True`). `ctx` is the
    `FilterContext` an INI refresh swaps in (mame-curator-1010 §4.6).
  - `allowed_roots` is re-composed **only** when `config` changed
    (`compose_allowlist` is a pure function of `config.paths` +
    `config.fs.granted_roots`; see the load-bearing comment in
    `replace_world` before short-circuiting it).
  - `review_state` is a **passive field swap** (P14 INV-4): it does *not*
    trigger a filter recompute — review state never gates eligibility; the
    visibility filter is applied per-request in `routes/games.py`.
  - `machines` / `bytes_by_machine` are immutable post-parse and pass
    through unchanged on every swap; `setup_required` is derived from
    `machines`, so it passes through with them — a swap must not clear
    setup mode while the library is still empty.

### Concurrency invariant (the world lock)

Every route that mutates the world performs a
**read-merge-write-swap** under `async with app.state.world_lock`. Without
the lock two concurrent mutating requests read the same base world and the
later writer clobbers the earlier — silently dropping a user edit. The
lock-guarded routes are the ones marked "Mut." in § Route inventory, and a new
world-mutating route MUST take the lock and that mark.
`POST /api/updates/ini/apply` (mame-curator-1010) also holds
`app.state.ini_lock` so it never runs beside an INI preview.

**Build, write, swap.** A save that re-runs the filter builds its new world
first, then writes the file, then swaps, so a rebuild that fails leaves the
file and the running world as they were. Restore and INI apply build from the
files themselves; when their rebuild fails they put the files back.

## Error envelope

Every non-2xx response is an `ApiErrorBody` (`frozen`, `extra="forbid"`):

```
{ "detail": "<single-line human message>",
  "code":   "<stable machine code>",
  "fields": [ { "loc": "...", "msg": "...", "type": "..." }, ... ] }
```

`detail` is always a **single line** (multi-line library errors are
`repr`-quoted before they reach it). `code` is the contract the frontend
keys on (`strings.errors.byCode[...]`); `fields` is populated only for
validation-style failures.

Throwables subclass `ApiException` (each carries `code` + `status_code`
class vars). `install_handlers` registers three handlers:

- `ApiException` → render its `code` + `status_code`.
- `RequestValidationError` → `422` with `code="validation_error"` and the
  per-field `fields[]` (overrides FastAPI's default `{detail:[...]}` shape).
- bare `Exception` → `500` with `code="internal"`, logged with traceback;
  no internal detail leaks to the client.

### Typed exception → code / status map

| Exception | `code` | HTTP |
|---|---|---|
| `ConfigError` | `config_invalid` | 422 |
| `FsSandboxError` | `fs_sandboxed` | 403 |
| `FsAlreadyCoveredError` | `fs_already_covered` | 409 |
| `FsFolderExistsError` | `fs_folder_exists` | 409 |
| `FsPathInvalidError` | `fs_path_invalid` | 400 |
| `FsTooWideError` | `fs_too_wide` | 403 |
| `FsNotFoundError` | `fs_not_found` | 404 |
| `FsRootNotFoundError` | `fs_root_not_found` | 404 |
| `FsConfigRootNotRevocableError` | `fs_config_root_not_revocable` | 400 |
| `JobAlreadyRunningError` | `job_already_running` | 409 |
| `JobNotFoundError` | `job_not_found` | 404 |
| `CopyReportCorruptError` | `copy_report_corrupt` | 502 |
| `ActivityUnreadableError` | `activity_unreadable` | 502 |
| `PlaylistConflictCancelledError` | `playlist_conflict_cancelled` | 409 |
| `PlaylistUnreadableError` | `playlist_unreadable` | 409 |
| `CopyNamesUnknownError` | `copy_names_unknown` | 422 |
| `CopySetupRequiredError` | `copy_setup_required` | 409 |
| `CopyNothingSelectedError` | `copy_nothing_selected` | 422 |
| `SnapshotNotFoundError` | `snapshot_not_found` | 404 |
| `SnapshotUnusableError` | `snapshot_unusable` | 422 |
| `GameNotFoundError` | `game_not_found` | 404 |
| `OverrideNotFoundError` | `override_not_found` | 404 |
| `OverrideRejectedError` | `override_rejected` | 422 |
| `SessionNotFoundError` | `session_not_found` | 404 |
| `SessionNameInvalidError` | `session_name_invalid` | 422 |
| `ThemeInvalidError` | `theme_invalid` | 422 |
| `ThemeNotFoundError` | `theme_not_found` | 404 |
| `HelpTopicNotFoundError` | `help_topic_not_found` | 404 |
| `MediaKindInvalidError` | `media_kind_invalid` | 400 |
| `MediaUpstreamNotFoundError` | `media_upstream_not_found` | 404 |
| `MediaSourceUnknownError` | `media_source_unknown` | 422 |
| `MediaCacheUnreadableError` | `media_cache_unreadable` | 502 |
| `RetroArchNotConfiguredError` | `retroarch_not_configured` | 422 |
| `RomFileNotFoundError` | `rom_file_not_found` | 404 |
| `CrossSiteBlockedError` (rendered by `OriginGuard`) | `cross_site_blocked` | 403 |
| `UpdateError` (`updates/app.py`; see § App self-update) | its own `code` | its own `status` |
| (`ApiException` base / fallback) | `internal` | 500 |
| (request-validation handler) | `validation_error` | 422 |

A new typed exception MUST set both class vars and add a `byCode` entry on
the frontend, in the same change (per coding-standards §7).

## Route inventory

Routers are aggregated in `routes/__init__.py` and mounted by `create_app`.
"Mut." marks a world-mutating route that takes `world_lock`.

| Method | Path | Response model | Mut. |
|---|---|---|---|
| GET | `/api/config` | `AppConfigResponse` | |
| PATCH | `/api/config` | `AppConfigResponse` | ✓ |
| GET | `/api/config/snapshots` | `SnapshotsListing` | |
| POST | `/api/config/snapshots/{snap_id}/restore` | `AppConfigResponse` | ✓ |
| POST | `/api/config/export` (`routes/backup.py`) | `ConfigExportBundle` | |
| POST | `/api/config/import` (`routes/backup.py`) | `AppConfigResponse` | ✓ |
| GET | `/api/games` | `GamesPage` | |
| GET | `/api/games/{name}` | `GameDetail` | |
| POST | `/api/games/validate` | `ValidateResponse` | |
| POST | `/api/games/{name}/launch` | `LaunchResponse` | |
| GET | `/api/games/{name}/alternatives` | `Alternatives` | |
| GET | `/api/games/{name}/explanation` | `Explanation` | |
| GET | `/api/games/{name}/notes` | `Notes` | |
| PUT | `/api/games/{name}/notes` | `Notes` | ✓ |
| GET | `/api/games/{name}/picture/candidates?further=false` | `PictureCandidates` | |
| PUT | `/api/games/{name}/picture` | `PictureChoiceView` | ✓ |
| DELETE | `/api/games/{name}/picture` | `PictureChoiceView` | ✓ |
| GET | `/api/themes` | `ThemesListing` | |
| GET | `/api/themes/starter` | the starter theme file, as an attachment | |
| POST | `/api/themes/check` | `ThemeCheck` | |
| POST | `/api/themes` | `SavedTheme` | ✓ |
| DELETE | `/api/themes/{id}` | `ThemesListing` | ✓ |
| GET | `/api/library/facets` | `LibraryFacets` | |
| GET | `/api/languages` (`routes/languages.py`) | `LanguageChoices` | |
| GET | `/api/stats` | `Stats` | |
| GET | `/api/state` | `StateView` | |
| POST | `/api/state` | `StateView` | ✓ |
| DELETE | `/api/state/{short_name}` | `StateView` | ✓ |
| POST | `/api/overrides` | `OverridesView` | ✓ |
| DELETE | `/api/overrides/{parent}` | `OverridesView` | ✓ |
| GET | `/api/sessions` | `SessionsListing` | |
| POST | `/api/sessions` | `SessionsListing` | ✓ |
| DELETE | `/api/sessions/{name}` | `SessionsListing` | ✓ |
| POST | `/api/sessions/{name}/activate` | `SessionsListing` | ✓ |
| POST | `/api/sessions/_deactivate` | `SessionsListing` | ✓ |
| POST | `/api/copy/dry-run` | `DryRunReport` | |
| POST | `/api/copy/start` | `JobAccepted` | |
| POST | `/api/copy/pause` | `JobStatus` | |
| POST | `/api/copy/resume` | `JobStatus` | |
| POST | `/api/copy/abort` | `JobStatus` | |
| GET | `/api/copy/current` | `JobStatus \| null` | |
| GET | `/api/copy/status` | SSE (`text/event-stream`) | |
| GET | `/api/copy/history` | `HistoryListing` | |
| GET | `/api/copy/history/{job_id}/report` | `CopyReport` | |
| GET | `/api/fs/list` | `FsListing` | |
| POST | `/api/fs/folders` | `FsPath` | |
| GET | `/api/fs/home` | `FsPath` | |
| GET | `/api/fs/roots` | `FsDriveRoots` | |
| GET | `/api/fs/allowed-roots` | `FsAllowedRoots` | |
| POST | `/api/fs/allowed-roots` | `FsAllowedRoots` | ✓ |
| DELETE | `/api/fs/allowed-roots/{root_id}` | `FsAllowedRoots` | ✓ |
| GET | `/api/activity` | `ActivityPage` | |
| GET | `/api/activity/copy/{session_id}/names` | `CopyNames` | |
| GET | `/api/help/index` | `HelpIndex` | |
| GET | `/api/help/{topic}` | `HelpContent` | |
| GET | `/api/setup/check` | `SetupCheck` | |
| GET | `/api/setup/dat-check?path=` | `DatCheck` | |
| GET | `/api/updates/check` | `UpdatesCheck` | |
| POST | `/api/updates/apply` | `UpdateApplyResult` | |
| POST | `/api/updates/rollback` | `UpdateApplyResult` | |
| POST | `/api/updates/ini/preview` | `IniPreview` | |
| POST | `/api/updates/ini/apply` | `IniPreview` | ✓ |
| GET | `/media/{name}/{kind}` | image bytes (`FileResponse`) | |
| GET | `/media/{name}/wiki` | `WikipediaExtract \| null` | |
| POST | `/api/media/{name}/retry` | `PictureRetry` | |
| GET | `/api/media/sources` | `SourceReadiness` | |
| PUT | `/api/media/sources/{name}/secret` | `204 No Content` | |
| GET | `/api/media/cache` (`routes/media_cache.py`) | `MediaCacheUsage` | |
| DELETE | `/api/media/cache` (`routes/media_cache.py`) | `MediaCacheCleared` | |

`GET /api/games?genre=` takes a whole catver category (`Shooter / Gun`), or a
main type alone (`Shooter`), which also finds every kind of it. The Library
saves a main type to a session as two patterns, `Shooter` and `Shooter / *`,
so the session keeps the same games (mame-curator-1294).

A note is saved only up to `NOTE_MAX_CHARS` (`api/schemas_games.py`). One
hand-edited past it is returned cut to that length, with a WARNING, and the
file keeps the whole note until the user saves that game's note
(mame-curator-1229). An import cuts a longer note to that length, with a
WARNING.

`GET /api/activity` answers an empty page when nothing has been logged, and
`502 activity_unreadable` when the log is there but cannot be read.

The three picture routes live in `routes/pictures.py`; their contract is
`docs/specs/mame-curator-1146-picture-choice.md` §4.4. A save takes only a
source in `chain_for(kind)` (else 422 `media_source_unknown`) and fetches
nothing. The choice is stored in `data/pictures.json` (`api/pictures.py`),
loaded into `WorldState.pictures`, and carried on `GameCard.picture`.

The theme routes live in `routes/themes.py`; their contract is
`docs/specs/mame-curator-1292-importable-themes.md` §4.2 to §4.4.
`api/themes.py` checks every theme, whether imported, read from
`data/themes.json` or carried by a backup. A refusal's `detail` says what to
fix in the file, so the page shows it instead of the `byCode` line. The theme in
use is `ui.custom_theme`, with `ui.theme` holding its base; an id with no theme
is not an error.

`GET /api/languages` lists each language languages.ini names, in its
spelling, with the number of games it lists for it: most games first, ties
by name (mame-curator-1217). It counts all of languages.ini, not the
winners, so a language `filters.keep_languages` has left out can be chosen
again. With no languages.ini it is empty.

`GET /api/games` lists the games in the order `ui.default_sort` names
(`api/library_order.py`, mame-curator-1249): by title, by year, by
manufacturer, or best bestgames rating first. A game without the sort's
value comes last, and ties go by title.

`GET /api/games?after=<short_name>` starts the page behind that game, and
`page` is then ignored. The game is found before `review_state` is applied,
so it may itself have been marked since. A name the other filters leave out
falls back to `page`. The Library sends it under a review filter, where each
mark shortens the list (mame-curator-1304).

Route ordering note: `POST /api/sessions/_deactivate` is registered
**before** the dynamic `POST /api/sessions/{name}/activate` so FastAPI
matches the static `_deactivate` path first.

### Choosing a version (mame-curator-1149)

`GET /api/games/{name}/alternatives` names the family's real parent in
`parent`. A client sends that as `parent` to `POST /api/overrides`, whichever
family member is the current pick.
`in_use` names the family's current pick, a saved choice included, so a
client need not assume it from the name it asked about (mame-curator-1197).
It is `null` when the filters or the active session show no version.

`POST /api/overrides` writes nothing and replies `override_rejected` when the
choice would not take: `parent` is a clone's name, or the filter would add a
warning for it. So a 200 means the choice took. Its `warnings` are the world's
(`filter/spec.md` § Phase C), so they concern other saved choices that cannot
be used.

`OverridesView.unusable` names those saved choices by key, from
`FilterResult.ignored_overrides` (mame-curator-1189). `POST` and
`DELETE /api/overrides` both reply with the world's `warnings` and
`unusable`. `DELETE /api/overrides/{parent}` forgets one saved choice, so a
client can offer to forget each choice in `unusable`; once none is left, a
later choice replies with no warnings.

## Copy job lifecycle

`JobManager` owns `app.state.job` and enforces the single-job invariant:

- **`start(plan, world)`** raises `JobAlreadyRunningError` (409) if a job
  is already current. Otherwise it resolves the BIOS chain, computes
  `files_total` / `bytes_total`, spawns a **daemon worker thread** running
  `copy.run_copy`, and emits the initial `job_started` event. Returns a
  `Job` whose `id` the route returns as `JobAccepted`.
- **Both copy routes check the request before anything else.** In setup mode
  they answer `CopySetupRequiredError` (409): there is no library to copy from,
  and a copy would rewrite the playlist with nothing in it. An empty
  `selected_names` answers `CopyNothingSelectedError` (422) for the same reason:
  OVERWRITE would empty the playlist. Otherwise every name
  in `selected_names`, and every `append_decisions[*].replaces`, must be in
  `world.machines`. `CopyJobRequest` caps each name at 64 characters and each
  list at 100,000 entries, above any MAME set, so the guide can send its whole
  list (mame-curator-1225). One that is not refuses the whole request with
  `CopyNamesUnknownError` (422), which names them in `fields[]` and starts no job.
  The Library's Copy button drops and reports stale cart items first, through
  `POST /api/games/validate`, so this refusal is the last word, not the usual one.
- `POST /api/copy/start` then calls `check_playlist_conflict(plan)` —
  a `CANCEL` conflict strategy against an existing playlist raises
  `PlaylistConflictCancelledError` (409) before the worker spawns, and an
  `APPEND` against a playlist that `read_lpl` cannot read raises
  `PlaylistUnreadableError` (409) there too. The `CANCEL` test is the run's
  own, `should_cancel_for_playlist_conflict`, so a zip that is there but out of
  date is a conflict here as it is in the worker. This check and the size count
  read the disk once per game, so both run off the event loop.
- **`pause` / `resume` / `abort`** drive the `CopyController` and return a
  `JobStatus`. `abort` takes `recycle_partial`. An operation with no current
  job raises `JobNotFoundError` (404). The `state` in a `pause` or `resume`
  reply is the controller's own, so one refused after a cancel says
  `terminating`. `JobStatus.bytes_done` counts the whole job: finished files
  plus the current file's progress. A file that was skipped or failed counts
  its source size too, so the count reaches `bytes_total`.
- **`pause` / `resume` emit `paused` / `resumed` themselves**, once per real
  transition, because a worker held at a file boundary sends no progress tick
  to carry them. A pause refused after a cancel emits nothing. `abort` emits
  nothing until the terminal event; its reply's `terminating` is the only
  signal of it.
- **`GET /api/copy/status`** returns an `EventSourceResponse` streaming
  `JobEvent` payloads (`job_started`, progress, terminal). No active job →
  `JobNotFoundError` (404). Progress events carry `files_total` /
  `bytes_total` keys matching the typed `JobStatus` / frontend contract.
  A subscriber gets the stored events first, however many there are, then the
  live ones; replay never passes through the subscriber's queue. A subscriber
  that falls far behind misses `file_progress` events only, never another kind.
- **`job_finished` and `job_aborted` carry the report's warnings**:
  `warnings`, the first 20 as sentences, and `warnings_total`, how many there
  are. A game missing from the listxml is in neither, because the stream has
  already sent a `bios_warning` for it.
- **One `bios_warning` for each kind of problem** (mame-curator-1294):
  `{name, kind, count}`, the first game's name and how many games have it.
  With no listxml that is every game copied. The saved report names them all.
- **`GET /api/copy/current`** answers the in-flight job's `JobStatus`, its
  `state` the controller's as in a `pause` reply, or `null` when no copy is in
  flight (mame-curator-1158). The Library and the guide read it on opening to
  reconnect to a copy the user left; the status stream cannot answer this,
  since it also replays a finished job.
- **A BIOS file missing from `source_roms` is skipped, not failed**, so the job
  can still end `OK`. `POST /api/copy/dry-run` reports the count before a copy
  as `counts.bios_missing_source`, and `job_finished` after one as `bios_missing`.
- **`counts.not_in_playlist`** in the dry run is how many games already on the
  drive (`counts.already_copied`) no entry of the destination playlist names,
  matched by file name as the copy matches them (mame-curator-1154). With no
  readable playlist, every one counts. Under `APPEND` the dry run refuses an
  unreadable playlist with the start's 409 `playlist_unreadable`.
- **A worker crash still leaves a record** (mame-curator-1157). The stream ends
  with `job_aborted` whose `reason` is the error, repr-quoted. The `ERROR`
  report `run_copy` hands over is persisted as for a finished job. A crash
  before `copy_started` gets a `copy_aborted` activity entry from the
  manager, with the job id as its `session_id`. Recording never raises.
- Worker→loop handoff uses `loop.call_soon_threadsafe` (FP28-A1) so all
  `app.state` mutation and event emission happen on the event-loop thread,
  never the worker thread.

### Copy history

Completed jobs persist a `report.json` under
`data_dir / copy-history / <job_id>/`. `GET /api/copy/history` paginates
(`page` ≥ 1, `page_size` 1..500, newest first), skipping unreadable /
unparseable report dirs. `GET /api/copy/history/{job_id}/report` validates
the file against `CopyReport` on egress: missing id, or one not in the job id
format → `404 job_not_found`;
present-but-unreadable / corrupt → `502 copy_report_corrupt` (a distinct
"filesystem rot" code, separate from the 404).

`GET /api/activity/copy/{session_id}/names` (mame-curator-1199) names the
games and BIOS files behind a `copy_finished` Activity entry's skipped and
failed counts: each with its `role`, outcome `status` and the report's
`error`. An entry's `session_id` is the report's, not the job id, so the route
finds the report whose opening lines hold that `session_id`. It reads only
`report.json`; `activity.jsonl` carries no names. No such report →
`404 job_not_found`; a found report that does not parse →
`502 copy_report_corrupt`.

## Filesystem sandbox

All FS browsing crosses `api/fs.py`:

- **`compose_allowlist(config, *, log_stale=True)`** builds the allowed-root tuple from the
  **home directory** (`Path.home()`) plus four config-derived paths
  (`source_roms`, `source_dat.parent`, `dest_roms`,
  `retroarch_playlist.parent`), plus `config.fs.granted_roots` (user-granted
  via the API). Each root has a stable `id` (first 12 hex chars of the
  SHA-256 of the resolved path) and a
  `source` (`config` vs `granted`); a granted path overlapping a
  config-derived root takes the `config` label. A config-derived path that is
  the whole disk or a system folder (`is_system_folder`, below) gives no root,
  because an imported backup can name any path. Granted roots whose target
  is no longer an existing directory are dropped. Either drop logs at INFO when
  `log_stale` is true (a world build, or a swap that changed the granted roots)
  and at DEBUG otherwise, so routine saves do not repeat the line. The function
  keeps no state between calls. Its folder checks, and those behind `missing`,
  drive roots, Grant and Revoke, go through `api/disk_check.py`, which waits
  ten seconds at most: a network drive that does not answer counts as gone.
- **`validate_fs_path` / `validate_within_allowlist`** reject any requested
  path that resolves outside every allowed root → `FsSandboxError` (403).
  A network path (two leading slashes or backslashes, in any mix) is checked
  as plain text first, and refused before it is resolved, since resolving one
  on Windows connects to its host. Empty / NUL-byte / non-directory paths →
  `FsPathInvalidError` (400);
  non-existent paths → `FsNotFoundError` (404). The routes that take a path go
  through `validate_configured_path`: a path outside `world.allowed_roots` is
  judged again by an allowlist composed at that moment. A drive too slow to
  answer at the last world build is missing from the stored list, or is in it by
  a link's name, so its folders open as soon as it answers.
- **Listing** (`GET /api/fs/list`): one odd entry never stops a listing. An
  entry that cannot be read, or whose name is not UTF-8 and so cannot travel as
  JSON, is left out. A file whose date the clock cannot express stays, dated
  1970. `FsEntry.hidden` is true for a name starting with a dot, Windows' hidden
  attribute or macOS's hidden flag. A link that leads outside the allowed roots
  says only whether it leads to a folder: its `size` is null and its date is the
  link's own. A folder with more than 100,000 entries is cut to that many, files
  before folders, and the reply then carries `truncated: true`; otherwise the
  key is absent.
- **New folder** (`POST /api/fs/folders`, body `FsMakeFolderRequest`
  `{parent, name}`) makes one folder called `name` inside `parent` and returns
  its path (mame-curator-1169). `parent` passes `validate_fs_path` as a
  directory, so a folder is only ever made inside an allowed root. A `name`
  that is empty, `.` or `..`, holds `/`, `\`, a NUL or one of `:*?"<>|`,
  ends in a dot or a space, or is over 255 bytes as UTF-8 →
  `FsPathInvalidError` (400). Windows drops a trailing dot or space, so the
  folder made would not be the one named, and reads `D:x` as a path on
  drive D, outside `parent`. Anything already there by that name → `FsFolderExistsError` (409).
  Any other failure to make it, such as no permission → `FsPathInvalidError`
  (400). It makes no missing parents and changes no config.
- **Drive roots** (`GET /api/fs/roots`, `os_drive_roots`) are informational:
  access is still gated by the allowlist. Windows lists its drive letters.
  Linux lists the mount points in `/proc/mounts` that are existing directories,
  leaving out pseudo filesystems, loop devices, `/`, `/home` and the system's
  own mounts (`/boot`, `/dev`, `/opt`, `/proc`, `/run` except `/run/media`,
  `/srv`, `/sys`, `/sysroot`, `/usr`, `/var` except `/var/mnt` and the like). A
  drive with two names, as where `/mnt` links to `/var/mnt`, is listed once, by
  the path it leads to. With no `/proc/mounts`, as on
  macOS, it lists the folders in `/Volumes` other than the system disk. `/` is never
  listed, so pressing a drive and allowing it grants that drive, not the whole
  disk (mame-curator-1170).
- **Grant** (`POST /api/fs/allowed-roots`) adds a `granted` root; a path
  already covered by an existing root → `FsAlreadyCoveredError` (409). The
  whole disk (`/`), everyone's home folders (`/home`, `/Users`,
  `C:\Users`) or a system folder → `FsTooWideError` (403), as
  `is_system_folder` decides. Folders under the places people do keep games,
  such as `/run/media`, `/srv`, `/var/mnt` and `/usr/share`, are not system
  folders; nor is a folder in `/run/user/<uid>`, where a file manager mounts a
  network share. macOS compares without regard to case. A Windows drive may be granted, `C:\` included, because the picker
  reaches `C:\ROMs` through it, and so may a network folder: § Cross-site guard
  keeps another site from naming one. A grant saved earlier stays. The
  picker's prompt says the grant is remembered, and whether it covers one
  drive or one folder and the folders inside it.
- **Missing grants.** Every `FsAllowedRoots` reply also carries `missing`:
  the granted roots `compose_allowlist` dropped because their target is no
  longer an existing directory, each with its `id` and `source` `granted`
  (`missing_granted_roots`). They are never in the sandbox. Both lists are
  worked out from config and the disk at each reply, so every saved grant is
  in exactly one; one that is also a config-derived root is in `roots`. A
  grant stays in config until revoked: when its folder
  returns it is listed in `roots` again, and allowed again
  (mame-curator-1175, review finding CR-06-4).
- **Revoke** (`DELETE /api/fs/allowed-roots/{root_id}`) removes a `granted`
  root, whether in `roots` or in `missing`; an unknown id →
  `FsRootNotFoundError` (404); a `config`-derived root
  is **not revocable** via the API → `FsConfigRootNotRevocableError` (400)
  (it is removed by editing config, which re-composes the allowlist).

## Config persistence + snapshots

`api/persist.py` performs all disk writes **atomically** (temp file +
`os.replace` + parent fsync) so a crash mid-write never leaves a truncated
`config.yaml` / `notes.json`. A write to a symlink lands on the file it points
to, and the link stays. The file ends at mode `0o644`, as every atomic write
does unless its caller asks otherwise:

- `PATCH /api/config` deep-merges the patch (`deep_merge`, depth-capped at
  10 for defence-in-depth), validates against `AppConfig`, writes the YAML,
  and swaps the world. A patch that changes `fs.granted_roots` is a 422
  `not_patchable` on that field: folder access changes only through Grant and
  Revoke (mame-curator-1225).
  - `_validate_paths(config, *, setup_required=False)` collects the
    `path_not_found` / `path_invalid` field errors; a non-empty tuple is a
    422. It and import's same-folder check ask the disk through
    `api/disk_check.py`, off the event loop, so a folder on a drive that does
    not answer is reported as not found. A path holding a NUL byte is `path_invalid`. A save that changes
    `source_roms` or `dest_roms`, so that both resolve to one folder, gets
    `same_folder` on `paths.dest_roms`, whose `msg` is the sentence the user
    sees; a save changing neither is not refused, and loading a config never
    runs this (mame-curator-1145 INV-11). While `world.setup_required` is true the **`source_dat` check is
    skipped** — otherwise the missing DAT rejects every save, including the
    one that fixes it. Every other path error stays fatal
    (mame-curator-1095 § 4.2a, INV-9).
  - In setup mode *any* save, a same-value one included, runs
    `retry_setup` off the event loop: the likeliest recovery leaves the path
    string unchanged. It returns a world rebuilt by `build_world` when the DAT
    now loads, and otherwise keeps the current one, including when another
    input raises. The save is swapped in before the retry
    (mame-curator-1145 §4.1, INV-1 to INV-5, amending mame-curator-1095 § 4.2b).
  - Outside setup mode, a save, restore or import that changes
    `paths.source_dat`, `paths.listxml` or a reference INI path
    (`state.REFERENCE_PATHS`) runs
    `reload_references` off the event loop, after the swap. It puts in a
    world rebuilt by `build_world` and clears a stored INI preview. When an
    input raises or the DAT no longer loads, the swapped-in world stands and
    a WARNING says so (mame-curator-1257). A save that changes `source_dat`
    reads the new list through first, off the event loop. One that does not
    read is a 422 `game_list_unreadable` on `paths.source_dat`, whose `msg` is
    the sentence the user sees, and nothing is saved (mame-curator-1261).
  - The reply's `restart_required` is true when `server` differs from what
    this process started with, or when a save in setup mode left setup mode
    on. `GET /api/config` answers the same. `setup_ended` is true only in the
    reply to the save that ended setup mode, which also clears a stored INI
    preview. Restore and import in setup mode retry and reply the same way
    (mame-curator-1145 §4.1, INV-15).
- `snapshot_files` captures the pre-write state before each config mutation;
  `restore_snapshot` reverts to a captured snapshot id (unknown id, or one not
  in the snapshot id format → `SnapshotNotFoundError` 404). Old snapshots are
  pruned, oldest first, except the one just taken, one a restore is about to
  read, and the newest that holds `config.yaml`, so frequent override or
  picture saves cannot push out every config one. A file that could not be
  read is left out of what its snapshot covers, so restoring it leaves the
  live file alone (mame-curator-1229).
- The restore route's targets are `config.yaml`, `overrides.yaml`,
  `sessions.yaml`, `data/notes.json`, `data/state.yaml`,
  `data/pictures.json` (mame-curator-1146) and `data/themes.json`
  (mame-curator-1292), keyed by bare name. They are
  `persist.user_files`, the one list an update's rollback snapshot and the
  import also use; the import leaves out `state.yaml`, since a backup holds
  no review marks (mame-curator-1229). A snapshot
  taken before a file joined the list does not cover it, so that file is left
  alone. The route first snapshots the current state of them all, so a restore can
  be undone. It then reloads each into the world, review state included,
  so an update snapshot restores whole and the next review write cannot
  save stale state over the restored file (mame-curator-1010 §4.3 step 2).
  If a restored file will not load, the files it replaced are put back and the
  reply is `SnapshotUnusableError` (422) (mame-curator-1145 INV-16).
  `notes.json` is the exception: one that is not a JSON object is renamed
  aside and logged, as at start-up, and the restore goes ahead with no notes
  (`api/notes.py`, mame-curator-1229). A damaged `themes.json` or
  `pictures.json` is refused like the rest (mame-curator-1300); one theme that
  cannot be read inside a good `themes.json` is skipped, not refused. This is how
  a snapshot from an older schema is handled: `load_app_config` drops keys it no
  longer knows and folds `picker:`; anything else that does not fit is refused
  whole, with the current settings untouched (mame-curator-1132).
- `export` and `import` live in `routes/backup.py`. `export` returns a
  `ConfigExportBundle`; `import` validates + applies a
  bundle (invalid → `ConfigError` 422). The bundle holds `pictures`, the whole
  `pictures.json` object, only when a choice exists; an import without it
  clears the choices, and `pictures.json` is among the snapshotted targets
  (mame-curator-1146 §4.7). It holds `themes` the same way, but an import adds
  or replaces the themes it carries, by id or name, and leaves the others
  (mame-curator-1292 §4.7). `picker:` in a bundle's config folds
  into `filters:`, and keys this version does not know are dropped and
  logged, as `load_app_config` does (`normalise_raw_config`, mame-curator-1229). A NUL path is `path_invalid` and a
  bundle newly naming one folder for games and destination is `same_folder`
  (mame-curator-1177). The bundle's `fs` is ignored and the grants in force are
kept: a restore never grants folder access (mame-curator-1225, user decision
2026-11-11). The bundle's `paths.retroarch` and `paths.retroarch_core` are
  ignored the same way and the ones in use are kept, unset included: the launch
  route runs them, so a file never sets them (mame-curator-1297). The reply's
  `paths` shows what is in force. Restoring a snapshot, the user's own earlier
  file, does restore both. A path that does not exist is not refused: a kept backup
  may come from another machine, and setup mode or a later save reports it. If
  writing the files fails, the ones already written are put back from the
  snapshot taken first, and the error is raised.

## Media proxy

`GET /media/{name}/{kind}` proxies cover art through `media/`:

- Valid kinds are `boxart`, `title`, `snap`, `video`; anything else →
  `MediaKindInvalidError` (400). Unknown `name` → `GameNotFoundError` (404).
- `video` has no libretro upstream and short-circuits to
  `MediaUpstreamNotFoundError` (404). Video art is sourced from
  progettoSnaps rather than libretro-thumbnails (design §6.3) and is not
  served by this proxy today.
- The image is resolved by `media.resolve_image_remembered`, which walks the
  configured `media.sources` fallback chain (default order: `esde` →
  `retroarchThumbnails` → `libretro` → `progettoSnaps` → `arcadeDB` →
  `wikipediaImage` → `mobyGames`, from `MediaConfig.sources`; `libretro`
  is always appended as the baseline if a user omits it). A single source's
  failure (`MediaFetchError` /
  `MediaRateLimited`) is swallowed and the chain advances — there is **no
  502 surface for media**. If the whole chain misses (every source returns
  no candidate), the route raises `MediaUpstreamNotFoundError` (404). See
  `docs/specs/P10-media-coverage.md` § "Route contract".
- **A miss is remembered for 7 days (mame-curator-1143).** Every chain
  lookup goes through `media.resolve_image_remembered`, with
  `config.media` as its settings text, so changing any picture setting asks
  again. A `?source=` lookup is never remembered.
  `POST /api/media/{name}/retry` forgets the game's misses and the sources'
  cached replies about it (`media/spec.md` § Remembered misses), looks for its
  card picture as the card would, and returns
  `PictureRetry {short_name, found}`. Unknown `name` → 404
  `game_not_found`.
- A cache hit returns a `FileResponse` (content-type from the cached
  file's suffix, `X-Content-Type-Options: nosniff`) with a 30-day
  `immutable` `Cache-Control`, except as the table below says.
- **A stored picture choice and `?source=` (mame-curator-1146 §4.3):**

  | Request | Serves | On a miss | `Cache-Control` |
  |---|---|---|---|
  | `?source=S` | only the pair `(S, kind)` | 404 `media_upstream_not_found`, also when S is rate-limited or fails | immutable |
  | `boxart`, no `source`, a choice stored | the chosen pair | the chain's `boxart` | immutable only when the chosen pair served and `v` is `<source>.<kind>`; else `no-store` |
  | `boxart`, no `source`, no choice, `v` present | the chain | 404 | `no-store` |
  | anything else | the chain | 404 | immutable |

  `S` outside `registry.chain_for(kind)` is 422 `media_source_unknown`.
  `v` only chooses the header.
- **The cache's size and clearing it (mame-curator-1260).**
  `GET /api/media/cache` returns `MediaCacheUsage {folder, files, bytes}`, with
  `folder` the full path of `config.media.cache_dir`. `DELETE` on the same path
  deletes the downloads and returns `MediaCacheCleared {files, bytes, failed}`.
  Which files count as the app's own is `media/spec.md` § Clearing the cache;
  no other file, setting or picture choice changes. Both run in a worker
  thread, so sizing a big folder never holds up the event loop. A folder that
  cannot be read is 502 `media_cache_unreadable`, with nothing deleted.
- This proxy path (libretro-thumbnails) is **not** rate-limited. The
  `arcadedb_limiter` / `wikipedia_limiter` token buckets on `app.state` gate
  the ArcadeDB and Wikipedia sources, which the media routes reach; their `MediaRateLimited` is a
  `media`-internal exception (not an `ApiException`) and does not reach the
  error envelope today.

## Cross-site guard

mame-curator-1083. The API authenticates nothing and binds loopback, so
the risk it guards against is a hostile page in the user's own browser.
`OriginGuard` (`api/origin_guard.py`) is a pure ASGI middleware
installed by `create_app`, ahead of routing. Rule 1 judges every
request; rules 2 to 4 judge **browser requests only** — those carrying
`Origin` or `Sec-Fetch-Site`. The CLI and curl send neither and a local
`Host`, so they pass; test clients address the app as `127.0.0.1`
(mame-curator-1225). A refusal is a `403` `cross_site_blocked` envelope.

A hostname is **local** when it is `localhost`, a loopback IP, or the
address `serve` binds (`create_app(..., bind_host=)`).

1. **Host (every request).** The `Host` header must name a local host or
   be an IP literal. This stops DNS rebinding, which needs a name: an IP
   cannot be re-pointed.
2. **Origin (POST / PUT / PATCH / DELETE).** When `Origin` is present,
   its hostname must be local or equal the `Host` hostname. `null`
   is refused. Any loopback port passes, so the Vite dev server
   (`localhost:5173`, proxying with `changeOrigin`) works.
3. **Fetch metadata (unsafe methods without `Origin`).** `Sec-Fetch-Site`
   must be `same-origin` or `none`.
4. **API and pictures (every method).** An `/api/` or `/media/` request
   whose `Sec-Fetch-Site` is present and not `same-origin` or `none` is
   refused. Pictures, picture candidates and the update check make the app
   fetch from third parties and spend the MobyGames or GitHub quota
   (mame-curator-1225), and no other site needs to read the API.
   `same-site` is refused too: browsers ignore the port, so a page another
   program serves on `127.0.0.1` is same-site.

Other cross-site reads, such as a link to one of the app's pages, pass:
without CORS headers the page cannot read the response, and they change
nothing. Remote access beyond this stays out
of scope (§ Out of scope).

## App self-update

`docs/specs/mame-curator-1010-self-update.md` is the contract.
`routes/updates.py` and `routes/updates_ini.py` own what `updates/app.py`
may not touch: `app.state`, the snapshot, `data/update-state.json` and the
activity log.

- `init_update_state(app)` runs in the lifespan: `update_lock`, the check
  cache, `updates_client`, and two seams tests replace — `update_repo`
  (default `bundle_root()`) and `update_run` (default `subprocess.run`).
  It records `started_commit` for a git install.
- `GET /api/updates/check` caches its answer per channel on `app.state` for
  an hour, and a failed answer for five minutes; `?refresh=true` bypasses it
  (INV-3). A failed check answers 200
  with `check_error` set (INV-4). `restart_pending` is true while the
  record's `to_commit` differs from `started_commit` and the record is not
  `pending`; `rollback_available` while it holds a `previous_commit`. While
  `update_lock` is held a dev-channel check runs no `git fetch` and answers
  from the cache.
- `POST /api/updates/apply` answers `409 update_not_supported` on a package
  install (INV-10), `409 update_in_progress` while another update runs, and
  `409 update_not_available` where the latest release is not newer — on a
  bundle that release's file would be the running one.
  A git apply writes `update-state.json` with `pending: true` before the
  merge (`500 update_record_failed` where it cannot, with nothing changed),
  puts the earlier record back where git refuses the merge, and afterwards
  rewrites it without `pending` and adds an `app_updated` activity entry.
  After a bundle download it records the download only.
  Once the tree has moved, for an apply or a rollback, or the bundle has
  downloaded, a record or entry that cannot be written is logged, not raised.
- `POST /api/updates/rollback` answers `409 update_nothing_to_roll_back`
  without a recorded `previous_commit` that is a full commit id, and `409
  update_head_moved` where `HEAD` is not the recorded `to_commit`. It
  rewrites the record so a second rollback is refused.
- `POST /api/updates/ini/preview` stages the INIs in `data/ini-staging/`
  and changes neither the live files nor the world (INV-11). It spends any
  earlier preview first. Preview and apply share `app.state.ini_lock`: while
  either runs, both answer `409 update_in_progress`. A staged INI
  that does not parse answers `502 ini_parse_failed`.
- `POST /api/updates/ini/apply` answers `409 ini_preview_missing` without a
  staged preview, or with one staged before the world last changed
  (INV-12); otherwise it applies exactly what was previewed. A config with a
  new INI path is checked before any file is written. It replaces every
  changed INI or, on a failed write, puts back all of them it can and
  raises the write's own error. It snapshots `config.yaml` into
  `data/snapshots/` before writing a new INI path into it. Where the config
  write or the world swap fails after that, it puts back the INIs and the
  config. An activity entry that cannot be written after the swap is
  logged, not raised.
- `UpdateError` renders as the error envelope with its own `code` and
  `status`. `detail` stays one line: a failing command's first output line
  follows it after a colon, and the whole output goes to the log.
- `api/markdown.py::render_markdown` renders both the Help pages and the
  release notes, with raw HTML disabled.

## SPA fallback

When `frontend/dist/` is present, `_SPAStaticFiles` serves the bundle at
`/` and falls back to `index.html` for **path-shaped** 404s so deep
client-side routes (`/sessions/foo`) boot the SPA. Carve-outs that MUST
surface a real 404 instead of `index.html`:

- `api/`, `media/` — an unrouted API path must 404 so the frontend's zod
  validator distinguishes "missing route" from "shape mismatch"; HTML for
  `/api/...` masks routing bugs.
- `assets/` — a missing bundle asset must 404 visibly; returning HTML makes
  the browser parse it as JS (`Unexpected token '<'`) and boot opaquely.

Cache-Control: `assets/*` (content-addressed hashes) → 1-year `immutable`;
the SPA shell (`index.html`, direct or via fallback) → `no-cache,
must-revalidate`, so a fresh deploy never hands users a stale shell that
references deleted bundle hashes.

## Out of scope

- Business logic of every domain operation — parsing (`parser/`), winner
  selection + filtering (`filter/`), copy execution + playlist + recycle
  (`copy/`), media URL rules + cache (`media/`). Routes call into these and
  serialise the result; they do not reimplement it.
- Request/response **schema field details** — each lives in
  `api/schemas*.py` (`schemas.py`, `schemas_copy.py`, `schemas_fs.py`,
  `schemas_games.py`, `schemas_overrides.py`, `schemas_setup.py`,
  `schemas_themes.py`); this
  spec pins the route → response-model wiring and the error contract, not
  every field.
- Server launch / uvicorn lifecycle and the `serve` entrypoint — see
  `cli/spec.md` and `main.py`.
- Help-doc content + the setup-wizard flow — `routes/help.py` serves
  filesystem `docs/help/`, `routes/stubs.py` holds the setup wizard's checks;
  neither is a Python package under `src/mame_curator/`.
- Authentication / multi-user / remote access — the server is a
  single-user localhost tool; there is no auth layer by design.
