<!-- ants-spec-format: 1 -->
# mame-curator-1144 — Guide a new or partially sighted user through choosing and copying games

**Status:** shipped (2026-10-30); amended 2026-11-05 (mame-curator-1154: Check offers Start for games on the drive but not in the playlist; §4.4, INV-8, §6); amended 2026-11-10 (mame-curator-1156: simple view's walkthrough, view-button focus and search; text size keeps the place; §4.6, §4.7); amended 2026-11-10 (mame-curator-1216: a Compilations step after the group choice; §4.3, §4.4); amended 2026-11-11 (mame-curator-1217: a Languages step after Compilations; §4.3, §4.4); amended 2026-12-04 (mame-curator-1284: the Where step's save sends only `dest_roms`; §4.4); amended 2026-12-05 (mame-curator-1288: the playlist moves with the folder when it sat in the old one; §4.4); amended 2026-12-22 (the guide says which helper files are missing; §4.4); amended 2026-12-23 (mame-curator-1294: Which type asks the main type, then the kind; a file that could not be read counts as missing; §4.4).
**Kind:** accessibility.
**Source:** ROADMAP mame-curator-1144 (user, 2026-10-30, on the Library page: "I am lost. I don't know where to begin.").

**Blocked by:** mame-curator-1152.  **Blocker for:** mame-curator-1145, mame-curator-1146, mame-curator-1147.

**Layman:** The first thing you see is a guide with one question per screen, in large text, that takes you from "what do you want?" to a finished copy. The Library page gets larger text and shows only the essentials, with everything else behind a More options button.

## 1. Goal

A user who opens MAME Curator for the first time sees one question at a time and can finish a copy without using the Library page. Text and controls are larger by default, and the size is the user's to change on every page. The Library page shows search, games and the copy bar until the user asks for more. Today's full page stays one click away.

## 2. Problem

1. **No starting point.** `LibraryPage` shows `FiltersSidebar`, a header of status chips and switches, `FeaturedTilesRow`, `OnboardingBanner` and `LibraryGrid` together. Nothing says which comes first.
2. **Text is small and fixed.** No root `font-size` is set in `frontend/src/index.css`, and no size preference exists. Most text uses `text-sm` or `text-xs`. Those classes are rem-based, so a root size would scale them.
3. **Enlarged text would clip the grid.** `LAYOUT_DEFAULTS` in `LibraryGrid.tsx` fixes each row height in pixels.
4. **"Walkthrough mode" is not a guide.** The `library-walkthrough-toggle` checkbox controls `walkthrough` in `useLibraryController`, which `LibraryGrid` uses for review navigation. Its label suggests help it does not give.
5. **A repeat copy is refused.** `handleCopy` sends `conflict_strategy: "CANCEL"`, and `check_playlist_conflict` raises a 409 when a playlist exists and any selected game is not yet at the destination. A guide reusing that request would fail on every repeat copy. The Library's own failure is mame-curator-1148, fixed 2026-11-05: the Library now sends `APPEND` too.

## 3. Scope decisions (agreed with the user)

All made by the user, 2026-10-30, through the session's questions unless marked.

- **First screen:** a full-page guide, one question per screen, in large text, with a way out to the full page.
- **Library page:** larger text and controls by default, with a remembered size setting; advanced items behind a More options button.
- **Full page stays:** today's full page stays one click away.
- **Who sees the guide:** everyone, once, including existing users.
- **A changed version on a repeat copy:** both versions stay, accepted for now (§6).
- **Unreadable playlists:** mame-curator-1152 is fixed before this guide ships.
- **Wizards:** the user chose four. This spec covers choosing and copying games, plus the shared screens. First-time setup, fixing a game's picture or version, and Settings are mame-curator-1145, mame-curator-1146 and mame-curator-1147. Splitting them is the author's call: each has its own design questions, and the shared screens must exist first.

Author's calls, open to the cold review and the user:

- **A repeat copy adds to the existing playlist.** The guide sends `APPEND` and offers no overwrite, because `OVERWRITE` discards the playlist and can recycle files. A user who wants that uses the Library.
- **The guide never reads or writes the cart.** A user's half-built cart must survive running the guide.

## 4. Design

### 4.1 Where the guide lives

