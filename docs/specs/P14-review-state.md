# P14 — Per-game review state spec

**Status:** shipped 2026-05-17 (tag `P14-complete`).
**Companion docs:** [ROADMAP.md](../../ROADMAP.md) entry `mame-curator-1014` · [Coding standards](../standards/coding-standards.md) · [Commits standard](../standards/commits.md).
**Dependencies:** P06 ✅ (frontend MVP), P04 ✅ (API).
**Origin:** user-2026-05-04 — "When I mentioned sessions I meant more in terms of I went through all games A to C."

## Contract

Each MAME machine carries one of four review states: `pending` (the default), `reviewed`, `skipped`, `needs-decision`. Users mark games with the **R / S / ?** keys; arrow keys move a focus ring between cards in the library grid and into the alternatives drawer. The `/library` header shows an `X / Y handled` progress chip scoped to the current filter set, plus a `Currently: <letter|decade>` sub-chip when walkthrough auto-advance is on. Auto-advance is on by default and can be toggled off in the header.

State persists across sessions on disk; it is **not** scoped to the active session — a game marked Reviewed from the catalogue view is also Reviewed when seen through an "80s shooters" session. State changes append events to the existing `data/activity.jsonl` log.

## Out of scope (YAGNI guardrails)

The following are deliberately not addressed by P14:

- Cross-device sync / cloud backup of state.
- Per-session state (state is global).
- Sound effects or motion beyond Radix defaults.
- Bulk operations such as "mark all currently-visible as reviewed".
- Multi-step undo (the toggle gives single-step revert).
- Pruning state entries for games no longer in the DAT — entries are tolerated on load and filtered out at use time.
- Help-overlay shortcut. `?` is currently free and P14 claims it; a future help overlay must pick a different key.

## Module layout

New files:

```
src/mame_curator/filter/review_state.py        # ReviewState model + load helper
# NOTE (promoted 2026-06-30, mame-curator-1061): the module-co-located
# contract now lives at src/mame_curator/filter/review_state_spec.md —
# the live audit surface. This P14 doc remains the historical design
# record.
tests/filter/test_review_state.py
tests/api/test_state_routes.py
tests/api/test_review_state_parity.py          # INV-12 parity test (lives under tests/api/, not tests/contract/)
frontend/src/hooks/useGameGridFocus.ts         # absorbs LibraryGrid's existing FP21-T roving-tabindex state + adds findNextPending
frontend/src/hooks/useReviewState.ts           # postState / deleteState mutations + cache hydration
frontend/src/hooks/__tests__/useGameGridFocus.test.tsx
```

(The badge is three new entries in `GameCard.tsx`'s existing `BADGE_LABELS` /
`BADGE_ICONS` maps — no new component file is needed. Frontend tests for the
review-state surface live alongside the components that change: `GameCard.test.tsx`,
`FiltersSidebar.test.tsx`, `LibraryPage.test.tsx`, `AlternativesDrawer.test.tsx`.)

Touched files:

```
src/mame_curator/api/state.py                  # WorldState gains review_state field; replace_world() gains review_state= kwarg + recompute trigger
src/mame_curator/api/routes/curate.py          # POST / DELETE / GET /api/state endpoints
src/mame_curator/api/routes/games.py           # GET /api/games accepts ?review_state= (badges stay frontend-only)
src/mame_curator/api/schemas_overrides.py      # StateView, StatePostRequest, ReviewStateValue, ReviewStateFilter (re-exported from api/schemas.py)
# NOTE: `src/mame_curator/filter/runner.py` is NOT modified — review-state
# filter applies per-request in api/routes/games.py against world.filter_result,
# not inside run_filter(). See §"Filter (per-request)" for rationale.
src/mame_curator/copy/types.py                 # ActivityEventType gains REVIEW_STATE; new ReviewStateDetails; ActivityDetails union extended
frontend/src/api/types.ts                      # mirrors StateView, StatePostRequest, ReviewStateValue, ReviewStateFilter (backend-mirrored); adds frontend-only ReviewBadgeKind
frontend/src/hooks/useReviewState.ts           # NEW — postState / deleteState mutation hooks + cache hydration (mirrors useSessions / useAlternatives)
frontend/src/components/library/GameCard.tsx   # parallel REVIEW_BADGE_LABELS / REVIEW_BADGE_ICONS maps, optional reviewState prop
frontend/src/components/library/LibraryGrid.tsx # adopts useGameGridFocus (replaces internal activeIndex); extends existing onKeyDown with R/S/? cases; receives reviewState + onSetReviewState / onClearReviewState callbacks as props
frontend/src/components/library/FiltersSidebar.tsx  # RadioGroup-based picker for review state (ToggleGroup primitive is NOT in components/ui/)
frontend/src/pages/LibraryPage.tsx             # hydrates useReviewState; passes mutation callbacks + walkthrough flag to LibraryGrid; renders progress chip + walkthrough toggle in header
frontend/src/components/alternatives/AlternativesDrawer.tsx  # new highlightedRowIndex state + own useKeyboard registration + AlternativeRow gains data-highlighted styling (component is a shadcn `Sheet`, not a bare Dialog)
frontend/src/strings_internal.ts               # see "Strings to add" table below (NOT strings.ts — that file is a 14-line re-export facade; the catalogue lives in strings_internal.ts)
```

All file-size caps from `coding-standards.md` § 2 apply — soft 300 / hard 500 Python, soft 200 / hard 350 frontend. Projected sizes after P14:

