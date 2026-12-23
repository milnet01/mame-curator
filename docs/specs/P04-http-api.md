# P04 — HTTP API (`api/`) spec

**Status:** in-flight (App-Build Step 1 — spec for sign-off).
**Companion docs:** [Design §6.5](../design.md) · [Long-form roadmap Phase 4](../plans/phase-plan.md) · [Coding standards](../standards/coding-standards.md).

## Contract

Given a fully-loaded backend (parsed DAT + 5 INIs + `cloneof_map` + `bios_chain` + initial `FilterResult`), this module exposes that state and the P03 copy pipeline over HTTP for the Phase 6 frontend (and any other HTTP client). Specifically:

1. **Read** the curated library — games, alternatives, explanations, stats — from the cached `FilterResult`.
2. **Edit** overrides, sessions, per-game notes, and config — every write atomically snapshots the prior file to `data/snapshots/<ts>/` and recomputes the cached `FilterResult` synchronously.
3. **Run copy jobs** via P03's `run_copy`, streaming live progress over Server-Sent Events; pause / resume / cancel routed through the existing `CopyController`.
4. **Sandbox filesystem browsing** for the wizard's Browse buttons and the Settings paths editor — strict allowlist by default, runtime-grantable through a dedicated API.
5. **Stub** the routes whose owning module ships in P07 (`updates`) or P08 (`setup`) — stable response shapes, hardcoded payloads, no future-phase logic.

The CLI surface is `mame-curator serve [--host <addr>] [--port <n>] [--config <path>] [--no-open-browser]`. **`cli/spec.md` § "`serve` host, port and browser resolution" is canonical for the flag surface and for how each setting resolves** — host and port are no longer flag-or-default but resolve through `config.yaml`'s `server:` block (`--port` → `$PORT` → `server.port` → 8080; `--host` → `server.host` → `127.0.0.1`), and `--no-open-browser` one-way-suppresses the browser open. The module depends on `parser/`, `filter/`, `copy/`, `cli/`. It MUST NOT import from `media/`, `updates/`, `help/`, or `setup/` per the project's anti-jump rule.

## Architecture

```
                ┌─────────────────────────────────────────┐
   browser ───► │ FastAPI app (uvicorn, 127.0.0.1:8080)   │
                │  ┌──────────┐  ┌──────────┐  ┌────────┐ │
                │  │ routes.py│  │ jobs.py  │  │ fs.py  │ │
                │  │ (HTTP)   │  │ (copy)   │  │ (sand) │ │
                │  └────┬─────┘  └────┬─────┘  └───┬────┘ │
                │       │             │            │      │
                │       ▼             ▼            ▼      │
                │     app.state.world (frozen blob)       │
                │     app.state.job   (singleton, mutable)│
                └─────────────────────────────────────────┘
                            │
                            ▼
                  parser/ filter/ copy/ (synchronous library code)
```

**Single mutable `app.state.job`** holds the in-flight copy job (or `None`); singletons by design — the second concurrent `POST /api/copy/start` returns `409 Conflict`. **Frozen `app.state.world`** holds parsed-data + `FilterResult`; PATCH `/api/config` swaps the whole blob atomically (read paths see consistent state). Lifespan startup pays the parse + filter cost (~1–2 s on the real 43k-machine DAT); reads are zero-compute.

## Module layout

Source files under `src/mame_curator/api/`:

| File | Contents |
|---|---|
| `__init__.py` | Re-exports `create_app`, `JobManager`, key schemas. |
| `app.py` | `create_app(config) -> FastAPI` factory + `lifespan` async-context-manager that loads world state on startup, tears down `JobManager` on shutdown. |
| `routes/__init__.py` | Mounts every domain router on a single top-level `APIRouter`. |
| `routes/games.py` | R01–R07: games, alternatives, explanation, notes, stats. |
| `routes/curate.py` | R08–R13b: overrides, sessions, deactivate. |
| `routes/config.py` | R14–R19: config GET/PATCH, snapshots, export/import. |
| `routes/copy.py` | R20–R27: dry-run, start, pause/resume/abort, SSE status, history. |
| `routes/activity.py` | R28: activity log. |
| `routes/fs.py` | R29–R34: sandbox listing + allowed-roots grant API. |
| `routes/stubs.py` | R35–R36: setup check + updates check. |
| `routes/help.py` | R37–R38: help index + topic. |
| `routes/media.py` | R39: minimal proxy (P05 wires the real subsystem). |
| `schemas.py` | All request/response Pydantic models. `frozen=True, extra="forbid"` per project convention. |
| `jobs.py` | `JobManager`, `Job`, SSE event payloads. Bridges sync `run_copy` → async queue. |
| `fs.py` | Sandbox path-validation + grant-API persistence (the helpers; routes live in `routes/fs.py`). |
| `errors.py` | `ApiException` base + per-domain subclasses; `ApiErrorBody` wire model; FastAPI exception handler. |

Domain-split chosen up front (Karpathy 9 with full arithmetic): 40 routes × realistic average of ~17 lines per handler ≈ 680 lines, plus imports/decorators ≈ 750. A single file busts the 500-line hard cap (`coding-standards.md` § 7); split-on-Day-1 keeps every domain file under the 300-line **soft** cap. Worst-case file is `routes/copy.py` (8 routes including the SSE handler whose generator + terminal-event detection runs ~60–100 lines on its own); realistic ceiling ~250 lines. Boundaries match how the test suite is organised (`tests/api/test_routes_<domain>.py`). A `services.py`-with-thin-handlers alternative was considered and rejected: handlers ARE the service layer for ~half of these (simple GETs against `app.state.world`); a service shim would just be a forwarder.

The per-module `spec.md` ships at P04 close (moves from `docs/specs/P04-http-api.md` to `src/mame_curator/api/spec.md` per the App-Build "specs are for shipped modules" rule).

## Lifespan + `app.state` model

```python
class WorldState(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", arbitrary_types_allowed=True)

    config: AppConfig
    machines: Mapping[str, Machine]            # MappingProxyType wrapping the parser dict
    cloneof_map: Mapping[str, str]
    bios_chain: Mapping[str, BIOSChainEntry]
    ctx: FilterContext                         # FP05 B6 mappings — owner-mutable, treated read-only
    overrides: Overrides
    sessions: Sessions
    filter_result: FilterResult
    notes: Mapping[str, str]                   # data/notes.json contents
    allowed_roots: tuple[FsAllowedRoot, ...]   # composed allowlist; cached on world (§ Sandbox)
```

**Atomicity caveat.** `app.state.world` is swapped via single attribute assignment; under CPython's GIL this is atomic (no torn read possible). The project targets CPython 3.12+ only. A future no-GIL CPython (PEP 703 free-threaded build) would require either a `threading.Lock` on read or a `contextvars`-style swap; revisit at that time.

`lifespan` startup:

1. Load `config.yaml` from `--config` (or `./config.yaml`); parse via `AppConfig` Pydantic model. Raise `ConfigError` if missing or invalid; uvicorn bails before binding the port.
2. Run `parse_dat`, `parse_catver`, `parse_languages`, `parse_bestgames`, `parse_mature`, `parse_series`, `parse_listxml_cloneof`, `parse_listxml_disks`, `parse_listxml_bios_chain` against the configured paths. Wrap any `ParserError` into `ApiStartupError` with the failing path quoted via `repr()` per FP07 A5.
3. Load `overrides.yaml` and `sessions.yaml` via the existing loaders.
4. Load `data/notes.json` (default: `{}` if missing). One that is not a JSON object is renamed to `notes.json.unreadable-<UTC time>` and logged, and the app starts with no notes, so the next save cannot write over it (`api/notes.py`, mame-curator-1229).
5. Build `FilterContext` and run `run_filter` → `FilterResult`.
6. Construct `WorldState`; assign to `app.state.world`.
7. Initialize `app.state.job: JobManager`. (`JobManager` itself is created here but holds no job yet.)
8. Yield.

Shutdown:

