# filter/ spec

## Contract

Given parsed Phase-1 data (`dict[str, Machine]`), an INI-augmented context (catver / languages / bestgames / mature / chd_required / cloneof_map), a `FilterConfig`, an `Overrides` map, and an active `Session` (or none), produce a deterministic `FilterResult`:

- `winners: tuple[str, ...]` — short names of machines that survived all four phases, alphabetically sorted.
- `dropped: tuple[tuple[str, DroppedReason], ...]` — one entry per dropped machine, with the typed reason it was dropped; **sort key is the short name** (first element of each pair), enforced by `tuple(sorted(dropped.items()))` at construction in `runner.py` for deterministic byte-identical output across runs. Immutable: tuple-of-tuples on a `frozen=True` model (DS01 C2 closed the prior `dict[str, DroppedReason]` shape that was mutable in-place despite the model's `frozen=True`). Read sites use `dict(result.dropped)["short"]` for O(1) lookup or `len(result.dropped)` for the count.
- `contested_groups: tuple[ContestedGroup, ...]` — one entry per parent/clone group where Phase B had to choose between ≥2 candidates; records Phase B's winner, the candidates, and the tiebreaker chain that produced it. A Phase C override changes `winners`, not this record. Used by `/api/games/{name}/explanation` (Phase 4).
- `warnings: tuple[str, ...]` — non-fatal advisories from Phase C overrides (unknown parent, target outside its parent's group, target machine not in the parsed DAT). May be empty when no override produced an advisory; entries are in override-key order.
- `ignored_overrides: tuple[str, ...]` — the override key behind each Phase C warning, in the order of the warnings (mame-curator-1189). A client uses it to offer to forget that saved choice.

Re-running the filter on the same input produces byte-identical output (verified by `test_idempotency` and a hypothesis property test).

## Source of parent/clone relationships

The Pleasuredome ROM-set DAT strips `cloneof` / `romof` attributes (verified empirically — see `parser/spec.md` "Edge cases handled"). Phase 2 sources parent/clone relationships from the **official MAME `-listxml`**, read from `parse_listxml(path).cloneof` in `parser/listxml.py` (one pass for every listxml fact, mame-curator-1118; `parse_listxml_cloneof` returns the same map). The returned map is `{clone_short_name: parent_short_name}`. Phase 2 joins by short name; machines absent from the cloneof map are treated as their own parent (`parent_of(x) = cloneof_map.get(x, x)`).

## Phase A — drop

Each rule is a small predicate `(machine, ctx, config) -> bool`. Predicates are evaluated in this exact order; the first one to match drops the machine with the corresponding `DroppedReason`. Predicates after a hit are skipped.

| # | Reason | Trigger |
|---|---|---|
| 1 | `BIOS` | `machine.is_bios` and `config.drop_bios_devices_mechanical` |
| 2 | `DEVICE` | (`machine.is_device` or `machine.runnable is False`) and `config.drop_bios_devices_mechanical` |
| 3 | `MECHANICAL` | `machine.is_mechanical` and `config.drop_bios_devices_mechanical` |
| 4 | `CATEGORY` | `ctx.category[name]` matches any pattern in `config.drop_categories` (fnmatch, case-sensitive) |
| 5 | `MULTIGAME` | `config.drop_multigame` (default `False`) and `ctx.category[name]` starts with `MultiGame` or `Multiplay`, or contains `/ Multi-Games` (mame-curator-1216). These are catver's names for a board holding several games. A game with no category is kept. |
| 6 | `MATURE` | `name in ctx.mature` and `config.drop_mature` (default `True`). Membership is the sole signal — `mature.ini` is the authoritative list. The `Mature*` category prefix is independent and reaches Phase A rule 4 via `drop_categories` (which by default includes `"Mature*"` per `config.example.yaml`). |
| 7 | `JAPANESE_ONLY` | `ctx.languages[name] == ("Japanese",)` and `config.drop_japanese_only_text` (note: `ctx.languages` is `dict[str, tuple[str, ...]]`, hence the tuple equality) |
| 8 | `LANGUAGE` | `config.keep_languages` is not empty, `ctx.languages[name]` lists at least one language, and none of them is in `config.keep_languages` (exact spelling, as languages.ini names it). The default `()` keeps every language. A game languages.ini does not list is kept, as many have no text to read (mame-curator-1217). Rule 7 still applies first. |
| 9 | `PRELIMINARY_DRIVER` | `machine.driver_status is DriverStatus.PRELIMINARY` and `config.drop_preliminary_emulation` |
| 10 | `CHD_REQUIRED` | `name in ctx.chd_required` and `config.drop_chd_required` |
| 11 | `GENRE` | derived genre matches any `config.drop_genres` pattern (genre = part after last `/` in category) |
| 12 | `PUBLISHER` | `machine.publisher` matches any `config.drop_publishers` pattern |
| 13 | `DEVELOPER` | `machine.developer` matches any `config.drop_developers` pattern |
| 14 | `YEAR_BEFORE` | `machine.year is not None` and `machine.year < config.drop_year_before` |
| 15 | `YEAR_AFTER` | `machine.year is not None` and `machine.year > config.drop_year_after` |

Patterns use `fnmatch.fnmatchcase()` (case-sensitive glob: `*` matches any sequence, `?` any single char, `[abc]` character class). `None` values for `publisher`/`developer`/`year` never match.

## Phase B — pick

For each parent group `{parent + clones}`, choose one winner. The candidate set is the **survivors of Phase A** (machines dropped in A do not enter Phase B). If a group is empty after Phase A, no winner is produced for that group.

Tiebreakers in order; later rules only run when earlier rules tie:

| # | Comparator | Direction |
|---|---|---|
| 1 | `bestgames.ini` rating band, ranked by its lower bound: `90 to 100 (Best Games)` > `80 to 90 (Very Good)` > … > `0 to 10 (Worst)` > unrated | higher wins |
| 2 | preferred-genre / preferred-publisher / preferred-developer boost: `+1` per match in `config.preferred_*` | higher wins |
| 3 | parent over clone (when `config.prefer_parent_over_clone`) | parent wins |
| 4 | driver status: `good > imperfect > preliminary` (when `config.prefer_good_driver`) | higher wins |
| 5 | region priority: index in `config.region_priority`; unspecified-region machines rank last | lower index wins |
| 6 | revision key: `revision_key_of(description)` produces a tuple, lexicographic order | higher wins (later revision) |
| 7 | alphabetical short name | lower wins (deterministic fallback) |

Composed via `functools.cmp_to_key`. Each comparator returns `-1`, `0`, or `+1` where `cmp(a, b) < 0` means **`a` outranks `b`**. The winner is `min(candidates, key=cmp_to_key(chain))` — the highest-ranked candidate (NOT Python `max()`; the cmp polarity makes the winner the smallest). The chain is a total order, so this is the first element of `sorted(candidates, key=cmp_to_key(chain))`.

`preferred_genres` / `preferred_publishers` / `preferred_developers` use Python `in` substring containment (case-sensitive), not `fnmatch`. This is intentional: drops + sessions use fnmatch because the user is naming categories with wildcards (`Shooter*`); preferred-* lists are typically exact terms (`Capcom`) where substring matching is the more useful default. Confirmed by the indie-review pass-3 Tier 2 finding logged in CHANGELOG `[Unreleased]`.

### Public API

- `pick_winner(candidates, parent, ctx, config) -> Machine` — runs the comparator chain over the Phase-A-survivor set for a single parent/clone group and returns the winner. Empty groups are filtered out by `run_filter` before the call, so `pick_winner` never sees zero candidates and never returns `None`.
- `explain_pick(candidates, parent, ctx, config) -> tuple[TiebreakerHit, ...]` — runs the same comparators in order and records which one(s) actually decided the winner. **Semantics (FP21-A):** decisiveness is keyed *per opponent* — for each non-winner candidate, the FIRST non-zero comparator in chain order is the one that settled that pairing; any later comparator that also discriminates against the same opponent is already-decided and not recorded. The reported set is the union across opponents, preserving chain order. Equivalently: a tiebreaker appears iff it was the first to break the tie against at least one opponent. (A tiebreaker that returned 0 across the entire candidate set is therefore omitted, but the inverse — being non-zero against some opponent — is not sufficient.)

Both are exported from `mame_curator.filter`. `pick_winner` is also called internally by `run_filter` for every parent/clone group.

## Phase C — overrides

Phase C is an internal phase of `run_filter`, not a standalone callable. It iterates `overrides.entries` and replaces the Phase B winner of any group whose **parent short name** is a key in the overrides map. Validation:

- The override value must exist in the parsed DAT and must belong to the same parent/clone group (i.e. either is the parent or has `cloneof_map[value] == parent`). If not: log a warning, skip the override, and append the message to `FilterResult.warnings`. **Never crash.**
- Override-target machines that were dropped in Phase A are still allowed as winners (per design — user choice trumps community filters). The dropped reason is removed from `dropped` for that machine.
- This holds when Phase A dropped every version of the family, so Phase B produced no winner: the override still sets one (mame-curator-1191). A family is any parent named by a machine in the DAT, through `cloneof_map` or by being its own parent.

A key that is a clone's name is not a group, so Phase C ignores it with a warning. Callers that hold old saved data run `migrate_clone_keys` first (§ `overrides.yaml`).

## Phase D — session focus

Phase D is also an internal phase of `run_filter`, applied at the end of the orchestrator (private helper `_apply_session` in `filter/runner.py`). When `sessions.active` is non-null and points at a defined session, the winner set is filtered to machines matching **all** non-empty include rules:

- `include_genres: list[str]` — fnmatch against the whole catver category (`Shooter / Flying Vertical`), the value the Library saves. This differs from `drop_genres`, which matches the part after the last `/` (user, 2026-11-18).
- `include_publishers: list[str]` — fnmatch against `machine.publisher`.
- `include_developers: list[str]` — fnmatch against `machine.developer`.
- `include_year_range: [int | null, int | null] | null` — interval `[lo, hi]`, inclusive; a `null` end sets no limit on that side, and `null` for the whole range means unconstrained. A game with no year matches no range (mame-curator-1283).

Empty session (no include rules and no active key) is **not** the same as "no session" — an empty session validation-errors at load time. `sessions.active = null` means "no session, return full winner set."

Sessions slice; they do **not** drop. The slice is applied inside `run_filter` *before* `FilterResult` is constructed: `winners` is the post-slice set, alphabetically sorted. The pre-slice winner set is not retained on the result — switching session re-runs `run_filter` (the inputs are deterministic and re-running is cheap). This preserves "yesterday's session, today's different session" workflows (design §6.2 Phase D) without inflating the result type with a duplicate visible/underlying split.

## YAML schemas

All three filter YAML files (`overrides.yaml`, `sessions.yaml`, `state.yaml`) are refused with the loader's typed error when over 8 MiB or when they use a YAML alias (`*name`), which covers merge keys.

### `overrides.yaml`

```yaml
overrides:
  sf2: sf2ce          # parent → chosen winner short name
  pacman: pacmanf
```

Pydantic model:

```python
class Overrides(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    entries: dict[str, str] = Field(default_factory=dict, alias="overrides")
```

Constraints:
- An empty `overrides:` section is no overrides.
- An empty key or value is not refused at load: Phase C warns about it and ignores it, as it does any unknown name (user, 2026-11-18).
- Single winner per parent (no multi-winner support in v1; keep "always include both versions" as a future enhancement — see design §3 future enhancements).

**Old entries keyed by a clone (mame-curator-1149).** Releases before this fix let the version panel save `clone: chosen` when the current pick was a clone, and Phase C ignored those entries. `versioning-overrides.md` item 2 makes that file a surface, so `migrate_clone_keys(overrides, cloneof_map, known)` reads them as the user's choice. `build_world`, `replace_world` and the CLI `filter` command all run it before `run_filter`. The rule, per family:

- An entry moves only if its key is a clone and its value is a machine in the DAT from the same family. Any other entry stays as it is, and Phase C warns about it as before.
- With a usable `parent: W` entry, the choice is the entry keyed by `W` if there is one, else `W`. The app was showing `W`, so only an entry keyed by `W` can be newer than `parent: W`.
- With no usable parent entry, the one clone-keyed entry is the choice. The file is written sorted, so it keeps no order: among several, the alphabetically first key wins and the rest are logged at WARNING.
- The migration happens in memory. The file keeps the old form until the next save, which writes the new form after taking the usual snapshot.

### `sessions.yaml`

```yaml
active: shoot_em_ups       # null or a key in `sessions:`
sessions:
  shoot_em_ups:
    include_genres: ["Shooter*", "Shoot 'em Up*"]
  capcom_fighters_early_90s:
    include_publishers: ["Capcom*"]
    include_genres: ["Fighter*"]
    include_year_range: [1991, 1995]
```

Pydantic models:

```python
class Session(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    include_genres: tuple[str, ...] = ()
    include_publishers: tuple[str, ...] = ()
    include_developers: tuple[str, ...] = ()
    include_year_range: tuple[int | None, int | None] | None = None

class Sessions(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    active: str | None = None
    sessions: dict[str, Session] = Field(default_factory=dict)
```

Validation:
- A `Session` must have at least one non-empty include rule.
- `include_year_range` must set at least one end, and `lo <= hi` when it sets both.
- `active`, when non-null, must be a key in `sessions`.

**Error-type contract (FP21-B):** the loader path — `load_sessions(path)` and `Session.from_raw(name, raw)` — raises `SessionsError` (with file path / session-name context) for any of the rules above. **Direct construction** (`Session(...)` / `Sessions(...)` called from Python code, bypassing the loader) instead raises Pydantic's `ValidationError`, because the validators internally raise `ValueError` which Pydantic wraps. This split is deliberate: the loader is the user-facing path and gets the project's typed error envelope; direct construction is library-internal and gets Pydantic's native error so callers can introspect via `validation_error.errors()[0]["ctx"]["error"]`. `ValidationError` is a `ValueError` subclass in Pydantic v2.x, so an `except ValueError:` catches both.

### `FilterConfig` (subset of `config.yaml` consumed by the filter)

```python
class FilterConfig(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    # filters: section
    drop_bios_devices_mechanical: bool = True
    drop_categories: tuple[str, ...] = ()
    drop_genres: tuple[str, ...] = ()
    drop_publishers: tuple[str, ...] = ()
    drop_developers: tuple[str, ...] = ()
    drop_year_before: int | None = None
    drop_year_after: int | None = None
    drop_japanese_only_text: bool = True
    drop_preliminary_emulation: bool = True
    drop_chd_required: bool = True
    drop_mature: bool = True
    drop_multigame: bool = False
    keep_languages: tuple[str, ...] = ()   # mame-curator-1217: () keeps every language

    # picker: section
    region_priority: tuple[str, ...] = ("World", "USA", "Europe", "Japan", "Asia", "Brazil")
    preferred_genres: tuple[str, ...] = ()
    preferred_publishers: tuple[str, ...] = ()
    preferred_developers: tuple[str, ...] = ()
    prefer_parent_over_clone: bool = True
    prefer_good_driver: bool = True
```

A region named twice in `region_priority` is dropped after its first place,
with a warning; the config still loads (`drop_repeats`, mame-curator-1270).

## Heuristic regexes

### Region detection (`heuristics.region_of`)

Match the **first** parenthesized group whose first token is a known region tag:

```python
_REGION_NAMES = "|".join(re.escape(r.value) for r in Region if r is not Region.UNKNOWN)
REGION_RE = re.compile(rf"\(\s*(?P<region>{_REGION_NAMES})(?:\s*(?:,|\)|$)|\s+(?=[^A-Z]))")
```

The region names are the `Region` enum's values, except `UNKNOWN`.

After the region name the match needs a comma, a closing parenthesis, the end of the text, or whitespace followed by a character that is not an uppercase letter. So `(World 910411)` and `(Europe v2.1)` match, and `(World Heroes 2)` does not.

Returns a `Region` enum (`WORLD`, `USA`, `EUROPE`, ..., `UNKNOWN` for no match). Description tokens after the region (`World 910411`, `USA, Set 2`, `Europe v2.1`) are ignored. The regex deliberately does not match free-text manufacturer parentheticals like `(Midway)`.

### Revision detection (`heuristics.revision_key_of`)

Returns a tuple suitable for lexicographic comparison; higher = later. Three forms recognized:

| Pattern | Example | Returned key |
|---|---|---|
| `(rev <letter>)` | `Foo (rev A)` | `(2, ord('A'))` |
| `(Set <n>)` or `(set <n>)` | `Foo (Set 2)` | `(1, n)` |
| `v<major>.<minor>` (loose) | `Foo v1.5` | `(3, 1, 5)` |
| (none of the above) | `Foo` | `(0,)` |

The leading int is a **family rank** so different revision-encoding styles compare consistently (revision letters > set numbers > unmarked, with explicit `v` versions ranked highest as the most recent convention). Tied family ranks fall through to subsequent tuple elements.

## Errors

`FilterError(Exception)` base. Subclasses:
- `OverridesError` — malformed `overrides.yaml`.
- `SessionsError` — malformed or empty session.
- `ReviewStateError` — malformed `data/state.yaml` (P14 per-game review state loader; the full review-state contract — model, loader, `/api/state` routes, the `?review_state=` filter, and 13 invariants — is co-located at [`review_state_spec.md`](review_state_spec.md); see also `copy/spec.md` ActivityEventType `review_state` row).

(`ConfigError` retired in FP27 — invalid `FilterConfig` values are
surfaced via Pydantic's `ValidationError` directly; no separate typed
subclass was ever raised in `src/`.)

## Out of scope

- File copying or BIOS resolution (Phase 3).
- HTTP API exposure (Phase 4).
- Media URL building (Phase 5).
- Multi-winner overrides ("always include both versions") — future enhancement.
- Localized matching (e.g. fuzzy publisher matches across `Capcom` / `CAPCOM`) — exact `fnmatch` only.