```
frontend/src/pages/GuidePage.tsx            route /start; holds the step state
frontend/src/components/guide/GuideStep.tsx the shared screen, reused by 1145-1147
frontend/src/components/guide/GuideAction.tsx the large action, reused by 1145-1147
frontend/src/components/guide/steps/        one file per step
frontend/src/lib/guideState.ts              the "guide seen" flag
frontend/src/lib/fetchGameNames.ts          pages /api/games into a name list
frontend/src/strings_guide.ts               guide text, re-exported from strings.ts
```

`strings_internal.ts` is already past its size cap, so guide text gets its own module. `App.tsx` adds the `/start` route inside `ShellWithPalette`. `AppShell` adds "Start here" as the first `PRIMARY` entry, and `PALETTE_ITEMS` gains the same entry.

### 4.2 When it opens

```ts
export const GUIDE_SEEN_KEY = "mame-curator:guide-seen:v1";
```

- On the page's first load at `/`, when `GUIDE_SEEN_KEY` is unset, the app redirects to `/start`. The check runs once per load, so a later move to `/`, including every guide exit, stays there. No other route redirects, so a link to `/settings` still works.
- `GuidePage` sets the flag when it mounts, once `useSetupCheck` reports `setup_required` false. In setup mode the flag stays unset, so the guide opens by itself on the first load after setup.
- "Start here" reopens the guide at any time, at the first step.
- If `localStorage` is unavailable, the guide still opens at `/` and the flag stays in memory for the page's life. Reads and writes are both guarded, as `readWalkthroughPref` guards its read.

### 4.3 The shared screen

`GuideStep` takes a heading and step details, with the body and actions as `children`. Every step, in this and later wizards, renders through it.

```tsx
<GuideStep
  stepNumber={2} stepCount={6} // stepCount absent on the first step
  heading={strings.guide.chooseGroup.heading}
  onBack={...}                 // absent on the first step
  exitLabel={strings.guide.exit}
>
  {children}
</GuideStep>
```

- It shows one `<h1>` heading, "Step N of M" as text, and one column of large actions no wider than `40rem`. M is 7 when "every game" skips a step and 8 otherwise. The first step shows "Step 1" alone, because M is not yet known. The heading is described by that text, so a screen reader arriving on it hears the step too (mame-curator-1207).
- Every action is a `GuideAction`, at least `3rem` tall with a `text-xl` label.
- On every step change, focus moves to the heading (`tabIndex={-1}`) on the next animation frame, including on Back. Source: https://ezud.com/accessible-multi-step-wizard-forms/
- When a step's heading text changes, focus moves to a new heading element. Focusing an element that already has focus fires nothing, so a screen reader would not hear the result.
- Every step has a Back action, except the first and Copying, and an exit labelled "Look around on my own", which goes to `/`. The exit shows while a copy is paused too, because the guide and the Library come back to a paused copy (mame-curator-1158; user decision 2026-11-10, mame-curator-1211). Back and the exit are hidden while a start waits for its answer, so a failed start is never lost.
- Colour is never the only signal. A failure is announced with `role="alert"` and worded text.

### 4.4 The steps

`GuidePage` holds a `GuideSelection`, one of: everything, a featured tile id, or a genre.

| Step | Asks | Actions and rules |
|---|---|---|
| Which games | "Which games would you like?" | "The best version of every game", "A ready-made group", "A type of game" |
| Group or type | "Which group?" or "Which type?" | Tiles from `strings.library.featured.tiles`, or the main types of the genres from `useFacets`. A type of several kinds then asks "Which kind of X?", offering every kind of it or one. Skipped for "every game" |
| Compilations | "Hide compilations?" | "Yes, hide them", "No, keep them"; the one in use is marked "In use now" |
| Languages | "Which languages can you read?" | "Keep every language", marked "In use now" when no language is kept; one toggle per language from `GET /api/languages`, most games first; "Done" |
| What that finds | "This finds N games, about X." | "Copy these", "Look through them first" |
| Where | "Copy them here?" with `paths.dest_roms` as large text | "Yes, copy here", "Choose another folder" (`FsBrowser`) |
| Check | Plain-language report from `POST /api/copy/dry-run` | "Start copying", or a reason it cannot start |
| Copying | Progress from `useCopySession` | Pause, Resume, Stop (asks whether to keep or remove the files already copied, as `CopyModal` does), then the outcome (§4.5), "Copy more games" and "Go to the Library" |

