"""R01-R07 — games, alternatives, explanation, notes, stats."""

from __future__ import annotations

import logging
import subprocess  # nosec B404  # FP19: launch RetroArch via Popen(shell=False); argv is built from config-trusted paths + a closed set of machine names validated against world.machines.
from collections import Counter
from pathlib import Path

from fastapi import APIRouter, Depends, Query, Request

from mame_curator.api.errors import (
    ApiException,
    GameNotFoundError,
    RetroArchNotConfiguredError,
    RomFileNotFoundError,
)
from mame_curator.api.library_order import library_order
from mame_curator.api.notes import write_notes
from mame_curator.api.routes._deps import get_world, set_world
from mame_curator.api.schemas import (
    Alternatives,
    Badge,
    Explanation,
    GameCard,
    GameDetail,
    GamesPage,
    LaunchResponse,
    LibraryFacets,
    Notes,
    NotesPutRequest,
    Stats,
    ValidateRequest,
    ValidateResponse,
)
from mame_curator.api.schemas_games import NOTE_MAX_CHARS
from mame_curator.api.state import WorldState, replace_world
from mame_curator.copy import resolve_bios_dependencies
from mame_curator.filter import ReviewStateFilter, ReviewStateValue
from mame_curator.parser.models import Machine

logger = logging.getLogger(__name__)

router = APIRouter()


def _contested_parents(world: WorldState) -> frozenset[str]:
    return frozenset(g.parent for g in world.filter_result.contested_groups)


def _badges(
    short: str, world: WorldState, contested_parents: frozenset[str] | None = None
) -> tuple[Badge, ...]:
    """Badges for ``short``.

    Pass ``contested_parents`` when badging many games in one request so the
    contested-group scan happens once instead of once per game.
    """
    if contested_parents is None:
        contested_parents = _contested_parents(world)
    out: list[Badge] = []
    parent = _parent_of(short, world)
    if parent in contested_parents:
        out.append(Badge.CONTESTED)
    if parent in world.overrides.entries:
        out.append(Badge.OVERRIDDEN)
    if short in world.chd_required:
        out.append(Badge.CHD_MISSING)
    # BIOS_MISSING (and the `only_bios_missing` filter) means "needs a BIOS",
    # not "its BIOS is absent"; renaming it would change the wire format.
    if _needs_bios(short, world):
        out.append(Badge.BIOS_MISSING)
    if world.notes.get(short):
        out.append(Badge.HAS_NOTES)
    return tuple(out)


def _needs_bios(short: str, world: WorldState) -> bool:
    """True when ``short`` depends on a BIOS machine (``copy/spec.md``).

    mame-curator-1109: every listxml machine now has a chain entry, so chain
    membership is no longer a BIOS signal; resolve the game's own romof walk.
    """
    bios, _warnings = resolve_bios_dependencies([short], world.bios_chain)
    return bool(bios)


def _parent_of(short: str, world: WorldState) -> str:
    return world.cloneof_map.get(short, short)


def _card(
    machine: Machine, world: WorldState, contested_parents: frozenset[str] | None = None
) -> GameCard:
    return GameCard(
        short_name=machine.name,
        description=machine.description,
        year=machine.year,
        manufacturer=machine.manufacturer_raw,
        publisher=machine.publisher,
        developer=machine.developer,
        badges=_badges(machine.name, world, contested_parents),
        picture=world.pictures.pictures.get(machine.name),
    )