1. If a job is running, signal cancel via `CopyController.cancel()` and wait up to 5 s for the worker thread to finish; force-detach if it doesn't.
2. Close the SSE event queue.

### Re-computation triggers

Any of the following swap `app.state.world` under a single `asyncio.Lock` guarding writes (reads are unlocked — `WorldState` is frozen, swap is atomic via Python attribute reassignment):

| Trigger | What re-runs |
|---|---|
| `PATCH /api/config` | Re-validate + atomic-write `config.yaml` → snapshot prior → re-build `FilterContext` (if filter-relevant fields changed) → re-run `run_filter` → swap `world`. |
| `POST /api/overrides`, `DELETE /api/overrides/{parent}` | Atomic-write `overrides.yaml` → snapshot prior → re-run `run_filter` → swap `world`. |
| `POST/DELETE /api/sessions[/{name}]`, `POST /api/sessions/_deactivate`, `POST /api/sessions/{name}/activate` | Atomic-write `sessions.yaml` → snapshot prior → re-run `run_filter` → swap `world`. |
| `PUT /api/games/{name}/notes` | Atomic-write `data/notes.json` → snapshot prior → swap `world` (filter unchanged). |
| `POST /api/config/snapshots/{id}/restore` | Read snapshot → atomic-write current files → re-build → swap `world`. |
| `POST /api/fs/allowed-roots`, `DELETE /api/fs/allowed-roots/{id}` | Atomic-write `config.yaml` (`fs.granted_roots`) → snapshot → swap `world` (filter unchanged). |

The write-lock is **per-app**, not per-resource; concurrent PATCHes serialize. Acceptable: writes are rare and short.

## Routes

Numbered for cross-reference from the test list (§ Tests). Every route returns the `errors.py` envelope shape on failure (§ Error envelope).

### Games + metadata

| # | Verb | Path | Returns |
|---|---|---|---|
| R01 | GET | `/api/games` | `GamesPage` — paginated list of `GameCard` (short_name, description, year, manufacturer, badges). Query params: `q`, `genre`, `publisher`, `year_min/max`, `page`, `page_size`, `only_contested`, `only_overridden`, `only_chd_missing`, `only_bios_missing`. |
| R02 | GET | `/api/games/{name}` | `GameDetail` — full `Machine` + reference signals (category, languages, bestgames tier, mature flag) + status badges + override-status. 404 if `name` not in DAT. |
| R03 | GET | `/api/games/{name}/alternatives` | `Alternatives` — parent + all clones in the same group, each as `GameCard`. 404 if unknown. |
| R04 | GET | `/api/games/{name}/explanation` | `Explanation` — `tuple[TiebreakerHit, ...]` from `explain_pick` for the game's group. 404 if game is solo (no contested group); 200 with empty `hits` if it was a solo winner. |
| R05 | GET | `/api/games/{name}/notes` | `Notes` — `{notes: str}`. 200 with empty string if no note set. |
| R06 | PUT | `/api/games/{name}/notes` | `Notes` — body `{notes: str}` (≤ 4 KiB). Persists; triggers `world` swap. |
| R07 | GET | `/api/stats` | `Stats` — counts by genre / decade / publisher (top-10) / driver-status / total-bytes (estimated from DAT `<rom size>` aggregation). |

### Overrides + sessions

| # | Verb | Path | Returns |
|---|---|---|---|
| R08 | POST | `/api/overrides` | `Overrides` — body `{parent: str, winner: str}`. Validates per `filter/spec.md` Phase C; appends advisory to response if validation warning (e.g. cross-group). |
| R09 | DELETE | `/api/overrides/{parent}` | `Overrides` — 404 if parent has no override. |
| R10 | GET | `/api/sessions` | `SessionsListing` — `{active: str \| null, sessions: dict[str, Session]}`. |
| R11 | POST | `/api/sessions` | `SessionsListing` — body `{name: str, session: Session}`. Upsert. |
| R12 | DELETE | `/api/sessions/{name}` | `SessionsListing`. 404 if unknown. Activating-session-deletion clears `active`. |
| R13 | POST | `/api/sessions/{name}/activate` | `SessionsListing`. Body `{}`. 404 if unknown name. |
| R13b | POST | `/api/sessions/_deactivate` | `SessionsListing`. Body `{}`. Sets `active = null`. Distinct route (not `/api/sessions/null/activate`) so a literal session named `"null"` can't collide with deactivation. |

### Config

| # | Verb | Path | Returns |
|---|---|---|---|
| R14 | GET | `/api/config` | `AppConfig` — current contents of `config.yaml`. |
| R15 | PATCH | `/api/config` | `AppConfig` — partial-update body; merge rules per § PATCH semantics. 422 with `fields` on validation failure. Response includes `restart_required: bool` (true if `server.*` changed). |
| R16 | GET | `/api/config/snapshots` | `SnapshotsListing` — list of `Snapshot{id, ts, files: tuple[str, ...]}` from `data/snapshots/`. |
| R17 | POST | `/api/config/snapshots/{id}/restore` | `AppConfig` — restores all files from the snapshot directory; re-runs filter. 404 if snapshot id missing. |
| R18 | POST | `/api/config/export` | `application/json` — bundle of `{config, overrides, sessions, notes}`. Streams; no temp file. |
| R19 | POST | `/api/config/import` | `AppConfig` — body is the export bundle; validates each file against its schema; atomically writes all four; snapshots the prior set under one timestamp; re-runs filter. 422 on any validation error (no partial import). |

### Copy

| # | Verb | Path | Returns |
|---|---|---|---|
| R20 | POST | `/api/copy/dry-run` | `DryRunReport` — body `CopyJobRequest` (see § Schemas). Runs `preflight` + simulated plan; returns counts (new / replace / skip) without touching disk. Synchronous; no job created. |
| R21 | POST | `/api/copy/start` | `JobAccepted{job_id}` — body `CopyJobRequest`. Spawns the worker thread; sets `app.state.job`. 409 if a job is already running. Playlist-conflict cancels (`conflict_strategy=CANCEL` with conflicts present) return `409` with `{code: "playlist_conflict_cancelled"}` synchronously and never reach the SSE stream. |
| R22 | POST | `/api/copy/pause` | `JobStatus`. 404 if no active job. |
| R23 | POST | `/api/copy/resume` | `JobStatus`. 404 if no active job. |
| R24 | POST | `/api/copy/abort` | `JobStatus`. Body `{recycle_partial: bool}`. 404 if no active job. |
| R25 | GET | `/api/copy/status` | SSE stream of `JobEvent`s; closes when the job terminates. A job that already finished is replayed from `job_started` to its terminal event (mame-curator-1111). 404 only when no job has run since startup. |
| R26 | GET | `/api/copy/history` | `HistoryListing` — paginated list of past jobs read from `data/copy-history/<id>/report.json`. Persistence is owned by `JobManager`: on every `job_finished` SSE event, the report is atomically written to `data/copy-history/<job_id>/report.json` via `model_dump_json(indent=2)`; the file IS the wire shape (§ JobManager). |
| R27 | GET | `/api/copy/history/{id}/report` | `CopyReport`. 404 if id unknown. |

### Activity

| # | Verb | Path | Returns |
|---|---|---|---|
| R28 | GET | `/api/activity` | `ActivityPage` — paginated `ActivityEvent` list from `data/activity.jsonl`. Filter params: `event_type`, `since`, `until`. Reads tailing the file with line-bounded paging; never loads the whole file. Missing file (no copy yet) returns `ActivityPage(items=(), page=1, total=0)` with status 200 — never 404 or 500. |

### Filesystem browser

