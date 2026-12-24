# copy/ spec

## Contract

Given a Phase-2 `FilterResult` (winner short names), a source ROM directory, and a destination directory, this module:

1. Resolves the **transitive BIOS chain** for every winner by walking the official MAME `-listxml`'s `romof` references, keeping only machines the listxml flags `isbios="yes"`.
2. **Pre-flights** the plan (source-side existence, destination writability, free-space estimate, existing-playlist detection).
3. **Atomically copies** every winner's `.zip` plus the deduplicated BIOS-set `.zip`s from source to destination. Already-copied files (size + mtime match) are skipped (idempotency).
4. Writes a **RetroArch v6+ JSON `mame.lpl` playlist** with one entry per winner, at `plan.playlist_file` (§ CopyPlan; mame-curator-1104).
5. Resolves **playlist conflicts** (append vs overwrite vs cancel; a per-game version replace when the caller asks for one; project-internal recycle-bin retention).
6. Emits a **frozen `CopyReport`** Pydantic model and **appends one or more `ActivityEvent` lines** to `<data_dir>/activity.jsonl`, where `data_dir` is `run_copy`'s keyword argument (default `data/`). The API passes the config's data dir, `config_path.parent / "data"`, and the same `data_dir` roots the recycle bin (mame-curator-1105). A dry run appends none.
7. Streams progress via callback at file boundaries; supports **pause / resume / cancel** between files. Every planned file ends with one tick where `bytes_done == bytes_total` — a skipped or failed file reports `(short, 0, 0)` — so a consumer counting those ticks reaches the plan's total (mame-curator-1103).

The CLI surface is `mame-curator copy --dry-run` (preview, no writes) and `mame-curator copy --apply` (execute).

This module depends on `parser/` (DAT + listxml) and `filter/` (FilterResult). It must NOT import from `api/`, `media/`, or any later-phase module per the project's anti-jump rule.

## Source of BIOS-chain relationships

The Pleasuredome ROM-set DAT strips both `romof` and `cloneof` (verified empirically — see `parser/spec.md` "Edge cases handled"). Phase 3 sources BIOS-chain relationships from the **official MAME `-listxml`**, the same artefact P02 already consumes for `cloneof_map` and `chd_required` (ADR-0002, ADR-0003).

A new helper `parse_listxml_bios_chain(path) -> dict[str, BIOSChainEntry]` in `parser/listxml.py` returns an entry for **every** `<machine>` in the listxml:

```python
class BIOSChainEntry(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    romof: str | None = None                      # parent ROM-of relation (often == cloneof but not always)
    biossets: tuple[str, ...] = ()                # <biosset name="..."> children — BIOS option names, NOT romsets
    is_bios: bool = False                         # <machine isbios="yes">
```

**`biossets` names options inside one BIOS romset** (`euro`, `japan`, `unibios10` inside `neogeo.zip`), not files. Resolution never treats them as short names. The field stays for display and diagnostics only.

**Every machine gets an entry**, so a name absent from the chain is absent from the listxml. An earlier version recorded only machines with a `romof` or a `<biosset>`, which made a plain winner such as `sf2` look missing (mame-curator-1109).

**Membership in the chain is not a BIOS signal.** A game needs a BIOS exactly when `resolve_bios_dependencies([short], bios_chain)` returns a non-empty set. `api/routes/games.py` binds to this: `Badge.BIOS_MISSING` is set exactly when that predicate holds for the game's own short name, and `only_bios_missing=True` keeps exactly the games carrying that badge. Both previously tested membership, which the every-machine rule makes true for every game.

Since mame-curator-1118 the chain is a field of `parse_listxml`'s single pass (`parse_listxml(...).bios_chain`), which owns the `lxml.iterparse` + fast-iter pattern; this helper calls it.

## BIOS chain resolution

```python
def resolve_bios_dependencies(
    winners: Iterable[str],
    bios_chain: dict[str, BIOSChainEntry],
) -> tuple[frozenset[str], tuple[BIOSResolutionWarning, ...]]:
    """Return (set of BIOS short-names to copy, warnings)."""
```

Algorithm:

1. Initialize `to_visit = deque(winners)`, `bios: set[str] = set()`, `seen: set[str] = set()`.
2. While `to_visit`:
   1. Pop `name`. If `name in seen`: continue. Add to `seen`.
   2. Look up `entry = bios_chain.get(name)`. If absent and `name` is a winner: emit `BIOSResolutionWarning(name=name, kind="missing_from_listxml")` (a winner not in listxml is a configuration mismatch, not fatal — we still copy the winner zip; design decision: warn loudly, do not crash). A name reached through `romof` emits no warning. Either way, continue without adding `name` to `bios`: it cannot be confirmed as a BIOS. So `test_resolve_silently_handles_transitive_missing_intermediary` keeps its no-warning assertion and its `"missingY" in bios` assertion inverts.
   3. If `entry.is_bios` and `name not in winners`: add `name` to `bios`.
   4. If `entry.romof`: push `entry.romof` to `to_visit`.
3. Return `frozenset(bios)`, sorted-tuple of warnings (canonical order: by name).

**Only BIOS machines are copied as dependencies.** The walk follows `romof` through parents that are not BIOS, so a clone of a Neo Geo game still reaches `neogeo`. A parent that is not a BIOS is not copied: in a non-merged set each clone's zip already holds its parent's ROMs. Example: `pacman` (romof `puckman`) resolves to no BIOS; `mslug` (romof `neogeo`, `isbios="yes"`) resolves to `{neogeo}`. Decided by the user 2026-09-26 (mame-curator-1109).

**Out of scope: device ROMs** (`<device_ref>`, `isdevice="yes"`). They are not walked, and a set that stores them as separate zips will not have them copied.

**Cycle safety** is provided by the `seen` set checked at pop time. Self-references (`romof = self.name`, which appears in some MAME entries for slot-machine bios markers) are caught on the second pop without further enqueue — no separate `entry.romof != name` guard is needed; the same `seen` check handles every cycle shape uniformly.

**The winner set itself is NOT included in the BIOS set** — this function returns only the *additional* dependencies. `run_copy` constructs the full copy plan as `winners | bios`.