@router.get("/api/games", response_model=GamesPage)
def list_games(
    request: Request,
    q: str | None = None,
    genre: str | None = None,
    publisher: str | None = None,
    developer: str | None = None,
    letter: str | None = None,
    year_min: int | None = None,
    year_max: int | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    after: str | None = None,
    only_contested: bool = False,
    only_overridden: bool = False,
    only_chd_missing: bool = False,
    only_bios_missing: bool = False,
    review_state: ReviewStateFilter = ReviewStateFilter.ALL,
    world: WorldState = Depends(get_world),
) -> GamesPage:
    """P14 — `?review_state=` narrows the visible set per request.

    Applied **after** the existing keep() slice, NOT inside `run_filter()` —
    review state does not gate machine eligibility (every machine in the DAT
    is eligible), so folding it into run_filter would force a full re-filter
    per keypress (`world.filter_result` is cached at world-build cost).

    `after` names the last game the caller holds, and the page starts behind
    it whatever `page` says (mame-curator-1304): a review mark takes games out
    of a filtered list, so a page number would pass over some. A name the list
    does not hold leaves `page` to decide.
    """
    winners = world.filter_result.winners
    contested_parents = _contested_parents(world)
    q_lower = q.lower() if q else None

    # FP17: ``letter='#'`` selects the digits bucket (game names starting
    # with 0-9) since MAME has plenty of those (1942, 1943, 005, ...).
    # Other single-character values match case-insensitively against the
    # description's first character.
    letter_norm = (letter or "").strip().lower() or None

    def matches_letter(m: Machine) -> bool:
        if letter_norm is None:
            return True
        first = m.description[:1].lower()
        if letter_norm == "#":
            return first.isdigit()
        return first == letter_norm

    def keep(short: str) -> bool:
        m = world.machines.get(short)
        if m is None:
            return False
        if (
            q_lower is not None
            and q_lower not in m.description.lower()
            and q_lower not in short.lower()
        ):
            return False
        if genre is not None and not _is_genre(world.ctx.category.get(short, ""), genre):
            return False
        if publisher is not None and (m.publisher or "") != publisher:
            return False
        if developer is not None and (m.developer or "") != developer:
            return False
        if not matches_letter(m):
            return False
        if year_min is not None and (m.year is None or m.year < year_min):
            return False
        if year_max is not None and (m.year is None or m.year > year_max):
            return False
        parent = _parent_of(short, world)
        if only_contested and parent not in contested_parents:
            return False
        if only_overridden and parent not in world.overrides.entries:
            return False
        if only_chd_missing and short not in world.chd_required:
            return False
        # Same predicate as the badge, so the filter keeps exactly the
        # badged games (copy/spec.md, mame-curator-1109).
        return not (only_bios_missing and not _needs_bios(short, world))

    filtered = library_order(
        (s for s in winners if keep(s)),
        world.machines,
        world.ctx.bestgames_tier,
        world.config.ui.default_sort,
    )

    # `after` is looked up here, where no mark has taken a game out yet.
    unmarked = filtered
    # P14 INV-10 — review-state visibility filter (per-request, post-keep).
    if review_state != ReviewStateFilter.ALL:
        entries = world.review_state.entries
        if review_state == ReviewStateFilter.PENDING:
            # Sparse-store: absence from the map IS pending.
            filtered = [s for s in filtered if s not in entries]
        else:
            target = ReviewStateValue(review_state.value)
            filtered = [s for s in filtered if entries.get(s) == target]

    total = len(filtered)
    # DS02 G2: use the precomputed `bytes_by_machine` mapping rather
    # than walking every ROM in every selected Machine. Drops the
    # per-request cost from O(M * R) to O(|filtered|).
    total_bytes = sum(world.bytes_by_machine.get(s, 0) for s in filtered)
    start = (page - 1) * page_size
    if after is not None and after in unmarked:
        behind = set(unmarked[: unmarked.index(after) + 1])
        start = sum(1 for s in filtered if s in behind)
    end = start + page_size
    page_items = tuple(
        _card(world.machines[s], world, contested_parents) for s in filtered[start:end]
    )
    return GamesPage(
        items=page_items,
        page=page,
        page_size=page_size,
        total=total,
        total_bytes=total_bytes,
    )


def _is_genre(category: str, genre: str) -> bool:
    """``category`` is ``genre``, or a kind of it: "Shooter" has "Shooter / Gun"."""
    return category == genre or category.startswith(f"{genre} / ")


@router.get("/api/library/facets", response_model=LibraryFacets)
def library_facets(world: WorldState = Depends(get_world)) -> LibraryFacets:
    """FP17: discrete facet values for FiltersSidebar dropdowns.

    Drawn from the ``winners`` set so the dropdowns only offer values
    that actually filter to non-empty results. Empty / None values are
    elided.
    """
    genres: set[str] = set()
    publishers: set[str] = set()
    developers: set[str] = set()
    letters: set[str] = set()
    for short in world.filter_result.winners:
        m = world.machines.get(short)
        if m is None:
            continue
        cat = world.ctx.category.get(short)
        if cat:
            genres.add(cat)
        if m.publisher:
            publishers.add(m.publisher)
        if m.developer:
            developers.add(m.developer)
        first = m.description[:1].lower()
        if first.isdigit():
            letters.add("#")
        elif first.isalpha():
            letters.add(first)
    return LibraryFacets(
        genres=tuple(sorted(genres)),
        publishers=tuple(sorted(publishers)),
        developers=tuple(sorted(developers)),
        letters=tuple(sorted(letters)),
    )