| # | Verb | Path | Returns |
|---|---|---|---|
| R29 | GET | `/api/fs/list` | `FsListing` — query `path: str`. 403 if outside the allowlist (§ Sandbox). 404 if path doesn't exist. 400 if not a directory. |
| R30 | GET | `/api/fs/home` | `FsPath{path}` — user home via `Path.home()`. |
| R31 | GET | `/api/fs/roots` | `FsDriveRoots{roots: tuple[str, ...]}` — OS drive/mount roots (Linux: mounted drives, never `/`, since mame-curator-1170 — see `api/spec.md` § Filesystem sandbox; Windows: each drive letter via `os.listdrives()` on 3.12+, falling back to `string.ascii_uppercase`-probe on earlier patches). Used by Browse buttons to pick a starting node. **Distinct from the allowlist** — drive enumeration is informational; access is gated by `/api/fs/list`'s sandbox. |
| R32 | GET | `/api/fs/allowed-roots` | `FsAllowedRoots{roots: tuple[FsAllowedRoot, ...]}` — current allowlist: config-derived + granted, each annotated with `source: "config" \| "granted"`. |
| R33 | POST | `/api/fs/allowed-roots` | `FsAllowedRoots` — body `{path: str}`. Validates path exists + is a directory + is not already covered by an existing root; persists to `config.fs.granted_roots`. |
| R34 | DELETE | `/api/fs/allowed-roots/{root_id}` | `FsAllowedRoots`. 404 if root id unknown; 400 if attempting to delete a config-derived root (only granted roots are revocable). |

### Setup

| # | Verb | Path | Returns |
|---|---|---|---|
| R35 | GET | `/api/setup/check` | `SetupCheck` (§ Stub endpoints). Real fs probe; no wizard logic. |

### Updates

| # | Verb | Path | Returns |
|---|---|---|---|
| R36 | GET | `/api/updates/check` | `UpdatesCheck` (§ Stub endpoints). Hardcoded `latest_version: null`. |

### Help

| # | Verb | Path | Returns |
|---|---|---|---|
| R37 | GET | `/api/help/index` | `HelpIndex{topics: tuple[HelpTopic{slug, title}, ...]}`. Reads `docs/help/*.md` (or `[]` if directory absent — P07 ships content). |
| R38 | GET | `/api/help/{topic}` | `HelpContent{slug, title, html}`. Renders the markdown via `markdown-it-py`. 404 if slug unknown or path-traversal attempt detected. |

### Media

| # | Verb | Path | Returns |
|---|---|---|---|
| R39 | GET | `/media/{name}/{kind}` | `image/png` bytes. P04 ships a **minimal proxy without disk cache**: looks up the machine description, builds the libretro-thumbnails URL via a simple `quote(description) + ".png"` (P05 replaces with the full escape rules per design §6.3), `httpx.AsyncClient.get(url)`, streams the response. 404 on upstream 404; 502 on upstream error; 400 on unknown `{kind}`. P05 wires up the URL builder + sha256-keyed disk cache by replacing the handler body — same URL surface, no client breakage. |

**Total: 40 routes** (R01–R39 plus R13b). R39 ships a minimal pass-through proxy (no cache, no escape rules) so long-form roadmap step 12 ("Implement media proxy with disk cache") is honoured to the extent compatible with anti-jump rule 2 — disk cache is a P05 concern, the basic GET-and-return is not. Phase 5 step 6 ("wire the existing proxy route to the new helpers") then does what its name says.

## JobManager + SSE contract

### Class surface

```python
class JobManager:
    """Singleton manager for the in-flight copy job."""

    def __init__(self) -> None: ...

    @property
    def current(self) -> Job | None: ...

    async def start(self, plan: CopyPlan) -> Job:
        """Spawn the worker thread; raise JobAlreadyRunningError if one exists."""

    async def pause(self) -> JobStatus: ...
    async def resume(self) -> JobStatus: ...
    async def abort(self, *, recycle_partial: bool) -> JobStatus: ...

    def events(self) -> AsyncIterator[JobEvent]:
        """Return a fresh subscriber async-iterator. Each call gets its own
        bounded queue (multi-subscriber fan-out — see below). Iteration ends
        when the job terminates (job_finished or job_aborted is the last event
        the consumer sees, then StopAsyncIteration). Implementation is a
        plain async-generator hidden behind this sync entry point so the
        return type is a true AsyncIterator, not an awaitable returning one."""


@dataclass(frozen=True, slots=True)
class Job:
    id: str                                # ULID-ish: strftime + token_hex(4), matching copy/runner.py:45
    plan: CopyPlan
    started_at: datetime
    controller: CopyController             # P03's existing controller — pause/cancel pass through
    thread: threading.Thread               # the run_copy worker
    queue: asyncio.Queue[JobEvent]         # bounded; full-queue policy = drop-oldest
```

### SSE event types

`run_copy` (`src/mame_curator/copy/runner.py:62-66`) only exposes one hook: `on_progress: Callable[[str, int, int], None]`. Every event below has a documented source — either JobManager owns its emission directly, or it is **synthesized** from `on_progress` transitions / controller state at progress ticks. **No new callbacks are added to `run_copy`** (anti-jump rule 2 + § Out of scope last bullet).

Discriminated union via `event: Literal[...]`:

| Event | Payload | Source |
|---|---|---|
| `job_started` | `{job_id, files_total, bytes_total, started_at}` | JobManager, before spawning the worker thread. |
| `bios_warning` | `{name, kind}` (forwarded from `BIOSResolutionWarning`) | JobManager, **before** spawning the worker thread. JobManager calls `resolve_bios_dependencies(plan.winners, world.bios_chain)` itself first (already a public function in `copy/__init__.py`); replays each warning as an SSE event; then proceeds. This means BIOS warnings reach the UI before any file copy starts. **Type-narrowing note:** `world.bios_chain` is typed `Mapping[str, BIOSChainEntry]` here while `resolve_bios_dependencies(bios_chain: dict[str, BIOSChainEntry])` is narrower. JobManager passes through a one-line `dict(world.bios_chain)` at the call site; widening the function signature itself would be a `copy/` change and is out of scope. |
| `file_started` | `{short_name, bytes_total}` | Synthesized: emitted on the first `on_progress(short, bytes_done, bytes_total)` tick for a new `short_name`. JobManager keeps a `_seen_shorts: set[str]` and emits when `short ∉ _seen_shorts`. |
| `file_progress` | `{short_name, bytes_done, bytes_total}` | Direct: every `on_progress` tick. The runner enables chunked progress whenever `on_progress is not None` (`copy/runner.py:263`), so a normal copy emits ~one tick per 1 MiB chunk via `_chunked_copy` (`copy/executor.py:26-37`); dry-run (`runner.py:259-260`) and idempotent-skip (`runner.py:294-295`) paths emit a single end-of-file tick. JobManager wires itself as `on_progress` unconditionally — there is no API knob to disable chunked progress in P04. |
| `file_finished` | `{short_name, bytes, files_done}` | Synthesized: emitted when an `on_progress` tick has `bytes_done == bytes_total` for the current `short_name`. `files_done` is the job-wide count of finished files including this one, so a client reads it rather than tallying events (mame-curator-1103). Skipped and failed files tick `(0, 0)` and count too. (Both `runner.py:259` and `runner.py:295` end with this self-equal tick — see the explicit `on_progress(short, src.stat().st_size, src.stat().st_size)` calls — so this synthesis is well-defined.) |
| `paused` | `{at: datetime}` | Synthesized: at every `on_progress` tick, JobManager reads `controller.state` (existing public property on `CopyController`, lock-protected by the controller); emits `paused` on a `state != PAUSED` → `state == CopyControlState.PAUSED` transition. Polling at progress-tick frequency means resolution is "next file boundary" — matches `copy/spec.md` § "pause holds at file boundary." |
| `resumed` | `{at: datetime}` | Synthesized: same poll, `state == PAUSED` → `state != PAUSED` transition. |