## Atomic copy primitive

```python
def copy_one(
    src: Path,
    dst: Path,
    *,
    short_name: str,
    role: Literal["winner", "bios"],
    progress: Callable[[int, int], None] | None = None,
) -> CopyOutcome:
    """Atomically copy `src` to `dst`, preserving mtime and reporting per-chunk progress."""
```

`short_name` and `role` are required keyword arguments; they're carried into the returned `CopyOutcome` so the runner can build the `CopyReport` without re-deriving them. Both arguments are part of the public API surface — changing them is a breaking change.

Algorithm:

1. If `dst.exists()` and `dst.stat().st_size == src.stat().st_size` and the two modification times differ by at most 2 seconds, or by an hour give or take 2 seconds: return `CopyOutcome(status=SKIPPED_IDEMPOTENT, src=src, dst=dst, bytes=0)`. (Idempotency contract — design § 6.4 "re-running with no changes is a no-op".) FAT and exFAT keep times in 2-second steps, and a daylight-saving change moves a FAT time by an hour; a tighter test re-copied every game on such a drive each run (mame-curator-1230). `preflight` uses this same test.
2. Create a uniquely named tmp, `<dst name>.<random>.tmp`, so two runs into one folder never share one (mame-curator-1230). Tmp file lives **in the same directory** as the destination so `os.replace` is atomic on the same filesystem (per the Python atomic-write idiom; cross-FS replaces are not atomic).
3. Copy `src` to the tmp in 1 MiB chunks, then `shutil.copystat` — preserves mtime + permissions.
4. `os.replace(tmp, dst)` — atomic rename. The destination is either the old file or the new file; never a half-written file.
5. On any exception during steps 3–4: `tmp.unlink(missing_ok=True)`. An `OSError` becomes a `CopyExecutionError` with the `OSError` chained; its `path` is `src` when opening or reading the source failed, and `dst` for any other failure.
6. Any other exception, `KeyboardInterrupt` included: same cleanup, then it propagates unchanged.
7. Return `CopyOutcome(status=SUCCEEDED, src=src, dst=dst, bytes=src.stat().st_size)`.

The tmp file's bytes are fsynced before the rename. A filesystem that does not support fsync (`EINVAL`, `ENOTSUP`) is not an error; any other fsync error fails the copy (mame-curator-1230).