@router.post("/api/games/validate", response_model=ValidateResponse)
def validate_games(
    body: ValidateRequest,
    world: WorldState = Depends(get_world),
) -> ValidateResponse:
    """P15 § 5.1: split cart shortnames into {existing, missing}.

    Set lookup against ``world.machines``; no pagination, no filter
    chain. Used pre-Copy to drop orphaned cart items after a DAT
    swap or refresh-inis run, and by the cart bar for the cart's size
    (mame-curator-1249).
    """
    existing: list[str] = []
    missing: list[str] = []
    for name in body.short_names:
        if name in world.machines:
            existing.append(name)
        else:
            missing.append(name)
    total_bytes = sum(world.bytes_by_machine.get(name, 0) for name in set(existing))
    return ValidateResponse(
        existing=tuple(existing), missing=tuple(missing), total_bytes=total_bytes
    )


@router.get("/api/games/{name}", response_model=GameDetail)
def get_game(name: str, world: WorldState = Depends(get_world)) -> GameDetail:
    machine = world.machines.get(name)
    if machine is None:
        raise GameNotFoundError(f"game not found: {name!r}")
    parent = _parent_of(name, world)
    languages = world.ctx.languages.get(name, ())
    return GameDetail(
        short_name=name,
        machine=machine,
        category=world.ctx.category.get(name),
        languages=languages,
        bestgames_tier=world.ctx.bestgames_tier.get(name),
        mature=name in world.ctx.mature,
        chd_required=name in world.chd_required,
        badges=_badges(name, world),
        override=world.overrides.entries.get(parent),
        parent=parent,
    )


@router.post("/api/games/{name}/launch", response_model=LaunchResponse)
def launch_game(name: str, world: WorldState = Depends(get_world)) -> LaunchResponse:
    """FP19: spawn RetroArch with the requested game's ROM.

    Resolution order for the ROM file:
      1. ``dest_roms/<name>.zip`` (preferred — the curated set)
      2. ``source_roms/<name>.zip`` (fallback — pre-curate)

    Returns 422 if RetroArch isn't configured (paths.retroarch +
    paths.retroarch_core both required), 404 if the ROM file doesn't
    exist on disk, 500 if subprocess.Popen itself raises OSError.

    Spawns shell=False (argv list, no shell expansion); the RetroArch
    process detaches from the API worker once Popen returns.
    """
    if name not in world.machines:
        raise GameNotFoundError(f"game not found: {name!r}")

    paths = world.config.paths
    if paths.retroarch is None or paths.retroarch_core is None:
        # FP21-J: typed exception so the error envelope carries
        # `code="retroarch_not_configured"` and the frontend can map
        # it to the friendly toast copy in strings.ts byCode.
        raise RetroArchNotConfiguredError(
            "RetroArch not configured. Set paths.retroarch and "
            "paths.retroarch_core under Settings → Paths."
        )

    rom_path: Path | None = None
    for root in (paths.dest_roms, paths.source_roms):
        candidate = root / f"{name}.zip"
        if candidate.is_file():
            rom_path = candidate
            break
    if rom_path is None:
        # FP21-J: typed exception. Distinct from GameNotFoundError —
        # the DAT entry exists; only the .zip on disk is missing.
        raise RomFileNotFoundError(f"ROM file not found: {name}.zip in dest_roms or source_roms.")

    argv = [
        str(paths.retroarch),
        "-L",
        str(paths.retroarch_core),
        str(rom_path),
    ]
    # FP19 threat model: ``argv`` is fully trusted at this point.
    # - argv[0]/argv[2] come from world.config.paths (operator-controlled).
    # - argv[3] is `dest_roms` or `source_roms` / f"{name}.zip", where `name` is the URL path
    #   param, GUARDED above by `if name not in world.machines: raise` —
    #   `world.machines` is the closed set parsed from the DAT, never
    #   arbitrary user input.
    # - shell=False (default), argv passed as a list, so shell
    #   metacharacters in any component are inert.
    try:
        proc = subprocess.Popen(  # noqa: S603  # nosec B603  # see threat model above
            argv,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            close_fds=True,
        )
    except OSError as exc:
        logger.exception("RetroArch spawn failed: argv=%s", argv)
        # FP21-J: the Popen failure path stays inside the typed envelope.
        # 500 sits on a thin base ApiException("internal") since this is
        # a system-level failure rather than a user-correctable input.
        raise ApiException(f"failed to spawn RetroArch: {exc}") from exc

    logger.info("launched game=%s pid=%s argv=%s", name, proc.pid, argv)
    return LaunchResponse(pid=proc.pid, rom_path=str(rom_path), argv=tuple(argv))