**Superseded 2026-10-30 (mame-curator-1144):** `paused` and `resumed` are now emitted by `JobManager.pause` and `.resume`, not from a tick, because a worker held at a file boundary sends none. `src/mame_curator/api/spec.md` holds the current contract.
| `job_finished` | `{job_id, status: CopyReportStatus, report_path: str, report_saved: bool}` | JobManager, after worker thread joins cleanly with a `CopyReport`. JobManager additionally writes the report to `data/copy-history/<job_id>/report.json` per § Atomic-write protocol before emitting; `report_saved` is false when that write failed. |
| `job_aborted` | `{job_id, reason: str, recycled_count: int}` | JobManager, after `controller.cancel(...)` plus worker join. `recycled_count` from `CopyReport.recycled` length (the FP05 A1 contract). |

The event stream **always ends** with exactly one of `job_finished` / `job_aborted`. The SSE handler closes the response after the terminal event. Playlist-conflict cancels (per R21) return 409 synchronously and **never become SSE events** — JobManager isn't created.

### Sync-to-async bridge

The worker thread runs `run_copy(plan, on_progress=...)`; the on-progress callback is the only sync→async surface. JobManager wraps it into the synthesizer described in the table above:

```python
from datetime import UTC, datetime                # Python 3.11+; project targets 3.12+

from mame_curator.copy import CopyControlState    # already exported from copy/__init__.py


class _ProgressSynthesizer:
    """Owned by JobManager; converts on_progress ticks into JobEvents.

    Runs on the worker thread (call sites in copy/runner.py); pushes events to
    the loop thread via call_soon_threadsafe (see below).
    """
    def __init__(self, loop: AbstractEventLoop, queue: asyncio.Queue[JobEvent],
                 controller: CopyController, job_id: str) -> None:
        self._loop = loop
        self._queue = queue
        self._controller = controller
        self._job_id = job_id
        self._seen: set[str] = set()
        self._was_paused = False

    def __call__(self, short: str, bytes_done: int, bytes_total: int) -> None:
        # 1. file_started on first sighting.
        if short not in self._seen:
            self._seen.add(short)
            self._emit("file_started", {"short_name": short, "bytes_total": bytes_total})
        # 2. file_progress always (the consumer can ignore if uninteresting).
        self._emit("file_progress",
                   {"short_name": short, "bytes_done": bytes_done, "bytes_total": bytes_total},
                   droppable=True)
        # 3. file_finished on size-equals-total tick.
        if bytes_done == bytes_total:
            self._emit("file_finished", {"short_name": short, "bytes": bytes_total})
        # 4. paused/resumed on controller-state transition. Read of `state` is
        #    lock-protected inside CopyController; safe to call from the worker thread.
        is_paused = self._controller.state == CopyControlState.PAUSED
        if is_paused != self._was_paused:
            self._emit("paused" if is_paused else "resumed", {"at": datetime.now(UTC)})
            self._was_paused = is_paused

    def _emit(self, event: str, payload: dict, *, droppable: bool = False) -> None:
        ev = JobEvent(event=event, payload=payload, ts=datetime.now(UTC))
        if droppable:
            self._loop.call_soon_threadsafe(_offer_droppable, self._queue, ev)
        else:
            # Guaranteed-delivery: schedule a put-coroutine on the loop, fire-and-forget.
            self._loop.call_soon_threadsafe(asyncio.create_task, self._queue.put(ev))
```

