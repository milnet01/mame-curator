<!-- ants-roadmap-format: 1 -->
<!-- Generated from the Ants Terminal roadmap store. Edit it with roadmap_log; hand edits are discarded by the next write. -->
<!-- ants-roadmap-id-high-water: mame-curator=1307 -->

<!-- mame-roadmap-format: 1 -->

# MAME Curator — Roadmap

> **What this is.** A forward-looking queue of upcoming work for the
> MAME Curator project. Shipped work lives in
> [`CHANGELOG.md`](CHANGELOG.md); this file shows only what's next.
>
> **Next up** (set 2026-09-28): every open item this round, in this order:
> 1083 (cross-site protection), 1095 (desktop bundles, resuming at
> plan step 6), 1010 (self-update, after 1095), 1039 (polish plus
> Galaga, Donkey Kong and CPS-2 themes), 1080 (react-i18next, ES/FR/DE
> machine-seeded), 1079 (MobyGames from its published docs, no key),
> 1007 (contribute artwork). 1121 waits until after 2026-10-19.
>
> **For non-technical readers (vibe coders welcome).** Each item has a
> `Layman:` line — one plain-English sentence describing what the
> change does for you, the user. You don't need to read past it.
>
> **Status emojis.** ✅ shipped · 🚧 in progress · 📋 planned ·
> 💭 considered (scope or feasibility still being thought through).
> The position of an item in a section is its priority (top first).
> The `[mame-curator-NNNN]` ID after the emoji is the item's identity
> — it never changes, even if the item moves or is reworded.
>
> **Theme emojis.** Each `###` section header carries one:
> 🎨 features · 🐛 bug fixes · ⚡ performance · 🔒 security ·
> 🧹 cleanup / debt · 🧰 dev experience · 📚 documentation ·
> 📦 packaging · 🔌 plugins / extensions · 🖥 platform ·
> 🔍 audit / review fold-ins.
>
> **Glance counts at a section heading** (the Ants Terminal viewer
> renders these automatically): `✅ N 🚧 N 📋 N 💭 N`.

---

## 1.3.0 — Hardening + housekeeping (target: 2026-Q2)

**Theme:** ship the deferred Tier 3 structural-debt sweep and bring
every dependency to its latest stable release. No user-visible
features; the goal is a cleaner foundation before the next feature
wave lands.

- ✅ [mame-curator-1098] **catver.ini [VerAdded] section overwrites [Category], so every game's genre is a MAME version string.**
  data/ini/catver.ini carries both [Category] and [VerAdded]; the INI reader
  merges both sections into one map, so the later [VerAdded] value wins.
  Observed: /api/games/sf2 returns category "0.64"; /api/stats by_genre is
  keyed by versions; the Beat 'em Ups / Run & Gun / SHMUPS featured tiles
  show 0 games. Server start logs a 'duplicate catver key ... overwriting'
  warning per machine (tens of thousands of lines).
  Resolved (2026-09-26): parse_catver skips [VerAdded] (test
  test_parse_catver_ignores_veradded_section, red then green). A second
  cause kept three tiles at 0: their genre strings predate the current
  catver edition. Updated in strings_internal.ts and the P15 spec.
  Verified on the real library: tiles 85 / 83 / 260, Stats lists real
  genres, no duplicate-key warnings at start.
  **Layman:** Every game's genre shows up as a version number like 0.162, so genre filters, genre tiles and the Stats genre chart are all wrong.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: parser.

- ✅ [mame-curator-1099] **Stats page reports driver status 'unknown' for every game in the library.**
  Observed on the Stats page with the real config: Driver status panel shows a
  single 'unknown' bar for all games. Cause not yet traced (driver status may
  come only from -listxml and not be joined into stats).
  Resolved (2026-09-27, c0d362f): Pleasuredome DATs carry no <driver>;
  driver_status now joins from -listxml (parse_listxml_driver_status +
  apply_driver_status) in build_world and the filter CLI. Wider than
  stats: the PRELIMINARY_DRIVER drop and the picker's driver tiebreak
  were dead on real data too. Real files: unknown 43579 → 1268.
  **Layman:** The Stats page says it doesn't know whether any game emulates well, which is not true.
  Kind: investigate.
  Source: in-session-2026-09-26.
  Lanes: api, parser.

- ✅ [mame-curator-1100] **Alternatives drawer shows '0 versions in this family' while its list is still loading.**
  Opening the drawer for mshvsf and screenshotting after ~2.5 s showed
  '0 versions in this family' with an empty list; the API returns many
  versions, and waiting longer shows them. The loading state should read as
  loading, not as an empty family.
  Resolved (2026-09-26): LibraryPage passes `loading={alternatives.isPending}`
  to AlternativesDrawer, whose subtitle reads "Loading versions…" until
  the list arrives. Locked by LibraryPage_loading_state.test.tsx. The
  failed-request case is split out as mame-curator-1107.
  **Layman:** When you open a game's versions panel it briefly claims there are no versions before they appear.
  Kind: ux.
  Source: in-session-2026-09-26.
  Lanes: frontend.

- ✅ [mame-curator-1101] **Dry-run preview's Copy button only closes the modal instead of starting the copy.**
  frontend/src/pages/LibraryPage.tsx passes
  `onConfirm={() => setDryRunReport(null)}` to DryRunModal, so its Copy button
  is a second Cancel. The modal hint reads "Review the diff and confirm to
  copy." Observed 2026-09-26: clicking it sent no POST /api/copy/start; the
  cart-bar Copy button does start a copy. Wire onConfirm to the same handler
  as the cart-bar Copy (handleCopy in useLibraryController).
  Resolved (2026-09-26): onConfirm now clears the report and calls
  handleCopy. Regression test in frontend/e2e/cart-flow.spec.ts asserts
  the POST /api/copy/start fires from the preview's Copy; red before the
  fix, full e2e suite green after.
  **Layman:** In the copy preview window, pressing Copy just closes the window and nothing gets copied, even though the window says to confirm to copy.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: frontend.

- ✅ [mame-curator-1102] **Library grid shows 'No games match your filters' while a new filter's results are still loading.**
  Observed 2026-09-26 in the tour recording: clicking the Capcom Classics
  tile showed the empty-state message for about a second before 121 games
  rendered. Same family as mame-curator-1100 (drawer '0 versions' while
  loading): the empty state should not render while the query is pending.
  Follow-up owed (2026-09-26): the published site tour video
  (antsprojectshub.co.za) shows this flash. Once 1102 and 1103 are fixed,
  re-shoot with the kit in /tmp/mame-curator-demo-kit/ (README.txt). Put
  ROM copies on disk, not /tmp. Deliver to /tmp/aph-handoff/mame-curator/
  and message the ants-projects-hub-website session with the file list,
  one alt-text sentence per still, and a timestamped video walkthrough.
  Recording recipe (2026-09-26, from the demoreel session): demoreel
  already writes H.264 with faststart; it makes no poster.
    demoreel record -s 1280x720 -r 30 -d 0 -n mametour --settle 15 \
      -o ~/Videos/mame-tour.mp4 -- <Playwright tour command>
    ffmpeg -v error -ss 3 -i ~/Videos/mame-tour.mp4 -frames:v 1 -q:v 2 \
      ~/Videos/mame-tour-poster.jpg
  Set Playwright `viewport: null` and launch Chromium with
  `--window-size=1280,720`. Leave `--gpu` and `--cursor` off. On a blank
  video, pass `--ozone-platform=x11` to Chromium. Pick the poster frame
  past any white loading page. Write outputs to disk, not /tmp. The
  website session is now ants-projects-hub-website-87.
  Resolved (2026-09-26): LibraryPage shows "Loading games…" instead of
  the grid while `games.isPending`. It gates on isPending, not
  isFetching, so a background refetch keeps the grid. Locked by
  LibraryPage_loading_state.test.tsx. The site-media refresh above is
  still owed, after mame-curator-1103.
  Media refresh delivered (2026-09-26): mame-curator-tour.mp4 (1280x720
  H.264 faststart), its poster jpg and a copy-progress still, sent to
  ants-projects-hub-website-87 via /tmp/aph-handoff/mame-curator/. The tour
  shows "Loading games…" after the tile click and the counter climbing
  1/4 to 4/4. Recorded with the Playwright kit against an isolated config
  on /mnt/Emulators; scratch deleted afterwards.
  **Layman:** Clicking a featured tile briefly says there are no games before the games appear.
  Kind: ux.
  Source: in-session-2026-09-26.
  Lanes: frontend.

- ✅ [mame-curator-1103] **Copy progress counter never counts finished or skipped files, and reads '0 / 0 —' before the job starts.**
  Observed 2026-09-26 copying 4 cart games (6 zips, one 43 MB) against the
  real library: the Copy in progress window showed '0 / 0 —' and State:
  Copying until it closed. Cause not traced; could be the SSE progress
  events or how CopyModal reads totals.
  Follow-up owed (2026-09-26): the site tour video ends on this '0 / 0'
  counter. See 1102's note for the media refresh owed once both are fixed.
  Investigated 2026-09-26 against a real-library server (dest on
  /mnt/Emulators). The server's SSE stream is correct in shape: job_started
  carries files_total, then file_started/file_finished per file, then
  job_finished. Headless Chromium showed "0 / 50" for a 4-game cart and
  "Finished" with done still 0. Three causes:
  1. useCopySession never counts done files. file_progress carries no
     files_done, and the hook ignores file_finished.
  2. files_total is inflated. copy/bios.py adds every `<biosset name>` of a
     BIOS machine as a romset to copy. Those are BIOS option names (euro,
     japan, unibios10), not zips. copy/spec.md mandates the same step. A
     3-game copy planned 33 BIOS entries; 31 were bogus and skipped.
  3. The runner skips a missing source with no progress event, so a
     skipped file never counts as done.
  "0 / 0" did not reproduce. It is the modal's initial state before
  job_started arrives, so a slow stream start shows it (unverified).
  Also seen: the romof walk copies a clone's parent (puckman for pacman)
  as "BIOS", which a non-merged set does not need. And the modal shows a
  bare "BIOS warning" because the hook reads payload.message while the
  server sends name and kind.
  Split 2026-09-26 (user decision): the resolver is mame-curator-1109,
  the bare "BIOS warning" text is mame-curator-1110. This item keeps the
  counter. The user chose to count a skipped file as processed, so the
  counter reaches its total and the finish screen lists what was skipped.
  Resolved (2026-09-26): each file_finished event carries the job-wide
  `files_done`, and useCopySession reads it (so a reconnect replay cannot
  double-count). The runner ticks `(short, 0, 0)` for missing-source,
  keep-existing and failed files, so they count as processed. CopyModal
  shows "Preparing copy…" until job_started brings the total. Locked by
  four regression tests plus two assertions in test_fp01_fixes.py; a
  mutation probe kills every mutant that restores a part of the fix.
  The inflated total is mame-curator-1109's to fix.
  **Layman:** While copying games, the progress window shows 0 out of 0 instead of how many are done.
  Kind: investigate.
  Source: in-session-2026-09-26.
  Lanes: frontend, api.

- ✅ [mame-curator-1104] **RetroArch playlist is written into the ROM destination folder, not the configured retroarch_playlist path.**
  Observed 2026-09-26 with paths.retroarch_playlist set to
  /tmp/mame-curator-demo/mame.lpl and dest_roms to
  /tmp/mame-curator-demo/roms: mame.lpl appeared in roms/ and not at the
  configured path. Not yet checked against copy/spec.md; may be intended.
  Resolved (2026-09-27, e1b8c3f): not intended. The setting was
  collected, validated and sandboxed but never used by copy.
  CopyPlan.playlist_path (API fills it from paths.retroarch_playlist;
  CLI leaves it unset, keeping dest/mame.lpl) feeds write, APPEND read,
  preflight and the CANCEL pre-check. copy/spec.md and design.md
  amended. Surfaced, not fixed: copy/spec.md § CLI says `copy` takes
  `--config` carrying the three paths; the real CLI takes
  --source/--dest and has no --config.
  **Layman:** After a copy, the RetroArch game list lands next to the ROMs instead of where settings say it should go.
  Kind: investigate.
  Source: in-session-2026-09-26.
  Lanes: copy.

- ✅ [mame-curator-1105] **Copy runner writes activity.jsonl relative to the process cwd, not the config's data dir.**
  copy/runner.py run_copy passes log_path=Path("data/activity.jsonl")
  (also copy/activity.py's default), which resolves against the working
  directory. The Activity route and curate.py read world.data_dir /
  "activity.jsonl" (config_path.parent / "data"). Observed 2026-09-26: a
  server started with an absolute --config from frontend/ wrote
  frontend/data/activity.jsonl. recycle_root and the MobyGames secrets dir
  default to relative data/ paths too; check them in the same pass.
  Input (2026-09-26, from the RetroDB session): RetroDB anchors every data, DB
  and log path on one BASE_DIR (the module dir from source, the executable dir
  when frozen), never cwd, with an env override for tests. For us the natural
  anchor is world.data_dir (config_path.parent / "data"), which the Activity
  route already uses; the runner should receive it rather than default to a
  relative path. Pairs with 1095's read-only vs writable root split.
  Resolved (2026-09-26): run_copy takes `data_dir` and writes every
  activity event and recycle move under it; the job manager passes
  `world.data_dir` (config_path.parent / "data"). The MobyGames key is
  saved to and read from `world.data_dir / "secrets"`. Locked by
  tests/api/test_data_dir_path_anchoring.py, which runs from a different
  cwd than the config. Not directly tested: the OVERWRITE_DELETE_EXISTING
  and CANCELLED_RECYCLE_PARTIAL recycle calls, which take the same
  `recycle_root` argument as the tested path. The CLI `copy` command keeps
  the relative `data/` default: it has no config file to anchor on.
  **Layman:** If the app is started from a different folder, copies are logged in the wrong place and never show up on the Activity page.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: copy, api.

### 🧹 Cleanup / debt

- ✅ [mame-curator-1033] **DS04 — Test-suite quality sweep.**
  Triaged fold-in from the 5-lane test-suite audit 2026-05-15 on
  commit `06fe3b8` (post-FP27). 51 sub-fixes across three tiers:
  Tier 1 (14 items) clears dead-spec coverage (FP25-C rollback
  tests contradicting `copy/spec.md:260`), vitest prototype /
  global-state pollution leaks, unnecessary I/O (50k-line JSONL
  twice, 6 MiB string allocations, 2.5 s Playwright sleep,
  hardcoded `/tmp/` path with `# noqa: S108`), parametrize wins,
  one mis-located test file. Tier 2 (19 items) hoists `_machine`,
  `_plan`, `renderWithClient`, and a 47-line `config` fixture into
  shared conftest / helpers, deletes FP##-named duplicate tests
  subsumed by canonical module coverage, and fixes a Hypothesis
  empty-strategy. Tier 3 (13 items) drops redundant
  `afterEach(() => cleanup())` under auto-cleanup-on, fixes a11y
  query patterns, tags brittle tracemalloc tests `@pytest.mark.slow`.
  Layman: A spring-clean of the project's own tests — removing
  ones that test code that no longer exists, deleting duplicates,
  and pulling repeated boilerplate into shared helpers so future
  test-writing is faster. Nothing changes for you as a user.
  Kind: refactor.
  Lanes: backend tests, frontend tests, e2e tests.
  Source: test-audit-2026-05-15 (5 lanes: parser+filter / copy /
  api+media+downloads / frontend components+hooks+lib / frontend
  pages+e2e+strings).

- ✅ [mame-curator-1037] **DS05 — Test-file seam-split sweep.**
  Closed 2026-05-16 (`738b418..d9c6817`). 7 commits: opener +
  RED batch + 4 cluster splits + R1 closing-review fold-in.
  Spec converged on cold-eyes loop 2 (16 findings total folded);
  closing `/audit` clean (10/10 gates); closing `/indie-review`
  5/5 lanes PASS with 2 LOW spec-history nits. 605 backend +
  301 frontend tests green at close. See
  [`CHANGELOG.md`](CHANGELOG.md) for the per-cluster breakdown.
  Bundles three conditional follow-ups from DS04 (1034 / 1035 /
  1036) into a single sweep per the FP27 / FP28 / DS02 precedent
  of consolidating similar work. Four clusters at Step 1:
  Cluster A splits `SettingsPage.test.tsx` (742 → ≤500) into
  three files along an L72-L349 + L520-602 seam; Cluster B splits
  `tests/copy/test_runner.py` (526 → ≤500) into two files along
  the existing `# --- Section ---` headers; Cluster C splits
  `tests/parser/test_dat.py` (447 → ≤300) into three files along
  basic / security / validation; Cluster D wires
  `tools/check_api_types_sync.py` into `.pre-commit-config.yaml`
  as a permanent fix for the DS02 R2 lesson ("CI-only gate caught
  what local missed"), plus a one-line `coding-standards.md` § 2
  extension stating test-file caps explicitly. Two cold-eyes
  review loops converged on the current spec (loop 1: 3 HIGH +
  3 MED + 1 LOW folded; loop 2: 2 HIGH + 4 MED + 3 LOW folded).
  Layman: A tidy-up of three oversized test files (splitting
  them into smaller themed files) plus a permanent fix that
  prevents the next "CI catches what local missed" embarrassment.
  Nothing changes for you as a user; the same tests still run
  after, just organised across more files.
  Kind: refactor.
  Lanes: backend tests, frontend tests, build.
  Source: test-audit-2026-05-15 (1034/1035/1036) +
  DS02-R2-post-mortem (Cluster D).

- ✅ [mame-curator-1034] **`SettingsPage.test.tsx` seam-split**
  —
  closed in DS05 Cluster A (2026-05-16).
  Kind: implement.

- ✅ [mame-curator-1035] **`tests/copy/test_runner.py` seam-split**
  —
  closed in DS05 Cluster B (2026-05-16).
  Kind: implement.

- ✅ [mame-curator-1036] **`tests/parser/test_dat.py` split**
  —
  closed in DS05 Cluster C (2026-05-16).
  Kind: implement.

- ✅ [mame-curator-1021] **DS02 — Tier 3 structural debt sweep.**
  Closed 2026-05-15 (`c0a6ad6..eb000e4`). 18 sub-bullets across 7
  clusters + 3 closing-review corrections (Cluster R1) shipped across
  4 commits. Spec converged on cold-eyes loop 2 (0 residual findings);
  583 backend + 301 frontend tests green at close. See
  [`CHANGELOG.md`](CHANGELOG.md) for the per-bullet breakdown.
  Sweeps the Tier 3 fold-in from the 2026-05-04 multi-agent review:
  five files over the hard-cap split into smaller modules, hardcoded
  UI strings pulled into `strings.ts`, accessibility polish
  (skip-to-main link, `aria-label`s on landmarks, `aria-live` on
  loading states), Settings-tab URL state via `useSearchParams`, and
  documentation drift in `parser/spec.md` + `copy/spec.md`.
  Scope expanded 2026-05-14 with the new sweep's Tier 3 additions
  (roving-tabindex `.focus()`, duplicate `<h1>` on Help page,
  markdown heading-level remap, `<article>` / `<aside>` landmark
  labels, `revision_key_of` memoization in picker, `total_bytes`
  cache in `WorldState`, `AlternativesDrawer` + `CopyModal` inside
  `ErrorBoundary`, `ConfirmationDialog` render-time throw → dev
  assert, `NotesEditor` save-on-blur cleanup) plus the matching
  `/debt-sweep` mechanical drift (16 sites lacking inline
  `# type: ignore` / `# noqa` reasons per coding-standards § 1,
  stale `CHANGELOG.md` versioning-policy paragraph, frontend
  `package.json` version lockstep break vs `pyproject.toml`).
  Layman: A tidy-up of code that's grown messy enough to slow future
  features down — splitting oversized files, removing dead branches,
  pulling hardcoded UI strings into the central translations file.
  Nothing changes for you as a user.
  Kind: refactor.
  Lanes: backend, frontend, docs.
  Source: indie-review-2026-05-04 Tier 3 + indie-review-2026-05-14
  Tier 3 + debt-sweep-2026-05-14 mechanical drift.

- ✅ [mame-curator-1025] **DS03 — Dependency freshness sweep.**
  Closed 2026-05-16 (`1916cd7..f9be074`). 8 clusters + R1 closing-
  review fold-in across 10 commits. Python pins (Cluster A) +
  frontend pins (B) + GitHub Actions GITLEAKS_VERSION (C) +
  pre-commit hook revs with cross-pin coupling test (D) +
  engines.node 20→24 LTS (E) + transitive lockfile refresh
  including opportunistic mypy 1→2 (F) + new frontend-lint-types-
  test CI job (G) + pnpm→npm spec corrections (H) + R1 (7
  closing-review fixes). Two new docs-tests
  (`test_dep_pin_coupling.py`, `test_no_pre_release_pins.py`)
  CI-enforce the cross-pin invariants. Deferred to follow-up
  phases: pydantic v3, fastapi 1.0, react 20, vite 9, upload/
  download-artifact v5+, gh-release v3, pre-commit-hooks v6,
  @types/node v25 — all major-version breakers per the spec's
  non-breaking-only rule.
  Walks every entry in `pyproject.toml`, `frontend/package.json`,
  and `.github/workflows/ci.yml`, comparing the pinned version
  against the current latest stable. Ships a single coordinated
  bump commit so the CI matrix re-runs once for the whole set
  instead of dep-by-dep.
  Layman: A one-time pass to make sure every library the project
  depends on is on its latest stable release. Catches things like
  "the version of React we're using is six months old now" without
  waiting for individual features to surface them.
  Kind: chore.
  Lanes: deps, build, ci.
  Source: user-2026-05-08 ("ensure that we are on the latest version
  of all dependencies"); reinforces global rule § 5.

- ✅ [mame-curator-1076] **Review the `macos-latest` CI runner pin ahead of the macOS 26 migration.**
  CI annotation on run 28463638134 (2026-06-30): "The macos-latest label will migrate to macOS 26 beginning June 15, 2026" (actions/runner-images#14167). The `macos-latest` matrix leg in `.github/workflows/*` will roll to macOS 26 automatically on that date. Before 2026-06-15, confirm the Python/uv toolchain + test suite still green on macOS 26 (or pin to `macos-15` deliberately with a reason per global rule 5a). Low priority — auto-migration, not a break.
  **Layman:** GitHub is changing what "latest macOS" means for our test runner on 15 June 2026 — check our setup still works before then.
  Kind: chore.
  Lanes: ci.
  Source: ci-annotation-2026-06-30.
  Resolved (2026-07-04): verified green on macOS 26 — no pin-back needed. The `macos-latest` label is mid-rollout: CI run 28667637025 (HEAD d61a275, 2026-07-03, post-migration) ran the `macos-latest, 3.12` leg on `macos-26-arm64` and the `3.13` leg on `macos-15-arm64` — both passed (uv + Python + full backend gate). Keeping `macos-latest` unpinned per latest-by-default (global rule 5 / coding-standards §8); the auto-migration is safe. No workflow change required.

- ✅ [mame-curator-1077] **Split `LibraryPage.tsx` (579 lines) under the frontend file-size hard cap.**
  `frontend/src/pages/LibraryPage.tsx` is 579 lines, over the frontend file-size hard cap (`coding-standards.md` §2). It is NOT in the DS02 acknowledged-exceptions list (those are `copy/runner.py` 540, `strings_internal.ts` 646, `api/schemas.ts` 591). The breach predates P14 — `docs/specs/P14-review-state.md` § "Module layout" called it out as a follow-up concern ("extract a small `LibraryHeader.tsx` if convenient") and not a P14 blocker. Likely split lines: the header/progress-chip + walkthrough-toggle block into `LibraryHeader.tsx`, and/or the review-state + cart wiring into a hook. Note: `coding-standards.md` §2 and `docs/specs/P14-review-state.md` disagree on the exact frontend cap (350 vs the 500 DS02 treats as hard) — confirm the canonical number when picking this up.
  **Layman:** One of the library screen's source files has grown too big and should be broken into smaller pieces for readability.
  Kind: refactor.
  Lanes: frontend.
  Source: in-session-2026-06-30 (surfaced during 1060/1061 P14 docs work).
  Resolved (2026-06-30): split LibraryPage.tsx 579→314 lines, under the coding-standards §2 frontend component hard cap (350). The §15-precedence-authoritative cap is 350 (the bullet's 350-vs-500 doubt resolved in favour of coding-standards.md). Non-render logic extracted to new pages/useLibraryController.ts (318 lines) + pure pages/libraryPageHelpers.ts (61 lines); all JSX kept in the page so the source-text structural tests (LibraryPage_error_boundary, landmark_labels) keep asserting the rendered shape. Behaviour-preserving — 323 frontend tests green, tsc -b + eslint clean.

- ✅ [mame-curator-1078] **Surface the "review state isn't snapshotted" caveat in the Snapshots UI.**
  `docs/specs/P14-review-state.md` § "Snapshot policy" specified a one-line caption (`settings.snapshots.stateExclusionNote`) noting that `data/state.yaml` is not snapshotted, so review-state changes cannot be rolled back via Settings → Snapshots (recovery is `activity.jsonl` replay only). That caption was never shipped — `frontend/src/strings_internal.ts` has no such string and `SnapshotsTab.tsx` shows no review-state caveat. Add the caption so the exclusion is visible to the user. Low priority (behavioural gap is documented, just not surfaced in-app).
  **Layman:** The app saves restore-points for your settings but not for your per-game review marks. The screen never tells you that, so add a one-line note.
  Kind: fix.
  Lanes: frontend.
  Source: in-session-2026-06-30 (surfaced by cold-eyes on review_state_spec.md).
  Resolved (2026-06-30): added settings.snapshotsStateExclusionNote string + rendered it as a caption in SnapshotsTab.tsx (both empty + populated states). Text per P14 spec §875. Flat key name (snapshotsStateExclusionNote) to match the existing flat snapshotsXxx convention, not the spec's dotted settings.snapshots.stateExclusionNote. +2 vitest cases.

- ✅ [mame-curator-1088] **Validated `$PORT` contract on both serve entry points.**
  Four exhaustive cases: PORT read at startup; valid (integer
  1024-65535) binds that port; absent (unset or empty) keeps the
  existing 8080 default unchanged; invalid exits non-zero naming the
  value and the range, never a silent fall-back. `run.sh` validates
  right after `PORT=${PORT:-8080}`, before the exec; `serve.py` gained
  `_resolve_port` (--port flag -> $PORT -> 8080) so the direct-CLI
  bypass honours the same contract with the identical message. Pinned
  by 15 tests across both layers and verified by running each path
  (5999, 5998-bypass, 8080-default bound per `ss`; abc/80/99999
  rejected identically on both paths).
  **Layman:** You can now tell MAME Curator which port to use with the PORT setting, and a bad value fails immediately with a clear message instead of a confusing one later.
  Kind: feature.
  Lanes: cli, tooling.
  Source: user-request-2026-08-03.
  Cold-eyes (2026-08-03, 2 lanes, 1 loop): 1 CRITICAL fixed in code —
  rich parsed the offending `$PORT` as markup, so `PORT='[abc]'` printed
  as `PORT=''`, dropping the value the error contract requires verbatim
  (escaped + pinned by a test). Spec section tightened on 6 verified
  findings (exit code pinned to 1, --port exempt from the range check,
  $PORT ignored when the flag is present, leading-zero/whitespace/bounds
  behaviour, ordering vs the config check, corrected "both entry points"
  and the wrong duplicate-check rationale). 3 items filed rather than
  fixed: 1089, 1090, 1091. CI went red on windows-latest first
  (POSIX-only shell test); fixed with a win32 skip plus a local guard
  test for the class, and local-CI.sh now runs as a pre-push hook.

- ✅ [mame-curator-1089] **`run.bat` bypasses the `$PORT` validation contract on Windows.**
  `run.bat:69` defaults `$PORT` to 8080 like `run.sh`, but forwards it as
  `--port %PORT%`. Per the contract an explicit `--port` skips validation,
  so `PORT=abc` reaches argparse (`invalid int value`, exit 2 — which
  `cli/spec.md` exit-code row 2 reserves for usage errors) and `PORT=80`
  reaches the bind. Two candidate fixes: add a `findstr` regex + range
  check to `run.bat`, or simply stop passing `--port` there and let
  `_resolve_port` read the inherited environment (one-line, no batch regex,
  but needs a Windows runner to verify). Neither is verifiable on this
  machine — the check has to land with a CI run as its first execution.
  Progress (2026-09-26): a Windows runner now exists: `ssh wintest`
  (Windows 10, Git installed; alias in ~/.ssh/config, used by DOOM_Ants).
  The user authorised installing whatever testing needs. Python 3.13.15 is
  installed per-user from python.org and verified in a fresh session
  (`python -V` -> 3.13.15; winget fails over SSH with 0x8a15000f). Not yet
  done: uv, clone, config, the fix.
  Chosen fix (the item's second option, matching run.sh): drop the
  unconditional `--port %PORT%` and the `PORT=8080` default. Echo the URL
  only when %PORT% is set, else say the address prints on bind. Run
  `uv run mame-curator serve` and let `_resolve_port` validate %PORT%. No
  batch regex.
  Test plan on wintest:
  1. git clone https://github.com/milnet01/mame-curator.git into
     C:\mame-curator-test.
  2. Run run.bat once so it installs uv itself; expect its "open a new
     window" exit; then `uv --version` in a new ssh session.
  3. Write config.yaml from frontend/e2e/fixtures/config.yaml with
     server.port 8765 and open_browser_on_start false; mkdir the
     data/e2e/source-roms and dest-roms dirs.
  4. Baseline on the unfixed run.bat: PORT=abc shows argparse's exit 2.
  5. After the fix (scp or pull): PORT=abc and PORT=80 fail with the
     named error and exit 1; unset PORT binds 8765 from server.port;
     PORT=8766 binds 8766. Stop the server after each; SSH has no desktop,
     and the config opens no browser.
  Resolved (2026-09-26): run.bat no longer defaults PORT or forwards
  --port; `serve` validates %PORT% and falls back to server.port. The
  Windows host found two more defects that stopped run.bat on every
  machine: a `^` inside the quoted python -c version check (always "too
  old") and a `)` in an echo inside the uv `if (...)` block ("... was
  unexpected at this time"). Both fixed; every uv line now uses `call`.
  Verified on wintest: PORT=abc and PORT=80 exit 1 with the named error;
  unset binds 8765 from server.port; PORT=8766 binds 8766. New
  tests/tools/test_run_bat_port.py runs the real run.bat against a stub
  uv.cmd on CI's windows-latest leg; red on each defect alone, green on
  the fix. cli/spec.md § Entry points updated to match.
  **Layman:** On Windows, a bad PORT setting still produces a confusing error instead of the clear one Linux and macOS now give.
  Kind: fix.
  Source: cold-eyes-2026-08-03 (mame-curator-1088 review).
  Lanes: cli, tooling.

- ✅ [mame-curator-1090] **`serve --port` / `--host` help text claims a config lookup that does not exist.**
  `cli/__init__.py:204-205` — `--host` and `--port` are both described as
  "(overrides config)", but `_cmd_serve` resolves host as `args.host or
  "127.0.0.1"` and port via `_resolve_port`; neither consults config.yaml.
  Either wire the config lookup or reword both help strings. Pre-existing,
  flagged by the user during mame-curator-1088 and deliberately left
  unchanged there.
  **Layman:** The help text for two options says they override your config file, but nothing actually reads the config for them.
  Kind: doc-fix.
  Lanes: cli.
  Source: cold-eyes-2026-08-03 (mame-curator-1088 review).
  Progress (2026-08-04): scope escalated from doc-fix to real wiring on the
  user's call — "connect it" rather than reword the help text. Reason: the
  `server:` block (host / port / open_browser_on_start) already exists in
  `api/schemas.py` ServerConfig, is exposed over the API, and
  `api/routes/config.py:177` returns restart_required=true when it changes
  — a promise nothing can keep, because no code reads it. Contract now
  written in `src/mame_curator/cli/spec.md` (committed, doc only, no code
  yet): precedence flag -> $PORT -> config.yaml `server:` -> built-in
  default; only the `server:` block is read, not the whole AppConfig
  (a full `load_app_config` here would break six tests whose stub config
  is `paths: {}`, and would move failure timing out of the API lifespan);
  `--no-open-browser` becomes real; the browser opens from a daemon thread
  polling until the port accepts TCP, which also fixes the "Unable to
  connect" first-load wart run.sh's blind 2s sleep causes. Knock-on:
  run.sh must forward --port only when $PORT is non-empty (else the config
  layer is unreachable via the primary entry point), and two tests in
  tests/tools/test_run_sh_port.py change with it. The rule-14 /cold-eyes
  gate has NOT yet run on the rewritten spec — that is the next action.
  Progress (2026-08-04): the rule-14 /cold-eyes gate has now RUN on the
  rewritten `cli/spec.md`. Converged by cap at 3 loops, 3 lanes each —
  65 verified findings, 52 fixed (c66cafc, 96440d4, 9a510ff), 13 filed as
  mame-curator-1094, 1 dismissed. The spec is 203 -> 432 lines and is
  implementable; the contract is unchanged in intent from the Progress note
  above, but four things an implementer needs were missing and are now
  pinned:
  (a) layer (3) selection MUST re-derive presence from `args.port` /
  `os.environ["PORT"]` — inferring it from `_resolve_port`'s return
  value lets `server.port` beat an explicit `--port 8080`. Verified by
  executing both forms: the naive `port == DEFAULT_PORT` form passes
  9500 and 9600 cases, so the test surface MUST include an
  8080-vs-9000 pair or the inversion ships green.
  (b) resolution is two STATEMENTS, not one if/else — `$PORT` validation
  stays in stage 1 before any config I/O, or the pinned ordering test
  (`PORT=abc` + missing config must name `abc`) goes red.
  (c) `run.sh` needs THREE changes, not two: dropping `:-8080` without
  guarding the regex block on `[ -n "${PORT}" ]` aborts every default
  bootstrap (verified in bash). The announce line changes too — `URL`
  is built from `$PORT`.
  (d) the wildcard test cannot be a bare `ip_address(host).is_unspecified`
  — it raises on `""` (itself a wildcard) and on any hostname.
  Next action is implementation via /write-code, TDD first.
  Resolved (2026-08-04): implemented in 5933127, TDD. `serve` now resolves port as --port -> $PORT -> server.port -> 8080 and host as --host -> server.host -> 127.0.0.1, reading only config.yaml's `server:` block (never the whole AppConfig, so a config whose other sections are mid-edit still starts). The browser opens from a daemon thread that polls the resolved address until it accepts, replacing run.sh's blind 2 s sleep. All four implementation pins held: layer (3) is selected by re-deriving presence from args.port/$PORT (the 8080-vs-9000 pair is the only test that reds the naive form -- verified by running both); resolution is two statements so the invalid-$PORT error still precedes the config check; run.sh took all three changes; _is_wildcard is the guarded form. run.bat also lost its browser open (two tabs otherwise) -- its unconditional --port stays with 1089. +33 tests; full local-CI green.

- ✅ [mame-curator-1091] **`cli/spec.md` carries pre-existing contract defects two cold-eyes lanes found independently.**
  Both lanes flagged these; all verified against source, none touched by
  mame-curator-1088 (out of its lane):
  (a) `_cmd_serve` returns 130 unconditionally, so `serve` never exits 0 —
  the exit-code table's row 130 names only `_cmd_copy` and row 0 is
  unreachable for serve (FP28 D1 made this deliberate; the table never
  caught up).
  (b) L30 says adding a subcommand needs a dispatch branch in `run()`;
  L93-94 say the opposite and the code agrees with L93 (`set_defaults`).
  (c) L30's handler convention `cli/_cmd_<name>.py` — real layout is
  `cli/commands/<name>.py`.
  (d) L112 "never lets a Python traceback reach the user" contradicts
  FP28 D2, which deliberately lets programmer errors propagate.
  (e) subcommand inventory still lists `copy` and `serve` as planned.
  (f) `serve`'s other exit-1 paths (missing config, missing API extras,
  create_app typed errors, bind OSError) and the `127.0.0.1` host default
  are unspecified; `ConfigError` is missing from the row-1 typed list.
  (g) L120 "out of scope" says `main.py` orchestrates the uvicorn
  lifespan — `_cmd_serve` calls `uvicorn.run` itself.
  (h) `--no-open-browser` is registered but never read by `_cmd_serve`.
  (i) `--port` is never range-checked, so `--port 99999` raises
  `OverflowError`, which the `except OSError` does not catch — a traceback,
  which (d) claims cannot happen. Also `config file not found: {path!r}`
  has the same rich-markup-swallow defect fixed for `$PORT` in 1088.
  **Layman:** The CLI's design document describes several things the code no longer does; worth a clean-up pass so nobody builds from the stale parts.
  Kind: doc-fix.
  Lanes: cli, docs.
  Source: cold-eyes-2026-08-03 (mame-curator-1088 review).
  Resolved (2026-08-04): closed in two halves. Defects (a)-(g) were spec text and were fixed during the cold-eyes gate on cli/spec.md (loops 1-3, 2026-08-04). The code half landed in 5933127: (h) --no-open-browser is now read rather than merely registered; (i) OverflowError is caught at the bind alongside OSError, so `--port 99999` reports exit 1 instead of the traceback (d) claimed could not happen. The rich-markup escape rule is now enforced across all six Console.print sites in _cmd_serve, not just the $PORT message -- the config-not-found path was the likeliest of them to contain brackets.

- ✅ [mame-curator-1092] **Rename the sixteen `docs/specs/<ID>.md` files to `<ID>-<topic>.md`.**
  `docs/standards/spec-format.md` §2 requires `<ID>-<topic>.md`; sixteen
  legacy files (DS01-DS05, FP05-FP08, FP27, FP28, P04, P05, P06, P10, P14)
  carry the bare id. Deliberately not bundled with the 2026-08-03 doc-layout
  migration: ~207 citations across journals, ROADMAP, CHANGELOG and the
  specs themselves would have to move in the same commit, and one broken
  citation is easy to miss in that volume. `P15-cart-curated-library.md`
  already uses the new form, so the directory is mixed until this lands.
  Recorded as override O1 in spec-format.md.
  Resolved (2026-09-26): git mv'd all sixteen to `<ID>-<topic>.md` and
  rewrote 238 citations: 222 `specs/`-prefixed and 16 bare, across docs,
  source comments, tests and CI comments, plus 16 in ten roadmap items
  via amend_body. `journal/<ID>.md` references were left alone, since
  the journals share the bare names. A final grep finds no old name
  outside docs/journal/. spec-format.md O1 is retired, and CLAUDE.md no
  longer mentions legacy names.
  **Layman:** Spec filenames say only an ID; adding a short topic to each makes the folder readable at a glance.
  Kind: doc-fix.
  Source: doc-layout-audit-2026-08-03.
  Lanes: docs.

- 🚫 [mame-curator-1093] **`docs/discovery.md` deliberately not written — do not re-raise.**
  The app-workflow Phase A output `docs/discovery.md` (problem, users,
  success criteria, stack, out-of-scope, distribution) has never existed in
  this project. The 2026-08-03 doc-layout audit flagged it as a gap; the
  user chose to leave it absent, on the grounds that back-filling a
  discovery document for a project already past v1.0.0 produces fiction
  rather than a record of what was actually decided up front. The
  equivalent content, written when it was true, is spread across
  README.md, docs/plans/phase-plan.md and docs/design.md. A future audit
  will flag this again — this bullet is the answer, not a to-do.
  Closed (2026-09-28): dropped rather than left considered, since this
  records a decision not to do the work. The reasoning above stands; do
  not re-raise.
  **Layman:** A "what problem are we solving" document that the workflow normally asks for up front; we decided not to invent one after the fact.
  Kind: doc.
  Source: user-decision-2026-08-03 (doc-layout audit).
  Lanes: docs.

- ✅ [mame-curator-1094] **Fold in the 13 deferred cold-eyes findings on `cli/spec.md`.**
  The /cold-eyes gate on `src/mame_curator/cli/spec.md` converged by cap at
  3 loops (65 verified findings; 52 fixed across commits c66cafc, 96440d4,
  9a510ff). These 13 are verified and unfixed. **Do NOT re-review to
  rediscover them — a fresh loop costs a full multi-agent dispatch to
  regenerate what is already written here. Fold them in directly.**

  MEDIUM:
  1. § Browser — the poll TARGET is undefined for a wildcard bind. The doc
  rewrites only the browser URL to 127.0.0.1; say both the poll target
  and the opened URL use `_is_wildcard(host) and "127.0.0.1" or host`,
  else the poller connects to 0.0.0.0/:: and burns the 300 s budget.
  2. § config layer — three undefined edge cases: a bare `server:` key
  parsing to None, a `server:` value that is a scalar or list, and an
  empty file. Add: absent OR null -> ServerConfig() defaults; any
  non-mapping value -> exit 1.
  3. Exit-1 path 1 reads "`$PORT` set and invalid", omitting the
  precondition § Port states — `$PORT` is not read at all when `--port`
  is present. Reword to "`--port` absent and `$PORT` set and invalid".
  4. § "Subcommand inventory" claims `setup`'s contract is stated below,
  but the paragraph names no flags, no exit codes and no output shape.
  Either add a small flag/exit-code table or file the contract as its
  own item.
  5. The supersession paragraph enumerates P04-http-api.md:856/:859/:885 but omits
  `P04-http-api.md:16`, which states the serve flag surface without
  `--no-open-browser` and with `--port 8080` as a default. Add it and
  declare this spec canonical for the flag surface too.
  6. `_serve_args` blast radius is stated as "all four `_cmd_serve`
  end-to-end tests"; there are five, and only two reach the browser
  decision (the other three exit at port resolution).
  7. The browser log table has four rows but covers five outcomes — row 3
  folds config-false and `--no-open-browser` behind one placeholder,
  while the test surface asks for "each of the four outcomes".
  8. Port 0 and "disabled by config/flag" can both hold; state which log
  line wins (disabled first, then port 0).

  LOW:
  9. `:183` "widens `_resolve_port`'s signature reds all of them" is true
  only for a REQUIRED added parameter; a defaulted one reds nothing.
  10. The layer-3/4 "one read, not two" note is now stated twice (§ table
  and § Port rule 4). Keep the § Port copy, reduce the table to a
  pointer. (dim 1 — the duplication this run otherwise removed.)
  11. Noun drift: "the `server:` section" vs "the `server:` block"; and
  "layer" vs "rule" for the same numbered list.
  12. § Port requires the `$PORT` value "verbatim" while § Entry points
  concedes Python uses `repr` (which quotes and escapes). Say
  "verbatim modulo `repr` quoting".
  13. The TOC lists H2s only, but the doc cross-references § Port, § Host,
  § Browser and § Entry points constantly. Add those four H3s.

  Also recorded, needing a decision rather than an edit:
  - **Reciprocal `docs/specs/P04-http-api.md` edit** (:16, :856, :859, :885) — two
  contract docs still assert opposite exit codes and different flag
  surfaces. This spec declares itself canonical; P04 has not been
  amended. Owner's call.
  - `CLAUDE.md:58` shows `P10 🚧`; P10 closed 2026-07-02 (out of scope for
  this run — CLAUDE.md was not the document under review).
  - `tests/cli/test_serve_port_env.py` and `tests/tools/test_run_sh_port.py`
  docstrings cite this spec's former section name, "serve port
  resolution". Code-side; fold into the mame-curator-1090 commit.

  **Size signal:** the doc went 203 -> 432 lines across the three loops.
  Not past the design point, but if a fourth loop is ever wanted, split it
  (the serve resolution section is now ~55% of the file) rather than
  looping a doc this size again.
  Resolved (2026-09-26): folded in directly, no new review loop. Fixed:
  1 (poll target and URL both use 127.0.0.1 for a wildcard), 2 (server:
  edge cases, recorded as the code behaves and verified by running
  _load_server_config: any falsy value reads as absent, a non-empty
  non-mapping or an empty file exits 1), 3, 4 (setup flag and exit-code
  tables, owner-approved; found mame-curator-1112), 5, 7, 8, 9, 10, 11
  (section->block, layer (3)->rule (3)), 12, 13, the two test docstrings,
  and CLAUDE.md's P10 marker. Already fixed before this pass: 6 (the
  "all four tests" claim is gone) and the reciprocal P04-http-api.md edit (P04
  § Contract and § CLI integration defer to cli/spec.md).
  **Layman:** A doc review found 13 smaller wording and completeness gaps in the CLI contract; they are written up and just need folding in.
  Kind: doc-fix.
  Source: cold-eyes-2026-08-04 (cli/spec.md rule-14 gate, loop 3 deferred tail).
  Lanes: cli.

- ✅ [mame-curator-1096] **Stop the test suite opening real browser tabs.**
  Reported by the user 2026-08-04: "every now and then you open a new
  tab in my browser but the page never loads". Reproduced by inspection
  during the mame-curator-1095 step 4 run.

  Cause: `frontend/screenshots/playwright.config.ts` spawns
  `uv run mame-curator serve --config <repo-root>/config.yaml` with no
  `--no-open-browser`, and that **real** config sets
  `open_browser_on_start: true` (`config.yaml:45`). Every README-screenshot
  run therefore opens a browser tab at `http://127.0.0.1:8080/`; Playwright
  stops the server when the run ends, so the tab lands on a dead port.
  "Every now and then" matches: screenshots are regenerated occasionally,
  not every session.

  Fixed by adding `--no-open-browser` to that `webServer` command. The flag
  is one-way suppression (`cli/spec.md` § Browser), so it cannot force an
  open on against a config saying false. `frontend/playwright.config.ts`
  (the e2e suite) was already safe — its fixture config at
  `frontend/e2e/fixtures/config.yaml:16` sets `open_browser_on_start: false`.

  **A first diagnosis blamed the CLI test suite and was wrong** — recorded
  because the wrong version was reported to the user. Every serve path in
  `tests/cli/` does suppress the open: `test_serve_config_layer.py` and
  `test_config_location.py` default `no_open_browser=True`,
  `test_fp28_serve_signal.py` passes it explicitly,
  `test_serve_port_env.py`'s remaining calls exit on a bad `$PORT` before
  the browser step, and `test_serve_browser.py` replaces `serve_mod`'s
  whole `threading` module so no poller thread is ever started. The claim
  came from counting `webbrowser` mentions per file instead of reading the
  call sites.

  Not a production defect — the poller behaves as `cli/spec.md` § Browser
  specifies.
  **Layman:** Running the tests sometimes pops open a browser tab that never loads — the tests are launching a real browser instead of a pretend one.
  Kind: fix.
  Source: user-report-2026-08-04.
  Resolved (2026-08-04): `--no-open-browser` added to the screenshots
  Playwright `webServer` command. One-line config change; no test or
  production-code change needed.
  Superseded as an explanation (2026-08-04): the user reported tabs still
  opening after this shipped, so the screenshots config was a real defect
  but not the reported symptom's cause. The fix stands — that config did
  open a tab against a server Playwright then killed. The open symptom
  moves to mame-curator-1097, which carries the ruled-out list and an
  instrument-don't-read investigation plan.

- ✅ [mame-curator-1097] **Browser tabs still open unbidden — cause not yet found.**
  Reported again by the user 2026-08-04, AFTER mame-curator-1096 shipped:
  "Browser tabs are still being opened." So 1096's fix — real, and worth
  keeping — was not the cause of what the user is seeing, or not the only
  one. No verified cause at the time of writing. Do NOT guess a third
  time; the first two guesses cost more than they returned.

  **Ruled out, with evidence (do not re-check these):**
  - The CLI test suite. Every `_cmd_serve` call site in `tests/cli/`
  suppresses the open: `test_serve_config_layer.py` and
  `test_config_location.py` default `no_open_browser=True`,
  `test_fp28_serve_signal.py` passes it explicitly,
  `test_serve_port_env.py`'s remaining calls exit on a bad `$PORT`
  before the browser step, and `test_serve_browser.py`'s
  `_serve_capturing_thread` replaces `serve_mod`'s whole `threading`
  module so no poller thread ever starts.
  - The e2e Playwright suite: `frontend/e2e/fixtures/config.yaml` sets
  `open_browser_on_start: false`.
  - The screenshots Playwright suite: fixed in 1096 (`--no-open-browser`
  added). Real defect, still fixed, evidently not the reported symptom.

  **First thing to capture next session — ask the user, don't infer:**
  the tab's URL and port, and what was running when it appeared. A port
  that is not 8080 immediately exonerates this project. The symptom
  ("opens, never loads") only says something called a browser opener at a
  dead address.

  **Investigation plan — instrument, don't read more code.** Two code
  audits have now produced two wrong answers, which is the signal to
  measure instead. Put a logging shim early on `PATH` that records
  `$PPID`, the full argv and a timestamp before exec'ing the real binary,
  for `xdg-open` and for the browser binary itself; then reproduce by
  running `./local-CI.sh` and `uv run pytest` separately. The shim names
  the caller, which no amount of grepping can. Widen beyond this repo if
  nothing fires: the user runs several projects on this machine
  (finbreak, OneUp, RetroDB all spawn servers or Playwright), and a KDE
  session restore or another agent session are equally consistent with
  the evidence. Nothing yet rules out a cause outside this project.
  **Layman:** Something still pops open a browser tab that never loads, and the two things we blamed so far were not it.
  Kind: investigate.
  Source: user-report-2026-08-04.
  Resolved (2026-08-04): the user supplied the decisive datum — the tab's
  URL was `127.0.0.1:58019`, an OS-assigned ephemeral port, not 8080.
  That shape pointed straight at
  `tests/cli/test_fp28_serve_signal.py::test_serve_returns_130_on_keyboard_interrupt`,
  the only test in the suite that spawns a REAL `mame-curator serve`
  subprocess: it binds `_find_free_port()`, and `_build_minimal_config`
  writes no `server:` block, so `open_browser_on_start` stayed at its
  `True` default and no in-process patch could reach a separate process.
  The server bound, the poller opened a real tab, and the test's SIGINT
  then killed the server behind it — "opens, never loads", exactly.
  Marked `@pytest.mark.slow`, so it runs in the FULL suite only (not the
  `pytest-fast` pre-commit hook), which is why it was intermittent and
  why it fired on pushes: the pre-push hook runs `local-CI.sh`.

  Fixed by passing `--no-open-browser` in the subprocess argv. One line;
  cannot affect the assertion, which is about the signal path.

  **Why two earlier diagnoses missed it:** both were code audits that
  generalised from a grep. The first blamed the CLI suite wholesale
  without reading call sites; the second saw `no_open_browser=True` on
  the OTHER test in this very file and concluded the file was clean. The
  lesson is the one this bullet already carried: the user's one-line
  observation (a port number) outperformed two rounds of reading.

- ✅ [mame-curator-1106] **Move dev tools from the `dev` extra to a `[dependency-groups]` dev group.**
  A plain `uv sync` is an exact sync that excludes extras, so it strips
  mypy, ruff, pytest and pytest-cov. The next `uv run` then fails in ways
  that read as broken code. uv installs the `dev` dependency group by
  default, so moving the tools there removes the trap.
  Scope: pyproject.toml, uv.lock, ci.yml, local-CI.sh, CLAUDE.md's setup
  command and trap note. Launchers keep `--inexact` and add `--no-dev` so
  end users do not download dev tools.
  Decided by the user 2026-09-26: keep the launcher fix and also move the
  dev deps.
  Resolved (2026-09-28): [project.optional-dependencies].dev became
  [dependency-groups].dev; ci.yml, release.yml, local-CI.sh, README,
  CONTRIBUTING and CLAUDE.md use a plain `uv sync`; the launchers add
  --no-dev. Verified: plain sync keeps mypy, `--extra dev` now errors, and
  the launcher sync removes nothing. test_dev_dependency_group.py locks it,
  and the pre-release pin test now scans dependency groups too.
  **Layman:** A common setup command quietly deletes the developer tools; this makes that command keep them.
  Kind: chore.
  Source: user-request-2026-09-26.
  Lanes: packaging, ci.

- ✅ [mame-curator-1107] **Alternatives drawer shows '0 versions in this family' when the alternatives request fails.**
  useAlternatives sets no throwOnError, and LibraryPage passes
  `alternatives.data?.items ?? []` with no isError check. On a failed
  request the query is no longer pending, data stays undefined, and the
  drawer renders the empty-family subtitle. The ErrorBoundary around the
  drawer only catches render throws, so it never sees this. Found while
  fixing mame-curator-1100, which covers the pending case only. The
  games grid already has an error path (LibraryErrorPanel); the drawer
  needs its own.
  Resolved (2026-09-28): LibraryPage passes error / onRetry / retrying to
  AlternativesDrawer, using the games grid's sticky-error rule (FP26-V).
  The subtitle reads "Couldn't load the other versions of this game." with
  a Try again button. Regression test in LibraryPage_loading_state.test.tsx.
  **Layman:** If the app cannot load a game's other versions, the panel wrongly says there are none instead of saying something went wrong.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: frontend.

- ✅ [mame-curator-1108] **Vite build warns that a JS chunk exceeds the chunk-size warning limit.**
  `npm run build` prints the rolldown chunk-size warning and suggests
  `build.rolldownOptions.output.codeSplitting` or raising
  `build.chunkSizeWarningLimit`. Seen 2026-09-26 while building for
  mame-curator-1100/1102. Decide between splitting (e.g. lazy routes or a
  vendor chunk) and raising the limit to match the size-limit budget the
  P06 spec sets. Unverified whether it predates this session.
  Resolved (2026-09-28): raised build.chunkSizeWarningLimit to 700 kB in
  vite.config.ts with the reasoning inline. The entry chunk is ~163 kB
  gzipped against P06's 350 kB gzipped budget, and non-Library routes are
  already lazy, so splitting would not shrink the first load. The budget's
  own CI gate was never built; filed separately.
  **Layman:** The app's main code file is large enough that the build tool warns it may load slowly.
  Kind: perf.
  Source: in-session-2026-09-26.
  Lanes: frontend.

- ✅ [mame-curator-1109] **BIOS resolver copies `<biosset>` option names and clone parents as BIOS romsets.**
  Split from mame-curator-1103. copy/bios.py and copy/spec.md add every
  `<biosset name>` as a romset; those are BIOS option names (euro,
  japan, unibios10), not zips. It also adds every romof target, so a
  clone's parent (puckman for pacman) is copied as "BIOS".
  Decided by the user 2026-09-26: copy only machines MAME marks as a
  BIOS (`isbios="yes"`); the parser must record that flag in the chain.
  The copy/spec.md amendment runs the review-contract gate before code
  (global rule 14). Fixing this makes files_total honest.
  Resolved (2026-09-26): the listxml chain records every machine with an
  `is_bios` flag; resolve_bios_dependencies walks romof and keeps only
  isbios machines, never <biosset> option names or non-BIOS parents, and
  warns only for an absent winner. api/routes/games.py badges and filters
  on that predicate, with the filter now keeping the badged games.
  copy/spec.md was amended and cold-reviewed first (2 loops, capped; log in
  docs/reviews/copy-spec-loop-log.md). Five tests that encoded the old
  contract were re-fixtured; a mutation probe kills every mutant of the
  parser, resolver, badge and filter.
  **Layman:** Copying games tries to copy dozens of files that don't exist and copies parent games you didn't pick.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: copy, parser.

- ✅ [mame-curator-1110] **Copy modal shows a bare 'BIOS warning' instead of which BIOS and why.**
  Split from mame-curator-1103. useCopySession's bios_warning case reads
  `payload.message`; the server sends `{name, kind}` (jobs.py, JobManager.start),
  so every warning falls back to the literal "BIOS warning". Render the
  name and a readable kind (e.g. missing_from_listxml).
  Resolved (2026-09-26): useCopySession builds each warning from the
  payload's `name` and `kind` through `strings.copy.biosWarning`, e.g.
  "sf2: not in MAME's machine list (listxml), so its BIOS can't be worked
  out". Locked by a useCopySession test run red first (it received
  "BIOS warning"). Once mame-curator-1109 lands, the spurious sf2-style
  warnings stop; the text still applies to genuine listxml mismatches.
  **Layman:** The copy window warns about a BIOS problem without saying which BIOS or what is wrong.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: frontend.

- ✅ [mame-curator-1111] **GET /api/copy/status returns 404 when the job finished before the client subscribed.**
  JobManager sets `_current = None` on finish and abort, and copy_status
  raises JobNotFoundError when `jobs.current is None`. A copy that ends
  before the frontend's EventSource connects therefore gets 404: no
  job_started, no job_finished, and the modal sits on "Copying" with no
  total. This is the likely cause of the unreproduced "0 / 0" half of
  mame-curator-1103. Found 2026-09-26: test_c1_subscriber_after_start_sees_job_started_via_history_replay
  failed 3 of 8 runs (`assert 404 == 200`) once mame-curator-1109 made
  fixture copies faster. That test's docstring claims replay covers
  "worker already terminated"; it does not.
  Resolved (2026-09-26): JobManager keeps the last retired job as `_last`;
  `replayable` returns the current job or that one, and both copy_status
  and the event iterator use it. A late subscriber gets the full replay,
  job_started to job_finished; 404 now means no job has run since
  startup. Locked by tests/api/test_mame_curator_1111_status_after_finish.py,
  which waits for the job to retire first (deterministic red: 404). The
  flaky C1 test passed 8 of 8 afterwards. Mutation probe kills both parts.
  **Layman:** If a copy finishes very quickly, the progress window never learns it started or finished.
  Kind: fix.
  Source: in-session-2026-09-26.
  Lanes: api.

- ✅ [mame-curator-1112] **`mame-curator setup` prints a traceback when stdin closes mid-prompt.**
  `_prompt_path` calls `rich.prompt.Prompt.ask`, which raises `EOFError` on
  a closed stdin; nothing catches it, so `setup </dev/null` without all
  four path flags dumps a traceback (exit 1). Verified 2026-09-26.
  cli/spec.md § "Errors the CLI catches" forbids tracebacks. Fix: catch
  `EOFError` in `_cmd_setup` and print a one-line error naming the
  missing flags, exit 1; decide whether Ctrl-C (`KeyboardInterrupt`)
  maps to 130 like `copy`. Found while writing setup's flag and exit-code
  table for mame-curator-1094.
  Resolved (2026-09-26): _cmd_setup catches EOFError around the four
  prompts and prints one error line naming --source-roms, --source-dat,
  --dest-roms and --retroarch-playlist, exit 1. Test
  test_setup_closed_stdin_exits_1_without_traceback was red first on
  EOFError. A real `setup </dev/null` run now exits 1 with that line.
  Ctrl-C left unchanged: making it 130 would be a new contract choice,
  not this defect. cli/spec.md's setup exit table updated in the same
  commit. The section was cold-read by retroarch-1c earlier the same
  day; none of its statements were false.
  **Layman:** Running the setup step with no keyboard attached crashes with a wall of Python text instead of a clear message.
  Kind: fix.
  Source: in-session-2026-09-26 (mame-curator-1094 fold-in).
  Lanes: cli.

- ✅ [mame-curator-1113] **Declare which `docs/standards/` files are owned here, not drifted copies of the global set.**
  `~/.claude/tools/align-report` (2026-09-26) reports commits.md,
  coding.md, documentation.md, roadmap-format.md and testing.md as
  UNDECLARED: they share the global standards' names, barely overlap
  them, and carry no OWNED-HERE marker. spec-format.md reads PARTIAL
  (upstream v1 plus overrides O1-O4, per CLAUDE.md). Each needs an
  OWNED-HERE marker or a rename to a `-overrides` file per
  `~/.claude/standards/README.md`. Also reported: no
  `docs/standards/versioning-overrides.md`. Not gaps, deliberate: the
  repo-local `core.hooksPath` (pre-commit's pre-push runs local-CI.sh)
  and the missing commit-msg hook (Conventional Commits, not
  `<ID>: <description>`).
  Progress (2026-09-26): spec-format.md is NOT an owned standard.
  CLAUDE.md § Authoritative docs calls it "upstream v1 verbatim +
  overrides O1-O4", and align-report shares 33 of 35 headings. That is
  a pre-change fork per global CLAUDE.md rule 14a: extract O1-O4 into
  docs/standards/spec-format-overrides.md, delete the fork, and repoint
  CLAUDE.md and the skeletons beside it. Check first for a MIRROR BEGIN
  marker; rule 14a says the sanctioned mirror is not dismantled. The
  other five files still need OWNED-HERE or an override rename.
  Resolved (2026-09-27, bae14ef):
  coding/commits/documentation/testing.md carry OWNED-HERE markers (slot
  pointers into coding-standards.md). spec-format.md's O1-O4 moved
  verbatim to spec-format-overrides.md; the v1 copy and both skeleton
  copies deleted (global read in place). roadmap-format.md was a stale
  upstream copy, not owned: deleted, references repointed to the global
  file. check-copied-standards: clean. versioning-overrides.md not added
  and not assessed: release tags (vX.Y.Z) match the global form; a full
  comparison with the global versioning.md was not done.
  **Layman:** Some of the project's rule documents share names with the machine-wide ones without saying which one is in charge here.
  Kind: doc.
  Source: peer-claude-2a-2026-09-26 (align-report).
  Lanes: docs.

- ✅ [mame-curator-1114] **Settings → Updates still tells users the apply flow "ships in Phase 7".**
  `frontend/src/strings_internal.ts` has the update-available message
  "Update available: X → Y. Apply flow ships in Phase 7.", and
  `components/settings/UpdatesTab.tsx` carries a comment saying Phase 7
  will swap it. Phase 7 shipped long ago. Decide whether an apply-update
  flow is still planned: if so, say "not available yet" without a phase
  name; if not, tell the user how to update (re-run the launcher after a
  `git pull`, or download the new release once 1095 ships). Found
  2026-09-26 while fixing the same stale wording on the Help page (1063).
  Resolved (2026-09-28): in-app self-update is mame-curator-1010
  (considered, post-v1), so the banner now gives the manual steps: close
  the app, `git pull`, start again with run.sh / run.bat. Stale Phase 7
  comments in strings_internal.ts and UpdatesTab.tsx now cite 1010.
  When 1095's bundles ship, this wording must change for bundle users.
  Regression test in SettingsPage_render.test.tsx.
  **Layman:** The Updates tab promises a feature by an old internal phase name that means nothing to users.
  Kind: ux.
  Source: in-session-2026-09-26 (mame-curator-1063).
  Lanes: frontend.

- ✅ [mame-curator-1115] **coding-standards.md says pre-commit runs frontend eslint/prettier; it does not.**
  The pre-commit bullet in docs/standards/coding-standards.md lists frontend
  `eslint`/`prettier` among pre-commit hooks. .pre-commit-config.yaml has
  no such hook: both run only via the `local-ci` hook (local-CI.sh) at
  pre-push. It also lists `pytest -q -x`, while the hook id is pytest-fast.
  Found while closing mame-curator-1075.
  Resolved (2026-09-27, 11f5b67): the line now splits per-commit hooks
  from the pre-push local-CI.sh run and names .pre-commit-config.yaml as
  the source of truth. Correction to the body above: the pytest-fast
  hook's entry IS `pytest -q -x` (plus --no-cov), so that part was
  right; bandit and the API type-sync check were the real omissions.
  **Layman:** A project rule document describes the automatic checks slightly wrongly.
  Kind: doc-fix.
  Source: in-session-2026-09-27 (mame-curator-1075).
  Lanes: docs.

- ✅ [mame-curator-1116] **copy/spec.md § CLI lists a `--config` flag the copy command does not have.**
  The spec says `copy` requires `--config <path>` carrying
  paths.source_roms, dest_roms and retroarch_playlist. The parser in
  cli/__init__.py takes --dat, --listxml, --filter-report, --source and
  --dest instead, and has no playlist option (it writes <dest>/mame.lpl).
  Either correct the spec or add the flag; decide which. Found while
  closing mame-curator-1104.
  Resolved (2026-09-27): spec corrected, no flag added (owner's call).
  Beyond --config, § CLI also listed nonexistent --decisions /
  --auto-keep and an append-decision prompt, and omitted
  --dat/--source/--dest; all now match cli/__init__.py and _cmd_copy's
  exit codes.
  **Layman:** The copy command's reference page lists an option the command doesn't actually accept.
  Kind: doc-fix.
  Source: in-session-2026-09-27 (mame-curator-1104).
  Lanes: copy, docs.

- ✅ [mame-curator-1117] **CLAUDE.md cites retired global rule numbers and dead skill names.**
  Found during the 2026-09-27 history sweep (CFG-0492), left in place
  because a sweep moves pedigree and does not fix stale rules:
  - line "Layered on ~/.claude/CLAUDE.md (global rules 1–12, with
    Karpathy clarity / surgical-edit at 8–12)": global rules 1–5, 8,
    10, 11 and 13 are retired into the standards.
  - § "Karpathy clarity (global 8–12)" maps onto those retired numbers.
  - `/audit` and `/indie-review` (session start item 4, § Closing a
    phase) are dead names; successors are check-code and review-code.
  - the module-spec bullet names `docs/specs/<ID>.md`; since
    mame-curator-1092 the shape is `<ID>-<topic>.md`.
  - /mnt/Games/CLAUDE.md forbids counts and sizes in documents; this
    file keeps "~48 MB / 43k machines" and "the five that must pass".
    Decide whether the parser figure is calibration worth keeping.
  Resolved (2026-09-27, 363a81a): all five points fixed. The parser size
  figure was dropped rather than kept as calibration ("too large to load
  whole" carries the rule).
  **Layman:** The project's instruction file for Claude still points at some rules and tools that have since been renamed or retired.
  Kind: doc-fix.
  Source: in-session-2026-09-27 (CFG-0492 sweep).
  Lanes: docs.

- ✅ [mame-curator-1118] **Read -listxml once instead of four times at startup.**
  build_world calls parse_listxml_cloneof, _bios_chain, _disks and
  _driver_status, each a full iterparse over the ~300 MB listxml
  (5.5-8.7 s per pass measured 2026-09-27 on listxml-0.287.xml). One
  pass collecting all four would cut library load time by most of that.
  Deferred from mame-curator-1099 by the owner, who chose the simpler
  fourth pass first.
  Resolved (2026-09-28): parse_listxml returns ListxmlFacts (cloneof,
  bios_chain, disks, driver_status) from one iterparse; the four
  parse_listxml_* functions are wrappers over it. build_world and the
  filter / copy subcommands call it once. Measured on listxml-0.287.xml:
  5.7 s for all four facts versus ~5.6 s per single-fact pass before.
  Tests: tests/parser/test_mame_curator_1118_single_pass.py,
  tests/api/test_mame_curator_1118_listxml_once.py (counts opens).
  **Layman:** The app reads the same big MAME file four times when it starts; reading it once would make startup much faster.
  Kind: perf.
  Source: in-session-2026-09-27 (mame-curator-1099).
  Lanes: parser, api.

- ✅ [mame-curator-1119] **Write `docs/standards/versioning-overrides.md` naming this project's breaking surfaces.**
  align-project (2026-09-28) reported the file missing. The global
  versioning.md asks each project to name what counts as breaking and
  supplies no list, so "is this a major bump?" has no written answer
  here. Likely surfaces to decide on: the config.yaml format, the HTTP
  API, CLI flags and subcommands, and the playlist / copy output layout.
  Deferred by the user during the CFG-0645 workflow move, to keep that
  change focused.
  Resolved (2026-09-28): docs/standards/versioning-overrides.md written;
  owner rulings: HTTP API internal; config key rename/removal migrates or
  is MAJOR; browser cart is a surface, other browser settings are not.
  review-contract (genre standard) ran 3 loops, 10 verified findings
  fixed, capped calm; log in docs/reviews/versioning-overrides-loop-log.md.
  CLAUDE.md's stale "no shims pre-v1.0.0" line now points at the file.
  **Layman:** Write down which kinds of change would break things for existing users, so version numbers say so honestly.
  Kind: doc.
  Source: align-project-2026-09-28 (CFG-0645).
  Lanes: docs.

- ✅ [mame-curator-1120] **Add the size-limit CI gate P06 specifies for the initial JS bundle.**
  docs/specs/P06-frontend-mvp.md § Architecture notes requires an initial
  JS budget of 350 kB gzipped "enforced by a CI gate using size-limit",
  read from a package.json "size-limit" array. No such array, dependency
  or CI step exists. Found while closing mame-curator-1108, which raised
  Vite's raw-size warning limit on the strength of that budget (entry
  chunk ~163 kB gzipped on 2026-09-28). Either add the gate to ci.yml and
  local-CI.sh, or amend the spec to drop it.
  Resolved (2026-09-28): size-limit 14.1.0 + @size-limit/file are dev
  dependencies. frontend/package.json declares the budget (every
  dist/assets/*.js chunk, gzipped, at most 350 kB), and `npm run size`
  checks it. ci.yml, release.yml and local-CI.sh run it right after the
  build. Measuring every chunk bounds the first load however Vite splits
  the code. On 2026-09-28 it measured 228.97 kB, and a 100 kB limit
  fails the step (exit 1).
  tests/docs/test_mame_curator_1120_size_limit.py pins the config and
  the wiring.
  **Layman:** Nothing currently stops the app's startup download from growing past its agreed size; this adds a check that fails the build if it does.
  Kind: perf.
  Source: in-session-2026-09-28 (mame-curator-1108).
  Lanes: frontend, ci.

- ✅ [mame-curator-1122] **Triage zizmor's findings on ci.yml and release.yml.**
  `zizmor --format plain .github/workflows/ci.yml .github/workflows/release.yml`
  on 2026-09-28: unpinned-uses (High) is 17 of the 35, so it is the class
  to answer first, by SHA-pinning the actions or recording why tags are
  kept. The rest: artipacked 8 (Low), excessive-permissions 4 Medium + 1
  High, cache-poisoning 3 (High, in release.yml: a cache restored in a
  release build), unsound-ternary 1, superfluous-actions 1 (Informational,
  softprops/action-gh-release). All predate this session; it changed only
  the `uv sync` lines. No project CI step runs zizmor today.
  Resolved (2026-09-28): the user chose SHA pins plus Dependabot. Every
  action is pinned to its latest release's commit with a `# vX.Y.Z`
  comment (checkout v7.0.1, setup-uv v10.2.0, setup-node v7.0.0,
  upload-artifact v7.0.1, download-artifact v8.0.1);
  .github/dependabot.yml proposes weekly grouped bumps. Both workflows
  default to `contents: read`, and only release's publish job gets
  `contents: write`. Every checkout sets persist-credentials: false.
  release.yml restores no uv or npm cache. The publish step uses the
  runner's `gh release create`, not softprops/action-gh-release, which
  also removes the unsound ternary. `zizmor` reports no findings and
  `actionlint` passes. release.yml also gains the Prettier step ci.yml
  has (review-code 2026-09-28, lane 03). No CI step runs zizmor yet.
  **Layman:** A security checker for the automated build scripts found 35 things to look at, mostly third-party build steps referenced by a movable tag instead of a fixed version.
  Kind: security.
  Source: check-code-2026-09-28.
  Lanes: ci.

- ✅ [mame-curator-1123] **Fix the small shellcheck and typos hits check-code reported.**
  shellcheck SC2164 at local-CI.sh:60, a `cd` with no `|| exit`
  (line dates from 2026-07-03). typos: `ded` (CHANGELOG.md), `togglable`
  (ROADMAP.md and tests/docs/test_ds05_test_count_stable.py),
  `unparseable` (src/mame_curator/parser/spec.md). The many `mis-` hits
  are hyphenated prefixes, a recorded false positive. Changelog and
  roadmap text must change via changelog_log / roadmap_log.
  Resolved (2026-09-28): local-CI.sh's cd now ends `|| exit 1`
  (shellcheck clean). Every typos hit was a false positive, so a new
  _typos.toml records them: commit ids, accepted variants (togglable,
  unparseable), MAME/PyInstaller terms (fullset, datas), acronym
  plurals, and it excludes frontend/dist/ and third-party JSON fixtures.
  `typos .` now exits 0 on the whole tree.
  **Layman:** Tidy one unsafe line in the local test script and a few misspellings.
  Kind: chore.
  Source: check-code-2026-09-28.
  Lanes: tooling, docs.

- ✅ [mame-curator-1124] **Clear the 11 npm audit advisories in the frontend dependencies.**
  `npm audit` in frontend/ on 2026-09-28 reported 11 advisories (5 moderate,
  6 high), the same count before and after mame-curator-1120's size-limit
  install, so they predate it. Direct packages: react-router (high),
  dompurify, vitest and @vitest/coverage-v8 (moderate). Transitive:
  undici, postcss, nanoid, brace-expansion, browserslist,
  baseline-browser-mapping, @vitest/mocker. npm reports a fix available
  for every one. Also noted by the same install: msw 2.14.6 has install
  scripts not covered by `allowScripts`.
  Resolved (2026-09-28): `npm audit fix` cleared 8 advisories and `npm
  update` cleared the vitest ones, so `npm audit` reports 0. Every
  frontend package is now at the newest version inside its declared
  range (lockfile only). Prettier 3.9 re-flowed two union types, a
  layout-only change, and the API type sync still passes. lint, format,
  build, size and vitest pass (367 tests). The entry chunk grew from
  about 161 kB to 179 kB gzipped, for a total of 249.47 kB against the
  350 kB budget. The msw install-scripts notice is left as is. Major
  upgrades are mame-curator-1125.
  **Layman:** Some of the web app's building blocks have known security fixes waiting; this updates them.
  Kind: security.
  Source: in-session-2026-09-28 (mame-curator-1120).
  Lanes: frontend.

- ✅ [mame-curator-1125] **Move the frontend to its dependencies' new major versions.**
  `npm outdated` on 2026-09-28, after mame-curator-1124 brought everything
  to the newest in-range version, still lists these as behind by a major:
  react-router 7.18 → 8, typescript 6 → 7, vitest and
  @vitest/coverage-v8 4 → 5, jsdom 29 → 30, framer-motion 12 → 13,
  @testing-library/jest-dom 6 → 7, and @types/node 24 → 26 (engines pins
  Node 24, so @types/node stays on 24 unless engines moves). Standing
  rule: latest by default, and any pin-back is logged in the Version-break
  registry (coding-standards §8). Take them one at a time, since router
  and TypeScript majors can need code changes. Run the full gate and the
  Windows box after each.
  Progress (2026-09-28): done, and every frontend check passes after
  each: jest-dom 7 and jsdom 30 (9746f88), and vitest plus
  @vitest/coverage-v8 5 (the next commit). Still to do, one at a time:
  framer-motion 13, typescript 7, react-router 8. Run after each: `cd
  frontend && npm run lint && npm run format && npm run build && npm run
  size && npm test`, then commit with rebuilt dist if dist changes.
  @types/node stays on 24 while package.json engines pins Node 24.
  Resolved (2026-09-28): framer-motion 13 (269bc1e) and react-router 8
  (a30bf27) went in with no code changes. TypeScript 7 is held on 6
  (497bb8a): typescript-eslint 8.70.1 accepts only typescript <6.1.0.
  The Version-break registry row carries the re-test trigger.
  **Layman:** Several of the web app's building blocks have big new versions; this upgrades them one at a time, checking nothing breaks.
  Kind: chore.
  Source: in-session-2026-09-28 (mame-curator-1124).
  Lanes: frontend.

- ✅ [mame-curator-1134] **Vitest failed once in the pre-push gate, then passed twice.**
  On 2026-10-15 the pre-push gate on commit 65257b3 (docs and a
  comment only) failed at Vitest. A standalone `npx vitest run`
  then passed all tests, and the retried push passed the whole gate.
  The failing test is unknown: only the gate's last lines were kept.
  Next time it fires, keep the full gate log and name the test.
  2026-11-02: seen again while building ccbdfbd. Two
  GuidePage_entry.test.tsx tests failed at machine load about 36; alone
  that file failed once and passed twice; the full rerun was green.
  2026-11-05: local-CI.sh Vitest failed 6 of 699 at load average 69 on
  12 cores (other sessions' builds). Rerunning the 4 files alone still
  failed 4: findBy waits and a 5 s test timeout. No frontend file had
  changed since a green 699. Load, not code; a fix would be longer waits
  for slow machines.
  2026-11-05 04:53: push gate at 0dffa41 failed Vitest with 22 "Failed
  to start forks worker ... Timeout waiting for worker to respond" at
  load average 40; the 63 files that started passed (403 tests). A
  second load symptom: worker start-up, not test waits.
  2026-12-05: push gate at 3d22f77 failed GuidePage_entry.test.tsx INV-1
  ("Unable to find role=heading Which games would you like?") with 4
  project gates sharing the machine, load about 15-20; that file alone
  passed 3 of 3. Full log: Scratchpad pre-push/gate-3d22f776b8c4.log.
  Sighting 2026-12-06 at load 22: a full Vitest run failed
  App_route_failures "Settings says so instead of loading forever" and
  GuidePage_entry INV-1 (a waitFor/findBy timed out); the same two files
  failed once then passed twice alone, and the full suite passed at load
  12.
  2026-12-24: Vitest no longer fails on a busy machine. Pushed as
  d719e0f, not yet released.
  **Layman:** The frontend tests failed once for no clear reason during a push, then passed on their own and on the retry; find the unreliable test.
  Kind: investigate.
  Source: in-session-2026-10-15.
  Lanes: frontend.

### 🧪 Test Audit 2026-05-20

Framework: pytest (backend) + vitest (frontend) · Files scanned: 167
(113 backend + 54 frontend = 50 vitest + 4 Playwright) · Dimensions: all 18
· Raw findings: ~33 · Fixed inline: 14 (all count-neutral
correctness / assertion-quality / slow-marker fixes + 1 pre-existing red
test) · Deferred below: 1065–1070 (grouped) · Suite green at fold-in:
761 backend + 320 frontend tests at 87.51 % coverage. Several lower-severity
nits re-confirmed already-open FP31 items and were **not** re-filed:
`_seed_existing_playlist` dedup ([mame-curator-1054] c), world-lock
parametrize ([mame-curator-1055] a), `test_routes_copy.py:79` vacuous
pass ([mame-curator-1052]), `fireEvent`→`userEvent`
([mame-curator-1048]), `@pytest.mark.asyncio` cleanup
([mame-curator-1050]), `_url_cache` white-box ([mame-curator-1055] i),
retroarch-not-executable coverage ([mame-curator-1055] b).

**Pre-existing failure fixed inline (no roadmap entry):** `main` was red at
HEAD — `tests/docs/test_arch_diagrams.py::test_claude_md_architecture_diagram_matches_source_tree`
failed because CLAUDE.md's architecture diagram gained a `frontend/` row
(cold-eyes docs sweep, commit `7ff03ec`) but the CLAUDE.md arch test lacked
the `frontend/` exception its `README.md` sibling already carried. Root-caused
by mirroring the README exception — a test-asymmetry defect (dimensions 1 +
10), itself a legitimate test-audit catch.

**Deferred to roadmap (this sub-section):**

- ✅ [mame-curator-1065] **Test-audit 2026-05-20 — dedup nits beyond [mame-curator-1054].**
  (a) `tests/api/test_fp21_fixes.py` — extract a
  `_make_job(tmp_path, history=0)` helper for the byte-identical
  CopyPlan+Job construction (chunk c-001). (b)
  `frontend/.../CartBar.test.tsx` — extract `renderCartBar(overrides)`;
  5 tests inline the full 8-prop render block (chunk fc-002). (c)
  `frontend/.../CopyModal.test.tsx` — extract `openAbortPrompt()`; 3
  abort-path tests repeat render+cancel-click (chunk fc-002). (d)
  `frontend/.../StatsPage.test.tsx` — hoist the 3 identical renders into
  `beforeEach` (chunk fc-005). (e) `frontend/.../ActivityPage.test.tsx:50`
  — use the file's own `renderAt` helper instead of an inline render
  (chunk fc-005). (f) `frontend/.../LibraryPage_error_boundary.test.ts:39`
  — extract `findLastJsxOpenTag()`; the regex+while-loop is copy-pasted
  across both `it` blocks (chunk fc-001). (g)
  `tests/updates/test_snaps.py:154,175` — extract the shared
  overwrite/force setup. Kind: refactor. Lanes: backend tests, frontend
  tests. Source: test-audit-2026-05-20.
  Resolved (2026-06-10): helpers extracted — `_make_job()` (a);
  `renderCartBar()`/`cartBarProps()` (b); `openAbortPrompt()` (c);
  `beforeEach` render (d); `renderAt()` reuse (e); `findLastJsxOpenTag()`
  (f); (g) folded into 1066(b)'s parametrized snaps test. 764 backend +
  320 frontend tests green; ruff/format/mypy/bandit/eslint/tsc clean.
  Kind: refactor.
  Source: test-audit-2026-05-20.
  Lanes: backend tests, frontend.

- ✅ [mame-curator-1066] **Test-audit 2026-05-20 — verbosity / parametrize polish beyond [mame-curator-1055] (a).**
  (a)
  `tests/api/test_routes_copy.py:36` — parametrize the r22/r23/r24 shape
  tests (chunk c-002). (b) `tests/updates/test_snaps.py` — parametrize the
  `force=False/True` overwrite pair (chunk c-010). (c)
  `frontend/.../useValidateCart.test.tsx:41-56` — `it.each` for the
  all-existing / all-missing pair (chunk fc-004). (d)
  `tests/filter/test_drops.py:150` — split the 4-predicate
  `…_mechanical_false_keeps_them` test so a failure names the offending
  predicate (chunk c-006). Kind: refactor. Lanes: backend tests, frontend
  tests. Source: test-audit-2026-05-20.
  Resolved (2026-06-10): parametrized — r22/r23/r24 →
  `test_route_r22_r24_action_job_not_found` (a); snaps force pair →
  `test_refresh_snaps_overwrite_honours_force`, also closing 1065(g) (b);
  useValidateCart all-existing/all-missing → `it.each` (c); test_drops
  4-predicate split into per-rule parametrize ids (d). DS05 count pins
  bumped 611→608 / 305→303 with cited reasons.
  Kind: refactor.
  Source: test-audit-2026-05-20.
  Lanes: backend tests, frontend.

- ✅ [mame-curator-1067] **Test-audit 2026-05-20 — coverage gaps beyond [mame-curator-1053].**
  (a) `tests/filter/test_drops.py` — only
  `drop_bios_devices_mechanical` has a flag-disabled (`=False`) "keeps
  them" test; add the equivalents for `drop_mature`,
  `drop_preliminary_emulation`, `drop_chd_required`,
  `drop_japanese_only_text` (chunk c-006). (b)
  `tests/updates/test_snaps.py:214` — add an explicit ZIP path-traversal
  test (`"../evil.png"` rejected, nothing escapes dest); the SUT guard
  exists but is never directly asserted (chunk c-010). Kind: test. Lanes:
  backend tests. Source: test-audit-2026-05-20.
  Resolved (2026-06-10): (a) added `test_togglable_drop_flags_false_keeps_them` in test_drops.py — flag-disabled `=False` keeps-them locks for drop_mature / drop_preliminary_emulation / drop_chd_required / drop_japanese_only_text (every togglable predicate now has one). (b) added `test_refresh_snaps_rejects_zip_path_traversal` in test_snaps.py — `../evil.png` skipped, files_extracted==1, nothing escapes dest; mutation-checked (guard off → 2 extracted → test fails). DS05 pin 608→610.
  Kind: test.
  Source: test-audit-2026-05-20.
  Lanes: backend tests.

- ✅ [mame-curator-1068] **Test-audit 2026-05-20 — reliability / assertion hardening.**
  (a) `tests/api/test_fp09_fixes.py:247`
  (`test_b7_fs_list_parent_filtered_against_allowlist`) — the assertion is
  vacuous when `body["parent"] is None`; a regression that always returns
  `parent=null` passes silently. Needs a deterministic allowlist setup so
  the "parent outside allowlist → None" path is asserted exactly (the
  naive `assert is None` is environment-dependent on `$HOME`'s parent;
  chunk c-001). (b) `tests/media/test_sources.py:68` + `:242`
  (`*_prepare_is_noop`) — prove "no HTTP attempted" via `respx.mock` with
  no registered routes (`assert_all_called`) instead of relying on a real
  `ConnectError` propagating; a silently-swallowed network error currently
  still passes (chunk c-008). Kind: fix. Lanes: backend tests. Source:
  test-audit-2026-05-20.
  Resolved (2026-06-10): (a) `test_b7_fs_list_parent_filtered_against_allowlist` rewritten deterministically via the `fake_home` allowlist root — lists a subdir (parent exposed) then the root (parent=None, up escapes sandbox); no longer vacuous on the parent-is-None case. (b) both `*_prepare_is_noop` tests now mount a catch-all respx route returning 500 and assert `not catch_all.called` — a swallowed network call flips that flag (verified respx trips on a real GET). Count-neutral.
  Kind: fix.
  Source: test-audit-2026-05-20.
  Lanes: backend tests.

- ✅ [mame-curator-1069] **Test-audit 2026-05-20 — fixture-scope perf in `tests/api/conftest.py:27-66`.**
  Seven read-only static-file `Path`
  fixtures (`mini_dat`, `listxml`, `catver_ini`, `languages_ini`,
  `bestgames_ini`, `mature_ini`, `series_ini`) are function-scoped and
  rebuilt for every api test; promote to `scope="session"` (they are
  never mutated). Kind: perf. Lanes: backend tests. Source:
  test-audit-2026-05-20 chunk c-001.
  Resolved (2026-06-10): the 7 read-only static-file Path fixtures (mini_dat, listxml, catver_ini, languages_ini, bestgames_ini, mature_ini, series_ini) in tests/api/conftest.py promoted to scope="session" — never mutated, so built once for the api suite. Count-neutral; full suite 769 green @ 87.51%.
  Kind: perf.
  Source: test-audit-2026-05-20 chunk c-001.
  Lanes: backend tests.

- ✅ [mame-curator-1070] **Test-audit 2026-05-20 — ruff `# noqa` false-directive noise in `tests/media/test_cache.py:20`.**
  The FP31
  hoist comment contains the literal token `# noqa: E402` in prose
  (describing the old import); ruff parses it as a malformed `# noqa`
  directive and emits a warning on every `ruff check` run (does not fail
  the gate). Rephrase so the token is not directive-shaped (e.g. drop the
  leading `#`). Kind: doc-fix. Lanes: backend tests. Source:
  test-audit-2026-05-20 (discovered during the closing gate run).
  Note (2026-06-10): a sibling instance in `tests/api/test_fp21_fixes.py`
  (a prose `# noqa: S108`) was surfaced by the 1065/1066 closing gate and
  fixed in passing — reworded to name "a bandit S108 waiver" with no
  directive-shaped token. This item (`test_cache.py:20`, `# noqa: E402`)
  remains open.
  Resolved (2026-06-10): reworded the prose `# noqa: E402` in test_cache.py:20 to "an E402 import-not-at-top waiver" (no directive-shaped token). `ruff check --no-cache` now emits no "Invalid `# noqa` directive" warning (the prior runs were cache-masked; --no-cache surfaced it).
  Kind: doc-fix.
  Source: test-audit-2026-05-20 (discovered during the closing gate run).
  Lanes: backend tests.

- ✅ [mame-curator-1071] **CI — GitHub Actions Node 20 deprecation + runner redirect.**
  The closing CI run (`26187276453`) annotated:
  `actions/upload-artifact@v4` runs on Node.js 20 — GitHub forces Node 24
  from 2026-06-02 and removes Node 20 on 2026-09-16; bump to a
  Node-24-compatible release (`@v5`) or set
  `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24=true`. Also `windows-latest`
  redirects to `windows-2025-vs2026` by 2026-06-15 (informational —
  pin the image if reproducibility matters). Not a test-quality finding;
  surfaced while watching this sweep's CI. Kind: chore. Lanes: ci.
  Source: test-audit-2026-05-20 closing CI run.
  Resolved (2026-06-10, dep-freshness sweep): `actions/upload-artifact`
  @v4 → @v7 (Node 24) in both ci.yml + release.yml; `download-artifact`
  @v4 → @v8; `softprops/action-gh-release` @v2 → @v3; `astral-sh/setup-uv`
  @v8.1.0 → @v8.2.0. All v3+/v7+/v8 majors are Node-20→24 runtime bumps
  only (no input changes; ubuntu-latest already supports Node 24 + runner
  ≥2.327.1). `windows-latest` left floating by design — pinning to
  `windows-2025-vs2026` is a maintenance burden the informational redirect
  doesn't warrant for this project.
  Kind: chore.
  Lanes: ci.

- ✅ [mame-curator-1072] **Frontend `npm run build` (`tsc -b`) is broken — 3 pre-existing type errors in `src/test/` not caught by CI.**
  Discovered
  during the 2026-06-10 dep-freshness sweep; **proven pre-existing** (the
  identical 3 errors reproduce on the pre-bump lockfile — NOT caused by the
  dep bump). CI's frontend type gate is `npx tsc --noEmit`, but
  `frontend/tsconfig.json` is a solution file (`files: []` + project
  references), so `tsc --noEmit` type-checks **zero** files — the real
  build (`tsc -b`, via `npm run build`) is the only thing that follows the
  references into `src/test/**`, and CI never runs it. Errors: (a)
  `src/test/renderWithClient.tsx:15,45` — bare global `JSX.Element` doesn't
  resolve under the build tsconfig (use `ReactElement` / `React.JSX.Element`
  / `import type { JSX } from 'react'`); (b) `src/test/handlers.ts:31` —
  MSW `JsonBodyType` rejects an `unknown` arg (needs a cast/narrowing).
  Consequence: `frontend/dist/` (the committed, API-served bundle) **cannot
  be regenerated** until this is fixed, so the 2026-06-10 frontend dep bumps
  (React 19.2.7, Vite 8.0.16, etc.) won't reach the served bundle yet. Fix
  also wants a real CI build gate (`npm run build` or `tsc -b`) so this
  class can't recur silently. Kind: fix. Lanes: frontend, ci. Source:
  dep-freshness sweep 2026-06-10.
  Resolved (2026-06-10): (a) `renderWithClient.tsx` — global `JSX.Element`
  → `ReactElement` (imported from react); (b) `handlers.ts` — helper param
  `unknown` → MSW `JsonBodyType` so `HttpResponse.json()` accepts it.
  CI gate added: the frontend job's vacuous `npx tsc --noEmit` step (root
  tsconfig is a `files: []` solution file → checks zero files) replaced
  with `npm run build` (`tsc -b` + vite) in BOTH ci.yml + release.yml, so
  a build-only type error now fails CI. `frontend/dist/` regenerated
  against the 2026-06-10 bumped deps (React 19.2.7 / Vite 8.0.16). Build,
  eslint, vitest (320) all green.
  Kind: fix.
  Source: dep-freshness sweep 2026-06-10.
  Lanes: frontend, ci.

### 🧪 Test Audit 2026-05-18 (FP31 — second sweep)

Framework: pytest (backend) + vitest (frontend) · Files scanned: 163
(113 backend + 50 frontend) · Dimensions: all 18 · Raw findings: 106 ·
Actionable after triage: ~40 (6 HIGH fixed inline, 18 MEDIUM fixed
inline, 1 reverted SUT-design item below, ~14 LOW + 3 INFO deferred as
follow-ups below) · Suite green at fold-in: 758 backend + 320 frontend
tests at 87.51 % coverage. Allowlist gained 1 new entry (014) for the
test_runner_lifecycle.py negative-wait pattern (same shape as 008).

**Fixed inline (no roadmap entry needed) — HIGH:**

- ✅ `tests/api/test_fp09_fixes.py:362` — wrapped the SSE history-replay
  `asyncio.run(_drive())` in `asyncio.wait_for(timeout=15)`. Without this
  bound, a regression that breaks `history_replay` or the terminal-state
  sentinel would hang the suite forever waiting for a `job_finished`
  event that never lands.

- ✅ `tests/api/test_fp09_fixes.py:64` — tightened the corrupt-report
  assertion from `status_code in (404, 502)` to `== 502` with a typed
  code check. The 404 fallback masked the actual contract (corrupt
  content must surface as `CopyReportCorruptError`, not "missing file").

- ✅ `tests/copy/test_fp28_recyclebin_lock.py:116-117` — added 10-second
  timeouts + `is_alive()` checks to the dual-worker thread joins. A
  regression that leaves the O_EXCL lockfile held would otherwise hang
  the test runner indefinitely (threads were not daemons; joins were
  unbounded).

- ✅ `tests/media/test_cache.py:275` — hoisted the late `from
  mame_curator.media.cache import …` (behind `# noqa: E402`) to the
  top, alongside the public `from mame_curator.media import …` imports
  used by the rest of the file. Added an `is`-identity assert so a
  regression where the public re-export silently diverges from the
  internal module fails loudly. Previously: a public re-export break
  would have left half the file's tests silently passing.

- ✅ `frontend/src/hooks/__tests__/useValidateCart.test.tsx` — hoisted
  the byte-for-byte MSW handler (3 verbatim copies) into a single
  `beforeEach`. Also added a 4th test that exercises the
  500-error path (`isError flips true when the server returns 500`),
  closing the chunk fc-002 coverage gap.

- ✅ `frontend/src/hooks/__tests__/useCart.test.tsx` — migrated the
  two `Storage.prototype.setItem` failure tests from direct prototype
  reassignment in `try/finally` to `vi.spyOn(...).mockImplementation(...)`
  + a file-level `afterEach(() => vi.restoreAllMocks())`. Storage
  prototype no longer poisonable across tests.

**Fixed inline (no roadmap entry needed) — MEDIUM:**

- ✅ `test_fp21_fixes.py:60-67` — staggered the 500 progress-event
  timestamps by `timedelta(microseconds=i)` so `heapq.merge` has
  unambiguous ordering (chunk c-001 MED).

- ✅ `test_fp28_media_proxy_headers.py:38` — flipped `respx.mock(
  assert_all_called=True)` so a regression that bypasses the upstream
  surfaces as "registered mock not called" (chunk c-001 MED).

- ✅ `test_fp25_world_lock.py` — added `releases == acquires` assertions
  to the four route tests that previously only checked `acquires >= 1`
  (chunk c-001 MED). A route that acquires but never releases
  (production deadlock) now fails the test.

- ✅ `test_review_state_parity.py:23-24` — guarded the `/api/state`
  setup POSTs with 200-checks so a regression returning 404/422 from
  state-set doesn't collapse both predicates to "all pending" and
  trivially pass (chunk c-001 MED).

- ✅ `test_routes_config.py:38` — dropped the `or snaps.get("snapshots")`
  fallback (silently masking schema drift), tightened to `len(items) >= 1`
  (chunk c-002 MED).

- ✅ `test_sse.py:23` — added `@pytest.mark.slow` to the 18 MiB-I/O SSE
  end-to-end test (chunk c-002 MED).

- ✅ `test_routes_fs.py:96-104` — added an actual HTTP assertion to the
  symlink-traversal sandbox case (chunk c-002 MED — the case had been
  set up but never executed).

- ✅ `test_routes_fs.py:107` — removed unused `monkeypatch:
  pytest.MonkeyPatch` parameter from `test_fs_roots_per_platform`
  (chunk c-002 LOW).

- ✅ `test_world_state_bytes_cache.py:51-53` — replaced
  `hasattr(__getitem__) + hasattr(__iter__)` with `isinstance(bbm,
  Mapping)` (chunk c-003 MED — a `list` satisfied the old shape check).

- ✅ `test_filter_snapshot.py:54` — added an early `return` after the
  `UPDATE_SNAPSHOTS=1` write so update mode doesn't trivially assert
  the just-written snapshot equals itself (chunk c-007 MED).

- ✅ `test_filter/conftest.py`-anchored `OVER_CAP` — hoisted the
  in-body `from tests.filter.conftest import OVER_CAP` to module level
  in `test_overrides.py:8` + `test_sessions.py:8`; dropped the
  underscore alias in `test_io.py:15` (chunk c-007 LOW/MED).

- ✅ `test_listxml.py` + `test_listxml_cloneof.py` — folded the duplicated
  `test_missing_file_raises` + `test_malformed_xml_raises` standalones
  into a single parametrized pair in `test_listxml.py` covering all
  three `parse_listxml_*` functions; removed both standalones from
  `test_listxml_cloneof.py`; added a `match="parse"` guard on the
  malformed-XML case (chunk c-009 MED + LOW).

- ✅ `test_smoke.py:8` — removed the tautological `assert mame_curator
  is not None`; collapsed into the `test_version_is_set` test whose
  attribute lookup already proves importability (chunk c-009 LOW).

- ✅ `test_parser/test_cli_parse.py:28-37` — removed
  `test_parse_command_unknown_path_returns_nonzero` (byte-for-byte
  duplicate of `test_runtime_error_returns_exit_code_1_not_2`; chunk
  c-008 MED).

- ✅ `test_parser/test_fp28_license_re.py` — stripped the three
  parametrize cases already covered verbatim in `test_manufacturer.py`;
  kept only the FP28 nested-parens regression-lock and the closest-shape
  negative control (chunk c-009 MED).

- ✅ `test_filter/test_drops.py` — added
  `test_year_none_survives_year_range_filter` to close the year-None
  guard coverage gap (chunk c-006 LOW).

- ✅ `test_docs/test_no_pre_release_pins.py:67-73` — `FileNotFoundError`
  caught per-file inside `_gitleaks_env_pins` so a stripped CI image
  missing one workflow still reports the other file's pin (chunk c-006
  LOW).

- ✅ `test_docs/test_version_lockstep.py:34,41` — added message args to
  the `isinstance(version, str)` assertions naming the file + observed
  type (chunk c-006 LOW).

- ✅ `tests/copy/_runner_helpers._machine` — moved as the canonical
  `_machine` for `test_fp01_fixes.py` / `test_fp02_fixes.py` /
  `test_preflight.py`; deleted the three byte-for-byte duplicates
  (chunks c-004 / c-005 MED).

- ✅ `tests/filter/test_fp28_runner_logger.py` — replaced 19-line
  `_make_machine` builder with conftest `m(**kwargs)` helper (chunk
  c-006 LOW).

- ✅ `tests/filter/test_fp28_apply_session_error.py:48` — hoisted
  in-body `make_empty_ctx` import to module top (chunk c-006 LOW).

- ✅ `tests/copy/test_fp28_recyclebin_lock.py:65` — `monkeypatch: object`
  → `monkeypatch: pytest.MonkeyPatch`; removed accompanying
  `type: ignore[attr-defined]` (chunk c-004 MED).

- ✅ `tests/updates/test_snaps.py:109` — replaced set-membership
  assertion with per-file equality so a loop-variable-capture
  regression that wrote the same bytes to every output path is caught
  (chunk c-010 MED).

- ✅ `frontend/src/pages/__tests__/SessionsPage.test.tsx:38` —
  `toBeGreaterThan(0)` → `toHaveLength(1)` for the Active badge
  (chunk fc-003 MED).

- ✅ `frontend/src/components/library/__tests__/LibraryGrid.test.tsx:103-106`
  — `expect(spacer).toBeTruthy()` → typed `querySelector<HTMLElement>` +
  `.toBeInTheDocument()`; removed two `as HTMLElement` casts (chunk
  fc-004 MED).

- ✅ `frontend/src/hooks/__tests__/useCopySession.test.tsx:99` — removed
  redundant `cleanup()` in `afterEach`; vitest `globals: true` auto-cleans
  via RTL (chunk fc-002 MED).

- ✅ `frontend/src/hooks/__tests__/useCopySession.test.tsx:300-310` —
  emit `job_started` before sending the malformed payload so the
  "state is running; bad message must not crash it back to null"
  precondition is explicit (chunk fc-002 MED).

**Reverted MEDIUM (deferred to roadmap as separate item):**

- ⚠ `FsBrowser.test.tsx open=false` request-spy: surfaced that the
  component fires its `useQuery` handlers on mount regardless of `open`.
  That's a SUT design question (prefetch on close vs `enabled: open`
  gating), not a test-only fix — see [mame-curator-1047] below.

**Deferred to roadmap (this sub-section):**

- ✅ [mame-curator-1046] **FP31 follow-up — file-size cap splits in `tests/media/test_sources.py` + `tests/copy/test_fp01_fixes.py`.**
  `tests/media/test_sources.py` is 546 lines (over the 500-line hard
  cap) — covers four independent source implementations (Libretro,
  ProgettoSnaps, ArcadeDB, Wikipedia) separated by section comments.
  `tests/copy/test_fp01_fixes.py` is 424 lines (over the 300 soft cap)
  — 7 logical groups. Both need DS05-style seam splits; tests/sources
  extract `_machine()` + `_make_unbounded_limiter()` to a new
  `tests/media/conftest.py` during the split.
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  FP31 chunks c-004 + c-008 (HIGH for c-008's hard-cap violation).
  Resolved (2026-06-10): split `test_sources.py` (554 lines → 4 per-source
  files `test_sources_{libretro,progettosnaps,arcadedb,wikipedia}.py`, each
  <190) + new `tests/media/conftest.py` holding `_machine` /
  `_make_unbounded_limiter`; split `test_fp01_fixes.py` (423 → 272) into it
  + new `test_fp01_error_branches.py` (164, the Tier-3 playlist + FP08
  control-byte tests). Count-neutral; 216 copy+media tests green.
  Source: test-audit-2026-05-18 FP31 chunks c-004 + c-008 (HIGH for c-008's hard-cap violation).
  Lanes: backend tests.

- ✅ [mame-curator-1047] **FP31 follow-up — FsBrowser prefetch policy when dialog is closed.**
  Surfaced when adding a request-spy assertion
  to `FsBrowser.test.tsx`'s "does not render when open=false" test:
  the spy caught 3 requests (home / roots / allowed-roots) even though
  the component renders nothing. Either gate the queries with
  `enabled: open` or document the prefetch-on-mount choice. Test was
  reverted to the original "no dialog" assertion; the SUT decision
  needs to happen first.
  Kind: fix. Lanes: frontend, frontend tests. Source:
  test-audit-2026-05-18 FP31 chunk fc-003 MED.
  Resolved 2026-06-30: gated useFsHome/useFsDriveRoots/useFsAllowedRoots/useFsListing on `enabled: open` (default-true params; FsBrowser passes `open`). A closed-but-mounted FsBrowser now issues zero fs requests. Regression-locked by the rewritten 'does not render OR fetch when open=false' request:start spy test.
  Source: test-audit-2026-05-18 FP31 chunk fc-003 MED.
  Lanes: frontend, frontend tests.

- ✅ [mame-curator-1048] **FP31 follow-up — frontend `fireEvent.click` → `userEvent.click` migration sweep.**
  Across at
  least 8 files (`CartPanel`, `CartBar`, `GameCard`, `FeaturedTilesRow`,
  `AppShell`, `OnboardingBanner`, `DryRunModal`, `CopyModal`,
  `YearRangeEditor`) — `fireEvent` skips the pointer/hover synthetic
  events `userEvent` fires. Highest-risk case is
  `GameCard.test.tsx:154` which tests Add-button `stopPropagation`
  vs the row's `onOpen` (the mechanism is exactly the pointer-event
  chain that `fireEvent` skips). One-shot sweep; mechanical.
  Kind: refactor. Lanes: frontend tests. Source:
  test-audit-2026-05-18 FP31 chunks fc-001/fc-002/fc-003/fc-004/fc-005
  (LOW/MED across the suite).
  Resolved (2026-06-11): migrated every fireEvent.click site (AppShell, CartPanel, CartBar, OnboardingBanner, FeaturedTilesRow, GameCard) to `await user.click` via `userEvent.setup()`. fireEvent.error (GameCard image-error) and fireEvent.change (YearRangeEditor direct value-set) kept — no userEvent equivalent / out of .click scope. 320 vitest green; tsc/eslint clean.
  Source: test-audit-2026-05-18 FP31 chunks fc-001/fc-002/fc-003/fc-004/fc-005 (LOW/MED across the suite).
  Lanes: frontend tests.

- ✅ [mame-curator-1049] **FP31 follow-up — `userEvent` static API → `userEvent.setup()` migration in 3 components**
  (`CmdKPalette.test.tsx`, `ConfirmationDialog.test.tsx`,
  `no-checkbox-for-prefs.test.tsx`). The static API is deprecated in
  `@testing-library/user-event` v14; the setup-instance form shares
  pointer/keyboard state and delay config across calls in a test.
  Kind: refactor. Lanes: frontend tests. Source:
  test-audit-2026-05-18 FP31 chunk fc-001 MED.
  Resolved (2026-06-11): scope expanded to a full-suite sweep (user-approved) — all 30 userEvent test files migrated to the `userEvent.setup()` instance form; zero static `userEvent.<method>` calls remain (was 3-file scope, but 3-of-25 would have worsened consistency). FiltersSidebar fake-timer test uses `setup({ advanceTimers })`. 320 vitest green; tsc/eslint clean.
  Source: test-audit-2026-05-18 FP31 chunk fc-001 MED.
  Lanes: frontend tests.

- ✅ [mame-curator-1050] **FP31 follow-up — `@pytest.mark.asyncio` decorator cleanup under `asyncio_mode = "auto"`.**
  Redundant
  decorators identified in `test_fp28_jobs_loop_thread.py` (1),
  `test_downloads.py` (11), and `test_ini.py` (3). Auto mode collects
  every `async def test_*` as a coroutine without the decorator — the
  decorator is cargo-cult noise. Mechanical sweep across the suite.
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  FP31 chunks c-001 / c-009 / c-010 LOW.
  Resolved (2026-06-10): stripped all 15 redundant `@pytest.mark.asyncio`
  decorators (1 in test_fp28_jobs_loop_thread + 11 in test_downloads + 3 in
  test_ini); `asyncio_mode = "auto"` still collects them. Dropped the
  now-unused `import pytest` in test_ini.py. Count-neutral.
  Source: test-audit-2026-05-18 FP31 chunks c-001 / c-009 / c-010 LOW.
  Lanes: backend tests.

- ✅ [mame-curator-1051] **FP31 follow-up — broaden `pytest.raises((SessionsError, ValueError))` unions in `test_filter/test_sessions.py` (4 sites) + `test_filter/test_types.py` (1 site).**
  Now that the FP06 B2 migration is shipped, the precise
  post-fix exception is known: `ValidationError` (Pydantic) for direct
  construction paths, `SessionsError` for loader paths. Pin each to the
  specific type and add `match=` patterns (chunk c-007 LOW).
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  FP31 chunk c-007 LOW.
  Resolved (2026-06-10): all 5 sites pinned to `pytest.raises(ValidationError,
  match=...)`. Verified empirically that the 4 direct-construction paths
  (`Sessions(...)` / `Session(...)`) and the frozen-field rebind in
  test_types.py all raise Pydantic's `ValidationError` (a `ValueError`
  subclass — which is why the old union passed); each now carries a specific
  `match=` for its validator message.
  Source: test-audit-2026-05-18 FP31 chunk c-007 LOW.
  Lanes: backend tests.

- ✅ [mame-curator-1052] **FP31 follow-up — `test_routes_copy.py:79` pause/resume/abort test passes vacuously on fast runners.**
  Both
  `pause` and `abort` accept `status_code in (200, 404)`; on fast CI
  the tiny fixture files complete in microseconds and both return 404,
  so the test passes having exercised nothing. Decision needed:
  guard with skip-if-both-404, slow the fixture, or delete in favour
  of the `test_sse.py` coverage. Kind: fix. Lanes: backend tests.
  Source: test-audit-2026-05-18 FP31 chunk c-002 MED.
  Resolved 2026-06-30: rewrote the vacuous test_pause_resume_abort_copy to assert the transitional state on the 200 branch and job_not_found on the 404 branch (non-vacuous on both race outcomes), added the missing resume call, and corrected the false docstring (real deterministic pause/resume/cancel coverage is test_controller.py + test_runner_lifecycle.py, NOT test_sse.py).
  Kind: fix.
  Lanes: backend tests.

- ✅ [mame-curator-1053] **FP31 follow-up — coverage gaps in `test_routes_media.py` (no `httpx.TransportError` mock), `test_activity.py` (7 of 10 `ActivityEventType` variants have no round-trip test), and `test_useFs.test.tsx` (success-path of `useFsGrantRoot` untested).**
  Three small additive coverage items grouped by theme: "happy path
  tested, error/alternate branch in same file untested."
  Kind: fix. Lanes: backend tests, frontend tests. Source:
  test-audit-2026-05-18 FP31 chunks c-002 / c-003 / fc-002 LOW.
  Resolved 2026-06-30: added httpx.TransportError test in test_routes_media.py (->502 media_upstream_error, exercises the previously-uncovered except httpx.HTTPError branch), a parametrized round-trip over all 10 ActivityEventType variants + a coverage guard in test_activity.py, and the useFsGrantRoot onSuccess->cache test in useFs.test.tsx.
  Source: test-audit-2026-05-18 FP31 chunks c-002 / c-003 / fc-002 LOW.
  Lanes: backend tests, frontend tests.

- ✅ [mame-curator-1054] **FP31 follow-up — refactoring & dedup nits:**
  (a) `tests/api/test_static_mount.py` extract `_rebuilt_client(stub,
  monkeypatch, config_file)` helper (4 duplicated app-rebuild
  blocks). chunk c-003 MED.
  (b) `tests/cli/test_fp28_serve_signal.py:45-67` —
  `_build_minimal_config` duplicates `tests/api/conftest.py`'s
  `config_file` fixture; move the fixture to the top-level
  `tests/conftest.py` so both trees share it. chunk c-003 LOW.
  (c) `tests/copy/test_fp01_fixes.py` + `test_fp02_fixes.py` — extract
  `_seed_existing_playlist` 12-line helper to
  `tests/copy/conftest.py`. chunk c-004 MED.
  (d) `tests/filter/test_runner.py:98,112,156` — add an
  `o(**entries)` factory in `tests/filter/conftest.py` to absorb
  the 3 repeated `Overrides(entries={...})` constructions and
  drop the matching `# type: ignore[call-arg, unused-ignore]`
  suppressions. chunk c-007 MED.
  (e) `tests/copy/test_fp01_fixes.py:34,49` — `_machine` lifted in
  the inline pass; `_seed_existing_playlist` deferred to (c).
  (f) `tests/updates/conftest.py` — replace per-file `_no_sleep`
  passthroughs in `test_ini.py` + `test_snaps.py` with a
  subdirectory autouse fixture. chunk c-010 LOW.
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  FP31 chunks c-003/c-004/c-007/c-010 MEDIUM/LOW.
  Resolved (2026-06-10): (a) `_rebuilt_client(dist, monkeypatch, config_file)`
  helper folds the 4 app-rebuild blocks (rebuilt app reachable via
  `client.app`); (c) `_seed_existing_playlist` lifted to
  `tests/copy/conftest.py` (now shared by fp01 / fp01_error_branches / fp02);
  (d) `o(**entries)` factory in `tests/filter/conftest.py` absorbs 4
  `Overrides(entries=…)` constructions + drops their `type: ignore`; (e)
  `_machine` was already lifted to `_runner_helpers` in the inline FP31 pass;
  (f) new `tests/updates/conftest.py` with one autouse `_no_sleep`.
  (b) **deliberately not done** — moving `config_file` to the top-level
  `tests/conftest.py` would drag api-only fixtures into the shared root,
  including `source_dir` / `dest_dir` that collide *by name* with
  `tests/copy/conftest.py`'s same-named fixtures; over-engineering for a LOW
  dedup nit, and the cli `_build_minimal_config` is a documented minimal
  subset (4 paths), not a true duplicate of the 11-fixture `config_file`.
  Source: test-audit-2026-05-18 FP31 chunks c-003/c-004/c-007/c-010 MEDIUM/LOW.
  Lanes: backend tests.

- ✅ [mame-curator-1055] **FP31 follow-up — assorted LOW/INFO test polish:**
  (a) `tests/api/test_fp25_world_lock.py:47-73` — parametrize 7
  structurally-identical per-route world-lock tests. chunk c-001
  LOW.
  (b) `tests/api/test_fp28_validate_paths_retroarch.py` — add
  "exists but not executable" (`chmod 0o644`) test for the
  `os.X_OK` branch. chunk c-001 LOW.
  (c) `tests/cli/test_cli_setup.py` + `tests/copy/test_activity.py` —
  add docstrings to 4 named tests (`test_setup_overwrites_with_force`,
  `test_setup_errors_on_missing_source_dat`,
  `test_activity_log_append_writes_one_line`,
  `test_read_activity_yields_newest_first`). chunk c-003 LOW.
  (d) `tests/api/test_fp21_fixes.py:254` — rename
  `test_under_pressure` to
  `test_fp21_l_progress_history_deque_has_finite_maxlen` (no
  pressure is applied). chunk c-001 LOW.
  (e) `tests/test_downloads.py:241-286` — calibrate the tracemalloc
  threshold comment against the active respx/httpx version pin.
  chunk c-009 LOW.
  (f) `tests/parser/test_exports.py:65,75` — add a `pyproject.toml`
  sentinel check before resolving `parents[2]` for `spec.md`
  lookup. chunk c-009 LOW.
  (g) `tests/copy/test_preflight.py:159` — tighten
  `free_space_gap_bytes >= -sf2_size` to a two-run gap-difference
  check (chunk c-005 LOW).
  (h) `tests/media/test_escape.py:47` — fix misleading inline
  parametrize comment. chunk c-008 LOW.
  (i) `tests/media/test_sources.py:448` — fold the private
  `_url_cache` write into the `prepare()`-mocked test (deferred
  until the file-split lands per [mame-curator-1046]). chunk
  c-008 MED.
  (j) `tests/media/test_sources.py:509` — replace dead
  `url.endswith("Pac_flyer.png")` branch with `"Pac_flyer.png" in
  url`. chunk c-008 LOW.
  (k) `frontend/src/components/library/__tests__/{DryRunModal,CopyModal,
  CartBar}.test.tsx` — `toHaveBeenCalled()` →
  `toHaveBeenCalledOnce()` on `onConfirm` / `onPause` / `onResume`
  / `onBulkAdd` (chunk fc-004 LOW).
  (l) `frontend/src/lib/__tests__/queryClient.test.tsx` — add
  `{ timeout: 3000 }` to `waitFor` calls (chunk fc-001 LOW).
  (m) `frontend/src/components/__tests__/{ErrorBoundary,Confirmation
  Dialog}.test.tsx` — add file-level `afterEach(() =>
  vi.restoreAllMocks())` so `console.error` spies survive
  assertion failures (chunk fc-001 LOW).
  (n) `frontend/src/components/alternatives/__tests__/AlternativesDrawer.test.tsx`
  — add missing `manufacturer_raw`/`bytes`/`parent` to fixture
  objects or extract a `makeGameCard()` factory (chunk fc-002
  MED).
  (o) `frontend/src/components/library/__tests__/OnboardingBanner.test.tsx`
  — switch hardcoded regex fragments to `strings.library.onboarding.body`
  references (chunk fc-005 LOW).
  Kind: refactor. Lanes: backend tests, frontend tests. Source:
  test-audit-2026-05-18 FP31 chunks c-001/c-003/c-005/c-008/c-009 +
  fc-001/fc-002/fc-004/fc-005 LOW.
  Resolved (2026-06-10): all 15 sub-items (a–o). (a) merged the two
  async-introspection tests into one parametrized-over-7 test; (b) added the
  exists-but-non-executable (0o644) X_OK test (+1 test); (c) 4 docstrings;
  (d) renamed to `test_fp21_l_progress_history_deque_has_finite_maxlen`;
  (e) tracemalloc comment now cites the respx 0.23 / httpx 0.28 pins;
  (f) `_parser_spec_path()` adds a `pyproject.toml` sentinel; (g) preflight
  rewritten to a mocked-`disk_usage` two-run delta == kof94_size check;
  (h) escape parametrize comment fixed; (i) `_url_cache` white-box write →
  `prepare()`-mocked; (j) dead `endswith` branch dropped; (k)
  `toHaveBeenCalledOnce`; (l) `waitFor` timeouts; (m) file-level
  `afterEach(restoreAllMocks)` in ErrorBoundary + ConfirmationDialog;
  (n) `makeGameCard()` factory (note: `manufacturer_raw`/`bytes`/`parent`
  are no longer on the `GameCard` type — that half of the finding was
  stale; adding them would break `tsc`); (o) OnboardingBanner asserts via
  `strings.library.onboarding.body`. +1 backend test (b); frontend
  count-neutral.
  Source: test-audit-2026-05-18 FP31 chunks c-001/c-003/c-005/c-008/c-009 + fc-001/fc-002/fc-004/fc-005 LOW.
  Lanes: backend tests, frontend tests.

- ✅ [mame-curator-1056] **FP31 follow-up — `tests/api/test_fp09_fixes.py:159-177` convert `asyncio.run()` sync wrapper to `@pytest.mark.asyncio async def`.**
  Today the test manages the lifespan context manually inside a sync
  function. Benign under `asyncio_mode = "auto"` but
  incompatible with the strict-mode opt-in some teams adopt later.
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  FP31 chunk c-001 MEDIUM.
  Resolved (2026-06-10): converted `test_b4_app_state_has_shared_media_client`
  to a native `async def` (auto-mode collects it) — dropped the
  `asyncio.run(_check())` wrapper + the nested `_check` coroutine; the
  lifespan context is now entered directly with `async with`.
  Source: test-audit-2026-05-18 FP31 chunk c-001 MEDIUM.
  Lanes: backend tests.

- ✅ [mame-curator-1074] **FP31 follow-up — decide keep-vs-migrate for the 3 remaining non-click `fireEvent` calls in the frontend tests.**
  After the 1048/1049 sweep the only `fireEvent` calls left are 3 non-click ones, left alone deliberately: `fireEvent.error(img)` in GameCard.test.tsx (simulates an image load failure) and `fireEvent.change(input, ...)` x2 in YearRangeEditor.test.tsx (directly sets a number input's value). `fireEvent.error` has NO userEvent equivalent and MUST stay (an image error is not a user action). `fireEvent.change` is a legitimate RTL idiom for controlled inputs but could migrate to `user.clear()` + `user.type()` for full consistency. Low priority. NOTE: migrating the change calls is not free -- `user.type('2000')` fires an onChange per keystroke, so the `toHaveBeenLastCalledWith(2000)` / `(null)` assertions must be re-checked. Do NOT blindly sweep `fireEvent.error`.
  Kind: refactor.
  Lanes: frontend tests.
  Source: in-session-2026-06-11 (1048/1049 userEvent sweep leftovers).
  Resolved 2026-06-30: decision is KEEP all 3 non-click fireEvent calls. fireEvent.error has no userEvent equivalent (image error is not a user action); fireEvent.change is the idiomatic atomic set for controlled inputs and migrating to user.type would break the toHaveBeenLastCalledWith assertions per-keystroke. Documented the rationale at each call site.

- ✅ [mame-curator-1075] **Repo-wide Prettier formatting debt in the frontend tree (not CI-gated).**
  `npx prettier --check` flags ~45 frontend files, including many untouched by recent work -- pre-existing, repo-wide debt. `npm run format` (prettier --check) is NOT part of the CI gate (CI runs eslint + tsc -b + vitest only), which is why it has never blocked. Every file touched in the 1048/1049 userEvent sweep was already prettier-dirty at HEAD, so the sweep neither introduced nor fixed it. Fix: one standalone `prettier --write` debt-sweep commit across the frontend tree (kept separate so the pure-formatting churn doesn't muddy feature diffs), and optionally add `npm run format` to the CI workflow to stop re-drift.
  Resolved (2026-09-27, f727d18): `prettier --write .` over 166 frontend
  files; frontend/.prettierignore excludes dist/ (rebuilt; code
  identical, chunk-hash names only). ci.yml and local-CI.sh both gained
  a Prettier step after ESLint (owner chose to gate it). Frontend: 361
  vitest passed.
  Kind: chore.
  Source: in-session-2026-06-11.
  Lanes: frontend.

### 🧪 Test Audit 2026-05-18

Framework: pytest (backend) + vitest (frontend) · Files scanned: 152
(102 backend + 50 frontend) · Dimensions: all 18 · Raw findings: 102 ·
Actionable after triage: ~20 (top 4 fixed inline, 16 retained as
follow-ups below) · Suite green at fold-in: 726 backend + 319 frontend
tests at 87.78 % coverage. Allowlist gained 3 new entries (008–010)
documenting test-audit-specific false positives.

**Fixed inline (no roadmap entry needed):**

- ✅ Orphaned `it()` blocks in `GameCard.test.tsx:174,188` (outside
  `describe()`, reported as anonymous top-level tests). Hoisted into the
  closing `})` of the parent describe.

- ✅ `vi.useFakeTimers()` without try/finally in `FiltersSidebar.test.tsx`
  (a failing assertion would leak fake timers into the next test).
  Wrapped in try/finally so cleanup always runs.

- ✅ Tautological / disjunction assertions in `test_routes_copy.py:21,65`,
  `test_routes_curate.py:108`, `test_routes_activity.py:54,58`,
  `test_error_quoting.py:47`, `test_routes_games.py:125` — replaced with
  schema-anchored `and` conjunctions or `assert response.status_code in
  (...); if 404: pytest.skip(...)`.

- ✅ Byte-for-byte duplicate test (`test_b6_no_op_patch_preserves_filter
  _result` in `test_fp09_fixes.py:221` duplicated
  `test_filter_recompute_idempotent_under_no_op_patch` in
  `test_routes_config.py:123`). Deleted the duplicate; pin bumped in
  `test_ds05_test_count_stable.py` (and the regex now matches `async
  def test_…` too — previously 37 async tests escaped the count guard).

- ✅ Builder-/fixture-duplication: `m(**kw)` Machine builder (3 filter
  test files), `_empty_ctx()` (3 files), `_raise_oserror` (2 parser
  files), `_no_sleep` autouse fixture (2 root/updates files),
  `renderWithClient()` (5 hook test files), `_OVER_CAP` byte constant
  (3 filter files). All hoisted to the relevant `conftest.py` /
  `frontend/src/test/renderWithClient.tsx`.

- ✅ Loop-over-cases anti-patterns: `test_static_mount.py:180` (10
  cases), `test_sessions.py:117` (3 cases). Both now use
  `@pytest.mark.parametrize` so the first failure doesn't hide the rest.

- ✅ Hypothesis `@settings(deadline=None)` in `test_property.py` lacked
  `suppress_health_check=[HealthCheck.too_slow]` — added; prevents the
  cold-CI flake mode.

- ✅ `pytest.raises(RuntimeError)` without `match=` in
  `test_fp28_jobs_loop_thread.py:58` — added match pattern so the test
  fires for the right RuntimeError source.

- ✅ Stale RED-phase docstring drift in `test_world_state_bytes_cache.py:25`
  (claimed `@pytest.mark.xfail(strict=True)` markers exist; they
  don't). Docstring updated to reflect GREEN status.

- ✅ `tracemalloc` baseline pollution in `test_routes_activity.py:148` —
  added `tracemalloc.clear_traces()` immediately before the request so
  fixture-setup allocations don't inflate the baseline.

- ✅ Microtask hack in `NotesEditor.test.tsx:23` (`await Promise.resolve()`
  after `blur()`) — replaced with `await waitFor(...)`.

- ✅ Redundant `cleanup()` calls in `no-checkbox-for-prefs.test.tsx`
  (4 sites) — vitest `globals: true` already auto-cleans (DS04 T3.1
  pattern); removed.

- ✅ Dead conftest fixtures in `tests/copy/conftest.py`
  (`machine_kof94`, `machine_sf2ce`, `make_zip` — declared, never
  consumed). Removed; bumped `bios_chain` to module scope.

- ✅ Parser CLI assertion strength: `test_cli_parse.py:20-22` was
  label-only (`"bios:" in output`); fixture has known counts so changed
  to `"bios: 1" in output`. Same file's `exit_code != 0` tightened to
  `== 1` so argparse-2 collision can't slip past.

**Retained as roadmap follow-ups:**

- 🚫 [mame-curator-1040] **Test-audit FP01 — fixture-scope optimisation for `api/conftest.py::client`.**
  Verified 2026-05-18: actually **117 api
  tests** (not 37 as the chunk reported) consume `client`/`app` across
  19 files, totalling 169 api tests in 15.43 s locally. Microbench shows
  `create_app + TestClient lifespan` costs **~48 ms warm (~82 ms cold)**
  per call — `~8 s` aggregate over the suite, not the 30–60 s the chunk
  estimated. The proposed split into `app_readonly` (session-scoped) +
  `app` (function-scoped) is still real engineering work, but it
  requires:
  (1) classifying every api test as read-only vs mutation (almost every
  non-GET route mutates `app.state.world` via `replace_world` — the
  read-only set is narrower than the chunk implied);
  (2) hoisting `tmp_path` → `tmp_path_factory` for the session-scoped
  branch, plus `monkeypatch.MonkeyPatch` context for `fake_home`;
  (3) deciding whether to snapshot+restore `app.state.world` between
  tests (alternative to a strict read-only-only split).
  Deferred to a dedicated phase with that classification pass up front —
  fixing it as a one-shot fold-in risks subtle cross-test pollution. See
  `tests/api/conftest.py` and the `app_started` fixture (added by FP06,
  2026-05-18) as the foundation.
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  chunk-3 (HIGH); verification 2026-05-18 fold-in.
  Dropped (2026-09-26, owner's call): not worth the risk. Measured
  today, the full backend suite runs in 17.6 s and tests/api in 9.5 s.
  At the ~48 ms per app setup measured above, sharing setup across only
  the read-only tests saves a few seconds at best, against a real risk
  of cross-test pollution. Reopen if the suite gets slow.
  Source: test-audit-2026-05-18 chunk-3 (HIGH); verification 2026-05-18 fold-in.
  Lanes: backend tests.

- ✅ [mame-curator-1041] **Test-audit FP02 — eliminate file-size timing trick in SSE C1 test.**
  Closed 2026-05-18 in the FP-fold-in commit:
  `test_c1_subscriber_after_start_sees_job_started_via_history_replay`
  no longer writes 3-MiB fake zips. Verified that `_events_iterator`'s
  register-then-snapshot ordering (FP21-K) plus the post-replay sentinel
  for terminal-state jobs covers every interleaving, including "worker
  already finished before subscriber connected." Test now runs in 0.61 s
  (down from a `@pytest.mark.slow`-marked outlier) and the file-size
  crutch is gone.
  Kind: refactor. Lanes: backend tests. Source: test-audit-2026-05-18
  chunk-4 (HIGH).
  Source: test-audit-2026-05-18 chunk-4 (HIGH).
  Lanes: backend tests.

- ✅ [mame-curator-1042] **Test-audit FP03 — SettingsPage invariant coverage gap.**
  Closed 2026-05-18 in the FP-fold-in commit. Test no
  longer iterates a hardcoded subset of 5 tab labels; instead it queries
  `screen.getAllByRole('tab')` and visits every tab the page renders,
  so a future preference landing on Paths/Snapshots/Backup/About is
  guarded by the same invariant. Lifts the dependency on the tab-label
  string list staying in sync with `SECTION_KEYS` in SettingsPage.tsx.
  Kind: refactor. Lanes: frontend tests. Source: test-audit-2026-05-18
  chunk-8 (MEDIUM).
  Source: test-audit-2026-05-18 chunk-8 (MEDIUM).
  Lanes: frontend tests.

- ✅ [mame-curator-1043] **Test-audit FP04 — collection-time file reads in parametrized docs tests.**
  Closed 2026-05-18 in the FP-fold-in
  commit. Verified: `test_dep_pin_coupling.py:54` parametrizes over the
  static `_COUPLED_TOOLS` tuple (no I/O) and was a false positive (now
  in `docs/audit-allowlist.md` allowlist-011). The real finding —
  `test_no_pre_release_pins.py::_all_pins()` reading 5 manifest files
  at parametrize-collection time — is fixed: each reader is wrapped in
  `try/except FileNotFoundError` and missing-file cases emit a named
  `pytest.skip` sentinel instead of an unhandled collection-time
  exception.
  Kind: refactor. Lanes: backend tests, ci. Source:
  test-audit-2026-05-18 chunk-6 (HIGH).
  Source: test-audit-2026-05-18 chunk-6 (HIGH).
  Lanes: backend tests, ci.

- ✅ [mame-curator-1044] **Test-audit FP05 — fixture / handler dedup follow-ups.**
  Closed 2026-05-18 in the FP-fold-in commit. Verified
  the five sub-claims and extracted the two clear Rule-of-Three wins:
  (1) `FsBrowser` sandbox-error MSW handler (5 inlined copies) →
  `makeSandboxedListHandler(home, homeListing)` in
  `frontend/src/test/handlers.ts`; (2) `FilterSidebarState` 11-field
  neutral value object (4 copies across 2 files) → `baseFiltersValue`
  in new `frontend/src/test/fixtures.ts`. Three sub-claims false-
  positive: `test_fp01_fixes.py` / `test_fp02_fixes.py` don't exist
  (allowlist-012); pacman GameCard fixture appears in only one file
  (allowlist-013); `CopyPlan+JobManager+Job` setup is 2-place in a
  single file (below Rule-of-Three).
  Kind: refactor. Lanes: backend tests, frontend tests. Source:
  test-audit-2026-05-18 chunks 2/4/7/8 (MEDIUM).
  Source: test-audit-2026-05-18 chunks 2/4/7/8 (MEDIUM).
  Lanes: backend tests, frontend tests.

- ✅ [mame-curator-1045] **Test-audit FP06 — `del client` antipattern in api tests.**
  Closed 2026-05-18 in the FP-fold-in commit. New
  `app_started` fixture in `tests/api/conftest.py` yields `app` after
  the FastAPI lifespan has fired, without exposing an unused
  `TestClient`. Migrated the 4 cited call-sites in `test_state.py` and
  `test_world_state_bytes_cache.py`. The fixture is also the foundation
  for the larger 1040 (FP01) split when that phase lands.
  Kind: refactor. Lanes: backend tests. Source:
  test-audit-2026-05-18 chunk-3 (MEDIUM).
  Source: test-audit-2026-05-18 chunk-3 (MEDIUM).
  Lanes: backend tests.

### 🔍 Indie-review fold-in (2026-05-14)

- ✅ [mame-curator-1031] **FP27 — Tier 1 review fold-in: zombie features + data integrity.**
  Closed 2026-05-14
  (`cfe612c..976b119`). 16 sub-bullets across 5 commits + cluster
  R1 fold-in; spec converged on cold-eyes loop 5 (0 residual
  findings); 551 backend + 279 frontend tests green at close. See
  [`CHANGELOG.md`](CHANGELOG.md) for the per-bullet breakdown.
  Bundles ~14 findings from the 2026-05-14 11-lane `/indie-review`.
  Dominant pattern: declared + exported + documented features with
  zero non-test callers — `filter.ConfigError`
  (`src/mame_curator/filter/errors.py:10`), `copy.PreflightError`
  (`src/mame_curator/copy/errors.py:34`), `recycle_file` /
  `purge_recycle` activity-log writes
  (`src/mame_curator/copy/recyclebin.py:23,142` — audit trail
  half-shipped per `copy/spec.md:266`), `useCopySession.resolveConflict`
  (`frontend/src/hooks/useCopySession.ts:175` — three live buttons
  silently dropping the user's conflict choice), CmdK palette `games`
  + `settings` sections
  (`frontend/src/components/CmdKPalette.tsx:30` — declared types,
  zero producers), most advertised keyboard shortcuts (design spec
  § "Keyboard shortcuts" promises `/` `?` `g …` `a` `n`, no
  handlers), `useKeyboard` chord engine
  (`frontend/src/hooks/useKeyboard.ts:80`), `--version` flag
  (`src/mame_curator/cli/spec.md:38`), four dead `strings.ts`
  entries, and `parse_listxml_bios_chain` + `BIOSChainEntry` not in
  `parser/__init__.py.__all__` or `parser/spec.md` despite three
  modules consuming them. Plus data-integrity gaps:
  `executor.copy_one` chunked path never `fsync`s the `tmp` before
  `os.replace` (`src/mame_curator/copy/executor.py:26` — power-cut
  hazard on big ROM transfers); `persist.restore_snapshot` unlinks
  live files before atomic-writes of restored ones
  (`src/mame_curator/api/persist.py:103`); `downloads.download`
  docstring promises streaming but body fully buffered
  (`src/mame_curator/downloads.py:135` — ~3× RAM amplification);
  `media/cache.py:fetch_with_cache` has no size cap, no scheme
  check, no streaming; `GET /api/activity` reads + parses the
  entire JSONL on every request
  (`src/mame_curator/api/routes/activity.py:32`). Plus load-bearing
  doc drift: `CLAUDE.md:51` says `api/ (P04 — next)` though P04
  shipped 2026-05-01; the README + CLAUDE architecture diagrams
  list `help/` + `setup/` modules that don't exist as packages.
  Layman: A fresh-eyes code review found ~14 places where the docs
  claim a feature exists but the code doesn't actually deliver —
  buttons that do nothing, shortcuts that aren't wired, error types
  that are never raised — plus a handful of "could lose data on a
  crash" spots in the copy + snapshot paths. None are user-blocking
  today but they're the kind of "looks like it works" bugs that
  surprise people later. A fix-pass to burn them off before any new
  feature lands.
  Kind: review-fix.
  Source: indie-review-2026-05-14 Tier 1.
  Lanes: backend, frontend, docs.

- ✅ [mame-curator-1032] **FP28 — Tier 2 review fold-in: hardening + correctness.**
  Bundles ~12 second-tier findings from the same sweep. Concurrency:
  `JobManager._emit` mutates `lifecycle_history` + `subscribers`
  without the lock (`src/mame_curator/api/jobs.py:282`); recyclebin
  counter race on parallel sessions (`recyclebin.py:51`);
  `target_dir_existed` rollback can `rmdir` a sibling's
  just-created dir. Correctness: `_LICENSE_RE` breaks on
  `"Atari (JSA III) (Williams license)"` (nested parens at
  `src/mame_curator/parser/manufacturer.py:11`); `REGION_RE`
  false-positives `World Heroes`-class titles
  (`filter/heuristics.py:12`); `Machine.description` uses `.text`
  only and loses mixed-content (`parser/dat.py:170`);
  `filter.runner` declared `logger` is never called despite Phase C
  spec line 71 requiring it; `_apply_session` raises raw `KeyError`
  on stale post-`model_copy` `sessions.active`. Boundary hardening:
  `_validate_paths` doesn't check `retroarch` / `retroarch_core`
  paths (local-exec via `POST /api/config/import`); `media_proxy`
  returns hardcoded `image/png` + no `Cache-Control` headers. CLI
  exit-code drift: `serve` swallows `KeyboardInterrupt` and returns
  0 instead of 130 (`src/mame_curator/cli/__init__.py:485`); bare
  `except Exception` loses tracebacks; `refresh-inis` surfaces a
  raw `ImportError` traceback when httpx is missing. Plus the
  design § 6.6 deferral: mirrors + sha256 promised on every INI
  refresh, current `updates/ini.py:42` delivers neither (decide vs
  P12 deferral).
  Layman: Same review found ~12 more places where the code
  technically works but has hardening gaps — race conditions only
  visible under heavy concurrent use, regex bugs that mis-tag a
  small minority of games, wrong exit codes that break shell
  scripts. Lower-urgency than FP27 but still bound for v1.3.
  Kind: review-fix.
  Source: indie-review-2026-05-14 Tier 2.
  Lanes: backend, frontend, cli.

- ✅ [mame-curator-1085] **FP32 — closing-review fold-in after P10 (media coverage expansion).**
  Findings from the 3-lane closing indie-review (audit static-analysis clean; its 29 mypy 'cannot find fastapi/yaml' warnings are the scrubbed-env false positive — CI mypy passes; logged as allowlist-015).
  Resolved 2026-07-02 (commit 14f4f1c). All 2 HIGH + 2 MEDIUM + 5 LOW findings fixed TDD (a failing regression test landed first for each behavioural one). H1 isinstance-dict guard in ArcadeDB/WikipediaImage prepare (raise MediaFetchError) + resolve_wikipedia_extract (return None), both unlink the poisoned slot; H2 clipboard guard + resolve-only copied flip; M1 progettoSnaps .is_dir(); M2 AboutSection https-scheme gate; LOWs: api/spec.md 502→404 drift, dead MediaUpstreamError + byCode leaf removed, TokenBucket._last unconditional, resolve .is_file(), ConfigureSourceKeyModal surfaces ApiError.detail + defensive clear. Gates: 846 backend @88% / 341 frontend vitest, all lint/type/security clean; DS05 pins 671→677 / 319→324. Parent P10 stays 🚧 pending the /close-phase re-run.

  HIGH:
  - H1 (media): valid-but-non-object JSON (`[]` / `null` / string) makes `data.get(...)` raise AttributeError in ArcadeDBSource.prepare (sources.py:281), WikipediaImageSource.prepare (sources.py:381) and resolve_wikipedia_extract (wikipedia.py:86-88). Not a JSONDecodeError, so parse-before-trust skips the cache unlink AND resolve_image (catches only MediaRateLimited/MediaFetchError) lets it escape → route 500s + persistent poisoned cache slot, defeating the fallback chain. No test. Fix: `if not isinstance(data, dict)` → unlink slot + raise MediaFetchError (image) / return None (wiki), matching parse-before-trust. Add regression tests.
  - H2 (frontend): DownloadPackModal clipboard copy has no `navigator.clipboard` guard (undefined in non-secure LAN contexts) and sets copied=true even on a rejected/thrown writeText (false success). Fix: guard + only set copied inside `.then`; catch rejection.

  MEDIUM:
  - M1 (media): ProgettoSnapsSource.__init__ probes `.iterdir()` after `.exists()`, so a `snap_dir` that is a regular FILE raises NotADirectoryError → build_registry crashes → every media request 500s. Fix: probe `.is_dir()` (non-dir → self-disable).
  - M2 (frontend): AboutSection binds the server-supplied Wikipedia `url` into an href with no scheme check (WikipediaExtractSchema.url is `z.string()`). Trusted source today, but a poisoned/MITM `javascript:` URL would render clickable. Fix: validate `https:` (or `z.url()`) before rendering; drop the link otherwise.

  LOW:
  - api/spec.md still documents the retired 502 MediaUpstreamError / media_upstream_error surface (P05-era) — update to the resolve_image fallback-chain (miss → 404) per P10-media-coverage.md Route contract.
  - MediaUpstreamError (errors.py:179-183) is now dead code (raised nowhere) + its frontend byCode/strings_internal entry — remove or annotate as intentionally retained (CLAUDE.md rule 11: surfaced, not silently deleted).
  - TokenBucket.acquire leaves _last stale when elapsed<=0 (prod-safe under monotonic; latent under an injected non-monotonic clock) — set _last unconditionally.
  - resolve.py file:// short-circuit uses `.exists()` not `.is_file()` (a dir named x.png would return; url_for already is_file-gates, so practically unreachable).
  - ConfigureSourceKeyModal shows a fixed generic 422 string, discarding the ApiError detail (can't tell unknown-source from bad-key); and clears the secret only via unmount (correct-by-accident) — add a defensive clear on close.
  **Layman:** The closing review of the new artwork-fetching feature found a few real bugs to fix before we call it done. The most important: if an art site returns an unexpected (but valid) response, an image request could error out — and stay broken — instead of quietly trying the next site. Also a "copy command" button that can wrongly say "Copied!" when it didn't. A quick fix-pass to burn these off.
  Kind: review-fix.
  Source: indie-review-2026-07-01 (P10 /close-phase; audit clean modulo the env-mypy false positive).
  Lanes: media, api, frontend, docs.

- ✅ [mame-curator-1086] **FP33 — second closing-review fold-in after P10 (nested parse-before-trust + file:// LFI).**
  Second 3-lane closing indie-review after FP32 shipped. Audit static-analysis clean (28 findings all allowlist-015 env-mypy false positive; CI mypy clean). FP32's 4 fixes verified correct; these are the residual + newly-surfaced defects.
  Resolved 2026-07-02 (commit c50c58b). All 2 HIGH + 1 MEDIUM + 5 LOW + 2 INFO fixed TDD (a failing regression test landed first for each behavioural finding). H1 file:// LFI gated to the local pack source (by name); H2 nested type guards across ArcadeDB (result/first/URL-fields), WikipediaImage (thumbnail), wiki-extract (content_urls.desktop); M1 progettoSnaps probe wrapped in except OSError → self-disable; L1 DownloadPackModal resets copied on close; L2 api/spec.md +3 routes +MediaSourceUnknownError +corrected chain order; L3 stale check_error_codes_sync.py comment fixed; L4 SourceSecret .strip() (whitespace-only → 422); L5 secret-route coupling documented; INFO ConfigureSourceKeyModal onSuccess→handleOpenChange, P06-frontend-mvp.md media_upstream_error dropped. Gates: 854 backend @88% / 342 frontend vitest, all lint/type/security clean; DS05 pins 677→685 / 324→325. Parent P10 stays 🚧 pending the /close-phase re-run.

  HIGH:
  - H1 (media, SECURITY/LFI): resolve_image's `file://` short-circuit (resolve.py:80-88) fires for ANY source's url_for, not just the local ProgettoSnaps pack. ArcadeDB's first hop is plaintext HTTP (sources.py:220) and returns upstream-controlled URL strings with no scheme/type check, so a MITM/hostile `file:///etc/passwd` is served as an image — bypassing the cache-layer `_ALLOWED_URL_SCHEMES` guard (which runs after the short-circuit). Fix: gate the file:// branch to the local-pack source only (isinstance ProgettoSnapsSource or a per-source local_pack flag) AND/OR confine the resolved path within snap_dir; any non-local source emitting file:// → treat as a miss.
  - H2 (media): FP32's parse-before-trust `isinstance(data, dict)` only guards the TOP level; 4 nested accesses still assume upstream shape → uncaught AttributeError/TypeError/KeyError → route 500 (incl. the "never-500s" wiki path, whose route catches only MediaError): (1) ArcadeDB result[0]/first.get (sources.py:292-299) on list-of-non-dict / truthy-non-list result; (2) ArcadeDB flyer/title/ingame stored with no isinstance(str) (sources.py:297-305) → non-str URL → resolve_image url.startswith crash (also feeds H1); (3) WikipediaImage (data.get("thumbnail") or {}).get("source") (sources.py:397) on truthy-non-dict thumbnail; (4) wikipedia.py content_urls.desktop.get("page") (wikipedia.py:95) on non-dict desktop. Fix: isinstance-guard each nested step (list/dict/str), treating a mismatch like a parse failure (unlink+raise MediaFetchError / return None). Reproduce-before-fix: FP32 tests only covered top-level shapes.

  MEDIUM/LOW:
  - M1 (media): ProgettoSnapsSource.__init__ is_dir()+iterdir() probe still crashes on a permission-denied dir (is_dir re-raises EACCES; iterdir raises PermissionError on x-but-not-r) → build_registry 500 (sources.py:171,179). Fix: wrap probe in try/except OSError → self-disable.
  - L1 (frontend): DownloadPackModal `copied` never resets; reopening the modal without leaving the Media tab still reads "Copied!" (never-lies axis, same as ConfigureSourceKeyModal's defensive clear). Fix: setCopied(false) on close.
  - L2 (api/docs): api/spec.md route inventory missing 3 shipped media routes (GET /media/{name}/wiki, GET /api/media/sources, PUT /api/media/sources/{name}/secret) + error table missing MediaSourceUnknownError (422); fix the illustrative chain-order parenthetical.
  - L3 (frontend/docs): strings_internal.ts:662-664 cites a `tools/check_error_codes_sync.py` byCode-sync gate that does not exist (never built) — correct the comment (or add the gate).
  - L4 (api): SourceSecret stores the pasted key verbatim (schemas.py:129) — a trailing newline/space is written to the 0600 file. Fix: .strip() validator.
  - L5 (api): secret route hardcodes mobygames_key_path() ignoring `name` (media.py:189) — safe today (only mobyGames in _SECRET_SOURCES) but clobbers on a 2nd source; add a name→path map or guard comment.

  INFO (fold if cheap): ConfigureSourceKeyModal onSuccess uses onOpenChange not handleOpenChange (skips save.reset — harmless while conditionally mounted); docs/specs/P06-frontend-mvp.md:161 still lists retired media_upstream_error; per-request snap-dir re-stat (perf, defer).

  Convergence: 2 FP in a row (FP32, FP33) — under the checkpoint of 5.
  **Layman:** A deeper re-review of the artwork feature found two more real bugs FP32's first pass missed: an art site could be tricked into serving a private file off your computer, and a few more "unexpected response shape crashes the request" spots. This pass burns them off before we call P10 done.
  Kind: review-fix.
  Source: indie-review-2026-07-02 (P10 /close-phase re-run; 3-lane: media chain / API surface / frontend).

- ✅ [mame-curator-1087] **FP34 — third closing-review fold-in after P10 (tail: mobygames read guard + spec drift).**
  Third closing verification after FP33 shipped. Both lanes confirmed all FP33 fixes correct + complete; audit clean (allowlist-015, now also in the .ants_review_falsepos.jsonl ledger). Three tail findings:
  Resolved 2026-07-02 (commit a4aac3e). All 2 MEDIUM + 1 LOW fixed (mobygames read-guard TDD; 2 doc one-liners verified against code). M1 MobyGamesSource._resolve_key read now inside the guard, catching (OSError, UnicodeDecodeError) → self-disable; M2 dropped the spurious Mut. ✓ on the secret route in api/spec.md; L1 added strings.errors.byCode.media_source_unknown. Also committed .ants_review_falsepos.jsonl (machine-readable mypy allowlist-015 ledger). Gates: 855 backend @88% / 342 frontend vitest, all lint/type/security clean; DS05 pytest 685→686. Third and final verification round — severity trailed off to one-line fixes; media surface fully hardened + verified. Parent P10 ready to close (pending co-located media/spec.md, mame-curator-1058).

  MEDIUM:
  - M1 (media): MobyGamesSource._resolve_key reads the key dotfile OUTSIDE the try/except OSError that guards stat() (mobygames.py:204) — a non-UTF-8 key file raises UnicodeDecodeError (a ValueError, not OSError), and a TOCTOU delete/perm-change between stat() and read raises OSError; either escapes __init__ → build_registry → 500s every media request instead of self-disabling. Same class as FP33 M1 (guard stopped one line short). Fix: widen the guard to cover read_text, catching (OSError, UnicodeDecodeError) → return None (self-disable). Reproduce-before-fix.
  - M2 (api/docs): api/spec.md:212 marks PUT /api/media/sources/{name}/secret as Mut. ✓, but the route takes no world_lock and mutates no WorldState (media.py:176 plain sync def, no world param) — contradicts the spec's own Mut. definition + lock-guarded-routes list. Drift introduced by FP33 L2. Fix: drop the ✓.

  LOW:
  - L1 (frontend/docs): MediaSourceUnknownError (media_source_unknown, 422) has no strings.errors.byCode entry, though api/spec.md § error-table rule says a new code MUST add one. Impact nil (ConfigureSourceKeyModal surfaces error.detail, and the code is UI-unreachable) — but the spec's own MUST. Fix: add the byCode entry.

  Convergence: 3 FP in a row (FP32/33/34) — under the checkpoint of 5; severity trailing off (round 3 = one-line guard + one-char doc + nil-impact LOW). User elected fix + targeted verify + close (no full 4th review round).
  **Layman:** The final review round of the artwork feature found three small leftovers — one real (a corrupt API-key file could crash the whole feature instead of just disabling that one source) and two doc nits. This pass clears them so P10 can close.
  Kind: review-fix.
  Source: indie-review-2026-07-02 (P10 /close-phase 3rd attempt; 2-lane verification of FP33).

### 📝 Cold-eyes 2026-05-18

**Theme:** Docs reviewed: 12 lanes (contracts, standards, decisions,
spec/P10, spec/P14, spec/FP27, spec/FP28, spec/DS02..DS05,
per-feature-specs). Single-pass with all severities folded inline;
items below are the verified deferrals that couldn't be auto-fixed
under a docs-review skill.

- ✅ [mame-curator-1057] **Author `src/mame_curator/api/spec.md`.**
  Shipped P04 API module ships without a co-located `spec.md`,
  violating the project rule in `coding-standards.md § 7` + `CLAUDE.md`
  ("No feature merges without a `spec.md` next to its code"). Three
  cold-eyes lanes flagged the gap.
  Layman: We have a contract document for some shipped modules but
  not all — fill in the missing ones so reviewers can audit the
  whole codebase by reading the contracts.
  Kind: doc.
  Lanes: api, docs.
  Source: cold-eyes-2026-05-18 lanes standards + per-feature-specs + decisions.
  Resolved 2026-06-30: authored src/mame_curator/api/spec.md — the co-located P04 API contract (app factory + lifespan app.state model, frozen WorldState + the 14-route world_lock concurrency invariant, the ApiErrorBody envelope + 24-entry code/status table, the 46-route inventory, copy-job lifecycle + SSE, the home+4-paths FS sandbox, config snapshots/persistence, media proxy, SPA fallback). Ran /cold-eyes to a clean pass (4 loops; every verified HIGH/MEDIUM/LOW fixed — home-root allowlist omission, TokenBucket name + config key, 12→14 lock count, video temporal claim, limiter construction shape, root-id hash shape, MediaRateLimited wire-reachability note).

- ✅ [mame-curator-1058] **Author `src/mame_curator/media/spec.md`.**
  Shipped P05 module (with P10 still in flight) ships without a
  co-located `spec.md`. Same rule violation as 1057. Wait for P10 to
  close before drafting so the spec captures the full source surface
  (libretro + progettoSnaps + ArcadeDB + Wikipedia + MobyGames).
  Layman: Same fill-in-the-gap as 1057 but for the media-cover module.
  Kind: doc.
  Lanes: media, docs.
  Source: cold-eyes-2026-05-18 lanes standards + per-feature-specs.
  Re-checked 2026-06-30 (1060/1061 session): still blocked. P10 remains in flight per .claude/workflow.md §1 — Step 3, chunk 6 (MobyGames) plus chunks 7–11 (registry/orchestrator) unshipped. Gate holds: drafting media/spec.md now would document a partial source surface (MobyGames absent). Stays parked until P10 closes.
  Resolved 2026-07-03: authored src/mame_curator/media/spec.md — the co-located module contract for the shipped media/ package (P10). Distilled from docs/specs/P05-media.md + P10-media-coverage.md and verified clause-by-clause against src/mame_curator/media/*.py. Ran 5 /cold-eyes loops to convergence (severity fell HIGH→MEDIUM→LOW; 6 independent cold readers); all verified findings (1 HIGH, 2 MEDIUM, ~11 LOW) fixed inline. media/ is no longer the sole shipped module without a co-located spec.md audit surface.

- ✅ [mame-curator-1059] **Author `src/mame_curator/updates/spec.md`.**
  Shipped P07 module ships without a co-located `spec.md`. Same rule
  violation as 1057. ADR-0004 § "Post-v1 hardening path" already
  identifies this as the first step; lift it from a buried footnote to
  a tracked bullet.
  Layman: Same fill-in-the-gap as 1057 but for the auto-update module.
  Kind: doc.
  Lanes: updates, docs.
  Source: cold-eyes-2026-05-18 lanes standards + per-feature-specs + decisions.
  Resolved 2026-06-30: authored src/mame_curator/updates/spec.md — the co-located P07 reference-data-refresh contract (refresh_inis / refresh_snaps / discover_snap_pack_url, the two report dataclasses, the 2x disk-space gate + dest_dir/parent probe, the path-separator zip-slip defense, the complete failure-mode enumeration: report-vs-raise for disk-gate/download vs extract/discovery-HTTP). Ran /cold-eyes to a clean pass (6 loops; every verified HIGH/MEDIUM/LOW fixed — INI mandatory/fifth framing, dangling ROADMAP ref, MiB/MB units, pack retention, DEFAULT_DEST, extract-failure-raises correction, discovery raise_for_status path). 1058 (media spec) stays blocked per its body until P10 closes.

- ✅ [mame-curator-1060] **Author `docs/journal/P14.md`.**
  P14 closed 2026-05-17 with tag `P14-complete` but no journal entry.
  Every other closed phase has one (`DS02`, `DS03`, `DS04`, `DS05`,
  `FP27`, `FP28`). Standalone fix; scrape the close commit body +
  CHANGELOG `### P14` section for the journal body.
  Layman: Missing diary entry for the per-game-review-state phase.
  Kind: doc.
  Lanes: docs.
  Source: cold-eyes-2026-05-18 lane spec/P14.
  Resolved 2026-06-30: authored docs/journal/P14.md from the P14-complete tag body + CHANGELOG ### P14 — chunk→commit map, the passive-swap (INV-4) / per-request-filter architecture, the chunk 8+15 folding, and the 507→535 backend / 289→300 frontend test deltas.

- ✅ [mame-curator-1061] **Promote P14 review-state contract to a module-co-located spec.**
  P14 spec § Files-touched lists
  `src/mame_curator/filter/review_state_spec.md` as the close-time
  promotion target; it doesn't exist on disk and the contract lives
  inside `filter/spec.md` for now. Extract the review-state clauses
  into the co-located file (or merge them into the larger module spec
  if the project prefers one-spec-per-module).
  Layman: Optional restructure — split the review-state contract into
  its own document, mirroring how parser, copy, cli already have
  per-feature specs.
  Kind: doc.
  Lanes: filter, docs.
  Source: cold-eyes-2026-05-18 lane spec/P14.
  Resolved 2026-06-30: created src/mame_curator/filter/review_state_spec.md — the per-feature co-located contract (model/loader/enums, the three /api/state routes, the ?review_state= per-request filter, the passive-swap fact, 13 invariants) extracted from docs/specs/P14-review-state.md and verified clause-by-clause against shipped code. De-staled P14's two promotion notes and added a filter/spec.md back-pointer. User elected the separate-file option over merging into filter/spec.md. Ran /cold-eyes to a clean pass (3 loops): fixed a world-lock over-claim (GET is lock-free), an unshipped-snapshot-caption claim (→ roadmapped 1078), a GET-can't-404 nit, and a coupled copy/spec.md ReviewStateDetails type bug (str, not ReviewStateValue).

- ✅ [mame-curator-1062] **Re-introduce a Radix-Esc regression lock for FP27 A6a.**
  `frontend/src/components/__tests__/EscOverlayBehavior.test.tsx`
  was deleted by DS04 ("-2 from EscOverlayBehavior deletion") but
  FP27 § A6a / R1d depend on it as the lock that ambient Esc handling
  in Radix `Dialog` + `AlertDialog` is honored. If Radix ever drops
  the ambient handler, A6a silently regresses. Restore the assertion
  somewhere — either as a slim regression test or merged into an
  existing Dialog test.
  Layman: A safety-net test that ensures pressing Esc closes overlays
  was deleted; restore it so a future library upgrade can't quietly
  break this.
  Resolved (2026-09-26): restored
  frontend/src/components/__tests__/EscOverlayBehavior.test.tsx from
  before DS04 T3.9, pointing at docs/design.md's Esc promise, plus a
  third case for the drawer (a Radix Dialog-based Sheet), which the
  promise also names. Proven able to fail: blocking Esc on the Sheet
  reds that case. Vitest pin 341 -> 344.
  Kind: test.
  Source: cold-eyes-2026-05-18 lane spec/FP27.
  Lanes: frontend, tests.

- ✅ [mame-curator-1063] **Resolve `docs/help/` build-tooling gap.**
  FP27 pre-spec verification noted that `docs/help/` doesn't exist
  at repo root; running help routes in dev returns 404 unless
  `MAME_CURATOR_HELP_DIR` is set. Either build tooling that populates
  `docs/help/` ships, or the help routes need a graceful in-tree
  fallback. Currently a load-bearing ghost feature.
  Layman: The in-app Help pages route silently 404s on a fresh
  checkout — wire up the missing piece that populates the help
  directory.
  Resolved (2026-09-26, owner chose "write starter pages"): the route
  code was fine; docs/help/ simply never existed, so Help showed its
  empty state. Added four pages (01-getting-started, 02-choosing-games,
  03-copying-games, 04-command-line), each claim checked against the
  README, strings_internal.ts and the components. New test
  test_shipped_help_pages_are_listed_and_render reads the default
  location (red with the folder moved aside, green with it). Empty-state
  hint no longer says "Phase 7". Bundling note added to 1095; the same
  stale wording in Settings → Updates filed as 1114.
  Kind: fix.
  Source: cold-eyes-2026-05-18 lane spec/FP27.
  Lanes: api, docs.

- ✅ [mame-curator-1064] **Reconcile `CLAUDE.md` "fix-passes don't get specs" rule with the FP05/FP25/FP27/FP28 precedent.**
  CLAUDE.md
  states *"Fix-passes (`FP##` / `DS##`) don't get specs — they
  correct code against the existing module spec."* In practice every
  recent multi-tier fold-in (FP05, FP25, FP27, FP28, DS02–DS05) has
  shipped a full spec, and the journal entries explicitly credit the
  spec for catching highest-leverage drift before implementation. Pick
  one — either amend CLAUDE.md to allow long-form specs for multi-tier
  fold-ins, or trim those specs and move the body into journals.
  Layman: The project rules say fix-pass passes don't need a spec,
  but in practice every big one does — line up rules and reality.
  Kind: doc.
  Lanes: docs.
  Source: cold-eyes-2026-05-18 lane spec/FP27 (H1).
  Resolved 2026-06-30: amended the CLAUDE.md spec-discipline rule — fix-passes still don't *require* their own spec, but a multi-tier fold-in MAY carry a long-form docs/specs/<ID>.md when the upfront contract earns its keep, matching the FP05/FP27/FP28/DS01–DS05 reality the journals credit. User elected amend-the-rule over trimming the 11 existing specs.

### 🤝 Community & funding

- ✅ [mame-curator-1073] **Add a GitHub Sponsors donation link.**
  User-requested. Minimal deliverable: `.github/FUNDING.yml` with `github: [<handle>]` so the GitHub repo shows a "Sponsor" button. Optional surfaces: a README sponsor badge/link and an in-app Support/Donate link (e.g. on the About / help surface — pulls in the frontend lane if added). Prerequisite: the maintainer must have GitHub Sponsors enabled on their account, and the Sponsors handle confirmed (repo owner is `milnet01`) before `.github/FUNDING.yml` is written — an unconfigured handle renders a dead button. Source: user-request 2026-06-10.
  **Layman:** Add a "Sponsor" button to the project so people can donate to the maintainer.
  Kind: chore.
  Lanes: packaging, docs.
  Source: user-request-2026-06-10.
  Resolved (2026-09-28): the minimal deliverable already exists.
  .github/FUNDING.yml lists `github: [milnet01]`, Patreon and a Paybru
  tip link (last changed in dd88745, 2026-07-02). The prerequisite
  holds: GitHub's API reports milnet01's Sponsors listing live and
  public (hasSponsorsListing true, isPublic true). The optional README
  badge and in-app Donate link were not added; they await the user's
  choice.
  User decision (2026-09-28): add a Sponsor badge to the README and a
  'Support this project' link on the app's About tab. No feature is
  gated on donating.

---

## 1.4.0 — Library polish (target: 2026-Q3)

**Theme:** UX touch-ups and review-state tracking deferred when
v1.0.0 shipped on a tight budget. The single largest feature is
P14 (per-game review state).

### 🎨 Features

- ✅ [mame-curator-1014] **P14 — Per-game review state (closed 2026-05-17).**
  Shipped: per-game enum (`pending` / `reviewed` / `skipped` /
  `needs-decision`) persisted under `data/state.yaml` (single file
  rather than `data/state/` per Step-1 design call — see spec
  §"Open design calls"). Frontend-only badge on GameCard when state
  is non-default; segmented review-state filter (`RadioGroup`)
  above the existing sidebar switches; keyboard shortcuts (R / S /
  ?) wired both inside the library grid and inside the alternatives
  drawer; progress chip + walkthrough toggle in the /library
  header; walkthrough auto-advance on by default, persisted in
  localStorage. Activity log gains a `review_state` event for every
  mutation (state/previous as plain strings so the log records the
  sparse-store sentinel `"pending"`). 13 INVs codified in
  `docs/specs/P14-review-state.md`. Lanes: api, frontend, persist, tests.
  Kind: implement.
  Lanes: api, frontend, persist, tests.

- ✅ [mame-curator-1038] **FP30 — Auto-save indicator on Settings page.**
  Settings page already auto-saves on every change via
  `useConfigPatch` (`frontend/src/hooks/useConfig.ts:21`), but
  `onSuccess` emits no UI feedback — only `onError` toasts. Users
  edit RetroArch paths (or any other field), the PATCH succeeds
  silently, and there's no signal the save happened. Fix: wire a
  brief success toast or a subtle inline "Saved ✓" pill on every
  successful PATCH, mirroring the `useReviewState` hook's pattern.
  Layman: When you change a setting it saves automatically right
  now, but the page doesn't say anything — so it feels like nothing
  happened. Add a small "Saved" indicator that flashes briefly each
  time.
  Kind: fix.
  Lanes: frontend, tests.
  Source: user-2026-05-17 ("the settings page seems to save in
  'real time' (as you make changes, they are saved automatically.
  This is awesome but there is no indication that this is
  happening").
  Dependencies: none.
  Resolved (2026-09-28): useConfigPatch's onSuccess now shows a
  "Settings saved" toast for 1.5 s. It uses one fixed id
  (`config-saved`), so a burst of edits updates a single toast rather
  than stacking. This follows the app's existing sonner success toasts.
  Errors still toast through toastApiError. Regression test in
  hooks/__tests__/useConfig.test.tsx, red before the change.

- 📋 [mame-curator-1039] **P16 — UI polish + theme expansion.**
  Visual-polish pass across the app for end-user perception of
  professionalism. Tactical surface: typography (font choice,
  weights, sizing rhythm), spacing rhythm (padding / margins /
  vertical-rhythm consistency), color depth (hover / focus / active
  state polish across themes), iconography (button hierarchy, icon
  density), loading / empty states (skeleton screens, empty-list
  illustrations), information density. Existing four arcade themes
  (`double_dragon`, `pacman`, `sf2`, `neogeo`) get a quality pass
  + possibly two more (Galaga, Donkey Kong, CPS-2 — user to
  confirm at Step 1). Scope-firewall: visual polish only; no new
  features.
  Layman: Pass over every screen for visual quality —
  fonts, spacing, colors, loading screens. Also improve the existing
  arcade-themed colour schemes (Pac-Man, Street Fighter II, Neo Geo,
  Double Dragon) and maybe add a couple more.
  Kind: implement.
  Lanes: frontend, tests.
  Source: user-2026-05-17 ("I would also like the whole site to be
  made more professional looking too please. Also, add in themes
  too please. Maybe base the themes on some popular arcade / MAME
  games").
  Dependencies: none.
  User decision (2026-09-28): add all three new themes, Galaga, Donkey
  Kong and CPS-2, alongside the polish pass on the existing four.
  2026-12-22, seen in a v1.4.1 screenshot and still in the code: the
  versions panel (AlternativesDrawer.tsx) has no side padding, so the
  Wikipedia text and the version cards touch the panel's edges.
  2026-12-22, from the review of mame-curator-1292 slice 1: in SF2 the red
  button's black text drops to about 4.0:1 while hovered (bg-destructive/90
  over the page background). At rest it is 4.76:1.

- ✅ [mame-curator-1010] **P12 — In-app self-update + INI diff-preview UI.**
  App self-update via `updates/app.py` (version compare; snapshot
  config / overrides / sessions before update; git-pull on dev
  mode or release-download on frozen install; one-click rollback).
  `updates.channel` wiring (`stable` checks tagged releases; `dev`
  checks `main`). UpdatesPanel in Settings ("Check now", "What's
  new" modal rendering the upstream CHANGELOG, "Apply update" with
  progress + rollback). INI refresh diff-preview modal: run new
  INI files against the parsed DAT and show "new winners / dropped
  winners / changed winners" before confirming.
  Layman: Let users update the app from inside it (no
  command-line). When the reference INI files update — the lists
  of "which games are mature", "which are best in show", etc. —
  show a preview of what'll change BEFORE applying ("12 games
  newly flagged mature; 3 unflagged").
  Kind: implement.
  Lanes: updates, frontend, api, tests.
  Source: planned (deferred from P07, 2026-05-04, with user
  acceptance: "I do still want self update but that can be added
  later").
  Dependencies: P07 ✅ (downloads + INI refresh CLI).
  User decision (2026-09-28): build it this round, after 1095 lands,
  since the frozen-install update path depends on the bundles.
  User decision (2026-09-28): a bundle (AppImage / .exe / .dmg) updates
  by downloading the new release file into the same folder and telling
  the user to close this one and open the new one; the old file stays as
  the fallback. A git clone updates in place with a snapshot first and
  rollback on failure (design.md §6.7). Survey (2026-09-28): nothing
  exists yet; /api/updates/check is a stub the frontend never calls;
  UpdatesConfig.channel/check_on_startup/ini_check_on_startup are read
  by nothing; api/persist.py snapshot_files/restore_snapshot are
  reusable; activity types IniRefreshedDetails and AppUpdatedDetails
  exist with no emitter.
  Resolved (2026-09-28): shipped per docs/specs/mame-curator-1010-self-update.md
  (accepted after two review-contract loops). Settings → Updates checks
  GitHub, shows the release notes, updates a git clone in place with a
  snapshot and rollback, downloads a verified bundle beside itself, and
  previews an INI refresh before applying it. check-code clean on the
  change set; review-code (3 lanes) returned 26 findings plus 2 tool
  findings: 25 fixed, 5 dismissed (reasons in commits 52a64e1, 9d741b8;
  tool noise as audit-allowlist-016/017), 3 queued as mame-curator-1131
  and mame-curator-1132. Commits 954c8b2..35dd167.

- ✅ [mame-curator-1079] **MobyGames cover-URL parse + JSON-body caching (P10 chunk 6 deferred half).**
  P10 chunk 6 shipped the key-handling half of `MobyGamesSource`
  (env/0600-dotfile resolution, missing-key + 401/403 disable,
  key-redacted errors, rate-limit). The success-path cover-URL
  extraction + JSON-body caching are DEFERRED: the spec's guessed
  `cover_url` field is unverified and the real MobyGames `/v1/games`
  response nests the cover differently, so the parse can't be written
  correctly without a real API key (none on this machine; no anonymous
  API access). To close: register a free key at mobygames.com, capture
  `tests/fixtures/mobygames_pacman.json`, pin the cover field path in
  docs/specs/P10-media-coverage.md § "4. MobyGames", implement the 200-path parse in
  `src/mame_curator/media/mobygames.py` (replacing the deferred no-op),
  add a happy-path `prepare`-populates-cover test, and delete
  `test_mobygames_source_200_does_not_populate_cover_yet`. Until then
  MobyGames is in the chain (when keyed) but yields no covers — it's
  last in the default fallback order, so zero user-visible regression.
  Dependencies: P10 chunk 7 (registry/orchestrator) does NOT block this;
  this can land as a post-P10 fix-pass.
  User decision (2026-09-28): "Add support for MobyGames but
  unfortunately, I won't be paying for it any time soon." The API needs
  a paid key, so build the cover parse from MobyGames' published API
  documentation, say plainly that it is unverified against the live
  service, and leave it switched off unless a key is present.
  Licensing (2026-09-28, user asked whether accepting donations clashes
  with MobyGames' non-commercial Hobbyist/Bundle terms): keep
  bring-your-own-key. The key's terms bind its holder; the app never
  ships a key, never fetches on anyone's behalf, never gates MobyGames
  behind donations, and never redistributes its images. When this ships,
  the key field says the key is the user's own and falls under
  MobyGames' terms. MobyGames' API/terms pages refused automated reads
  (403); its subscribe page lists a free application for researchers and
  not-for-profits.
  Resolved (2026-09-28): title search, the first result's Arcade
  platform, its covers (front cover preferred), both bodies cached in
  <cache_dir>/mobygames/ under key-free hashed names and written only
  after they parse. Shape taken from the published API as Skyscraper's
  src/mobygames.cpp parses it; unverified against the live service (no
  key). The key dialog states the key is the user's under their plan's
  terms. Tests: tests/media/test_sources_mobygames_covers.py
  (mutation-checked: disabling the cache read fails the served-from-disk
  test).
  **Layman:** MobyGames knows your key but can't pull a cover image yet — that last step needs a real key to confirm the data format. Finish it once a key is available.
  Kind: implement.
  Source: in-session-2026-07-01 (P10 chunk 6 — user elected "key-handling now, fetch later").

- 📋 [mame-curator-1080] **UI localization — translate the interface into additional languages.**
  Frontend-only localization (i18n) of every visible label / message.
  Decision (2026-07-01, user): go route (a) — adopt a real i18n library
  (not the hand-rolled per-locale catalogue). All the strong React i18n
  libraries are free / open-source (MIT), so cost is not a factor.
  Shortlist for the Step-1 spec to lock: react-i18next (frontrunner —
  largest community + docs, safest for a solo maintainer), LinguiJS
  (alternative — native ICU message format + auto-extraction + strong
  TypeScript), FormatJS/react-intl (ICU-heavyweight fallback). Spec picks
  one after weighing how the 45 interpolation functions migrate + bundle
  size.

  New sub-decision the spec must also settle: source of the actual
  translated *text* (the library only organises/displays it). Human
  translation (most accurate) vs a machine-translation seed — free options
  noted for the latter: LibreTranslate (self-hostable OSS), Argos Translate
  (offline), DeepL free API tier. Likely: MT-seed 1-2 pilot locales, then
  refine.

  **Enabler (mostly done):** all user-facing copy already funnels through
  one catalogue — `frontend/src/strings_internal.ts` (682 lines, section-
  keyed) behind the stable `strings.ts` facade (DS02 A3). There are no
  scattered hardcoded strings to hunt down; that groundwork is the hard 80%.

  **The design fork to settle at spec time (Step 1):** 45 of the catalogue
  entries are interpolation *functions*, not plain strings — plurals,
  multi-arg, `n.toLocaleString()` (e.g. `progressChip(handled, total, pct)`,
  `bulkAdd(n)`). A naive `strings.<lang>.ts` object-swap can't localise
  those cleanly. Two credible approaches:
  (a) Adopt a real i18n library (react-i18next or FormatJS/react-intl)
  with ICU message format — proper plural/gender rules, locale
  detection + switching, an extraction pipeline for translators. Cost
  is migrating the 682-line catalogue + 45 functions to message keys.
  (b) Keep the typed hand-rolled catalogue: one `strings.<lang>.ts` per
  locale implementing the same shape (functions included) + a light
  locale-switch context. No new dependency, keeps the typed call
  sites, cheaper to start — but each translator writes plural logic
  in code and there's no ICU tooling.

  **Sub-pieces (regardless of fork):** browser-locale detection
  (`navigator.language`); a persisted UI-language config field (distinct
  from the game-metadata `languages.ini` / `region_priority` filtering —
  that's the games' own languages, not the app's); a Settings LanguageSwitcher
  (parallels ThemeSwitcher / LayoutSwitcher); number/date via `Intl`; a
  translation-file workflow; pick 1–2 pilot locales to prove the pipeline.

  **Out of scope:** backend stays English — it emits error *codes*, and the
  frontend `errorByCode` map already turns them into friendly copy, so
  localisation is entirely frontend-side. CLI (`rich.Console`) output stays
  English (operator-facing). RTL layout (Arabic/Hebrew) is a likely
  follow-up, not v1 of this feature.

  Kind: feature. Post-v1; needs a Step-1 spec + cold-eyes to resolve the
  fork before sizing. Dependencies: none hard.
  **Layman:** Today every menu, button, and message is English only. Add the ability to display the interface in other languages (Spanish, French, German, …) with a language picker in Settings, next to the existing theme and layout pickers.
  Kind: feature.
  User decision (2026-09-28): react-i18next, with Spanish, French and
  German seeded by machine translation and marked as open to
  improvement. Scheduled this round.
  Waiting-on: user (five choices in the draft spec, 2026-12-23). Building
  goes ahead on the recommended answers, all cheap to change:
  1. The user chose react-i18next on 2026-09-28. The draft uses its engine,
     i18next, without the React add-on, because changing the language reloads
     the page and the add-on would do nothing. Adding it back is small.
  2. After an update, someone using the app in English keeps English; only a
     new install follows the browser's language.
  3. The Help pages stay English for now, and say so.
  4. Translations use the polite form (Sie, vous, usted).
  5. The Activity page's English becomes plainer for everyone.
  Source: user-request-2026-07-01 ("Please roadmap adding support for additional languages" → clarified: translate the UI).

- ✅ [mame-curator-1126] **Read artwork already scraped by ES-DE as a local media source.**
  ES-DE (EmulationStation Desktop Edition) keeps scraped media as plain
  files under `<ES-DE home>/downloaded_media/<system>/<type>/`. On this
  machine the MAME folder is
  `/mnt/Emulators/Multi-System/ES-DE/ES-DE_x64.AppImage.home/ES-DE/downloaded_media/mame`,
  with covers, marquees, screenshots, titlescreens, videos, 3dboxes,
  fanart, manuals, miximages and physicalmedia. Files are named after the
  ROM file stem, which is usually the MAME short name (`10yard85.png`) but
  sometimes a descriptive title (`1941 - Counter Attack.png`), so matching
  needs the short name first and the description as a fallback. New
  `MediaSource` beside LibretroSource / ProgettoSnapsSource, read-only,
  with the ES-DE media folder set in Settings and the source off until
  it is set. User note: "in case someone has other ways of scraping
  items", so the source should take any folder laid out the ES-DE way,
  not only ES-DE's own.
  User's installs (2026-09-28): ES-DE at
  /mnt/Emulators/Multi-System/ES-DE/ (media under
  ES-DE_x64.AppImage.home/ES-DE/downloaded_media/mame) and RetroArch at
  /mnt/Emulators/Multi-System/RetroArch/. RetroArch stores downloaded
  thumbnails in the libretro-thumbnails layout
  (thumbnails/<playlist>/Named_Boxarts, Named_Snaps, Named_Titles), so
  the same local-folder source should read a RetroArch thumbnails folder
  as well as an ES-DE one.
  Resolved (2026-09-28, 0b71f5d): EsdeSource and
  RetroArchThumbnailsSource in media/local_folders.py, file:// like
  progettoSnaps, off until media.esde_media_dir /
  media.retroarch_thumbnails_dir is set, first in the default order,
  confined to their folder; resolve_image's file:// allowlist names all
  three local sources. Settings -> Media folder fields via FolderField.
  Verified live on the user's ES-DE and RetroArch folders.
  **Layman:** If you already use ES-DE, the app can show the box art, marquees, screenshots and videos ES-DE has downloaded, with no second download.
  Kind: feature.
  Source: user-request-2026-09-28.
  Lanes: media, api, frontend.

- 💭 [mame-curator-1127] **Use RetroDB as an artwork and metadata source.**
  RetroDB (`/mnt/Games/Scripts/Linux/RetroDB`) is the user's sibling
  project. How it stores or serves media, and whether it has an API this
  app can call, is not yet known; asked the RetroDB session 2026-09-28.
  Design waits on that answer. Likely a `MediaSource` like the ES-DE one
  (mame-curator-1126).
  User's install (2026-09-28): /mnt/Games/Scripts/Linux/RetroDB/.
  Survey (2026-09-28, read-only, no reply yet from the RetroDB session):
  RetroDB's database (database/roms.db, SQLite) holds 0 games in every
  arcade system (mame, arcade, fbneo, cps1-3, neogeo); only neogeocd has
  content. Games are keyed by games.id; there is no MAME short-name
  column (only the basename of rom_path could stand in). Art lives under
  static/images/{boxart,boxart_3d,screenshots,fanart,videos} named
  <id>_<source>..., mostly .webp; no marquees. Its arcade-relevant art
  is imported from ES-DE, which 1126 now reads directly. JSON routes
  need a login session. A source built today would return nothing; value
  depends on RetroDB gaining arcade games and a short-name key.
  User decision (2026-09-28): parked as considered. Revisit if RetroDB
  gains arcade games and a MAME short-name key; until then a source
  would return nothing, and ES-DE (mame-curator-1126) already covers the
  art RetroDB imports.
  2026-10-02 RetroDB session answers: RetroDB holds no arcade games
  today (its MAME/Arcade/FBNeo/CPS/Naomi/Atomiswave/Neo Geo systems are
  empty; only Neo Geo CD has 40 discs). Media kinds: boxart, boxart_3d,
  screenshots, fanart, video, manual; no marquee/cabinet/bezel/flyer.
  Keyed by an internal games.id, no MAME short name. SQLite
  database/roms.db, no outside-reader contract. Art is scraped
  (ScreenScraper, RAWG, ES-DE, IGDB, TheGamesDB) with no licence
  granted. Supports keeping 1127 parked.
  2026-12-05: RetroDB now lists 6,273 MAME games keyed by zip basename,
  about 440 with art; the user is still scraping. User decision
  2026-12-05: stay considered; asked the retrodb session for a no-login
  art route or a stable read-only view keyed by short name.
  **Layman:** Your RetroDB game database can supply artwork too, so the app can pull pictures from it.
  Kind: feature.
  Source: user-request-2026-09-28.
  Lanes: media.

- 📋 [mame-curator-1007] **P11 — Contribute missing thumbnails back to libretro-thumbnails.**
  When the user has a CC-compatible image for a game the upstream
  repo doesn't have, generate a staged-files-plus-PR flow so the
  artwork can be contributed back. Default manual-PR path (`git
  format-patch` instructions, no GitHub auth needed); optional
  auto-PR path with a `keyring`-stored PAT scoped to `public_repo`.
  License gate confirms CC-BY compatibility before any upload.
  "Missing-upstream" library filter surfaces eligible candidates
  for batch contribution.
  Layman: When the app identifies a game the upstream art
  collection doesn't have, package the artwork and contribute it
  back (with the user's permission) so other people benefit too.
  Manual flow by default; optional one-click flow with a GitHub
  token.
  Kind: implement.
  Lanes: api, frontend, media.
  Source: user-2026-05-04 ("Can we upload ones they don't have on
  this github project?").
  Dependencies: P05 ✅; P10 (more useful alongside expanded local
  sources).
  User decision (2026-09-28): build it this round.
  User decision (2026-12-23): the app prepares the files and the user sends
  them on the GitHub website. No token and no automatic pull request.
  Waiting-on: user (four small choices in the draft spec, 2026-12-23).
  Each has a recommended answer, and building goes ahead on it: a photo or
  scan the user made of a box or flyer is allowed; prepared files go in
  "MAME Curator shared pictures" in the home folder; the Library switch covers
  missing in-game pictures only; sent files are kept in a Sent folder.

- ✅ [mame-curator-1144] **Guide a new or partially sighted user through the Library instead of showing everything at once.**
  User, 2026-10-30, on the Library page: "I am lost. I don't know where
  to begin. That is why I asked for wizards to help me through it."
  No earlier request is on this roadmap. The Walkthrough mode checkbox
  is not a guide: it only moves to the next game after a review. Scope
  waits on the user's answers.
  User decisions, 2026-10-30. First screen: a full-page guide, one
  question per screen, in large text, with a way out to the full page.
  Wizards, all four: choose and copy games; first-time setup in the
  browser; fix a game's picture or version; settings. Library page:
  larger text and controls by default with a remembered size setting;
  advanced items behind a More options button. The user also ticked
  "leave the page as it is" alongside those two; read as: today's full
  page stays reachable by a switch. Confirm in the spec.
  review-contract 2026-10-30:
  docs/specs/mame-curator-1144-guided-library.md capped at 2 loops, calm
  cap; 29 verified and fixed, the last 11 read by no lane. Status stays
  spec draft until the user answers §14's two questions. Left for the
  build: job_finished carries a status (PARTIAL_FAILURE on a read-only
  destination) that useCopySession drops, so check the Copying step does
  not show a failed copy as done.
  Spec accepted 2026-10-30:
  docs/specs/mame-curator-1144-guided-library.md. User answers,
  2026-10-30: full page one click away; guide shown once to everyone; a
  changed version on a repeat copy keeps both for now; fix
  mame-curator-1152 first. Deferred job_finished status finding folded
  into the spec. Build order: 1152, then this.
  Built 2026-10-30. Still owed before done: the user's judgement of the
  large text on the running app, then check-code and review-code.
  review-code waits for that verdict, because the verdict may change the
  layout.
  Closed 2026-10-30. User's verdict on the large text: good as it is.
  check-code clean on dc8bb1c; review-code findings closed in
  docs/reviews/close-findings-2026-10-30-1144.md: fixed in d0172a7,
  3256068, 96423e8 and 5255cfc; the rest queued as mame-curator-1149 and
  1154 to 1167. One layout change against the user's no-layout ruling,
  disclosed to the user: an open cart at 200% measured a 0px games area
  in Chromium, so the games now keep at least 60% of the window height
  with the cart open. Not run: a real screen reader, browsers other than
  Chromium.
  2026-12-22, from verify-delivery before 1.5.0: straight after setup the
  guide offered every version of every game, because setup never asks for
  the listxml or the reference INIs. The user chose to have the guide say
  what is missing. Built as notes on the affected steps, a BIOS line on
  Check and a section in Help.
  **Layman:** The Library page shows too much at once and gives no starting point. Add step-by-step guidance so a partially sighted user knows what to do first.
  Kind: accessibility.
  Source: user-2026-10-30.
  Lanes: frontend, tests.
  Blocked-by: mame-curator-1152.

- ✅ [mame-curator-1145] **First-time setup wizard in the browser.**
  User decision 2026-10-30. Uses the guide screens from mame-curator-1144. Writes the same four paths.* keys as `mame-curator setup`, through PATCH /api/config.
  2026-10-30: spec docs/specs/mame-curator-1145-setup-wizard.md (gated,
  2 loops, capped calm). Decided: three questions, the playlist goes in
  the destination as mame.lpl; one save at the end; a save in setup mode
  re-reads the DAT, so no restart; run.sh and run.bat stop asking in a
  terminal; `mame-curator setup` stays as a command.
  Built 2026-10-30 in af1c274, stays in progress. Still owed before
  done: check-code and review-code on it, then close-findings, and the
  user's judgement of the wording on the running app. Not run: real
  Windows or macOS, timing with the real 48 MB list.
  2026-11-02: check-code, review-code and close-findings are done, all
  findings disposed: docs/reviews/close-findings-2026-11-02-1145.md.
  Only the user's judgement of the wording on the running app is still
  owed before this flips to shipped.
  User 2026-12-22: the wording and large text suit.
  2026-11-10: the user will try it once the magnifier findings from the LocalWebServerManager screen check are fixed. 1145 stays in progress until then.
  Decided by user 2026-11-10: setup with no --out writing the per-user config is a fix, not a MAJOR break.
  **Layman:** A new user picks their ROM folder, game list file and destination one screen at a time in the browser, instead of answering questions in a terminal or finding Settings.
  Kind: accessibility.
  Source: user-2026-10-30.
  Lanes: frontend, api, tests.

- ✅ [mame-curator-1146] **Wizard to fix a game's picture or version.**
  User decision 2026-10-30. Uses the guide screens from mame-curator-1144. No route or UI chooses a picture per game today, so the picture half is new backend and frontend work and needs its own design. The version half depends on mame-curator-1149.
  2026-11-02: 1149 shipped in 5d00641. The parent is on the alternatives
  reply, not the card. The earlier note saying it was on the card was
  wrong. The picture half still needs its own spec.
  2026-11-05: version half built in 28ca60f: the game's panel links to
  /fix/<game>, a guide screen per 1144. Picture half: spec
  docs/specs/mame-curator-1146-picture-choice.md, in review.
  2026-11-05: picture-half spec docs/specs/mame-curator-1146-picture-choice.md: review-contract, 2 loops (cap), 12 findings fixed, calm cap; loop log in docs/reviews/. Status: draft.
  Decided by user 2026-11-10, spec section 15: 1 yes, an older backup clears picture choices (the snapshot keeps them); 2 yes, Look in more places asks the limited online sources; 3 yes, the entry reads "Fix this game's picture or version, step by step"; 4 no, a choice stays with its version, and the guide says so. Next: amend the spec to use in_use, set Status accepted, build.
  2026-11-05: the picture spec (draft) assumes the address's game is the
  version in use. Since 5ed8924 the alternatives reply's in_use says it;
  amend the spec to use in_use before building.
  2026-11-10: spec amended in 7b5fa84: in_use for the version in use,
  the user's section 15 answers recorded, Status accepted. Picture half
  build started.
  2026-11-10: picture half built in 47d991e, 2f29568, 3c54f5b, 7b045d4, 3e54a8e; no fold-backs. Every INV has a test; pytest 1501 and vitest 809 passed; version-choice and guide-flow e2e 15 passed. Not yet done: spec section 10's manual checks on the running app (a real browser shows the new picture, the labels and large images read well, a real Look in more places), then check-code and review-code.
  User 2026-12-22: the pictures and wording suit.
  2026-12-23: closed. Spec section 10's manual checks: a live run on the
  real library (sf2) showed the browser fetching and showing the new
  picture on the done screen and in the Library, and "Look in more places"
  reaching arcadeDB and Wikipedia; the user judged the pictures and wording.
  review-code of 2026-12-07 read this code (lanes 06, 15, 16); its open
  findings, such as the picture list reloading when the window regains
  focus, are in mame-curator-1291. check-code: ruff, mypy, bandit, eslint
  and tsc clean; semgrep's three hits are two allowlisted sanitised renders
  and a log line that names a source, not its secret; vulture clean.
  **Layman:** Step-by-step help to pick a different version of a game, or a different picture for it.
  Kind: accessibility.
  Source: user-2026-10-30.
  Lanes: frontend, api, tests.

- ✅ [mame-curator-1147] **Wizard for Settings, one topic at a time.**
  User decision 2026-10-30. Uses the guide screens from mame-curator-1144.
  2026-11-05: 06209a7. /settings/guide with four topics: folders, which
  kinds to leave out, region, cart after a copy. Technical settings stay
  on the full page. local-CI.sh green on the commit. Not yet seen by the
  user.
  **Layman:** Walks through the Settings page one topic at a time instead of showing every option.
  Kind: accessibility.
  Source: user-2026-10-30.
  Lanes: frontend, tests.

- ✅ [mame-curator-1216] **An option to leave out compilations.**
  User request 2026-11-10. catver.ini already marks them: data/ini/catver.ini
  has categories such as "MultiGame / Compilation", "Multiplay /
  Compilation" and "MultiGame / Mini-Games" (checked 2026-11-10).
  drop_categories can already do this with a pattern, but that is buried;
  the user wants a plain option. To decide: which MultiGame categories
  count (compilations only, or all multi-game boards), and where the
  switch lives (guided path or More options).
  Decided by user 2026-11-10 (the recommendation): hide all multi-game
  boards: every MultiGame, Multiplay and Multi-Games category in catver, not
  only Compilation.
  Placement: a step in the /start guide after the group choice ("Hide
  compilations?"), and in Settings for changing later.
  2026-11-10, write-spec: no spec. spec-format section 1: the new key
  mirrors drop_japanese_only_text (a bool under filters), the rule is a
  new case in Phase A's drop rules, and the guide step mirrors the
  existing guide steps; cheap to redo. Contract for the build:
  filters.drop_multigame: bool, default false, so nothing changes until
  chosen. Drops a game whose catver category starts with "MultiGame" or
  "Multiplay", or contains "/ Multi-Games"; the drop reason is named
  like the other Phase A reasons. A version choice still wins (filter
  spec Phase C). Settings switch plus the guide step "Hide
  compilations?" after the group choice; the guide stores it as the
  group choice stores its filters. Backup carries the key as part of
  config.
  2026-11-10: 57b5b92. filters.drop_multigame (off by default) drops
  MultiGame, Multiplay and \"/ Multi-Games\" categories as Phase A rule
  5; a version choice still wins. Settings switch on the Filters tab;
  the /start guide asks \"Hide compilations?\" after the group choice
  and saves through PATCH /api/config (the group choice itself stays
  query state). Left: the Settings guide's leave-out topic does not list
  the new switch yet.
  **Layman:** One switch hides games that are bundles of several older games on one board.
  Kind: feature.
  Source: user-2026-11-10.
  Lanes: filter, api, frontend.

- ✅ [mame-curator-1217] **An option to copy only games in a chosen language.**
  User request 2026-11-10. languages.ini already gives each game's
  languages (parse_languages; the games reply carries languages), and
  filters.drop_japanese_only_text is the one language rule today. To
  decide: what to do with a game languages.ini does not list (many have
  no text to read), whether several languages may be chosen, and how
  this sits beside drop_japanese_only_text.
  Decided by user 2026-11-10: a game languages.ini does not list is
  kept; one or more languages may be chosen; a step in the /start guide
  after the group choice ("Which languages can you read?"), and in
  Settings for changing later. Still to settle in the build: how it sits
  beside drop_japanese_only_text.
  2026-11-10, write-spec: no spec, same reasons as 1216 (a list key like
  drop_genres). Contract for the build: filters.keep_languages: list of
  language names, default [] meaning every language. With a list, a game
  is dropped when languages.ini lists languages for it and none is in
  the list; a game it does not list is kept (user, 2026-11-10).
  drop_japanese_only_text stays as it is and applies too. The choices
  are the languages languages.ini names, in its spelling. Settings
  multi-select plus the guide step "Which languages can you read?" (tick
  one or more, or skip to keep every language) after the group choice.
  2026-11-11: 265f01d. filters.keep_languages (default [] = every
  language), Phase A rule 8 after Japanese-only; a version choice still
  wins. GET /api/languages lists the 23 languages languages.ini names,
  most games first. Settings toggles on the Filters tab; the /start
  guide asks \"Which languages can you read?\" after \"Hide
  compilations?\"; the Settings guide's leave-out topic now offers
  compilations and languages. Measured on the repo's config.yaml:
  [English] takes winners from 5609 to 5491.
  **Layman:** Pick a language, and only games whose text is in that language are kept.
  Kind: feature.
  Source: user-2026-11-10.
  Lanes: filter, api, frontend.

- 📋 [mame-curator-1259] **Support FBNeo romsets as well as MAME.**
  The user asked for this 2026-11-16: FBNeo (FinalBurn Neo) supports
  games MAME does not. Today the app reads only MAME DATs and -listxml.
  Nothing below is checked yet; check each before designing:
  - Where FBNeo's DATs come from and their format (its own XML or
    ClrMamePro DATs), and whether they carry cloneof / romof, so the
    parent/clone join from -listxml (ADR-0002) is not needed.
  - How FBNeo's romsets differ from MAME's for the same game: a MAME
    zip may not load in FBNeo, so the two collections stay apart.
  - The RetroArch core and playlist: FBNeo games need their own core
    in mame.lpl's core fields, or their own playlist.
  - What the INI sources (genre, mature, etc.) cover for FBNeo names.
  Open design question for the user: a second library beside MAME,
  or one library with a choice of emulator per game.
  Needs a spec (several subsystems; parser, filter, copy, frontend).
  User decision (2026-12-23): two libraries with a switch, MAME or FBNeo,
  each with its own ROM folder, choices and RetroArch playlist.
  Measured 2026-12-23, FBNeo v1.0.0.03 arcade DAT against the MAME 0.284
  non-merged DAT: 9,269 sets, 8,082 share a MAME short name, 1,187 do not
  (165 of those are parents; most are hacks, homebrew or bootlegs). The DAT
  is Logiqx XML with cloneof, romof, isbios and driver status, and no genre.
  The official DATs are in dats/ of github.com/libretro/FBNeo.
  Waiting-on: user (four choices in the draft spec, 2026-12-23). Building
  goes ahead on the recommended answers: hacks, bootlegs and homemade games
  are shown; FBNeo starts with a copy of the MAME filter choices; a copy also
  brings a clone's parent game, which split sets need; the first-run wizard
  still asks for MAME, and FBNeo is added in Settings.
  **Layman:** FBNeo is another arcade emulator that runs some games MAME does not, or runs them better; the app should be able to sort and copy an FBNeo collection too.
  Kind: feature.
  Source: user-request-2026-11-16.
  Lanes: parser, filter, copy, api, frontend.

- ✅ [mame-curator-1260] **A Settings button that clears the picture cache, with its size shown.**
  docs/design.md § 6.3 and § 8 promise it: "The user can clear the cache from
  the Settings page (one click)" and "Media (cache size + clear)". It was
  never built; strings_internal.ts holds orphan strings for it. Clearing is
  a destructive action, so design.md's confirm rule applies. The user
  decided 2026-11-16 that it is still owed.
  2026-12-24: Settings > Media shows the size and deletes only the app's
  own downloads. Pushed as d719e0f, not yet released.
  **Layman:** Settings shows how much space downloaded pictures take, and one button frees it.
  Kind: feature.
  Source: user-decision-2026-11-16 (mame-curator-1231 CR-10-7).
  Lanes: frontend, api, media.

- ✅ [mame-curator-1261] **A Settings button that runs the first-time setup questions again.**
  docs/design.md § 8 lists "Re-run wizard" among the Settings sections; it
  was never built. It reuses the browser setup wizard of mame-curator-1145.
  The user decided 2026-11-16 that it is still owed.
  2026-12-24: Runs from Settings with the answers in use filled in.
  Pushed as d719e0f, not yet released.
  **Layman:** Settings can walk you through the setup questions again, as on the first start.
  Kind: feature.
  Source: user-decision-2026-11-16 (mame-curator-1231 CR-10-7).
  Lanes: frontend, api.

- 🚫 [mame-curator-1286] **A Library filter to show or hide compilations while browsing.**
  User request 2026-12-03: include or exclude compilations such as
  "100 in 1" boards. mame-curator-1216 already ships the copy-side
  switch (filters.drop_multigame, Settings Filters tab and the /start
  guide step); the user chose (2026-12-03) a browse-time show/hide toggle
  in the Library as the new piece. Reuse 1216's category test (catver
  category starting "MultiGame" or "Multiplay", or containing
  "/ Multi-Games") so the two agree. It changes only the Library view,
  not filters.drop_multigame or the copy.
  2026-12-03: parked. The user's need was copying, which 1216's Settings
  switch already covers; they had missed it. Revive if a browse-time
  toggle is wanted.
  2026-12-05: dropped. The user's need (keep multi-game boards out of
  the copy) is met by mame-curator-1216's Settings switch; no
  browse-time need remains.
  **Layman:** While browsing the Library, one toggle shows or hides multi-game boards like "100 in 1", without changing what gets copied.
  Kind: feature.
  Source: user-2026-12-03.
  Lanes: frontend, api.

- ✅ [mame-curator-1292] **Let people make their own themes and import them.**
  User decisions 2026-12-22: a theme is a data file of named colours plus
  corner roundness, never CSS, fonts or pictures. The first version is
  file-based: save a starter file, edit it, import it, with a Help page as
  the guide; an in-app colour editor may follow later. An import with
  nearly invisible main text is refused; any other hard-to-read pair
  imports with a warning. Order: after group 1 of mame-curator-1291.
  Proposed, for the spec to settle: size and name limits, a preview that
  undoes itself unless confirmed, and falling back to Dark when the chosen
  theme is missing. The file format must keep working in later versions,
  so write-spec first, then review-contract.
  Measured 2026-12-22 from index.css: button text is under 4.5:1 on the
  primary or destructive colour in dark, light, double_dragon, pacman and
  sf2. Some warning and status colours are fixed Tailwind classes that a
  theme cannot change (GameCard, ListxmlBanner, SettingsPage,
  MediaSourceRow, DryRunModal).
  2026-12-22: spec accepted, docs/specs/mame-curator-1292-importable-themes.md.
  Slice 1 (colours follow the app's theme) is built on branch spec-1292.
  The user chose to release the setup wizard and the security updates first,
  so themes ship in the release after that.
  **Layman:** Make your own colour scheme in a small file, or use one somebody shared, and load it into the app.
  Kind: feature.
  Source: user-2026-12-22.
  Lanes: frontend, api, docs, tests.

- ✅ [mame-curator-1293] **Start on a free port when 8080 is taken.**
  Approved by the user 2026-12-22. qBittorrent holds 8080 on the user's
  machine, and serve only says the port may be in use, then stops. Pick a
  free port when the port came from the default or from config.yaml, open
  the browser there and say which address it uses. An explicit --port or
  $PORT that is taken still refuses, because the user asked for it. Check
  the already-running message and the port rules in cli/spec.md first.
  **Layman:** MAME Curator still opens when another program, such as qBittorrent, is already using its usual address.
  Kind: ux.
  Source: measured-2026-12-22.
  Lanes: cli, api, tests, docs.

- ✅ [mame-curator-1294] **Smooth the rough edges found walking the setup wizard and guide.**
  Seen by verify-delivery on 2026-12-22; none blocks 1.5.0.
  - Leaving setup part-way opens a Library that says "No games match your
    filters". The cause is unfinished setup, not filters (emptyTitle).
  - "Which type?" is one alphabetical list of hundreds of buttons,
    including calculators and slot machines.
  - "Stop the copy?" is in small text while the guide around it is large.
  - Without a listxml, a finished copy lists one BIOS warning per game,
    which is one line for each of thousands of games.
  2026-12-22, from the review of the guide's missing-file notes:
  - A reference INI that exists but cannot be read gets no note, because
    /api/setup/check only says whether the file exists. Report what loaded.
  - A listxml moved after start-up is called missing, though its data is
    still in use until a restart.
  - The Settings guide's language screen says only that no languages are
    listed, without saying languages.ini is missing.
  2026-12-23: shipped in 9e93df1. "Which type?" now asks one of about 34 main
  types, then the kind. The setup check says whether each reference file's data
  is in use.
  **Layman:** Clearer messages and shorter lists in the first-time setup and the step-by-step guide.
  Kind: ux.
  Source: verify-delivery-2026-12-22.
  Lanes: frontend, api, tests.

### 📚 Documentation

- ✅ [mame-curator-1029] **README hero shot + 4 screenshots (closed 2026-05-16).**
  Shipped: library hero image at the top of the README; new
  `## Screenshots` section with a 2×2 grid (alternatives drawer,
  filters tab, sessions panel, plus a pointer to the regen recipe).
  Captures generated by a new dedicated Playwright spec at
  `frontend/screenshots/capture.spec.ts` pointing at the real
  `config.yaml`. The settings-paths capture was deliberately
  omitted (it shows personal `/mnt/...` mount paths).
  Kind: doc.
  Source: planned (deferred from P09 slim, 2026-05-04).
  Lanes: docs.

- ✅ [mame-curator-1030] **CONTRIBUTING.md (closed 2026-05-16).**
  Shipped: top-level `CONTRIBUTING.md` covering local-dev quickstart,
  bug-report template, the local CI gate (backend five + frontend
  three), TDD-first policy with per-module coverage floors, the
  per-feature `spec.md` requirement, Conventional Commits, a
  summary of the App-Build 9-step phase loop, and a "what this
  project deliberately does not do" section. README's short
  Contributing stub now points at `CONTRIBUTING.md`.
  Kind: doc.
  Source: planned (deferred from P09 slim, 2026-05-04).
  Lanes: docs.

---

### 🧹 Cleanup / debt (1.4.0)

Carried over from 1.3.0, which shipped 2026-09-28 without them.

- ✅ [mame-curator-1095] **Ship self-contained desktop bundles for Linux, Windows and macOS.**
  Three artefacts built by `release.yml` and attached to each `v*.*.*`
  release: a Linux **AppImage**, a Windows **single-file .exe**
  (PyInstaller one-file), and an **unsigned macOS `.app` inside a `.dmg`**.
  Each CI job has a local mirror script — `local-appimage.sh`,
  `local-exe.sh`, `local-macos.sh` — that runs byte-identical steps, the
  same relationship `local-CI.sh` has to `ci.yml`.

  Carries a first-run change without which the bundles do not work at all:
  `serve` exits 1 when `config.yaml` is absent and points at an
  *interactive terminal* wizard, so a double-clicked bundle would flash and
  die with nothing on screen. `serve` gains a per-user config location
  (XDG / %APPDATA% / Application Support) and writes a starter config there
  when none exists, leaving path configuration to the existing Settings
  page.

  User decisions (2026-08-04): default config written on first run rather
  than an error dialog; macOS unsigned with documented Gatekeeper steps (no
  Apple Developer account); pipeline wired and built locally but NO release
  tagged this round; Windows is one file rather than an installer.

  Constraint: `local-exe.sh` and `local-macos.sh` cannot execute on the
  development machine (Linux only), so their first real run is CI's — they
  get shellcheck plus a dry-run locally and nothing more.
  Kind: package.
  **Layman:** Download one file and run it — no Python, no terminal, no install steps.
  Kind: package.
  Lanes: ci, cli, packaging.
  Source: user-request-2026-08-04.
  Progress (2026-08-04): spec written and gated —
  `docs/specs/mame-curator-1095-desktop-bundles.md`, 900 lines, 15
  invariants. `/cold-eyes` ran 2 loops x 3 lanes: 63 findings verified, 62
  fixed, 1 dismissed, 0 deferred. **Stopped at loop 2 on the collateral
  trigger** (7 draft defects vs 16 fix collateral — a decisive margin),
  not at the cap.

  Three CRITICALs were the same class both loops: the design asserted
  behaviour the codebase does not have. (a) `restart_required` fires only
  on `server:` changes, so correcting a DAT path prompted nothing;
  (b) `_validate_paths` rejects EVERY `PATCH /api/config` while the
  starter `source_dat` is absent, so the user could never save the fix
  that ends setup mode; (c) `release.yml`'s `publish` job takes
  `needs: build` and one `download-artifact`, so three new build jobs
  would have run and had their artefacts discarded.

  Scope reality the spec surfaced: this is ~40% packaging and ~60%
  "make a first run work" — a per-user config location, a degraded
  setup mode in `build_world`, two `api/routes/config.py` changes, a
  `SetupCheck` field mirrored into the TS types, and `main()` learning to
  tee stderr to a log. NOT yet implemented; no code written.

  Recommended split before implementation (user's call): keep 1095 for
  the packaging half (PyInstaller spec, 3 platform builds, 3 local mirror
  scripts, release wiring, icon, naming) and file the first-run half as
  its own item — it owns 10 of the 15 invariants and produced every
  CRITICAL across both loops.
  Progress (2026-08-04, later): **plan steps 1-2 shipped** in 9842a86 —
  `src/mame_curator/config_location.py` (three-layer resolution,
  `ConfigSource`, starter config + data dirs, `user_log_path`), wired into
  `_cmd_serve` at stage 2, `serve`'s `--config` default now `None`,
  `platformdirs>=4.11` promoted to a declared dependency,
  `_SETUP_HEADER` consolidated into `STARTER_HEADER`. +10 tests (957
  total, 88.95%), full local-CI green, pushed. Satisfies INV-1 to INV-6.

  Also folded in the cross-build research the user asked for (2dc9b66):
  **Windows IS buildable on this Linux box under Wine** — PyInstaller's
  FAQ directs Windows-from-Linux builds at Wine explicitly, and Wine
  11.14 is already installed (prefix reports AMD64). macOS is impossible,
  not merely unavailable ("Packaging macOS binaries while running under
  Linux is currently not possible at all"); osxcross does not help
  because PyInstaller must RUN a macOS CPython, not just compile Darwin
  objects. So two of the three local scripts run here, not one, and the
  Windows `nothing` row became INV-16. macOS is closed with a citation so
  it is not reopened each release.

  Next: plan steps 3-7 (`_resources.py` + `frontend_dist()`, the
  `build_world` setup-mode degrade, `_validate_paths` / `restart_required`
  in `api/routes/config.py`, `setup_required` on `SetupCheck` + its TS
  mirror, the frozen stderr tee in `main()`), then steps 8-15 (packaging).
  Progress (2026-08-04): plan step 3 done. New
  `src/mame_curator/_resources.py` — `bundle_root()` returns
  `sys._MEIPASS` when `sys.frozen` is set, else the repo root
  (`parents[2]`); `frontend_dist()` builds on it. `api/app.py`'s
  module-level `_FRONTEND_DIST` is gone; `create_app` calls
  `frontend_dist()` at construction, so a frozen bundle finds the SPA
  under the extraction root (INV-11). TDD — `tests/test_resources.py`
  (+2, red on `ModuleNotFoundError` first). `tests/api/test_static_mount.py`
  now monkeypatches the *function* rather than a module constant, which
  is itself the guard against the path being captured at import again.
  `docs/specs/P06-frontend-mvp.md`'s app.py excerpt corrected reciprocally (it still
  showed the `parents[3]` constant). DS05 test-count pin 752 → 754.
  Full backend gate green: ruff, ruff format, mypy (213 files), bandit,
  960 tests, 88.97% coverage (f6b8e62; all 8 CI jobs green).
  Next: step 4 — `build_world` degrades to
  `setup_required` on an unreadable DAT.
  Progress (2026-08-04): step 4 shipped (41637cc). `build_world` catches
  `(ParserError, OSError)` around `parse_dat` and returns an empty
  library with `WorldState.setup_required = True` rather than aborting
  the API lifespan (INV-7, INV-8); the rest of world construction runs
  unchanged so the degraded world is usable, not half-built. TDD —
  `tests/api/test_setup_mode.py` (+3, red first). **Not in the spec,
  found by implementing it:** `replace_world` names every WorldState
  field explicitly, so the new field's default would have cleared setup
  mode on the first `PATCH /api/config` while the library stayed empty —
  it now passes through with `machines`, covered by a third test and
  folded back into §4.2. `api/spec.md` updated (the degrade + the
  pass-through are that module's contract). DS05 test-count pin 754 →
  757. Backend gate green: ruff, ruff format, mypy (214 files), bandit,
  963 tests, 88.99% coverage.
  Next: step 5 — `_validate_paths(..., setup_required=)` skips the
  `source_dat` check and `restart_required` fires while in setup mode.
  Progress (2026-08-04): step 5 shipped (5bda03a) — the first-run
  recovery journey now completes end to end. `_validate_paths` takes a
  keyword-only `setup_required` and skips the `source_dat` existence
  check while it is true (INV-9); `restart_required` becomes
  `server_changed or world.setup_required` (INV-10), deliberately not a
  path inequality. TDD — `tests/api/test_setup_mode.py` (+2, red first).
  `api/spec.md` § config routes gains both rules. DS05 pin 757 → 759.
  Gate green: ruff, ruff format, mypy (214 files), bandit, 965 tests,
  88.99% coverage.
  Next: step 6 — `setup_required` on `SetupCheck` in
  `api/schemas_setup.py` + `routes/stubs.py`, mirrored in
  `frontend/src/api/{schemas,types}.ts` in the same commit or
  `check_api_types_sync.py` reds CI.
  Fold-in pending (2026-08-04, user-approved, NOT YET WRITTEN): amend the
  spec + plan with two mechanisms verified by reading three sibling
  projects on this machine. Researched and approved; `/write-spec` was
  invoked and paused before drafting, so no spec bytes changed. Must be
  drafted, `/doc-lint`ed and `/cold-eyes`-gated BEFORE steps 8-15, since
  it changes what they build.

  (1) A `--self-test` entry point. Precedent: finbreak
  `src/finbreak/_selftest.py` — each `_check_*` imports its native stack
  LAZILY (so the module imports cleanly when a dep is missing, and a unit
  test can monkeypatch one check away), `run_self_test` runs them in
  order and prints exactly ONE sentinel line: `FINBREAK_SELFTEST_OK`, or
  `FINBREAK_SELFTEST_FAIL: <stack>` naming the FIRST failing stack, with
  a non-zero exit. Our equivalent stacks: lxml (DAT parser), uvicorn's
  `.auto`-selected loop/protocol implementations (uvloop, httptools,
  websockets), sse-starlette, and `frontend_dist()` resolving to a real
  directory under the extraction root. Strictly better than INV-13's and
  INV-16's current recipes, which need a bound port plus curl and a
  60-iteration poll; a self-test needs neither and behaves identically
  for the Windows `.exe` under Wine. Open question for the draft: restate
  INV-13/INV-16 in terms of the sentinel, or keep the page-fetch as an
  additional end-to-end leg (it does prove the SPA is actually served,
  which a self-test alone does not).

  (2) A clean-room container proof. Precedent: finbreak
  `scripts/build-smoke.sh` + `scripts/_build-smoke-in-container.sh`.
  Builds inside `python:3.12-slim-bookworm` — chosen for two stated
  reasons: it ships a SHARED libpython (PyInstaller needs one;
  manylinux's is static) and an older-than-host glibc (~2.36) which
  bounds the artefact's glibc floor BELOW the test target — then launches
  the artefact inside a Python-free `debian:13-slim` with a scrubbed,
  offline environment and asserts the sentinel. Exits 0 only if every
  artefact passes. Opt-in: gated on an env switch (`FINBREAK_BUILD_SMOKE=1`)
  plus a podman/docker runtime on PATH, so the everyday gate never pays
  for a multi-minute build; podman preferred, docker fallback.
  **Why this matters here specifically:** our build host is openSUSE
  Tumbleweed, so an AppImage built natively inherits a very new glibc and
  would fail on exactly the older user machines an AppImage exists to
  serve. Plan step 10 + INV-13 currently build and test natively and
  cannot see that failure class at all.

  Also for the plan (step 10): OneUp
  `/mnt/Games/Scripts/Linux/OneUp/packaging/appimage/build-appimage.sh` is
  a WORKING AppImage recipe to adapt rather than invent — PyInstaller
  `--onefile --windowed`, AppDir with icon + `.desktop` + metainfo +
  `AppRun`, `appimagetool` fetched from the rolling `continuous` tag and
  run with `--appimage-extract-and-run` (so no host FUSE needed). It does
  NOT checksum the downloaded tool; our §4.5 already requires a sha256
  pin, so adapt-and-harden rather than copy.

  Third project surveyed, for the record: RetroDB
  (`retrodb.spec`, `build_dist.py --standalone`, `release-standalone.sh`).
  It ships per-OS ZIPs of a PyInstaller one-dir bundle, NOT an AppImage or
  a `.dmg`, and refuses to cross-build (native runner per OS, 3-OS matrix
  behind a manual `workflow_dispatch` because bundles are ~600 MB). Its
  reusable idea is `release-standalone.sh`: tag → dispatch the workflow →
  watch → set release notes from the changelog → leave the release a
  DRAFT for a human to publish. No project of the three ships a `.dmg`, so
  macOS remains without local precedent.
  Input (2026-09-26, from the RetroDB session; RetroDB ships PyInstaller onedir
  bundles): (a) modules imported by string are invisible to PyInstaller;
  RetroDB tests its registry against the .spec hidden-imports list. (b) keep
  two named roots: sys._MEIPASS for read-only bundled assets, the executable's
  dir for writable data; joining user data onto the bundle root broke only in
  frozen builds. (c) bundled launchers must exec the frozen binary, not
  `python app.py`. (d) no cross-compile; per-OS CI matrix on manual dispatch.
  (e) the frozen binary opens the browser itself, since only the server knows
  the resolved port. Not yet checked against our plan in
  docs/plans/mame-curator-1095-desktop-bundles.md.
  User requirement (2026-09-26, verbatim): "when you create the various
  releases for the OSes, I want everything bundled together with the
  release. I don't want the user to have to download anything extra to get
  the app to work." So each OS release carries its own Python runtime, every
  dependency and the built frontend; no uv, Python or network fetch at first
  run. A Windows test machine is reachable as `ssh wintest` (see DOOM_Ants
  ROADMAP); it has Git but no Python, so it can prove a bundle runs on a
  clean box.
  Progress (2026-09-26): docs/help/ now ships real pages (1063). The
  bundles must include it, and `api/routes/help.py::_help_dir()` finds it
  as `Path(__file__).parents[3].parent / "docs" / "help"` (the repo
  root), which will not exist inside a PyInstaller bundle. The spec
  fold-in must name where help lives in a bundle (sys._MEIPASS or the
  MAME_CURATOR_HELP_DIR override). tests/api/test_routes_help.py::
  test_shipped_help_pages_are_listed_and_render is the check to run
  against a built bundle.
  Note (2026-09-27, CFG-0504 field pass): spec § 11 has two catcher-cell
  issues to settle on resume. (1) INV-12/14/15 cite
  tests/tools/test_release_scripts.py, which does not exist yet (the
  plan creates it); the cells do not say planned. (2) INV-3's catcher
  test_invalid_port_checked_before_config passes an explicit --config,
  so it pins the error ordering but never exercises starter-config
  creation; the cell reads as full coverage.
  Note (2026-09-28, from 1114): Settings → Updates'
  `updateAvailable` banner in strings_internal.ts tells users to
  `git pull` and restart. Bundle users have no clone, so the wording must
  branch on install type (or point at the Releases page) when bundles ship.
  Progress (2026-09-28): plan steps 6 (setup_required on SetupCheck,
  a9460ed) and 7 (frozen stderr tee, 466e20c) shipped. The pending
  fold-in is written and gated (1b0a6ae): bare frozen launch runs serve
  (§4.14, INV-19), self-test subcommand (§4.13, INV-17), clean-room
  container proof (§4.15), Help dir on bundle_root (INV-18), Linux build
  in python:3.13-slim-bookworm (INV-20), committed frontend/dist
  packaged with no Node step, RetroDB lessons, catcher-cell notes; the
  Updates banner wording moved to 1010. review-contract ran 2 loops x 2
  lanes: 16 verified, 16 fixed, 5 dismissed; calm cap; spec accepted
  (846f02c). The packet build also found the committed-dist guarantee
  had rested on the old pre-commit hook; now an explicit check in
  local-CI.sh and ci.yml (e00d4e3). Next: plan steps 8, 8b-8d, 9, 10,
  10b onward.
  Resolved (2026-09-28): every plan step done. Linux AppImage built in
  python:3.13-slim-bookworm (29 MB, glibc floor 2.35), Windows exe under
  Wine (23 MB) and on windows-latest, macOS dmg on macos-latest (27 MB),
  each with a 1.5x size ceiling. INV-13 and INV-16 recipes PASS
  verbatim; the clean-room smoke passes and its negative control
  (httptools excluded) fails as designed; the CI-built exe ran on real
  Windows 10. The release.yml rehearsal (run 36439976022,
  workflow_dispatch) built all three and skipped publish. The bundles
  ship with the next tagged release. Key commits: 3166663, 14b82db,
  93887bd, eb90b24, ec22b32, ecdf612.

- ✅ [mame-curator-1121] **Check CI after ubuntu-latest moves to Ubuntu 26 on 2026-10-19.**
  Every ubuntu-latest job in ci.yml carries a GitHub notice: "The
  ubuntu-latest label will migrate to Ubuntu 26 beginning October 19,
  2026" (actions/runner-images#14748). After that date, confirm the first
  CI run is green on both Python versions, or pin ubuntu-24.04 and log the
  pin in the Version-break registry (coding-standards §8). The same run
  also had a Windows setup-uv "Unable to reserve cache" warning, a benign
  cache-write race between jobs; nothing to fix.
  2026-10-19: Dependabot PR #1's CI ran today on ubuntu-latest, all 8
  jobs green. Not confirmed which image (24 or 26) that run used; check
  the next main run's 'Set up job' log for the image version.
  2026-10-19 later: CI on e8a76cf was green on all 8 jobs, and its
  ubuntu-latest "Set up job" log reads "Image: ubuntu-24.04", so the
  move to 26 had not reached this repo yet. Re-check the image line on a
  later run.
  2026-10-30: CI on c8cfdc7 (v1.4.1) was green, and its ubuntu-latest
  log still reads "Image: ubuntu-24.04", so the move to 26 has still not
  reached this repo. Re-check the image line on a later run.
  2026-12-07: CI on 2b00882 was green on all 8 jobs, and both
  ubuntu-latest jobs' "Set up job" log reads "Image: ubuntu-26.04"
  (Python 3.12 and 3.13). The move to 26 has landed; no pin needed.
  **Layman:** GitHub is upgrading the Linux computers that test this app; after that date, check the tests still pass.
  Kind: chore.
  Source: in-session-2026-09-28 (CI annotations on run for b5d9ea9).
  Lanes: ci.

- ✅ [mame-curator-1128] **Give local-CI.sh a --docs mode so documentation-only pushes run the doc checks, not the whole mirror.**
  Since 2026-09-28 every push runs the full local-CI.sh through the
  machine-wide hook (.ants/gate.conf), because the old docs-only
  `--no-verify` skip also skipped the secret scan. local-gate.md § 6 lets
  a docs-only push run the documentation checks instead: add a `--docs`
  flag to local-CI.sh (tests/docs, prettier on the markdown the frontend
  reads, gitleaks), then set ants.gate.docsGlob and ants.gate.docsMode in
  .ants/gate.conf. § 6.2: every pushed path must match the glob.
  Resolved (2026-09-28, 39aa760): local-CI.sh --docs runs the
  Markdown-reading tests plus gitleaks in 4.9 s; .ants/gate.conf sets
  docsGlob (*.md, docs/*, .roadmap-counter) and docsMode --docs.
  **Layman:** Pushing a change that only touches documents would take seconds instead of minutes, and still be checked.
  Kind: chore.
  Source: in-session-2026-09-28 (local-gate.md § 2.1 alignment).
  Lanes: ci.

- ✅ [mame-curator-1129] **Make ci.yml and local-CI.sh share one list of steps, or pin their legs equal with a test.**
  local-CI.sh mirrors ci.yml by hand ("keep in lockstep"), and nothing
  compares their legs; tests/docs only spot-checks single steps.
  local-gate.md § 3 prefers inversion: ci.yml sets up each runner and
  calls one repository-owned script. The OS/Python matrix makes that a
  real change (Windows runs the script under bash). Fallback: a
  tests/docs check that the commands in both lists match.
  Resolved (2026-09-28): the fallback route.
  tests/docs/test_local_ci_mirrors_ci_yml.py requires local-CI.sh's
  check commands to equal ci.yml's run steps in order (setup steps and
  --docs exempt); mutation-checked three ways.
  **Layman:** The checks run on your machine and the checks GitHub runs should be the same list, so one can't quietly drift from the other.
  Kind: chore.
  Source: in-session-2026-09-28 (ci-gate WRAPPER advisory).
  Lanes: ci.

- ✅ [mame-curator-1130] **Restoring a settings snapshot deleted overrides, sessions and notes.**
  Every PATCH /api/config snapshots config.yaml alone into data/snapshots/,
  and the restore route passes four targets. api/persist.py::restore_snapshot
  deleted every target missing from the snapshot, so restoring a routine
  settings snapshot deleted overrides.yaml, sessions.yaml and notes.json.
  Found by a review lane on the 1010 spec; reproduced by
  tests/api/test_snapshot_restore_keeps_other_files.py before the fix.
  Resolved (2026-09-28): snapshot_files records the names it covered in
  .covers.json; restore deletes only a covered name the snapshot holds no
  file for; an older snapshot without the record covers only its own
  files; the listing hides the record.
  **Layman:** Undoing a settings change from Settings → Snapshots could wipe your saved picks, sessions and notes; it no longer touches anything the snapshot did not save.
  Kind: review-fix.
  Source: review-contract-2026-09-28 (mame-curator-1010 spec, loop 1 open question).
  Lanes: api.

- ✅ [mame-curator-1131] **A rollback to older code can leave a config.yaml the older code refuses to load.**
  AppConfig forbids unknown keys (extra="forbid"). An update that adds a
  config key, followed by a Settings save that writes it, followed by
  "Roll back", leaves config.yaml carrying a key the rolled-back code
  rejects, so the next start fails before the Settings page can load.
  Rollback deliberately does not restore the snapshot (spec 1010 §3, §8).
  Needs a decision: restore config.yaml from the update's snapshot on
  rollback, or have the loader drop unknown keys with a warning, or have
  rollback refuse while config.yaml carries keys the target lacks.
  User decision (2026-09-28): the loader drops keys it does not
  recognise, with a warning, rather than refusing the file.
  2026-10-19 review-contract on the api/spec.md load_app_config bullet:
  converged in 2 loops (docs/reviews/api-spec-loop-log.md, commits
  cf932df, 6dab263). Open, with the user: `mame-curator serve` reads
  `server:` itself through ServerConfig (extra="forbid"), so an unknown
  key under `server:` still stops serve with ConfigError; the "rollback
  still starts" claim fails for that block.
  2026-10-19: load_app_config side done in 7aede0a (drops unknown keys
  at any depth, one WARNING;
  tests/api/test_mame_curator_1131_unknown_config_keys.py). Still to do:
  cli/commands/serve.py::_load_server_config validates server: with
  ServerConfig (extra="forbid"), so it needs the same drop-with-warning,
  a test, and a cli/spec.md amendment (its exit-1 path for a server:
  block that fails validation). Recommended as the 2026-09-28 ruling
  carried to the reader it missed; the alternative is narrowing the
  api/spec.md claim. Also docs/standards/versioning-overrides.md §
  Breaking surfaces item 1 names two config readers; serve's is a third.
  Then check-code + review-code before flipping.
  2026-10-30: review-code found serve still refused unknown server: keys
  (#1). cli/spec.md gained a server: edge case, gated by review-contract
  (loop-log rows 4-5, capped at 2 loops, calm; 73a12bf, af2b719); serve
  now drops them with a WARNING (ff68466). Bad picker:/filters: values now
  refuse, and dropped key names are repr-quoted (2d45889).
  Shipped 2026-10-30: load_app_config (7aede0a) and serve (ff68466) drop
  unknown keys; check-code and review-code 2026-10-30 run, every finding
  closed (docs/reviews/close-findings-2026-10-30.md).
  **Layman:** Undoing an update could stop the app from starting if a newer setting was saved in the meantime.
  Kind: review-fix.
  Source: review-code-2026-09-28 mame-curator-1010 lane 1 (open question, settled by the orchestrator).
  Lanes: updates, api.

- ✅ [mame-curator-1132] **Settings snapshot restore validates the config only after overwriting it, and never checks the snapshot id.**
  Two pre-existing gaps in POST /api/config/snapshots/{id}/restore
  (api/routes/config.py), found beside the mame-curator-1010 fixes.
  1. The files are overwritten first and load_app_config runs after; a
     snapshot whose config.yaml no longer validates raises, the world is not
     swapped, and the next PATCH writes the stale world's config back over
     the restored file. Validate the snapshot's config before restoring.
  2. snap_id is never matched against the snapshot id format; `..` resolves
     to data/ (traced harmless: notes.json and state.yaml copy onto
     themselves). Match it against the id format anyway.
  Not fixed in the 1010 pass: both predate it, and the first needs a
  choice about how a snapshot from an older schema is handled.
  2026-11-02, a5417fa: a failed restore answers 422 snapshot_unusable
  with the files put back; the id is matched against the format.
  Older-schema choice: roll back with a clear error; unknown keys and
  picker: still migrate.
  **Layman:** Restoring an old settings backup could, in rare cases, fail half-way and leave the app confused.
  Kind: review-fix.
  Source: review-code-2026-09-28 mame-curator-1010 lane 2 (L2-8, L2-9).
  Lanes: api.

- ✅ [mame-curator-1133] **Show a Sponsor badge in the README and a support link on the About tab.**
  Follows mame-curator-1073, whose FUNDING.yml is live. User decision
  (2026-09-28): a Sponsor badge at the top of README.md and a small
  "Support this project" link on Settings → About, both pointing at
  https://github.com/sponsors/milnet01. No feature is gated on donating.
  2026-10-19: done in cc80b42 — AboutTab component
  (frontend/src/components/settings/AboutTab.tsx) with the Sponsors
  link, README Sponsor badge. Same commit adds the house-style
  disclaimer the ants-projects-hub-website session asked for 2026-10-16
  (About tab + README Disclaimer section), wording unchanged. Awaiting
  check-code + review-code; after the release, message
  ants-projects-hub-website with the version and that the wording is
  unchanged.
  Shipped 2026-10-30: cc80b42, plus version, licence and new-tab cue on
  About (8948775) from review-code 2026-10-30; findings closed
  (docs/reviews/close-findings-2026-10-30.md).
  **Layman:** People who like the app can find the donation page from the README and from inside the app.
  Kind: feature.
  Source: user-request-2026-09-28.
  Lanes: docs, frontend.

- ✅ [mame-curator-1135] **A config.yaml copied from config.example.yaml fails to load, because the loader refuses its picker: section.**
  config.example.yaml says "Copy this file to config.yaml" and carries a
  top-level picker: section. FilterConfig covers both filters: and picker:
  (filter/spec.md), and AppConfigPatch folds picker: into filters:, but
  load_app_config validates the raw mapping against AppConfig, which has
  no picker field and is extra="forbid". So the startup load raises
  ConfigError extra_forbidden on picker. Found while working
  mame-curator-1131: once the loader drops unknown keys, picker: would be
  discarded with a warning instead, losing the user's region priority.
  Fix: fold picker: into filters: in the loader, before unknown keys are
  dropped, sharing AppConfigPatch's merge.
  2026-10-19: fixed in 7aede0a (merge_picker_into_filters in
  api/schemas.py, shared by AppConfigPatch and load_app_config).
  Awaiting check-code + review-code with 1131/1133 before flipping.
  Shipped 2026-10-30: 7aede0a folds picker: into filters:; 2d45889
  refuses a non-mapping picker:/filters:. Findings closed
  (docs/reviews/close-findings-2026-10-30.md).
  **Layman:** Anyone who set the app up by copying the example settings file got an app that would not start.
  Kind: fix.
  Source: in-session-2026-10-19 (found working mame-curator-1131).
  Lanes: api.

- ✅ [mame-curator-1136] **Record trailer footage and notes for the website's YouTube trailer.**
  The ants-projects-hub-website session asked on 2026-10-10 for raw
  footage of released features; it builds the trailer itself. Brief:
  ~/.local/share/claude-handoff/ants-projects-hub-website-trailers-2026-10-10.md
  (shared; do not delete). Deliver clips and notes.md to
  /mnt/Games/Trailers/incoming/mame-curator/, then message
  ants-projects-hub-website. Only features in a published release, and
  demo data only. Record after the next release, so the About-tab
  disclaimer (mame-curator-1133) can appear on screen.
  2026-10-30: six clips and notes.md delivered to
  /mnt/Games/Trailers/incoming/mame-curator/, recorded from the
  published v1.4.1 AppImage on demo placeholder files. Website session
  told.
  **Layman:** A short video advert for the app on YouTube and the website.
  Kind: marketing.
  Source: ants-projects-hub-website message, 2026-10-10.

- ✅ [mame-curator-1137] **Check whether an overwrite copy to a FAT or exFAT drive can recycle a game it just copied.**
  Raised by the review-code 2026-10-30 orchestrator
  (docs/reviews/review-code-2026-10-30/), not filed by a lane. The
  OVERWRITE delete pass in copy/runner.py keeps the zips this run wrote,
  matched by exact name. If the drive keeps an old `Pacman.zip` name when
  `pacman.zip` is copied over it, `glob("*.zip")` returns a name not in
  the kept set, and the new file is recycled. Unconfirmed: no test can
  reach such a drive and no read-only check settles it. Reproduce on a
  real FAT or exFAT stick before fixing. The likely fix compares names
  with case folded. Queued 2026-10-30 by the user's ruling.
  The 2026-11-11 code review found the same thing (CR-02-5): the
  OVERWRITE delete pass in copy/runner.py compares names
  case-sensitively, so on a case-insensitive drive it can recycle a game
  it just copied.
  Shipped 2026-11-30 in a529d84, without the FAT stick: the clear-out now
  keeps a file by name or by identity (device and inode), which is right
  whether or not the drive keeps the old spelling. Folding case would have
  spared an old file on a drive that keeps case. Test: a hard link stands
  in for the drive's second name; it went red, then green.
  **Layman:** On a USB stick that ignores upper and lower case in file names, an overwrite copy that removes old zips might send a freshly copied game to the recycle bin.
  Kind: investigate.
  Source: review-code-2026-10-30.
  Lanes: copy.

- ✅ [mame-curator-1138] **Say "opens in a new tab" on the three other links that open one.**
  Found next door by review-code 2026-10-30 lane 03, not filed by it:
  AboutSection.tsx, IniRefreshPanel.tsx and UpdatesTab.tsx each have a
  `target="_blank"` link with no new-tab cue. 8948775 added the shared
  `strings.common.opensInNewTab` string and used it on the Sponsor link;
  reuse it on these three. WCAG 2.2 technique G201 (SC 3.2.5, level AAA).
  Fixed 2026-11-12: ExternalLink (components/ExternalLink.tsx) carries
  target, rel and the opensInNewTab cue; the Sponsor link and the three
  others use it. ExternalLink.test.tsx fails if any screen file sets a
  target attribute itself. HelpPage keeps a target only where a help
  page writes one, and none does today.
  **Layman:** Three more links open a new browser tab without warning you first; the About tab's Sponsor link now says so.
  Kind: accessibility.
  Source: review-code-2026-10-30.
  Lanes: frontend.

- ✅ [mame-curator-1139] **serve exits 3, not 1, when the API fails to start.**
  Found out of radius by the review-contract gate on cli/spec.md's
  server: amendment, 2026-10-30 (loop-log row 5). When the API lifespan
  raises at startup (for example load_app_config refusing a bad value in
  another section), uvicorn.run raises SystemExit 3. `_run_server` catches
  only OSError, OverflowError and KeyboardInterrupt, so serve exits 3,
  which cli/spec.md § Exit codes reserves for copy's playlist-conflict
  cancel. Measured by the gate's orchestrator with a lifespan that
  raises. Fix: map a lifespan-startup SystemExit to 1, or document 3 for
  serve. Pre-existing; not caused by the amendment.
  2026-11-02, ccbdfbd: serve catches uvicorn's SystemExit; a start
  failure exits 1 with one error: line. Red seen with real uvicorn.
  **Layman:** If the server can't start because of a bad setting, the app exits with the code meant for a cancelled copy instead of the normal error code.
  Kind: review-fix.
  Source: review-contract-2026-10-30.
  Lanes: cli.

- ✅ [mame-curator-1140] **The versions panel shows the wrong Wikipedia article for a game named like a year.**
  Seen on v1.4.1: GET /media/1942/wiki returned the article titled "1942",
  about the calendar year, and the panel displays it. sf2 resolved
  correctly to "Street Fighter II". Start at resolve_wikipedia_extract in
  media/wikipedia.py and _canonicalise_wikipedia_title in media/sources.py.
  Other games with plain-word or number names may match the same way;
  that is unchecked.
  Fixed 2026-11-12: media/wikipedia_titles.py tries the plain title,
  then "(video game)", then "(<year> video game)", and accepts only a
  standard page described as a video or arcade game; both the About text
  and the box art use it. The bug was wider than 1942: Joust, Asteroids
  and Defender also got a namesake page. Checked live 2026-11-12: all
  six sample games resolve to their game's page. Test:
  tests/media/test_wikipedia_titles.py.
  **Layman:** Opening the game 1942 shows a history note about the year 1942, not the game.
  Kind: fix.
  Source: in-session-2026-10-30 (trailer recording, mame-curator-1136).
  Lanes: media.

- ✅ [mame-curator-1141] **A long genre name gives the Library filter sidebar a sideways scrollbar.**
  Seen on v1.4.1 at 1920x1080 with 1.5 page scale: clicking the Beat 'em Ups
  Featured tile selects the genre "Platform / Fighter Scrolling", and the
  select pushes the sidebar wider than its column. Component:
  FiltersSidebar.tsx.
  Fixed 2026-11-12: FiltersSidebar's genre, publisher and developer
  boxes take the column's width and wrap a long name. At 1280x720 the
  named genre alone now fits; "Platform / Fighter Scrolling * Mature *"
  overflowed by 55px before the fix. Test: library-flow.spec.ts
  "mame-curator-1141".
  **Layman:** Picking a long genre name makes a small sideways scrollbar appear in the filter column.
  Kind: ux.
  Source: in-session-2026-10-30 (trailer recording, mame-curator-1136).
  Lanes: frontend.

- ✅ [mame-curator-1142] **serve opens a browser even when LocalWebServerManager started it.**
  LWSM sets LWSM_MANAGED=1 on what it starts. serve now skips its
  browser open when that value is exactly 1. RetroDB and Contact_List
  already do this. Other start routes are unchanged.
  **Layman:** Starting MAME Curator from LocalWebServerManager no longer opens a page in the default browser; you open it from LocalWebServerManager in the browser you prefer.
  Kind: fix.
  Source: user-2026-10-30.
  Lanes: cli.

- ✅ [mame-curator-1143] **Games with no art ask the art sources again on every view.**
  Measured 2026-10-30 on the running server: a cached image answers in
  about 2 ms; a game with no art (11beat) took 0.85 s and then 0.58 s,
  so the miss is not remembered. cache.py documents no negative caching
  as deliberate. Decide how long a miss is remembered, and how a user
  retries, before changing it.
  Decided by the user 2026-11-12: remember a miss for 7 days, and add a
  "Look for a picture again" button on a game with no picture, which
  retries at once.
  Shipped 2026-11-15: media/misses.py remembers a whole-chain miss for 7
  days (only when no source raised; keyed on the chain and
  config.media), POST /api/media/{name}/retry forgets it, and the
  drawer's "Look for a picture again" button shows when the game has no
  picture. Not yet judged by the user on the running app.
  **Layman:** Pictures that were found are saved, but a game with no picture is looked up again each time it scrolls into view, which is slow and uses up the art sources' limits.
  Kind: perf.
  Source: user-2026-10-30.
  Lanes: media.

- ✅ [mame-curator-1148] **A repeat copy from the Library fails with no message when a playlist already exists.**
  handleCopy and handleDryRun send conflict_strategy CANCEL, and no UI offers another. check_playlist_conflict then raises a 409 unless every game is already at the destination. useCopySession's startMutation has no onError, and handleCopy passes none. Read from the code, not yet reproduced.
  2026-11-02: a5417fa gave a Library start an onError, so a refused
  start now shows a toast. Handling a playlist that already exists is
  still open; see also 1174.
  2026-11-05: the Library's dry run and copy send APPEND, as the guide
  does. Test: LibraryPage_copy.test.tsx "adds to an existing playlist".
  Not tried against a real playlist in the running app.
  **Layman:** If you have copied games before, pressing Copy again can do nothing and say nothing.
  Kind: fix.
  Source: code-read-2026-10-30.
  Lanes: frontend.

- ✅ [mame-curator-1149] **Choosing a version can report success and change nothing when the current pick is a clone.**
  AlternativesDrawer sends parent = winner.short_name. filter/runner.py ignores an override whose key is not a group parent and only adds a warning. The Library still toasts success and shows no warnings. Read from the code, not yet reproduced. mame-curator-1146 depends on this.
  review-code 2026-10-30 reached the same defect: AlternativesDrawer.tsx
  sends winner.short_name as the override's parent, and filter/runner.py
  ignores a key that is not a group. Lane 3 settled that no API change
  is needed: `parent` is already on the card (api/schemas_games.py,
  api/types.ts). LibraryPage.tsx also shows success without reading the
  response's warnings. Closed here, not separately. Text:
  docs/reviews/review-code-2026-10-30-1144/lane-03-shell-text-size.md.
  2026-11-02, 5d00641: the drawer sends the family's real parent, from a
  new parent field on the alternatives reply (the card has none; the
  earlier note was wrong). A choice that would not take is refused with
  422 and nothing saved. Old clone-keyed entries migrate on load, so a
  game may switch to a version picked earlier that seemed to do nothing.
  Reproduced on a real server first; red seen; Playwright covers the
  path.
  **Layman:** Picking a different version of a game may say it worked while the old version stays.
  Kind: fix.
  Source: code-read-2026-10-30.
  Lanes: frontend, filter.

- ✅ [mame-curator-1150] **The Library's default year range hides games with no year.**
  DEFAULT_FILTERS.yearRange is applied as year_min and year_max, which exclude undated games. Measured on the running server 2026-10-30: 6262 games with no year filter, 5948 with 1975 to 2025.
  Shipped 2026-11-11 in 6a2795a: the untouched default range sends no
  year bounds; a chosen range sends both, as before.
  **Layman:** Some games never appear in the Library unless you know to change the year filter.
  Kind: fix.
  Source: measured-2026-10-30.
  Lanes: frontend.

- ✅ [mame-curator-1151] **Add all ignores the review-state filter.**
  handleBulkAdd in useLibraryController builds its own query string and omits review_state, so it pages through a different set from the total it shows.
  2026-11-02, 1aba9f5: handleBulkAdd uses toQueryString(pageQuery), so
  Add all follows the review filter. Red seen.
  **Layman:** With a review filter on, Add all can add different games from the ones on screen.
  Kind: fix.
  Source: code-read-2026-10-30.
  Lanes: frontend.

- ✅ [mame-curator-1152] **An APPEND copy silently replaces a playlist it cannot read.**
  _resolve_conflicts in copy/runner.py catches PlaylistError from read_lpl,
  records a warning ("will be overwritten") and carries on with no existing
  entries. Run 2026-10-30: run_copy with APPEND on a 6-line legacy playlist
  returned status OK and the file was rewritten without its old entries.
  The warning is on CopyReport only; api/jobs.py sends bios warnings over
  SSE and no other. copy/spec.md says the opposite: read_lpl's failure
  raises PlaylistError at the user. Decide which is right, then make the
  code and copy/spec.md agree. mame-curator-1144 sends APPEND on every
  guide copy, so its users reach this path.
  Decided 2026-10-30: stop the copy, as copy/spec.md already said.
  run_copy raises PlaylistError before writing anything, and POST
  /api/copy/start answers 409 playlist_unreadable. OVERWRITE still
  replaces the file, as asked.
  **Layman:** If your game list is in an old format or damaged, a copy that should add to it wipes it instead, and nothing on screen says so.
  Kind: fix.
  Source: review-contract-2026-10-30.
  Lanes: backend.

- ✅ [mame-curator-1153] **The dry run's dest_writable does not test whether the folder can be written.**
  _can_create_dir in copy/preflight.py returns is_dir() for an existing path
  and for the first existing parent. It never checks write permission, so a
  read-only folder reports dest_writable true. Found reading the function,
  2026-10-30; not run on a read-only folder. mame-curator-1144's Check step
  and the Library's DryRunModal both read this value.
  2026-11-05: de5b029. A real write probe (mkstemp, removed in finally).
  **Layman:** The copy check can say a read-only folder is fine, so the problem only shows once copying starts.
  Kind: fix.
  Source: review-contract-2026-10-30.
  Lanes: backend.

- ✅ [mame-curator-1154] **The guide says games are already copied when they are on the drive but not in the playlist.**
  Finding: CheckStep.tsx canStart hides Start when newGames is 0; runner.py skips write_lpl on a cancel, and _build_playlist_entries includes SKIPPED_IDEMPOTENT.
  User decision 2026-10-30: offer Start for these games, and say they are on the drive but not in the playlist.
  Changes INV-8 and §4.4 of docs/specs/mame-curator-1144-guided-library.md, so the amendment is written first; the spec has reached its cap of two review loops, so no new gate is owed (rules/14-contract-gate.md). The dry run must report games absent from the playlist.
  2026-11-05: 6f426e6. Spec 1144 amended first (INV-8, 4.4). Dry run
  counts not_in_playlist; the guide offers Start for those games.
  **Layman:** After a stopped copy kept its files, the guide hides Start for those games, so it can never add them to the playlist.
  Kind: review-fix.
  Source: review-code-2026-10-30-1144.
  Lanes: frontend, api, tests.

- ✅ [mame-curator-1155] **Grouped layout renders the same as masonry.**
  Finding: LibraryGrid.tsx groupKey is never read; docs/design.md promises sections by genre. Needs a decision: build it, or remove the option and correct the document. Not fixed now because it needs that decision.
  Decided by user 2026-11-10: remove the Grouped choice and correct docs/design.md.
  2026-11-10: a1c5b78. Grouped removed from the menu, types and
  docs/design.md; a saved ui.layout: grouped loads as masonry
  (api/spec.md clause).
  **Layman:** The Grouped layout choice does nothing different from the normal grid.
  Kind: review-fix.
  Source: review-code-2026-10-30-1144.
  Lanes: frontend.

- ✅ [mame-curator-1156] **Walkthrough stays on in simple view with its switch hidden, and other small simple-view questions.**
  From lane 2's open questions in docs/reviews/review-code-2026-10-30-1144/lane-02-library-page.md: walkthrough active in simple view with its toggle hidden; More/Fewer options dropping focus to the page body; typing a search showing Some filters are on (spec §4.7 requires it); handleSaveSession saving config genres against the help's your current focus. Lane 3: changing text size keeps the pixel scroll offset, so the user loses their place. No contract addresses these; not fixed now because each needs a decision.
  Decided by user 2026-11-10, all five as recommended: walkthrough off in simple view while its switch is hidden; More/Fewer options keeps focus on the button; keep Some filters are on for a search, as spec 4.7 says; Save session saves what is on screen now; changing text size keeps the reader's place.
  2026-11-10: d23e6af. All five as decided. Some filters are on during a
  search already worked; a test now locks it. A session saves years plus
  the chosen genre, publisher or developer; the help page says what it
  keeps.
  **Layman:** A few small behaviours in simple view have no agreed answer yet.
  Kind: review-fix.
  Source: review-code-2026-10-30-1144.
  Lanes: frontend.

- ✅ [mame-curator-1157] **A crashed copy writes no report and no Activity entry.**
  Found while closing the review of mame-curator-1144 (commit d0172a7). Read, not run: a worker crash writes no report and no copy_aborted entry. Not fixed now because it is outside that group's subject.
  2026-11-05: 89e4db5. A crash writes a copy_aborted Activity entry
  (reason ERROR) and an ERROR report under copy-history/<job_id>/. New
  CopyReportStatus.ERROR.
  **Layman:** When a copy crashes, the app now says so and points to Activity, but Activity shows only that the copy started.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: api, copy, tests.

- ✅ [mame-curator-1158] **Leaving a running or paused copy by the top menu or browser Back loses control of it.**
  Found while closing the review of mame-curator-1144. Hiding the guide's exit while paused does not cover the top menu or browser Back, and the Library has the same gap. The likely fix is to reconnect to a running job when the page opens; not fixed now because that is a design change of its own. The refusal when a copy is left paused is the user-visible harm.
  2026-11-05: f298911. GET /api/copy/current; useCopySession takes up a running or paused copy when the Library or the guide opens.
  Decided by user 2026-11-10: bring the guide's exit back while a copy is paused; filed as its own fix.
  **Layman:** If you leave the page during a copy using the menu or Back, you can't pause or stop that copy when you return.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1159] **Pause and resume replies claim a state a cancel refused.**
  JobManager.pause and .resume answer paused and running even when a cancel made the controller refuse. The frontend ignores those replies today, so nothing shows it. Not fixed now because nothing user-visible depends on it.
  2026-11-02, a5417fa: pause and resume report the controller's real
  state.
  **Layman:** A small internal mismatch: the reply can say paused when the copy is actually stopping.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: api, tests.

- ✅ [mame-curator-1160] **Keyboard focus falls to the page when the command palette closes or a focused card disappears.**
  Found while closing the review of mame-curator-1144 (commit 3256068). Palette closing: run. Other dialogs with no trigger: read, not run. R under a review filter with walkthrough off removing the focused card: reasoned, not run. Outside that group's findings.
  2026-11-05: f5c469c. The palette returns focus; the grid hands focus
  to the card now in a lost card's place.
  **Layman:** A keyboard user can lose their place after closing the palette or reviewing a game under a filter.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1161] **The versions panel has two cursors: arrows move the highlight, Tab moves focus, and Enter follows focus only.**
  Found while closing the review of mame-curator-1144 (commit 3256068). Needs a decision on which cursor wins, so not fixed in that group.
  2026-11-05: f303d92. Arrows move real focus along the version rows;
  the chosen row is aria-disabled.
  **Layman:** In the versions panel, the highlighted row and the row Enter acts on can be different.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1162] **Browser test leftovers make the formatting check fail.**
  Copy reports under frontend/e2e/fixtures/data/ are ignored by git but not by Prettier, so prettier --check and local-CI.sh fail after any e2e run until they are removed. Found while closing the review of mame-curator-1144. Outside that group's findings.
  2026-11-02: frontend/.prettierignore names e2e/fixtures/data/.
  prettier --check failed on four leftovers, then passed with them still
  there.
  **Layman:** After the browser tests run, a developer check fails until their leftover files are deleted.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1163] **The Library's dry run always says 0 BIOS included.**
  DryRunModal.tsx reads counts.bios_included; routes/copy.py sends counts.bios and counts.bios_missing_source. Checked by reading both, not run.
  2026-11-05: c6b425f.
  **Layman:** The Library's preview under-reports BIOS files, because it reads a value the server does not send.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1164] **A finished copy can read as complete when games or BIOS files were skipped.**
  The guide says Your games are copied even when selected games were skipped as missing. On a clean finish under on_success or always, the Library closes CopyModal, so its BIOS alert and warnings are never seen. Also P15's failure table says CopyModal surfaces the failed list, while it shows an alert and an Activity link. Read, not run.
  2026-11-05: 613874d. job_finished gains games_missing. A skipped
  finish is not complete: no auto-close, cart kept under on_success. P15
  spec's failure table corrected.
  **Layman:** A copy can say it finished without telling you that some selected games or BIOS files were missing.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1165] **Plain disabled buttons drop focus, and a refused folder shows its message twice.**
  Copy these and LibraryErrorPanel use plain disabled, so a failure should drop focus as Start did before GuideAction's busy state (read, not run). useConfigPatch also toasts, so a refused folder shows the same words twice in the guide.
  2026-11-02, 5601d16: Copy these, Retry and Where's Yes keep focus with
  busy and aria-disabled; WhereStep's refusal shows one alert and no
  toast. e2e and unit tests, red seen.
  **Layman:** Two small rough edges: a keyboard user can lose their place after a failure, and one error can appear twice.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1166] **The command palette promises a search of games and settings it may not do.**
  strings.nav.commandPalette, strings.cmdK.placeholder and docs/design.md's palette lines say it searches games and settings. Reported by the fix agent; check against CmdK before changing either side.
  Shipped 2026-11-11 in 85e8839: the palette's words now say it finds a
  page or a help topic, which is what it does.
  **Layman:** The palette's description may promise more than it does.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, docs.

- ✅ [mame-curator-1167] **Activity and Stats load failures have no alert and no Try again.**
  App.tsx gained RouteLoadError for Settings, Help and Sessions in commit 5255cfc. Activity and Stats were outside those findings.
  2026-11-02, 1aba9f5: Activity and Stats use loadFailed and
  RouteLoadError with Try again. Red seen.
  **Layman:** If the Activity or Stats page fails to load, it doesn't offer a way to try again.
  Kind: review-fix.
  Source: close-findings-2026-10-30-1144.
  Lanes: frontend, tests.

- ✅ [mame-curator-1168] **A Settings save accepts a malformed paths.listxml, and the next start then fails.**
  Predates mame-curator-1145. Recorded in that spec's §6 and §9 as not yet queued. Reported by the build agent, not run in this session.
  2026-11-05: c41b8b3. Startup survives a bad listxml: logged, world
  built without it, banner reworded. No save-time check (a cheap one
  cannot catch a truncated file).
  **Layman:** A bad file chosen in Settings can stop the app from starting next time.
  Kind: fix.
  Source: build-mame-curator-1145-2026-10-30.
  Lanes: api, tests.

- ✅ [mame-curator-1169] **The folder picker cannot make a new folder, and a missing destination is refused.**
  Deferred in mame-curator-1145's spec §9.
  Decided by the user 2026-11-11: add a New folder button to the folder
  picker (type a name, it is made where you are). Do not make a missing
  folder on copy.
  Shipped 2026-11-12: New folder in the picker (directory mode), via
  POST /api/fs/folders inside an allowed root only. Contract:
  api/spec.md Filesystem sandbox; picker: spec 1145 after the paragraph
  on opening folders. Tests: tests/api/test_routes_fs_folders.py,
  FsNewFolder.test.tsx, folder-picker.spec.ts "mame-curator-1169".
  **Layman:** A new user must make their destination folder outside the app before the setup wizard will accept it.
  Kind: ux.
  Source: build-mame-curator-1145-2026-10-30.
  Lanes: frontend, api, tests.

- ✅ [mame-curator-1170] **Reaching a game drive on Linux means allowing the whole disk.**
  It works, and the app listens locally only. Needs the user's decision: keep it, or offer mounted drives directly. Reported by the mame-curator-1145 build agent.
  2026-11-02: also waiting on this decision: the grant prompt's wording
  (says it is saved, and how wide). The revoke control is 1175.
  Decided by user 2026-11-10: list mounted drives directly, and grant one drive, not /. The grant wording and 1175's revoke control follow from this.
  2026-11-10: 8199e5a. Linux lists real mounted drives from /proc/mounts
  (never /, /home or system mounts; /run/media kept); macOS lists
  /Volumes. The grant prompt says it is remembered and how wide. Sandbox
  and grant route unchanged.
  **Layman:** To pick a folder on another drive you press / and then Allow /, which gives the app access to the whole disk.
  Kind: ux.
  Source: build-mame-curator-1145-2026-10-30.
  Lanes: frontend, api.

- ✅ [mame-curator-1171] **The guide's Where step still uses the normal-size folder picker.**
  Deferred in mame-curator-1145's spec §9. FsBrowser's large option exists. It already has the plain wording.
  2026-11-02, 5601d16: the Where step passes large; rows and buttons
  measured at 48 px or more.
  **Layman:** The folder picker in the copy guide is smaller than the one in the setup wizard.
  Kind: accessibility.
  Source: build-mame-curator-1145-2026-10-30.
  Lanes: frontend, tests.

- ✅ [mame-curator-1172] **/api/setup/check re-reads the whole game list on every call.**
  Reported by the mame-curator-1145 build agent. Not timed with the real 48 MB list.
  2026-11-05: 78fa047. The check answers from the world's DAT stamp
  (path, mtime_ns, size). Not timed on the real 48 MB list.
  **Layman:** Finishing the setup wizard reads the game list twice, which is slow on a large list.
  Kind: perf.
  Source: build-mame-curator-1145-2026-10-30.
  Lanes: api, tests.

- ✅ [mame-curator-1173] **docs/design.md § 6.6 still describes the old setup wizard.**
  It describes the old P08 setup/ wizard; mame-curator-1145 is the real one.
  The 2026-11-11 code review found the same thing (CR-10-6).
  Fixed 2026-11-12: design.md 6.6 rewritten as the launchers plus the
  1145 wizard, each pointing at its home (run.sh, cli/spec.md serve
  resolution, spec 1145). Also dropped: the listxml acquisition tiers,
  the ADR-0004 "until the wizard ships" pointer, and .wizard-state.json
  in the data tree, none of which exist. Settles CR-10-6.
  **Layman:** A design document describes a setup wizard that was replaced.
  Kind: doc-fix.
  Source: build-mame-curator-1145-2026-10-30.
  Lanes: docs.

- ✅ [mame-curator-1174] **The app cannot read a playlist RetroArch has compressed, so adding to it is refused.**
  The user's real mame.lpl starts `#RZIPv` (zstd), RetroArch's compressed
  form. read_lpl on that file raises PlaylistError: 'utf-8' codec can't
  decode byte 0x9d. Run on the real file 2026-11-02. By code read, not run:
  check_playlist_conflict turns that into PlaylistUnreadableError under
  APPEND, and run_copy's APPEND read raises too. write_lpl always writes
  plain JSON. Nothing in src reads RZIP.
  2026-11-05: read_lpl reads RZIP v2 (zstd, via the zstandard package) and v1 (zlib).
  The user's real mame.lpl now reads: 6262 items. write_lpl still writes plain JSON.
  **Layman:** After RetroArch re-saves your playlist in its compressed form, adding more games to it is refused as unreadable.
  Kind: fix.
  Source: measured-2026-11-02.
  Lanes: copy.

- ✅ [mame-curator-1175] **Nothing in the app can take back a folder grant.**
  The server has a DELETE for allowed roots, but a search of frontend/src
  found no caller and strings.destructive.revokeRoot has none. Queued, not
  fixed: it wants a design beside mame-curator-1170, which is the user's.
  2026-11-10: unblocked by mame-curator-1170 (8199e5a). Grants are now
  per drive or per folder, so a revoke list has small, clearly named
  entries.
  Decided by the user 2026-11-11: under More options, Settings, a short
  list "Drives and folders the app may use", each with a Remove button
  that asks to confirm first.
  Also take in review finding CR-06-4 (2026-11-11): a granted folder
  that disappears drops out of the allowed list, so Remove cannot find
  it by id, and the grant silently works again when the folder returns.
  Let Remove match the saved grants by id and show the missing ones as
  missing.
  Shipped 2026-11-12: Settings, Paths tab, "Drives and folders the app
  may use", each with a confirming Remove. CR-06-4: FsAllowedRoots
  carries missing (missing_granted_roots); both lists are worked out
  fresh per reply, and revoke finds a missing grant by id. Tests:
  tests/api/test_routes_fs_missing_grants.py (the revoke lookup mutant
  fails it), AllowedRootsList.test.tsx. No browser walk-through: a real
  grant writes the tracked e2e fixture config.
  **Layman:** Once you allow a folder for the app, there is no button to undo that.
  Kind: review-fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: frontend.

- ✅ [mame-curator-1176] **Settings folder pickers drop keyboard focus when they close.**
  Measured on PathRow with Cancel and Esc, and from the grant prompt, while
  building 5601d16. FolderField is the same code, not measured. Only the
  wizard and the Where step return focus. The picker also opens with focus on
  Cancel, so Enter closes it. Outside that group's findings.
  2026-11-05: d0687f1. FsBrowser returns focus to its opener.
  **Layman:** After you close a folder picker in Settings, the keyboard position is lost.
  Kind: accessibility.
  Source: close-findings-2026-11-02-1145.
  Lanes: frontend, tests.

- ✅ [mame-curator-1177] **Import skips the path checks a save runs.**
  Import never calls _validate_paths, so a bundle can name one folder for
  games and destination, or hold a NUL path. A NUL path no longer stops the
  start (8c403ce). Found while closing Group 1; read, not run.
  2026-11-02, a5417fa: import refuses a NUL path and a new same-folder
  pair with 422. It does not check existence, so a backup from another
  machine still imports.
  **Layman:** A backup file can still name the same folder twice or hold a broken path.
  Kind: review-fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: api, tests.

- ✅ [mame-curator-1178] **routes/config.py is close to the hard size cap.**
  Measured 482 lines after 8c403ce; the cap is 500. Split the snapshot and
  import routes out before the next change there.
  Checked 2026-11-15: already done by 3c54f5b, which moved export and
  import to routes/backup.py (config.py 492 → 375 lines). Measured 384
  lines at ee91d7d. No code change needed.
  **Layman:** One code file is nearly too big under the project's own limit.
  Kind: refactor.
  Source: close-findings-2026-11-02-1145.
  Lanes: api.

- ✅ [mame-curator-1179] **The launchers run uv's install script with no version pin or checksum.**
  run.sh and run.bat fetch astral.sh's script and run it. Hazard: whoever
  controls that host runs code on the user's machine at first start. On
  Windows a redirect to plain HTTP is not refused either. Queued because a
  pin needs a rewrite of the fetch that could not be tested without
  installing uv on the Windows box. Read, and the fetch run; script not run.
  Fixed 2026-11-12 (user chose: pin and check everything): run.sh
  fetches uv 0.13.7's uv-installer.sh from its GitHub release and checks
  its SHA-256 before sh runs it; that installer checks uv's own
  download. run.bat skips uv's Windows installer, which checks nothing,
  and fetches the uv zip for the CPU, checks its SHA-256, and unpacks
  it. Run for real: Linux scratch home (installed; tampered hash
  refused, nothing run) and wintest (fresh install, second start,
  tampered hash refused). macOS's shasum branch not run: no Mac here.
  **Layman:** On first start the launcher downloads and runs another project's install script without checking it.
  Kind: security.
  Source: close-findings-2026-11-02-1145.
  Lanes: launchers.

- ✅ [mame-curator-1180] **parse, filter and copy print paths unescaped.**
  Same defect ccbdfbd fixed in setup, serve and the refresh commands; cli/spec.md
  § Error messages requires escaping. copy was outside that group.
  2026-11-11 readability review: a third quoting style sits at
  cli/commands/setup.py:68 (escape(repr(str(...)))); fix it with the
  rest.
  The 2026-11-11 readability review adds RR-06-5: the CLI prints a
  user's path in an error line three different ways
  (cli/commands/filter.py is one). One shared way would close both.
  Fixed 2026-11-12: one helper, shown_path in cli/commands/_text.py
  (escape(repr(str(path)))), for every user path in every command;
  exception text escaped; parse, filter and copy stdout consoles now
  soft_wrap. Settles RR-06-5. Test: tests/cli/test_cli_path_markup.py
  (all 6 red without escape).
  **Layman:** A folder with square brackets in its name can print wrongly in some command-line messages.
  Kind: review-fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: cli, tests.

- ✅ [mame-curator-1181] **run.bat does not put uv on PATH after installing it.**
  run.sh adds uv's folder after install; run.bat does not. Read, not run: a
  real install was not done on the Windows box.
  Fixed 2026-11-12 with mame-curator-1179: run.bat adds
  %USERPROFILE%\.local\bin to PATH after unpacking uv, and on a later
  start finds uv.exe there even in a window older than the install. Both
  run on wintest.
  **Layman:** On Windows, the very first start may need a second try in a new window.
  Kind: fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: launchers.

- ✅ [mame-curator-1182] **An empty game list with OVERWRITE empties the playlist.**
  Measured: selected_names [] with OVERWRITE in normal mode answers 200 and
  empties the playlist. The frontend guards it; the API does not. Found while
  building a5417fa, outside that group.
  2026-11-05: 9315434. Server (both copy routes) and CLI refuse an empty
  selection; playlist bytes asserted unchanged.
  **Layman:** A copy request naming no games could wipe your playlist. The app's screens stop this; the server does not.
  Kind: fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: api, tests.

- ✅ [mame-curator-1183] **Pressing Copy in setup mode empties the saved cart.**
  Validate calls every name missing in setup mode, so handleCopy removes
  them all. API measured; frontend read, not run.
  2026-11-02, 1aba9f5: Copy in setup mode removes nothing from the cart
  and shows the refusal. Red with a mocked API; the real app in setup
  mode was not run.
  **Layman:** If the game list is not set up yet, pressing Copy can clear the games you had saved in your cart.
  Kind: fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: frontend, tests.

- ✅ [mame-curator-1184] **jobs.py and runner.py are over the hard size cap.**
  Measured 2026-11-02 at a5417fa: 527 and 580 lines against a cap of 500.
  Both were over before that commit, which added a few lines to each.
  2026-11-05: 89e4db5 moved run_copy's body into _run_copy, still well
  over the 80-line function cap.
  The 2026-11-11 reviews confirm this (CR-02-12, RR-02-5: copy/runner.py
  and _run_copy are over the caps; CR-05-15: api/jobs.py and
  JobManager.start are over them).
  Done 2026-11-16. copy/runner.py keeps run_copy and the per-file step;
  the run's record and report moved to copy/run_state.py, the playlist
  entries to copy/run_playlist.py, the end-of-run recycle passes to
  copy/run_recycle.py. api/jobs.py lost ProgressSynthesizer and
  sum_input_sizes (api/job_progress.py) and check_playlist_conflict
  (api/job_preflight.py); JobManager.start is split into _run_worker and
  _emit_start_events. Every file is under 500 lines and every function
  under 80. Still over the soft caps: runner.py and jobs.py (300), and
  _run_copy, _copy_item, build_playlist_entries (50). Old and new code
  gave byte-identical reports, activity logs, playlists and recycle
  folders over 11 scripted copies.
  **Layman:** Two code files are bigger than the project's own limit.
  Kind: refactor.
  Source: close-findings-2026-11-02-1145.
  Lanes: api, copy.

- 🚫 [mame-curator-1185] **Import keeps unknown keys that load_app_config drops.**
  Read, not run. Versioning-overrides item 1 only asks for this on renames,
  so decide whether it matters when picked up.
  2026-11-05: the claim is false. Run: /api/config/import refuses
  unknown keys with 422 config_invalid naming each; api/spec.md states
  this on purpose (mame-curator-1131). Dropping on read is for rollback,
  which versioning-overrides does not promise.
  **Layman:** A backup with old settings in it may be handled differently from the same settings in your settings file.
  Kind: fix.
  Source: close-findings-2026-11-02-1145.
  Lanes: api, tests.

- ✅ [mame-curator-1186] **The test suite writes into the real data folder.**
  run_copy defaults to data_dir=Path("data"), and tests run from the repo
  root. Measured 2026-11-02: new folders in data/recycle and lines in
  data/activity.jsonl appeared during local-CI.sh runs. The push gate runs
  the same tests, so every push adds more. Fix before pushing.
  2026-11-02, df151cf: every pytest test starts in its own empty folder
  and a guard fails the run if data/ changes. Playwright's folders and
  media cache moved under the fixture folder, with a pytest test on the
  fixture config. Real data/ sha256 identical across a full local-CI.sh.
  **Layman:** Running the project's tests adds fake copy records and files to your real app data.
  Kind: fix.
  Source: measured-2026-11-02.
  Lanes: tests, copy.

- ✅ [mame-curator-1187] **Remove the test leftovers from the real data folder.**
  Measured 2026-11-02: data/recycle holds 274 folders and 277 MB, with
  folders dated from 2026-10-15; data/activity.jsonl holds 47,052 lines, with
  entries dating back to at least 2026-07-03. Which are real has not been
  worked out. Nothing deleted: these files have no other copy, so this waits
  on the user.
  2026-11-02: the user said what is no longer needed can be deleted. The
  permission check refused rm from the session, so the user runs
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/mame-cleanup.py with the ! prefix.
  Checked: no recycle file is a real zip. It keeps the real 2026-10-30
  copy's lines and the purge lines, copy-history, snapshots and
  media-cache. It also removes
  /mnt/Games/Trailers/incoming/mame-curator/. Not run yet; do not run it
  during a gate, whose data/ guard would go red.
  2026-12-23: the script named above was gone, so it was written again at the
  same path. Without --delete it only previews. It removes a recycle folder or
  a log session only when its own record names a pytest folder. Preview today:
  all 274 recycle folders (285 MB) and 47,037 of 47,052 log lines go; the real
  2026-10-30 copy, four small copies of 2026-09-26 and the purge lines stay. It
  no longer touches the Trailers folder. Tried on a copy of the data first.
  2026-12-23: the user ran the script with --delete. 274 recycle folders
  and 47,037 log lines are gone; the 15 real log lines were kept.
  **Layman:** Your recycle folder and Activity page hold leftovers from test runs. Clearing them is your choice.
  Kind: chore.
  Source: measured-2026-11-02.
  Lanes: data.

- ✅ [mame-curator-1188] **After choosing a version, the new card may offer Add for a game already in the cart.**
  isInCart checks shortName alone. Read, not run.
  2026-11-10: a4ca70b. Confirmed real: has, add and addAll in useCart.ts
  now also match an entry's chosenVariant.
  **Layman:** After you pick another version of a game, the cart could end up with that game twice.
  Kind: fix.
  Source: build-mame-curator-1149-2026-11-02.
  Lanes: frontend, tests.

- ✅ [mame-curator-1189] **An old choice that cannot be used keeps warning, with no way to remove it.**
  Every later choice shows the warning in place of success. No screen was
  found for removing one, though the search was not full.
  2026-11-10: 7066264. The existing DELETE /api/overrides/{parent} had
  no caller. The warning now offers Forget this choice in the version
  guide and the Library pop-up; the filter records ignored_overrides and
  both override replies carry unusable.
  **Layman:** A version choice from an old game list can keep showing a warning, and no screen was found to remove it.
  Kind: ux.
  Source: build-mame-curator-1149-2026-11-02.
  Lanes: frontend, api.

- ✅ [mame-curator-1190] **Error toasts disappear after about four seconds.**
  5d00641 lengthened only its new warning. The refusal error and other
  messages use the default. Stated by the build helper, not measured here.
  2026-11-05: 867e26b. Error toasts stay until closed (duration
  Infinity, close button).
  **Layman:** Pop-up error messages vanish quickly, which is too short for someone who reads slowly.
  Kind: accessibility.
  Source: build-mame-curator-1149-2026-11-02.
  Lanes: frontend.

- ✅ [mame-curator-1191] **A family whose versions are all dropped by filters ignores a version choice.**
  The spec allows dropped targets. No way to reach this from the panel was
  seen. Read, not run.
  2026-11-10: 36a3bb3. Phase C's known parents come from every machine
  in the DAT, so a fully dropped family takes its choice; a clone key
  still warns.
  **Layman:** In one unusual case a version choice still has no effect.
  Kind: fix.
  Source: build-mame-curator-1149-2026-11-02.
  Lanes: filter.

- ✅ [mame-curator-1192] **A refused recycle lock can stop a copy on the REPLACE_AND_RECYCLE path.**
  runner.py's REPLACE_AND_RECYCLE path catches only CopyError, so a raw
  PermissionError from _session_lock is not caught there. The other recycle
  call read catches OSError too. Read, not run; not traced further up.
  2026-11-05: 0d3aa18. The REPLACE_AND_RECYCLE catch takes OSError too.
  **Layman:** If the recycle folder refuses a write, a copy that replaces games could stop instead of reporting that one game.
  Kind: fix.
  Source: build-ci-fix-2026-11-02.
  Lanes: copy, tests.

- ✅ [mame-curator-1193] **_session_lock can spin forever or reclaim a lock still in use.**
  A lock older than 60 seconds that cannot be deleted loops with no sleep,
  because the unlink error is suppressed. A move holding the lock over 60
  seconds, such as a large cross-drive file, can have it reclaimed while it
  runs. Read, not run.
  2026-11-05: 944acf8. Bounded wait on an unremovable stale lock; the
  holder refreshes the lock's mtime. Windows not run locally; cold read
  asked of the oneup session, a wintest run of album-builder.
  **Layman:** In rare cases, recycling a game could hang, or two recycles could collide on a very large file.
  Kind: fix.
  Source: build-ci-fix-2026-11-02.
  Lanes: copy, tests.

- ✅ [mame-curator-1194] **The Windows recycle-lock fix is unproven.**
  87c2edc retries PermissionError on Windows for 5 seconds. test_recycle_file_serializes_parallel_sessions
  failed on one of two Windows legs at 3596487, with the cause unmeasured:
  ssh wintest timed out 2026-11-02. Prove it by repeated Windows CI runs or
  on the Windows box. NTFS lone-surrogate names in fs_list are also untested.
  2026-11-05: Windows CI green on 3.12 and 3.13 at a04f51b (run
  41935842658). One more green run; still not a proof, since the
  original refusal was seen once.
  2026-11-05: 944acf8 changed _session_lock again (bounded stale wait; a
  refresher thread calls os.utime on the held lock). Watch Windows CI
  for both. A run on wintest was asked of the album-builder session.
  2026-11-05: proven on real Windows. album-builder ran
  tests/copy/test_fp28_recyclebin_lock.py and
  test_runner_recycle_guards.py on ssh wintest (Windows 10, Python
  3.14.7) at c739a9b: 12 passed. Windows CI green since a04f51b.
  **Layman:** A fix for a rare Windows failure could not be tested on Windows, so it needs watching.
  Kind: investigate.
  Source: build-ci-fix-2026-11-02.
  Lanes: copy, tests.

- ✅ [mame-curator-1195] **A failed save in the version guide shows two error messages.**
  FixVersionPage shows the error on screen, and useOverride also shows its own error toast. Reported by the 1146 build helper; not run.
  2026-11-05: fixed in 1767cb2. The Library never showed two:
  toastApiError folds identical messages. Only the guide did.
  **Layman:** If saving a version choice fails, you get the message on the screen and a second pop-up saying the same.
  Kind: fix.
  Source: build-mame-curator-1146-2026-11-05.
  Lanes: frontend.

- ✅ [mame-curator-1196] **Leaving the version guide does not return focus to the game's card.**
  The Library's own version choice focuses the chosen card (useVersionChoice focusCard). The guide's way back goes to the Library with no focus target.
  2026-11-05: 6433a21. The guide's exits carry the version in use as
  router state; the Library focuses it.
  **Layman:** After choosing a version in the guide, you have to find the game again yourself.
  Kind: fix.
  Source: build-mame-curator-1146-2026-11-05.
  Lanes: frontend.

- ✅ [mame-curator-1197] **The version guide marks the game in its address as in use.**
  The alternatives reply does not say which version is in use, so FixVersionPage takes the address's game. True from a Library card; wrong for a hand-typed address naming another version.
  2026-11-05: 5ed8924. The alternatives reply carries in_use; the
  version guide marks it.
  **Layman:** Only matters if someone types the guide's address by hand.
  Kind: fix.
  Source: build-mame-curator-1146-2026-11-05.
  Lanes: frontend.

- ✅ [mame-curator-1198] **The Library's dry run shows 0 games to replace and 0 to skip, always.**
  DryRunModal reads counts.replace and counts.skip; the server sends already_copied and missing_source. Read, not run.
  2026-11-05: 26e789d. The modal reads already_copied, missing_source
  and not_in_playlist.
  **Layman:** The preview's replace and skip numbers are always zero, whatever the copy would really do.
  Kind: fix.
  Source: build-mame-curator-1164-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1199] **Activity says how many games a copy skipped, but not which.**
  Activity shows counts only (copy ok: N ok, N skipped, N failed). The names are only in the job's report.json. The guide and the copy window now point users to Activity to see what happened.
  2026-11-10: 0092357. GET /api/activity/copy/{session_id}/names reads
  the copy's report.json; Activity shows Show which with each name and
  reason, or says the names are not available.
  **Layman:** Activity tells you some games were skipped, but not their names.
  Kind: ux.
  Source: build-mame-curator-1164-2026-11-05.
  Lanes: frontend, api.

- ✅ [mame-curator-1200] **A missing or bad reference INI named in Settings stops the next start.**
  Same shape as mame-curator-1168, fixed there for listxml only. The 1145 spec's §9 lists it as deferred. Also: the listxml banner's title, "MAME listxml not configured", shows when a file is set but gave no clone data. Reported by the 1168 helper; not run.
  2026-11-10: 3d7248e. build_world skips a missing or unreadable
  reference INI with a WARNING, as 1168 did for listxml; the INI refresh
  preview still refuses. The banner says "MAME listxml gave no clone
  data" when a set file gave none.
  **Layman:** A bad catver or other list file chosen in Settings can stop the app from starting next time, as the listxml file did before.
  Kind: fix.
  Source: build-mame-curator-1168-2026-11-05.
  Lanes: api, tests.

- ✅ [mame-curator-1201] **The recycle lock can admit two holders or spin, against its own spec.**
  Cold read of 944acf8 and 0d3aa18 by the oneup session; reasoning, not reproduced. Latent today: the lock is per session and each run_copy mints its own id, so it is never contended. F1: two waiters both reclaim a stale lock (unlink by path). F2: release and the refresher act on a lock they no longer own; fix F1+F2 with a token in the lock or an st_ino check. F3: staleness is wall clock, the refresher monotonic (suspend, or NFS clock skew). F4: the stat-OSError branch spins with no sleep or deadline (a dangling symlink); use lstat. F5: no overall deadline while a move blocks on a dead share. Full text: session_message id 1391 to mame-curator.
  2026-11-10: 7bd52c8. F1 to F5 all fixed: a reclaim guard and a
  re-check, a token in the lock, staleness watched by this caller's own
  capped clock, lstat with a sleep per retry, a 600 s overall wait.
  Left: a crash inside the reclaim guard's brief window leaves a
  .reclaim file that makes a later stale reclaim refuse, naming the
  file; nothing is lost.
  **Layman:** Rare cases in how the recycle bin takes turns. They cannot happen with today's copies, but the code promises more than it does.
  Kind: fix.
  Source: cold-read-oneup-2026-11-05.
  Lanes: copy, tests.

- ✅ [mame-curator-1202] **Error toasts that no longer expire can stack the same message.**
  Since 867e26b errors stay until closed; repeats more than 1.5 s apart stack (sonner caps 3 visible). A toast id per error code would merge them; revisit FP26-K's comment in apiErrorToast.ts, which rejected ids.
  2026-11-10: ec9ff2e. toastError gives each toast an id of its words,
  so a repeat replaces the shown toast; FP26-K's comment rewritten.
  **Layman:** The same error happening again a few seconds later shows a second copy that stays.
  Kind: fix.
  Source: build-mame-curator-1190-2026-11-05.
  Lanes: frontend.

- ✅ [mame-curator-1203] **Focus falls to the page when a filter empties the grid.**
  The empty-grid message has nothing to focus. Found while fixing 1160.
  2026-11-10: 557728d. When focus was in the grid and a filter empties
  it, the empty-grid message takes focus; the search box is never
  interrupted.
  **Layman:** If a filter leaves no games, the keyboard's place is lost.
  Kind: accessibility.
  Source: build-mame-curator-1160-2026-11-05.
  Lanes: frontend.

- ✅ [mame-curator-1204] **Return-focus-to-opener is written three times.**
  AlternativesDrawer, CmdKPalette and FsBrowser each remember what had focus when they opened. A shared hook could replace them.
  2026-11-10: c00c9c3. hooks/useReturnFocus.ts replaces the three
  copies; tests unchanged and green.
  **Layman:** Tidy-up only: one piece of code would replace three copies.
  Kind: refactor.
  Source: build-mame-curator-1176-2026-11-05.
  Lanes: frontend.

- ✅ [mame-curator-1205] **The focus ring cannot be seen on the green buttons and is weak elsewhere.**
  Magnifier, worst finding. The primary green buttons (Choose a folder,
  Yes use this folder, Use this folder, Choose a file) draw their focus
  ring in the same green as the fill; the button only grows 4px. Folder
  rows in the folder dialog and the header nav links show only the
  browser's 1px outline. Home, /, Up and Cancel get a 3px ring at 50%
  opacity. A focused step H1 shows no indicator (outline none). Want one
  strong, contrasting ring everywhere.
  2026-11-10: fac3ab3, 64854bd. One 3px ring in the text colour, 2px
  out, on every focused control and on a script-focused step heading.
  **Layman:** With a magnifier you cannot tell which button is selected when you press Tab.
  Kind: accessibility.
  Source: a11y-check-localwebservermanager-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1206] **The folder dialog loses your place when you open a folder or cancel.**
  Opening a folder moves focus to the dialog container, so you Tab past
  Home, / and Up every time; the new path sits in a <code> with no live
  region. The dialog re-centres and jumps when its height changes.
  Cancel focuses the step H1, not the opener. At 320px the recent-path
  buttons wrap the path letter by letter.
  2026-11-10: a6ed50a, 85cbc5d. Opening a folder focuses its first row
  (or Up); the path is read out; the dialog stays near the top; Cancel
  returns to the opener; paths wrap at /.
  **Layman:** Opening a folder in the picker sends you back to the top of the box, and Cancel does not return you to the button you pressed.
  Kind: accessibility.
  Source: a11y-check-localwebservermanager-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1207] **The step counter is not read out with the question.**
  "Step 1 of 3" sits outside the H1, so it is not read on arrival. In
  the /start guide the counter reads "Step 1", then "Step 2 of 5" or
  "of 6" depending on path.
  2026-11-10: e645b97. The heading is described by its counter. The
  /start guide's first step still says Step 1 with no total, as its spec
  chose.
  **Layman:** A screen reader says the question but not "Step 1 of 3".
  Kind: accessibility.
  Source: a11y-check-localwebservermanager-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1208] **Wizard step 2 opens the file picker at Home and accepts a broken game list.**
  The step 2 file picker should open at or near the folder chosen in
  step 1. A broken DAT is accepted at step 2 and refused only after Yes,
  finish setup on step 3, which bounces back to step 2; check it at
  step 2. The error message itself is well exposed.
  2026-11-10: 39a8f4c. GET /api/setup/dat-check reads up to the first
  machine; step 2 refuses a non-list at once; its picker opens in step
  1's folder. Zip follow-up filed.
  **Layman:** The game-list picker starts far from your games folder, and a bad list is only refused at the last step.
  Kind: accessibility.
  Source: a11y-check-localwebservermanager-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1209] **Look through them first leaves focus nowhere on the Library.**
  From /start, Look through them first opens the Library with focus on
  BODY. Focus the Library H1 instead.
  2026-11-10: 62b8a90. Arriving from the guide focuses the Library
  heading.
  **Layman:** After choosing to look through games first, the magnifier stays where it was and nothing is announced.
  Kind: accessibility.
  Source: a11y-check-localwebservermanager-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1210] **At high zoom the page scrolls sideways and the wizard shows in a tiny box.**
  At 320px (about 400% zoom) the page is 406px wide: the header search
  button (shrink-0 whitespace-nowrap) is 366px. At 640px with text size
  Largest it still overflows by 8px. At 320x400 the header is 245px tall
  and <main> is its own overflow:auto scroller, so about 155px of the
  wizard shows. Make the page scroll as a whole, or collapse the header
  when narrow.
  2026-11-10: 165b0ea. Below 40rem wide or 30rem tall the page scrolls
  as a whole; the search button shows its icon only. 320px: 406px wide
  to 320px. Library leftovers filed.
  **Layman:** Zoomed right in, the right side of headings and buttons is cut off and only a small strip of the wizard is visible.
  Kind: accessibility.
  Source: a11y-check-localwebservermanager-2026-11-05.
  Lanes: frontend, tests.

- ✅ [mame-curator-1211] **Bring the guide's exit back while a copy is paused.**
  User decision 2026-11-10, following mame-curator-1158: both pages now
  pick a running or paused copy back up (f298911), so the reason for
  hiding the exit while paused is gone.
  2026-11-10: 965bf09.
  **Layman:** While a copy is paused, the guide shows its exit again, since leaving no longer loses the copy.
  Kind: ux.
  Source: user-2026-11-10.
  Lanes: frontend, tests.

- ✅ [mame-curator-1212] **A macOS CI job hit its 15-minute limit, and frontend install got slower.**
  ci_report 2026-11-10: both macOS test legs ran 15m01s against the 15m
  timeout in run 41489441651 (b84793f). Find whether it hung or was slow,
  then fix the cause or raise the budget. The frontend job's Install
  dependencies step rose from 0m08s to 0m47s from 3596487 (the reply says
  cache hit, so check what it installs). pytest rose on all legs; that
  tracks the added tests. The *-latest runner advice is covered by
  mame-curator-1121.
  Shipped 2026-11-11 in 9951b0e. The macOS timeout has not recurred
  (macOS legs about 2m30s over seven days), so the budget stays. The
  install rise began at a docs-only commit, so it is runner-side; npm ci
  now uses --prefer-offline. Its effect shows on the next CI runs.
  **Layman:** One online test run was cut off for taking too long, and another step now takes longer than it used to.
  Kind: chore.
  Source: ci_report-2026-11-10.
  Lanes: ci.

- ✅ [mame-curator-1213] **At 320px the Library's search box and cart buttons are wider than the window.**
  Measured in headless Chrome while building mame-curator-1210: at 320px
  the simple bar's search box and the cart bar's buttons make the page
  358px wide.
  2026-11-10: 7d79edf. The search box may shrink and the cart bar wraps;
  Library at 320px is 320px wide (was 353px), with an e2e check.
  **Layman:** Zoomed right in, the Library still scrolls sideways a little.
  Kind: accessibility.
  Source: build-mame-curator-1205-1211-2026-11-10.
  Lanes: frontend.

- ✅ [mame-curator-1214] **The wizard's quick game-list check unpacks a zipped list in full.**
  check_dat_start (mame-curator-1208) goes through _resolve_xml, which
  extracts the whole .xml member to a temporary folder before reading up
  to the first machine. Reading the member as a stream (ZipFile.open)
  would keep the check quick for a .zip list. Same zip-slip and
  one-member rules apply.
  2026-11-10: b18df31. check_dat_start streams a zipped list's member;
  the zip rules are shared through _open_dat_zip.
  **Layman:** Checking a zipped game list at setup is slower than it needs to be.
  Kind: perf.
  Source: build-mame-curator-1205-1211-2026-11-10.
  Lanes: parser.

- ✅ [mame-curator-1215] **Spec 1144 still says a reload during a copy restarts the guide.**
  docs/specs/mame-curator-1144-guided-library.md's edge case says the
  guide restarts at the first step after a reload during a copy. Since
  f298911 the guide takes up a running or paused copy instead.
  2026-11-10: 2180d48.
  **Layman:** The guide's design note describes old behaviour after a page reload.
  Kind: doc-fix.
  Source: build-mame-curator-1205-1211-2026-11-10.
  Lanes: docs.

- ✅ [mame-curator-1218] **In the full view at 320px the page header is wider than the window.**
  Measured in headless Chrome while building mame-curator-1213: in the
  Library's full view at 320px the page header is 511px wide. The simple
  view and the guide fit since 1210 and 1213.
  Shipped 2026-11-11 in c76336f: below 40rem wide or 30rem tall, full
  view stacks the filters above the rest. Checked by a Playwright test
  in guide-flow.spec.ts. The inner scroll box left over is filed
  separately.
  **Layman:** Zoomed right in on the full view, the top bar still runs off the right side.
  Kind: accessibility.
  Source: build-mame-curator-1213-2026-11-10.
  Lanes: frontend.

- ✅ [mame-curator-1219] **Forgetting several old choices again after a partial failure shows an error.**
  useForgetChoices sends one DELETE per choice. If one fails partway, a
  second press gets 404 for a choice already removed, and the guide shows an
  error. Needs two or more unusable choices and a failure partway. Likely
  fix: treat 404 as already forgotten.
  Shipped 2026-11-11 in 1a754a4: a 404 override_not_found counts as
  already forgotten; any other error still stops.
  **Layman:** In a rare case, pressing Forget a second time says it failed although the choice is already gone.
  Kind: fix.
  Source: build-mame-curator-1189-2026-11-10.
  Lanes: frontend.

- ✅ [mame-curator-1220] **languages, bestgames, series and mature INIs read as empty from real progettoSnaps files.**
  Measured 2026-11-10 on data/ini/: parse_languages, parse_bestgames,
  parse_series and parse_mature each return 0 entries; parse_catver
  returns 49860. The real files are sectioned: a [Section] per language,
  rating band or series, with bare short names under it (mature.ini has
  bare names under [ROOT_FOLDER]). The parsers expect key=value lines, as
  the test fixtures in tests/parser/fixtures/ are written, so they skip
  every line. Live effect: drop_japanese_only_text, ratings and series do
  nothing on real data. Blocks mame-curator-1217.
  2026-11-10: 4794c24. The four parsers read the real sectioned format;
  fixtures now copy it (CRLF kept by .gitattributes). Real files:
  languages 36707 games (2012 Japanese-only), bestgames 3531, series
  12383 in 720 series (18 names in two series warn at startup), mature
  809. Effect measured on the repo's config.yaml (0.284 DAT): winners
  6262 to 5609; 1332 machines newly dropped as Japanese-only, 682 as
  mature. A bestgames band is now the real section name, e.g. "90 to 100
  (Best Games)".
  **Layman:** Four of the five game-list files the app reads give it nothing, so Japanese-only text, best-games ratings and series quietly do nothing.
  Kind: fix.
  Source: build-mame-curator-1217-2026-11-10.
  Lanes: parser, tests.

- ✅ [mame-curator-1221] **The picker's best-games tiebreak knows none of the real rating bands.**
  _TIER_RANK in src/mame_curator/filter/picker.py knows Best, Great,
  Good, Average, Bad and Awful. Since mame-curator-1220 the bands are the
  real section names, such as "90 to 100 (Best Games)" and "0 to 10
  (Worst)", so none match; removing the bestgames data changes zero
  winners (measured 2026-11-10). docs/design.md Phase B rule 1 still
  describes the six tiers. Fixing it will move winners again; say by how
  much before it ships.
  Shipped 2026-11-11 in a2b5059. The rank is the band's lower bound.
  On the repo config the rating now decides 1572 of 2387 contested
  groups and moves no winner (5609 before and after).
  **Layman:** The best-games ratings now load, but the app still ignores them when choosing which version of a game to keep.
  Kind: fix.
  Source: build-mame-curator-1220-2026-11-10.
  Lanes: filter, docs.

- ✅ [mame-curator-1222] **Four browser tests fail because they skip the guide's new steps.**
  npx playwright test, 2026-11-11: three tests in folder-picker.spec.ts
  and the main test in setup-wizard.spec.ts time out. They do not walk
  the compilations and languages steps added by mame-curator-1216 and
  mame-curator-1217. Playwright runs in neither local-CI.sh nor ci.yml,
  so nothing caught it.
  Fixed 2026-11-11: the steps for keeping compilations and keeping every
  language now live in e2e/guideSteps.ts, shared by guide-flow,
  setup-wizard and folder-picker. Before: 4 failed, 31 passed. After:
  setup-wizard, folder-picker and guide-flow give 47 passed. Playwright
  still runs in neither local-CI.sh nor ci.yml; whether to add it is a
  question for the user.
  **Layman:** Some automatic checks of the app in a browser broke when the guide gained two questions, and nothing noticed.
  Kind: test.
  Source: build-mame-curator-1218-2026-11-11.
  Lanes: frontend, tests.

- ✅ [mame-curator-1223] **In the narrow full Library view the games scroll inside a box inside the page.**
  After mame-curator-1218, below 40rem wide or 30rem tall the full view
  stacks the filters above the rest. The area below the top bar
  (banners, featured tiles, games) still scrolls on its own, in a box
  about 2.5 windows tall, inside a page that also scrolls. Everything is
  reachable, but two scrollers are awkward with a magnifier.
  Fixed 2026-11-11: below 40rem wide or 30rem tall, full view's area
  under the top bar no longer scrolls on its own, and the grid is capped
  at one window. Test: guide-flow.spec.ts "mame-curator-1223".
  **Layman:** Zoomed right in, the full Library has a scrolling area inside a scrolling page.
  Kind: accessibility.
  Source: build-mame-curator-1218-2026-11-11.
  Lanes: frontend.

- ✅ [mame-curator-1224] **The frontend CI install still takes about 50 seconds with a cache hit.**
  mame-curator-1212 added npm ci --prefer-offline (9951b0e). Run
  43048202178 still spent 53s installing after a cache hit, against
  about 8s before 3596487. Not yet found: whether the time is download,
  unpacking, or the msw postinstall. Next step: time npm ci with
  --timing in CI, or cache node_modules keyed on package-lock.json.
  2026-11-11: in run 43093557266 the npm cache restored in about 2s and
  npm ci then ran 54s. npm ci --timing here shows the audit's
  metavuln:calculate work, fetching package records for each advisory
  (18 now). Locally those records are cached, so no slowdown reproduces.
  Trial: ci.yml now passes --no-audit --no-fund. Done if the next run's
  install step is back near 8s; if not, revert and look again.
  Confirmed 2026-11-11: run 43104270726 (a1facfc) installed in 4s with
  --no-audit --no-fund, against 54s in run 43093557266. The advisories
  the audit printed are mame-curator-1253.
  **Layman:** One step of the online checks is still slower than it used to be.
  Kind: chore.
  Source: ci-run-43048202178-2026-11-11.
  Lanes: ci.

- ✅ [mame-curator-1225] **Close the 2026-11-11 code and readability review findings.**
  317 distinct findings (HIGH 14, MEDIUM 91, LOW 178, plus leads),
  sorted into 20 subject groups. Ledger and groups are kept OUTSIDE
  the public repo, because some findings are unfixed security leads:
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/close-findings-2026-11-11/
  (ledger.json, groups.md). The raw lane reports are beside it in
  reviews/review-code-2026-11-11/ and
  reviews/review-readability-2026-11-11/.

  Plan: close by subject (close-findings § Scope). First the two
  security groups, media-fetch-safety and api-trust-edges, plus the
  other rows marked [sec] in groups.md. Then file each remaining group
  as its own roadmap item. Do not describe an unfixed security lead in
  detail on this public roadmap.

  User decisions, 2026-11-11:
  - Show both the notes box and the "Why was this picked?" panel in
    the game side panel (CR-09-1, with CR-07-1 as its duplicate).
  - Make "Default sort order" and the "other versions" mark in
    Settings work (CR-07-2).
  - A restored backup never grants folder access; the user approves
    again (CR-06-3).
  - Saved selections match the short genre (text after the last /),
    the same as the hide list and filter/spec.md § Phase D (CR-01-5).
  Still open for the user: the other rows under "Findings that need a
  user decision" in groups.md.
  Progress 2026-11-11: every security finding is fixed and pushed
  (commits 16f4b4f, 1d522ca, 6d04ff9, ad1a19c; CI green on all
  platforms). One, CR-06-4, moved to mame-curator-1175. The other groups
  are filed as mame-curator-1226 to 1251, one item per group (big groups
  in parts). The six findings that open items already cover are noted on
  1137, 1173, 1180 and 1184. Every finding has an outcome in the ledger.
  Still to do here: ask the user the open questions marked ASK USER in
  those items, when each group is worked.
  Done 2026-11-11: all 317 findings have an outcome (23 fixed, the rest
  queued in 1226 to 1251, 1175 and the four items above). The open
  questions marked ASK USER move with their items.
  **Layman:** Two reviews of the app's code found about 300 things to fix or tidy; this item works through them group by group.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1226] **Fix the web-server core findings from the 2026-11-11 code review.**
  Group `api-server-core` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-05-7 [MEDIUM] (no file: no single-instance lock in src/): Nothing stops two app instances sharing one config and data folder, so edits silently overwrite each other (see CR-04-13 on the port claim). Fix: take an exclusive lock on a file in the data folder at startup and refuse, or point the browser at the running instance. USER DECIDED 2026-11-16: a second launch opens the browser on the running instance, then exits.
  - CR-05-11 [LOW] api/app.py:184-190: Shutdown closes the media client before cancelling the copy job and blocks the loop in thread.join. Fix: cancel the job first, and close each resource in its own `try`.
  - CR-05-14 (+RL-22) [LOW] api/app.py:206: The FastAPI app reports version 0.0.1 in OpenAPI.
  - CR-05-12 [LOW] api/app.py:78: A bare /api or /media returns the SPA index.html with status 200.
  - CR-05-1 [HIGH] api/app.py:93: The root URL / serves index.html with no no-cache header, so a stale shell can survive an update. Fix: add `"."` to the set, or test whether the file served is `index.html`.
  - RL-23 (+RR-04-15) [LEAD] api/errors.py:304: strips every `"body"` part of the location, not only the leading one, so a field literally named `body` would disappear from `loc`.
  - CR-05-8 [MEDIUM] api/jobs.py:401-403: A failed copy-report write is logged and ignored, but job_finished still points at the missing report. Fix: add `report_saved: false` (or a reason) to the terminal event.
  - CR-06-6 [LOW] api/routes/config.py:206: paths.retroarch accepts a folder because the check uses X_OK without is_file(). Fix: add `p.retroarch.is_file()`.
  - CR-07-4 [MEDIUM] api/routes/curate.py:284-292: If the activity append fails after state.yaml is written, a later review mark silently undoes the earlier one.
  - CR-07-3 [MEDIUM] api/routes/curate.py:82: Override and session saves re-run the whole filter on the event loop, stalling every other request. Fix: `await asyncio.to_thread(replace_world, ...)` inside the lock.
  - RL-26 [LEAD] api/routes/games.py:314-315: the "not configured" message says "then restart", but `launch_game` reads `world.config.paths` on each request, so a saved setting works without a restart.
  - CR-06-9 [LOW] api/routes/help.py:73-75: A non-UTF-8 help file or a folder named x.md gives a 500, not the documented 404. Fix: use `is_file()` and catch `(OSError, UnicodeDecodeError)` as `HelpTopicNotFoundError`.
  - CR-05-6 (+RL-21) [MEDIUM] api/state.py:104-107: load_app_config does not wrap read_text failures in ConfigError, so serve loses its one-line startup error. Fix: wrap the read with `except (OSError, UnicodeDecodeError)` and raise `ConfigError`.
  - CR-05-3 [MEDIUM] api/state.py:134-135: Config validation errors use repr(exc), giving a multi-line detail that echoes config values. Fix: a fixed one-line `detail` and the per-field errors in `fields[]` only; or `repr(str(exc))`.
  Resolved 2026-11-16 (b83be02): all fourteen findings fixed, each locked by a test. CR-07-3 fixed at every save site with the same cause
  (config, folder grants, snapshot restore, backup import too). CR-05-7: a
  second launch opens the running copy and exits; cli/spec.md § One copy per
  data folder.
  **Layman:** Small faults in how the app's web service starts, answers and shuts down.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1227] **Fix the command-line error findings from the 2026-11-11 code review (part 1 of 2).**
  Group `cli-errors` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-04-7 (+RL-33) [MEDIUM] _resources.py:24: _resources.py finds the frontend and help pages via parents[2], which is wrong in a wheel install. Fix: ship the SPA and help pages as package data and find them with `importlib.resources`. USER DECIDED 2026-11-16: no; a pip install is command-line only, and the app ships through run.sh/run.bat and the desktop bundles.
  - RR-06-10 [LOW] cli/__init__.py:21-27: This says the re-exports exist for "the FP28 tests that exercise _cmd_serve and _cmd_refresh_inis directly". Fix: shorten it to "re-exported so `mame_curator.cli` stays the import surface; underscore names are kept for tests".
  - RR-06-4 [MEDIUM] cli/__init__.py:3-11: This hand-kept list of commands has fallen behind the parser: `self-test` is missing. Fix: drop the list from the docstring, or stop using the docstring as the `--help` description.
  - RL-28 [LEAD] cli/commands/copy.py:26, cli/__init__.py:78-104: `--purge-recycle` still needs `--dry-run` or `--apply`, plus all of `--dat`, `--listxml`, `--filter-report`, `--source` and `--dest`, although it uses none of them. `--purge-recycle --dry-run` really deletes.
  - RL-35 [LEAD] cli/commands/copy.py:77: Winners missing from the DAT are silently left out of `machines` but stay in `winners`. I could not see how `run_copy` handles them.
  - RR-06-6 [LOW] cli/commands/filter.py:80: "A1" is in another file (`parse.py:18`). Fix: say the reason in place: "a control byte in a path must not break the one-line error".
  - RL-34 [LEAD] cli/commands/parse.py:15-21: Unlike `copy` and `filter`, `parse` has no `except OSError`. `parse_dat` does turn `OSError` into `DATError` (`parser/dat.py:99`), so this is probably fine.
  - CR-04-12 [LOW] cli/commands/refresh_inis.py:124: refresh-inis with an unwritable --dest prints an OSError traceback.
  - RL-30 [LEAD] cli/commands/refresh_inis.py:138: Only a per-user config gets absolute paths. With an explicit `--config` in another folder and a relative `--dest`, the saved paths are relative and will point somewhere else depending on the folder `serve` is started from.
  - CR-04-2 [MEDIUM] cli/commands/refresh_snaps.py:84-91: _cmd_refresh_snaps has no try, so being offline or a bad pack prints a traceback. Fix: catch `httpx.HTTPError`, `ValueError`, `zipfile.BadZipFile` and `OSError` (plus `DownloadError`) → one escaped `error:` line, exit 1.
  - RL-29 [LEAD] cli/commands/serve.py:301-305: Any normal return from `uvicorn.run` becomes exit code 130 (the Ctrl-C code). That includes a SIGTERM shutdown, for example from LocalWebServerManager stopping the server.
  - RR-06-2 [LOW] cli/commands/serve.py:37: A reader would think this sets the default port. Fix: add a one-line comment saying it mirrors `ServerConfig.port` and only `_resolve_port`'s callers outside `_cmd_serve` see it.
  - RR-06-7 [LOW] cli/commands/serve.py:383-391: The current rule (this catch is a safety net; real config errors show up later, as `_run_server`'s `SystemExit`) is buried under history about what the code used to be. Fix: keep only the current reason in each comment; move the history to the commit log.
  - RR-06-8 [LOW] cli/commands/serve.py:99: The leading underscore says "private to `api/state.py`". Fix: drop the underscore on names used from other modules, or comment the outside callers at the definition.
  - RL-32 (+RR-06-9) [LEAD] cli/commands/setup.py:66-77: It can write a `dest_roms` or playlist folder that does not exist. According to `config_location.py:88-92`, the in-app settings save then refuses that config.
  Resolved 2026-11-16 (72c7823): thirteen fixed, two dismissed. RL-34
  dismissed: parse_dat already wraps OSError as DATError. RL-29 dismissed:
  measured, SIGTERM ends serve by that signal (returncode -15), not 130.
  RR-06-6 had already been fixed by fd2cdec. The README's CLI examples went
  to mame-curator-1231.
  Correction 2026-11-30: CR-04-7 (+RL-33) was also dismissed, by the
  user's decision of 2026-11-16 above, so the item closed thirteen findings
  as fixed or dismissed plus this one; the count in the note above left it out.
  **Layman:** The command-line tools sometimes fail with a confusing message or the wrong result.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1228] **Fix the command-line error findings from the 2026-11-11 code review (part 2 of 2).**
  Group `cli-errors` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-06-1 [MEDIUM] config_location.py:115: The server defaults exist in three places: `ServerConfig` (`api/schemas.py:69-71`), `serve.DEFAULT_PORT`, and this literal. Fix: build the `server` block from `ServerConfig()` defaults, or add a test pinning it to them.
  - RR-06-3 [MEDIUM] main.py:51-52: These two sets are a hand-kept copy of the top-level options in `build_parser` (`cli/__init__.py:47-54`). Fix: derive both sets from `parser._actions` the way `subcommand_names` does, or add a comment at each place naming the other.
  Resolved 2026-11-16 (8d562c3): both fixed. The root options are read
  from the parser; the starter's server: block and DEFAULT_PORT are pinned
  to ServerConfig's defaults by a test.
  **Layman:** The command-line tools sometimes fail with a confusing message or the wrong result.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1229] **Fix the settings-snapshot and backup findings from the 2026-11-11 code review.**
  Group `config-snapshots-backups` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-05-4 [MEDIUM] api/persist.py:69-73: A file that failed to read is still listed in .covers.json, so a later restore deletes the live file. Fix: leave names that failed to read out of the covers list, or fail the snapshot.
  - CR-05-9 [LOW] api/persist.py:87-89: Snapshot pruning sorts by folder-name time, so after a clock change it can delete the snapshot just taken. Fix: always spare `snap_id`.
  - CR-06-2 [MEDIUM] api/pictures.py:67-68: Every picture save makes a snapshot under the shared 200 cap, pushing out config and import snapshots. Fix: keep picture snapshots on their own limit or in their own folder (for example `snapshots/pictures/`), or let the pruning spare the newest snapshot that covers `config.yaml`.
  - CR-06-1 [MEDIUM] api/routes/backup.py:98-103: Backup import does not drop unknown keys as load_app_config does, so a newer backup fails whole after a rollback. Fix: run `_drop_unknown_keys(AppConfig, raw_config, prefix="")` in `_check_bundle` (or share one `normalise_raw_config` helper with `load_app_config`) and report the dropped keys.
  - RL-25 [LEAD] api/routes/config.py:328: a corrupt `notes.json` in a snapshot restores as empty notes. No error is raised and nothing is logged.
  - RR-05-2 (+RL-24) [MEDIUM] api/routes/updates.py:195-203: The list of "the user's files" exists in three copies, and they have diverged: Fix: one shared target map, with a comment on why backup leaves out `state.yaml`.
  - CR-07-12 [LOW] api/schemas_games.py:105: A hand-edited note over 4096 characters makes GET notes fail response validation with a 500.
  - CR-05-5 [MEDIUM] api/state.py:341-347: A corrupt or non-object notes.json loads as empty, and the next note save overwrites the old file. Fix: log the non-dict case, and block note writes while the file failed to load, or keep a `.corrupt` copy.
  - RR-04-6 (+RR-05-7) [LOW] api/state.py:344: `_load_notes` (lines 338-348) and `routes/config.py:_read_json_dict` (lines 366-375) are the same notes.json reader, and they have diverged. Fix: have the restore route call one shared reader.
  - CR-04-6 (+RL-31) [MEDIUM] cli/commands/refresh_inis.py:38-39, 71-73: refresh-inis rewrites config.yaml through yaml.safe_dump, dropping all comments, and takes no snapshot. Fix: take a snapshot before writing, and patch the text in a way that keeps comments (ruamel round-trip, or a targeted insert).
  Resolved 2026-11-16 (c7b3d5a): all ten fixed. An unreadable notes.json
  is renamed aside and logged, at start-up and on restore; the restore goes
  ahead rather than being refused. CR-04-6: refresh-inis snapshots
  config.yaml first; its rewrite still drops comments, as every config save
  does.
  **Layman:** Faults in how settings are saved, snapshotted and restored.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1230] **Fix the copy-run findings from the 2026-11-11 code review.**
  Group `copy-runner` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-05-10 [LOW] api/jobs.py:135-146: file_finished can fire twice for one file, so files_done can exceed files_total. Fix: only fire `file_finished` once per name, by remembering which names have finished.
  - CR-02-7 [LOW] copy/activity.py:158: activity.py reads the whole log as UTF-8, so one bad byte breaks the reader (function has no src caller).
  - CR-02-2 (+RR-02-15) [MEDIUM] copy/executor.py:24: The 1.0 s mtime tolerance re-copies files on FAT32 (2 s steps, DST shifts) on every re-run. Fix: allow 2 seconds of difference, and treat an exact 3,600-second difference as a match.
  - CR-02-6 [LOW] copy/executor.py:44: executor.py fsyncs without the OSError suppression _atomic.py uses, so copies fail on filesystems that reject fsync.
  - RL-12 [LEAD] copy/executor.py:69: The fixed `<dst>.tmp` name is the "guessable tmp suffix (collision-prone with concurrent writers)" that `write_lpl`'s docstring says was retired elsewhere. Two runs copying into the same folder could collide.
  - RL-11 [LEAD] copy/preflight.py:88-93: `already` holds only winners, so BIOS zips already at the destination are still counted in `total_needed`, which overstates the space needed.
  - CR-02-11 [LOW] copy/recyclebin.py:319-326: A cross-drive recycle whose source unlink fails leaves an orphan copy with no manifest; recycled_orphan is never set.
  - CR-02-8 [LOW] copy/recyclebin.py:383: A recycle manifest timestamp with no time zone makes purge_recycle crash with TypeError. Fix: if `tzinfo` is `None`, assume UTC.
  - CR-02-4 [MEDIUM] copy/runner.py:126-138: APPEND drops existing entries matching any winner (even failed ones) and overwrites kept entries' core and crc fields. Fix: exclude an entry only when its replacement is present (succeeded or idempotent skip), and carry the original item dicts and top-level fields through unchanged.
  - RL-10 [LEAD] copy/runner.py:233-250: The crash report leaves out `chd_missing`, which the other two report builders set.
  - RR-02-1 (+RL-6) [HIGH] copy/runner.py:369-374: Five sites in the per-file loop each do the same thing by hand: record the outcome, then call `on_progress(short, 0, 0)` so the progress counter reaches its total. Fix: route every non-success outcome through one helper that records it and ticks progress.
  - CR-02-3 (+RL-8) [MEDIUM] copy/runner.py:409-436: REPLACE_AND_RECYCLE recycles the old zip before the new copy runs, so a failed copy loses the game from drive and playlist. Fix: recycle only after `copy_one` returns `SUCCEEDED` or `SKIPPED_IDEMPOTENT`, and exclude a replaced entry only when its replacement is present.
  - RL-13 [LEAD] copy/runner.py:439: In a dry run, `src.stat()` is not wrapped. A source that vanishes after the `exists()` check would crash the run.
  - RL-7 [LEAD] copy/runner.py:540-564: In the cancel-and-recycle path, a file whose recycle fails stays at the destination, but `succeeded.clear()` removes it from the report and no warning is added.
  - RL-9 [LEAD] copy/runner.py:588-589: `overwritten` and `recycled` are not sorted, but `copy/spec.md:411` says every tuple is sorted, with recycle records sorted by path.
  - CR-02-1 (+RR-02-6) [HIGH] copy/runner.py:79: CANCEL re-run goes ahead when all winners are present and rewrites mame.lpl with only the narrowed set. Fix: also require that the existing playlist's entries match the winner set (or that no other zips are at the destination). Otherwise return `CANCELLED_PLAYLIST_CONFLICT`, in both this function and `check_playlist_conflict`.
  Resolved 2026-11-16 (811991e): all sixteen fixed; RR-02-1 had already
  been fixed by the runner split (dbec285). Also fixed next door: a source
  that vanished during the copy was left out of the report.
  **Layman:** Faults in how games are copied and the RetroArch playlist is written.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1231] **Bring the documents back in line with the code (2026-11-11 code review).**
  Group `doc-drift` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-01-6 [MEDIUM] docs/design.md § 6.2 vs filter/drops.py:146-152: design.md 6.2 says drop rules are AND'd and lists drop_genres that can never match; code and filter/spec.md do first-match OR (doc-side).
  - CR-04-13 [LOW] docs/design.md § 7: design.md 7 says server.port auto-increments to 8090; serve exits 1 as cli/spec.md specifies (doc-side).
  - CR-05-13d [LOW] docs/design.md § 7: design.md 7 says snapshots are kept 30 days; the code keeps the newest 200. Fix: doc-side: review-contract
  - CR-04-14 [LOW] docs/design.md § 7; api/schemas.py:179: design.md 7 and api/schemas.py default ini_check_on_startup: true, but 6.7 says the startup check is deferred and nothing reads it.
  - CR-10-7 [LOW] docs/design.md § 8; strings_internal.ts:813-816: design.md 8 lists Media cache clear and Re-run wizard in Settings; neither exists, and two strings are orphans. USER DECIDED 2026-11-16: both still owed; filed as mame-curator-1260 and mame-curator-1261.
  - CR-05-13c [LOW] docs/plans/P04 § SSE: P04's SSE table names total_files/total_bytes; the code sends files_total/bytes_total. Fix: doc-side: review-contract
  - CR-05-13b [LOW] docs/plans/P04 § Security: P04's Security table still says "CSRF not implemented" and "CORS allowlist". Fix: doc-side: review-contract
  - CR-10-8 [LOW] docs/specs/mame-curator-1145 § 4.4; strings_internal.ts:715-718: 1145 4.4's fsGrantConfirm string is older than the code's 1170 wording (doc-side).
  - CR-09-13 [LOW] fe/components/library/FeaturedTilesRow.tsx:23: FeaturedTilesRow comment and P15 say page_size=0; the code correctly sends 1 (doc-side).
  - CR-05-13a (+RR-04-1) [LOW] api/__init__.py:10-12: api/__init__.py says every callable raises NotImplementedError and lists names not in __all__. Fix: doc-side: fix the docstring
  - CR-07-9 [LOW] api/spec.md § Media proxy: api/spec.md says the arcadeDB and Wikipedia limiters gate sources not yet exposed by a route; they are (doc-side).
  - CR-01-15 [LOW] filter/config.py:11: filter/config.py docstring and design.md 6.2 claim a Casino/Mahjong drop_categories default the code does not have (doc-side).
  - CR-01-14 [LOW] filter/heuristics.py:20-25: filter/spec.md documents a stale REGION_RE suffix (doc-side).
  - CR-03-14 [LOW] media/mobygames.py:91: Module-level mutable globals break coding-standards 3 but the media spec endorses them; which rule governs is open. USER DECIDED 2026-11-16: add one narrow named exception to coding-standards § 3 (process-wide log de-duplication and caches, with a test reset hook).
  - CR-03-12 (+RR-03-9) [LOW] media/spec.md:535-537: media/spec.md and media/__init__.py still say the MobyGames cover parse is deferred, though it is built (doc-side).
  Added 2026-11-16 (found while closing mame-curator-1227): README.md's
  "CLI dry-run / copy without the UI" block omits required flags (filter
  needs --listxml, --languages, --bestgames; copy needs --dat, --listxml),
  and its next line says these commands use the app's config file, but
  `filter` and `copy` read no config.
  Resolved 2026-11-16 (8b5c33d): fifteen fixed; CR-10-7 queued as
  mame-curator-1260 and mame-curator-1261 by the user's decision. The same
  false port comment in config.example.yaml was fixed too.
  **Layman:** Places where the project's documents describe something the app no longer does.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1232] **Fix the small screen findings from the 2026-11-11 code review.**
  Group `frontend-small-fixes` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RL-43 (+RR-08-4) [LEAD] fe/App.tsx:178: a failed background reload of a page already showing data replaces the page with the error panel. Settings (446) avoids this.
  - CR-08-9 [LOW] fe/App.tsx:416: The backup filename uses UTC time with no zone marker. Fix: build the name from local date parts.
  - CR-08-5 (+RR-07-2, RL-36) [LOW] fe/api/client.ts:76: client.ts tags a 200 with a bad body as status -1, the same as "never reached the server". Fix: The code is the wrong side. Fix: give `parse` the real status as a parameter.
  - RR-12-1 (+RL-59) [HIGH] fe/components/guide/settings/FoldersTopic.tsx:65: The comment claims something the code does not do. Fix: decide whether Settings' Cancel should behave like the wizard's, then make the code and comment say the same. USER DECIDED 2026-11-16: yes; Cancel returns focus to Browse, as in the wizard.
  - RL-60 [LEAD] fe/components/guide/steps/WhereStep.tsx:37: `setFocusKey` runs before the `!paths` and same-folder checks, so focus jumps to the heading even when the choice is refused. That is probably fine, since the alert then reads; not confirmed.
  - CR-10-4 [LOW] fe/components/settings/DownloadPackModal.tsx:43: A failed clipboard copy in DownloadPackModal shows no message. Fix: show a short "Copy failed — select the command above" status.
  - RL-55 [LEAD] fe/components/settings/SnapshotsTab.tsx:67-89: `restoreError` shows only in the list view. The comment at lines 50-51 says the list may reload with an error or empty after a restore, and in those views a failed restore shows no alert.
  - RL-56 [LEAD] fe/components/settings/UpdatesTab.tsx:75-77: `NoCheckYet` says "checking" whenever `checkFailed` is false, even when `checking` is false and no check is running.
  - CR-10-5 [LOW] fe/strings_internal.ts:860-861: The fs_sandboxed message points to a Settings Paths control that does not exist. Fix: reword to "Choose it with Browse… and allow it when asked."
  Resolved 2026-11-17 (6e4d3ca): eight fixed, RL-60 dismissed (spec 1145 INV-10
  moves focus on each choice, and the refusal is an alert). Cancel in
  Settings → Folders now returns focus to Browse, as the user decided.
  **Layman:** Small faults on the app's screens: focus, labels and messages.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1233] **Fix the Library page findings from the 2026-11-11 code review (part 1 of 2).**
  Group `library-page-ui` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-08-3 [MEDIUM] fe/App.tsx:57-90: After an in-app update, an open tab's lazy page load fails forever; Try again cannot recover. Fix: when a page file fails to load, reload the whole page once (guarded by a sessionStorage flag), or have the fallback offer a reload when `error.name === "ChunkLoadError"` or the dynamic-import message matches.
  - CR-09-8 [LOW] fe/components/ConfirmationDialog.tsx:69-72: ConfirmationDialog still confirms when busy, because aria-disabled does not stop clicks. Fix: `if (busy) return;` in `handleConfirm`.
  - RR-10-4 [MEDIUM] fe/components/alternatives/AlternativesDrawer.tsx:284: This is one of three "Retry while retrying" buttons, and they have drifted apart: Fix: one shared retry button used by all three.
  - RL-42 (+RR-08-3, RL-48) [LEAD] fe/components/alternatives/AlternativesDrawer.tsx:284: `disabled={retrying}` drops keyboard focus during a retry, which is the fault RouteLoadError's comment describes.
  - RL-50 [LEAD] fe/components/library/CopyModal.tsx:147: `absoluteIndex` is negative with fewer than 3 warnings, and the first warning's key changes as warnings arrive (−2 → −1 → 0). That contradicts the "keeps DOM identity stable" comment
  - CR-09-11 (+RR-10-3) [LOW] fe/components/library/CopyModal.tsx:74: CopyModal's comment says nothing reattaches to a job, contradicting the reattached prop. USER DECIDED 2026-11-16: yes, closing hides the dialog; the copy goes on and reopening shows its progress.
  - RL-58 [LEAD] fe/components/library/CopyModal.tsx:91: the Library's progress bar uses `pct` even when the copy is complete, so it can stop short of 100% where the guide shows 100%.
  - RL-52 [LEAD] fe/components/library/DryRunModal.tsx:64-66: each label is printed twice ("New … 5 new"). May be intended
  - RL-49 [LEAD] fe/components/library/FiltersSidebar.tsx:91: `searchDraft` never follows an outside change to `value.search`, so the box can show stale text. I did not find which outside change reaches the full view while the sidebar is mounted
  - CR-09-2 (+RL-41) [MEDIUM] fe/components/library/GameCard.tsx:164-171: Once in the cart, a card's button is announced as "Remove" but pressing it does nothing. Fix: make `onAdd` a toggle (`cart.has(s) ? cart.remove(s) : cart.add(s)`), or make the name "X is in cart" with `aria-pressed`.
  - CR-09-4 (+RL-51) [MEDIUM] fe/components/library/OnboardingBanner.tsx:24: OnboardingBanner reads localStorage with no guard, so blocked storage crashes the full Library view. Fix: wrap the read in `try` and default to `false`.
  - CR-08-7 [LOW] fe/hooks/useAlternatives.ts:84: Delete-alternatives refreshes only on full success, so a partial failure leaves stale choices on screen. Fix: move the refresh to `onSettled`.
  - CR-08-2 (+RL-40) [MEDIUM] fe/hooks/useCart.ts:131-158: useCart.addAll fills its report inside a state updater, so the cart-full warning can silently not show. Fix: work out `next` from the `items` value at call time (or a ref), then call `setItems(next)` and return the report from that same calculation.
  - CR-08-8 (+RL-39) [LOW] fe/hooks/useCart.ts:147: useCart over-counts truncated when the input has an earlier duplicate. Fix: use the loop index.
  - CR-08-10 (+RR-08-8, RL-44) [INFO] fe/hooks/useUpdates.ts:99: useIniApply invalidates every query, re-running the startup update check refreshEverything skips (cost only).
  - CR-09-14 [LOW] fe/pages/ActivityPage.tsx:40: An Activity ?page= past the end shows the empty state with no way back.
  - CR-09-12 [LOW] fe/pages/LibraryPage.tsx, LibraryGrid.tsx, FiltersSidebar.tsx, useLibraryController.ts: LibraryPage, LibraryGrid, FiltersSidebar and two function bodies exceed the frontend size caps.
  Resolved 2026-11-18. Fourteen fixed, RL-49 dismissed, CR-09-12 moved to
  mame-curator-1234. The card's ✓ Added button removes the game; closing
  the copy window during a copy hides it, and the cart bar's Show copy
  opens it again (user, 2026-11-16); a page file that fails to load
  reloads the tab once; one shared Retry button. RL-49 dismissed: nothing
  outside the filter sidebar changes the search while it is on screen.
  CR-09-12 (file size caps) moved to 1234, which edits the same files.
  **Layman:** Faults on the Library page: filters, paging, the copy dialog and the cards.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1234] **Fix the Library page findings from the 2026-11-11 code review (part 2 of 2).**
  Group `library-page-ui` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-09-9 [LOW] fe/pages/LibraryPage.tsx:247: Adding one game at the cart cap is silently ignored, while bulk add shows a toast. Fix: have `add` report the cap, and toast it.
  - CR-09-6 [MEDIUM] fe/pages/LibraryPage.tsx:404-408: A dry run in flight is not part of the copy lock, so its modal's Copy can start a second job. Fix: add `dryRun.isPending` to `copyDisabled`, and make `handleCopy` return early when `copySession.state !== null`.
  - CR-09-5 [MEDIUM] fe/pages/useLibraryController.ts:113: The full view shows only the first 200 games with no "showing N of M" hint. Fix: show the "showing first N of M" line in the full view too, or page or infinite-scroll the grid. USER DECIDED 2026-11-16: show every game, loading more as the user scrolls.
  - CR-09-7 [LOW] fe/pages/useLibraryController.ts:208: Bulk add has no in-flight guard, so a double-click runs two pagination loops. Fix: a pending flag that also disables the button.
  - RR-09-3 (+RL-45) [MEDIUM] fe/pages/useVersionChoice.ts:63: The same warning appears in two places, and the count has drifted. Fix: VersionPage.tsx:71` counts `unusable`. The string's comment says it counts "older choices", and this file's own comment at line 16 says `unusable` names those choices. A stranger cannot tell which count is right without asking. — Fix: count `unusable` in both places, or state that the two lists always have the same length.
  - CR-09-12 [LOW], moved here from mame-curator-1233 on 2026-11-18:
  LibraryPage, LibraryGrid and FiltersSidebar pass the 350-line hard
  cap, and two function bodies in LibraryPage and useLibraryController
  are too long. Do it after this item's other fixes, since CR-09-5 and
  CR-09-6 edit the same files; splitting first would write those edits
  twice.
  Progress 2026-11-18: CR-09-9, RR-09-3 (+RL-45), CR-09-6 and CR-09-7
  fixed and pushed (5f056ca..e21b021). Left: CR-09-5, then CR-09-12.
  USER DECIDED 2026-11-18: the simple view loads as you scroll too, and
  its "Showing the first N of M" line becomes "N games"; amend
  mame-curator-1144 INV-12 first.
  2026-11-21: CR-09-5 fixed in 9cd590e. The Library loads more games as
  the user scrolls, in both views; simple view says "N games"; the
  walkthrough looks in the next page before "All caught up". Specs
  amended: mame-curator-1144 INV-12, P14 open design call 12.
  2026-11-21: CR-09-12 fixed. All four files are under the 350-line cap,
  split into FacetSelect, SaveSessionDialog, useLibraryGridKeys,
  useLibraryGames, useBulkAdd, useLibraryCopy, LibraryGamesState,
  LibraryCartArea, ModalErrorFallback and useLibraryViewSwitch. The
  LibraryPage and useLibraryController bodies are shorter but still over
  the 80-line function cap, as most components here are; reaching it would
  break up the JSX the source-text tests read. Left: the § 4 sweep, the
  flip and CHANGELOG.
  2026-11-26: sweep done; item closed. All seven findings fixed (RL-45
  with RR-09-3). The sweep pointed five open bullets (1242, 1244, 1248,
  1249, 1251) at the code their cited lines moved to, and dropped a
  stale line number from docs/audit-allowlist.md allowlist-002.
  **Layman:** Faults on the Library page: filters, paging, the copy dialog and the cards.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1235] **Make the picture cache reliable (2026-11-11 code review).**
  Group `media-cache-reliability` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-03-5 [MEDIUM] media/cache.py:120-127: The cache writers do not clean up .tmp or wrap OSError on a full disk, unlike the fixed downloads.py. Fix: add `OSError` to the cleanup clause and re-raise it as `MediaFetchError`.
  - CR-03-4 [MEDIUM] media/cache.py:97: The cache uses a fixed .tmp name, so concurrent fetches of one URL can publish a torn file or 500. Fix: `tempfile.NamedTemporaryFile(dir=path.parent, delete=False)`.
  - CR-03-10 [LOW] media/cache_text.py:69-70: A text-cache hit that fails to read or decode escapes untyped, so /wiki can return 500. Fix: wrap the read, unlink the bad slot, and raise `MediaFetchError`.
  - CR-03-6 (+RL-15) [MEDIUM] media/sources.py:278-281: ArcadeDB and Wikipedia spend a rate-limit token before checking the disk cache, so cached art 404s after 30 cards a minute. Fix: check `cache_path_for(url).exists()` before calling `acquire()`. ASK USER: Is the art rate limit a courtesy budget for the upstream (spend only on real requests) or a hard request cap?
  Resolved 2026-11-17 (14d17e0): all four fixed. The rate limit is a
  courtesy budget (P10), so a lookup the disk cache answers spends no token;
  the question needed no decision.
  **Layman:** The picture store can be left half-written or spend its download allowance on pictures it already has.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1236] **Fix the game-list reading and filtering findings from the 2026-11-11 code review (part 1 of 2).**
  Group `parser-filter` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-01-12 [LOW] filter/_io.py:16: The app can save a state.yaml larger than the 1 MiB cap its own loader refuses.
  - RR-01-7 [LOW] filter/_io.py:3: the docstring names two users. Fix: say "the filter/ YAML loaders" and drop the list of names. - **
  - RR-01-8 [LOW] filter/_io.py:38: "1 MiB" is hand-written in this message and in the docstring at line 20, beside the constant `_MAX_YAML_BYTES`. Fix: derive the figure in the message from the constant; drop it from the docstring. - **
  - RR-01-10 [LOW] filter/heuristics.py:22: the region names are kept by hand in two lists: the `REGION_RE` pattern (lines 22-23) and the `Region` enum (35-49). Fix: build the pattern's alternation from `Region`, or put a cross-reference comment on each list. - **
  - CR-01-9 [LOW] filter/overrides.py:28: Overrides accept empty keys and values, against filter/spec.md's non-empty rule. Fix: constrain both key and value types to `min_length=1`.
  - RR-01-2 [MEDIUM] filter/overrides.py:81: `load_overrides` (73-92), `load_review_state` (`review_state.py:55-74`) and `load_sessions` (`sessions.py:92-108`) are three copies of one loader skeleton. Fix: move the shared prefix (exists / read / parse / null / mapping) into `_io.py` beside `read_capped_text`. - **
  - CR-01-10 [LOW] filter/overrides.py:89-90: The null-section fix given to the sessions loader is missing from the overrides and review-state loaders. Fix: apply the same None→`{}` handling in both.
  - RR-01-3 [LOW] filter/picker.py:4: the picker cites `filter/spec.md` by line number in three places, and none of them points at the right text now. Fix: cite spec sections (§ Phase B, § Public API) instead of line numbers. - **
  - CR-01-5 (+RR-01-1, RL-1) [MEDIUM] filter/runner.py:139-140: Session include_genres matches the whole catver category while drop_genres and filter/spec.md use the derived genre. Fix: lane 01: doc-side, hand filter/spec.md to review-contract; readability RR-01-1: one genre rule for both sites, or state the difference (product decision) USER DECIDED 2026-11-11: saved selections match the short genre (text after the last /), as the hide list and filter/spec.md Phase D do.
  - RL-5 [LEAD] filter/runner.py:52-62,98: `ContestedGroup.winner` records the picker's winner even when a Phase C override replaces it. This may be intended.
  - CR-01-13 [LOW] filter/runner.py:75-97: Phase C warnings are not sorted, against filter/spec.md "sorted in canonical order" (which side is wrong is open).
  - RR-01-11 [LOW] filter/sessions.py:146: the comment says the validator now handles empty session keys and the loader's duplicate check was removed. Fix: say why the loader keeps its early check, or remove it. - **
  - RR-01-13 [LOW] filter/types.py:13: the enum's docstring describes the drop order as if the enum decided it. Fix: point the docstring at `drops._PREDICATES` as the thing that decides order. - **
  - RR-01-9 [LOW] filter/types.py:66: the docstring says only Phase A (the drop rules) uses this context. Fix: say the context is used by phases A to D. - **
  - RR-01-6 [LOW] parser/dat.py:155: this comment says the API exposure is in the future. Fix: put the comment in the present tense and word the message without "extraction". - **
  - CR-01-8 (+RL-3) [LOW] parser/dat.py:238,241,248,309,318,329: Several DATErrors are raised without path= and are not re-wrapped, against "every ParserError carries the source path". Fix: catch `DATError` in `_stream_machines` and `check_dat_start` and re-raise it with the path.
  - CR-01-4 [MEDIUM] parser/dat.py:76: For a .zip DAT, parse errors name the deleted temp file, not the user's file. Fix: pass the user's `path` into `_stream_machines` to build errors.
  Resolved 2026-11-18 in 2c1600f (parser) and 1e549a1 (filter). All 17
  fixed; each code fix has a test that failed first and a mutation check.
  CR-01-5 (+RR-01-1, RL-1): the user reversed the 2026-11-11 note on
  2026-11-18 — sessions keep matching the whole category, because the
  Library saves the whole category and the spec's own examples need it.
  filter/spec.md § Phase D now says so. CR-01-9: by the user's choice the
  same day, an empty override key or value still loads and Phase C warns
  about it; the spec says so instead of "non-empty". CR-01-13: Phase C now
  walks overrides in key order. RL-5: intended; the spec now says
  ContestedGroup records Phase B's winner. CR-01-12: the YAML cap is 8 MiB.
  **Layman:** Faults in reading the game list and choosing which versions to keep.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1237] **Fix the game-list reading and filtering findings from the 2026-11-11 code review (part 2 of 2).**
  Group `parser-filter` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RL-4 [LEAD] parser/dat.py:95: `check_dat_start` catches `ValidationError` from `_machine_from_element`, but `_stream_machines` (`parse_dat`) does not. If a `Machine` ever failed validation, it would escape `parse_dat` untyped. It may be unreachable.
  - CR-01-7 (+RR-01-12) [LOW] parser/ini.py:38: parse_catver keeps key=value lines that come before any section header, against parser/spec.md. Fix: add `or not section`.
  - CR-01-16 [LOW] parser/ini.py:57: A name listed twice under one language section yields a duplicated tuple, so rule 7 fails to drop it. Fix: de-duplicate per name.
  - CR-01-3 [MEDIUM] parser/listxml.py:111: A listxml with no <machine> elements returns empty facts with no error, so every clone silently becomes its own group. Fix: raise `ListxmlError("listxml contained no <machine> elements")` when `chain` is empty.
  - RR-01-5 [LOW] parser/listxml.py:22: `_driver_status_from_element` has a private name and its docstring speaks only of "the whole DAT parse" (`dat.py:337`), yet `listxml.py:86` uses it too. Fix: give it a public name, or move it to a module both parsers import, and update the docstring. - **
  - RR-01-4 [LOW] parser/listxml.py:4: the module docstring describes CHD detection only. Fix: restate the docstring as "every fact read from `-listxml`". - **
  - CR-01-2 [MEDIUM] parser/listxml.py:73-113: Nothing reads or logs the -listxml MAME build version that ADR-0003 promises as its wrong-version defence. Fix: read `build` from the root (a `start` event, or `elem.getparent()` on the first machine) and log it at INFO; return it in `ListxmlFacts`.
  Resolved 2026-11-18 in a9fc378. Fixed: CR-01-3, CR-01-7 (+RR-01-12),
  CR-01-16, RR-01-5, RR-01-4, each code fix with a test that failed first
  and a mutation check. CR-01-2: the build is read into ListxmlFacts.build
  and logged; showing it on screen is queued as mame-curator-1262.
  RL-4 dismissed: unreachable, since Machine has no field constraints a DAT
  can break (Rom and BiosSet errors are already wrapped as DATError).
  **Layman:** Faults in reading the game list and choosing which versions to keep.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1238] **Make the web-service code easier to follow (2026-11-11 readability review) (part 1 of 2).**
  Group `rd-api` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-04-2 [MEDIUM] api/app.py:131: The comment presents itself as the list of routes that take `world_lock`, and says 14. Fix: keep the one-sentence rule, and point at the spec's "Mut." column instead of the count.
  - RR-04-8 [LOW] api/app.py:214: This contradicts `_SPAStaticFiles` in the same file. Fix: say the subclass provides the fallback, with its carve-outs.
  - RR-04-10 [LOW] api/jobs.py:167: `start()` sets `self._loop = asyncio.get_running_loop()` on every call (line 197), not only when none was set. Fix: say `start()` always rebinds to the running loop.
  - RR-04-3 [MEDIUM] api/jobs.py:289: `pause`, `resume` and `abort` (lines 289, 298, 305) each wait 50 ms before building their reply, and nothing says why. Fix: add a one-line why-comment, or name the delay as a constant that states its purpose.
  - RR-04-9 [LOW] api/jobs.py:445: The branch body is `pass`. Fix: delete the branch, or turn it into a one-line comment on the `else`.
  - RR-04-13 [LOW] api/persist.py:125: The current guarantee (stage everything, then promote; a failure during staging leaves the live files alone) is buried in a description of the old code. Fix: keep only the current guarantee and its remaining risk (a failure during promote).
  - RR-05-16 [LOW] api/routes/_deps.py:19: `app.state.job` holds the `JobManager`, not a job. Fix: comment at `get_jobs`. Renaming the attribute is pinned.
  - RR-05-14 [LOW] api/routes/activity.py:43-49: The current rule (memory is bounded by `page * page_size`) is buried under a pre-fix/post-fix story. Fix: keep only the current constraint, and move the history to the commit body.
  - RR-05-15 [LOW] api/routes/backup.py:27-31: `backup.py` imports four underscore-private names from other route modules: `_config_to_yaml`, `_import_path_errors`, `_swap_in_and_reply`, and, at line 113, `curate._SESSION_NAME_RE`. Fix: drop the underscore on the names shared across modules.
  - RR-05-11 [LOW] api/routes/config.py:188: `games.py:275` is now inside `get_game`. Fix: name `games.launch_game` instead of a line number.
  - RR-05-3 [MEDIUM] api/routes/config.py:358: Despite its name, `_stringify` changes nothing. Fix: delete `_stringify`, say in the docstring that `mode="json"` does the conversion, and have `fs.py` import `config._config_to_yaml` as `backup.py` already does.
  - RR-05-10 [LOW] api/routes/curate.py:149-152: "persist, replace_world, set_world, return listing" repeats in four session handlers (lines 149-152, 169-172, 187-190, 205-208). Fix: one `_commit_sessions(request, world, new_sessions)` helper.
  - RR-05-8 [LOW] api/routes/curate.py:221: The write rebuilds the data folder from `config_path`. Fix: use `world.data_dir / "state.yaml"`.
  - RR-05-9 [LOW] api/routes/fs.py:135-138: The block "snapshot config.yaml if it exists, then write it" exists in three copies: `fs.py:135-138`, `fs.py:172-175` and `config.py:277-281`. Fix: one `save_config(world, new_config)` helper.
  - RR-05-13 [LOW] api/routes/games.py:337: The ROM can also come from `source_roms` (lines 319-323). Fix: say "`dest_roms` or `source_roms`".
  - RR-05-4 [MEDIUM] api/routes/games.py:68-69: The badge `BIOS_MISSING` (and the `only_bios_missing` filter) means "this game needs a BIOS". Fix: a one-line comment at the badge lines saying both badges mean "needs", not "absent". Renaming would change the wire format.
  - RR-05-12 [LOW] api/routes/help.py:31: Line 54 is `help_index`'s existence check. Fix: name `help_topic`'s `relative_to` check instead of a line number.
  Closed 2026-11-26: all 17 findings fixed, each read at current source
  first (line numbers had moved since 401db7a). save_config and
  _commit_sessions replace the repeated blocks; names shared across
  route modules lost their underscore; the comments state the current
  rule only. No behaviour change: api + docs tests 692 passed. The
  sweep's stale-line docstring in test_fp28_validate_paths_retroarch.py
  predates this item; bandit's nosec warnings are mame-curator-1266.
  **Layman:** Tidying so someone new can follow and change the web-service code safely.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1239] **Make the web-service code easier to follow (2026-11-11 readability review) (part 2 of 2).**
  Group `rd-api` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-05-5 [MEDIUM] api/routes/stubs.py:1: The module is named `stubs`, but it holds the real, working setup-wizard checks (DAT parse probe, path probes, a cache). Fix: rename to `setup.py`, or at least make the docstring say "setup-wizard checks".
  - RR-05-6 [MEDIUM] api/routes/updates.py:239-251: In `_apply_git`, `to_version = None` secretly means "dev channel". Fix: set `dev = world.config.updates.channel == "dev"` once at the top, and keep `to_version` for the version only.
  - RR-04-14 [LOW] api/schemas_setup.py:18: These models are live response shapes, not stubs. Fix: drop "stubs".
  - RR-04-5 [MEDIUM] api/state.py:120: `cli/commands/serve.py:_load_server_config` (lines 98-130) repeats this function's YAML read, error wrapping, unknown-key drop and warning. Fix: add a comment here naming `_load_server_config`, or have both call one shared YAML-mapping reader.
  - RR-04-7 [LOW] api/state.py:200: `_read_ini` (lines 193-210) and `_read_listxml` (lines 213-227) are one "optional file; skip with WARNING if unreadable" behaviour. Fix: route the listxml through the same helper.
  - RR-04-11 [LOW] api/state.py:332: Pydantic's `frozen` stops a field from being reassigned; it does not stop changes to the dict itself. Fix: say the field is not reassignable and the dict is shared by convention, not enforced.
  - RR-04-12 [LOW] api/state.py:460: The example points at something that does not exist. Fix: drop the example, or name a real one.
  Fixed 2026-11-26. All seven findings fixed. RR-05-5 took the docstring
  fix: renaming the file would touch CLAUDE.md, tests and shipped specs
  that cite it. RR-04-5 turned out to be a real divergence: serve
  crashed on a non-UTF-8 config; now covered by
  test_non_utf8_config_exits_1_naming_the_file.
  **Layman:** Tidying so someone new can follow and change the web-service code safely.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1240] **Make the copy code easier to follow (2026-11-11 readability review).**
  Group `rd-copy` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-02-4 [MEDIUM] _atomic.py:26-73: `atomic_write_bytes` (26-73) and `atomic_write_text` (104-171) carry the same write-then-rename protocol, about 25 lines each. Fix: make `atomic_write_text` encode its text and call `atomic_write_bytes`, which gains the `mode` parameter.
  - RR-02-11 [LOW] _atomic.py:3-7: The module docstring opens with history and stale line numbers (`copy/executor.py:60-79`, `cli/__init__.py:189-203`). Fix: replace it with one line on what the module guarantees, and name `executor.copy_one` as the one deliberate exception.
  - RR-02-17 [LOW] copy/controller.py:15: Nothing ever sets this state, and nothing reads it. Fix: either set it when a run ends, or remove it and say so.
  - RR-02-14 [LOW] copy/errors.py:69: Close errors are suppressed, not wrapped (activity.py:97-98). Fix: change the list to "mkdir, open, or write".
  - RR-02-18 [LOW] copy/playlist.py:33-35: The module docstring says "RetroArch v6+", but the file writes format `"1.5"`. Fix: add one comment saying these are RetroArch's playlist-format values, not its app version.
  - RR-02-16 [LOW] copy/preflight.py:63-65: A refused short name is counted as `missing_source`, while the runner reports the same name as `FAILED`. Fix: add a one-line comment pointing to the spec rule.
  - RR-02-12 [LOW] copy/recyclebin.py:298-300: The comment says there is "no rollback to perform", and the very next lines (306-308) roll back with `target_dir.rmdir()`. Fix: say that only the directory created by this call is removed, and drop "(L below)".
  - RR-02-8 [LOW] copy/runner.py:142-153: _resolve_conflicts resolves nothing; the name misleads. Fix: rename it (for example `_load_append_context`) and correct the docstring.
  - RR-02-10 [LOW] copy/runner.py:291-294: The comment says "at runner.py:240", but line 240 is now inside `_record_crash`. Fix: drop the line number and the history, and keep the one-line reason.
  - RR-02-3 [MEDIUM] copy/runner.py:426-429: Three blocks do "recycle a file, then record it": 413-435, 507-524 and 541-560. Fix: one helper for recycle-and-record, with a single exception list and a single decision about warnings.
  - RR-02-2 [MEDIUM] copy/runner.py:579-594: The finished report is built in three places: `_run_copy` (579), `_finalize` (649) and `_record_crash` (233). Fix: build every report and abort event from `_RunState` through one function each.
  - RR-02-7 [LOW] copy/runner.py:61: The name suggests it looks on disk for missing CHD files. Fix: rename the helper to say "CHD-required winners", or add a one-line docstring.
  - RR-02-9 [LOW] copy/runner.py:636: The name sounds like the general finishing step. Fix: rename it to something like `_abort_early`.
  - RR-02-13 [LOW] copy/types.py:5-6: copy/types.py docstring cites a test (test_copy_idempotent) that does not exist. Fix: say which tuples are sorted, and drop the test name.
  Shipped 2026-11-26 in 0f014e9. RR-02-8 and RR-02-9 were moot: the
  runner split had already removed both functions. The rest are fixed.
  **Layman:** Tidying so someone new can follow and change the copy code safely.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1241] **Make the screen code easier to follow (2026-11-11 readability review) (part 1 of 3).**
  Group `rd-fe-pages` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-12-10 [LOW] fe/components/guide/GuideAction.tsx:41: The link version silently ignores three settings. Fix: say in the doc that `disabled`, `busy` and `pressed` apply to the button form only. -
  - RR-12-6 [MEDIUM] fe/components/guide/GuideStep.tsx:14: The example in this comment is now false. Fix: replace the example with a current one, such as "as while a save or start is under way" (CheckStep, SetupWizard). -
  - RR-12-12 [LOW] fe/components/guide/settings/LeaveOutTopic.tsx:14: The strings catalogue silently decides which settings appear. Fix: a one-line comment that the `kinds` keys are `filters` field names and choose which switches show. -
  - RR-12-9 [LOW] fe/components/guide/settings/SettingsStep.tsx:2: The comment understates who uses this file. Fix: say in the comment that `ChoiceLabel` is shared by both guides, or move it to `guide/`. -
  - RR-12-8 [LOW] fe/components/guide/steps/ChooseGroupStep.tsx:52-55: One step hides the server's error message without saying why. Fix: use `apiErrorMessage(facets.error)` like the rest, or comment why not. -
  - RR-12-7 [LOW] fe/components/guide/steps/PictureDoneStep.tsx:24: The comment suggests sharing that does not exist. Fix: VersionPage) renders its failure through this component. It does not: the only caller is `FixPictureGuide.tsx`, and FixVersionPage has its own copy. - A stranger would edit this component expecting both halves to change. - Fix: say "a failure screen like the version half's", or make it true by sharing. -
  - RR-12-5 [MEDIUM] fe/components/guide/steps/PictureDoneStep.tsx:32: A shortcut name that hides keys from the strings test. Fix: VersionPage.tsx:104, 132 and 138 spell `savingHeading`, `nothingChanged` and `failedHeading` in full. Those are the only full spellings (searched `strings.guide.fix.(savingHeading|…)`). - The obvious tidy-up is to make FixVersionPage's identical "saving" and "failed" screens (FixVersionPage.tsx:101-150) reuse this one. Doing that turns `strings.test.ts` red, and nothing here says why. - Fix: spell those keys as `strings.guide.fix.<key>` here and drop the short name. -
  - RR-12-3 [MEDIUM] fe/components/guide/steps/SetupWizard.tsx:113: SetupWizard treats a restart_required reply as "not a game list" with no comment saying why (spec 1145 4.3). Fix: a one-line comment saying that in setup mode `restart_required` means the game list did not load. -
  - RR-12-13 [LOW] fe/components/guide/steps/SetupWizard.tsx:29: A hand-kept number that must match the step order. Fix: work it out from `STEPS` by finding the `source_dat` entry. -
  - RR-12-11 [LOW] fe/components/guide/steps/WhatThatFindsStep.tsx:31: The name `count` holds the whole query result, not a number. Fix: rename it to something like `countQuery`. -
  - RR-12-2 [MEDIUM] fe/components/guide/steps/WhereStep.tsx:89-95: Three copies of the large folder picker, and they have drifted apart. Fix: give the three guide sites one shared choice of props, or comment why WhereStep differs. -
  - RR-10-6 (+RR-12-4) [MEDIUM] fe/components/library/CopyModal.tsx:64-70: The copy state rules are duplicated in `CopyingStep.tsx:35-52`: `live`, `paused`, `controllable`, `problem`, `pct`, the "preparing" progress line, the problem block, and the `AbortCopyDialog` wiring. Fix: move the shared state reading into one hook beside `copyOutcome`.
  - RR-10-11 [LOW] fe/components/library/DryRunModal.tsx:79: A hard-coded copy of `strings.common.cancel`, and the `SECTIONS` labels are hard-coded English too. Fix: use `strings.common.cancel` and move the section labels into the catalogue.
  Shipped 2026-11-26. All 13 findings fixed. RR-10-6 + RR-12-4: one
  copyView() in lib/copyOutcome.ts feeds both copy screens. RR-12-8: the
  type step shows apiErrorMessage. RR-12-2: the Where picker is
  `simple`, user decision 2026-11-26. The rest are comments, names and
  catalogue moves.
  **Layman:** Tidying so someone new can follow and change the app's pages safely.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1242] **Make the screen code easier to follow (2026-11-11 readability review) (part 2 of 3).**
  Group `rd-fe-pages` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-10-5 [MEDIUM] fe/components/library/FiltersSidebar.tsx:104-115 (the `searchDraft` debounce effect, higher in the same file since 2026-11-21): The debounced search box exists twice. Fix: one shared debounced search-box component that carries the id.
  - RR-10-7 [LOW] fe/components/library/GameCard.tsx:101-102: It claims that a cart drawer renders `GameCard` alongside the grid. Fix: drop the false clause and keep the one-line invariant.
  - RR-10-9 [LOW] fe/components/library/LibraryFullHeader.tsx:86: The walkthrough setting is read in `libraryPageHelpers.readWalkthroughPref` but saved here, inside one switch's handler. Fix: save beside `readWalkthroughPref`, in the owner's setter.
  - RR-11-4 [LOW] fe/components/settings/DragReorderList.tsx:30-37: The current rule is "`role=list`, because rows are moved by per-row controls". Fix: lead with the rule in one line and move the story to the journal.
  - RR-11-3 [LOW] fe/components/settings/DragReorderList.tsx:38: The name promises drag-and-drop. Fix: rename to something like `ArrowReorderList`.
  - RR-11-2 [MEDIUM] fe/components/settings/DragReorderList.tsx:72: This comment is false twice over: Fix: name both callers and say where each one's uniqueness actually comes from.
  - RR-11-6 [MEDIUM] fe/components/settings/FsBrowser.tsx:119: Real app code finds the first row through a test id. Fix: add a comment at both `data-testid` sites naming this query, or use a dedicated attribute or ref instead.
  - RR-11-8 [LOW] fe/components/settings/FsBrowser.tsx:142: In React, a `use…` name means a hook. Fix: rename to something like `pickCurrentFolder`.
  - RR-11-5 [MEDIUM] fe/components/settings/FsBrowser.tsx:173-174: "see C2 comment" points nowhere. Fix: say the loop in one line here (what re-prompts, and why) and drop the dangling pointer.
  - RR-11-9 [LOW] fe/components/settings/FsBrowser.tsx:199: `words`, `footerButton` (203) and `pathButton` (205) hold CSS class strings. Fix: name them as class names, e.g. `textSizeClass`, `footerButtonClass`.
  - RR-11-7 [LOW] fe/components/settings/FsBrowser.tsx:315: The function already returned at line 168 whenever `sandboxBlocked` is set. Fix: drop both dead conditions.
  - RR-11-10 [LOW] fe/components/settings/FsBrowser.tsx:82-85: The comment says `instanceof` fails across vitest's module graph, so it checks the error's `code` field instead. Fix: confirm whether the duck-typing is still needed, then fix the comment or the other sites to match.
  - RR-11-1 [MEDIUM] fe/components/settings/PathRow.tsx:41: `FolderField` and `PathRow` are two copies of one widget: a label, a text box that saves when you leave it, a Browse button and an `FsBrowser`. Fix: make one folder-field component that covers both, with `optional`, `mode` and `help` as options.
  - RR-11-13 [LOW] fe/components/settings/SnapshotsTab.tsx:11-25: This is a 15-line paragraph docstring mixing three review-round labels with the rule. Fix: keep the rule, and move the history to the journal.
  - RR-11-11 [MEDIUM] fe/components/settings/UpdatesTab.tsx:97: An apply result asks for a restart only when the install is a git install. Fix: add a one-line comment giving the reason for the git-only check.
  - RR-11-12 [LOW] fe/components/settings/YearRangeEditor.tsx:12: This reads as "both switches start at `minYear`". Fix: say "the default for `before`", matching line 14.
  - RR-09-15 [LOW] fe/pages/FixVersionPage.tsx:36: The file is named `FixVersionPage` but exports `FixVersionRoute`. Fix: VersionPage` but exports `FixVersionRoute`. It also hosts the picture question. A stranger would look for a `FixVersionPage` component, and would not look in this file for the picture flow. — Fix: name the file after its export.
  Shipped 2026-11-26. All 17 findings fixed. RR-10-5: one LibrarySearchBox
  for both Library views. RR-11-1: one PathField for the Paths and Media
  tabs, which also settles RL-57 (from mame-curator-1248). RR-11-2's
  premise check found the server checks neither reorder list for repeats:
  filed as mame-curator-1270. The rest are comments, names and two file
  renames (ArrowReorderList, FixVersionRoute).
  **Layman:** Tidying so someone new can follow and change the app's pages safely.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1243] **Make the screen code easier to follow (2026-11-11 readability review) (part 3 of 3).**
  Group `rd-fe-pages` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-09-13 [LOW] fe/pages/HelpPage.tsx:54-56: The comment says `ADD_ATTR` adds `target`, but `ADD_ATTR` holds only `"rel"` (line 45). Fix: say `target` survives only through `forceKeepAttr`, and move the `rel` sentence above the second hook.
  - RR-09-14 [LOW] fe/pages/HelpPage.tsx:99-101: This describes optional-chaining code that is no longer there. Fix: delete it.
  - RR-09-1 [MEDIUM] fe/pages/LibraryPage.tsx:220-223 (the games half is now `LibraryGamesState`, fe/components/library/LibraryGamesState.tsx, since 2026-11-21): This keeps the error panel on screen while a retry runs. Fix: call `loadFailed(games)` and `loadFailed(alternatives)`, and cut the FP26-V comment to one line.
  - RR-09-8 [LOW] fe/pages/SettingsPage.tsx:351-435: There are three label-plus-dropdown rows with the same shape: same width, same `aria-label` pattern. Fix: a `PrefSelect` component beside the existing `PrefSwitch`.
  - RR-09-2 [MEDIUM] fe/pages/libraryPageHelpers.ts:105-111: `fetchTileCount` builds the `/api/games` address by hand. Fix: build a `GamesQuery` with `page: 1, pageSize: 1` from the tile's query and call `toQueryString`.
  - RR-09-11 [LOW] fe/pages/useLibraryController.ts:2-3: This comment, and the same one at `libraryPageHelpers.ts:3`, says the split brought the page under the 350-line cap. Fix: drop the cap claim, or say the sizes were true at the time of the split.
  - RR-09-4 [MEDIUM] fe/pages/useLibraryController.ts:235-237 (`handleDryRun` and `handleCopy` are in fe/pages/useLibraryCopy.ts since 2026-11-21): The copy request (`selected_names`, `conflict_strategy`, `append_decisions: {}`) is built in three places: the dry run here (lines 243-247), the copy here (lines 278-282) and `GuidePage.tsx:60-66`. Fix: one shared constant, or one request-builder, used by both files.
  - RR-09-10 [MEDIUM] fe/pages/useLibraryController.ts:295-299 (the copy-end effect, in fe/pages/useLibraryCopy.ts since 2026-11-21): The comment contradicts itself. Fix: state the real rule (the effect must fire only when the copy outcome or the clear policy changes) and drop the stability claim.
  - RR-09-12 [LOW] fe/pages/useLibraryController.ts:322-327 (the copy-end effect, in fe/pages/useLibraryCopy.ts since 2026-11-21): The progress window closes after a copy only in some cases. Fix: one line naming what the window still shows in each case it stays open.
  Shipped 2026-11-30 in c6f2057: all nine findings fixed. RR-09-1:
  loadFailed() in LibraryGamesState.tsx and LibraryPage.tsx. RR-09-2:
  fetchTileCount uses toQueryString, locked by
  pages/__tests__/libraryPageHelpers.test.ts (seen red with the tile's
  filters dropped). RR-09-4: lib/copyRequest.ts. RR-09-8:
  components/settings/PrefSelect.tsx. RR-09-10/11/12/13/14: comments
  fixed.
  **Layman:** Tidying so someone new can follow and change the app's pages safely.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1244] **Make the screen frame and data code easier to follow (2026-11-11 readability review) (part 1 of 2).**
  Group `rd-fe-shell-data` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-08-6 (+RR-09-7) [LOW] fe/App.tsx:188-196: The same loading line (`role="status"` with the same classes) is written six times: here, 277, 315, 351, 456, and in LibraryPage:234-240. Fix: one loading-status component.
  - RR-08-10 [LOW] fe/App.tsx:439-441: Turning an error into words is done two ways: Fix: use `apiErrorMessage` throughout, or state the exception in one place.
  - RR-08-17 [LOW] fe/App.tsx:481-485: Five lines of history about a removed conditional sit inside the prop the reader is trying to understand. Fix: cut to one line ("useMutation clears `error` on `mutate()`").
  - RR-08-14 [LOW] fe/App.tsx:666: This disagrees with ErrorBoundary.tsx:19-22, where the third depth is the copy modal (P06 step 13: route + drawer + modal). Fix: make the ErrorBoundary docstring list where boundaries actually sit, and drop the count from both.
  - RR-07-11 [LOW] fe/api/client.ts:157-161: This is history of the old code, written in the present tense. Fix: drop the history paragraph and keep line 156.
  - RR-07-10 [LOW] fe/api/schemas.ts:4-5: It claims the split keeps the files under the 500-line cap, but schemas.ts has 770 lines and types.ts has 657. Fix: drop the cap claim and use one item id.
  - RR-08-16 [LOW] fe/components/CmdKPalette.tsx:56-59: This comment sits above the focus-return code, some 35 lines from the `CommandItem` it explains (96-101), and runs straight into an unrelated comment. Fix: move it to line 96.
  - RR-08-15 [LOW] fe/components/layout/AppShell.tsx:177-178: It goes on to say Ctrl on Windows and Super on Linux. Fix: say "Cmd or Ctrl, any platform".
  - RR-08-2 (+RR-09-5) [MEDIUM] fe/components/layout/ErrorBoundary.tsx:55-68: The default crash panel is copied, markup for markup, into LibraryPage's drawer fallback (LibraryPage:270-288) and copy-modal fallback (346-362). Fix: give ErrorBoundary a `title` prop and drop the two inline fallbacks.
  - RR-08-9 [LOW] fe/hooks/useAlternatives.ts:47-52: The same "reload games and every version list" step appears three times: here, useAlternatives.ts:84-88 and usePicture.ts:46-50. Fix: one shared helper.
  - RR-08-1 [MEDIUM] fe/hooks/useCart.ts:118 (`remove`, lower in the same file since 2026-11-18): The cart uses three different rules for "is this entry that game?": Fix: run `remove`, `setVariant` and `addAll` through `holds`, or name their parameter as the stored key.
  - RR-08-18 [LOW] fe/hooks/useConfig.ts:124: Export and import live in `routes/backup.py` (lines 45 and 155), not config.py. Fix: name the file, not line numbers.
  - RR-08-20 [LOW] fe/hooks/useDryRun.ts:12: The dry-run route is at copy.py:101. Fix: drop the line number and state the current input.
  - RR-08-12 [LOW] fe/hooks/useGameGridFocus.ts:34: It finds an index and moves no focus. Fix: rename it to something like `findNextPending`.
  - RR-08-19 [LOW] fe/hooks/useGames.ts:29: `list_games` is at games.py:104. Fix: drop the line number.
  - RR-08-21 [LOW] fe/hooks/useReviewState.ts:21: No `['facets']` key exists; facets is `["library", "facets"]` (useFacets.ts:12). Fix: correct the example.
  - RR-08-13 [LOW] fe/hooks/useSessions.ts:20: A private request helper shares its name with react-query's `mutate`. Fix: rename it to something like `sessionsRequest`.
  - RR-07-12 [LOW] fe/lib/apiErrorToast.ts:30-57: This docblock describes `toastApiError` but sits above `DEDUP_WINDOW_MS`. Fix: put one line of doc on `toastApiError`, keep the dedup reason on the constant, and move the history out.
  - RR-07-13 [LOW] fe/lib/theme.ts:4-5: index.css has a single `@theme inline` block, the token bridge. Fix: say "the matching `[data-theme]` block".
  Shipped 2026-11-30 in f5b6a80: all 19 findings (21 ids) fixed.
  RR-08-6/RR-09-7: components/layout/LoadingStatus.tsx, locked by
  __tests__/loading_announce.test.tsx (red with aria-live dropped).
  RR-08-2/RR-09-5: ErrorBoundary takes `title`; ModalErrorFallback.tsx
  deleted; ErrorBoundary.test.tsx checks the title. RR-08-10:
  apiErrorDetail in lib/apiErrorToast.ts. RR-08-9:
  reloadGamesAndVersions in hooks/useAlternatives.ts. RR-08-12:
  findNextPending. RR-08-13: sessionsRequest. RR-08-1: cart parameters
  named addedAs. The rest: comments fixed.
  **Layman:** Tidying of the app's frame, menus and the code that fetches data.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1245] **Make the screen frame and data code easier to follow (2026-11-11 readability review) (part 2 of 2).**
  Group `rd-fe-shell-data` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-07-9 [LOW] fe/strings.ts:8-10: The list of catalogue modules leaves out `strings_guide_settings.ts`, which holds all of `strings.guide.settings`. Fix: name all three modules in both headers.
  - RR-07-7 [LOW] fe/strings_internal.ts:504: \`updates.channel\` dropdown options. Fix: move it to `updateChannelOptions`.
  - RR-07-5 [MEDIUM] fe/strings_internal.ts:829-842: This doc comment for `byCode` sits above `rejectedPath` (line 843), which has its own doc right under it. Fix: move the comment down to `byCode`, and except the codes the browser makes itself.
  - RR-07-6 [LOW] fe/strings_internal.ts:895: This describes `cross_site_blocked` (line 925) but sits above `update_in_progress`, under the update codes' comment. Fix: move it to `cross_site_blocked`.
  - RR-07-8 [LOW] fe/strings_internal.ts:9: No `errorByCode` exists; the map is `errors.byCode`. Fix: write `errors.byCode`.
  - RR-07-4 [MEDIUM] fe/strings_internal.ts:935: The `network` code has two messages that say different things. Fix: delete `byCode.network`, or mark it as unused.
  Resolved 2026-11-30 in d45fa06: all six findings fixed. Both catalogue
  headers name all three modules; the byCode, updateChannelOptions and
  cross_site_blocked comments sit on their entries; byCode.network
  deleted (apiErrorToast.ts handles network first).
  **Layman:** Tidying of the app's frame, menus and the code that fetches data.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1246] **Make the picture and update code easier to follow (2026-11-11 readability review) (part 1 of 2).**
  Group `rd-media-updates` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-05-1 [HIGH] api/routes/media.py:95-111: There are two hand-kept argument lists that must stay the same: `request_registry` here, and `build_all_sources` in `media_sources` at lines 242-257. Fix: build both calls from one shared keyword-argument helper in `media.py`.
  - RR-03-8 [MEDIUM] downloads.py:12: This module docstring is false twice over: Fix: say "streams into a `.tmp` sibling, checks the sha256, then renames".
  - RR-03-11 [LOW] downloads.py:3: The callers named here are wrong: the actual callers are `updates/ini.py`, `updates/snaps.py` and `updates/app.py`, and none is a setup wizard. Fix: drop the caller list.
  - RR-03-2 [MEDIUM] downloads.py:42: There are three copies of the "http/https only" check and the size-capped streaming download: Fix: put the scheme guard and the capped stream-to-`.tmp` loop in one private helper, used by all three.
  - RR-03-19 [LOW] downloads.py:49: This exception is declared but never raised. Fix: delete the class, or say in its docstring that it is only a log label.
  - RR-03-1 [HIGH] media/candidates.py:31: This is a hand-kept list of the sources that have a request limit. Fix: build the list from a per-class marker (or from `Class.name`), as `_LOCAL_SOURCES` does.
  - RR-03-7 [LOW] media/candidates.py:33: This is a hand copy of the `Kind` list (`sources.py:53`). Fix: build it from `typing.get_args(Kind)`.
  - RR-03-20 [LOW] media/candidates.py:77: `found` holds a picture source here. Fix: rename it `chain_source`.
  - RR-03-15 [LOW] media/mobygames.py:169: All five MobyGames log lines (169, 200, 214, 259, 287) begin `media/sources:`, but the code lives in `media/mobygames.py`. Fix: use the `media/mobygames:` prefix.
  Resolved 2026-11-30 in a4284a7: all nine findings fixed. Scheme guard
  and capped stream in the new _http.py; SourceDeps shared by the media
  routes; LIMITED_SOURCES and _KINDS derived; ChecksumMismatch deleted.
  **Layman:** Tidying so someone new can follow and change the picture and update code.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1247] **Make the picture and update code easier to follow (2026-11-11 readability review) (part 2 of 2).**
  Group `rd-media-updates` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-03-16 [LOW] media/mobygames.py:88: "Chunk 7 owns this … (the chunk-6 note anticipated it)" is project history, and "chunk 7" is `resolve.py`'s work package, which may send a reader there. Fix: drop the chunk history.
  - RR-03-6 [LOW] media/resolve.py:202: The same nine dependency parameters are written out three times (`_source_factories`, `build_registry`, `build_all_sources`), and the call into `_source_factories` twice. Fix: pass the dependencies as one frozen dataclass.
  - RR-03-14 [LOW] media/resolve.py:3: The walk through the source list now happens in `candidates.resolve_image_found`, as `resolve_image`'s own docstring (lines 76-79) says. Fix: say that `resolve_image` delegates the walk, and name all three local sources.
  - RR-03-3 [MEDIUM] media/wikipedia.py:75: The steps "fetch text, parse JSON, delete the bad cache file and raise" appear three times: Fix: have `wikipedia.py` call the one URL builder, and extract the shared parse step.
  - RR-03-13 [LOW] updates/__init__.py:10: App self-update already exists in `updates/app.py` (mame-curator-1010). Fix: describe `app.py` as present and say five INIs.
  - RR-03-5 [MEDIUM] updates/app.py:191: `DEV_TARGET = "origin/main"` (line 35) names the development branch. Fix: build both the fetch arguments and the error text from one remote constant and one branch constant.
  - RR-03-17 [LOW] updates/app.py:307: Linux and Windows write the new version next to the running app; macOS writes the `.dmg` to `~/Downloads`. Fix: one comment giving the reason.
  - RR-03-18 [LOW] updates/app.py:342: `download()` already accepts `sha256=`, but `download_bundle` re-hashes the file itself and never says why. Fix: one comment giving the reason.
  - RR-03-4 [MEDIUM] updates/ini.py:47: Two hand-kept tables use the same five INI file names: `INI_DEFAULT_SOURCES` (lines 37-43) and this one. Fix: keep one table mapping each file name to its URL and config field, and build both names from it.
  - RR-03-10 [MEDIUM] updates/snaps.py:50: The comment calls this "Default destination root", but nothing reads it. Fix: delete it, or point the comment at `MediaConfig.snaps_dir`.
  Resolved 2026-11-30: RR-03-6 and RR-03-14 in a4284a7, the other eight
  in 3ecb1e2. fetch_json_object and summary_url shared; one INI table;
  _REMOTE/_DEV_BRANCH; DEFAULT_DEST deleted.
  **Layman:** Tidying so someone new can follow and change the picture and update code.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1248] **Fix the Settings save and year-range findings from the 2026-11-11 code review.**
  Group `settings-saves-year` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-09-10 (+RR-10-8, RL-47) [LOW] fe/components/library/FiltersSidebar.tsx:34: The sidebar's year range hardcodes 2025, so moving only the lower handle hides games from 2026 on.
  - RL-57 [LEAD] fe/components/settings/PathRow.tsx:57: Picking the folder already shown still saves it again. `FolderField` skips that case. This is the bug side of the Q1 finding.
  - CR-10-2 (+RL-54) [HIGH] fe/components/settings/YearRangeEditor.tsx:67: The year field clamps on every keystroke, so a year cannot be typed (and each key writes a snapshot). Fix: keep a local draft while typing, as `PathRow` and `FolderField` do. Validate and clamp on blur or Enter, and commit once.
  - CR-08-1 [MEDIUM] fe/hooks/useConfig.ts:73-90: Settings filter saves and session changes do not refresh games, stats and facets, so the library shows stale results. Fix: refresh `["games"]`, `["library"]`, `["stats"]` and `["alternatives"]` in `useConfigPatch.onSuccess` when the patch touches `filters`, and in every session mutation's `onSuccess`. Then drop the per-step copies.
  - CR-08-6 [LOW] fe/hooks/useReviewState.ts:55-56: A failed review-state change restores the whole snapshot, wiping an overlapping change. Fix: on error, undo only this one game's entry, not the whole snapshot.
  - CR-10-1 [HIGH] fe/pages/SettingsPage.tsx:134: Settings PATCHes send whole sections built from a stale render, so quick edits revert each other. Fix: either queue config PATCHes one at a time, building each from the latest cache, or apply an optimistic `setQueryData` before each mutate, or send only the changed key.
  - RL-46 [LEAD] fe/pages/libraryPageHelpers.ts:109-110: For a tile with only `yearFrom`, the count sends only `year_min`. The list sends both `year_min` and `year_max` = 2025, because `yearsChosen` is true. The tile's count and the games then shown could differ.
  - CR-09-3 [MEDIUM] fe/pages/useLibraryController.ts:346 (`handleSaveSession`, higher in the same file since 2026-11-21): Saving a session without touching the slider stores the 1975-2025 default range, hiding games the view showed. Fix: reuse `yearsChosen` and save `null` when it is false.
  RL-57 fixed 2026-11-26 in mame-curator-1242: PathRow became PathField,
  which saves only a change on pick as on blur.
  Shipped 2026-11-30 in 20ab092. All seven open findings fixed, each with a
  test seen red first. The 2025 cap lived in libraryPageHelpers.ts
  DEFAULT_FILTERS, not FiltersSidebar.tsx:34. The default range is now the
  slider's own ends, and an end at its edge sets no limit
  (frontend/src/lib/yearRange.ts). Every config PATCH sends only the
  changed keys. The P14 spec's rollback example was amended to match.
  **Layman:** Some Settings changes are not saved as shown, and the year range misbehaves at its edges.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1249] **Finish or remove the half-built features the 2026-11-11 code review found.**
  Group `unused-features` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-09-1 (+CR-07-1, RR-10-1, RR-10-2, RL-53) [HIGH] fe/components/alternatives/WhyPickedPanel.tsx:9: WhyPickedPanel and NotesEditor are never mounted, so notes cannot be viewed or edited and "why picked" never shows. Fix: mount both panels in the drawer, with an explanation query and a notes GET/PUT hook. NotesEditor needs `key={winner.short_name}`, as its own contract requires. Otherwise, strike both from design § 8 and P06. USER DECIDED 2026-11-11: show both the notes box and the "Why was this picked?" panel in the side panel.
  - CR-08-4 (+RR-08-11) [LOW] fe/hooks/useCart.ts:187 (`totalBytes`, lower in the same file since 2026-11-18): useCart.totalBytes is always 0, though P15 promises a cart size in the bottom bar. USER DECIDED 2026-11-16: build it; the bottom bar shows the chosen games' total size.
  - CR-07-13 [LOW] api/routes/copy.py:179,218: /api/copy/history and /report have no frontend caller; whether a UI was promised is unknown. ASK USER: Was a copy-history UI promised, or is the Activity page its replacement?
  - CR-07-2 [HIGH] api/schemas.py:162-163: Settings offers default_sort and show_alternatives_indicator, and nothing reads them. Fix: The user changes the setting, it saves, and nothing happens. Fix: wire the sort (a `sort=` query parameter, or sort on the client) and the alternatives indicator on `GameCard`, or remove both from Settings. Removal still keeps the keys readable, under versioning-overrides item 1. USER DECIDED 2026-11-11: make Default sort and the other-versions mark work.
  Shipped 2026-11-30: notes and why-picked in a3e83d2, the cart's size in
  2790668, Default sort and the alternatives mark in 85e88f3, each with
  tests seen red first. CR-07-13 dismissed: the user decided 2026-11-30
  that the Activity page is enough, so no copy-history screen is built.
  "Name" sort now orders by title, not short name.
  **Layman:** Some features are built but never shown; two you decided to show, two need your answer.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1250] **Fix the update, snap-pack and download findings from the 2026-11-11 code review.**
  Group `updates-snaps-downloads` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - CR-07-6 [MEDIUM] api/routes/updates.py:334-343: Git rollback reports failure after succeeding, because it skips the _keep_record guard apply uses. Fix: route rollback through `_keep_record`.
  - CR-07-5 [MEDIUM] api/routes/updates_ini.py:111: Applying an INI preview installs the preview-time context, undoing config changes made since. Fix: record the config and context identity at preview, and answer 409 `ini_preview_missing` at apply if either changed. Or recompute the INI fields at apply time.
  - CR-07-10 [LOW] api/routes/updates_ini.py:123-130: INI apply rollback stops at the first failed restore and hides the original error. Fix: restore each file in its own try block, then re-raise the first error.
  - CR-07-11 [LOW] api/routes/updates_ini.py:165-170: If load_app_config fails after INIs and config.yaml are written, disk and memory disagree until restart.
  - CR-03-11b [LOW] downloads.py:131,177: download() retries 404s with backoff, though the contract says retries are for network errors only. Fix: retry network errors only (do not retry HTTP status errors)
  - CR-03-11a [LOW] downloads.py:198: download() compares sha256 case-sensitively, so an uppercase hash always mismatches. Fix: `.lower()` both sides. Also:
  - CR-03-11c [LOW] downloads.py:206: download()'s os.replace is outside the try, so a failure raises instead of returning ManualFallback. Fix: move os.replace inside the try and return ManualFallback on failure
  - RL-20 [LEAD] updates/app.py:231, updates/app.py:289: "could not read HEAD" and "git reset failed" both report as `update_merge_refused`, so the UI may show a merge message for a reset failure.
  - CR-04-9 [LOW] updates/app.py:240-244: git merge-base exit 128 (unknown revision) is reported as "not a fast-forward". Fix: map exit 128 to `update_fetch_failed` or `update_merge_refused`, with git's output.
  - CR-04-11 (+RR-03-12, RL-14) [LOW] updates/app.py:335: download_bundle uses the 100 MiB INI-sized cap, so a larger release bundle fails to download.
  - RL-19 [LEAD] updates/app.py:343: `partial.unlink` is not wrapped in `suppress(OSError)`, unlike line 340. A failure there would hide the digest-mismatch error.
  - CR-04-10 [LOW] updates/app.py:345-347: A failed rename or chmod in download_bundle leaves .partial behind, against INV-9. Fix: wrap both, unlink `.partial` on failure, and raise `UpdateError`.
  - CR-04-1 (+RL-16) [HIGH] updates/snaps.py:123: refresh-snaps' disk-space check calls disk_usage on a parent that may not exist, crashing a first run. Fix: walk up to the nearest existing ancestor before calling `disk_usage`.
  - RL-17 [LEAD] updates/snaps.py:143: the roughly 500 MB `pS_snap_fullset.zip` is never deleted after extraction.
  - CR-04-5 (+RL-18) [MEDIUM] updates/snaps.py:208-213: Snap PNGs are written directly, so an interrupted extract leaves truncated files later runs skip forever. Fix: write to a temp file beside it, then `os.replace`.
  - CR-04-8 [MEDIUM] updates/snaps.py:86: The snap index fetch has no retry and no network-error handling. Fix: catch `httpx.HTTPError` and either report it in `error` or retry it.
  Shipped 2026-11-30 in 131c39f. 15 findings fixed, each with a test seen
  red first. CR-04-8 dismissed: updates/spec.md makes a failed index fetch
  a raise by design, and the refresh-snaps CLI reports it in one line.
  New error code update_git_failed (500). Contracts amended first:
  updates/spec.md, api/spec.md and the 1010 spec's INV-12.
  **Layman:** Faults in updating the app, fetching the snap pack and downloading files.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1251] **Keep the app's repeated value lists in step (2026-11-11 code review).**
  Group `value-list-sync` of mame-curator-1225. Quotes and premises are in the
  findings ledger, /mnt/Emulators/.claude/Scratchpad/MAME_Curator/
  close-findings-2026-11-11/ledger.json (not in the repo).
  - RR-08-7 [LOW] fe/App.tsx:94: The list of pages is kept by hand three times: here, AppShell's `PRIMARY`/`MORE` (AppShell.tsx:45-56) and `<Routes>` (631-657). Fix: one shared page table that all three read.
  - RR-07-3 (+RR-10-10) [MEDIUM] fe/api/schemas.ts:217-224: The six theme names are kept by hand in five places: Fix: build `THEME_ORDER` from `ThemeNameSchema.options`.
  - RR-07-1 [HIGH] fe/api/types.ts:390-397: Someone adding a badge value on the server would trust this comment. Fix: say the gate checks interface field names only, so value lists in `type` unions and `z.enum`s are kept in step by hand.
  - RL-38 [LEAD] fe/api/types.ts:4-5: nothing ties the zod schemas to the interfaces except call sites that pass an explicit generic. `useApi.ts:21`, `useUpdates.ts:53/63/83/95` and `SetupWizard.tsx:50` infer `T` from the schema. So a field added to an interface (which the check forces) but not to the `.strict()` schema compiles there and fails at runtime with `response_shape_invalid`. I compared the pairs by eye and found no mismatch today.
  - RR-08-5 [MEDIUM] fe/components/CmdKPalette.tsx:13-15: One set of section names is kept by hand in four places: Fix: build the type from `SECTION_ORDER` declared `as const`.
  - RL-37 [LEAD] fe/lib/apiErrorToast.ts:96-97: `strings.errors.byCode` is cast `as Record<string, string>` (strings_internal.ts:937), so `keyof typeof …byCode` is just `string` and `friendly` is typed `string` although it can be `undefined`. Line 99 relies on `copy_names_unknown` being present, with no check.
  - RR-09-9 [LOW] fe/pages/SettingsPage.tsx:410: This is a third hand-kept list of the "cards per row" values, beside `CARDS_PER_ROW_VALUES` (line 50) and the `CardsPerRowHint` type. Fix: cast to `CardsPerRowHint` instead.
  - RR-09-6 [LOW] fe/pages/useLibraryController.ts:184-190 (`handleTileSelect`, higher in the same file since 2026-11-21): When a tile is switched off, this resets the tile's own fields from a second hand-kept list. Fix: one exported list of the fields a tile owns, used by both.
  - RR-07-14 [LOW] fe/strings_guide_settings.ts:5: This is a separate copy of `UiConfig.cart_clear_on_copy`. Fix: use `UiConfig["cart_clear_on_copy"]` here and build the value arrays from the schema's options.
  - RR-04-4 [MEDIUM] api/schemas_copy.py:57: The nine job-event names are kept by hand in three places, which currently match: Fix: add a comment at each copy naming the other two (or generate the lists from one source).
  Shipped 2026-11-30 in e27f2db. All ten findings fixed. The lists come
  from one source each: components/layout/pages.ts, and each schema's
  options. Two new checks guard drift: api/schemaParity.ts (tsc) ties each
  zod schema to its type, and tests/api/test_mame_curator_1251_value_lists.py
  compares each z.enum with the server's list. RR-04-4's remedy was
  comments; the test replaces them.
  **Layman:** The same list of choices is written in two places and the copies have drifted.
  Kind: review-fix.
  Source: review-code + review-readability 2026-11-11 (tree 401db7a).

- ✅ [mame-curator-1252] **The serve-signal test failed once when the machine was busy.**
  tests/cli/test_fp28_serve_signal.py::test_serve_returns_130_on_keyboard_interrupt
  failed once on 2026-11-11 with "server did not bind to port within
  deadline" during a full pytest run at load average 26. It passed alone
  straight after. Same shape as mame-curator-1134 (Vitest under load).
  Next step: measure how long the bind takes under load and widen the
  deadline, or wait on the port instead of a fixed time.
  **Layman:** One test that starts the app sometimes gives up waiting when the computer is busy; it passes when run again.
  Kind: test.
  Source: close-findings 2026-11-11 (mame-curator-1225 sweep).

- ✅ [mame-curator-1253] **npm reports 18 advisories in the frontend's packages, one critical.**
  CI run 43093557266's npm ci printed: 18 vulnerabilities (13 moderate,
  4 high, 1 critical). Not yet read: which packages, whether they reach
  the shipped dist/ or only dev tools, and which have a fixed version.
  Next step: npm audit in frontend/, then check-dependencies. The same
  log warns that msw's postinstall did not run (npm install-scripts not
  approved). mame-curator-1224 stops CI's npm ci from printing the audit.
  Shipped 2026-11-15: npm update within package.json's ranges took npm
  audit from 17 (1 critical, 4 high, 12 moderate) to 7 moderate. Fixed
  in shipped code: dompurify 3.4.18 (the critical), zod 4.6.7. Fixed in
  dev tools: vite 8.3.8, vitest 5.1.0, undici, source-map-js, eslint.
  @tanstack/react-virtual 3.14.26 measures by clientHeight, so four
  tests fake that size too. The 7 left and the major bumps:
  mame-curator-1256.
  **Layman:** Some add-on packages the screens are built with have known security problems to look at.
  Kind: security.
  Source: ci-run-43093557266-2026-11-11.
  Lanes: frontend.

- ✅ [mame-curator-1254] **The listxml banner sends the user to Settings, which has no listxml field.**
  ListxmlBanner's link goes to /settings, and its body says "Configure
  the listxml path in Settings". SettingsPage's Paths tab has no PathRow
  for paths.listxml (AppConfig has the key), and a search of
  frontend/src/components/settings found none. Today the only way in is
  editing config.yaml. Found while rewriting design.md for
  mame-curator-1173.
  Shipped 2026-11-15 in b999d6c: Settings → Paths has a "MAME listxml
  file" row (empty saves null) with a note that a new file is read at
  the next start; the banner's button opens /settings?tab=paths.
  Re-reading on save: mame-curator-1257.
  **Layman:** The Library says to set a file in Settings, but Settings has no place to set it.
  Kind: ux.
  Source: build-mame-curator-1173-2026-11-12.
  Lanes: frontend.

- ✅ [mame-curator-1255] **media/sources.py is 5 lines under the hard size cap.**
  Measured 495 lines after mame-curator-1140; the cap is 500. Moving
  WikipediaImageSource to its own file, as MobyGames and the local
  folders already are, would make room. Do it before the next change
  there; mame-curator-1143 (remembering a missing picture) may touch it.
  Shipped 2026-11-15 in 8e315ea: WikipediaImageSource moved to
  media/wikipedia_image.py; sources.py measured 388 lines after. No
  behaviour change, so no CHANGELOG line.
  **Layman:** One code file is nearly too big under the project's own limit.
  Kind: refactor.
  Source: build-mame-curator-1140-2026-11-12.
  Lanes: media.

- 📋 [mame-curator-1256] **Move the frontend's packages past five major versions, and clear the lint tool's last advisory.**
  npm outdated on 2026-11-15 listed majors beyond package.json's ranges:
  framer-motion 13 → 14, jsdom 30 → 31, msw 2 → 3, typescript 6 → 7,
  @types/node 24 → 26. Each needs its release notes read and its call
  sites checked. npm audit then still listed 7 moderate advisories, all one
  chain: typescript-eslint 8.72.2 (the newest) pulls minimatch 10.2.6
  (GHSA range 7.0.0 - 11.0.0). A lint-time tool only; nothing ships in
  dist/. Recheck when typescript-eslint moves to minimatch 11.
  Checked 2026-12-23: typescript-eslint 8.77.0 supports TypeScript below
  6.1.0, so TypeScript stays on 6.0. Its minimatch is now ^11.0.1, which
  closes the advisory. framer-motion is at 15, jsdom 31, msw 3. @types/node
  stays on 24, the Node version in use.
  **Layman:** Some of the tools the screens are built with have bigger new versions, which need more care than a routine update.
  Kind: chore.
  Source: build-mame-curator-1253-2026-11-15.
  Lanes: frontend.

- ✅ [mame-curator-1257] **A new listxml path saved in Settings takes effect only at the next start.**
  Found building mame-curator-1254. The config save calls replace_world,
  which keeps the old cloneof_map, bios_chain and chd_required;
  build_world reads paths.listxml at start-up only (retry_setup also
  rebuilds, but only while setup is unfinished). Settings now says a new
  file is read at the next start. Recommended: re-read the listxml off
  the event loop when paths.listxml changes, as retry_setup does, and
  drop the hint. The same holds for the five reference INIs.
  **Layman:** After you choose the MAME listxml file in Settings, the app has to be restarted before it groups versions of a game together.
  Kind: enhancement.
  Source: build-mame-curator-1254-2026-11-15.
  Lanes: api, frontend.

- ✅ [mame-curator-1258] **A commit made in a git worktree runs no pre-commit checks.**
  core.hooksPath is the relative path .git/hooks. In a linked worktree
  .git is a file, so the path resolves to nothing and git runs no
  pre-commit hook, silently. Seen 2026-11-15: the 1254 commit in
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/wt-1254 ran none;
  running pre-commit by hand then failed test_ds05_file_size_caps.
  Fix: an absolute hooksPath, or $(git rev-parse --git-common-dir)/hooks.
  Check whether the machine-wide hook installer sets it.
  f4019bd: absolute core.hooksPath; setup line fixed
  **Layman:** Work done in a side copy of the project skipped the automatic checks, which caught a real problem when run by hand.
  Kind: chore.
  Source: build-mame-curator-1254-2026-11-15.
  Lanes: tooling.

- ✅ [mame-curator-1262] **Show which MAME version wrote the listxml, so a mismatch is easy to spot.**
  ADR-0003 (Consequences, the "valid but wrong listxml" mitigation) says
  the wizard shows the MAME build from the listxml header so the user can
  spot a mismatch. mame-curator-1237 made `parse_listxml` read `build`
  into `ListxmlFacts.build` and log it at INFO. Not done there: nothing
  puts it on a screen. Queued because it needs an API field and a place
  in the wizard and Settings, which is screen design, not a parser fix.
  Shipped 2026-11-30 in e2c3e51. Settings → Paths shows "Written by MAME
  <build>." under the listxml field, from GET /api/setup/check's new
  listxml_build. Not the wizard, which ADR-0003 named: the wizard never
  asks for a listxml, so the version shows where the file is chosen.
  **Layman:** The app reads the MAME version from the listxml file but does not show it to you yet.
  Kind: enhancement.
  Source: close-findings mame-curator-1237 CR-01-2, 2026-11-18.
  Lanes: frontend, api.

- ✅ [mame-curator-1263] **Clear the lint warning on the folder list's windowed rows.**
  npm run lint on 2026-11-18 (tree 1ed8a3e) warned once:
  frontend/src/components/settings/FsEntryList.tsx, WindowedRows,
  react-hooks/incompatible-library: TanStack Virtual's useVirtualizer
  returns functions the React Compiler cannot memoise, so it skips the
  component. LibraryGrid.tsx calls useVirtualizer too and draws no
  warning; find out why first. Then either opt the component out of
  the compiler with a reason, or restructure, and show the folder
  list still redraws as it scrolls.
  Shipped 2026-12-07 in 5354fc2: FsEntryList added to the eslint
  exemption LibraryGrid already had (allowlist-002); lint 1 warning → 0.
  **Layman:** A checking tool warns that one part of the folder picker may show out-of-date rows; settle it so the warning goes.
  Kind: fix.
  Source: gate-run-mame-curator-1234-2026-11-18.
  Lanes: frontend.

- ✅ [mame-curator-1264] **Cut the frontend test suite's time spent rebuilding its test page.**
  npx vitest run on 2026-11-18 (tree 1ed8a3e) reported: jsdom was
  created 103 times, 124.78s total, 33% of tracked time. Vitest
  suggests pool: 'vmThreads' (keeps per-file isolation) or
  isolate: false in frontend/vitest.config.ts. Measure the suite's
  time before and after, and check no test starts depending on
  another's leftovers (localStorage, msw handlers, module mocks).
  Shipped 2026-12-07 in f8077aa: pool vmThreads, with web stream globals
  for MSW and the suite's TZ fixed to Pacific/Auckland. Quiet-slot A/B:
  forks 31.2s/33.7s, vmThreads 13.4s/13.2s; 991 passed.
  **Layman:** The screen tests spend about a third of their time setting up a fake browser over and over; set it up less often so checks finish sooner.
  Kind: perf.
  Source: gate-run-mame-curator-1234-2026-11-18.
  Lanes: frontend.

- ✅ [mame-curator-1265] **Silence the "not wrapped in act(...)" warnings the Vitest run prints.**
  The push gate of 2026-11-21 (9640254) printed "An update to X inside a
  test was not wrapped in act(...)" from these test files:
  LibraryGrid_keyboard, LibraryGrid_loadMore, LibraryPage_loadMore,
  LibraryPage_simpleBehaviour, SimpleLibraryBar, NotesEditor, AppShell,
  DownloadPackModal, FsBrowser, SnapshotsTab, useConfig, useCopySession,
  errorToastLifetime. Most name LibraryGrid, where the virtualizer and the
  focus effect update after a test's last await; Toaster and TestComponent
  name the rest. All tests pass. Fix: find each late update and await it
  (findBy / waitFor), or end the test once it settles.
  Shipped 2026-12-06 (c7247ae): direct .focus()/.blur() calls and late
  waits now run inside act(); a full Vitest run printed 0 act warnings
  (was 49).
  **Layman:** The test run prints React warnings that some screen updates landed after a test stopped watching; they hide real problems in the output.
  Kind: test.
  Source: gate-run-mame-curator-1234-2026-11-21.

- ✅ [mame-curator-1266] **Stop bandit reading words in nosec reasons as test ids.**
  `bandit -c pyproject.toml -r src` prints "Test in comment: no / shell /
  INV / 13 is not a test name or id, ignoring" (2026-11-26). The cause is
  the `# nosec B404 — ...` reason text on the `import subprocess` lines of
  api/routes/updates.py, api/routes/games.py and updates/app.py: bandit
  reads words after the id as more ids. It exits 0. Fix: keep the id list
  in the nosec comment and move the reason to a comment of its own, or
  separate it the way bandit's docs allow, then confirm the warnings stop.
  **Layman:** The security scanner prints confusing warnings because of how three explanatory comments are worded.
  Kind: chore.
  Source: gate-run-mame-curator-1238-2026-11-26.

- ✅ [mame-curator-1267] **Replace the stale line numbers in test_fp28_validate_paths_retroarch.py's docstring.**
  The module docstring cites `api/routes/config.py:60-83` and
  `api/routes/games.py:275`; both moved long ago (found in the
  mame-curator-1238 sweep, 2026-11-26). Fix: name `_validate_paths` and
  `games.launch_game` instead.
  Shipped 2026-11-30 in 05a9f16: the docstring names _validate_paths and
  launch_game.
  **Layman:** A test's description points at code by line numbers that are no longer right.
  Kind: doc-fix.
  Source: close-findings-sweep-mame-curator-1238-2026-11-26.

- ✅ [mame-curator-1268] **Clear the two websockets deprecation warnings uvicorn's import prints in the test run.**
  Seen 2026-11-26 in tests/cli/test_serve_startup_failure.py::
  test_a_bug_in_the_lifespan_still_shows_its_traceback:
  - websockets/legacy/__init__.py: "websockets.legacy is deprecated"
  - uvicorn/protocols/websockets/websockets_impl.py:
    "websockets.server.WebSocketServerProtocol is deprecated"
  Both come from uvicorn loading its legacy websockets backend. Options:
  set uvicorn's ws="websockets-sansio" (or "none": no route or frontend
  code uses websockets), or wait for uvicorn to drop the legacy import.
  `_selftest.py` checks the websockets package imports, for the desktop
  bundles; keep that in step with whichever option is taken.
  **Layman:** Two upstream "this will be removed" notices show up in the test output; switch the server off the old code path they warn about.
  Kind: chore.
  Source: gate-warning 2026-11-26 (mame-curator-1239 test run).

- ✅ [mame-curator-1269] **Stop the concurrent-activity test forking from a multi-threaded process.**
  Seen 2026-11-26 in the pre-push pytest run, twice, from
  tests/copy/test_fp25_activity_concurrent.py::
  test_fp25_e_concurrent_appenders_never_interleave:
  "DeprecationWarning: This process is multi-threaded, use of fork()
  may lead to deadlocks in the child" (multiprocessing/popen_fork.py).
  Likely fix: start the appender processes with a "spawn" or
  "forkserver" multiprocessing context, so the test cannot deadlock
  when pytest has other threads running.
  **Layman:** A test that checks two writers never garble the activity log uses an unsafe way to start its helpers; switch it to the safe one.
  Kind: test.
  Source: gate-warning 2026-11-26 (mame-curator-1239 push).

- ✅ [mame-curator-1270] **Refuse a repeated name in region_priority and media.sources.**
  Neither `FilterConfig.region_priority` (filter/config.py) nor
  `MediaConfig.sources` (api/schemas.py) refuses a repeated name.
  `ArrowReorderList` keys its rows by name, so a repeat gives two rows one
  React key: focus and reordering go wrong on the Picker or Media tab. The
  Media tab's toggle adds a name only when absent; a hand-edited
  config.yaml has no such guard. Fix: a validator on each that refuses a
  repeat, or drops it with a warning; decide which against
  versioning-overrides (a config that loaded before must still load).
  Shipped 2026-11-30 in dd4a046: a repeat is dropped after its first
  place with a warning, not refused, so a config that loaded before still
  loads (versioning-overrides). One helper, filter.config.drop_repeats.
  **Layman:** A region or picture source written twice in config.yaml is not caught, and the Settings reorder list then misbehaves.
  Kind: fix.
  Source: mame-curator-1242 RR-11-2 premise check 2026-11-26.
  Lanes: filter, api, frontend.

- ✅ [mame-curator-1271] **Fix the dead paths, symbol and quote in the P14 review-state spec.**
  `python3 ~/.claude/tools/check-doc.py docs/specs/P14-review-state.md`
  reports eight dead references: `data/state.yaml` twice,
  `tests/copy/test_types.py`, `tests/api/test_games_routes.py`,
  `tests/contract/test_review_state_parity.py`,
  `frontend/tests/e2e/review-state.spec.ts`, the symbol
  `test_replace_world_review_state_param_passes_through_field`, and a
  quote not in GameCard.test.tsx. Point each at what exists now, or say
  it is a runtime path.
  Shipped 2026-11-30 in 05a9f16. All twelve dead references fixed; the
  round-trip test the spec named is now written (test_full_round_trip),
  and the e2e test and rebuild script are said to be planned and
  unwritten.
  **Layman:** The review-state design note points at some files and tests that have moved or been renamed.
  Kind: doc-fix.
  Source: mame-curator-1244 sweep 2026-11-30.
  Lanes: docs.

- ✅ [mame-curator-1272] **Give the last few tests their own reply for requests a busy machine lets out early.**
  A full Vitest run on a loaded machine (2026-11-30) printed MSW "intercepted a
  request without a matching request handler" for GET /api/fs/home, GET
  /api/fs/list?path=/mnt/dest and GET /api/help/index, once each, in the
  GuidePage, App_route_failures and App_page_file_lost tests. The suite
  still passed. mame-curator-1249 gave the frequent ones (allowed-roots,
  roots, snapshots, validate) default replies in src/test/handlers.ts; these
  three need a reply in their own tests, or a default there.
  Shipped 2026-12-06 (c7247ae): src/test/handlers.ts answers
  /api/fs/home, /api/fs/list and /api/help/index by default; 0 MSW
  unhandled-request lines in a full run (was 3).
  **Layman:** A few tests print "no handler for this request" warnings when the computer is busy.
  Kind: test.
  Source: gate-warning 2026-11-30 (mame-curator-1249 full Vitest run under load).
  Lanes: frontend.

- ✅ [mame-curator-1273] **Fix the two serious findings and two safety limits from the 2026-11-30 code review.**
  Group `fix-now` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-05-1 [HIGH] api/routes/games.py:395: explanation recomputes over the whole family incl. Phase-A-dropped versions instead of contested_groups' survivors
  - RC30-10-1 [HIGH] components/settings/MediaTab.tsx:43: media-source readiness not refreshed after a sources PATCH; toggled source vanishes or shows twice
  - RC30-01-4 [MEDIUM] copy/playlist.py:99: security: a limit/check can be bypassed (details in the ledger)
  - RC30-04-1 [MEDIUM] media/cache.py:66: security: a limit/check can be bypassed (details in the ledger)
  Shipped 2026-11-30 in 741c8ab, 4e1d95c, 0f4db8f and a45520e. All four
  findings fixed, each with a test seen red first and each part of each
  fix mutated red. copy/spec.md and media/spec.md amended to name the new
  refusals. The other 68 findings are queued under 1274-1284.
  **Layman:** The game explanation and the picture-source list show wrong results, and two safety limits can be got round.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend, frontend.

- ✅ [mame-curator-1274] **Fix the copy run's ordering and clear-out findings from the 2026-11-30 code review.**
  Group `copy-run` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  User ruling 2026-11-30 on RC30-01-5: change the code, not the spec. The OVERWRITE clear-out spares the destination zip of any planned winner or BIOS that FAILED or was SKIPPED_MISSING_SOURCE.
  - RC30-01-1 [MEDIUM] copy/runner.py:137: cancel read twice; cancel during clear-out leaves old playlist pointing at recycled zips
  - RC30-01-2 [MEDIUM] copy/runner.py:135: recycle runs before write_lpl; playlist write failure leaves dangling entries
  - RC30-01-3 [MEDIUM] copy/runner.py:233: REPLACE_AND_RECYCLE moves old zip mid-run; a later cancel never updates the playlist
  - RC30-01-5 [MEDIUM] copy/run_recycle.py:50: OVERWRITE clear-out recycles dest copy of failed/missing-source item, incl. needed BIOS
  - RC30-01-9 [LOW] copy/controller.py:67: second cancel overwrites recycle_partial
  - RC30-01-10 [LOW] copy/runner.py:120: duplicate winners not deduplicated; report lists not disjoint, duplicate playlist entries
  - RC30-01-11 [LOW] copy/run_recycle.py:81: doc side: completeness invariant does not exempt CANCELLED reports
  Resolved 2026-11-30, all seven fixed. The run's ending is decided by one
  cancel read after the last file; a run not cancelled writes the playlist
  first, then the OVERWRITE clear-out and the REPLACE_AND_RECYCLE moves
  (RC30-01-1, -2, -3). A cancelled run moves no old file and reports no
  overwritten entries. The clear-out spares every planned file's zip
  (RC30-01-5, per the user's ruling). A recycle request survives a later
  cancel (RC30-01-9). CopyPlan drops a repeated winner (RC30-01-10).
  copy/spec.md amended, cancelled reports included (RC30-01-11). Tests:
  tests/copy/test_mame_curator_1274_copy_run_order.py. The sweep found a
  neighbouring older defect, filed as mame-curator-1285.
  **Layman:** Make a copy that is cancelled or fails part-way leave the playlist and your games in a safe state.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend.

- ✅ [mame-curator-1275] **Fix the copy code's edge-case findings from the 2026-11-30 code review.**
  Group `copy-edges` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-01-6 [LOW] copy/preflight.py:73: preflight can raise raw OSError despite never-raises contract
  - RC30-01-7 [LOW] copy/run_recycle.py:49: glob *.zip case-sensitivity differs by OS; .ZIP files survive clear-out on Linux/macOS
  - RC30-01-8 [LOW] copy/recyclebin.py:314: cross-drive recycle has no free-space check on data drive
  - RC30-01-12 [LOW] copy/playlist.py:55: doc side: spec write_lpl signature omits kept/base
  - RC30-01-13 [LOW] copy/run_recycle.py:29: DAT/filesystem names logged unquoted (control-char log injection)
  - RC30-01-14 [LOW] copy/preflight.py:104: free_space_gap 0 conflates unknown with no shortfall
  Resolved 2026-11-30, all six fixed. preflight never raises: existence
  checks use os.path (Path.exists raises EACCES before Python 3.14) and a
  failed idempotency stat counts as not copied (RC30-01-6). The clear-out
  globs .zip in any case (RC30-01-7) and, per the user's ruling, is skipped
  with a warning when the recycle bin is on another drive without room
  (RC30-01-8). copy/spec.md's write_lpl signature gains kept/base
  (RC30-01-12). Names in two log lines are logged with repr (RC30-01-13).
  free_space_gap_bytes is None when not measured, measured from the
  nearest existing folder; the guide's Check says so and still offers
  Start, per the user's ruling (RC30-01-14). Tests:
  tests/copy/test_mame_curator_1275_copy_edges.py, GuidePage_steps.
  **Layman:** Small copy faults: upper-case .ZIP names, a missing free-space check, and error handling.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend.

- ✅ [mame-curator-1276] **Fix the file-saving helper findings from the 2026-11-30 code review.**
  Group `atomic` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-02-1 [MEDIUM] _atomic.py:45: fsync errors (EIO/ENOSPC) suppressed, then rename replaces good file
  - RC30-02-2 [MEDIUM] _atomic.py:53: no retry for transient Windows access-denied on os.replace
  - RC30-02-3 [LOW] _atomic.py:26: resolve() raises RuntimeError on symlink loop under 3.12; callers catch only OSError
  - RC30-02-4 [LOW] _http.py:49: byte cap has no overall time deadline; slow-drip body holds request open
  - RC30-02-5 [LOW] _atomic.py:4: docstring 'the one deliberate exception' is false; downloads and media cache also tmp+rename
  - RC30-04-7 [LOW] media/mobygames.py:301: MobyGames JSON cache write is not atomic
  2026-12-03, close-findings: all six fixed, each with a test seen red
  (tests/test_mame_curator_1276_atomic.py). RC30-02-1: _atomic.fsync_file
  tolerates only "not supported" (shared with copy/executor). RC30-02-2:
  _atomic._replace retries on Windows. RC30-02-3: _resolve maps 3.12's
  RuntimeError to OSError(ELOOP). RC30-02-4: stream_capped(deadline_s) via
  asyncio.timeout; the media download passes 120 s, downloads.py none
  (large files on slow links; httpx's read timeout bounds a full stall).
  RC30-02-5: docstring corrected. RC30-04-7: atomic MobyGames cache write.
  Sweep left: 1278 annotated (MobyGames' own read loop), 1287 filed
  (streaming writers' Windows retry).
  **Layman:** Make saving a file never replace a good copy with a damaged one, and cope with Windows file locks.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend.

- ✅ [mame-curator-1277] **Fix the app-update and rollback findings from the 2026-11-30 code review.**
  Group `updates` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  User ruling 2026-11-30 on RC30-10-2: Roll back gets a confirmation dialog. Fix docs/design.md § 6.7 ("one click") to match § 8 and coding-standards § 4.
  - RC30-03-1 [MEDIUM] updates/app.py:300: rollback hard-resets to previous_commit without checking HEAD still equals recorded to_commit
  - RC30-03-2 [MEDIUM] api/routes/updates.py:254: update record written only after merge and sync; interrupted update leaves no or stale rollback record
  - RC30-03-3 [MEDIUM] api/routes/updates.py:257: second or no-op apply overwrites previous_commit, losing the rollback point
  - RC30-03-4 [LOW] api/routes/updates.py:229: record-write failure swallowed; caller not told rollback is unavailable
  - RC30-03-5 [LOW] api/routes/updates_ini.py:191: INI apply activity write raises after world swap, diverging from _keep_record
  - RC30-03-6 [LOW] api/routes/updates_ini.py:185: failure after _replace_all leaves new INIs on disk without put-back
  - RC30-03-7 [LOW] updates/app.py:359: OSError while hashing escapes as 500 and leaves .partial behind
  - RC30-03-8 [LOW] api/routes/updates.py:147: dev check runs git fetch outside update_lock
  - RC30-03-9 [LOW] downloads.py:170: 408/429 treated as permanent 4xx, no retry
  - RC30-10-2 [MEDIUM] components/settings/UpdatesTab.tsx:140: app rollback runs with no AlertDialog confirmation, contrary to design §8
  - RC30-10-3 [MEDIUM] components/settings/UpdatesTab.tsx:126: Releases link missing on check failure, update_no_asset and update_unverifiable (1010 §6)
  - RC30-03-10 [LOW] updates/spec.md:126: doc-side: downloaded field meaning contradicts spec edge case and code
  - RC30-03-11 [LOW] updates/spec.md:19: doc-side: 'Both operations' and layering lines out of date
  Shipped 2026-12-03. All 13 findings fixed, each with a test seen red
  then green and each fix part mutation-checked. The 1010 spec gains
  INV-14 (way back recorded before the merge), INV-15 (rollback refuses
  a moved HEAD) and INV-16 (no-op apply refused); api/spec.md,
  updates/spec.md, design.md 6.7 and the help page match.
  **Layman:** Make updating and rolling back the app safe if interrupted, and ask before a rollback.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend, frontend.

- ✅ [mame-curator-1278] **Fix the picture-lookup findings from the 2026-11-30 code review.**
  Group `media` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-04-2 [MEDIUM] media/mobygames.py:372: non-iterable platforms/covers raises TypeError that escapes the chain as a 500
  - RC30-04-3 [LOW] media/wikipedia_titles.py:26: quote() leaves '/' in Wikipedia REST title, so slash titles 404
  - RC30-04-4 [LOW] media/cache_text.py:110: unguarded unlink lets OSError 500 the never-500 wiki route
  - RC30-04-5 [LOW] media/candidates.py:175: OSError from vanished local file aborts list_candidates (also resolve.py:123, cache.py:138)
  - RC30-04-6 [LOW] media/resolve.py:122: file:// to path drops netloc, so Windows UNC local folders always miss
  - RC30-04-8 [LOW] media/sources.py:282: doc-side: 1146 spec says limited prepare spends a token on cached lookup; false since 1235
  - RC30-04-9 [LOW] media/cache_text.py:26: doc-side: media/spec.md stale on _http import, scheme-guard copy, file:// edge case
  2026-12-03, found by mame-curator-1276's sweep: MobyGamesSource._read_capped
  (media/mobygames.py) reads its reply in its own loop with a byte cap but
  no overall time limit, so a slow-drip reply can hold the lookup open.
  1276 gave stream_capped a deadline_s (asyncio.timeout) and the shared
  picture/text download a 120 s limit; apply the same here.
  Shipped 2026-12-03 in b074556: all seven findings fixed, plus the
  _read_capped time limit from 1276's sweep. Locked by
  tests/media/test_mame_curator_1278_review_fixes.py.
  **Layman:** Stop odd data from picture sources crashing a lookup, and find pictures on Windows network shares.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend.

- ✅ [mame-curator-1279] **Fix the web-service and spec-wording findings from the 2026-11-30 code review.**
  Group `api-docs` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-05-2 [LOW] api/routes/stubs.py:50: module-level _last_probe cache has no test reset hook (coding-standards §3)
  - RC30-05-3 [LOW] docs/specs/P14-review-state.md:397: doc-side: says /api/games order is alphabetical by short_name and default_sort unread; code orders by ui.default_sort
  - RC30-05-4 [LOW] api/spec.md:718: doc-side: calls routes/stubs.py 'wizard-check stubs'; module says nothing in it is a stub
  Shipped 2026-12-03 in 30eff0e: all three findings fixed. The probe
  cache's reset hook is locked by test_probe_cache_has_a_reset_hook.
  **Layman:** Bring two specs into line with the web service, and let tests reset a cached check.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: backend.

- ✅ [mame-curator-1280] **Fix the screen-frame findings from the 2026-11-30 code review.**
  Group `shell` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-06-1 [MEDIUM] components/layout/ErrorBoundary.tsx:46: route boundary Retry cannot recover a React.lazy chunk-load failure; no reload offered
  - RC30-06-2 [LOW] App.tsx:604: Toaster and UpdateStartupToast sit outside any ErrorBoundary despite comments claiming coverage
  - RC30-06-3 [LOW] App.tsx:130: Sonner theme falls back to system while ThemeProvider falls back to dark
  - RC30-06-4 [LOW] docs/specs/P06-frontend-mvp.md: P06 CmdKPalette sources, routes.tsx and route table are stale against code (doc-side)
  Shipped 2026-12-03 in f498eca: all four findings fixed. Locked by
  App_shell_toasts, App_page_file_lost_panel and ErrorBoundary tests.
  **Layman:** Let a page that failed to load be reloaded, and keep the theme consistent.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: frontend.

- ✅ [mame-curator-1281] **Fix the settings-save and cart-storage findings from the 2026-11-30 code review.**
  Group `data` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-07-1 [MEDIUM] api/schemas.ts:439: Notes max(4096) counts UTF-16 units, server counts code points; valid notes fail to load or save
  - RC30-07-2 [MEDIUM] hooks/useConfig.ts:93: config PATCH mutations unserialised; reordered requests or replies lose or show stale settings
  - RC30-07-3 [LOW] hooks/useReviewState.ts:84: review-state mutations unserialised; same-game marks can land out of order
  - RC30-07-4 [LOW] hooks/useCart.ts:87: shared localStorage key makes multi-tab carts overwrite each other despite 'per-tab independent'
  - RC30-07-5 [LOW] hooks/useCart.ts:82: P15 §4.1 describes addedAt and useEffect persistence the code does not have (doc side)
  Fixed in ff6a718: config saves and review-state marks now go one at a
  time (TanStack mutation scope; marks reload after the last change),
  and the cart follows other tabs through the storage event (07-2, 07-3,
  07-4). Dismissed: 07-1, a review false positive (zod 4.6.7 counts code
  points, as the server does; logged, test locks it); 07-5, P15 is a
  frozen shipped design record and the hook's comment now describes the
  shared cart.
  **Layman:** Make quick settings changes save in order, and stop long notes failing to save.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: frontend.

- ✅ [mame-curator-1282] **Fix the Library copy-flow findings from the 2026-11-30 code review.**
  Group `lib-copy` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-08-1 [MEDIUM] pages/useLibraryCopy.ts:105: copy-end cart.clear() wipes games added during the copy
  - RC30-08-2 [MEDIUM] pages/useCopyWindow.ts:12: copy failing while window hidden gives no notice
  - RC30-08-3 [LOW] pages/useLibraryCopy.ts:40: dry run skips the validate step Copy uses; stale name fails whole dry run
  - RC30-08-4 [LOW] pages/useVersionChoice.ts:54: choosing the added-as version sets a self-referencing variant badge
  - RC30-08-5 [LOW] pages/useCopyWindow.ts:15: dismissing a lost copy unlocks Copy while old job may run
  - RC30-08-6 [LOW] lib/apiErrorToast.ts:103: dedup map keyed on free-text detail grows unbounded, comment claims closed set
  Fixed in 6c09e50: a copy's end takes out only the cart entries it sent
  (08-1); a hidden copy window shows again when the copy ends (08-2);
  dry run checks names as Copy does (08-3); choosing back an entry's own
  version clears its badge (08-4); closing a lost copy asks the server
  again and takes up one still running (08-5); the error-toast memory
  drops entries past its window (08-6).
  **Layman:** Keep games added to the cart during a copy, and say when a hidden copy failed.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: frontend.

- ✅ [mame-curator-1283] **Fix the Library browsing and year-range findings from the 2026-11-30 code review.**
  Group `lib-browse` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  User ruling 2026-11-30 on RC30-09-5: the slider's untouched upper end means no limit, and a saved session stores it as open, not as the current year.
  - RC30-09-1 [MEDIUM] components/library/useLibraryGridKeys.ts:77: pending walkthrough advance pulls focus/scroll into grid after user left by mouse
  - RC30-09-2 [LOW] components/library/LibraryGamesState.tsx:21: next-page fetch failure replaces all loaded cards with error panel
  - RC30-09-3 [LOW] components/alternatives/WinnerDetails.tsx:32: explanation query error and loading render nothing
  - RC30-09-4 [LOW] components/library/LibrarySearchBox.tsx:35: Clear filters can leave unsent draft in box; stale `sent` blocks sync
  - RC30-09-5 [LOW] lib/yearRange.ts:32: session saves untouched upper edge as current year, hiding later-year games
  - RC30-09-6 [LOW] components/library/useLibraryGridKeys.ts:89: design.md keyboard section says j/k/o/Enter unwired; code wires them (doc wrong)
  - RC30-10-4 [LOW] components/settings/YearRangeEditor.tsx:47: unparsable number input reads as empty and silently disables the year filter
  - RC30-10-5 [LOW] components/settings/YearRangeEditor.tsx:101: user-facing strings hardcoded outside strings module (YearRangeEditor, ArrowReorderList)
  Fixed in 1fec744 and 7a298ff: a walkthrough page landing no longer
  pulls focus back (09-1); a failed next page keeps loaded games (09-2);
  "Why was this picked?" says loading and failure (09-3); Clear filters
  empties unsent search text (09-4); design.md's keyboard section points
  to Help (09-6); unreadable year-box text no longer turns the filter
  off (10-4); year-field and reorder words moved to strings (10-5). 09-5
  per the user's 2026-11-30 ruling: a session's year range may leave an
  end open (filter spec amended), and the Library saves an end at its
  slider edge as open.
  **Layman:** Stop focus jumping, keep loaded games on a page error, and make an untouched year end mean no limit.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: frontend.

- ✅ [mame-curator-1284] **Fix the setup-wizard findings from the 2026-11-30 code review.**
  Group `guide` of the 2026-11-30 review-code run.
  Quotes, premises and suggested fixes are in the lane files at
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-11-30/
  and the ledger close-findings-2026-11-30/ledger.json beside it (not in the repo).
  - RC30-11-1 [MEDIUM] components/guide/steps/SetupWizard.tsx:122: repeat-press refetch runs after mutation settles, so Back/exit/action are live and not busy for up to 30s
  - RC30-11-2 [LOW] components/guide/steps/SetupWizard.tsx:142: Back offered during dat-check; late result shows alert and moves focus on step 1
  - RC30-11-3 [LOW] components/guide/steps/WhereStep.tsx:46: doc-side: specs 1144 §4.4 and 1145 §4.3 describe a ...config.paths spread the code deliberately omits
  Fixed 2026-12-04 in 61349f0. RC30-11-1: a local refreshing flag keeps
  the wizard busy through a repeat press's refetch. RC30-11-2: Back is
  hidden while step 2's dat-check runs. RC30-11-3: specs 1145 §4.3 and
  1144 §4.4 now describe the changed-keys-only PATCH body. Two new
  GuidePage_setup tests, both red before the fix.
  **Layman:** Keep the setup wizard's buttons busy while a check runs.
  Kind: review-fix.
  Source: review-code 2026-11-30 (range 0f014e9^..7756281).
  Lanes: frontend.

- ✅ [mame-curator-1285] **Stop a cancel's partial recycle removing a zip the old playlist still names.**
  Found next door while sweeping mame-curator-1274; it predates that fix.
  copy/run_recycle.py recycle_partial_copy recycles every SUCCEEDED
  outcome. A SUCCEEDED copy can have replaced an older, different zip of
  the same name already at the destination (copy_one overwrites it when
  the idempotency test fails). A cancelled run writes no playlist, so the
  old playlist still names that zip, which is now in the recycle bin.
  Not fixed in 1274: it needs a decision. The old version is already
  gone once copy_one replaced it, so the choices are to keep such a file
  on a recycle_partial cancel, or to drop its entry from the old playlist.
  2026-12-05: shipped in e07e192 plus a review fix. User decision
  2026-12-05: keep such a file on a recycle_partial cancel.
  **Layman:** Cancelling a copy and asking to remove what it copied can still take away a game the old playlist lists.
  Kind: review-fix.
  Source: close-findings sweep of mame-curator-1274, 2026-11-30.
  Lanes: backend.

- ✅ [mame-curator-1287] **Give the copy, downloads and media cache the Windows retry when a file is briefly locked.**
  mame-curator-1276 added _atomic._replace, which retries os.replace on
  Windows while a scanner or indexer holds the new file. The writers that
  stream their own tmp file still call os.replace directly:
  copy/executor.py (copy_one), media/cache.py (download_into),
  downloads.py, updates/app.py and updates/snaps.py. Route them through
  one shared retrying replace. Not done in 1276: outside the reviewed
  findings, and the copy's replace sits inside its own error handling.
  **Layman:** On Windows, copying a game or saving a picture no longer fails just because a virus scanner looked at the file at that moment.
  Kind: fix.
  Source: close-findings mame-curator-1276 sweep 2026-12-03.
  Lanes: backend.

- ✅ [mame-curator-1288] **Move the playlist with the games folder when the guide's Where step or Folders topic changes it.**
  frontend/src/components/guide/steps/WhereStep.tsx saveFolder and
  guide/settings/FoldersTopic.tsx patch only paths.dest_roms, so
  paths.retroarch_playlist still points into the old folder. The setup
  wizard (SetupWizard.tsx finish) already moves it with playlistIn(),
  unless the folder is unchanged. Give the other two the same rule; decide
  whether a playlist the user placed outside the old folder stays put.
  **Layman:** Choosing a new games folder in the guide leaves the game list file (playlist) in the old folder; it should move with the games.
  Kind: fix.
  Source: user decision 2026-12-05 on lane 11 question.
  Lanes: frontend.

- ✅ [mame-curator-1289] **Close the files the DAT parser and three frozen-run tests leave open.**
  A full pytest run with -W default on 2026-12-05 (tree 6db3a67's parent)
  printed 20 ResourceWarnings that the default run hides:
  - parser/dat.py lines 218 and 220: the BufferedReader parse_dat opens
    stays open when parsing raises (test_dat error tests,
    test_parse_dat_errors_name_the*).
  - logs/mame-curator.log left open by test_frozen_run_writes_stderr,
    test_frozen_run_truncates_the*, test_windowed_bundle_without_s*.
  - two unclosed fds (12, 14) reported from _pytest/python.py.
  Find each owner, close it (a with block or a fixture teardown), and
  show the run clean with -W error::ResourceWarning.
  Shipped 2026-12-07 in a584e50: parse_dat opens the XML in a with
  block; the tee tests close their log; the serve-signal test's Popen
  runs in a with block (the fds 12 and 14). Full pytest with -W
  error::ResourceWarning: 1961 passed.
  **Layman:** With every warning turned on, the test run reports files left open; close them so no file stays locked.
  Kind: test.
  Source: gate-warning 2026-12-05 (full pytest with -W default, mame-curator-1266).

- ✅ [mame-curator-1290] **Cap the frontend test run at four workers.**
  ~/.claude/standards/coding.md § 6 "Share the machine" (user, 2026-12-07) caps a worker pool at 4. frontend/vitest.config.ts sets no maxWorkers, so Vitest starts one worker per core (12 here). Set maxWorkers: 4, and measure the suite's time before and after on a quiet slot.
  Shipped 2026-12-07 in 8f249b1: maxWorkers: 4; quiet-slot A/B four
  workers 28.2s/26.6s vs default 47.0s/24.4s, 991 passed.
  **Layman:** The screen tests use every processor core at once; limit them to four so the rest of the computer stays usable.
  Kind: fix.
  Source: claude-config inbox message 2966, 2026-12-07.
  Lanes: frontend.

- ✅ [mame-curator-1291] **Close the rest of the 2026-12-07 code review's findings.**
  review-code ran over 401db7a..de046b8 (16 lanes, 143 findings: 10 high,
  49 medium, 84 low, raw). The security group shipped in 37983d4. Still open,
  by subject, in the order recommended:
  1. Shipped 2026-12-22: activity-log failures no longer turn finished work
     into an error, and a bad byte no longer breaks the Activity page. Found
     beside it, still open: a copy report's warnings are shown nowhere (not
     in the finish event, the CLI or the frontend), and GET /api/activity
     answers 500 when the log cannot be opened (group 5).
  2. Files written before the in-memory swap (api/routes/config.py,
     api/routes/curate.py, sessions, grant/revoke).
  3. Config from a newer version refused on downgrade (extra=forbid).
  4. Promised features with nothing wired to them (purge route,
     append_decisions, ini_check_on_startup, GameCard focus).
  5. Uncaught filesystem errors becoming a 500 (media, copy, cli).
  6. Keyboard focus lost after actions; text outside the strings module.
  7. Specs that no longer match the code (P06-frontend-mvp.md and others).
  8. Remaining low security items in api/routes/fs.py (the grant route
     still resolves a network path), media/sources.py and api/markdown.py.
  The lane reports are kept outside the repository (it is public):
  /mnt/Emulators/.claude/Scratchpad/MAME_Curator/reviews/review-code-2026-12-07/.
  Still to run: review-tests on the test files changed in that range.
  2026-12-23: groups 2 to 8 are closed (e915c3f, a62edac). All 143 findings
  have an outcome; the dismissed ones and their reasons are in a62edac's
  message. The copy report's warnings are now shown. Three cold review lanes on
  the fixes found 15 defects, all fixed. Left: review-tests on the test files
  changed in 401db7a..de046b8.
  2026-12-23: the test review is done (5f900a2). 138 weak tests found; 135
  repaired, 3 dismissed in the commit message. No product bug turned up. The
  browser tests no longer reach the internet.
  **Layman:** The December review found about 140 smaller problems; the security ones are fixed, and the rest are waiting to be worked through in groups.
  Kind: review-fix.
  Source: review-code-2026-12-07.
  Lanes: api, frontend, copy, media, updates, cli.

- ✅ [mame-curator-1295] **Pin the start-up program that goes inside the Linux download.**
  appimagetool 1.9.1 downloads type2-runtime's rolling `continuous` build
  while it packs, and puts it in the AppImage unchecked (its
  src/appimagetool_fetch_runtime.cpp). Fetch a dated type2-runtime release
  instead, check its sha256, and pass it with --runtime-file. Found while
  fixing the stopped v1.5.0 release build.
  2026-12-23: shipped in e915c3f. type2-runtime 20251108 is pinned and checked
  by sha256, then passed with --runtime-file. The build container is pinned by
  digest too. The first full build with both is the next release run.
  **Layman:** The Linux download includes a small helper that is fetched fresh at build time; fix it to one checked version.
  Kind: security.
  Source: release-1.5.0-2026-12-23.
  Lanes: packaging, ci.

- ✅ [mame-curator-1296] **Add the automatic checks the December review found missing.**
  - An axe-core accessibility scan of the main pages. The coding standard
    promised one; none exists, and the standard now says so.
  - A gate on the frontend line caps of coding-standards section 2. App.tsx,
    schemas.ts, types.ts, strings_internal.ts and two test files are over.
  - zizmor on the workflows, in ci.yml and local-CI.sh.
  - ruff's BLE rule (a broad except that drops the cause).
  2026-12-24: the workflow check (zizmor), the AppImage task count, the
  file split and the accessibility scan are built on branches n-py and
  n-fe, waiting to merge.
  2026-12-24: zizmor, the BLE rule, the line caps and the accessibility
  scan all run in the checks; the AppImage build counts its stages.
  Pushed as d719e0f, not yet released.
  **Layman:** Four checks that would catch accessibility slips, oversized files and unsafe release steps by themselves.
  Kind: test.
  Source: review-code-2026-12-07.
  Lanes: ci, tests, frontend.

- ✅ [mame-curator-1297] **Never start a program that an imported backup names.**
  Launch runs whatever `paths.retroarch` holds, and importing a backup sets it
  (routes/games.py `launch`; `import_path_errors` checks only NUL bytes and
  same-folder clashes). Confirmed by reading. Fix: an import never takes
  `paths.retroarch` or `paths.retroarch_core` from the file; the ones in use
  stay, and the reply says so.
  Waiting-on: user (agree that RetroArch's program and core never come from a
  backup? Recommended: yes, 2026-12-24). Built on that answer.
  2026-12-24: A Backup import keeps this computer's RetroArch program
  and core. Pushed as d719e0f, not yet released.
  **Layman:** A backup file from somebody else could make the Launch button start a program you did not choose.
  Kind: security.
  Source: review-code-2026-12-23.
  Priority: 1 — a shared Backup file could run any program on Launch.
  Lanes: api.

- ✅ [mame-curator-1298] **A copy that finds no source files must not empty the playlist.**
  copy/runner.py: an OVERWRITE copy whose source files are all missing writes an
  empty playlist and reports OK. Only the command line or a direct API call
  reaches it; the page sends APPEND.
  2026-12-24: An OVERWRITE copy with no game keeps the playlist. Pushed
  as d719e0f, not yet released.
  **Layman:** If your games drive is not connected, one kind of copy from the command line empties the RetroArch playlist and says all went well.
  Kind: fix.
  Source: review-code-2026-12-23.
  Priority: 1 — loses the playlist with no copy.
  Lanes: copy, cli.

- 📋 [mame-curator-1299] **Check three platform risks on real machines.**
  - updates/app.py: updating a Windows git copy may always fail, because
    `uv sync` replaces the .exe that is running. One real update from run.bat
    on `ssh wintest` settles it.
  - routes/games.py `launch`: RetroArch started from the AppImage may inherit
    the bundle's LD_LIBRARY_PATH and load the wrong libraries.
  - Settings says "Configuration looks ready." on a first start with no game
    list (seen in the 1.6.0 AppImage).
  2026-12-24: the AppImage half is confirmed and fixed in 1.6.0. On openSUSE
  Tumbleweed the bundle's libraries broke /bin/sh, so no browser opened; 1.5.1
  has the same fault. Left: the Windows update, and "Configuration looks ready."
  on a first start.
  **Layman:** Updating on Windows, and starting RetroArch from the Linux download, may not work; each needs one real try.
  Kind: investigate.
  Source: review-code-2026-12-23.
  Priority: 2 — each would break a feature for everyone on that platform.
  Lanes: updates, api.

- 📋 [mame-curator-1300] **Close the medium and low findings of the 2026-12-23 code review.**
  Every finding is in Scratchpad/MAME_Curator/review-code-2026-12-23-bBfF/
  message-1.md; the quotes match the source, the findings are not yet each
  confirmed. Themes: notes are saved with no way back; restoring a damaged
  themes or pictures file says it worked; pictures found missing once stay
  missing; Ctrl-C in a command-line copy; a changed game list needs a restart
  (mame-curator-1261 changes that one).
  Waiting-on: user (three questions, 2026-12-24): should a copy that replaces a
  same-name game put the old file in the recycle folder, as Help promises?
  Recommended: yes. Should restoring a snapshot leave today's folder access
  alone, as a backup does? Recommended: yes. Should a changed game list load at
  once instead of asking for a restart? Recommended: yes.
  2026-12-24: five parts pushed as d719e0f: notes snapshot, damaged
  restore refused, same-folder copy refused, look again asks again,
  Ctrl-C cancels.
  **Layman:** About a hundred smaller problems a review found, from missing undo steps to wrong messages.
  Kind: review-fix.
  Source: review-code-2026-12-23.
  Priority: 3 — none loses data without a copy.
  Lanes: api, copy, media, updates.

- 📋 [mame-curator-1301] **Finish the 2026-12-23 reviews: ten code lanes, then tests, then readability.**
  Not run: 08 cli, 09 launchers-ci, 10 to 16 and 18, the frontend. The briefs
  and how to resume are in Scratchpad/MAME_Curator/review-code-2026-12-23-bBfF/
  not-reviewed.md. Keep that folder and the worktree wt-review until then, and
  do not move the review-code-last tag. Then review-tests and
  review-readability, as the user planned on 2026-12-23.
  2026-12-24: all ten code lanes have run; no release blocker. Findings are in
  mame-curator-1303 to 1307, the raw results in lane-*.brief.result beside the
  briefs. Left: review-tests, then review-readability.
  **Layman:** The review stopped half-way to save the weekly allowance; the screens and the command line still need reading.
  Kind: review-fix.
  Source: review-code-2026-12-23.
  Priority: 2 — the screens, the command line and the launchers have not been read.
  Lanes: frontend, cli, ci.

- ✅ [mame-curator-1302] **The missing-listxml banner must not push the games down after they show.**
  ListxmlBanner draws once /api/setup/check answers, above the grid. Seen when
  it broke a browser test in the 1.6.0 release gate, 2026-12-23. Reserve the
  place, or hold the grid until the check has answered.
  2026-12-24, measured at 1280x800 with Largest text: the banner pushes every
  game below the window, and a click aimed at the first game before it arrives is
  lost. Commit 6d1430a says both test failures were reproduced; only this one
  was. The other ("Response has been disposed") did not come back in a scratch
  test, with or without the clean-up.
  2026-12-24: "Response has been disposed" did come back, in
  library-keyboard.spec.ts on two branches cut before 6d1430a, so that
  commit covers a real fault too.
  2026-12-24: The games wait for the check, at most 3 seconds; a later
  banner goes below them. Pushed as d719e0f, not yet released.
  **Layman:** On a slow computer a message appears late and moves the games, so a click can miss.
  Kind: ux.
  Source: review-code-2026-12-23.
  Priority: 2 — at the largest text the banner hides every game.
  Lanes: frontend.

- ✅ [mame-curator-1303] **Quick edits and late saves must not lose what the user just chose.**
  High, from the code review; re-check each before fixing.
  - ChipListEditor, LanguagesField, ArrowReorderList, MediaTab: each builds the
    whole list from the last saved value, so a second quick edit drops the first.
  - NotesEditor/WinnerDetails: opens on stale cached notes, so an edit can
    overwrite newer ones (after a backup import). No length limit shown either.
  - useVersionChoice: the cart follows the choice only in a per-call callback,
    which is lost when the page changes or a second choice is made.
  - useLibraryCopy: a copy in the cart is matched by name, not by version.
  - PathField: clearing a required folder saves the app's own working folder.
  2026-12-24: all five points are built on branch n-edits and go out
  with the next push. Left: the server still accepts an empty required
  path; only the Settings page refuses it.
  2026-12-24: All five points fixed. The server still accepts an empty
  required path; the page refuses it. Pushed as d719e0f, not yet
  released.
  **Layman:** Two quick changes in Settings can lose the first one, an old note can replace a newer one, and a chosen version can miss the cart.
  Kind: fix.
  Source: review-code-2026-12-24.
  Priority: 1 — the app says saved, but a choice or note is lost.
  Lanes: frontend.

- ✅ [mame-curator-1304] **The Library must not skip games, or ask a stopped server for ever.**
  - useGames: pages by offset while marks change what the filter matches, so the
    Pending walkthrough skips games (High).
  - LibraryGrid: a failed next page is retried about every second (High).
  - useLibraryGames: scrolling cancels a refresh. useBulkAdd: says nothing past
    10,000 games. useLibraryController: the drawer reopens unasked.
  - useLibraryCopy, useCopySession: a copy started here counts as someone else's
    after changing page; another job's events are taken as this one's.
  - GuidePage: Start here does nothing while the guide is open; Copy more games
    after a lost connection hides a running copy.
  2026-12-24: All points fixed. Under a review filter pages start after
  the last game held. Pushed as d719e0f, not yet released.
  **Layman:** Marking games as reviewed can make the list jump over others, and a lost connection repeats its error every second.
  Kind: fix.
  Source: review-code-2026-12-24.
  Priority: 2 — games are passed over unseen.
  Lanes: frontend.

- 📋 [mame-curator-1305] **Make every control readable and reachable: hover colours, tall windows, badges, focus.**
  - ThemePreviewBar: Keep this theme is about 1.5:1 under the pointer (new in
    1.6.0). AppShell search label vanishes in Neo Geo and Double Dragon.
  - DryRunModal, CopyModal, SaveSessionDialog, AbortCopyDialog: no scrolling, so
    the buttons can fall off the screen at Largest.
  - GameCard: badges and review marks are not read out.
  - Focus lost: cart removal, Clear filters, sessions, Look in more places,
    Dry-run. Reorder buttons are under 24 px. No page titles. Card columns ignore
    text size. The red error words are weak in four themes (wt-fe changes these).
  2026-12-24: the hover colours are pushed as d719e0f; the rest is being
  built on branch n-access.
  Waiting-on: user (Publish 1.6.1 with the fixes since 1.6.0?,
  2026-12-24). Recommended: yes, once this item is in, since it stops
  lost choices and skipped games.
  2026-12-24: all listed points pushed as 7a5f776, not yet released.
  Still open here: closing the copy window can lose keyboard focus, and
  a review mark changed with a shortcut key is not announced.
  **Layman:** Some buttons lose their words under the mouse, tall windows cut off their buttons at the largest text, and screen readers miss card warnings.
  Kind: accessibility.
  Source: review-code-2026-12-24.
  Priority: 2 — the user is partially sighted; one fault is new in 1.6.0.
  Lanes: frontend.

- 📋 [mame-curator-1306] **Say what is true: wrong or missing messages the review found.**
  - WhyPickedPanel gives the automatic reason after the user chose a version.
  - IniRefreshPanel says up to date when all downloads failed.
  - UpdatesTab hides why an update failed; a new channel is not checked.
  - DownloadPackModal shows a command that does not run as written.
  - Swap DAT promises a new library (mame-curator-1261 makes that true).
  - New session names a button the simple view hides; the copy window's title
    stays "in progress"; blank bars in Stats; the add-a-game hint is wrong;
    saving a session over another asks nothing.
  - P06 and design.md promise a session editor and copy history that do not exist.
  2026-12-24, seen while filming 1.6.0: Settings > Media shows backticks
  round refresh-snaps; the copy preview says "Review the diff"; Settings
  tells people to set paths.retroarch, an internal name; Hyper Street
  Fighter II gets a PlayStation 2 cover.
  **Layman:** Several messages are wrong, such as "already up to date" when every download failed.
  Kind: fix.
  Source: review-code-2026-12-24.
  Priority: 3 — misleads, loses nothing.
  Lanes: frontend.

- 📋 [mame-curator-1307] **Prove the release downloads before they are published.**
  - release.yml: run self-test on each built download; stop when the tag and
    pyproject.toml versions differ.
  - local-appimage.sh, local-exe.sh, local-macos.sh: install with the lockfile's
    hashes, and pin uv.
  - run.bat from PowerShell 7 may fail to load Get-FileHash.
  - dependabot.yml has no cooldown.
  - ini_check_on_startup in config.example.yaml does nothing.
  - Command line: printing a tick can fail on Windows; an unreadable config path
    gives a traceback; setup does not repeat its checks before writing;
    refresh-snaps may write to a folder the app does not read.
  **Layman:** Nothing starts the Windows and Mac downloads before they are published, and the parts they are built from are not checked.
  Kind: fix.
  Source: review-code-2026-12-24.
  Priority: 2 — a broken Windows or Mac download would reach every user.
  Lanes: ci.

## Considered / under research (no target date)

**Theme:** post-v1 features captured during user feedback. Each is
desirable but not urgent — they graduate to a release-target
section above once they reach the top of the queue. The status
emoji is 💭 because scope or feasibility is still being thought
through.

### 🎨 Features

- ✅ [mame-curator-1005] **P10 — Media coverage expansion.**
  Add fallback art sources beyond libretro-thumbnails:
  progettoSnaps (~60–70% gap-closer, no auth, ~1 day),
  ArcadeDB JSON API (highest-quality images, rate-limited, ~2
  days), Wikipedia / MediaWiki (one or two sentences of flavor
  text on the alternatives drawer, ~1 day), and Mobygames
  (port-cover fallback, requires an API key, ~2 days). New
  `media.sources` array in `AppConfig` so users can opt out of
  slow or rate-limited sources. EmuMovies stays out of scope (paid
  account required).
  Layman: Many games show blank tiles because the upstream art
  source doesn't have them. Pull artwork from additional sites
  (progettoSnaps, ArcadeDB, Wikipedia, MobyGames) so more games
  show a face.
  Kind: implement.
  Lanes: media, frontend, tests.
  Source: user-2026-05-04 ("Are there additional sites that game
  metadata can be scraped from?").
  Dependencies: P05 ✅, FP10 ✅.
  Closed 2026-07-02 (tag P10-complete). All 11 chunks shipped + CI-green, then 3 closing-review rounds hardened the media source chain: FP32 (mame-curator-1085), FP33 (1086), FP34 (1087) — 4 HIGH + 5 MEDIUM + LOW/INFO fixed TDD across media/api/frontend/docs, severity trailing to one-liners by round 3. Audit clean throughout (allowlist-015 mypy env FP, now in .ants_review_falsepos.jsonl). Final gates: 855 backend @88% / 342 frontend vitest, all lint/type/security clean; CI green all 8 jobs. Deferred (own items): media/spec.md co-located contract → mame-curator-1058 (now unblocked, next up); MobyGames cover-URL fetch → 1079; Settings enable/disable → 1084; media.snaps_dir binding → 1081; Starlette httpx deprecation → 1082.

- ✅ [mame-curator-1081] **Bind progettoSnaps source read-path to refresh-snaps --dest via a media.snaps_dir config field.**
  P10 chunk 7 wires ProgettoSnapsSource into the fallback chain reading a FIXED `./data/snaps/snap` default (mirrors `refresh-snaps --dest`'s default). No config field couples the source's read path to the CLI's `--dest`, so a user who runs `mame-curator refresh-snaps --dest /elsewhere` downloads a pack the source never sees. Fix: add `media.snaps_dir: Path = Path("./data/snaps")` to MediaConfig; have both `build_registry` (source read path = snaps_dir/"snap") and the `refresh-snaps` CLI default read it, so they can't diverge. Frontend type-sync + a Settings surface come with it. Sized as its own small pass. Lane: media.
  **Layman:** If you download the snap image pack to a custom folder, the app won't find it — it only looks in the default folder. Add a setting so the two always match.
  Kind: implement.
  Source: in-session-2026-07-01 (P10 chunk 7 — cold-eyes surfaced gap).
  Resolved (2026-07-03): added `media.snaps_dir: Path = ./data/snaps` to MediaConfig. The progettoSnaps read-path is now bound to it — `api/routes/media.py` passes `config.media.snaps_dir / "snap"` into both `build_registry` and `build_all_sources` (was the fixed `_DEFAULT_SNAP_DIR`). `refresh-snaps` gained `--config` (default config.yaml); when `--dest` is omitted it reads `media.snaps_dir`, so downloader and reader can't diverge (explicit `--dest` still wins; absent config falls back to the MediaConfig default; a broken config errors loudly). Frontend: type-sync mirror (types.ts + strict zod schema), a Settings → Media "Snapshot pack folder" field (input + folder-picker, mirrors cache_dir), config.example.yaml doc, media/spec.md contract updated (deferred note removed). TDD: failing API binding test + 4 CLI dest-resolution tests first. Full gate green — backend 861 passed / cov 88.5% / mypy / ruff / bandit; frontend tsc + eslint(0) + 344 vitest; api-types-sync; gitleaks clean. DS05 count pins bumped (+5 pytest, +2 vitest).

- ✅ [mame-curator-1082] **Silence StarletteDeprecationWarning (httpx-with-testclient) surfaced on every pytest run.**
  Every `uv run pytest` prints one `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated; install httpx2 instead` (from `fastapi/testclient.py:1`). Pre-existing, dependency-driven — not introduced by chunk 7, but surfaced by its gate run. Per keep-deps-latest: evaluate migrating the FastAPI/Starlette test client to `httpx2`, or pin/filter the warning with a documented reason if the migration isn't yet clean. Lane: api / deps-hygiene.
  **Layman:** A harmless 'this will change in a future version' notice prints on every test run. Tidy it up so real warnings don't get lost in the noise.
  Kind: chore.
  Source: in-session-2026-07-01 (surfaced during P10 chunk 7 gate).
  Resolved (2026-07-03): migrated (not filtered) — added httpx2>=2.5 to dev deps. Starlette 1.2 TestClient imports `httpx2 as httpx`, so its presence silences the per-run StarletteDeprecationWarning from fastapi/testclient.py. httpx2 (2.5.0) is a real PyPI package; it coexists with the runtime media-proxy httpx>=0.28 (unaffected). Full backend gate green: 856 passed, coverage 88.12%, warning count 0.

- ✅ [mame-curator-1083] **App-wide CSRF / cross-site protection for mutation routes (security-hardening pass).**
  P10 chunk 9's PUT /api/media/sources/{name}/secret ships loopback-trust (user decision) — matching every existing mutation route (config import/restore/export, fs allowed-root grants, sessions, overrides), none of which authenticate; the app binds 127.0.0.1 by default. The realistic residual risk is a malicious page in the user's browser issuing a cross-site POST to localhost (CSRF). If addressed, it must be app-wide (a per-route token on just the secret endpoint leaves the higher-value config/fs write routes exposed) — e.g. an Origin/Referer check or a startup-printed token required on all state-changing routes. Considered, not scheduled: low priority for a single-user localhost tool. Lane: api / security.
  User decision (2026-09-28): build it this round.
  Resolved (2026-09-28): api/origin_guard.py, a pure ASGI middleware
  installed by create_app ahead of routing. Browser requests only (Origin
  or Sec-Fetch-Site): Host must be local or an IP literal on every
  method; unsafe methods need a local or same-host Origin, else
  Sec-Fetch-Site same-origin/none. 403 cross_site_blocked. Contract in
  api/spec.md § Cross-site guard; 13 tests, each guard part proven by
  breaking it.
  **Layman:** The app trusts that only your own computer can reach it. If you ever expose it more widely, add a guard so a random website can't quietly change your settings.
  Kind: security.
  Source: in-session-2026-07-01 (P10 chunk-9 secret-route auth decision).

- ✅ [mame-curator-1084] **Settings → Media: enable/disable art sources (add/remove from the fallback chain).**
  P10 chunk 10 shipped the Settings → Media source list as reorder + live readiness + Configure-key / Download-pack modals over the *configured* sources (media.sources). The mockup's per-row enable/disable checkbox (add/remove a source from media.sources, with unconfigured sources rendered below the reorderable list with an Enable affordance) was deferred: it's untested, the common case is the default all-five tuple, and it introduces a fiddly unconfigured-below-the-list state. To close: add the checkbox to MediaSourceRow toggling media.sources membership (PATCH /api/config), render unconfigured known sources below the DragReorderList with an Enable button, and add vitest coverage. Note libretro is always re-appended by the backend registry, so its checkbox is a no-op ("always on"). Lane: frontend.
  **Layman:** Add a checkbox next to each art source so you can turn one off entirely (not just reorder it) — e.g. skip MobyGames if you'll never set a key.
  Kind: feature.
  Source: in-session-2026-07-01 (P10 chunk 10 — deferred from the Media tab UI).
  Resolved (2026-07-04): shipped frontend-only. The readiness endpoint (GET /api/media/sources) already returned every known source with an `in_chain` flag (configured-first then unconfigured-alphabetised), so no backend change was needed — simpler than the bullet anticipated. MediaSourceRow gained a per-row toggle (checked=in_chain; onToggle add/removes from media.sources via PATCH /api/config). libretro's toggle is locked-on since MediaSourceRegistry.chain_for always re-appends it (removing it would be a no-op lie). Unconfigured known sources (in_chain=false) render in an "Available sources (off)" list below the DragReorderList, each with the same toggle (off→on appends to the chain). Chose a toggle switch over the mockup's checkbox (user pick, 2026-07-04) — the toggle subsumes a separate Enable button (shortest-correct). TDD: +9 vitest first (MediaSourceRow toggle reflects in_chain / onToggle fires / libretro locked; MediaTab renders unconfigured below + add/remove/lock). Full frontend gate green (tsc, eslint, 353 vitest). Files: MediaSourceRow.tsx, MediaTab.tsx, strings_internal.ts + 2 test files.

### 🔌 Plugins / extensions

---

## Future enhancements

Captured in
[`docs/plans/phase-plan.md` § "Future enhancements"](docs/plans/phase-plan.md):
software-list routing, EmulationStation `gamelist.xml` exporter,
LaunchBox interop, DAT-version-upgrade workflow, cloud sync of
`overrides.yaml` / `sessions.yaml`, multi-user mode, i18n, themes
from more arcade classics. **Deliberately deferred** to keep
v1.0.0 shippable; not part of the v1 plan. Items graduate to
"Considered / under research" above when they near the front of
the queue.

---

## How to propose a roadmap item

1. **What** — one sentence describing the change.
2. **Why** — the problem it solves or the user need it serves.
3. **Prior art** — links to similar implementations elsewhere, if
   any.
4. **Scope** — what's in / what's out; rough size (one PR / one
   phase / multi-phase).
5. **Category** — which release target + theme section it belongs
   under.

Open an issue or PR describing the item. `ROADMAP.md` is generated
from the Ants roadmap store, so hand edits to it are discarded: the
maintainer files the bullet with `roadmap_log`, which allocates the
next free `[mame-curator-NNNN]` and sets the status emoji (📋
planned, 💭 still researching). The format is the global
`~/.claude/standards/roadmap-format.md` (`mame-roadmap-format: 1`).

---

## How findings get folded

After every `/audit`, `/indie-review`, or `/debt-sweep`, actionable
findings land in this file as a new `🔍 …-fold-in (YYYY-MM-DD)`
section under the active release target. False positives go to
[`docs/audit-allowlist.md`](docs/audit-allowlist.md); items
deferred on an unbuilt dependency go to
[`docs/known-issues.md`](docs/known-issues.md).

Closed phases and fix-passes move out of this file and into
[`CHANGELOG.md`](CHANGELOG.md). The full per-phase history (P00 →
P15 + FP01 → FP28 + DS01 → DS05) plus shipped releases
(v1.0.0 → v1.2.0) live there.