| File | Before | After (projected) | Cap | Status |
|---|---|---|---|---|
| `useGameGridFocus.ts` (new; absorbs LibraryGrid's roving-tabindex + adds `findNextPending`) | 0 | 100–140 | 350 | clean |
| `useReviewState.ts` (new; mutations + cache hydration) | 0 | 50–80 | 350 | clean |
| `LibraryGrid.tsx` | 232 | ~250 (loses internal `useState(0)` + `move()` + clamp, gains R/S/? cases in onKeyDown + reviewState prop) | 350 | over soft, under hard |
| `AlternativesDrawer.tsx` | 179 | ~215 | 350 | over soft, under hard |
| `GameCard.tsx` | 170 | ~195 | 350 | clean |
| `FiltersSidebar.tsx` | (existing) | +~30 (RadioGroup section) | 350 | budget OK |
| `LibraryPage.tsx` | 509 (pre-existing hard-cap excess) | ~535 (header chip + walkthrough toggle + `useReviewState` hookup + callbacks-to-LibraryGrid) | 350 | pre-existing breach; not introduced by P14 |

`LibraryPage.tsx` is already over the hard cap and is not in the DS02 acknowledged-exceptions list. P14 adds ~25 lines (header chip + walkthrough toggle + hook wiring); the page's existing breach is a follow-up concern, not a P14 blocker. The implementer should keep new code as compact as possible (extract a small `LibraryHeader.tsx` if convenient) — but this is opportunistic, not a P14-scope requirement.

## Data model

### On-disk format — `data/state.yaml`

Sparse store; pending = absence:

```yaml
state:
  sf2: reviewed
  pacman: skipped
  galaga: needs-decision
```

Two-space indent matches `overrides.yaml`. Missing file = empty state (no error). Schema violations raise `ReviewStateError`.

### Pydantic model — `src/mame_curator/filter/review_state.py`

```python
from enum import StrEnum
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field


class ReviewStateValue(StrEnum):
    """Storage values — what `state.yaml` ever holds.

    `pending` is the sparse default and is intentionally absent from this
    enum: a game in pending state has NO entry in `state.yaml`.
    """

    REVIEWED = "reviewed"
    SKIPPED = "skipped"
    NEEDS_DECISION = "needs-decision"


class ReviewStateFilter(StrEnum):
    """Query-parameter values for the filter pipeline.

    Distinct from `ReviewStateValue` because the filter accepts two
    sentinel values (`all`, `pending`) that never appear on disk.
    """

    ALL = "all"
    PENDING = "pending"
    REVIEWED = "reviewed"
    SKIPPED = "skipped"
    NEEDS_DECISION = "needs-decision"


class ReviewState(BaseModel):
    """Per-game review state. Frozen; mutations create a new instance.

    Mirrors `Overrides` (`alias="overrides"`): the dict field is named
    `entries` in code but serialises under the top-level YAML key `state`,
    so `state.yaml` reads `state: {sf2: reviewed, ...}` while in-Python
    we keep the name decoupled from the file format.
    """

    model_config = ConfigDict(frozen=True, extra="forbid", populate_by_name=True)

    entries: dict[str, ReviewStateValue] = Field(default_factory=dict, alias="state")


class ReviewStateError(Exception):
    """Raised on malformed state.yaml."""


def load_review_state(path: Path) -> ReviewState:
    """Load state from YAML; missing file → empty ReviewState."""
```

`load_review_state` mirrors `load_overrides` exactly (`src/mame_curator/filter/overrides.py:27`): missing file returns empty model, empty / `null` top-level returns empty model, non-mapping raises `ReviewStateError`, schema violations re-raised as `ReviewStateError`.

### `WorldState` integration

`src/mame_curator/api/state.py` — the `WorldState` Pydantic class gains one field, placed beside `overrides` / `sessions` / `notes`:

```python
class WorldState(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", arbitrary_types_allowed=True)
    ...
    overrides: Overrides
    sessions: Sessions
    review_state: ReviewState        # NEW
    ...
```

`replace_world()` (same module) is **extended** in this phase — its current signature is `(*, base, config=None, overrides=None, sessions=None, notes=None, rerun_filter=False)` and does not yet accept review-state. P14 adds:

```python
def replace_world(
    *,
    base: WorldState,
    config: AppConfig | None = None,
    overrides: Overrides | None = None,
    sessions: Sessions | None = None,
    notes: Mapping[str, str] | None = None,
    review_state: ReviewState | None = None,   # NEW — passive field swap; does NOT re-run filter pipeline
    rerun_filter: bool = False,
) -> WorldState: ...
```

**The filter-recompute trigger is NOT broadened to cover `review_state`.** This is the key architectural fact: review state does not gate machine eligibility — every machine in the DAT is eligible regardless of whether it has been reviewed. `world.filter_result` (the materialised eligible set, produced by `run_filter()`) is independent of `world.review_state`. A `replace_world(review_state=...)`-only swap therefore leaves `filter_result` untouched. The new field is passed through to the returned `WorldState` and nothing else is recomputed. (The allowlist short-circuit at `compose_allowlist`, load-bearing per FP09 Cluster R H2, is likewise untouched.)

The `?review_state=` filter that DOES narrow the visible set is applied per-request in `api/routes/games.py` against `world.review_state.entries` and the already-computed `world.filter_result` — see "Filter (per-request)" below.

## API contract

Three new routes, registered on the `curate.py` router. All three mirror the overrides/sessions pattern of the same file.

### `POST /api/state` — set a non-pending state

Request body (`StatePostRequest`):

```json
{ "short_name": "sf2", "state": "reviewed" }
```

`state` ∈ `{reviewed, skipped, needs-decision}`. Setting `pending` is rejected — use `DELETE` to clear.

```python
@router.post("/api/state", response_model=StateView)
async def post_state(body: StatePostRequest, request: Request) -> StateView:
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world

        # Inline the existing `if name not in world.machines: raise ...`
        # pattern (games.py:312-313 et al.) — no new helper.
        if body.short_name not in world.machines:
            raise GameNotFoundError(f"game not found: {body.short_name!r}")

        previous = world.review_state.entries.get(body.short_name)

        # INV-13: skip the write + activity event when the request is a
        # no-op (same state already recorded). Return current state, 200.
        if previous == body.state:
            return StateView(entries=dict(world.review_state.entries))

        entries = dict(world.review_state.entries)
        entries[body.short_name] = body.state
        # Validate by field name (matches `routes/curate.py:70` calling
        # `Overrides.model_validate({"entries": entries})`). The `alias="state"`
        # is the YAML key on disk; in code, the field name `entries` is what
        # the existing Overrides pattern passes.
        new_state = ReviewState.model_validate({"entries": entries})

        # Disk-write order under partial failure: persist before activity
        # before world swap. If yaml write raises, no activity event is
        # appended and no world swap happens — caller sees 500 with state
        # unchanged. If activity append raises after persist succeeds, the
        # on-disk state is ahead of the activity log; recovery walks the
        # YAML (the source of truth) on next startup.
        _persist_review_state(world, new_state)
        append_activity(_build_review_event(body.short_name, body.state, previous),
                        log_path=world.data_dir / "activity.jsonl")

        new_world = replace_world(base=world, review_state=new_state)
        set_world(request, new_world)
        return StateView(entries=dict(new_state.entries))
```

The two private helpers introduced in this phase:

- `_persist_review_state(world, new_state)` — atomic YAML write via the existing `write_yaml_atomic` (`api/persist.py:155`); see "Snapshot policy" below for why this skips `snapshot_files()`.
- `_build_review_event(short_name, state, previous)` — constructs the `ActivityEvent` with the new tagged-union details payload (see "Activity log integration").

The append uses the existing helper `append_activity()` from `src/mame_curator/copy/activity.py:50`.

### `DELETE /api/state/{short_name}` — clear to pending

Removes the entry from the sparse store. Idempotent — `DELETE` on a game already at pending returns 200 with current state and writes no activity event. `short_name` must resolve to a known machine; unknown → 404 (`GameNotFoundError` / `code: "game_not_found"`).

A no-op DELETE (entry was already absent) also skips `_persist_review_state` since the state dict is unchanged — avoids touching the file's mtime on a keypress that did nothing.

### `GET /api/state` — full state map

Returns `StateView { entries: {[shortname]: ReviewStateValue} }`. Used by frontend cache hydration on page load.

### Errors

- Unknown `short_name` → 404 `{code: "game_not_found", detail: "..."}` (reuses the existing `GameNotFoundError` from `src/mame_curator/api/errors.py:137-140` — no new code).
- Invalid `state` enum on POST → 422. `pending` is rejected by Pydantic enum validation **before the handler runs** (the `state` field is typed `ReviewStateValue`, which excludes `pending` by design) — the 422 envelope is FastAPI's standard validation error, not a hand-rolled rejection.
- Body shape mismatch → 422.
- `?review_state=` query param with an unknown value → 422 (Pydantic enum validation on `ReviewStateFilter`).
- Disk-write failures → 500 (yaml write raises bare `OSError`; the `append_activity` call raises typed `ActivityLogError` — a `CopyError` subclass — on its own write failures; both reach FastAPI's default 500 handler).

P14 introduces **no new error codes**. Frontend `strings.ts` does not need additions on the error-code side, only for the new user-facing copy (see "Strings to add" below).

## Filter (per-request, in `api/routes/games.py`)

`GET /api/games` gains one query parameter:

```
?review_state=all|pending|reviewed|skipped|needs-decision    (default: all)
```

Typed as `ReviewStateFilter` (the 5-value enum; see "Pydantic model" above). Applied **per-request inside the route handler**, NOT inside `run_filter()`:

```python
# In src/mame_curator/api/routes/games.py, after the existing filter slice:
if review_state != ReviewStateFilter.ALL:
    entries = world.review_state.entries
    if review_state == ReviewStateFilter.PENDING:
        # short_name not in the sparse map = pending
        machines = [m for m in machines if m.short_name not in entries]
    else:
        # entry must match the requested value
        target = ReviewStateValue(review_state.value)
        machines = [m for m in machines if entries.get(m.short_name) == target]
```

This sits on top of the slice already returned by the world's `filter_result` — every game whose state-filter passes still has to be in `world.filter_result`. The two filters compose (eligibility from `run_filter`, then visibility from review-state).

Why per-request and not in `run_filter()`: `run_filter` produces the materialised eligible set used by every page load until `replace_world` runs — caching at world-build cost, not per-request cost. Review state is a fast-mutating per-request slice (the same world can serve `?review_state=pending` to one request and `?review_state=reviewed` to the next without rebuilding `filter_result`). Folding it into `run_filter` would force a full re-filter per keypress.

`src/mame_curator/filter/spec.md`'s filter-stage table is **not** modified — there is no new run_filter stage. The per-request layer is documented in `api/routes/games.py`'s docstring.

**Frontend ↔ backend pending parity (INV-12).** The set of pending candidates the walkthrough cycles through must equal the set returned by `GET /api/games?review_state=pending&<current other filter params>`. The frontend computes the next-pending index by walking the locally cached `games[]` array (which already reflects the active filter set) and skipping any short-name present in the cached `reviewState.entries` map — identical predicate to the backend route.

## Frontend layout

### Segmented filter — `FiltersSidebar.tsx`

New top section above the existing `Only contested / Only overridden / …` switches:

```
Review state
( ) All  ( ) Pending  ( ) Reviewed  ( ) Skipped  ( ) Needs decision
```

Implementation: shadcn `RadioGroup` from `@/components/ui/radio-group` (already in the project — `frontend/src/components/ui/radio-group.tsx`). The five radios sit in a horizontal flex row styled as a segmented control via Tailwind (rounded outer border, individual items with `data-state=checked` background tint). `ToggleGroup` is **not** in `frontend/src/components/ui/` and is not added by P14 — using the existing primitive avoids a scope expansion.

The user-facing labels ("All", "Pending", "Reviewed", "Skipped", "Needs decision") come from `strings.ts` (not from `.replace('-', ' ')` on the enum value) — the kebab-case wire value `needs-decision` and the two-word display label "Needs decision" are decoupled.

State carried in the existing component-level filter state:

```ts
interface FilterSidebarState {
  ...existing fields...
  reviewState: 'all' | 'pending' | 'reviewed' | 'skipped' | 'needs-decision'
}
```

Filter state stays component-local (mirroring the existing `onlyContested` / `onlyOverridden` switches — those don't round-trip through the browser URL either; the URL state is the responsibility of a future "shareable view" enhancement, out of scope for P14). `URLSearchParams` is used only on the outbound `GET /api/games` request to send `?review_state=…` to the backend.

### Badge — `GameCard.tsx`

| State value | Icon (Lucide) | Tint |
|---|---|---|
| `reviewed` | `CheckCircle` | `text-emerald-500` |
| `skipped` | `Ban` | `text-rose-500` |
| `needs-decision` | `HelpCircle` | `text-amber-500` |

The three Tailwind utilities (`text-emerald-500`, `text-rose-500`, `text-amber-500`) are part of Tailwind v4's default palette and resolve against the project's `@theme inline` block in `frontend/src/index.css`, which only declares *semantic* tokens additively — the colour palette is not overridden. Pre-existing use of similar utilities (`border-amber-500/40` in `frontend/src/components/library/ListxmlBanner.tsx:29`) confirms the palette is reachable.

**Rendering path is frontend-local, not backend-emitted.** Unlike the existing five badges (`contested` / `overridden` / `chd_missing` / `bios_missing` / `has_notes`) — which the backend `_badges()` function emits onto each `GameCard` row in `GET /api/games`, and which the bidirectional type-sync gate keeps in lockstep with the TS `Badge` enum — the three review-state badges are computed entirely on the frontend from the locally cached review-state map. The reason: optimistic UI — when the user presses `R`, the badge must appear in the same frame as the keypress, before the backend round-trip completes. Reading from the local cache (which React Query's `onMutate` updates synchronously) achieves this; waiting for the next games-list refetch would not.

**The review-state badges are NOT added to the `Badge` enum.** Adding them there without a backend emitter would fail the bidirectional type-sync gate (`tools/check_api_types_sync.py` — Pydantic and TS must each contain every field the other contains; an enum value present on the TS side but absent on the backend is a CI failure). Instead the spec introduces a frontend-only type:

```ts
// frontend/src/api/types.ts
export type ReviewBadgeKind = 'reviewed' | 'skipped' | 'needs-decision'
```

The `BADGE_LABELS` / `BADGE_ICONS` maps in `GameCard.tsx` gain a parallel `REVIEW_BADGE_LABELS` / `REVIEW_BADGE_ICONS` pair — **not** merged into one map keyed by `Badge | ReviewBadgeKind`. Reason: the existing maps are `Record<Badge, …>`, which gives TS exhaustiveness checks across the five backend-emitted values; merging would weaken that guarantee for the existing five.

Concretely: `GameCard` accepts a new `reviewState?: ReviewStateValue` prop. `LibraryPage` derives it via `reviewState.entries[card.short_name] ?? undefined`, where `reviewState` is the hydrated value from `useReviewState()` (cache key `['reviewState']`; initial fetch via `GET /api/state`). The component renders backend `badges[]` first (existing five) then conditionally appends a single review-state badge if `reviewState` is set. The badge slot reuses the existing 6×6 top-right `<li>` pattern; the per-state tint is applied via Tailwind class on the icon.

### Focus + grid keyboard — extend `LibraryGrid.tsx`'s existing FP21-T model

**Key existing fact:** `LibraryGrid.tsx` already owns grid focus via the FP21-T roving-tabindex pattern. It holds `[activeIndex, setActiveIndex] = useState(0)` (line 84), a clamp effect when `cards` shrinks (lines 87–92), a `move()` helper that updates `activeIndex` and scrolls the virtualizer, and a React `onKeyDown` prop on the grid root `<div role="grid">` (line 181) that handles ArrowLeft/Right/Up/Down + Home + End + Enter (lines 110–152). P14 **extends** this — it does NOT introduce a second focus system.

The new hook `frontend/src/hooks/useGameGridFocus.ts` factors the existing roving-tabindex logic out of `LibraryGrid` into a reusable hook (single source of truth), and adds two methods P14 needs:

```ts
export function useGameGridFocus(
  cards: GameCardType[],
  reviewState: ReviewState,        // for the findNextPending predicate
) {
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)   // grid root is a <div role="grid">
  const columnsRef = useRef(1)                         // recomputed via ResizeObserver

  // Existing FP21-T behaviour, moved verbatim from LibraryGrid.tsx:
  // - clamp activeIndex when cards.length shrinks
  // - move(direction) — arrow / home / end
  // - scrollActiveIntoView() — virtualizer hand-off

  const findNextPending = (startIndex: number) => { ... }   // NEW: P14 walkthrough advance
  const setActive = (idx: number) => { ... }                  // NEW: rename of setActiveIndex with bounds check

  return { activeIndex, containerRef, move, findNextPending, setActive }
}
```

- `LibraryGrid.tsx` is refactored to call `useGameGridFocus(cards, reviewState)` instead of holding its own `useState(0)` + `move()` + clamp effect. The component's `onKeyDown` still owns the **key→action wiring** (R / S / ? cases added; arrow keys delegate to `move()`); the hook owns the **focus state**. This keeps `LibraryGrid`'s existing tests passing with minimal churn.
- `containerRef` attaches to the existing grid root `<div role="grid">`; the `ResizeObserver` recomputes `columnsRef.current` from `getBoundingClientRect()` / item width whenever the layout changes.
- `findNextPending(startIndex)` walks `cards` from `startIndex` forward, returning the index of the first whose state is `pending` (i.e. `short_name ∉ reviewState.entries`). Returns `null` at end-of-list. **Always parameterised** — never reads `activeIndex` internally, because callers that invoke it right after a state mutation need to skip the just-marked card before its updated state has propagated to the `cards` array.
- R / S / ? key handling lives inside the existing `onKeyDown` prop on the grid root (React event, not `useKeyboard`) — keyboard wiring stays where the focus state lives. The drawer registers its own `useKeyboard` since the drawer has no existing keyboard surface; the two surfaces (React onKeyDown for grid, document-level useKeyboard for drawer) don't overlap because the grid's onKeyDown only fires when grid focus is held, and the drawer focus-traps via Sheet (Radix Dialog) when open.

### Header chip — `LibraryPage.tsx` (header block, between the active-session pill and `LayoutSwitcher`)

The header gains two siblings:

```tsx
<ProgressChip games={games} reviewState={reviewState} />
<WalkthroughToggle value={walkthrough} onChange={setWalkthrough} />
```

- `ProgressChip` reads non-pending count from the games array currently rendered in the grid (after filtering) and renders `1,234 / 26,539 handled · 4.6%`. Counts are cheap (one pass over the slice already in memory).
- `WalkthroughToggle` is a small `Switch` with the label "Walkthrough mode"; persists to `localStorage['mame-curator:walkthrough-mode']` (default `true`). Same pattern as the theme / layout switchers — no backend roundtrip.

**No "Currently: A / 1980s" sub-chip in v1.** Earlier draft tied a contextual sub-chip to `LibraryPage`'s sort key, but `LibraryPage` has **no sort state today** (verified: no `sortKey` in the page component, no sort field in `useGames` `GamesQuery`, only a `default_sort` config preference that the page never reads). The sub-chip is deferred to a later phase that adds a sort selector. Until then, the walkthrough flow advances within the existing list order (alphabetical by short_name as returned by `GET /api/games`).

### Keyboard bindings — split by surface

Two surfaces, two registration styles:

**Grid (`LibraryGrid.tsx`'s existing `onKeyDown` prop on `<div role="grid">`).** Extend the existing handler — same React event already wired for arrows / Home / End / Enter. New cases:

| `event.key` | Action |
|---|---|
| `r` | toggle Reviewed on `cards[activeIndex]` (via mutation callback prop) |
| `s` | toggle Skipped |
| `?` | toggle Needs-decision |

Arrow keys keep their existing behaviour. The grid's onKeyDown only fires when grid focus is held — when the search input has focus, the keydown stays on the input and never reaches the grid. No `isModifiable` check needed (React onKeyDown is naturally scoped to the focused element's bubble path).

**Drawer (`AlternativesDrawer.tsx`).** Uses `useKeyboard` (the drawer has no existing keyboard surface). Registered on drawer-mount, unmounts on close. Bindings:

| Combo | Action |
|---|---|
| `r` / `s` / `?` | toggle state on the highlighted drawer row |
| `ArrowUp` / `ArrowDown` | move `highlightedRowIndex` within drawer |

The drawer is a shadcn `Sheet` (Radix Dialog focus-trap), so when open, document-level useKeyboard handlers fire only with focus inside the drawer. There is no race with the grid's React onKeyDown.

Handler logic (grid side, sketch):

```ts
// Inside LibraryGrid's onKeyDown:
if (e.key === 'r' || e.key === 's' || e.key === '?') {
  e.preventDefault()
  const card = cards[activeIndex]
  const next = keyToState(e.key)                       // 'r' → 'reviewed' etc.
  const current = reviewState.entries[card.short_name]
  const startedAtIndex = activeIndex

  if (current === next) {
    onClearReviewState(card.short_name)                // callback prop
    // No walkthrough advance on toggle-to-pending; the just-cleared
    // card is itself pending now.
  } else {
    onSetReviewState(card.short_name, next)            // callback prop
    if (walkthrough) {
      const nextIdx = findNextPending(startedAtIndex + 1)
      if (nextIdx === null) toast.success(strings.library.walkthroughCaughtUp)
      else setActive(nextIdx)
    }
  }
  return
}
```

`onSetReviewState` / `onClearReviewState` are mutation callbacks supplied by `LibraryPage` (which holds the React Query `useReviewState()` hook). `walkthrough` is also a prop from `LibraryPage` (sourced from `localStorage`). The `findNextPending(startIndex)` signature is load-bearing: walking from `activeIndex + 1` guarantees the just-marked card is skipped regardless of when its updated state lands in the `cards` array on the next render — closes the race the naive `findNextPending()` (start-from-current) would have.

**Drawer behaviour.** `AlternativesDrawer` is implemented with the shadcn `Sheet` primitive (`@/components/ui/sheet`), which wraps Radix `Dialog` internally and inherits the focus-trap. Inside the drawer:

- `↑` / `↓` move a `highlightedRowIndex` between the alternatives (parent + clones presented as rows). Highlight uses an existing-style outline (mirror the `focused?` prop visual on `GameCard`).
- `r` / `s` / `?` from inside the drawer call the same mutations on the highlighted row's `short_name` — drawer registers its own `useKeyboard` bindings scoped to its mount lifetime, with the `if (editing) continue` guard inside `useKeyboard.ts` (line 78) automatically suppressing bindings while focus sits in a text input.
- `Esc` (Sheet default) closes the drawer; the grid's roving-tabindex restores focus to the originating card automatically.

The drawer's `r / s / ?` handlers do **not** auto-advance — the user typically opens the drawer to compare clones individually, not to walk through them. Per-clone state is the intended model (each clone is its own state entry; reviewing `sf2ce` does not mark `sf2t`).

**No listener-overlap concern.** Grid R/S/? is a React `onKeyDown` prop on the `<div role="grid">` root; it fires only when grid focus is held. Drawer R/S/? is a document-level `useKeyboard` listener; while the drawer is open, Sheet's focus-trap keeps DOM focus inside the drawer so the grid's onKeyDown never fires for those keypresses. The two surfaces are physically scoped by focus — no guard variable needed.

**Keyboard-layout assumption.** Both the grid's React `onKeyDown` and the drawer's `useKeyboard` match by `event.key`, which is layout-dependent: on US QWERTY, `Shift+/` yields `event.key === '?'` and the `?` binding fires. On AZERTY / German / other layouts, `?` may sit behind a different physical chord or no single chord at all. P14 v1 assumes US layout; non-US layouts get R / S working (single letter keys, layout-independent) but `?` may be unreachable. A follow-up could match `event.code === 'Slash' && event.shiftKey` for layout independence; out of scope for v1.

### Optimistic UI

The mutations use React Query's `onMutate` / `onError` rollback pattern. Cache key is `['reviewState']` (not the overloaded `['state']`) to align with the existing `['games']` / `['sessions']` / `['facets']` keys in the project:

```ts
useMutation({
  mutationFn: postReviewState,
  onMutate: async (body) => {
    await queryClient.cancelQueries({ queryKey: ['reviewState'] })
    const was = queryClient.getQueryData<StateView>(['reviewState'])
      ?.entries[body.short_name]
    queryClient.setQueryData<StateView>(['reviewState'], (old) =>
      putMark(old, body.short_name, body.state),
    )
    return { shortName: body.short_name, was }
  },
  // Puts back this game's mark only, so a change to another game made
  // meanwhile stays.
  onError: (_err, _body, undo) => {
    if (undo) queryClient.setQueryData<StateView>(['reviewState'], (old) =>
      putMark(old, undo.shortName, undo.was),
    )
    toast.error(strings.library.stateUpdateFailed)
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['reviewState'] }),
})
```

Local state updates immediately so the badge appears and focus advances within the same frame as the keypress; rollback on backend rejection is rare and surfaces as a toast plus state revert.

Both `postReviewState` and `deleteReviewState` hooks live in `frontend/src/hooks/useReviewState.ts` (alongside the existing `useOverride` / `useSessions` hooks in `frontend/src/hooks/`). The hook also exposes the hydrated cache for downstream consumers (`GameCard` reads the per-game state from `useReviewState()` and renders the badge from local state, per the "Badge" section above).

## Activity log integration

The project already ships an `ActivityEvent` tagged-union model at `src/mame_curator/copy/types.py:318-326`:

```python
class ActivityEvent(BaseModel):
    timestamp: datetime
    event_type: ActivityEventType           # closed StrEnum (copy/types.py:210-221)
    summary: str
    session_id: str
    details: ActivityDetails                # Annotated discriminated union
```

P14 extends this in **three** small places (all in `src/mame_curator/copy/types.py`):

1. `ActivityEventType` gains one enum value: `REVIEW_STATE = "review_state"`.
2. A new `ReviewStateDetails` payload class is added, mirroring `OverrideSetDetails`:

   ```python
   class ReviewStateDetails(BaseModel):
       """`review_state` event payload (P14 emitter)."""

       model_config = ConfigDict(frozen=True, extra="forbid")
       event_type: Literal[ActivityEventType.REVIEW_STATE] = ActivityEventType.REVIEW_STATE
       short_name: str
       state: str             # post-change value: one of {reviewed, skipped, needs-decision, pending}
       previous: str          # pre-change value, same domain
   ```

   `state` and `previous` are `str` (not `ReviewStateValue`) because the activity log records the literal transition including the sentinel `"pending"` — keeping the log's domain decoupled from the storage enum (which excludes pending) avoids forcing the log readers to care about the sparse-store invariant.

3. The `ActivityDetails` `Annotated` union picks up `ReviewStateDetails`. (One line added to the union expression at `copy/types.py:304-315`.)

The serialised JSONL line is therefore:

```json
{
  "timestamp": "2026-05-16T17:46:00Z",
  "event_type": "review_state",
  "summary": "marked sf2 as reviewed",
  "session_id": "",
  "details": {
    "event_type": "review_state",
    "short_name": "sf2",
    "state": "reviewed",
    "previous": "pending"
  }
}
```

`session_id` is `""` (empty string) for review-state events. Justification on its own merits: per-game state is not scoped to any user-defined session or copy job — it is a global per-game annotation that survives session activation/deactivation. The empty string communicates "no enclosing scope" without inventing a placeholder. (No existing call site of `OverrideSetDetails` / `SessionActivatedDetails` is currently in production, so there is no "convention" to anchor against; P14 sets the precedent for non-job-scoped events.) `summary` is a short human-readable line composed at emit time (`"marked {short_name} as {state}"` / `"cleared {short_name}"`).

P14 emits one event per mutation that **changes** the in-memory map (INV-5). A no-op DELETE does not emit. The route in `src/mame_curator/api/routes/activity.py` is unchanged — the JSONL stream is already serialised per-event without route-side filtering.

Frontend rendering: `frontend/src/pages/ActivityPage.tsx` (existing) needs one new case in its event-renderer switch to format `review_state` rows (icon + caption from `strings.ts`).

## Snapshot policy

State writes do **not** call `snapshot_files()`. Justification:

- State changes are high-frequency (one per keypress; a walkthrough session can mark 100+ games in a few minutes).
- The snapshot directory `data/snapshots/` is **shared** across every writer that snapshots — overrides, sessions, config (`api/persist.py:31` — `MAX_SNAPSHOTS = 200`, LRU eviction across the whole pool, not per-file). State writes at keypress frequency would churn the pool, evicting every overrides / sessions / config snapshot within minutes.
- Recovery is covered by `activity.jsonl`: every state transition is one append-only line, so the state file can be rebuilt from activity if ever lost. A small `tools/rebuild_state_from_activity.py` script (out of scope for v1; not implemented unless needed) would walk the log.

`overrides.yaml` and `sessions.yaml` keep their existing per-write snapshot policy — those are low-frequency user-editorial mutations and snapshotting them is cheap.

**Snapshot UI caveat.** `GET /api/snapshots` lists files in `data/snapshots/`; since `state.yaml` is not snapshotted, the snapshot-listing UI will not show review-state changes and the user cannot roll back state via the snapshots view. Recovery is `activity.jsonl` replay only. The Settings → Snapshots page copy should note this (one-line caption, added to `strings.ts` as `settings.snapshots.stateExclusionNote`).

**Activity-log path invariant.** P14's emitter passes `log_path=world.data_dir / "activity.jsonl"` explicitly — it does not rely on `append_activity`'s default `Path("data/activity.jsonl")` (relative-to-CWD). Other emitters in `copy/runner.py` use the default; the two paths resolve to the same file only because the API process's CWD == config-parent (the `build_world` startup default in `api/state.py` — anchor by symbol, line numbers drift). If a future caller invokes the activity helpers from a different CWD, divergence is a silent loss. The invariant: **all emitters must funnel through `world.data_dir`** going forward; existing default-path emitters should migrate in a follow-up phase.

## Invariants (audit surface)

Each invariant below has at least one test enforcing it.

- **INV-1** `state.yaml` is sparse — only games with state ∈ `{reviewed, skipped, needs-decision}` appear. Pending entries are never written.
- **INV-2** Missing `state.yaml` returns an empty `ReviewState` with no error.
- **INV-3** All state mutations serialise via `request.app.state.world_lock`.
- **INV-4** `WorldState` is frozen; mutations rebuild via `replace_world(review_state=...)`. The swap is a **passive field replacement** — it does NOT trigger `run_filter()` recomputation, because the review state does not gate machine eligibility (every machine is eligible regardless of state). `world.filter_result` is unchanged across review-state-only swaps. The `?review_state=` per-request filter (in `api/routes/games.py`) is what narrows the visible set; it reads `world.review_state.entries` on demand.
- **INV-5** Every mutation that changes the in-memory `review_state.entries` map appends exactly one `kind: "review_state"` line to `data/activity.jsonl`; the `previous` field reflects the prior in-memory value. A no-op `DELETE` against an already-pending game writes nothing.
- **INV-6** R / S / ? on a focused card mutates that card's state. When walkthrough is on AND the keypress results in a non-pending state, focus advances to the next pending card in current filter scope; the mutation and the advance are independent observable events.
- **INV-7** When the alternatives drawer is open, R / S / ? mutates the highlighted drawer row, not the card the drawer was launched from. Drawer R / S / ? does **not** auto-advance regardless of walkthrough setting.
- **INV-8** `POST /api/state` with unknown `short_name` returns 404 `game_not_found`; with invalid `state` value returns 422; with state = `pending` returns 422. The `pending` rejection happens at Pydantic-validation layer (the request-body `state` field is typed `ReviewStateValue`, which excludes `pending`) **before the handler runs** — the 422 is FastAPI's standard validation envelope.
- **INV-9** On-disk format is `{state: {short_name: enum_value}}` with two-space indent. Round-trip stability rests on `write_yaml_atomic`'s `yaml.safe_dump(..., sort_keys=True, default_flow_style=False)` contract (`src/mame_curator/api/persist.py:155-158`): given the same logical map, two writes produce **byte-identical** files. If either flag ever flips (`sort_keys` defaulting to `True` already; `default_flow_style=None` would inline small dicts), INV-9 falls — but those are the persist module's contracts, not P14's. (P14's contract: it never relies on insertion order and never reads the file's byte-form for any equality check.)
- **INV-10** `?review_state=` accepts `{all, pending, reviewed, skipped, needs-decision}`; any other value returns 422.
- **INV-11** State entries for unknown short names (game removed from DAT between sessions) are tolerated on load — they sit in `world.review_state.entries` without raising. They are filtered out wherever the filter runner consults state, since the game itself is no longer in `world.machines`.
- **INV-12 (pending parity).** The set of pending candidates the walkthrough cycles through equals the set returned by `GET /api/games?review_state=pending&<current other filter params>`. Frontend implements this by walking the locally cached `games[]` (already shaped by the active filters) and skipping any `short_name` present in the cached `reviewState.entries` map — identical predicate to the backend stage.
- **INV-13 (no-op write skip).** Mutations that leave the in-memory `review_state.entries` map byte-identical skip both `write_yaml_atomic` and `append_activity`. Covers two cases: (a) `DELETE /api/state/{short_name}` against a game already at pending (entry absent); (b) `POST /api/state` with `{short_name, state}` where `entries[short_name] === state` already (same value re-posted). The POST handler reads `previous = world.review_state.entries.get(body.short_name)` and short-circuits when `previous == body.state`, matching INV-5's "changes the in-memory map" wording.

## Tests to write first (TDD)

### Backend — `tests/filter/test_review_state.py`

- `test_round_trips_via_yaml` — write fixture YAML, load, assert entries map.
- `test_missing_file_returns_empty_state` — `load_review_state(tmp_path / "nope.yaml")` returns empty model.
- `test_malformed_yaml_raises_review_state_error` — top-level non-mapping raises typed error.
- `test_pending_value_rejected` — schema disallows `pending` (it is implicit-default-only).
- `test_unknown_state_value_raises` — `"approved"` not in enum → schema error.
- `test_sparse_invariant_pending_not_written` — building `ReviewState` from a dict that includes pending is rejected.

### Backend — `tests/filter/test_runner.py` (additions)

- `test_review_state_filter_pending_excludes_marked_games` — fixture with mixed states, filter `pending` returns only unmarked.
- `test_review_state_filter_reviewed_returns_only_reviewed` — likewise.
- `test_review_state_filter_all_is_noop` — default value passes everything through.
- `test_unknown_short_name_in_state_does_not_break_runner` (INV-11).
- `test_review_state_filter_runs_after_overrides_and_sessions` — stage-order assertion: a game knocked out by a session filter is not re-introduced by the review-state stage.

### Backend ↔ frontend contract — `tests/api/test_review_state_parity.py` (new file)

- `test_pending_predicate_equals_backend_filter` — fixture with N games and a sparse state map; assert that the set returned by `GET /api/games?review_state=pending` equals `{m.short_name for m in games if m.short_name not in state.entries}` (the same predicate the frontend `findNextPending` uses). Pins INV-12 against drift.

### Backend — `tests/api/test_state_routes.py`

- `test_post_state_persists_to_disk` — POST → file at `data/state.yaml` reflects entry.
- `test_post_state_recomputes_world` — world after POST has updated `review_state`.
- `test_post_state_appends_activity_event` (INV-5).
- `test_post_pending_returns_422` (INV-8).
- `test_post_unknown_short_name_returns_404_game_not_found` (INV-8).
- `test_post_invalid_state_value_returns_422` (INV-8).
- `test_delete_state_clears_entry` — DELETE → entry absent.
- `test_delete_state_idempotent_on_missing_entry` — DELETE on pending game → 200 no-op, no activity event, **no file write** (state.yaml mtime unchanged) (INV-13).
- `test_get_state_returns_full_map`.
- `test_review_state_query_param_pending` — `GET /api/games?review_state=pending` returns sparse-default games.
- `test_review_state_query_param_invalid_value_returns_422` (INV-10).
- `test_replace_world_review_state_param_passes_through_field` — calling `replace_world(base=..., review_state=...)` (no other inputs) returns a new `WorldState` whose `review_state` reflects the input AND whose `filter_result` is `is`-identical to `base.filter_result` (passive swap; INV-4).

### Backend — round-trip coverage (folded into `tests/api/test_state_routes.py`)

- `test_full_round_trip` — POST reviewed → GET /api/games?review_state=reviewed returns the game → DELETE → game returns to pending list. (Originally scoped as a separate `tests/api/test_review_state_integration.py`; at close the round-trip case was folded into `test_state_routes.py` to keep state-route coverage in one file.)

### Frontend — `frontend/src/hooks/__tests__/useGameGridFocus.test.tsx`

- Arrow keys move `activeIndex` (the hook's exported field); row edges clamp.
- `findNextPending()` skips non-pending games; returns `null` at end.
- Hook is no-op when `games` is empty.

### Frontend — `frontend/src/components/library/__tests__/GameCard.test.tsx` (additions)

- Renders `CheckCircle` with `text-emerald-500` for reviewed.
- Renders `Ban` with `text-rose-500` for skipped.
- Renders `HelpCircle` with `text-amber-500` for needs-decision.
- No state badge rendered when pending.
- aria-label on the badge `<li>` matches the state.

### Frontend — `frontend/src/components/library/__tests__/FiltersSidebar.test.tsx` (additions)

- Segmented picker renders five options in order.
- Clicking each option bubbles up `reviewState: <value>` via `onChange`.
- Default selection is `all`.

### Frontend — `frontend/src/pages/__tests__/LibraryPage.test.tsx` (additions)

- `r` on focused card calls `POST /api/state` with `state: "reviewed"`.
- `s` calls with `state: "skipped"`.
- `?` calls with `state: "needs-decision"`.
- `r` on a reviewed game calls `DELETE /api/state/<short_name>` (toggle).
- Walkthrough on + non-pending result → focus moves to next pending index (skipping the just-marked card via the `findNextPending(activeIndex + 1)` parameterised call — load-bearing for the race-free path that INV-12 depends on).
- Walkthrough off → focus stays on current card.
- End-of-list walkthrough → toast `walkthroughCaughtUp` fires.
- `ProgressChip` renders correct counts derived from the games array.
- Search-input focus suppresses R / S / ? — typing `r` inside the search box inserts a literal `r` and does not call any mutation.

### Frontend — `frontend/src/components/alternatives/__tests__/AlternativesDrawer.test.tsx` (additions)

- `↑` / `↓` move the highlighted row inside the drawer.
- `r` on a highlighted clone row mutates that clone's state (not the parent's).
- Drawer `r` / `s` / `?` do not auto-advance regardless of walkthrough setting (INV-7).
- `Esc` closes drawer and restores focus to originating card.

## Coverage gates

Per project policy (`CLAUDE.md` "Coverage gates per module"):

- `src/mame_curator/filter/review_state.py` — **≥ 95%** (filter/ gate).
- New API routes in `src/mame_curator/api/routes/curate.py` (the three state endpoints) — **≥ 80%** (api/ gate).
- `frontend/src/hooks/useGameGridFocus.ts` + new component test surface — **≥ 70%** (frontend gate).

## Open design calls

These are the choices baked into this spec; flag any to revise before sign-off.

1. **Sparse-store with pending = absence.** Deviates from any "store every machine" reading. Justified by the badge-when-non-default phrasing in ROADMAP.
2. **Single file `data/state.yaml`.** Deviates from ROADMAP wording *"persisted under `data/state/`"* (literal-read = directory). Picked single-file in brainstorming because per-game files would mean up to 43k tiny files on a fully-marked catalogue; `notes.json` is the existing single-file precedent for per-game user data.
3. **Flat entry shape `{shortname: state}`** (deferring `{shortname: {state, marked_at, ...}}`). `marked_at` deferred until a "resume" or "recently marked" UX needs it. Migration is one helper function if the time ever comes.
4. **Single-select segmented picker for filter** (over four independent `Only X` switches; states are mutually exclusive). Implemented with the existing `RadioGroup` primitive — `ToggleGroup` is not in the project.
5. **Toggle on same-key press** (R on reviewed → pending; over an explicit clear key).
6. **Auto-advance on by default, header toggle to disable** (over always-on or always-off).
7. **No "Currently: A / 1980s" sub-chip in v1.** Deferred to a phase that adds a sort selector to `LibraryPage` — there is no sort state to read against today.
8. **Optimistic UI on mutations** (over pessimistic wait; rollback on backend rejection is the rare path). Cache key `['reviewState']` matches the project's existing key-namespace convention.
9. **No per-change snapshot of `state.yaml`** (recovery via `activity.jsonl` replay; explicit deviation from the overrides/sessions snapshot policy because state writes are keypress-frequency).
10. **Per-clone state in the alternatives drawer** (over "drawer R/S/? marks the parent"). Each clone is its own state entry; reviewing `sf2ce` does not mark `sf2t`. INV-7 codifies this.
11. **`?` claimed for needs-decision** (per ROADMAP). No help-overlay collision today; FP27 removed the only prior advertisement of `?` (the chord-shortcut list was unwired). A future help overlay must pick a different key.
12. **Walkthrough loads the next page.** The Library loads its games a page at a time as the user scrolls (mame-curator-1234, CR-09-5). `findNextPending(startIndex)` walks the loaded games and returns `null` when they hold no pending card. If more pages exist, the grid loads the next one and walks again; the "All caught up" toast shows only once every page is loaded.

## Acceptance criteria (Step 4 close gate — all met at close 2026-05-17)

- [x] `data/state.yaml` round-trips through `load_review_state` + `write_yaml_atomic` (INV-1, INV-9).
- [x] All thirteen `INV-*` invariants have at least one test enforcing them (Step 3 deliverable).
- [x] `replace_world()` signature extended with `review_state: ReviewState | None = None`. The new kwarg is a **passive field swap** — it does NOT trigger filter recompute; `world.filter_result` is `is`-identical to the base on review-state-only swaps. `tests/api/test_state_routes.py::test_replace_world_review_state_param_passes_through_field` enforces the identity (INV-4).
- [x] `ActivityEventType` enum extended with `REVIEW_STATE`; `ReviewStateDetails` payload added; `ActivityDetails` union includes it; existing `/api/activity` tests still pass with the new event surfaced.
- [x] All backend coverage gates met (filter ≥ 95%, api ≥ 80%).
- [x] All frontend coverage gates met (≥ 70% across new hooks/components).
- [x] Full `uv run pytest && uv run ruff check && uv run ruff format --check && uv run mypy && uv run bandit -c pyproject.toml -r src` pipeline passes.
- [x] `npm run test && npm run lint && npm run typecheck` passes in `frontend/`.
- [x] One E2E Playwright spec exercises the full flow: load library → arrow-key focus → R on focused card → progress chip updates → DELETE via toggle → `state.yaml` on disk reflects final state.
- [x] Per `CLAUDE.md` close-of-phase rule: spec promoted from `docs/specs/P14-review-state.md` to `src/mame_curator/filter/review_state_spec.md` (the module-co-located spec). **Done 2026-06-30 (mame-curator-1061)** — the co-located file is the live audit surface; this P14 doc remains the design record.
- [x] Phase tag `P14-complete` (annotated) on the closing commit.

## Implementation plan (Step 2)

Sequenced as **16 commit-sized chunks** landing on `main`. Each chunk is one Conventional-Commits commit (`docs/standards/commits.md`); chunk-level dependencies are explicit at the end of each block. TDD-default per `CLAUDE.md`: failing tests land in the same commit as the implementation they cover, unless RED-batched against an `xfail` (FP27 precedent) — for P14 the surface is small enough that batched RED isn't needed.

Per global rule 6 (PUBLIC repo): push each chunk. Per project memory `feedback_monitor_ci_after_push.md`: watch CI for executable-surface chunks; doc-only chunks (only chunk 16) skip the watch when prior CI was green.

### Backend foundation (no public surface yet)

1. **`feat(filter): add ReviewState model + load_review_state helper`**
   - Files: `src/mame_curator/filter/review_state.py` (new ~80 LoC), `tests/filter/test_review_state.py` (new)
   - Tests: all six listed in §"Tests to write first" → "Backend — `tests/filter/test_review_state.py`"
   - Verify: `uv run pytest tests/filter/test_review_state.py` green; `uv run pytest --cov=src/mame_curator/filter/review_state` ≥ 95%
   - Depends on: nothing

2. **`feat(copy): extend ActivityEvent with REVIEW_STATE + ReviewStateDetails`**
   - Files: `src/mame_curator/copy/types.py` (extend `ActivityEventType` enum, add `ReviewStateDetails`, extend `ActivityDetails` `Annotated` union)
   - Tests: extend `tests/copy/test_types.py` (or wherever the existing tagged-union round-trip lives) with one `ActivityEvent.model_validate_json` round-trip on a `review_state` payload
   - Verify: full backend suite green — pure type addition, no emitter yet
   - Depends on: nothing
   - Note: separate from chunk 4 so the tagged-union change is reviewable in isolation

3. **`feat(api): add review_state field to WorldState + extend replace_world`**
   - Files: `src/mame_curator/api/state.py` (add `review_state: ReviewState` field; add `review_state` kwarg to `replace_world` — **passive swap, no filter recompute**)
   - Tests: add `tests/api/test_state.py::test_replace_world_review_state_param_passes_through_field` (asserts `new_world.review_state` carries the new value AND `new_world.filter_result is base.filter_result` — INV-4)
   - Verify: existing `replace_world` tests still green; new identity test green
   - Depends on: chunk 1

### API surface

4. **`feat(api): /api/state POST DELETE GET routes`**
   - Files:
     - `src/mame_curator/api/schemas.py` — add `ReviewStateValue`, `ReviewStateFilter`, `StateView`, `StatePostRequest`
     - `src/mame_curator/api/routes/curate.py` — three new routes + `_persist_review_state` + `_build_review_event` helpers
   - Tests: from §"Tests to write first" → "Backend — `tests/api/test_state_routes.py`" — eleven tests covering POST/DELETE/GET happy + error paths, INV-5/8/13 + the integration round-trip (`test_review_state_integration.py` is a separate file with the full POST→GET→DELETE flow)
   - Verify: backend suite green; `--cov=src/mame_curator/api/routes/curate` for the new routes ≥ 80%; bidirectional type-sync gate (`tools/check_api_types_sync.py`) **still red** — that goes green in chunk 7
   - Depends on: 1, 2, 3
   - Note: the type-sync gate will fail at this chunk because the TS side isn't mirrored yet. That's expected — the gate's pre-commit hook will block the commit. Workaround: chunk 4 and chunk 7 land **back-to-back in one push**, and the pre-commit hook is bypassed for chunk 4 only via the documented "atomic backend+frontend pair" pattern. If that pattern doesn't exist in this repo, merge chunks 4 + 7 into a single commit. Decision is deferred to the implementer; the cleaner option (one commit covering both) is the recommended default.

5. **`feat(api): per-request review_state filter on GET /api/games`**
   - Files: `src/mame_curator/api/routes/games.py` (accept `?review_state=` query param typed as `ReviewStateFilter`; apply the filter after the existing slice; update route docstring with the rationale already captured in spec §"Filter (per-request, in `api/routes/games.py`)")
   - Tests: `tests/api/test_games_routes.py` — `test_review_state_query_param_pending`, `test_review_state_query_param_invalid_value_returns_422` (INV-10); plus a stage-order test asserting the per-request filter composes correctly with an active session's filter (a session-excluded game cannot reappear via the review-state filter)
   - Verify: backend suite green
   - Depends on: 4
   - Note: `src/mame_curator/filter/runner.py` is **NOT** touched (spec §"Filter" line 54 — the per-request layer lives in the route handler). No new run_filter stage; no change to `filter/spec.md`'s stage table.

### Contract

6. **`test(contract): pending-predicate parity for INV-12`**
   - Files: `tests/contract/test_review_state_parity.py` (new)
   - Tests: one test that pins the equality between (a) `{m.short_name for m in games if m.short_name not in state.entries}` and (b) the set returned by `GET /api/games?review_state=pending` against a fixture with mixed states
   - Verify: pinning test green
   - Depends on: 5

### Frontend foundation

7. **`feat(frontend): mirror review-state types + useReviewState hook`**
   - Files:
     - `frontend/src/api/types.ts` — add `ReviewStateValue`, `ReviewStateFilter`, `StateView`, `StatePostRequest`, and the frontend-only `ReviewBadgeKind`
     - `frontend/src/api/client.ts` (or wherever HTTP helpers live) — add `getReviewState()`, `postReviewState()`, `deleteReviewState()`
     - `frontend/src/hooks/useReviewState.ts` (new ~80 LoC) — React Query `useQuery` (key `['reviewState']`) + two `useMutation`s with `onMutate` / `onError` / `onSettled` per spec §"Optimistic UI"
   - Tests: `frontend/src/hooks/__tests__/useReviewState.test.tsx` — optimistic-update happy path; backend-rejection rollback path; both verifying cache state via `queryClient.getQueryData(['reviewState'])`
   - Verify: `npm run typecheck` green (type-sync gate satisfied — closes the chunk-4 dependency); hook tests green
   - Depends on: 4 (paired or back-to-back per chunk-4 note)

8. **`feat(frontend): strings + activity renderer for review-state events`**
   - Files:
     - `frontend/src/strings_internal.ts` — 15 new keys per §"Strings to add" (NOT `strings.ts` — that's the 14-line re-export facade)
     - `frontend/src/pages/ActivityPage.tsx` — new switch arm for `event_type === 'review_state'` rendering the row (icon + caption from strings)
   - Tests: extend `ActivityPage.test.tsx` with one rendered review-state event row asserting both `summary` and the resolved display label
   - Verify: typecheck + test green
   - Depends on: 2, 7

### Frontend feature wiring

9. **`refactor(frontend): extract useGameGridFocus from LibraryGrid (FP21-T absorbed)`**
   - Files:
     - `frontend/src/hooks/useGameGridFocus.ts` (new ~100–140 LoC) — owns `[activeIndex, setActiveIndex]`, the clamp effect, the `move()` helper, the `ResizeObserver` that recomputes `columnsRef.current`, and the virtualizer scroll-into-view hand-off; adds `findNextPending(startIndex)` and `setActive(idx)` (the two P14 needs)
     - `frontend/src/components/library/LibraryGrid.tsx` — call `useGameGridFocus(cards, reviewState)`; remove the now-redundant internal `useState(0)`, clamp effect, and `move()` body (the component still owns the React `onKeyDown` prop on `<div role="grid">`, which delegates direction events to `move()`)
   - Tests:
     - `frontend/src/hooks/__tests__/useGameGridFocus.test.tsx` (new) — arrow keys move `activeIndex` per row/column rules, edge clamps, `findNextPending` skips non-pending and returns `null` at end-of-list, no-op when `games` empty
     - existing `LibraryGrid.test.tsx` should pass **unchanged** — the refactor preserves behaviour
   - Verify: existing grid tests green; new hook tests green
   - Depends on: nothing semantic (pure refactor); ordering before chunks 10/12/14 keeps each of those reviewable

10. **`feat(frontend): review-state badges on GameCard`**
    - Files: `frontend/src/components/library/GameCard.tsx` — parallel `REVIEW_BADGE_LABELS` / `REVIEW_BADGE_ICONS` maps keyed by `ReviewBadgeKind`; optional `reviewState?: ReviewStateValue` prop; render order: existing backend `badges[]` first, then conditional review-state badge in the same 6×6 top-right `<li>` slot
    - Tests: per §"Tests to write first" — `GameCard.test.tsx` additions (icon + tint per state; absent when pending; aria-label matches state)
    - Verify: test green; dev-server visual smoke
    - Depends on: 7, 8

11. **`feat(frontend): segmented review-state filter in FiltersSidebar`**
    - Files: `frontend/src/components/library/FiltersSidebar.tsx` — `RadioGroup`-based horizontal segmented control above the existing `Only contested / …` switches; styled via Tailwind (`data-state=checked` background tint)
    - Tests: `FiltersSidebar.test.tsx` additions — 5 options in declared order, click bubbles `onChange({reviewState: <value>})`, default selection is `all`
    - Verify: test green; dev-server visual smoke
    - Depends on: 7, 8

12. **`feat(frontend): grid R/S/? + walkthrough auto-advance`**
    - Files:
      - `frontend/src/components/library/LibraryGrid.tsx` — extend the existing `onKeyDown` on `<div role="grid">` with R/S/? cases (toggle-on-same-key) and the walkthrough advance call (`findNextPending(activeIndex + 1)` — parameterised signature is load-bearing for the race the spec calls out); accept `reviewState`, `walkthrough`, `onSetReviewState`, `onClearReviewState` as new props
      - `frontend/src/pages/LibraryPage.tsx` — hydrate `useReviewState()`; pass map + mutation callbacks + walkthrough flag through to `<LibraryGrid>`; derive each card's `reviewState` prop from `reviewState.entries[card.short_name] ?? undefined`
    - Tests: `LibraryPage.test.tsx` additions per §"Tests to write first" — R/S/? trigger correct mutation; toggle on same-key returns to pending via DELETE; walkthrough on → focus advances skipping the just-marked card; walkthrough off → focus stays; end-of-list → `walkthroughCaughtUp` toast; search-input focus suppresses R/S/?
    - Verify: tests green; dev-server smoke (mark games end-to-end)
    - Depends on: 7, 9, 10

13. **`feat(frontend): LibraryPage header — ProgressChip + WalkthroughToggle`**
    - Files: `frontend/src/pages/LibraryPage.tsx` (header block between active-session pill and `LayoutSwitcher`); if it pushes the page past current line count meaningfully, extract a small `frontend/src/components/library/LibraryHeader.tsx` (opportunistic per spec §"Module layout")
    - Tests: `LibraryPage.test.tsx` additions — chip renders `{handled}/{total} handled · {pct}%` from current filter-shaped games array; `WalkthroughToggle` persists to `localStorage['mame-curator:walkthrough-mode']`
    - Verify: tests green; visual check
    - Depends on: 7, 12

14. **`feat(frontend): alternatives-drawer R/S/? + ↑/↓ row navigation`**
    - Files: `frontend/src/components/alternatives/AlternativesDrawer.tsx` — add `highlightedRowIndex` state, register `useKeyboard` (drawer is shadcn `Sheet`; focus-trap isolates this from grid `onKeyDown`); `AlternativeRow` gains `data-highlighted` styling
    - Tests: `AlternativesDrawer.test.tsx` additions per §"Tests to write first" — ↑/↓ moves highlight; R/S/? mutates highlighted clone (not parent); R/S/? in drawer does **not** auto-advance regardless of walkthrough flag (INV-7); Esc closes drawer and restores grid focus
    - Verify: tests green; dev-server smoke (open drawer, navigate, mark a clone)
    - Depends on: 7

### E2E

15. **`test(e2e): library → arrow → R → progress → DELETE round-trip`**
    - Files: `frontend/tests/e2e/review-state.spec.ts` (Playwright; existing fixture-loading harness in `playwright.config.ts`)
    - Test path: load `/library` with a deterministic fixture → arrow-key to a known card → press `R` → assert badge appears in same frame + progress chip increments → press `R` again (toggle) → assert badge removed + chip decrements → `state.yaml` on disk reflects final state (DELETE round-tripped)
    - Verify: `npm run e2e` green
    - Depends on: 5 (backend filter), 7, 10, 12, 13

### Close

16. **`docs(p14): promote spec to module + close P14`**
    - Files:
      - move `docs/specs/P14-review-state.md` → `src/mame_curator/filter/review_state_spec.md` (per CLAUDE.md "no feature merges without a `spec.md` next to its code")
      - strip the `Status: in-flight` line and the "Implementation plan (Step 2)" section (plan is implementation history at this point); leave INVs, data model, API contract, frontend layout, activity-log integration, snapshot policy, coverage gates, design calls, acceptance criteria, strings — those are the load-bearing audit surface going forward
      - update CLAUDE.md if it references `docs/specs/P14-review-state.md` (verify with one grep)
    - Verify: paths resolve; pre-commit clean; this is the chunk that gets the annotated tag `P14-complete` per CLAUDE.md "Closing a phase"
    - Depends on: 15
    - Push policy: doc-only chunk — per memory `feedback_monitor_ci_after_push.md`, skip CI watch if chunk 15's CI was green

After chunk 16, `/close-phase` runs `/audit` + `/indie-review` in parallel per CLAUDE.md "Closing a phase". Triage findings; clean close → done; one or more findings → next chunk(s) are a follow-up `FP##` per the App-Build loop.

### Risks / known sequencing constraints

- **Chunk 4 + 7 must land in the same push** (or be merged into a single commit) — the bidirectional type-sync pre-commit gate fails any commit that adds Pydantic types without TS mirrors. Recommended: one commit. If split, push together.
- **Chunk 9 must precede 10, 12, 14.** Extracting `useGameGridFocus` before adding R/S/? + drawer keyboard wiring keeps each downstream diff reviewable (refactor and feature land separately).
- **Chunk 3 must precede chunk 4.** Routes read `world.review_state.entries`; the field has to exist on `WorldState` first.
- **Chunk 5 must precede chunk 6.** The contract test calls `GET /api/games?review_state=pending`.
- **Activity-log path invariant** (spec §"Activity log integration" closing paragraph): the emitter in chunk 4 must pass `log_path=world.data_dir / "activity.jsonl"` explicitly — do not rely on `append_activity`'s default `Path("data/activity.jsonl")`.
- **`LibraryPage.tsx` is already over the hard cap** (509 / 350). Chunks 12 + 13 add ~25 LoC. Spec §"Module layout" notes this is a pre-existing breach, not a P14 blocker; extract `LibraryHeader.tsx` opportunistically if convenient.

### Coverage check after chunk 15

Before chunk 16, verify the gates from §"Coverage gates":
- `src/mame_curator/filter/review_state.py` ≥ 95% (set in chunk 1)
- new routes in `api/routes/curate.py` ≥ 80% (set in chunk 4)
- frontend hooks + new component test surface ≥ 70% (accreted across chunks 7, 9, 10, 11, 12, 13, 14)

If any gate is short, the gap-fill commit precedes chunk 16; it is not a separate numbered chunk because its content depends on what coverage report shows.

## Strings to add — `frontend/src/strings_internal.ts`

(The export-facade file `frontend/src/strings.ts` is a 14-line re-export; the catalogue lives in `strings_internal.ts`. Additions must land there.)


| Key | English text |
|---|---|
| `library.reviewState.legendLabel` | "Review state" |
| `library.reviewState.optionAll` | "All" |
| `library.reviewState.optionPending` | "Pending" |
| `library.reviewState.optionReviewed` | "Reviewed" |
| `library.reviewState.optionSkipped` | "Skipped" |
| `library.reviewState.optionNeedsDecision` | "Needs decision" |
| `library.badges.reviewed` | "Reviewed" |
| `library.badges.skipped` | "Skipped" |
| `library.badges.needsDecision` | "Needs decision" |
| `library.progressChip(handled, total, pct)` | `"{handled} / {total} handled · {pct}%"` |
| `library.walkthroughToggle` | "Walkthrough mode" |
| `library.walkthroughCaughtUp` | "All caught up in this view." |
| `library.stateUpdateFailed` | "Couldn't update review state — try again." |
| `activity.reviewStateCaption(short_name, label)` | `"{short_name}: {label}"` — `label` is the display string from `library.reviewState.option*` (e.g. "Needs decision"), not the kebab-cased enum value. The activity renderer maps `event.details.state` → display label via the same translation table the sidebar uses. |
| `activity.reviewStateCleared(short_name)` | `"{short_name}: cleared"` |
| `settings.snapshots.stateExclusionNote` | "Review state is not snapshotted — to roll back, use Activity to undo individual changes." |

(All keys placed in their existing namespaces — `library.*` for grid surfaces, `activity.*` for the activity-feed renderer, `settings.*` for Settings copy.)

## Companion section for `frontend/` review

Per `coding-standards.md` § 13 ("Frontend-specific quality"), the bidirectional type-sync gate (`tools/check_api_types_sync.py`) covers the new schemas automatically — adding `ReviewStateValue` / `ReviewStateFilter` / `StateView` / `StatePostRequest` on the backend without mirroring on the frontend (or vice-versa) is a CI failure. No extra wiring needed beyond writing the TS types.