**Why `call_soon_threadsafe(asyncio.create_task, queue.put(ev))` and not `run_coroutine_threadsafe`.** `run_coroutine_threadsafe` returns a `concurrent.futures.Future` that the worker would have to `.result()` to await — but `.result()` blocks the worker on the loop thread, which is wasteful for a fire-and-forget put on a bounded queue. `call_soon_threadsafe(asyncio.create_task, coro)` schedules the coroutine on the loop thread without blocking the worker. `asyncio.create_task` on the loop thread is safe (we are inside the loop's call-soon handler when it executes). The queue's `.put()` will await if the queue is full — but the bound is 1024 and only non-progress events go through this path, so it never blocks in practice.

The droppable path uses a synchronous helper `_offer_droppable(queue, event)` that calls `queue.put_nowait(event)` and on `QueueFull` discards the oldest `file_progress` from the queue's `_queue` deque (only `file_progress` is droppable; queue size 1024, sized for ~20 files of headroom at 50 events/file under no-subscriber backpressure).

### Multi-subscriber fan-out

The `JobManager.events()` async iterator is consumable by **multiple** simultaneous clients (e.g. two browser tabs watching the same job). Implementation: each `events()` call gets its own `asyncio.Queue` (subscriber-local); the JobManager holds a list of active subscribers and broadcasts each emitted event to all of them. Backpressure on slow subscribers: drop-oldest on subscriber-local queues independently. The original "main" queue exists only as the producer-side staging point.

### Pause / resume / cancel

- `pause()` calls `Job.controller.pause()` (existing FP05 B4 logic — race-safe re-check).
- `resume()` calls `Job.controller.resume()`.
- `abort()` calls `Job.controller.cancel(recycle_partial=...)` (existing FP05 A1 logic — recycle-on-cancel).
- The route handlers wait 50 ms (`asyncio.sleep(0.05)`) for the controller flag to take effect, then return `JobStatus`. FP09 Cluster R Open-Q2 narrowed the prior "up to 250 ms" wording to match implementation — the controller flag is set synchronously inside `pause()` / `resume()` / `cancel()` (under the lock), so the wait is purely defense-in-depth against a CPU-bound worker that hasn't yet hit a `wait_if_paused()` boundary; 50 ms is enough headroom for the worker thread to pick up the flag in normal cases without making the API noticeably laggy.

## Schemas

All schemas in `api/schemas.py`, `frozen=True, extra="forbid"`.

**Imports from `filter/types`** (anchored here to remove ambiguity for the implementer): `Overrides`, `Sessions`, `Session`, `FilterContext`, `FilterResult`, `TiebreakerHit`, `ContestedGroup`, `DroppedReason`. **Imports from `copy/types`**: `ConflictStrategy`, `AppendDecision`, `AppendDecisionKind`, `CopyOutcomeStatus`, `CopyReportStatus`, `CopyPlan`, `CopyReport`, `BIOSResolutionWarning`, `ActivityEvent`, `ActivityEventType`. **Imports from `parser`**: `Machine`, `BIOSChainEntry`. The `api/` schemas wrap these for wire shapes; they are not redefined here.

Conventions:

- IDs are `str` (ULID-ish); never bare ints.
- Timestamps are `datetime` with explicit `tzinfo=UTC`.
- Paths in responses are absolute strings (`str`, not `Path` — JSON-serializable). Inputs accept `str`; the handler converts via `Path(...).resolve(strict=False)` before validation.
- Numeric fields prefer `int` over `float` where exact (file sizes, byte counts); `float` only for ratios.

Key models (full list in `schemas.py`):

```python
class GameCard(BaseModel):
    short_name: str
    description: str
    year: int | None
    manufacturer: str | None
    publisher: str | None
    developer: str | None
    badges: tuple[Badge, ...]              # contested / overridden / chd_missing / bios_missing / has_notes


class Badge(StrEnum):
    CONTESTED = "contested"
    OVERRIDDEN = "overridden"
    CHD_MISSING = "chd_missing"
    BIOS_MISSING = "bios_missing"
    HAS_NOTES = "has_notes"


class GamesPage(BaseModel):
    items: tuple[GameCard, ...]
    page: int
    page_size: int
    total: int


class GameDetail(BaseModel):
    short_name: str
    machine: Machine                       # full P01 model
    category: str | None
    languages: tuple[str, ...]
    bestgames_tier: str | None
    mature: bool
    chd_required: bool
    badges: tuple[Badge, ...]
    override: str | None                   # if this group has an override, the chosen short_name
    parent: str                            # parent_of(short_name)


class Explanation(BaseModel):
    short_name: str
    parent: str
    candidates: tuple[str, ...]
    hits: tuple[TiebreakerHit, ...]


class JobAccepted(BaseModel):
    job_id: str


class JobStatus(BaseModel):
    job_id: str
    state: Literal["running", "paused", "terminating", "finished", "aborted"]
    started_at: datetime
    files_done: int
    files_total: int
    bytes_done: int
    bytes_total: int


class JobEvent(BaseModel):
    event: Literal[
        "job_started", "file_started", "file_progress", "file_finished",
        "paused", "resumed", "bios_warning", "job_finished", "job_aborted",
    ]
    payload: dict[str, Any]                # event-specific; full shapes documented in § SSE event types
    ts: datetime


class FsEntry(BaseModel):
    name: str
    path: str
    is_dir: bool
    size: int | None                       # None for directories
    mtime: datetime


class FsListing(BaseModel):
    path: str
    entries: tuple[FsEntry, ...]
    parent: str | None                     # null if at an allowlist root


class FsAllowedRoot(BaseModel):
    id: str                                # first 12 chars of sha256(resolved_absolute_path.encode("utf-8")); stable across restarts
    path: str
    source: Literal["config", "granted"]


class FsAllowedRoots(BaseModel):
    roots: tuple[FsAllowedRoot, ...]


class FsDriveRoots(BaseModel):
    roots: tuple[str, ...]                 # OS drive/mount roots; informational only


class CopyJobRequest(BaseModel):
    """Body for R20 dry-run + R21 start. Mirrors copy/types.CopyPlan inputs."""
    selected_names: tuple[str, ...]
    conflict_strategy: ConflictStrategy = ConflictStrategy.CANCEL  # from copy/types
    append_decisions: dict[str, AppendDecision] = Field(default_factory=dict)  # from copy/types

    # No `progress_chunk_bytes` field: `copy/runner.py` chunks at a fixed 1 MiB
    # internally (executor.py:26-37) whenever `on_progress is not None`, and
    # JobManager always wires the synthesizer. Adding a wire-level chunk-size
    # knob would require plumbing through run_copy + copy_one + _chunked_copy,
    # which is a copy/ change (anti-jump rule 2). If a real use case for tunable
    # chunking emerges, fold via a copy/ fix-pass first; do not pre-empt here.


class SessionUpsertRequest(BaseModel):
    """Body for R11 POST /api/sessions. The `name` is validated at the API layer
    (NOT in filter/sessions.py — filter/ has no opinion on names; the regex
    exists because the route surface uses `_deactivate` as a control name)."""
    name: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9_-]{0,63}$")
    session: Session                                               # from filter/types

    # Names violating the pattern → 422 with `code: "session_name_invalid"`.
    # YAML-loaded sessions are NOT re-validated against this regex on load
    # (filter/sessions.py keeps its existing key-non-empty rule per FP05 A2);
    # only the API write surface enforces the leading-character constraint.


class SetupCheck(BaseModel):
    config_present: bool
    paths: SetupPaths
    reference_files: SetupReferenceFiles


class SetupPaths(BaseModel):
    source_roms: SetupPathStatus
    source_dat: SetupPathStatus
    dest_roms: SetupPathStatus


class SetupPathStatus(BaseModel):
    path: str
    exists: bool
    readable: bool
    writable: bool                         # only meaningful for dest_roms; false for read-only paths
    dat_parses: bool | None = None         # only set on source_dat


class SetupReferenceFiles(BaseModel):
    catver: SetupReferenceStatus
    languages: SetupReferenceStatus
    bestgames: SetupReferenceStatus
    mature: SetupReferenceStatus
    series: SetupReferenceStatus
    listxml: SetupReferenceStatus


class SetupReferenceStatus(BaseModel):
    path: str
    exists: bool


class UpdatesCheck(BaseModel):
    app: AppUpdateInfo
    ini: tuple[Any, ...] = ()              # Element shape is P07's surface; P04 always returns ().


class AppUpdateInfo(BaseModel):
    current_version: str
    latest_version: str | None
    update_available: bool
```

`AppConfig` (full schema; subset of `config.example.yaml`) — see § AppConfig schema below.

### `AppConfig` schema

```python
class PathsConfig(BaseModel):
    source_roms: Path
    source_dat: Path
    dest_roms: Path
    retroarch_playlist: Path


class ServerConfig(BaseModel):
    host: str = "127.0.0.1"
    port: int = 8080
    open_browser_on_start: bool = True


class FsConfig(BaseModel):
    granted_roots: tuple[Path, ...] = ()


class MediaConfig(BaseModel):
    fetch_videos: bool = False
    cache_dir: Path = Path("./data/media-cache")


class UiConfig(BaseModel):
    theme: Literal["dark", "light", "double_dragon", "pacman", "sf2", "neogeo"] = "dark"
    custom_theme: str | None = None   # an imported theme's id; `theme` is then its base
    layout: Literal["masonry", "list", "covers", "grouped"] = "masonry"
    default_sort: Literal["name", "year", "manufacturer", "rating"] = "name"
    show_alternatives_indicator: bool = True
    cards_per_row_hint: Literal["auto", 4, 5, 6, 8] = "auto"


class UpdatesConfig(BaseModel):
    channel: Literal["stable", "dev"] = "stable"
    check_on_startup: bool = True
    ini_check_on_startup: bool = True


class AppConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    paths: PathsConfig
    server: ServerConfig = ServerConfig()
    filters: FilterConfig                  # the existing FilterConfig at filter/config.py:8 already covers BOTH the YAML `filters:` AND `picker:` sections; do NOT introduce a separate PickerConfig
    media: MediaConfig = MediaConfig()
    ui: UiConfig = UiConfig()
    updates: UpdatesConfig = UpdatesConfig()
    fs: FsConfig = FsConfig()
```

The YAML `picker:` section is parsed into the same `FilterConfig` model (per filter/spec.md § Public API and `filter/config.py:8-9` docstring "The `filters:` and `picker:` sections of config.yaml"). The wire payload mirrors YAML one-to-one: a request body with `picker.preferred_genres` lands in `FilterConfig.preferred_genres` because the YAML loader maps both sections into the same model. Treat `picker:` and `filters:` as wire-level aliases for the same Pydantic class — do NOT invent a Pydantic split inside `api/`.

## Filesystem sandbox + grant API

### Allowlist composition

At any moment the allowlist is:

```
allowed = {
    Path.home(),
    config.paths.source_roms,
    config.paths.source_dat.parent,
    config.paths.dest_roms,
    config.paths.retroarch_playlist.parent,
} | set(config.fs.granted_roots)
```

All entries are **resolved to absolute, symlink-followed canonical paths** (`Path.resolve(strict=False)`) at composition time. The composed allowlist is cached on `app.state.world` and recomputed whenever those config fields change.

### Path validation

Every `/api/fs/*` route that takes a `path` query parameter validates as follows (single helper `validate_fs_path` in `fs.py`):

1. Reject if `path` is empty or contains a NUL byte → 400.
2. `requested = Path(path).resolve(strict=False)` — symlinks resolved, `..` collapsed.
3. If no entry in the allowlist satisfies `requested.is_relative_to(root)` → 403 with body `{detail: "path outside allowlist", code: "fs_sandboxed"}`. The path is included in `detail` via `repr()` per FP06 B3.
4. If the route requires existence (`/api/fs/list`) and `requested.exists()` is False → 404.
5. If the route requires a directory (`/api/fs/list`) and `requested.is_dir()` is False → 400.

The validator is the **only** path-trust boundary. Once validated, handlers operate on `requested` directly.

### Grant API

`POST /api/fs/allowed-roots` body:

```python
class FsGrantRootRequest(BaseModel):
    path: str
```

Validation:

1. `path` resolves to an absolute existing directory → 400 if not.
2. `path` is not already covered by an existing allowlist entry (i.e. not `is_relative_to` any current root) → 409 with `{code: "fs_already_covered", existing_root: "..."}`.
3. Atomic-write `config.yaml` with the new root appended; snapshot prior; recompute `app.state.world`.

No "second-level" disk-root re-sandbox: the loopback bind + the user's own confirmation in the Settings UI are the trust boundary, and on Linux the disk-root check is a no-op anyway (`/` covers everything). If a future code path adds an alternate root source (network mount, etc.) and a hardening reason emerges, fold a second-level guard then.

`DELETE /api/fs/allowed-roots/{root_id}`:

1. Look up by `root_id` (a stable short-hash of the path; survives restarts).
2. 404 if unknown.
3. 400 if the root's `source == "config"` (not user-revocable; remove the corresponding `paths.*` config field instead).
4. Atomic-write + snapshot + recompute.

### Threat model

- **In-process traversal** (`../../etc/passwd`): blocked by `Path.resolve` + `is_relative_to`.
- **Symlink traversal** (a symlink inside `dest_roms` pointing to `/etc`): blocked because `Path.resolve(strict=False)` follows symlinks before the allowlist check.
- **TOCTOU between resolve and use**: not addressed — single-user local app, the user is the only writer. Documenting as accepted residual risk.
- **NUL byte injection**: blocked at step 1.
- **Network access via `/api/fs`**: bind is `127.0.0.1` by default; the loopback bind is the v1 trust boundary.

## PATCH `/api/config` semantics

### Request body

A partial `AppConfig`:

```python
class AppConfigPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    paths: PathsConfigPatch | None = None
    server: ServerConfigPatch | None = None
    filters: FilterConfigPatch | None = None     # carries both `filters:` and `picker:` fields (single class)
    media: MediaConfigPatch | None = None
    ui: UiConfigPatch | None = None
    updates: UpdatesConfigPatch | None = None
    fs: FsConfigPatch | None = None
```

Each `*Patch` mirrors the corresponding section with **every field optional**. There is no `PickerConfigPatch` for the same reason there is no `PickerConfig`: picker fields live on `FilterConfig(Patch)`. PATCH bodies carrying the alias `picker:` section are accepted via a `model_validator(mode="before")` that merges any `picker:` keys into `filters:` before validation; documented at the top of `schemas.py`.

### Merge rules

Applied recursively per (key, value) in the body:

| Source-side type | Behavior |
|---|---|
| Scalar (`int`, `bool`, `str`, `Path`, enum) | Replace. |
| `tuple[T, ...]` (lists in YAML) | Replace (not extend). Documented explicitly so callers don't assume merge. |
| Nested model (`PathsConfig`, `ServerConfig`, ...) | Recurse into the section: each section's own field merge follows the same rules. |
| `None` (field absent) | No change to the existing value. |

Validation: build the full merged `AppConfig`, run Pydantic validation. On failure → 422 with body:

```python
{
    "detail": "config validation failed",
    "code": "config_invalid",
    "fields": [
        {"loc": "paths.source_roms", "msg": "path does not exist", "type": "path_not_found"},
        ...
    ],
}
```

### Path-existence validation

`paths.source_roms`, `paths.source_dat`, `paths.dest_roms` and `paths.retroarch_playlist`'s parent must exist (resolved). `media.cache_dir` is created if absent (idempotent `mkdir(parents=True, exist_ok=True)`). `fs.granted_roots` entries: each must exist (failure → 422).

### Side effects on success

1. Snapshot prior `config.yaml` to `data/snapshots/<timestamp>/config.yaml` (atomic write — see § Atomic-write protocol).
2. Atomic-write new `config.yaml`.
3. If any field on `filters:` (or its alias `picker:`) changed: rebuild `FilterContext`, re-run `run_filter`.
4. Swap `app.state.world` under the write-lock.
5. Return `AppConfig` (the new full config) with `restart_required: true` if `server.host` or `server.port` changed.

### Atomic-write protocol

Every YAML / JSON write the API performs (`config.yaml`, `overrides.yaml`, `sessions.yaml`, `data/notes.json`, `data/snapshots/<ts>/*`, `data/copy-history/<id>/report.json`) follows the same protocol — same discipline as `copy_one` in `copy/spec.md` § "Atomic copy primitive":

1. `tmp = dst.with_suffix(dst.suffix + ".tmp")` (same directory as `dst` so rename is intra-FS).
2. Open `tmp` for write; write bytes; `f.flush()`; `os.fsync(f.fileno())`; close.
3. `os.replace(tmp, dst)`.
4. `os.fsync` on the parent-directory fd (`os.open(dst.parent, O_RDONLY) → fsync → close`) so the rename is durable on power loss.
5. On any exception in 2–4: `tmp.unlink(missing_ok=True)`; re-raise wrapped in the appropriate `ApiException` subclass.

A single helper `atomic_write_bytes(dst: Path, data: bytes)` lives in a shared module (FP05 C2 already extracted `atomic_write_text` for `cli/`; the API helper extends that pattern to bytes for JSON-export paths). The CLI helper and the API helper share the same primitive — pure refactor moment.

### What does NOT trigger a re-run

- `ui.*` changes (purely client-side hints).
- `media.fetch_videos` (nothing reads it; kept so existing files load).
- `updates.*` (consumed only by `updates/` in P07+).
- `server.*` (requires restart).
- `fs.granted_roots` swaps (filter unchanged; sandbox does change).

This is checked by an explicit `_filter_relevant_changed(old, new) -> bool` helper to keep the recompute decision auditable.

## Stub endpoints

### `GET /api/setup/check`

Real probe; no wizard logic. Implementation:

```python
def check_setup(world: WorldState) -> SetupCheck:
    return SetupCheck(
        config_present=True,                # by virtue of having reached this route
        paths=SetupPaths(
            source_roms=_probe_path(world.config.paths.source_roms, kind="dir"),
            source_dat=_probe_dat(world.config.paths.source_dat),
            dest_roms=_probe_path(world.config.paths.dest_roms, kind="dir", writable=True),
        ),
        reference_files=_probe_reference_files(world.config),
    )
```

`_probe_path` checks `exists`, `readable` (`os.access(R_OK)`), and conditionally `writable` (`os.access(W_OK)`). `_probe_dat` calls `parse_dat(world.config.paths.source_dat)` inside `try: parse_dat(path); return True except DATError: return False`. `_probe_reference_files` checks each of the six expected files against `world.config` paths (defaults: `data/<name>.ini`, `data/mame-listxml.xml`).

**Pre-config note.** R35 only ships under "config-loaded" startup; on a fresh install with no `config.yaml`, `_cmd_serve` exits with a friendly "no config.yaml — run the wizard via `setup/`" message and the API never starts. Pre-config probing (does the user even have a DAT?) is P08's concern via Stage-1 bootstrap, not R35. P08 may either reuse the same probe helpers in a no-server context or stand up the API in a "wizard mode" that admits R35 without world-state — that's a P08 design call, not P04's.

No P08 wizard state machine is touched. The return shape is final; P08 fills in the **wizard** routes (`/api/setup/install`, `/api/setup/state`) without changing R35.

### `GET /api/updates/check`

Hardcoded:

```python
def check_updates() -> UpdatesCheck:
    return UpdatesCheck(
        app=AppUpdateInfo(
            current_version=__version__,
            latest_version=None,
            update_available=False,
        ),
        ini=(),
    )
```

No GitHub API call. P07 replaces the body with the real check; the response shape is final.

## Help routes

`GET /api/help/index` reads `docs/help/*.md` (fixed path relative to the package install). Each file's first H1 (`# Title`) becomes the `title`; the slug is the filename stem (`docs/help/quickstart.md` → `slug="quickstart"`). If `docs/help/` is absent (P07 hasn't shipped content yet), returns `{topics: ()}` — no error.