N and X come from `GET /api/games` `total` and `total_bytes`. A guide query sends only the selection's own filters: a tile's year bounds where the tile's `query` names them, and no year filter otherwise. The Library's default year range never applies, so undated games are included (mame-curator-1150 is the Library's version of this).

**Missing helper files.** Setup does not ask for the listxml or the reference INIs, so the guide says when one is missing, what that changes, and links to the Settings tab that adds it (`MissingFileNote`). `useMissingFiles` reads `GET /api/setup/check`; what counts is whether the app holds the file's data, so a file that could not be read is missing, one moved after start-up is not, and a listxml that gave no clone data is (mame-curator-1294). Nothing is called missing before the check answers. The listxml note shows on Which games and beside the count on What that finds. The reference-file note shows on Which games (no catver, languages, bestgames or mature file) and Group or type (no catver). Languages has its own note (no languages file), which the Settings guide's languages screen shows too. Past the first step a note also says that opening Settings ends the guide. A note never blocks a step. *Test:* `frontend/src/pages/__tests__/GuidePage_missing_files.test.tsx`.

**Compilations** saves its answer as `filters.drop_multigame` through `useConfigPatch`, as Choose another folder saves its folder, because the server applies it in the filter (`filter/spec.md` Phase A). The group choice is different: it stays in the guide and is sent as `/api/games` parameters. An answer already in use moves on without saving. A save invalidates the `["games"]` queries, so the next step counts again. A save failure stays on the step and shows the reason in a `role="alert"` element. Back from this step goes to the group or type step, or, after "every game", to the first step and unchooses it (mame-curator-1216).

**Type.** A genre is catver's whole category, such as `Shooter / Flying Vertical`; its main type is the part before the first ` / `. The main type alone is sent as `genre=Shooter`, which finds every kind of it (`api/spec.md`). Machines that are not games to play are listed last, under their own line (`frontend/src/lib/gameTypes.ts`). Back from the kinds goes to the main types, and Back from Compilations goes there too. *Test:* `frontend/src/components/guide/__tests__/ChooseTypeStep.test.tsx` (mame-curator-1294).

**Languages** saves `filters.keep_languages` the same way, with the same rules: an answer already in use moves on without saving, a save invalidates the `["games"]` queries, and a failure stays on the step with a `role="alert"` element, shown above Done. Each language is a `GuideAction` toggle (`aria-pressed`) marked "Chosen" when ticked; it starts ticked when the config keeps it. Done saves the ticked languages in the list's order; "Keep every language" saves `[]`. Back goes to Compilations. The Settings guide's leave-out topic offers the same screen (mame-curator-1217).

**Look through them first** navigates to `/` with the selection in router state. `useLibraryController` applies it once, as the first state of the freshly mounted page: a tile through `filtersForTile`, which `handleTileSelect` also uses, a genre by setting `filters.genre`, and everything by leaving `DEFAULT_FILTERS`. It then clears the route state, so a reload starts clean. Focus moves to the Library's heading, so a screen reader says where the user is (mame-curator-1209). Add all needs an active tile, so only the tile path offers it. The Library still applies its default year range (mame-curator-1150), so it can list fewer than the guide's N. The guide ends there.

**Choose another folder** saves through `useConfigPatch` with `{ paths: { dest_roms } }`, then invalidates `["setup", "check"]` and the config query. Like `updatePaths` in `SettingsPage`, it sends only the changed keys, and the server merges them into the saved paths. When `paths.retroarch_playlist` sits directly in the old folder, the save also moves it into the new one under the same file name (`playlistAfterMove`); a playlist placed anywhere else stays put. A save failure stays on the step and shows why the server refused it: a plain sentence for each path it rejected, or the API's message for anything else. The folder shown is a `role="status"` region, so a saved choice is heard.

**Check** reads `DryRunReport`:

| Report value | The guide says | Effect |
|---|---|---|
| `counts.new` | "N games will be copied." | |
| `counts.already_copied` > 0 | "N are already there and will be left alone." | |
| `counts.not_in_playlist` > 0 | "N games are on your drive but not in your game list. Starting the copy adds them." | Start is offered, even when `counts.new` is 0 |
| `counts.missing_source` > 0 | "N could not be found in your ROM folder and will be skipped." | |
| `counts.bios` less `counts.bios_missing_source`, when > 0 | "N BIOS files these games need will be included." | |
| `counts.bios_missing_source` > 0 | "N BIOS files these games need are not in your ROM folder, so some games may not run." | |
| no listxml, or one with no clone data, when Start is offered | "Without the MAME listxml file, the app cannot tell which BIOS files these games need, so some may not run." | Start is still offered |
| `summary.existing_playlist`, when Start is offered | "These will be added to your existing game list." | |
| `summary.dest_writable` false | "This folder cannot be written to." | Start is hidden; offers Back |
| `summary.free_space_gap_bytes` < 0 | "This needs X more free space.", where X is its absolute value | Start is hidden; offers Back |
| `summary.free_space_gap_bytes` null, when the folder can be written | "Couldn't check the free space on this drive." (mame-curator-1275) | Start is still offered |
| `counts.new` and `counts.not_in_playlist` are 0 | "All of these are already copied.", when `counts.missing_source` is also 0 | Start is hidden; offers "Copy more games" |

`counts.not_in_playlist` counts the games already on the drive (`counts.already_copied`) that no entry of the destination playlist names. It matches by file name, as `_build_playlist_entries` does. With no playlist, every game already there counts. A start with `APPEND` writes these games into the playlist, because `_build_playlist_entries` keeps `SKIPPED_IDEMPOTENT` winners. Under `APPEND`, the dry run refuses an unreadable playlist with the start's 409 `playlist_unreadable`.

The report sits in a `role="status"` region that is on the page before the report arrives, so a screen reader hears it. The heading says how the check came out: "Ready to copy?" only when Start is offered, "There is nothing new to copy." when `counts.new` and `counts.not_in_playlist` are both 0, "This copy can't start yet." otherwise, and `loadFailed` when the dry run fails. While the start waits for its answer, Start is disabled and the region says so.

### 4.5 The copy request

```ts
// lib/fetchGameNames.ts — pages at 500, the API's page_size maximum
export async function fetchGameNames(
  query: GuideQuery,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]>;
```

The dry run and the start both send `{ selected_names, conflict_strategy: "APPEND", append_decisions: {} }`, with or without a playlist. With no playlist, `APPEND` writes a new one. An empty `append_decisions` adds winners beside existing entries, per `copy/spec.md`.

`fetchGameNames` returns the winners `/api/games` lists, which already carry any override. The guide does not use `useCart`, `MAX_CART_SIZE` or `handleCopy`.

`startMutation` has no `onError`, so the guide calls `copySession.start(request, { onError })` and shows the failure on the Check step.

`job_finished` carries a `status` of `OK` or `PARTIAL_FAILURE`, and `useCopySession` drops it today. The hook keeps it in its state, and the Copying step shows `PARTIAL_FAILURE` as "Some games could not be copied." in a `role="alert"` element, with a link to `/activity`. Only `OK` shows as complete. `job_finished` also carries `bios_missing`, the BIOS files skipped because the ROM folder lacks them. When it is above 0, the outcome says "N BIOS files these games need were not in your ROM folder, so some games may not run." in the same kind of element.

`fetchGameNames` takes an `AbortSignal`, and the "What that finds" step aborts it when it unmounts, so Back cancels the fetch and its result is never used.

### 4.6 Text size

```ts
// lib/textSize.ts
export const TEXT_SIZE_KEY = "mame-curator:text-size:v1";
export const TEXT_SIZES = { normal: "100%", large: "125%", larger: "150%", largest: "200%" };
export const DEFAULT_TEXT_SIZE = "large";
export function applyTextSize(): void; // sets document.documentElement.style.fontSize
```

- `main.tsx` calls `applyTextSize()` before `createRoot`, so the first paint is at the right size.
- The size lives in `localStorage`, not `UiConfig`, because `config` loads after first paint.
- `AppShell` gains a labelled "Text size" control, reachable on every page. An unknown stored value falls back to the default.
- `LibraryGrid` multiplies `rowHeightPx` by the root size over 16, and the virtualizer re-measures when the size changes. The scroll offset scales with the rows, so the same game stays at the top (mame-curator-1156).
- The grid keeps a minimum height of `60vh`, and the area holding it scrolls. Without this, at the largest size the bars above it crush it to nothing. Where the page scrolls as a whole, full view's area does not scroll on its own, and the grid is no taller than the window (mame-curator-1223).
- On a window narrower than `40rem` or shorter than `30rem`, as at high zoom, the page scrolls as a whole and `<main>` does not scroll on its own, so the header scrolls away; the Library is then one window tall. The header's search button shows only its icon below `40rem`, with the same name, and wraps above it (mame-curator-1210). In simple view the Library's search box starts at `16rem` but may shrink, and the `CartBar` buttons wrap below its summary, so at 320px wide the Library is no wider than the window (mame-curator-1213). In full view the filters stack above the top bar and the games, and the Library grows past one window rather than widening the page (mame-curator-1218).
- The `text-[10px]` uses in `AppShell` and the drawer placeholder become rem values. `h-[300px]` stays unless the review of this page shows it clips.

### 4.7 The simple Library

```ts
export const LIBRARY_VIEW_KEY = "mame-curator:library-view:v1"; // "simple" | "full"; default "simple"
```

| | Simple | Full (today's page) |
|---|---|---|
| Search box, game grid, `CartBar` | shown | shown |
| "Start here" button above the grid | shown | not shown |
| `FiltersSidebar`, session pill, progress chip, walkthrough toggle, `LayoutSwitcher`, `ThemeSwitcher`, `FeaturedTilesRow`, `OnboardingBanner` | hidden | shown |
| Layout | `covers` for this page only; config unchanged | `ui.layout` |

The search box sits inside `FiltersSidebar` today, so simple view renders it on its own, bound to `filters.search`, with the sidebar's debounce and the id `filters-search`, which the `/` shortcut in `App.tsx` focuses. A "More options" button at the top of the page switches to full, and "Fewer options" switches back. The choice is remembered. Each switch puts focus on the other view's button, since the one pressed is gone (mame-curator-1156). Simple view hides the walkthrough toggle, so walkthrough is off there whatever the toggle says: R, S and ? mark a game and leave focus on it. Filters set in full view stay applied in simple view. When `filters` differs from `DEFAULT_FILTERS`, simple view says "Some filters are on" and offers "Clear filters", so hidden filters cannot silently shrink the list. A search alone counts, by the user's decision of 2026-11-10. "Clear filters" resets `filters` to `DEFAULT_FILTERS` and clears `activeTileId`. It also empties the search box, so the box follows `filters.search`, which the sidebar's local draft does not. Simple view says how many games match, as "N games", counting every page, not only those loaded. `ListxmlBanner` and error panels show in both views.

### 4.8 Setup mode

When `useSetupCheck` reports `setup_required`, the first step says "MAME Curator can't read your game list yet." and offers "Open Settings" (`/settings?tab=paths`). No other step is reachable. Replaced by the setup wizard: `mame-curator-1145-setup-wizard.md`, whose INV-6 now holds this section's place in INV-14.

## 5. Invariants

- **INV-1** — Opening `/` with `GUIDE_SEEN_KEY` unset lands on `/start`; with it set, `/` stays. No other route redirects.
  *Test:* `frontend/src/pages/__tests__/GuidePage_entry.test.tsx`.
  *Breaks when:* the redirect fires on `/settings`, or fires on a move to `/` after the first load.

- **INV-2** — Every step change moves focus to that step's heading, on Next and on Back, and a change of heading text within a step fires a new focus event on the new text.
  *Test:* `frontend/src/components/guide/__tests__/GuideStep.test.tsx`, which fails if focus stays on `document.body` or the old button, and `frontend/e2e/guide-flow.spec.ts` in a real browser.
  *Breaks when:* a step renders without focusing its heading, or the heading element survives a change of text.

- **INV-3** — Every step has a working exit to `/`, Copying while paused included, and every step but the first and Copying has Back. Check hides both while a start waits for its answer.
  *Test:* `frontend/src/pages/__tests__/GuidePage_steps.test.tsx`, walking each step.
  *Breaks when:* a step omits an action.

- **INV-4** — The guide never changes the cart. A cart with items is identical before and after a full run, including a copy.
  *Test:* `GuidePage_steps.test.tsx`, comparing `mame-curator:cart:v1` before and after.
  *Breaks when:* the guide calls `useCart` methods or `cart_clear_on_copy` reaches its copy.

- **INV-5** — The names sent to `/api/copy/start` are every game the current selection found: all pages, with no year filter beyond a tile's own. A fetch the user backed out of cannot move the guide or change the names.
  *Test:* `frontend/src/lib/__tests__/fetchGameNames.test.ts`, with a handler serving three pages and asserting the name count equals `total`. `GuidePage_steps.test.tsx` walks "every game" and the `best-of-1992` tile, and asserts the request URLs and the start body: no `year_min` or `year_max` for the first, and the tile's own for the second. `GuidePage_results.test.tsx` backs out of a held fetch and releases it.
  *Breaks when:* paging stops early, the Library's default year range leaks in, or a stale fetch reaches `onNames`.

- **INV-6** — The guide's dry run and start both send `APPEND`, and a copy starts when a playlist already exists. It never sends `OVERWRITE`.
  *Test:* `frontend/e2e/guide-flow.spec.ts` seeds `frontend/e2e/fixtures/data/e2e`, because the fixture's ROM folders are empty stubs and no tile matches its DAT: a zip per fixture winner in `source-roms`, and `mame.lpl` holding one other game. It takes "The best version of every game", and asserts the copy completes and the playlist holds the old entry and the new ones. `GuidePage_steps.test.tsx` asserts every request carries `APPEND`.
  *Breaks when:* the strategy stays `CANCEL`, which only the 409 path rejects, so the fixture must have a game not yet copied.

- **INV-7** — A failed name fetch, start, dry run or folder save shows its reason on the current step in a `role="alert"` element, and the user can go Back once the step has its answer. A copy that finishes with `PARTIAL_FAILURE` never shows as complete.
  *Test:* `GuidePage_failures.test.tsx`, with handlers returning 409 and 500 for each, and a stream ending in `job_finished` with `PARTIAL_FAILURE`.
  *Breaks when:* a failure leaves the step silently unchanged, or the hook drops the status.

- **INV-8** — Start is not offered when the destination cannot be written, when there is too little free space, or when nothing is new and every game already on the drive is in the playlist. It is offered when every game is on the drive and some are not in the playlist (amended 2026-11-05, mame-curator-1154).
  *Test:* `GuidePage_failures.test.tsx`, one fixture report per case, and one where `counts.new` is 0 and `counts.not_in_playlist` is not. `tests/api/test_mame_curator_1154_not_in_playlist.py` checks the dry run's count against a real playlist.
  *Breaks when:* any of the three refusing reports shows Start, or the not-in-playlist report hides it.

- **INV-9** — The stored text size is applied before first paint, every size scales rem text, and an unknown stored value gives the default.
  *Test:* `frontend/src/lib/__tests__/textSize.test.ts`, for the root value and the fallback. A test on `main.tsx`'s call order, in the `?raw` style of `LibraryPage_error_boundary.test.ts`, fails if `applyTextSize` follows `createRoot`.
  *Breaks when:* the size is applied in an effect, or a bad stored value reaches the style.

- **INV-10** — At the largest size, in a window 1280 CSS pixels wide, the guide and the Library in both views scroll in one direction only, and no game card's title is cut off by its row.
  *Test:* `frontend/e2e/large-and-narrow.spec.ts`, at `200%`, comparing `scrollWidth` with `clientWidth` on `#main`, the shell header and the grid scroller; each row's height with twice its height at `100%`; and each visible card title's bottom edge with its row's bottom edge.
  *Breaks when:* `rowHeightPx` is not scaled, or the nav does not wrap.

- **INV-11** — In simple view, the items §4.7 hides are absent from the page, and full view renders everything it does today.
  *Test:* `frontend/src/pages/__tests__/LibraryPage_view.test.tsx`, by test id and landmark for each view, and that simple view has an input with the id `filters-search`.
  *Breaks when:* a hidden item renders, or one goes missing from full view.

- **INV-12** — In simple view, filters that differ from `DEFAULT_FILTERS` are stated on the page and can be cleared there, and the page says how many games match.
  *Test:* `LibraryPage_view.test.tsx`: set a genre in full, switch to simple, assert the notice, clear it, assert the query has no genre. A handler with `total` over the page size asserts the "N games" line.
  *Breaks when:* a non-default filter narrows the grid with no notice, or the count is missing or counts only the games loaded so far.

- **INV-13** — The folder chosen in the guide passes the same server path validation as Settings, and the guide cannot browse outside the existing allowlist without the existing grant confirmation.
  *Test:* `GuidePage_steps.test.tsx` asserts the save goes through `PATCH /api/config` and a `fs_sandboxed` listing shows `FsBrowser`'s confirmation.
  *Breaks when:* the guide adds its own write route or skips the grant.

- **INV-14** — In setup mode, only the §4.8 step is reachable, and `GUIDE_SEEN_KEY` stays unset.
  *Test:* `GuidePage_entry.test.tsx`, with `setup_required: true`.
  *Breaks when:* the guide offers games that cannot load, or marks itself seen before setup is done.

## 6. Failure modes

- **`/api/games` or a page of it fails mid-way:** no copy starts, the step shows the reason, and Back works (INV-7).
- **The library changes between the count and the copy:** the names are fetched when the user presses "Copy these". The Check step's counts are the ones they act on. If the library changes while the names are being read (the total moves, or the pages run out early), the step says so and no copy starts. Repeated names are dropped.
- **The copy crashes:** `job_aborted` carries a reason other than `CANCELLED`. The Copying step says the copy did not finish, in a `role="alert"` element, with the reason and a link to `/activity`.
- **The status stream drops:** the step says so in a `role="alert"` element while the browser reconnects. If the stream closes for good, it says the connection is lost and the copy may still be running, and offers no controls.
- **A pause, resume or stop fails:** the step says so in a `role="alert"` element and keeps its controls.
- **A copy is already running:** the start's error is shown (INV-7). The guide does not attach to the other job, because `useCopySession` has no resume.
- **The page is reloaded or closed during a copy:** the copy carries on at the server. When the guide opens again, `useCopySession` asks `GET /api/copy/current` and takes up a copy still running or paused, so the guide opens on its Copying step with that copy's controls (mame-curator-1158). This matches the Library's `CopyModal` today, and the guide says so on the Copying step: "You can close this page. The copy will carry on." While paused it says instead: "The copy is paused. If you leave, open the guide or the Library to come back to it."
- **A playlist the server cannot read (legacy format or damaged):** `POST /api/copy/start` refuses with a 409 `playlist_unreadable` and the playlist stays as it was (mame-curator-1152). The dry run refuses the same way, so Check shows the reason before Start (mame-curator-1154). The guide shows either error like any other (INV-7) and adds no handling of its own.
- **A game whose chosen version changed since the last copy:** the new version is added beside the old in the playlist, and both zips stay. The guide builds no `append_decisions`, and no frontend code does today. The user accepted this for now on 2026-10-30.
- **The destination is removed after the Where step:** the copy recreates it when a parent folder exists. Otherwise Check reports `dest_writable` false.
- **A read-only destination:** Check passes, because `dest_writable` tests only that the path is, or can sit under, a directory (mame-curator-1153). The copy then fails while running.
- **No genres, or an empty group:** a group with no games says so on "What that finds" and offers only Back.
- **`localStorage` unavailable:** size and view use defaults; the guide opens on each load.

## 7. Tests

| Invariant | Test |
|---|---|
| INV-1, INV-14 | `frontend/src/pages/__tests__/GuidePage_entry.test.tsx` |
| INV-2 | `frontend/src/components/guide/__tests__/GuideStep.test.tsx` |
| INV-3, INV-4, INV-7, INV-8, INV-13 | `frontend/src/pages/__tests__/GuidePage_steps.test.tsx`; `GuidePage_failures.test.tsx` for INV-7 and INV-8 |
| INV-5 | `frontend/src/lib/__tests__/fetchGameNames.test.ts`, `GuidePage_steps.test.tsx` and `frontend/src/pages/__tests__/GuidePage_results.test.tsx` |
| INV-6 | `GuidePage_steps.test.tsx` and `frontend/e2e/guide-flow.spec.ts` |
| INV-9 | `frontend/src/lib/__tests__/textSize.test.ts` |
| INV-10 | `frontend/e2e/large-and-narrow.spec.ts` |
| INV-11, INV-12 | `frontend/src/pages/__tests__/LibraryPage_view.test.tsx` |
| INV-8 (the dry run's count) | `tests/api/test_mame_curator_1154_not_in_playlist.py` |

**Existing tests that change:** the simple view is the default, so `_libraryPageFixtures.tsx` and `frontend/e2e/*.spec.ts` set `LIBRARY_VIEW_KEY` to `full` and `GUIDE_SEEN_KEY`, so they keep testing today's page. `LibraryPage_error_boundary.test.ts` and `landmark_labels.test.tsx` read `LibraryPage.tsx` as text, so its modals stay in that file.

Each new test must be seen to fail before its code exists. `frontend/e2e` does not run in `local-CI.sh` or CI, so INV-6 and INV-10 run by hand with `cd frontend && npm run build && npm run e2e`, because Playwright serves `frontend/dist`; §10 says so.

## 8. Alternatives considered (and rejected)

- **A tour of pop-up notes over the current page.** The user rejected it on 2026-10-30. The clutter stays on screen, and pop-ups are hard to follow when magnified.
- **One big "copy everything" button.** The user rejected it as the first screen on 2026-10-30, because it gives no choice. It survives as the guide's first option.
- **Building the selection through the cart.** It would overwrite or mix with a user's own cart, and carries `MAX_CART_SIZE`. Rejected for INV-4.
- **Storing text size in `config.yaml`.** It would apply after first paint and flash small text. Rejected for INV-9. The cost is that the size does not travel in a Backup export.
- **Browser zoom alone.** It offers no starting size and must be set by someone who can already read the page. The app's own default is larger.
- **All four wizards in one spec.** Rejected because the picture half of mame-curator-1146 needs new backend work, and a merged spec would delay what the user needs first.

## 9. Out of scope

- First-time setup wizard — tracked by mame-curator-1145.
- Picture and version wizard — tracked by mame-curator-1146.
- Settings wizard — tracked by mame-curator-1147.
- The Library's silent copy refusal — tracked by mame-curator-1148.
- The Library's hidden undated games — tracked by mame-curator-1150.
- Add all's review-state gap — tracked by mame-curator-1151.
- Renaming the Walkthrough mode toggle — deferred; not yet queued. Simple view hides it.
- Screen-reader polish of the existing Library, `axe-core` in CI, and contrast themes — deferred; not yet queued.

## 10. What checks this

| Rule | What catches a breach |
|------|----------------------|
| INV-1, INV-14 | `GuidePage_entry.test.tsx` |
| INV-2 | `GuideStep.test.tsx` |
| INV-3, INV-4, INV-7, INV-8, INV-13 | `GuidePage_steps.test.tsx`; `GuidePage_failures.test.tsx` for INV-7 and INV-8 |
| INV-5 | `fetchGameNames.test.ts`, `GuidePage_steps.test.tsx`, `GuidePage_results.test.tsx` |
| INV-6 | Partial: `GuidePage_steps.test.tsx` catches a wrong strategy in CI; the real repeat copy is `guide-flow.spec.ts`, which no gate runs |
| INV-9 | `textSize.test.ts` |
| INV-10 | **nothing automatic** — `large-and-narrow.spec.ts` runs by hand, because no gate runs `frontend/e2e` |
| INV-11, INV-12 | `LibraryPage_view.test.tsx` |
| INV-8 (the dry run's count) | `test_mame_curator_1154_not_in_playlist.py` |
| Large text and the one-column layout read well for this user | **nothing** — only the user can judge this, on the running app |

## 11. Cross-doc impact

- `CHANGELOG.md`: a user-facing entry.
- `docs/help/01-getting-started.md` and `02-choosing-games.md`: describe the guide and the simple view.
- `README.md`: screenshots and first-run description, if they show the old first screen.
- `docs/specs/P14-review-state.md` and `docs/specs/P15-cart-curated-library.md` name `LibraryPage.tsx`. Their behaviour holds in full view; no clause changes.
- `frontend/screenshots/`: set the same storage keys so screenshots stay stable.

## 12. Cold-eyes loop log

Rows live in `../reviews/mame-curator-1144-guided-library-loop-log.md`.

## 13. Migration / compatibility

Three new `localStorage` keys, no config or API change. An existing user sees the guide once, at the larger text size, in simple view. The `/start` route and the storage keys are the only new names other work binds to; mame-curator-1145 to mame-curator-1147 reuse `GuideStep`.
