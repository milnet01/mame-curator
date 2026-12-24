# MAME Curator — Design Spec

**Date:** 2026-04-27
**Status:** Draft (pending user review)
**License (planned):** MIT
**Companion docs:** [Coding standards](standards/coding-standards.md) · [Implementation roadmap](plans/phase-plan.md)

---

## 1. Problem

A full Pleasuredome MAME 0.284 ROM set is enormous — 43,579 `.zip` files, ~150 GB. The vast majority are not playable arcade games: ATMs, calculators, chess boards, UNIX workstations, BIOS chips, sub-devices, slot machines, mahjong, gambling, prototypes, regional clones of clones, and broken/preliminary emulation. For a RetroArch user who just wants the **best playable arcade games**, manually combing the set is impractical.

There are existing community ROM-management tools (ClrMamePro, RomVault, etc.) but they focus on verification/dedup, not on *curation* with rich visual feedback. None of them are friendly to share with a non-technical friend.

## 2. Goals

- **Curate the "best playable arcade games"** from a Pleasuredome non-merged ROM set, copying the chosen subset to a separate destination so the source remains untouched.
- **Auto-pick winners** for parent/clone groups using community-consensus reference data; let the user **override picks** through a modern web UI when they disagree.
- **Generate a RetroArch playlist** (`mame.lpl`) so games show pretty descriptive names in RetroArch without renaming files (which would break MAME's short-name lookup).
- **Auto-include required BIOS** files alongside chosen games so they actually launch.
- **Be shareable on GitHub under MIT** with the easiest possible setup for non-technical end users.

## 3. Non-goals (for v1)

- Renaming ROM `.zip` files. (RetroArch uses MAME short names — renaming breaks launches.)
- Verifying ROM CRCs / repairing damaged sets. (RomVault/ClrMamePro territory; assume the source set is verified.)
- Downloading ROMs or CHDs from anywhere. (Legal landmine — users supply their own.)
- Multi-user / network deployment. This is a single-user local tool.
- Telemetry or analytics of any kind. The app makes no outgoing requests beyond the documented ones (libretro thumbnails, progettoSnaps INI files, GitHub releases for self-update).
- Multi-language UI. (Strings are kept in one place to make future i18n possible, but v1 ships English-only.)

Tracked for **post-v1** (see also `docs/plans/phase-plan.md` "Future enhancements"):

- EmulationStation `gamelist.xml` and LaunchBox importers / exporters.
- MAME software-list routing to per-system folders (see §13).
- Cloud sync of `overrides.yaml` / `sessions.yaml`.
- Multi-user profiles.
- Localization / i18n.

## 4. Key design decisions (summary)

| Decision | Choice | Rationale |
|---|---|---|
| Filenames in destination | Keep MAME short names (`1on1gov.zip`) | RetroArch + MAME core load by short name; renaming breaks launches |
| Pretty display names | RetroArch `.lpl` playlist | Standard RetroArch mechanism; zero filename risk |
| Filter source-of-truth data | Bake in community `.ini` files + manual `overrides.yaml` | Deterministic, reproducible, no live web calls per game |
| GUI | Local web app (FastAPI backend + React frontend in browser) | Modern UI, single codebase, no per-OS native build, easy GitHub sharing |
| CHD-required games | Detected via official MAME `-listxml`, marked unplayable, skipped in copy | Pleasuredome ROM-set DAT does not list CHDs; they aren't packed in any zip (verified empirically) |
| Frontend distribution | Pre-built `dist/` committed to repo | End users don't need Node.js; only contributors do |
| Filter rules | All drop-categories user-configurable in `config.yaml` | One person's "drop mahjong" is another's "keep mahjong"; defaults match user's request |

## 5. Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Browser (localhost:8080)                                    │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  React + Tailwind + shadcn/ui (pre-built dist/)      │    │
│  │  • Game grid (poster cards w/ flyer art)             │    │
│  │  • Filters / search / sort                           │    │
│  │  • "Show alternatives" drawer                        │    │
│  │  • Bulk-action toolbar                               │    │
│  │  • Setup wizard (first-run + reconfig)               │    │
│  └──────────────────────────────────────────────────────┘    │
│                          │ JSON / SSE                        │
└──────────────────────────┼───────────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────────┐
│  Python backend (FastAPI + uvicorn)                          │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  setup/     dependency check + interactive wizard    │    │
│  │  parser/    DAT XML + .ini files → in-memory model   │    │
│  │  filter/    rule chain → Decision per machine        │    │
│  │  media/     URL builder + lazy-fetch + disk cache    │    │
│  │  copy/      copy game zips + BIOS + write .lpl       │    │
│  │  api/       FastAPI routes + SSE for progress        │    │
│  └──────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
                           │
                           ▼
        Disk: source ROMs, dest ROMs, media cache, config
```

### Surface boundaries

- **Frontend ⇄ Backend:** JSON API + Server-Sent Events (for live copy progress). The browser never reads the user's filesystem directly; everything goes through the backend.
- **Backend ⇄ Filesystem:** the backend is the only thing that touches `/mnt/Games/MAME/` (read) and `/mnt/Games/ROMS/mame/` (write).
- **Backend ⇄ Internet:** only during setup (downloading `.ini` files, MAME `-listxml`) and lazy media fetches. After setup, the app works fully offline if desired.

## 6. Components

### 6.1 `parser/`

Streams the non-merged DAT XML once at startup, builds an in-memory dict `{shortname → Machine}` where `Machine` carries: description, year, manufacturer, `cloneof`, `romof`, `isbios`, `isdevice`, `ismechanical`, `runnable`, `<rom>` list, `<biosset>` list, driver status, sample-of, etc.

Also parses these reference files (downloaded once during setup, cached in `data/`):

- **`catver.ini`** (progettoSnaps) — category per machine (`Casino / Slot Machine`, `Mahjong / Reels`, `Quiz / Japanese`, `Mature *`, etc.)
- **`languages.ini`** (progettoSnaps) — languages required to play
- **`bestgames.ini`** (progettoSnaps) — community rating band, in ten-point sections from `0 to 10 (Worst)` to `90 to 100 (Best Games)`
- **`series.ini`** (progettoSnaps) — sequel/series grouping
- **`mature.ini`** (progettoSnaps) — adult-content flag

`catver.ini` lists `shortname=category` lines. The other four are MAME folder files: one section per language, band or series, with bare shortnames under it; `mature.ini` lists its names under `[ROOT_FOLDER]`. `parser/spec.md` § INI file formats has the detail.
- **Official MAME `-listxml` for 0.284** — for CHD detection (`<disk>` elements) and parent/clone relationships. Pleasuredome's ROM-set DAT doesn't include either piece of information; the official XML does.

All five `.ini` files load into hash-map lookups keyed by short name. Missing entries are tolerated (the rule chain treats absence as "no signal"). Update-checking against newer published reference data is the responsibility of `updates/` (§6.7), not the parser.

#### Where `-listxml` comes from

There is no canonical web mirror for MAME's `-listxml` output — it is generated by running the user's local `mame` binary with the `-listxml` flag, and its size (~250 MB uncompressed) makes redistribution impractical. No step of the app fetches or makes it. The user runs `mame -listxml` and names the file as `paths.listxml` in `config.yaml`. Until then the Library's `ListxmlBanner` says what the file adds, and the parser only reads it once it exists on disk. The first-run wizard leaves it out: [mame-curator-1145 § 9](specs/mame-curator-1145-setup-wizard.md#9-out-of-scope).

### 6.2 `filter/` — the rule chain

The filter has four phases: **drop** (remove unwanted machines) → **pick** (choose one winner per parent/clone group) → **apply overrides** (manual user picks) → **apply session focus** (continuation / "today's slice" mode).

#### Phase A — drop (defaults; all configurable in `config.yaml`)

Each rule is independently togglable; rules listed below are the defaults. In order:

1. Drop `isbios=yes`, `isdevice=yes`, `runnable=no`
2. Drop `ismechanical=yes`
3. Drop machines whose `catver.ini` category matches any pattern in `drop_categories`:
   - `Casino*`, `Slot Machine*`
   - `Mahjong*`, `Quiz / Japanese*`
   - `Mature*` (adult content)
   - `Console*`, `Computer*`, `Calculator*`, `Handheld*` (non-arcade — see §13)
   - `Utilities*`, `Tabletop*`, `Misc.*`

   The code default for `drop_categories` is empty. `config.example.yaml` carries the list above.
4. Drop machines whose `languages.ini` language is **only** `Japanese` (keeps games with no language requirement)
5. Drop machines whose `<driver status>` is `preliminary` (broken emulation)
6. Drop machines requiring CHDs (detected from official `-listxml`) — separately listed in the UI's "missing CHD" section
7. **Drop by genre / publisher / developer** (configurable allowlists or denylists). Examples:
   - `drop_genres: ["Reels", "Video Slot"]`
   - `drop_publishers: ["Aristocrat"]` (drops all of a vendor's slot machines)
   - `drop_developers: ["..."]` — same idea
   - `drop_year_before: 1985` / `drop_year_after: 2010` — optional year-range gates

   Genre comes from `catver.ini` (the part after the last `/`). Publisher and developer come from the DAT's `<manufacturer>` field, which sometimes encodes both as `"Capcom (Sega license)"` — the parser splits these. Rules are checked in order and the first match drops the machine, so they are OR'd, not AND'd: `drop_genres: [Maze]` + `drop_publishers: [Namco]` drops every maze game and every Namco game. [`filter/spec.md`](../src/mame_curator/filter/spec.md) lists the order.

#### Phase B — pick winner per parent/clone group

Within each group, pick the winner using this tiebreaker chain (top wins; later rules only break ties from earlier rules):

1. Highest `bestgames.ini` rating band, ranked by its lower bound (`90 to 100 (Best Games)` > `80 to 90 (Very Good)` > … > `0 to 10 (Worst)` > unrated)
2. **Preferred genres / publishers / developers boost.** If the user has set `picker.preferred_genres: ["Shoot 'em Up"]`, machines matching get a boost ahead of generic tiebreakers. Same for `preferred_publishers` and `preferred_developers`. (No effect if the user hasn't set them.)
3. Parent over clone
4. `<driver status>` `good` over `imperfect`
5. **Region preference** (parsed from description tags): `World > USA > Europe > Japan > Asia > Brazil > others > unspecified`
6. Latest revision/version detected in description (rev letters, dates, "v2" tags)
7. Final fallback: alphabetical short name (deterministic)

#### Phase C — apply `overrides.yaml`

A simple YAML file the user edits (or the GUI edits on their behalf) that maps a parent short name to a chosen winner short name. Overrides bypass the entire pick chain. Example:

```yaml
overrides:
  sf2:        sf2ce       # user prefers Champion Edition over vanilla
  mslug:      mslug       # explicit confirmation; pin against future rule changes
  pacman:     pacmanf     # speedup hack? user's choice
```

#### Phase D — session focus (continuation mode)

The user does not have to curate the whole library in one sitting. They can save **session focuses** that limit the visible/operable set to a slice — e.g. "today: shoot-em-ups" or "today: Capcom fighters from 1991-1995." A session focus is just a reusable named filter:

```yaml
sessions:
  shoot_em_ups:
    include_genres: ["Shooter*", "Shoot 'em Up*"]
  capcom_fighters_early_90s:
    include_publishers: ["Capcom*"]
    include_genres: ["Fighter*"]
    include_year_range: [1991, 1995]
  todo_after_shooters:
    include_genres: ["Fighter*", "Beat'em up*", "Platformer*"]
```

When a session is active, the UI shows only matching games and the copy operation only acts on those. Session state (which sessions exist, which is active) lives in `sessions.yaml`, separate from `config.yaml` and `overrides.yaml` so users can share session presets without sharing personal config. **Sessions never overwrite — they slice.** A user can run today's session, copy those games, then tomorrow load a different session and copy more without losing yesterday's work (see §6.4 playlist append/conflict logic).

### 6.3 `media/`

For each machine, construct URLs to:
- **Flyer (boxart equivalent for arcade):** `https://raw.githubusercontent.com/libretro-thumbnails/MAME/master/Named_Boxarts/<urlencode(description)>.png`
- **Title screen:** `…/Named_Titles/<description>.png`
- **Snap (gameplay):** `…/Named_Snaps/<description>.png`
- **Video preview (not built):** progettoSnaps videosnap pattern, to be fetched only when the user opens the detail drawer

The browser fetches images directly via `<img src>` — no Python proxy needed for hits. A small `/media/<name>` proxy endpoint exists for **fallback only**: if libretro doesn't have a thumbnail, the proxy tries alternate sources (progettoSnaps mirrors) and caches the result to `data/media-cache/`.

**Cache is permanent by default.** Once an image is cached, it is not downloaded again unless the user clears the cache. The cache filename is `sha256(url).<ext>` — i.e. the cache key is the URL, not the response bytes. This means a hit can be answered without contacting the network, and any URL change (e.g. a description change after a DAT version bump) naturally produces a new cache entry without invalidating the old one. Old entries remain valid for any user still on the previous DAT version. Settings → Media shows how much space the downloads take, and a button there deletes them after asking (`src/mame_curator/media/spec.md` § Clearing the cache). Deleting `data/media-cache/` by hand works too.

### 6.4 `copy/`

Given an approved set of winner short names:

1. **Resolve dependencies.** For each winner, walk the `romof` chain. The machines on it that MAME flags `isbios="yes"` are the BIOS set required; a non-BIOS parent is not copied, since a non-merged clone zip already holds its ROMs. `<biosset>` names are BIOS options inside one zip, not files.
2. **Preflight.** Confirm each `.zip` (game + BIOS) exists in the source dir. Confirm destination is writable and has enough free space.
3. **Detect existing playlist.** If `mame.lpl` already exists at the configured playlist path (`paths.retroarch_playlist`), prompt the user with three options (see "Playlist conflict resolution" below).
4. **Copy.** Copy each `.zip` in chunks to a temporary file beside its destination, keeping its mtime, then rename it into place. BIOS files are deduped (copied once even if 100 games need `neogeo.zip`).
5. **Write `mame.lpl`.** RetroArch playlist format — JSON; one entry per game with full path, description as label, MAME core path placeholder.
6. **Write copy report.** `report.json` with: succeeded, skipped (with reason), failed (with reason), overwritten (with old → new), total bytes copied, BIOS files included, CHD-missing games skipped.
7. **Append to activity log.** A persistent `data/activity.jsonl` (append-only) records every copy session: timestamp, action counts, user-confirmed deletions, etc. Visible in the Activity page (see §8).

Copy progress is streamed via SSE so the GUI shows a live progress bar with **pause / resume / cancel** controls. Pause holds the worker between files (does not interrupt mid-file). Cancel asks the user whether to keep already-copied files (default: keep) or remove them.

#### Playlist conflict resolution

When `mame.lpl` already exists at the configured playlist path (a previous session was run), the user is asked how to proceed:

- **Append** — add new games to the existing playlist, as below.
- **Overwrite** — discard the entire existing playlist (and optionally the existing `.zip` files in the destination — confirmation required).
- **Cancel** — abort this run.

For **append**, each new winner is checked against the existing playlist:

| Existing in playlist? | New version differs? | Action |
|---|---|---|
| No | n/a | Add new |
| Yes | No (same short name) | Keep its entry, core included; copy the file only if it is missing or changed |
| Yes | Yes (different short name, e.g. `sf2` vs `sf2ce`) | Add it beside the old one; both entries and both files stay |

The app does not work out that two names are versions of one game, so it asks nothing per game. The copy can replace a game when a request names the old one: `src/mame_curator/copy/spec.md` § "Playlist conflict resolution" has the rules. A replaced `.zip` stays, or moves to `data/recycle/` when the request says so; it is never deleted at once.

**No file is deleted from the user's source ROM library — only from the destination.**

#### Idempotency

Re-running the copy with no changes is a no-op (each game is detected as already copied by size and mtime, skipped, and reported as such; the playlist is left as it is). This makes "I forgot whether I already ran this" safe.

### 6.5 `api/` — FastAPI routes

```
# Games / metadata
GET    /api/games                       paginated grid (optionally filtered)
GET    /api/games/{name}                detail view
GET    /api/games/{name}/alternatives   parent + all clones with media URLs
GET    /api/games/{name}/explanation    "why was this winner picked?" — chain of reasoning
GET    /api/games/{name}/notes          user's personal notes for the game
PUT    /api/games/{name}/notes          set notes (single text field)
GET    /api/stats                       library stats (counts by genre/year/manufacturer/etc.)

# Overrides + sessions
POST   /api/overrides                   {parent, winner} → updates overrides.yaml
DELETE /api/overrides/{parent}          remove an override
GET    /api/sessions                    list saved session focuses
POST   /api/sessions                    create / update a named session
DELETE /api/sessions/{name}             remove a session
POST   /api/sessions/{name}/activate    set the active session focus

# Config
GET    /api/config                      current config.yaml
PATCH  /api/config                      update filter rules / paths
GET    /api/config/snapshots            list backup snapshots of config/overrides/sessions
POST   /api/config/snapshots/{id}/restore  roll back to a snapshot
POST   /api/config/export               export all settings as a single JSON
POST   /api/config/import               import settings from JSON

# Copy
POST   /api/copy/dry-run                preview: counts, sizes, BIOS deps, conflicts
POST   /api/copy/start                  {selected_names, conflict_strategy} → start copy job
POST   /api/copy/pause                  pause between files
POST   /api/copy/resume                 resume after pause
POST   /api/copy/abort                  cancel; keeps or removes partial per request
GET    /api/copy/status                 SSE stream of progress events
GET    /api/copy/history                paginated list of past copy sessions
GET    /api/copy/history/{id}/report    full report for a past session

# Activity log
GET    /api/activity                    paginated activity log (filterable by action)

# Setup wizard
GET    /api/setup/check                 dependency + path validation
POST   /api/setup/install               trigger downloads / install
GET    /api/setup/state                 current wizard step (resumable)
POST   /api/setup/state                 advance / set wizard step

# Filesystem browser (used by wizard "Browse..." buttons)
GET    /api/fs/list?path=...            sandboxed directory listing
GET    /api/fs/home                     user's home dir resolved
GET    /api/fs/roots                    available drive roots (Windows: C:/D:/...; Linux: mounted drives; macOS: /Volumes/*)

# Updates
GET    /api/updates/check               new app version? new INI files?
POST   /api/updates/apply               apply available updates

# Media
GET    /media/{name}/{kind}             proxy/fallback for media images
GET    /api/media/cache                 how much space downloaded pictures take
DELETE /api/media/cache                 delete the downloaded pictures

# Help / docs (served from bundled markdown)
GET    /api/help/index                  table of contents
GET    /api/help/{topic}                rendered markdown for a topic
```

### 6.6 Setup — the launchers and the first-run wizard

There is no `setup/` package. Setup happens in two places.

**The launchers.** `run.sh` (Linux and macOS) and `run.bat` (Windows):

1. Find Python 3.12 or newer. Without one, they print how to install it and stop.
2. Install one pinned `uv` release when it is missing, without asking first. Each download is checked against its pinned SHA-256 before it runs: on Linux and macOS uv's installer, which checks uv in turn; on Windows uv itself, which `run.bat` unpacks to `%USERPROFILE%\.local\bin` (mame-curator-1179).
3. Run `uv sync --inexact --no-dev`. `uv` keeps the project's own `.venv/`, so the user never activates it.
4. Start `mame-curator serve`, passing `$PORT` when it is set.

`serve` picks its host and port, and opens the browser once the port accepts connections: [`cli/spec.md` § `serve` host, port and browser resolution](../src/mame_curator/cli/spec.md#serve-host-port-and-browser-resolution). It does not look for another port when its own is taken. A second launch on the same data folder opens the running copy instead: [`cli/spec.md` § One copy per data folder](../src/mame_curator/cli/spec.md#one-copy-per-data-folder).

**The first-run wizard.** In setup mode the browser shows the wizard of [mame-curator-1145](specs/mame-curator-1145-setup-wizard.md): three questions in large text, saved together at the end, and then the Library works without a restart. The desktop bundles reach it too, through the starter configuration `ensure_starter_config` writes. Settings → **Answer the setup questions again** runs it later, with the answers in use filled in.

### 6.7 `updates/` — self-update and INI refresh

Two independent update channels, both manual-trigger. The app update is also checked at startup, with a non-blocking notification when a newer version exists.

#### App self-update

- On startup the backend queries the GitHub Releases API for the latest tag of the `mame-curator` repo. If the latest tag is newer than the running version, surfaces a "Update available: vX.Y.Z" toast in the UI with "What's new" and "Update now" buttons.
- "Update now" depends on the install (mame-curator-1010). A git clone fast-forwards to the release tag (`origin/main` on the dev channel): pre-flight `git status` is clean, snapshot, fetch, `git merge --ff-only`, `uv sync` for new deps; the user restarts the app to finish. If the sync fails the code is reset to the previous commit, and the running version never changes. A desktop bundle downloads the new release file next to itself (`~/Downloads` on macOS), keeps it only once its checksum matches the release's digest, and the user opens it; the old file stays as the fallback. Any other install links to the release page.
- Settings page has an "Auto-check on startup" switch (default on) and a "Check now" button.
- The user can opt into a release channel: `stable` (tagged releases) or `dev` (latest `main` branch) — defaults to `stable`.

#### INI refresh

- Refresh is an explicit action in Settings → Updates (mame-curator-1010). **Preview** downloads the INI files from progettoSnaps' GitHub mirror (`AntoPISA/MAME_SupportFiles`) into a staging folder, re-runs the filter against them, and lists the games that would join and leave the library. **Apply** moves exactly the previewed files into place. Your overrides and sessions are preserved.
- A startup INI check is deferred: the preview downloads five files, so it stays an explicit action.

#### Safety rails

- All app updates create a snapshot of `config.yaml`, `overrides.yaml`, `sessions.yaml`, `data/notes.json` and `data/state.yaml` first.
- An INI refresh applies only after a preview and a confirmation. It snapshots the live INI files into `data/ini-snapshots/`, then may overwrite the INIs at their configured `paths.<ini>`, and writes a `data/ini/<name>` path into `config.yaml` for an INI whose path was unset.
- "Roll back to previous version" is a button in Settings for a clone (`git reset --hard <previous commit>`) that asks first, as every destructive action does (§ Confirmation dialogs); a download's old file stays beside the new one.

See [ADR-0004 (`0004-ini-refresh-trust-model`)](decisions/0004-ini-refresh-trust-model.md) for the runtime refresh trust model, and why its fetches carry no mirrors or sha256.

### 6.8 `help/` — in-app help

A `Help` page (always reachable from the top nav) renders bundled markdown from `docs/help/*.md`. Topics:

- **Quickstart** — three-screenshot walk-through.
- **Filters explained** — what each Phase A drop and Phase B picker rule does.
- **Sessions** — how to set up and reuse a session focus.
- **Overrides** — when to override and how it interacts with the auto-picker.
- **Playlist conflicts** — append vs overwrite, version replacement.
- **Troubleshooting** — common errors and their fixes.
- **Keyboard shortcuts** — full list.
- **Glossary** — short-name vs description, parent vs clone, BIOS, CHD, etc.

Help is searchable via the global Cmd-K palette. All help pages are versioned with the app — they ship in the repo, not fetched from elsewhere, so the docs always match the running version.

## 7. Configuration model

Configuration is split into four files so users can share `config.yaml` and `sessions.yaml` without leaking personal `overrides.yaml` and `notes.json`. Every change to any of these files snapshots the previous version into `data/snapshots/<timestamp>/` for one-click rollback. Only the newest snapshots are kept; [`api/spec.md` § Config persistence + snapshots](../src/mame_curator/api/spec.md#config-persistence--snapshots) says which survive pruning.

### `config.yaml` (created by wizard, editable by user)

```yaml
# All paths use forward slashes; on Windows the app normalizes via pathlib.
paths:
  source_roms: /mnt/Games/MAME/MAME 0.284 ROMs (non-merged)
  source_dat:  /mnt/Games/MAME/MAME 0.284 ROMs (non-merged).zip
  dest_roms:   /mnt/Games/ROMS/mame
  retroarch_playlist: /mnt/Games/ROMS/mame/mame.lpl

server:
  port: 8080                # if another program uses it, the next free one is used
  open_browser_on_start: true

filters:
  drop_bios_devices_mechanical: true
  drop_categories:
    - "Casino*"
    - "Slot Machine*"
    - "Mahjong*"
    - "Quiz / Japanese*"
    - "Mature*"
    - "Console*"            # NES/SNES system BIOS — see §13
    - "Computer*"
    - "Calculator*"
    - "Handheld*"
    - "Utilities*"
    - "Tabletop*"
  drop_genres: []            # extra genre denylist beyond catver categories
  drop_publishers: []        # e.g. ["Aristocrat", "IGT"]
  drop_developers: []
  drop_year_before: null     # e.g. 1978
  drop_year_after: null      # e.g. 2015
  drop_japanese_only_text: true
  drop_preliminary_emulation: true
  drop_chd_required: true
  drop_multigame: false      # catver MultiGame / Multiplay / Multi-Games boards
  keep_languages: []        # languages.ini names; [] = every language, unlisted games kept

picker:
  region_priority: [World, USA, Europe, Japan, Asia, Brazil]
  preferred_genres: []        # boost matching games up the tiebreaker chain
  preferred_publishers: []
  preferred_developers: []
  prefer_parent_over_clone: true
  prefer_good_driver: true

media:
  fetch_videos: false         # not used; kept so older config files keep their value
  cache_dir: ./data/media-cache

ui:
  theme: dark                 # dark | light | double_dragon | pacman | sf2 | neogeo
  custom_theme: null          # an imported theme's id; theme is then its base
  layout: masonry             # masonry | list | covers
  default_sort: name          # name | year | manufacturer | rating
  show_alternatives_indicator: true
  cards_per_row_hint: auto    # auto | 4 | 5 | 6 | 8

updates:
  channel: stable             # stable | dev
  check_on_startup: true
  ini_check_on_startup: true  # stored, not shown in Settings; no startup check reads it (§6.7)
```

There is deliberately no `privacy:` section. Telemetry is a hard non-goal (§3) — there are no analytics endpoints in the codebase, and a CI grep gate enforces that none get added. A configurable "opt out of telemetry" toggle would imply telemetry exists; it doesn't.

### `overrides.yaml` (per-user manual picks)

```yaml
overrides:
  sf2: sf2ce                  # user prefers Champion Edition over vanilla
  # ...
```

### `sessions.yaml` (named session focuses for continuation mode)

```yaml
active: shoot_em_ups          # null = no active session, show full library

sessions:
  shoot_em_ups:
    include_genres: ["Shooter*", "Shoot 'em Up*"]
  capcom_fighters_early_90s:
    include_publishers: ["Capcom*"]
    include_genres: ["Fighter*"]
    include_year_range: [1991, 1995]
  todo_after_shooters:
    include_genres: ["Fighter*", "Beat'em Up*", "Platformer*"]
```

### `data/notes.json` (per-game user notes)

```json
{
  "sf2ce": "Best with arcade stick; co-op is great",
  "pacman": "Use the original; the speedup hack is for nostalgia only"
}
```

## 8. UI design

### Top-level navigation

A persistent left rail (or top bar on narrow screens) holds:
- **Library** (the grid; default landing page)
- **Sessions** (manage and activate session focuses)
- **Activity** (history of copy operations + log)
- **Stats** (overview of the curated library — counts by genre/year/decade/publisher, total size, etc.)
- **Settings**
- **Help**
- A persistent global search affordance (Cmd-K / Ctrl-K palette: go to a page or a help topic)

### Layout (key screens)

#### Library

The library has **multiple selectable layouts** (chosen in Settings or via a layout-picker control on the page itself):

1. **Masonry** (default) — Pinterest-style; cards size to flyer aspect; visually rich and the easiest to skim.
2. **List** — dense table-style row per game with sortable columns (description, year, publisher, genre, status badges); fast for quick filtering and large libraries.
3. **Covers** — large cover-flow row of fewer-but-bigger flyers per scroll; for browsing in a "what jumps out" mode.

Cards in any layout share the same metadata + corner badges:
- 🔀 has alternatives — click to open drawer
- ✏️ manual override
- ⚠️ BIOS missing
- 💿 CHD missing
- ⭐ user override-pinned to "always include this version"
- 📝 has user notes

#### Detail drawer (slide-in from right)

Full flyer + title screen + gameplay snap (+ optional embedded video). Below: full metadata, **"Why was this picked?"** explanation (the chain of tiebreaker rules that led to this winner), the user-notes field, "Show all candidates" → side-by-side strip of parent + clones with current pick highlighted, and click-to-override.

#### Filters sidebar (left)

Search box, category pills, manufacturer / publisher / developer, genre, year range slider, **on/off switches** for quick toggles ("only contested picks", "only manual overrides", "only CHD-missing", "only BIOS-missing"), free-text DAT search, and a "Save current filters as session" button.

#### Bottom action bar (sticky)

`2,847 games selected · 18.2 GB · 47 BIOS deps · [Dry-run] [Copy to /mnt/Games/ROMS/mame]`. Dry-run opens a preview modal showing the diff (new / replace / skip) without touching disk. Copy opens the live modal.

#### Copy modal

Live progress bar with ETA, current-file display, **Pause / Resume / Cancel** buttons. Pause holds at the next file boundary. Cancel asks whether to keep already-copied files or remove them. The modal is dismissible during copy (work continues in the background; a small status indicator stays in the top bar).

#### Sessions page

List of saved sessions, an "Active" indicator, a "+ New session" button, and an inline editor for each session's filter rules. Activating a session immediately re-filters the Library view.

#### Activity page

Reverse-chronological feed of copy events, override changes, session activations, INI refreshes, app updates, and confirmed deletions. Each entry expands to show the full report.

#### Stats page

Quick visual overview: total games / total size, breakdown by genre (donut), by decade (bar), top 10 publishers (bar), CHD-missing count, BIOS-missing count, "best games" tier distribution.

#### Settings page

Sections: Paths, Filters, Picker, UI (theme + layout + sort), Updates, Media (cache size + clear), Snapshots (rollback config/overrides/sessions), Export/Import settings, About (version, license, links). Two large links above them lead to the step-by-step settings guide and to the setup questions again (§ 6.6).

### UI controls — switches over checkboxes

**Use the shadcn `Switch` (on/off, Mac-style) for every binary preference.** Checkboxes are reserved for cases where checkbox semantics genuinely fit (e.g. multi-selecting games for a bulk action). This rule is also captured in the coding standards.

### Look and feel

- **Dark mode default** with light mode toggle.
- **Theme palettes** beyond plain dark/light, switchable in Settings:
  - `dark` — default; slate-950 background, emerald-400 accent.
  - `light` — clean white; emerald-600 accent.
  - `double_dragon` — warm reds and golds inspired by the Double Dragon arcade marquee.
  - `pacman` — black background with the iconic blue + yellow palette.
  - `sf2` — Street Fighter II's deep blue + crimson accent.
  - `neogeo` — Neo-Geo's red + black + chrome aesthetic.
  - Themes are pure CSS variable swaps; no asset weight per theme.
  - A user can import a theme of their own from a file of named colours, tried on before it is kept (`docs/specs/mame-curator-1292-importable-themes.md`).
- Tailwind v4 `@theme` directive for theme variables.
- shadcn/ui primitives: `Card`, `Sheet`, `Dialog`, `Toast`, `Progress`, `Tabs`, `Accordion`, `Switch`, `Slider`, `Command` (Cmd-K palette), `Tooltip`, `AlertDialog` (for confirmations).
- Typography: Inter (system fallback). Generous spacing. Subtle card elevation.
- Motion: small hover lift on cards, smooth drawer slides, no aggressive animations (≤300ms per UI feedback).
- The whole app should feel like a modern Steam/GoG-style library, not a 1990s ROM manager.

### Empty states

- **No config / first run:** routed to setup wizard (per §6.6).
- **No winners after filter:** "Your current filters dropped every game. Soften filters in the sidebar, or load a session."
- **No alternatives for a game:** drawer shows "This is the only version in the library."
- **No copy history yet:** Activity page shows "Nothing here yet — your first copy will appear here."

### Confirmation dialogs (destructive operations)

Every destructive action surfaces an `AlertDialog` with:
- The exact thing being destroyed (path, count, name)
- Whether it's reversible (and how to reverse)
- Distinct primary button text (never just "OK") — e.g. "Delete 3 files from drive", "Discard playlist and overwrite"

This applies to: overwrite playlist, replace-and-delete-old version, clear media cache, restore a snapshot, reset config, abort copy with file removal, app rollback.

### Keyboard shortcuts

The user-facing list is Help's § Keyboard shortcuts
(`docs/help/01-getting-started.md`). App-wide:

- `⌘K` / `Ctrl-K` — global palette (search actions, help)
- `/` — focus the library search box
- `Esc` — close drawer / dialog (provided ambiently by Radix
  `<Dialog>` / `<AlertDialog>` primitives)

The Library grid's own keys, including `j`/`k` and `o` beside the arrows
and `Enter`, are handled in
`frontend/src/components/library/useLibraryGridKeys.ts`.

## 9. Error handling

| Scenario | Behavior |
|---|---|
| DAT XML missing or corrupt | Wizard re-prompts; backend refuses to start with a clear message |
| `.zip` listed in DAT but missing on disk | Skip in filter; surface in copy report under "missing source" |
| Required BIOS missing | Mark game with ⚠️ in UI; user can choose to skip or copy-anyway |
| CHD-required game | Mark with 💿; default-skipped; listed in setup-wizard summary |
| Media URL 404 | Show placeholder card art; no error toast (too noisy at scale) |
| Destination not writable | Preflight check fails; copy never starts; modal shows path + permission needed |
| Copy paused mid-run | Holds at next file boundary; resume continues; cancel asks about partial keep/remove |
| Copy aborted mid-run | Finish current file (atomic), stop cleanly, surface partial-run report |
| Reference `.ini` download fails after retries | Wizard pauses; offers manual-download link with "I dropped it in `data/`" button |
| Configured port 8080 in use | Use the first free port up to 8090 and say which; if all are busy, stop and say so. A port named with `--port` or `$PORT` is never swapped |
| `uv sync` fails | `run.sh` shows the exact uv error + suggested fix; offers offline-wheel fallback if `wheels/` is present |
| `overrides.yaml` references unknown short name | Warn in UI but don't crash; rule chain falls back to auto-pick for that group |
| Existing playlist found at destination | Modal asks: append / overwrite / cancel (per §6.4) |
| Another version of a listed game on append | No question; both entries and both files stay (§6.4) |
| User confirms delete-from-drive | File is moved to `data/recycle/` (not unlinked); 30-day retention; visible in Activity |
| Self-update fails mid-pull | Previous version remains running; user sees error toast with details; no half-state |
| INI refresh diff shows large drop | The preview lists the games that would join and leave; nothing applies until the user presses Apply |
| User pastes non-existent path in wizard | Validation error inline in field; "Browse..." button auto-opens the file browser |
| File-browser endpoint asked for restricted path | Returns 403 with friendly message; sandboxes to user's home + configured roots |

## 10. Testing strategy

- **Unit tests** for the rule chain. Synthetic `Machine` fixtures cover each rule's edge cases. Property-based tests assert: same input → same output (determinism); adding an override only changes that group's winner.
- **Snapshot test** with a hand-picked fixture DAT (~30 machines exercising every filter and tiebreaker). The expected curated set is a JSON checked into `tests/snapshots/` and regenerated only intentionally.
- **Parser tests** against real-world DAT samples (truncated to ~100 entries to stay in-repo).
- **Integration test for copy:** temp `tmp_path` fixtures with fake `.zip` files, run the copy pipeline, assert dest layout, BIOS presence, `.lpl` contents.
- **API smoke tests** — FastAPI TestClient hitting every route.
- **Frontend tests** — component tests with Vitest + Testing Library on the grid card, drawer, alternatives view, override flow.
- **End-to-end** — Playwright script: launch backend with fixture data → open UI → search for "Pac" → open alternatives → set an override → trigger copy → assert report. Others cover what the simulated browser cannot show, such as focus, layout and text size.
- **Manual UAT** — run against the user's real 43,579-entry DAT, eyeball ~30 contested picks, refine.

## 11. Project layout

```
mame-curator/
├── README.md                # what it does, install, run
├── LICENSE                  # MIT
├── CHANGELOG.md
├── CONTRIBUTING.md
├── pyproject.toml           # Python project + deps (uv-managed)
├── uv.lock                  # committed lockfile
├── run.sh / run.bat         # one-command launcher (bootstrap stage 1)
├── config.example.yaml
├── overrides.example.yaml
├── sessions.example.yaml
├── docs/
│   ├── help/                # in-app help markdown (served via /api/help)
│   ├── screenshots/         # for README + GitHub
│   ├── standards/
│   │   └── coding-standards.md
│   └── superpowers/
│       └── specs/
│           ├── 2026-04-27-mame-curator-design.md
│           └── 2026-04-27-roadmap.md
├── src/
│   └── mame_curator/
│       ├── parser/        # XML + ini parsers           (+ spec.md, tests/)
│       ├── filter/        # 4-phase rule chain           (+ spec.md, tests/)
│       ├── media/         # URL builder + lazy fetch     (+ spec.md, tests/)
│       ├── copy/          # copy + BIOS + lpl + conflicts (+ spec.md, tests/)
│       ├── api/           # FastAPI routes               (+ spec.md, tests/)
│       ├── setup/         # wizard logic, downloads      (+ spec.md, tests/)
│       ├── updates/       # self-update + INI refresh    (+ spec.md, tests/)
│       ├── help/          # help-page server             (+ spec.md, tests/)
│       └── main.py        # uvicorn entrypoint, lifespan
├── tests/                  # cross-cutting integration + e2e tests
├── frontend/
│   ├── package.json       # React 19 + Vite + Tailwind v4 + shadcn/ui
│   ├── src/
│   ├── public/
│   └── dist/              # ← pre-built bundle, COMMITTED so end users don't need Node
├── data/                  # gitignored
│   ├── *.ini              # downloaded reference files
│   ├── mame-listxml.xml   # downloaded official MAME XML
│   ├── media-cache/       # content-hashed cached images
│   ├── snapshots/         # config/overrides/sessions auto-snapshots (30-day retention)
│   ├── recycle/           # files removed during overwrite, 30-day retention
│   ├── activity.jsonl     # append-only activity log
│   └── notes.json         # per-game user notes
└── wheels/                # offline pip wheel fallback (optional)
```

Notes:
- Single `pyproject.toml` at the repo root (per `uv init --package` convention) — no nested `backend/pyproject.toml`. The `src/` layout is the modern Python packaging standard.
- Every backend module has both a `spec.md` (audit surface) and a `tests/` subdirectory next to its code, per coding standards §7.

## 12. Phasing

The canonical implementation order lives in **[the roadmap doc](plans/phase-plan.md)** — read it before writing any code. It defines ten sequential phases (0 scaffold → 9 release) with explicit pre-conditions, tests-first sequences, and binary acceptance criteria per phase. The roadmap also enumerates anti-jump rules to keep implementation strictly in order.

High-level summary of those phases (full detail in the roadmap):

- **Phase 0** — Tooling and CI scaffold.
- **Phase 1** — DAT + INI parsers (`parser/`).
- **Phase 2** — Filter rule chain (`filter/`) — Phase A drops, Phase B picks, Phase C overrides, Phase D session focus.
- **Phase 3** — Copy + BIOS + `.lpl` writer (`copy/`) — including playlist conflict resolution + recycle bin + pause/resume/cancel.
- **Phase 4** — FastAPI HTTP surface (`api/`) — including filesystem-browser routes (consumed by the Phase 8 setup wizard's Browse buttons; the routes ship in Phase 4 because the API surface is cohesive there, even though the wizard itself does not arrive until Phase 8).
- **Phase 5** — Media subsystem (`media/`) — libretro-thumbnails escape rules + lazy-fetch cache.
- **Phase 6** — Frontend MVP — grid, themes, layouts, sessions, activity, stats, settings, switches everywhere.
- **Phase 7** — Self-update + in-app help (`updates/` + `help/`).
- **Phase 8** — Setup wizard — bootstrap (`run.sh`) + browser-based first-run flow.
- **Phase 9** — Polish, docs, GitHub publish.

## 13. Non-arcade systems and per-system routing

**Important clarification:** MAME's main ROM set (the 43,579 `.zip` files in this user's set) does **not** contain console games. It contains:

- **Arcade games** (the great majority — what we want)
- **Console *system BIOSes*** (e.g. `snes.zip` = 209 bytes — just the SPC700 sound chip boot ROM; `gameboy.zip` = 762 bytes — just the DMG boot ROM). No `nes.zip`, `psx.zip`, or `genesis.zip` exist at all in this set.
- **Computer system BIOSes** (Apple II, ZX Spectrum, etc. — same idea, just bootstrap firmware)
- **Handhelds, calculators, ATMs, chess boards, lab equipment, ...** (single-purpose hardware MAME happens to emulate)

Actual console *games* (Super Mario Bros NES, Sonic Genesis, etc.) live in entirely separate ROM sets — No-Intro, TOSEC, or MAME's optional "Software List" packs (additional hundreds of GB the user does not have). Those, in a RetroArch setup, belong in **dedicated cores** like `fceumm` (NES), `snes9x` (SNES), `picodrive` (Genesis), `mednafen_psx_hw` (PSX), etc., not in the MAME core.

**Therefore the user's requirement is already satisfied** by the default filters: `Console*`, `Computer*`, `Handheld*`, `Calculator*` are in `drop_categories`, so none of those BIOS-only system entries will end up in `/mnt/Games/ROMS/mame/`. The MAME folder receives only true arcade games.

**Future enhancement — software-list routing.** If the user later acquires MAME Software List ROM sets (which *do* contain console games via MAME emulation), MAME Curator could route those to per-system folders (`/mnt/Games/ROMS/nes/`, `/mnt/Games/ROMS/snes/`, etc.) using a `system_routing` config map. This is **out of scope for v1** but the architecture allows it cleanly: software-list machines have a `<softwarelist name="...">` element pointing at the parent system, which gives us a clean routing key. Adding it later is a feature flag, not a redesign.

## 14. Open questions / risks

- **MAME version drift.** When the user upgrades to MAME 0.285 (or later) next year, `bestgames.ini` etc. must be re-downloaded. The §6.7 update channel handles this with explicit user confirmation.
- **`bestgames.ini` coverage.** It rates only ~3,000 of the most well-known games. For long-tail picks, the rating is "unrated" and we fall through to other rules — fine, but worth noting.
- **Region detection from descriptions** is heuristic. Edge cases like `(World, Set 2)` or `(Europe v2.1)` may need iteration. Fixture tests should pin known good descriptions; refine as we hit edge cases.
- **Media `.png` filename mismatches.** libretro-thumbnails uses the description verbatim, but characters `&*/:\`<>?\|"` are escaped to `_`. We must mirror their escaping exactly — covered by media-subsystem unit tests.
- **Source DAT format variance.** If the user's DAT is from a different aggregator (e.g. EmuMovies, redump), short names should still match MAME's, but we validate at startup that the DAT has the expected XML structure and surface a clear error if not.
- **Pleasuredome DATs strip `cloneof` / `romof` attributes** (verified empirically against both merged and non-merged 0.284). Parent/clone relationships therefore come from the official MAME `-listxml` and are joined onto Pleasuredome machines by short name in Phase 2's filter. This is recorded in `parser/spec.md` and is the reason the Phase 1 smoke run shows `clones: 0` against the Pleasuredome DAT alone — that's correct behavior, not a parser bug.
- **Self-update on Windows.** A running `.exe` cannot be overwritten, so a bundle never swaps itself: it downloads the new release file beside the running one and the user opens it (mame-curator-1010 § 3 decision 1). A clone fast-forwards in place and the user restarts it.
- **Genre/publisher/developer filters depend on `catver.ini` and DAT `<manufacturer>` quality.** Both have inconsistencies (e.g. `"Capcom (Sega license)"` vs `"Capcom"`). Filtering uses prefix matching by default; users may need to add multiple patterns to catch variants. The filter customization UI shows a live count so users can iterate.
- **Recycle directory growth.** The 30-day retention is configurable but defaults could surprise users with low disk space. Settings shows the current recycle-bin size and offers immediate purge.
- **uv availability.** `uv` is the modern standard but new enough that some users may not have it. The bootstrap script offers to install it via the official one-liner, but a small fraction of users may need to install manually. Manual instructions are surfaced clearly.