`GET /api/help/{topic}`:

1. Validate `topic` matches `^[a-z0-9_-]{1,64}$`. 404 if not.
2. Compose `path = (docs_help_dir / f"{topic}.md").resolve()`.
3. Verify `path.is_relative_to(docs_help_dir.resolve())` — defense in depth against any future regex relaxation. 404 if not.
4. Read; render via `markdown-it-py` (already a transitive dep via FastAPI's docs); strip `<script>` tags via the markdown-it `html: false` default.
5. Return `HelpContent`.

Markdown content itself is P07 territory; P04 ships routes against an empty `docs/help/`.

## Media proxy (basic)

`GET /media/{name}/{kind}` ships a **minimal pass-through proxy** in P04. Implementation:

1. `{kind}` MUST be one of `boxart`, `title`, `snap`, `video`. Otherwise 400 (`code: "media_kind_invalid"`).
2. Look up `description = app.state.world.machines[name].description`. If `name` not in DAT → 404 (`code: "game_not_found"`, distinct from upstream-404).
3. Build URL via the simplest correct rule for P04: `f"https://raw.githubusercontent.com/libretro-thumbnails/MAME/master/{KIND_FOLDER[kind]}/{quote(description)}.png"`. Where `KIND_FOLDER = {"boxart": "Named_Boxarts", "title": "Named_Titles", "snap": "Named_Snaps", "video": "Named_Videos"}`. **No libretro escape rules** — that's P05's contract per design §6.3 and `media/spec.md` (to ship in P05).
4. `await httpx.AsyncClient.get(url, timeout=10.0)`; stream the response body.
5. Upstream 404 → `MediaUpstreamNotFoundError` (404, `code: "media_upstream_not_found"`).
6. Upstream non-200 / network error → `MediaUpstreamError` (502, `code: "media_upstream_error"`).
7. **No disk cache** — every request hits upstream. P05 wires `fetch_with_cache` into the same handler; P06's frontend sees the same URL surface and benefits from caching transparently when P05 lands.

This minimal form satisfies long-form roadmap step 12 ("Implement media proxy `GET /media/{name}/{kind}` with disk cache") to the extent compatible with anti-jump rule 2: the proxy ships, the cache defers to its owning module. The route exists from P04 close, P06 hard-codes the URL pattern, P05's wiring step is a body swap.

## Error envelope + handling

### Envelope

Every non-2xx response uses:

```python
class ApiErrorBody(BaseModel):
    detail: str                            # human-readable, single line, paths repr-quoted
    code: str                              # machine-readable; stable across versions
    fields: tuple[FieldError, ...] = ()    # populated for validation errors only


class FieldError(BaseModel):
    loc: str                               # dotted path: "paths.source_roms"
    msg: str
    type: str                              # Pydantic-style error type
```

### Exception hierarchy

```python
class ApiException(Exception):
    """Base; raised by handlers, caught by the global exception_handler, rendered as ApiErrorBody."""
    code: ClassVar[str]
    status_code: ClassVar[int]
    def __init__(self, detail: str, *, fields: tuple[FieldError, ...] = ()) -> None: ...

class ConfigError(ApiException): code = "config_invalid"; status_code = 422
class FsSandboxError(ApiException): code = "fs_sandboxed"; status_code = 403
class FsAlreadyCoveredError(ApiException): code = "fs_already_covered"; status_code = 409
class JobAlreadyRunningError(ApiException): code = "job_already_running"; status_code = 409
class JobNotFoundError(ApiException): code = "job_not_found"; status_code = 404
class PlaylistConflictCancelledError(ApiException): code = "playlist_conflict_cancelled"; status_code = 409
class SnapshotNotFoundError(ApiException): code = "snapshot_not_found"; status_code = 404
class GameNotFoundError(ApiException): code = "game_not_found"; status_code = 404
class SessionNameInvalidError(ApiException): code = "session_name_invalid"; status_code = 422
class HelpTopicNotFoundError(ApiException): code = "help_topic_not_found"; status_code = 404
class MediaUpstreamError(ApiException): code = "media_upstream_error"; status_code = 502
class MediaUpstreamNotFoundError(ApiException): code = "media_upstream_not_found"; status_code = 404
```

A single `app.exception_handler(ApiException)` formats the response body as `ApiErrorBody`. Library-layer typed errors (`ParserError`, `FilterError`, `CopyError`) are caught at route boundaries and re-raised as the closest `ApiException` subclass (same discipline as `cli/spec.md` § "Errors the CLI catches but never raises").

The naming distinction is deliberate: `ApiException` is the throwable, `ApiErrorBody` is the wire shape.

**No bare exception leaks**: a top-level `app.exception_handler(Exception)` catches anything else, returns 500 with `{detail: "internal error", code: "internal", fields: ()}`, logs the exception with traceback. The detail message NEVER includes the raw exception string (avoid information leak).

### Path interpolation

Every `detail` that includes a user-controlled string (paths, names, slugs) interpolates via `f"...{value!r}..."` per FP06 B3 / FP07 A4 / FP08 A1. Tests assert no literal LF survives in error responses (continuation of the FP06–FP08 pattern).

## CLI integration

New subcommand `serve` in `cli/__init__.py`:

```python
sub_serve = sub.add_parser("serve", help="Run the HTTP API server.")
sub_serve.add_argument("--host", default=None, help="Bind address (overrides config).")
sub_serve.add_argument("--port", type=int, default=None, help="Bind port (overrides config).")
sub_serve.add_argument("--config", type=Path, default=Path("config.yaml"), help="Config file path.")
sub_serve.add_argument("--no-open-browser", action="store_true", help="Skip auto-opening the browser.")
sub_serve.set_defaults(func=_cmd_serve)
```

`_cmd_serve` reads config, applies `--host`/`--port` overrides, calls `uvicorn.run(create_app(config), ...)`. Exit codes:

- **`130` on every non-error path** — not `0`. **Superseded 2026-05 by FP28 D1; `cli/spec.md` § "Exit codes" is canonical for `serve`'s exit status** (P04 owns the HTTP contract, not the process's exit code). This spec originally specified `0` on clean lifespan shutdown, on the reasoning that a graceful Ctrl-C is normal termination. FP28 D1 then measured the behaviour: uvicorn catches Ctrl-C internally and returns normally, so a healthy server the user stopped reaches the end of `_cmd_serve` indistinguishably from a clean shutdown. Reporting `0` would claim a graceful exit the CLI cannot observe, and a signal-driven stop is the only way a long-running server ends today.
- `1` on startup failure: port-bind error (`OSError`, or `OverflowError` for a resolved port outside 0-65535) → friendly message; `ConfigError` → surfaced per `cli/spec.md` § Error-messages contract.