`progress` callback is invoked once per ~1 MiB chunk via a chunked copy (not `shutil.copyfileobj`'s default block; tune for large `.zip` files). If `None`, no callback. Callback signature: `(bytes_done: int, bytes_total: int) -> None`. Exactly one call has `bytes_done == bytes_total`; an empty file, or one whose size changed after it was measured, gets it as a last call.

**A killed run leaves its tmp behind.** Before copying, `run_copy` deletes each file in `dest_dir` named as step 2 names one and untouched for a day, by the later of its modification and change times, so another run's copy in progress stays. A dry run deletes none. A failure here is logged and the copy goes on.

**No CRC verification** — design § 6.4's "matching CRC" wording is shorthand for "matching size + mtime"; CRCing 50 GB on every re-run is unaffordable. Users can opt into CRC verification post-v1 (out of scope here).

## Preflight

```python
def preflight(plan: CopyPlan) -> PreflightResult:
    """Validate the plan against the source and destination filesystems."""
```

Checks (all non-fatal — accumulate into `PreflightResult`; the caller decides whether to proceed). `preflight` never raises: a file it cannot read counts as missing, or as not already copied (mame-curator-1275):

| Check | Lands in `PreflightResult.` |
|---|---|
| Each `<short>.zip` exists in `plan.source_dir` | `missing_source: tuple[str, ...]` |
| `plan.dest_dir` exists or can be created, and a file can really be written there (the nearest existing folder gets a uniquely named file created and removed; mame-curator-1153) | `dest_writable: bool` |
| Sum of the source-zip sizes of winners and BIOS not already at dest (by `copy_one`'s step-1 test) ≤ free space at dest, measured at its nearest existing folder | `free_space_gap_bytes: int \| None` (positive = sufficient; negative = shortfall; `None` = could not be measured, mame-curator-1275) |
| `plan.playlist_file` exists | `existing_playlist: bool` |
| Each existing dest zip's size+mtime matches source (idempotency hit count) | `already_copied: tuple[str, ...]` |

A preflight finding is **not** an error, and stops neither `--dry-run` nor `--apply`. `run_copy` uses `existing_playlist` and `already_copied` to settle a `CANCEL` (§ Playlist conflict resolution) and ignores the rest; the API's dry run shows them all.

**A source file that cannot be read** (an I/O error, no permission) fails on its own in `run_copy`, naming the file, and the run goes on. A source that is not there is `SKIPPED_MISSING_SOURCE`.

## RetroArch `.lpl` writer

```python
def write_lpl(
    playlist_path: Path,
    entries: Iterable[PlaylistEntry],
    *,
    kept: Iterable[Any] = (),
    base: Mapping[str, Any] | None = None,
) -> None:
    """Write a RetroArch v6+ JSON playlist atomically."""
```

Format (per [Libretro docs — "Playlists and Thumbnails"](https://docs.libretro.com/guides/roms-playlists-thumbnails/) and the JSON schema introduced in RetroArch 1.7.5 / pull #7959):

```json
{
  "version": "1.5",
  "default_core_path": "",
  "default_core_name": "",
  "label_display_mode": 0,
  "right_thumbnail_mode": 0,
  "left_thumbnail_mode": 0,
  "sort_mode": 0,
  "items": [
    {
      "path": "/abs/path/to/dest/sf2ce.zip",
      "label": "Street Fighter II' - Champion Edition (World 920313)",
      "core_path": "DETECT",
      "core_name": "DETECT",
      "crc32": "00000000|crc",
      "db_name": "MAME.lpl"
    }
  ]
}
```

Constraints (these are testable assertions; `test_lpl_format_matches_retroarch_spec` enforces them):

- File MUST be UTF-8 with no BOM.
- Top-level keys MUST appear in the exact order listed above (RetroArch parsers since 1.7.5 are tolerant, but earlier releases — and some derivative tools — are key-order-sensitive; see [libretro/RetroArch#8439](https://github.com/libretro/RetroArch/issues/8439)).
- Indented with 2 spaces. JSON-stdlib's `json.dump(..., indent=2)` is sufficient.
- `path` is an absolute path on the host filesystem (`plan.dest_dir.resolve() / f"{short}.zip"`). RetroArch resolves these literally; a relative path breaks "Add Content".
- `label` is `Machine.description` verbatim — no escaping beyond JSON's own (`json.dump` handles `&`, `'`, `:`, `"`, control chars). UTF-8 multi-byte sequences (e.g. Japanese descriptions) are passed through; `ensure_ascii=False`.
- `crc32`: `"00000000|crc"` placeholder. Computing real CRCs is out of scope (cost > benefit; RetroArch can run with `00000000|crc` and resolves matches by filename anyway). When a real CRC is desired, set `crc32` to `"<hex8>|crc"` (lower-case hex). Future enhancement.
- `core_path` / `core_name` are `"DETECT"` placeholders so RetroArch falls back to its core scan. Hard-coding a path traps users on a specific RetroArch install.
- `db_name` is `"MAME.lpl"` — the canonical MAME database name shipped with libretro-database. Tells RetroArch which thumbnail subdirectory to consult.

The writer routes through **`_atomic.atomic_write_text`** (FP20-B): unique tmp name via `tempfile.NamedTemporaryFile` (collision-proof under concurrent writers vs the legacy `.tmp` suffix), `os.replace` for the atomic rename, fsync of the file fd before close, best-effort `fsync(parent_dir_fd)` after the replace (suppresses `OSError` for Windows / tmpfs per `allowlist-007`), and tmp cleanup on any exception. A half-written playlist would break RetroArch on next launch; the helper guarantees the destination is either the prior file or the new file — never a torn intermediate. Rule-of-Three honoured (third call site after `cli/__init__.py` and `copy/recyclebin.py`).

### Which winners become entries

`run_copy` includes a winner in `mame.lpl` only when its `.zip` is **present at the destination** after the run:

| `CopyOutcome.status` | In `mame.lpl`? | Why |
|---|---|---|
| `SUCCEEDED` | Yes | Just-written; dst exists. |
| `SKIPPED_IDEMPOTENT` | Yes | Already at dst with matching size+mtime. |
| `SKIPPED_EXISTING_VERSION` | No | KEEP_EXISTING was chosen; the **existing** entry stays in the playlist (carried over unchanged); the new winner's `dst` was never written. |
| `SKIPPED_MISSING_SOURCE` | Only under `OVERWRITE`, when an older copy is at `dst` | Source `.zip` was missing; nothing copied. |
| `FAILED` | Only under `OVERWRITE`, when an older copy is at `dst` | Copy raised; an older file at `dst` is left whole. |

**`OVERWRITE` drops the old playlist**, so a winner that did not arrive but has an older copy at `dst` is listed, and playable.

**An `OVERWRITE` run that brought no game changes nothing** (mame-curator-1298): when no winner is `SUCCEEDED` or `SKIPPED_IDEMPOTENT`, as with the source drive unplugged, the playlist is not written, no old file is recycled, the report is `PARTIAL_FAILURE` and a warning says that no game was copied. This holds even when older copies are at the destination. BIOS files that did arrive stay.

**What APPEND and CANCEL keep.** Each entry of the existing playlist is written back exactly as read, its core, CRC and other fields included, and so are the playlist's own top-level settings. An entry that names no file, or is not an object, is kept too. A winner already listed keeps its old entry, and only a winner with none gets a new one. An old entry is dropped only when an APPEND replacement for it arrived (`CopyReport.overwritten`; mame-curator-1230).

**Which entry names a game.** The one whose `path` leads to the copied file. A name differing only in case matches when both are the same file, as on a drive that ignores case. An entry with the game's file name in another folder is kept as it is while that file exists, since it may be another set opened with another core, and the winner gets an entry of its own. When that file is gone, as after the ROM folder moved, and no entry leads to the copied file, the first such entry has its `path` pointed at the copied file and keeps its other fields. A path that cannot be checked (unreadable, or relative) counts as existing.

**When the playlist is read.** APPEND reads it before the copy starts, to refuse one it cannot read. APPEND and CANCEL read it again just before the write, so a change made during a long copy is kept; one that can no longer be read raises `PlaylistError` and keeps its bytes. If it is gone by then, APPEND rebuilds it from the first read. When the file is still there and nothing would change, it is not written.

(Pre-FP02, `SKIPPED_MISSING_SOURCE` outcomes were included by accident — their `dst` was the would-be path, never created. Filtering to the two "present at dst" statuses is the v1 contract.)

### `read_lpl` input scope

`read_lpl(playlist_path) -> list[dict[str, str]]` reads an existing playlist's entries, leaving out any that is not an object or whose `path` is not a string. `read_lpl_document` returns the whole playlist, every entry as it is; the copy uses it to write a playlist back. **Only RetroArch v1.5+ JSON-format playlists are supported, plain or in RetroArch's compressed RZIP form** (version 2 zstd, version 1 zlib; mame-curator-1174). A malformed RZIP file raises `PlaylistError("failed to parse playlist")`; so does one declaring more than 256 MiB or a chunk size of 0, or a chunk inflating past the header's chunk size (mame-curator-1225, mame-curator-1273). `write_lpl` always writes plain JSON, which RetroArch reads either way. The legacy 6-line format (deprecated since RetroArch 1.7.5; see libretro/RetroArch#7959 / #8439) is **out of scope for v1** — a pre-1.7.5 playlist at the destination raises `PlaylistError("failed to parse playlist")`. `run_copy` lets it propagate before writing anything, the activity log included, so the playlist keeps its bytes (mame-curator-1152). `OVERWRITE` never reads the playlist; `CANCEL` first reads it to decide whether a re-run is a no-op, and an unreadable one is not. Users on legacy installs should run RetroArch's built-in conversion (Settings → Playlists → Refresh Playlist) before using this tool. (Post-v1: a legacy-format reader could ship as a feature flag.)

## Playlist conflict resolution

When `plan.playlist_file` exists at preflight time, the caller (CLI or API) chooses one of three modes via `plan.conflict_strategy: ConflictStrategy`:

| Strategy | Behaviour |
|---|---|
| `APPEND` | Add entries for the winners the existing playlist lacks; per-entry conflicts (below) resolved per `plan.append_decisions: dict[str, AppendDecision]` |
| `OVERWRITE` | Discard existing playlist entirely; if `plan.delete_existing_zips=True`, every existing dest `.zip` (`.zip` in any case) the plan does not name is moved to the recycle bin once the new playlist is written. When the recycle bin is on another drive with too little free space for them all, none is moved and the report warns (mame-curator-1275). A planned file that failed or had no source keeps its old copy, which may be a BIOS the copied games need (mame-curator-1274). One that cannot be moved stays and becomes a report warning. A file counts as planned by name or by being the same file, since a FAT or exFAT drive may list it under an old entry's spelling (mame-curator-1137); new entries written |
| `CANCEL` | `run_copy` returns `CopyReport.status = CANCELLED_PLAYLIST_CONFLICT`; no writes; no recycling. The exception is a no-op re-run, which goes ahead: every winner is already at dest (`already_copied`) and every entry of the existing playlist names a winner; an entry that names no file does not. It drops nothing from the playlist (§ What APPEND and CANCEL keep). A re-run with fewer winners is not a no-op (mame-curator-1230). The API's `check_playlist_conflict` applies the same test before the worker starts. |

For `APPEND`, each new winner is checked against the existing entries (matched by `path` basename, i.e. short-name + `.zip`):

| Existing? | Same short-name? | Default action |
|---|---|---|
| No | n/a | Add new entry |
| Yes | Yes (e.g. `sf2.zip` already present, winner is `sf2.zip`) | Skip when already current (`copy_one` returns `SKIPPED_IDEMPOTENT`; listed in the report's `skipped`), else copy over it. The old playlist entry stays |
| Yes | No (existing is `sf2.zip`, winner is `sf2ce.zip` — different short-name within same parent group) | Look up `plan.append_decisions[winner_short]`; with no decision, both entries stay. The decision carries a `kind` (`KEEP_EXISTING` / `REPLACE` / `REPLACE_AND_RECYCLE`) and, for the two replace kinds, the short-name being replaced. |

`AppendDecision` shape (FP02 widened from a `StrEnum` to a Pydantic model so the caller specifies *which* existing entry is replaced — the prior heuristic broke on multi-conflict sessions):

```python
class AppendDecisionKind(StrEnum):
    KEEP_EXISTING = "KEEP_EXISTING"
    REPLACE = "REPLACE"
    REPLACE_AND_RECYCLE = "REPLACE_AND_RECYCLE"

class AppendDecision(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    kind: AppendDecisionKind
    replaces: str | None = None        # short-name of replaced entry; required for REPLACE / REPLACE_AND_RECYCLE
```

Semantics:

- `KEEP_EXISTING` — winner is recorded in `CopyReport.skipped` with status `SKIPPED_EXISTING_VERSION`; not copied; existing playlist entry untouched. `replaces` is ignored.
- `REPLACE` — winner is copied (atomic); old playlist entry (matched by `replaces`) is replaced with new; **old `.zip` stays on disk untouched** (per design § 6.4 — explicit confirmation is required to delete). `replaces` is required.
- `REPLACE_AND_RECYCLE` — winner is copied (atomic); **only once it is at dst** (copied, or already current) is the old playlist entry (matched by `replaces`) replaced and the old `.zip` (`<replaces>.zip`) moved; a failed copy leaves both (mame-curator-1230). The move waits until the new playlist is written, and a cancelled run makes none (mame-curator-1274). The old `.zip` is moved to `data/recycle/<session_id>/<old-short>.zip`; recycled file recorded in `CopyReport.recycled` and one `file_recycled` activity event is emitted. `replaces` is required. An old `.zip` that cannot be moved, for any reason including a refused recycle lock, stays where it is and becomes a report warning; the winner is still copied (mame-curator-1192). When the recycle bin is on another drive with too little free space for all the replaced games, none is moved and the report warns.

A `replaces` naming a winner or BIOS of the same plan replaces nothing: that file and its entry stay, and the report warns.

**No caller detects same-game conflicts.** Knowing that `sf2ce` is a version of a listed `sf2` needs the cloneof map, which the runner does not carry, and neither the CLI nor the app works it out. So an `APPEND` of `sf2ce` to a playlist holding `sf2` keeps both entries. `append_decisions` stays as the runner's input: the CLI passes none, and the API passes on what a request holds.

The runner trusts presence in `append_decisions` as the conflict signal: when `short` is a key in the map, the runner applies the chosen decision (using `replaces` to identify the old entry; no heuristic search). When `short` is absent, the runner adds the winner alongside existing entries.

## Recycle bin

Project-internal recycle bin at `data/recycle/`. **Not** the OS recycle bin (no `send2trash` dependency — keeps the cross-platform footprint zero, and the design's 30-day retention contract is project-owned, not OS-owned).

Layout — one subdirectory per **copy session**, keyed by the session_id (which embeds the timestamp + a random suffix). Different sessions never collide; multiple files recycled in the same session share the directory:

```
data/recycle/
├── 20260430T142305Z-deadbeef/
│   ├── sf2.zip
│   ├── sf2.zip.manifest.json    # FP21-D: per-file manifest
│   ├── kof94.zip
│   └── kof94.zip.manifest.json
└── 20260501T091244Z-cafef00d/
    └── ...
```

Each recycled file gets its own `<basename>.manifest.json` (FP21-D). The
payload is `{"recycled_at": "...", "reason": "REPLACE_AND_RECYCLE",
"session_id": "...", "original_path": "..."}`.

(Pre-FP02, dirnames were the timestamp alone. Two sessions recycling within the same second collided on the directory and the second session's `manifest.json` overwrote the first's. Session-keyed dirnames make cross-session collisions impossible — see ROADMAP § FP02. Pre-FP21-D, the per-dir `manifest.json` was overwritten when multiple files from the same session were recycled — per-file naming fixes that.)

Public functions:

```python
def recycle_file(
    path: Path,
    *,
    reason: str,
    session_id: str,
    recycle_root: Path = Path("data/recycle"),
) -> Path:
    """Move `path` into data/recycle/<session_id>/, return the new location."""

def purge_recycle(
    *,
    older_than: timedelta = timedelta(days=30),
    recycle_root: Path = Path("data/recycle"),
) -> tuple[int, int]:
    """Delete recycle subdirectories older than the threshold. Return (dirs_purged, bytes_freed)."""
```

`recycle_file` MUST be atomic on the same filesystem (same `os.replace` discipline as `copy_one`). On a cross-filesystem move (e.g. dest is on USB, project is on internal), it falls back to `shutil.move` which is `copy + unlink`; a crash mid-move on cross-FS leaves the source file intact — that's the right failure mode (no data loss).

**One recycle at a time per session.** `recycle_file` holds `<recycle_root>/<session_id>.lock` (created with `O_EXCL`) for the whole move, so two calls in one session cannot pick the same target. A caller finding the lock held waits. The holder writes a random token into the lock, and every 10 seconds while it works writes one more byte through its own open file, so a long move (a large file to another drive) keeps the lock changing; it never writes to a lock it did not make. On release it deletes the lock only if the lock still starts with its token (mame-curator-1201). A waiter takes a lock to belong to a crashed process when it has itself watched the lock (`lstat`: inode, size, modification time) stay the same for 60 seconds. Its own clock counts, in steps of at most 1 second per look, so neither a share's clock nor a suspend can age a live lock. A lock found already old still takes 60 seconds of watching. To delete a stale lock the waiter first creates `<session_id>.lock.reclaim` with `O_EXCL`, then checks the lock is still the one it watched; so two waiters cannot both reclaim, and none deletes a lock that changed (mame-curator-1201). A stale lock, or a `.reclaim` guard, that stops the delete for 5 seconds raises `RecycleError` naming that file (mame-curator-1193). A wait that lasts 600 seconds, counted the same way, raises `RecycleError` naming the lock, even when its holder is alive: a move stuck on a dead share would otherwise keep it for ever. Every retry sleeps first, so the wait never spins (mame-curator-1201). On Windows only, a refused open of the lock (a delete still pending) is retried for up to 5 seconds before the `PermissionError` is raised.

The accompanying `<basename>.manifest.json` write is routed through `_atomic.atomic_write_text` (FP20-B): tmp+rename+fsync+cleanup so a crash mid-write leaves either the prior manifest or no manifest at all — never a half-written record. **FP21-D ordering:** the manifest is written **before** the source file is moved; a failure during the manifest write therefore leaves the source untouched (no rollback path needed). If the manifest write succeeds and the move then fails, the just-written manifest is unlinked so the recycle directory doesn't accumulate metadata for files that aren't there. A move across drives copies and then deletes the source; when that delete fails, the copy left in the recycle folder is removed, and if it cannot be, `RecycleError.recycled_orphan` names it (mame-curator-1230). The pre-FP21-D move-then-write-then-rollback envelope (FP25-C) is superseded by this ordering — under any single-step failure, the source file is intact at its original location.

`purge_recycle` decides eligibility from the latest `recycled_at` across the dir's manifests (FP21-F); legacy single-`manifest.json` layouts are also read so a recycle tree written before the FP21-D upgrade purges correctly. Falls back to directory mtime when no readable manifest is present. A `recycled_at` with no time zone is read as UTC (mame-curator-1230).

`purge_recycle` runs only on explicit user opt-in, with the CLI's `mame-curator copy --purge-recycle`; the API has no route for it. It is NOT automatic — the design's 30-day retention is a *minimum*; users can keep recycle indefinitely.

Each `recycle_file` call appends one `file_recycled` event to `data/activity.jsonl`; each `purge_recycle` call appends one `recycle_purged` event.

## Pause / resume / cancel

The pause/resume/cancel state machine is exposed via a `CopyController` object (one per copy session) so the CLI's `--apply` mode can drive it from a signal handler and the API's SSE endpoint can drive it from request handlers.

```python
class CopyControlState(StrEnum):
    RUNNING = "RUNNING"
    PAUSED = "PAUSED"
    CANCELLING = "CANCELLING"

class CopyController:
    def __init__(self) -> None:
        self._state = CopyControlState.RUNNING
        self._resume_event = threading.Event()
        self._resume_event.set()                  # not paused

    def pause(self) -> None: ...                  # transition RUNNING -> PAUSED
    def resume(self) -> None: ...                 # transition PAUSED -> RUNNING; sets _resume_event
    def cancel(self, *, recycle_partial: bool) -> None: ...
    def wait_if_paused(self) -> None: ...         # called by run_copy between files
    def should_cancel(self) -> bool: ...
```

Contract (testable per `test_pause_holds_at_file_boundary`, `test_cancel_with_keep_partial`):

- **Pause holds at file boundary.** `run_copy` calls `controller.wait_if_paused()` *before* starting each `copy_one` call — never mid-file. A pause issued during a file-in-flight waits for the current file to finish, then halts. This matches design § 6.4 and the long-form roadmap test name.
- **Resume continues from the next file.** No state is rebuilt; `run_copy` simply un-blocks on the threading.Event and proceeds to the next entry in its iteration order.
- **Cancel transitions to `CANCELLING`** which `run_copy` checks via `controller.should_cancel()` after each `copy_one` (and inside `wait_if_paused`). On cancel:
  - `recycle_partial=False` (default): copies completed so far stay; `run_copy` returns `CopyReport.status = CANCELLED`; no recycling.
  - `recycle_partial=True`: every successfully-copied file from the current session is moved to recycle (via `recycle_file(reason="CANCELLED_RECYCLE_PARTIAL")`); report records the recycled set; one `copy_aborted` activity event with `details.recycled_count = N`. A file that cannot be moved stays at the destination, stays in `succeeded`, and becomes a report warning (mame-curator-1230). So does a file whose copy overwrote a file of the same name already at the destination (one not skipped as current): that file is already gone, and the old playlist may name it (mame-curator-1285). When the recycle bin is on another drive with too little free space for all of them, none is moved and the report warns.
- **How the run ends is decided once, by reading the cancel after the last file** (mame-curator-1274). A cancel after that point does not stop the run. A run not cancelled writes its playlist first and recycles old files after, so a failed write leaves the old playlist naming files still there. A cancelled run writes no playlist and moves no old file, so its report's `overwritten` is empty.
- **No mid-file cancellation** — design constraint. A `KeyboardInterrupt` mid-`copy_one` is the only way to stop in-flight; the `.tmp` is cleaned up but the rest of the session is left in whatever state it reached.
- **Threading discipline** — `CopyController` is thread-safe via the `threading.Event`. Concurrent `pause()` and `resume()` calls collapse to "last call wins" by design. `cancel()` is sticky — it cannot be undone (a sticky `_cancel_flag: bool` set once and never cleared). So is its recycle request: a later `cancel()` without `recycle_partial` does not turn it off (mame-curator-1274).

## Activity log

Append-only newline-delimited JSON at `data/activity.jsonl`. Every line is one `ActivityEvent`:

```python
class ActivityEvent(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    timestamp: datetime                            # ISO-8601 UTC, microsecond precision; serialized with `.isoformat()`
    event_type: ActivityEventType                  # see enum below
    summary: str                                   # one-line human-readable
    session_id: str                                # timestamp-prefixed random suffix; second-resolution sortable; shared across events from one copy run
    details: ActivityDetails                       # tagged-union by event_type
```

`ActivityEventType` enum (closed; adding new variants is a major version bump per the no-backwards-compat-shims-pre-v1 rule):

| Variant | When emitted | `details` shape |
|---|---|---|
| `copy_started` | `run_copy` enters; a dry run logs neither its start nor its end | `CopyStartedDetails(plan_summary: PlanSummary, conflict_strategy: ConflictStrategy)` |
| `copy_finished` | `run_copy` returns successfully | `CopyFinishedDetails(report_summary: ReportSummary)` |
| `copy_aborted` | `run_copy` cancelled or failed, or an unexpected exception stopped it (`reason="ERROR"`, summary `copy stopped because of an error: <first line>`) | `CopyAbortedDetails(reason: str, recycled_count: int)` |
| `override_set` | `filter/` Phase C applies an override (emitted by Phase 2; included here so the schema is unified) | `OverrideSetDetails(parent: str, winner: str)` |
| `session_activated` | `filter/` Phase D activates a session | `SessionActivatedDetails(session_name: str)` |
| `ini_refreshed` | `updates/` re-fetches an INI (Phase 7) | `IniRefreshedDetails(ini_name: str, sha256_old: str, sha256_new: str)` |
| `app_updated` | `updates/` self-update completes (Phase 7) | `AppUpdatedDetails(version_old: str, version_new: str)` |
| `file_recycled` | `recycle_file` completes | `FileRecycledDetails(path: str, reason: str)` |
| `recycle_purged` | `purge_recycle` completes | `RecyclePurgedDetails(dirs_purged: int, bytes_freed: int)` |
| `review_state` | P14 per-game review state changes (emitter in `api/` routes; included here so the schema is unified) | `ReviewStateDetails(short_name: str, state: str, previous: str)` — `state`/`previous` are plain `str` (not `ReviewStateValue`) so the log records the literal transition including the sentinel `"pending"`, which the storage enum excludes |

Each `details` shape is itself a frozen Pydantic model with `extra="forbid"`. The `ActivityEvent` Pydantic discriminator is `event_type`; `details` is a `Annotated[Union[...], Discriminator("event_type")]`.

Writer:

```python
def append_activity(event: ActivityEvent, log_path: Path = Path("data/activity.jsonl")) -> None:
    """Append one event line. Atomic at the per-line level via O_APPEND + single os.write."""
```

Implementation (FP20-B + FP25-B): bypass Python's `BufferedWriter` (8 KiB default buffer would split logical writes > 4 KiB into multiple syscalls and break the POSIX claim for large events). Use `os.open(log_path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)` + an `os.write(fd, line_bytes)` loop that retries on short writes. POSIX guarantees a single `write()` syscall on an `O_APPEND` fd is atomic regardless of size on local filesystems, so concurrent appenders never interleave bytes — even when a `copy_started` event with a long `plan_summary` exceeds the legacy `PIPE_BUF` (4 KiB Linux) limit. Local kernels under CPython virtually never short-write a regular file (CPython auto-retries on EINTR and the page cache absorbs the full buffer in one go); the loop is defensive against the spec-permitted edge case so a user edit never lands as a truncated, unparsable JSON line. Windows appends by a seek and then a write, so a process-wide lock lets one thread write at a time; two processes appending at once are not covered there. **Atomicity + best-effort durability:** after the write loop completes, an `os.fsync` is issued and any resulting `OSError` is suppressed because tmpfs and some networked/container filesystems reject fsync. Power-cut durability is defense-in-depth, not a hard contract — a power loss between the page-cache write and the disk flush may still lose the most recent record(s). **Typed errors:** `os.open`, `os.write`, and parent-`mkdir` failures wrap in `ActivityLogError` (a `CopyError` subclass) so the CLI/API boundary still catches them — see § Errors below for the full enumeration.

Reader (for the future Activity API in Phase 4):

```python
def read_activity(log_path: Path = Path("data/activity.jsonl")) -> Iterator[ActivityEvent]:
    """Stream events newest-first via reverse-line iteration. Tolerates corrupt lines (logs warning, skips); a line that is not UTF-8 is one of them."""
```

## CopyReport

Returned from `run_copy`. This module keeps no copy of it on disk; the API stores finished reports (`api/spec.md`).

```python
class CopyOutcomeStatus(StrEnum):
    SUCCEEDED = "SUCCEEDED"
    SKIPPED_IDEMPOTENT = "SKIPPED_IDEMPOTENT"        # already at dest with matching size+mtime
    SKIPPED_MISSING_SOURCE = "SKIPPED_MISSING_SOURCE"
    SKIPPED_EXISTING_VERSION = "SKIPPED_EXISTING_VERSION"  # APPEND + KEEP_EXISTING
    FAILED = "FAILED"

class CopyOutcome(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    short_name: str
    role: Literal["winner", "bios"]
    status: CopyOutcomeStatus
    src: Path
    dst: Path
    bytes: int = 0
    error: str | None = None                          # set when status == FAILED

class CopyReportStatus(StrEnum):
    OK = "OK"
    CANCELLED = "CANCELLED"
    CANCELLED_PLAYLIST_CONFLICT = "CANCELLED_PLAYLIST_CONFLICT"
    PARTIAL_FAILURE = "PARTIAL_FAILURE"               # a file failed, or an OVERWRITE run brought no game
    ERROR = "ERROR"                                   # an unexpected exception stopped the run part-way (§ Errors)

class CopyReport(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    session_id: str                                   # timestamp-prefixed random suffix; second-resolution sortable; matches the activity log's session_id
    started_at: datetime
    finished_at: datetime
    status: CopyReportStatus
    plan_summary: PlanSummary                         # winners count, BIOS count, conflict strategy, dirs
    succeeded: tuple[CopyOutcome, ...]
    skipped: tuple[CopyOutcome, ...]
    failed: tuple[CopyOutcome, ...]
    overwritten: tuple[OverwriteRecord, ...]          # APPEND + REPLACE; existing entry replaced
    recycled: tuple[RecycleRecord, ...]               # files moved to data/recycle/
    bios_included: tuple[str, ...]                    # transitive BIOS set (sorted)
    chd_missing: tuple[str, ...]                      # winners flagged CHD-required by parser; copied but unplayable
    bytes_copied: int
    warnings: tuple[str, ...]                         # BIOS names the listxml lacks, files that could not be recycled or replaced, no game copied, an unwritten activity entry
```

**Completeness invariant** (testable per `test_copy_report_completeness`): every entry of `plan.winners | bios_set` appears in exactly one of `succeeded`, `skipped`, or `failed`. The lists are disjoint and their union covers the plan. Two exceptions: an `ERROR` report lists only the files finished before the crash, and a cancelled report (`CANCELLED`, `CANCELLED_PLAYLIST_CONFLICT`) only the files reached, less those a `recycle_partial` cancel moved, which are in `recycled`.

**Sorting**: every tuple is sorted in canonical order (`short_name` for outcomes, `path` for recycle records, the replaced short name for overwrite records) for byte-identical determinism; the `ERROR` report too, which also carries `chd_missing` (mame-curator-1230).

## CopyPlan

The input to `run_copy`:

`ConflictStrategy` and `AppendDecision` are defined under § "Playlist conflict resolution" above. `CopyPlan` references both:

```python
class CopyPlan(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    winners: tuple[str, ...]                          # from FilterResult.winners (post-session-slice); a repeat is dropped
    machines: dict[str, Machine]                      # for description -> .lpl label
    bios_chain: dict[str, BIOSChainEntry]             # from parse_listxml(...).bios_chain
    chd_required: frozenset[str]                      # from parse_listxml(...).disks
    source_dir: Path
    dest_dir: Path
    playlist_path: Path | None = None                 # the API passes paths.retroarch_playlist
    conflict_strategy: ConflictStrategy
    append_decisions: dict[str, AppendDecision]       # one entry per cross-version conflict; key = winner short, value = (kind, replaces)
    delete_existing_zips: bool = False                # only meaningful with OVERWRITE
    dry_run: bool = False
```

**`plan.playlist_file`** is `playlist_path` when set, else `dest_dir / "mame.lpl"`. `run_copy` writes the playlist there, the APPEND reader and `preflight` read it there, and the API's CANCEL pre-check (`check_playlist_conflict`) tests it there. The API sets `playlist_path` from `paths.retroarch_playlist`; the CLI leaves it unset (mame-curator-1104). Entry `path`s stay absolute, so the playlist need not share a folder with the ROMs.

**A short name is one plain file name.** Empty, `.`, `..`, or one holding `/`, `\`, `:` or NUL could reach outside `source_dir` or `dest_dir`, so `copy/paths.py` refuses it where a zip path is built. It also refuses `*?"<>|` and the Windows device names (`con`, `prn`, `aux`, `nul`, `conin$`, `conout$`, `com0`–`com9`, `lpt0`–`lpt9` and `com`/`lpt` with a superscript 1 to 3, in any case, and also with an extension or trailing spaces, such as `con.x`), which Windows cannot hold as file names; no MAME 0.287 machine has one (mame-curator-1225). `run_copy` reports such a winner or BIOS as `FAILED`, naming the folders rather than a path, and goes on. A `replaces` that fails the check recycles nothing and adds a warning. `preflight` counts such a winner as `missing_source` and leaves it out of the size total. The names come from a DAT, a listxml or a saved filter report, so this holds for the CLI and the API alike.

**Multiple winners targeting the same `replaces` is undefined.** The runner records one `OverwriteRecord` per decision (so duplicates surface in the report), and the old file is moved once. A caller must keep each `replaces` unique within `append_decisions`.

A `CopyPlan` is constructed by the CLI from parsed config + a `FilterResult`, or by the API from a request body. `run_copy` validates the plan via `preflight()` before doing any work.

## Errors

`CopyError(Exception)` base. Subclasses:

- `PlaylistError` — the existing playlist is missing, unreadable or not a playlist; write failure.
- `RecycleError` — recycle move failed (filesystem readonly, permission denied), or the manifest write failed and the rollback was attempted (FP25-C).
- `CopyExecutionError` — an `OSError` from `copy_one`, naming the file that failed (§ Atomic copy primitive, step 5).
- `UnsafeShortNameError` — a name that is not one plain file name (§ CopyPlan). `run_copy` turns it into a `FAILED` outcome or a warning.
- `ActivityLogError` — `os.open` / `os.write` / parent-`mkdir` failure inside `append_activity` (FP25-B + FP26-B). Wraps the originating `OSError` via `__cause__`.

**An unexpected exception** (anything that is not handled into an outcome or a warning) after `copy_started` is recorded, then propagates unchanged (mame-curator-1157). `run_copy` appends one `copy_aborted` event for the run's `session_id`, and calls its `on_crash` callback, when given, with an `ERROR` report: the outcomes so far, and a last warning `stopped because of an error: <first line>`. Neither step raises; a failure in either is logged and dropped. A closing `copy_finished` or `copy_aborted` entry that cannot be written is not such an exception: the run keeps its own status, and the failure is logged and becomes a report warning (mame-curator-1291). An exception before `copy_started` records nothing.

(`PreflightError` retired in FP27 — never `raise`-d in `src/`; the
deferred preflight-check feature will raise a fresh typed error when
it lands post-v1.)

Per `coding-standards.md` § 9 and `cli/spec.md` "Errors the CLI catches but never raises", every `CopyError` carries:

- The originating short-name and/or path.
- The cause sentence.
- A user-actionable next-step pointer when one exists.

The CLI catches `CopyError` at the boundary and exits 1 with `error: ...` to stderr. It NEVER lets a Python traceback reach the user.

## CLI

`mame-curator copy` subcommand. Three mutually-exclusive modes, one of them required:

| Flag | Semantics |
|---|---|
| `--dry-run` | Run preflight + BIOS resolution. Print a copy plan summary. **No writes**, the activity log included. |
| `--apply` | Run the full copy. |
| `--purge-recycle` | Delete recycle entries older than 30 days from the data folder, `./data` or that of `--config` (`cli/spec.md`), print that folder and what was freed, and exit 0 without copying; 1 when the purge raised `OSError` or `--config` names no file. It takes none of the flags below but `--config`. Being its own mode, it cannot be combined with `--dry-run`, which would otherwise read as a preview and still delete (mame-curator-1227). |

Ctrl-C cancels the run through its `CopyController` with `recycle_partial=False`: the file being copied finishes, no more are started, no playlist is written, and the exit code is 130. A second Ctrl-C interrupts at once and also exits 130, leaving what `KeyboardInterrupt` leaves (§ Pause / resume / cancel; mame-curator-1300).

Exit codes (`--dry-run` and `--apply`): 0 on `OK`, 130 on `CANCELLED`, 3 on `CANCELLED_PLAYLIST_CONFLICT`, 1 otherwise.

A filter report with no winners exits 1 before anything is written, in both modes: `--conflict overwrite` would otherwise empty `mame.lpl` (mame-curator-1182). The API refuses an empty selection the same way (`api/spec.md`).

`--source` and `--dest` naming one folder, by any path to it, exits 1 before anything is read, in both modes: `--delete-existing-zips` would otherwise recycle the user's own games (mame-curator-1300). The app refuses the same when its settings are saved.

So does a filter report naming a winner the DAT does not hold, since that game would be copied with no playlist entry; the line names the first few (mame-curator-1227). The report was most likely made from another DAT.

Required flags (`--dry-run` and `--apply`; argparse cannot require a flag per mode, so `_cmd_copy` checks them and exits 2, the usage-error code, naming each one missing):

- `--dat <path>` — the DAT (`.xml` or `.zip`).
- `--listxml <path>` — official MAME `-listxml` for BIOS chain + CHD detection.
- `--filter-report <path>` — JSON output of `mame-curator filter` (the `FilterResult` serialized).
- `--source <dir>` — source ROM directory.
- `--dest <dir>` — destination ROM directory. The playlist is written to `<dest>/mame.lpl`; the CLI leaves `CopyPlan.playlist_path` unset.

Optional flags:

| Flag | Default | Effect |
|---|---|---|
| `--conflict {append,overwrite,cancel}` | `cancel` | Strategy when `mame.lpl` already exists. The CLI passes no `append_decisions`. |
| `--delete-existing-zips` | false | With `--conflict overwrite`, recycle existing dest zips |

`-v` / `--verbose` is a top-level flag (`cli/spec.md`), given before `copy`.

Output routing per `coding-standards.md` § 9 and `cli/spec.md`:

- Plan summary, per-file progress, final report → stdout.
- Errors, warnings → stderr.
- Two `rich.Console()` instances (one default, one `stderr=True`).

Dispatch via `set_defaults(func=_cmd_copy)` per `cli/spec.md`.

## Out of scope

- HTTP API exposure (Phase 4).
- Media URL fetching (Phase 5).
- CRC verification of source vs dest (post-v1 enhancement; size+mtime is sufficient for v1's idempotency contract).
- Cross-filesystem optimisations (e.g. reflink/CoW). Every copy reads and writes the bytes.
- Software-list routing (per-system folder splitting). Post-v1 — see design § 13.
- Multi-user concurrency. Single-user local tool (design § 3 non-goal).
- OS recycle bin integration (`send2trash`). Project-internal `data/recycle/` is the v1 surface; `send2trash` adds a cross-platform wheel without buying anything the design § 6.4 retention rule needs.

## References

- [Libretro docs — Playlists and Thumbnails](https://docs.libretro.com/guides/roms-playlists-thumbnails/) — `.lpl` JSON schema.
- [libretro/RetroArch#7959](https://github.com/libretro/RetroArch/pull/7959) — JSON playlist format introduction (RetroArch 1.7.5).
- [libretro/RetroArch#8439](https://github.com/libretro/RetroArch/issues/8439) — playlist-format whitespace sensitivity in older parsers.
- [Python `os.replace` atomic-write pattern](https://python-atomicwrites.readthedocs.io/) — same-directory tmp + replace idiom.
- [MAME documentation — About ROMs and Sets](https://docs.mamedev.org/usingmame/aboutromsets.html) — non-merged set definition.
- [send2trash](https://pypi.org/project/Send2Trash/) — considered and rejected for v1 (project-internal recycle suffices; see "Recycle bin" section).
- [sse-starlette](https://pypi.org/project/sse-starlette/) — SSE plumbing for the Phase 4 API; out of scope here, mentioned for forward reference.
- ADR-0002 — cloneof from listxml; same source for `bios_chain`.
- ADR-0003 — listxml tiered acquisition; this module consumes whatever the wizard delivers.