@router.get("/api/games/{name}/alternatives", response_model=Alternatives)
def get_alternatives(name: str, world: WorldState = Depends(get_world)) -> Alternatives:
    if name not in world.machines:
        raise GameNotFoundError(f"game not found: {name!r}")
    parent = _parent_of(name, world)
    siblings = [m for m in world.machines.values() if _parent_of(m.name, world) == parent]
    contested_parents = _contested_parents(world)
    winners = set(world.filter_result.winners)
    return Alternatives(
        parent=parent,
        items=tuple(_card(m, world, contested_parents) for m in siblings),
        in_use=next((m.name for m in siblings if m.name in winners), None),
    )


@router.get("/api/games/{name}/explanation", response_model=Explanation)
def get_explanation(name: str, world: WorldState = Depends(get_world)) -> Explanation:
    if name not in world.machines:
        raise GameNotFoundError(f"game not found: {name!r}")
    parent = _parent_of(name, world)
    # filter/spec.md: the explanation is Phase B's own record, so a version
    # Phase A dropped is never a candidate (mame-curator-1273).
    group = next((g for g in world.filter_result.contested_groups if g.parent == parent), None)
    if group is not None:
        return Explanation(
            short_name=name, parent=parent, candidates=group.candidates, hits=group.chain
        )
    dropped = dict(world.filter_result.dropped)
    survivors = sorted(
        m.name
        for m in world.machines.values()
        if _parent_of(m.name, world) == parent and m.name not in dropped
    )
    return Explanation(short_name=name, parent=parent, candidates=tuple(survivors), hits=())


@router.get("/api/games/{name}/notes", response_model=Notes)
def get_notes(name: str, world: WorldState = Depends(get_world)) -> Notes:
    if name not in world.machines:
        raise GameNotFoundError(f"game not found: {name!r}")
    text = world.notes.get(name, "")
    if len(text) > NOTE_MAX_CHARS:
        # Hand-edited past the limit: show it cut, and keep the file whole
        # until the user saves this note (mame-curator-1229).
        logger.warning("note for %r is longer than %d characters", name, NOTE_MAX_CHARS)
        text = text[:NOTE_MAX_CHARS]
    return Notes(notes=text)


@router.put("/api/games/{name}/notes", response_model=Notes)
async def put_notes(
    name: str,
    body: NotesPutRequest,
    request: Request,
) -> Notes:
    """FP25-A: async + ``world_lock``-guarded read-merge-write-set_world."""
    async with request.app.state.world_lock:
        world: WorldState = request.app.state.world
        if name not in world.machines:
            raise GameNotFoundError(f"game not found: {name!r}")
        notes = dict(world.notes)
        if body.notes:
            notes[name] = body.notes
        else:
            notes.pop(name, None)
        write_notes(world.data_dir, notes)
        new_world = replace_world(base=world, notes=notes)
        set_world(request, new_world)
        return Notes(notes=body.notes)


@router.get("/api/stats", response_model=Stats)
def get_stats(world: WorldState = Depends(get_world)) -> Stats:
    winners = world.filter_result.winners
    by_genre: Counter[str] = Counter()
    by_decade: Counter[str] = Counter()
    by_publisher: Counter[str] = Counter()
    by_driver_status: Counter[str] = Counter()
    total_bytes = 0
    for short in winners:
        m = world.machines.get(short)
        if m is None:
            continue
        by_genre[world.ctx.category.get(short, "")] += 1
        if m.year is not None:
            by_decade[f"{(m.year // 10) * 10}s"] += 1
        by_publisher[m.publisher or ""] += 1
        by_driver_status[m.driver_status.value if m.driver_status else "unknown"] += 1
        # DS02 G2: use the precomputed cache.
        total_bytes += world.bytes_by_machine.get(short, 0)
    top_publishers = dict(by_publisher.most_common(10))
    return Stats(
        by_genre=dict(by_genre),
        by_decade=dict(by_decade),
        by_publisher=top_publishers,
        by_driver_status=dict(by_driver_status),
        total_bytes=total_bytes,
    )