`cli/spec.md` § "Subcommand inventory" records `serve` as shipped, and its § "Exit codes" carries the `130`-on-every-non-error-path rule above.

## Security

| Layer | Choice | Rationale |
|---|---|---|
| Bind | `127.0.0.1` default; `--host` override for advanced users | Single-user local tool; loopback eliminates network exposure. |
| Auth | None | Single-user local; loopback bind is the trust boundary. |
| CORS | No CORS headers are sent | Production is same-origin. The Vite dev server proxies, so it needs none. |
| Cross-site requests | `OriginGuard` middleware refuses a foreign `Host` or `Origin` with 403 `cross_site_blocked` | A hostile page in the user's browser is the risk. Rules: `api/spec.md` § Cross-site guard. |
| Path traversal | `Path.resolve` + `is_relative_to` allowlist | § Sandbox. |
| Job concurrency | Singleton with 409 on double-start | Eliminates whole class of race bugs; one user, one copy. |
| Error info leak | `detail` never includes raw exception text on 500 | Avoid leaking implementation details. |
| Markdown HTML | `markdown-it-py` `html: false` | Renders no inline HTML; XSS surface zero. |

These are **explicit v1 choices**, not gaps. A `docs/decisions/0004-api-security-model.md` ADR will record them at P04 close.

## Acceptance criteria

- [ ] All 59 tests in § Tests pass.
- [ ] Coverage on `api/` ≥ 80%.
- [ ] OpenAPI docs render at `/docs` and `/redoc`; every route shape matches `schemas.py`.
- [ ] SSE endpoint streams progress events to a `httpx.AsyncClient` consumer; the test asserts a complete `job_started → file_started* file_progress* file_finished* job_finished` sequence on a 3-file fixture plan.
- [ ] No global mutable state outside FastAPI lifespan-scoped objects (verified by grep gate: no module-level `app = FastAPI()`; only `create_app()` factories).
- [ ] No public function exceeds 50 lines (project rule).
- [ ] All five gates green: pytest, ruff check, ruff format --check, mypy, bandit.
- [x] `cli/spec.md` updated to flip `serve` to `shipped`; § Exit codes carries `serve`'s exit-code rule (`130` on every non-error path, per FP28 D1 — not the `0` carve-out this spec originally proposed).
- [ ] `parser/`, `filter/`, `copy/` specs unchanged (no enlargement of earlier modules; anti-jump rule 2). **Audit step:** `git diff P03-complete..HEAD -- src/mame_curator/{parser,filter,copy}/spec.md` is empty — verified by a `pre-commit` hook addition or a one-line CI step in this phase, not just a promise.

## Out of scope

- **Libretro escape rules, lazy fetch, sha256-keyed disk cache** — full P05 surface. R39 ships a minimal pass-through proxy (no cache, naive URL builder using `urllib.parse.quote`) so the route is real; P05 swaps the handler body to use the proper escape rules + cache.
- **Updates GitHub-API integration, INI version manifest fetch, app self-update flow** — P07; R36 hardcoded here.
- **Setup wizard state machine, reference-data downloads, Stage 2 in-browser flow** — P08; R35 is a real probe but no `/api/setup/install` or `/api/setup/state` ships in P04.
- **Help markdown content** — P07; routes ship against an empty `docs/help/`.
- **Frontend code** — P06.
- **Multi-job concurrency** — singleton by design; revisit only if a use case emerges (it won't for a single-user local app).
- **Authentication / authorization** — explicitly out per § Security; ADR will document.
- **Telemetry** — hard non-goal per design §3; CI grep gate from P07 onward.
- **Re-architecting `copy/runner.py` to be async** — anti-jump rule 2; bridge via `to_thread` + queue.

## Tests to write first (TDD)

Long-form roadmap Phase 4 step 2 lists 15 named tests plus one meta-instruction ("one TestClient test per route shape"). The 15 names are **binding** — every one appears below verbatim. The meta-instruction expands into 40 per-route shape tests; total below.

### Long-form behavioral tests (15 — names verbatim from roadmap Phase 4 step 2)

| # | Name | What it pins |
|---|---|---|
| L01 | `test_sse_copy_progress_streams_events` | `httpx.AsyncClient` consumer reads `job_started → file_started* → file_progress* → file_finished* → job_finished` for a 3-file fixture plan. **Fixture must be a non-dry-run, non-idempotent plan** so chunked progress fires (real source files ≥ 2 MiB so `_chunked_copy` emits ≥2 ticks per file); otherwise `file_progress*` matches zero and the test would pass vacuously. |
| L02 | `test_overrides_post_persists_to_yaml` | POST `/api/overrides` writes to `overrides.yaml`; subsequent GET reflects the change; snapshot directory contains the prior file. |
| L03 | `test_sessions_crud` | Create + read + activate + delete round-trip via the four session routes (R10–R13 + R13b). |
| L04 | `test_notes_round_trip` | PUT `/api/games/{name}/notes` then GET returns same body; persists across `app.state.world` swap. |
| L05 | `test_explanation_returns_chain` | `/api/games/{name}/explanation` for a contested-group winner returns `hits` matching `explain_pick(...)` directly; for a solo winner returns `hits=()`. |
| L06 | `test_stats_aggregations` | `/api/stats` against a 30-machine fixture returns counts that match a hand-counted ground-truth dict (genre / decade / publisher / driver-status). |
| L07 | `test_config_patch_validates` | PATCH with `{paths: {source_roms: "/nonexistent"}}` → 422 with `fields[0].loc == "paths.source_roms"` and `type == "path_not_found"`. |
| L08 | `test_config_snapshots_round_trip` | PATCH creates `data/snapshots/<ts>/`; POST restore replays the snapshot; subsequent GET `/api/games` reflects the pre-PATCH world. |
| L09 | `test_config_export_import_round_trip` | POST `/api/config/export` → JSON bundle; reset fixture → POST `/api/config/import` with the bundle → winners list byte-equal to original. |
| L10 | `test_pause_resume_abort_copy` | start → pause → SSE emits `paused` → assert the next non-`paused`/`file_progress` event is `resumed` (not `file_started`); resume → copy resumes; abort with `recycle_partial=True` → terminal `job_aborted` with `recycled_count > 0`. Event-driven, not timing-driven. |
| L11 | `test_activity_log_paginated` | `data/activity.jsonl` with 50 events; GET `/api/activity?page=1&page_size=10` returns 10 events; `?event_type=copy_finished` filters; `?since=<ts>` cursor works. Missing-file case asserts empty page. |
| L12 | `test_fs_list_sandboxed` | `/api/fs/list?path=/etc/passwd` → 403 `fs_sandboxed`; `?path=../../etc/passwd` (same after resolve) → 403; symlink-into-`/etc` inside an allowed root → 403 (resolve follows symlinks before allowlist check). |
| L13 | `test_fs_roots_per_platform` | `monkeypatch.setattr(os, "name", ...)`: Linux → `roots == ("/",)`; Windows → `roots ⊇ ("C:\\",)`. Distinct from R32 allowlist. |
| L14 | `test_help_index_renders` | Fixture `docs/help/quickstart.md` with H1 "Quickstart" → R37 returns `{topics: [{slug: "quickstart", title: "Quickstart"}]}`; R38 `/api/help/quickstart` returns rendered HTML containing the markdown body. |
| L15 | `test_paths_in_responses_are_safe` | Across every error path that interpolates user input: assert no literal LF in error body's `detail` (string with control char triggers `repr()` quoting per FP06 B3). |

### Per-route shape tests (40)

For each route R01–R39 plus R13b (§ Routes), a single `test_route_<id>_shape` test using `fastapi.testclient.TestClient`:

1. Status code matches the documented success / error path.
2. Response body validates against the documented schema.
3. For 4xx/5xx responses: error envelope shape (`{detail, code, fields}`).

Shape tests assert plumbing; behavioral semantics belong in L01–L15. Where a route has both success and error shapes, ship one happy-path test plus one error-path test under the same R##-shape name (two assertions, one test).

### Additional sandbox tests (3)

| # | Name | What it pins |
|---|---|---|
| S01 | `test_fs_list_allowed_within_home` | `/api/fs/list?path=$HOME` → 200 with entries. |
| S02 | `test_fs_grant_root_then_list` | POST `/api/fs/allowed-roots {path: "/tmp/test_fixture"}` → subsequent `/api/fs/list?path=/tmp/test_fixture` returns 200. |
| S03 | `test_fs_revoke_config_root_rejected` | DELETE `/api/fs/allowed-roots/{config_root_id}` → 400 (config-derived roots not user-revocable). |

### Property test (1)

| # | Name | What it pins |
|---|---|---|
| P01 | `test_filter_recompute_idempotent_under_no_op_patch` | Hypothesis: PATCH `/api/config` with `{}` → 200 + `app.state.world.filter_result` is the same Python object (identity check, not equality — confirms no spurious recompute). |

**Total: 15 + 40 + 3 + 1 = 59 tests.** (Roadmap scaffold count was 16 named + "one per route"; per-route count expanded to 40 plus three sandbox-grant cases not in the original list.)

Each test starts as failing (pytest `xfail` → red). Implementation step ticks them green one at a time per the App-Build TDD discipline.

---

**Spec-review checklist** (Step 1 self-review per the brainstorming skill, before cold-eyes dispatch):

- [ ] No `TBD` / `TODO` placeholders.
- [ ] No section contradicts another.
- [ ] Every route in § Routes appears in § Tests.
- [ ] Every Pydantic model named in § Routes is defined in § Schemas.
- [ ] Every error code referenced in § Routes is defined in § Error envelope.
- [ ] § Out of scope explicitly names every later-phase concern referenced earlier.
- [ ] Every Karpathy 9 simpler-path call is documented (six-file layout, single-job singleton, sync runner unchanged).
