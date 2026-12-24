"""WorldState — frozen blob of parsed-data + filter-result on ``app.state.world``.

Per ``docs/specs/P04-http-api.md`` § Lifespan + ``app.state`` model.
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import Any, get_args

import yaml
from pydantic import BaseModel, ConfigDict, ValidationError

from mame_curator.api.errors import ConfigError
from mame_curator.api.fs import compose_allowlist
from mame_curator.api.notes import load_notes_or_set_aside
from mame_curator.api.pictures import PictureChoices, load_pictures, pictures_path
from mame_curator.api.schemas import AppConfig, FsAllowedRoot, merge_picker_into_filters
from mame_curator.api.themes import ThemeStore, load_themes, themes_path
from mame_curator.filter import (
    FilterContext,
    FilterError,
    FilterResult,
    Overrides,
    ReviewState,
    Sessions,
    load_overrides,
    load_review_state,
    load_sessions,
    migrate_clone_keys,
    run_filter,
)
from mame_curator.parser import (
    Machine,
    ParserError,
    parse_bestgames,
    parse_catver,
    parse_dat,
    parse_languages,
    parse_mature,
    parse_series,
)
from mame_curator.parser.errors import INIError, ListxmlError
from mame_curator.parser.listxml import (
    BIOSChainEntry,
    apply_driver_status,
    parse_listxml,
)

logger = logging.getLogger(__name__)


class WorldState(BaseModel):
    """Frozen snapshot of all parsed state. Swapped wholesale on writes."""

    model_config = ConfigDict(frozen=True, extra="forbid", arbitrary_types_allowed=True)

    config_path: Path
    config: AppConfig
    machines: dict[str, Machine]
    cloneof_map: dict[str, str]
    bios_chain: dict[str, BIOSChainEntry]
    chd_required: frozenset[str]
    ctx: FilterContext
    overrides: Overrides
    sessions: Sessions
    review_state: ReviewState
    filter_result: FilterResult
    notes: dict[str, str]
    # mame-curator-1146: the picture each game shows, from data/pictures.json.
    pictures: PictureChoices = PictureChoices()
    # mame-curator-1292: the themes the user imported, from data/themes.json.
    themes: ThemeStore = ThemeStore()
    allowed_roots: tuple[FsAllowedRoot, ...]
    data_dir: Path
    # DS02 G2: `name -> sum(rom.size)`, built once, so a request sums sizes
    # without walking every ROM.
    bytes_by_machine: Mapping[str, int]
    # mame-curator-1095 § 4.2: True when the configured `source_dat` could not
    # be parsed, so `build_world` degraded to an empty library instead of
    # aborting the lifespan. Surfaced on `GET /api/setup/check` so the SPA can
    # tell a genuinely empty library from an unconfigured one.
    setup_required: bool = False
    # mame-curator-1172: `file_stamp` of the DAT `machines` was parsed from,
    # taken before the parse; None when it did not parse. Lets
    # `GET /api/setup/check` answer `dat_parses` without reading it again.
    dat_stamp: tuple[str, int, int] | None = None
    # mame-curator-1262: the MAME version that wrote the listxml, if it says.
    listxml_build: str | None = None


def file_stamp(path: Path) -> tuple[str, int, int] | None:
    """``(path, mtime_ns, size)`` for a file, or None when it cannot be stat'ed."""
    try:
        st = path.stat()
    except (OSError, ValueError):  # ValueError: a NUL byte in the path.
        return None
    return (str(path), st.st_mtime_ns, st.st_size)


def data_dir_for(config_path: Path) -> Path:
    """The data folder that belongs to ``config_path``: ``data/`` beside it."""
    return config_path.parent / "data"


def load_app_config(config_path: Path) -> AppConfig:
    """Read and validate ``config.yaml`` from disk."""
    if not config_path.exists():
        raise ConfigError(f"config file does not exist: {str(config_path)!r}")
    return validate_app_config(read_yaml_mapping(config_path), str(config_path))


def validate_app_config(raw: dict[str, Any], where: str) -> AppConfig:
    """Validate a ``config.yaml`` mapping as ``load_app_config`` does.

    For a caller that must know a config loads before writing it
    (mame-curator-1250 CR-07-11). ``where`` names it in log lines.
    """
    try:
        raw = normalise_raw_config(raw, where)
    except ValueError as exc:
        raise ConfigError(f"config validation failed: {exc}") from exc
    try:
        return AppConfig.model_validate(raw)
    except ValidationError as exc:
        from mame_curator.api.errors import field_errors_from_pydantic

        # mame-curator-1226: name the fields, never their values; each
        # field's message is in `fields`. One line, per FP09 A1.
        fields = field_errors_from_pydantic(exc.errors())
        where = ", ".join(repr(f.loc) for f in fields)
        raise ConfigError(f"config validation failed at {where}", fields=fields) from exc


def normalise_raw_config(raw: dict[str, Any], where: str) -> dict[str, Any]:
    """Read old forms and newer keys as every config reader must.

    Folds a top-level ``picker:`` into ``filters:`` (versioning-overrides
    item 1), and drops keys a newer version wrote, logging them against
    ``where``, so a rollback still loads (mame-curator-1131). Shared by
    ``load_app_config`` and the backup import (mame-curator-1229).

    Raises:
        ValueError: from ``merge_picker_into_filters``.
    """
    raw = merge_picker_into_filters(raw)
    ignore_unknown_keys(AppConfig, raw, where=where)
    return raw


def read_yaml_mapping(path: Path) -> dict[str, Any]:
    """``path`` parsed as YAML that must be a mapping.

    The first step of every ``config.yaml`` reader: ``load_app_config``
    and ``cli/commands/serve.py``'s ``_load_server_config``.

    Raises:
        ConfigError: unreadable (a folder, no permission, not UTF-8), not
            YAML, or not a mapping. The message is one line (FP09 A1), so
            ``serve`` can report it as one.
    """
    try:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError) as exc:
        raise ConfigError(f"failed to read {str(path)!r}: {exc!r}") from exc
    except yaml.YAMLError as exc:
        # repr-quote `exc`: a YAML error message spans several lines.
        raise ConfigError(f"failed to parse {str(path)!r}: {exc!r}") from exc
    if not isinstance(raw, dict):
        raise ConfigError(f"{str(path)!r} must be a YAML mapping")
    return raw


def ignore_unknown_keys(
    model: type[BaseModel], data: dict[str, Any], *, where: str, prefix: str = ""
) -> None:
    """Drop keys ``model`` has no field for, with one WARNING naming them.

    A newer version may have written them; dropping them lets a rollback
    still load (mame-curator-1131). Mutates ``data``. ``prefix`` is the
    dotted path of ``data`` inside the file, for the names in the warning.
    """
    dropped = _drop_unknown_keys(model, data, prefix=prefix)
    if dropped:
        # repr each name: a key holding a newline must not forge a log line.
        logger.warning(
            "%r: ignoring keys this version does not recognise: %s",
            where,
            ", ".join(map(repr, dropped)),
        )


def _drop_unknown_keys(model: type[BaseModel], data: dict[str, Any], *, prefix: str) -> list[str]:
    """Remove keys ``model`` has no field for, recursing into nested models.

    Mutates ``data``; returns the dotted names of the keys removed. A value
    that is not a mapping is left for validation to judge.
    """
    dropped: list[str] = []
    for key in list(data):
        field = model.model_fields.get(key) if isinstance(key, str) else None
        if field is None:
            dropped.append(f"{prefix}{key}")
            del data[key]
            continue
        value = data[key]
        candidates = (field.annotation, *get_args(field.annotation))
        nested = next(
            (t for t in candidates if isinstance(t, type) and issubclass(t, BaseModel)), None
        )
        if nested is not None and isinstance(value, dict):
            dropped += _drop_unknown_keys(nested, value, prefix=f"{prefix}{key}.")
    return dropped


def ini_context_fields(
    *,
    catver: Path | None,
    languages: Path | None,
    bestgames: Path | None,
    mature: Path | None,
    series: Path | None,
    skip_unreadable: bool = False,
) -> dict[str, Any]:
    """Parse the reference INIs into ``FilterContext`` fields.

    Each is optional; an unset one gives the empty default. Shared by
    ``build_world`` and the INI refresh preview (mame-curator-1010 §4.6).
    ``skip_unreadable`` treats one that raises ``INIError`` as unset.
    """

    def read[T](parse: Callable[[Path], T], path: Path | None) -> T | None:
        if not skip_unreadable:
            return parse(path) if path else None
        return _read_optional(parse, path, INIError, "reference INI")

    # parse_series result not needed by FilterContext but call to validate file.
    read(parse_series, series)
    languages_raw = read(parse_languages, languages) or {}
    return {
        "category": read(parse_catver, catver) or {},
        "languages": {k: tuple(v) for k, v in languages_raw.items()},
        "mature": frozenset(read(parse_mature, mature) or ()),
        "bestgames_tier": read(parse_bestgames, bestgames) or {},
    }


def _read_optional[T](
    parse: Callable[[Path], T], path: Path | None, error: type[Exception], what: str
) -> T | None:
    """An optional reference file's data; None when unset or unreadable.

    At startup a reference INI or listxml that is missing or will not parse
    (``parse`` raises ``error``) is skipped with a WARNING instead of failing
    the start: a Settings save of a bad path used to stop the next start
    (mame-curator-1168, mame-curator-1200).
    """
    if not path:
        return None
    try:
        return parse(path)
    except error as exc:
        logger.warning("%s unreadable (%s) — starting without it: %s", what, str(path), exc)
        return None


def build_world(config_path: Path) -> WorldState:
    """Parse all inputs and assemble a WorldState. Called from lifespan startup."""
    config = load_app_config(config_path)
    paths = config.paths

    # mame-curator-1095 § 4.2: a missing or corrupt DAT degrades to setup mode
    # rather than aborting the lifespan — the Settings page is the only place
    # the path can be corrected, and it is unreachable when startup fails. The
    # catch names classes deliberately: a RuntimeError from our own parser is
    # still a bug and still propagates.
    dat_stamp = file_stamp(paths.source_dat)
    try:
        machines = parse_dat(paths.source_dat)
        setup_required = False
    except (ParserError, OSError) as exc:
        dat_stamp = None
        logger.warning(
            "DAT unreadable (%s) — starting in setup mode: %s", str(paths.source_dat), exc
        )
        machines = {}
        setup_required = True

    ini_fields = ini_context_fields(
        catver=paths.catver,
        languages=paths.languages,
        bestgames=paths.bestgames,
        mature=paths.mature,
        series=paths.series,
        skip_unreadable=True,
    )

    # mame-curator-1118: one pass over the ~300 MB file, not four.
    listxml = _read_optional(parse_listxml, paths.listxml, ListxmlError, "listxml")
    if listxml is not None:
        cloneof_map = listxml.cloneof
        bios_chain = listxml.bios_chain
        chd_required: frozenset[str] = listxml.disks
        # mame-curator-1099: Pleasuredome DATs carry no <driver>; -listxml does.
        machines = apply_driver_status(machines, listxml.driver_status)
    else:
        cloneof_map = {}
        bios_chain = {}
        chd_required = frozenset()

    ctx = FilterContext(chd_required=chd_required, cloneof_map=cloneof_map, **ini_fields)

    overrides = migrate_clone_keys(
        load_overrides(config_path.parent / "overrides.yaml"), cloneof_map, machines
    )
    sessions = load_sessions(config_path.parent / "sessions.yaml")

    data_dir = data_dir_for(config_path)
    notes = load_notes_or_set_aside(data_dir / "notes.json")
    pictures = load_pictures(pictures_path(data_dir))
    themes = load_themes(themes_path(data_dir))
    review_state = load_review_state(data_dir / "state.yaml")

    filter_result = run_filter(machines, ctx, config.filters, overrides, sessions)

    allowed_roots = compose_allowlist(config)

    return WorldState(
        config_path=config_path,
        config=config,
        machines=machines,
        cloneof_map=cloneof_map,
        bios_chain=bios_chain,
        chd_required=chd_required,
        ctx=ctx,
        overrides=overrides,
        sessions=sessions,
        review_state=review_state,
        filter_result=filter_result,
        notes=notes,
        pictures=pictures,
        themes=themes,
        allowed_roots=allowed_roots,
        data_dir=data_dir,
        bytes_by_machine=_compute_bytes_by_machine(machines),
        setup_required=setup_required,
        dat_stamp=dat_stamp,
        listxml_build=listxml.build if listxml is not None else None,
    )


def retry_setup(world: WorldState) -> WorldState:
    """Re-read everything from disk; return `world` unless the DAT now loads.

    `build_world` rather than a DAT-only parse, because the listxml's driver
    status and clone data are not held on the world (mame-curator-1145 §4.1).
    Any other input that fails leaves the app in setup mode: the save stands
    and the reply asks for the restart.
    """
    rebuilt = _rebuild(world, "still in setup mode")
    return world if rebuilt is None or rebuilt.setup_required else rebuilt


# The config paths read only by `build_world`; a save changing one re-reads them.
# The game list is one since mame-curator-1261: a new one used to wait for a restart.
REFERENCE_PATHS = ("source_dat", "listxml", "catver", "languages", "bestgames", "mature", "series")


def references_changed(old: AppConfig, new: AppConfig) -> bool:
    """Does `new` name a different game list, listxml or reference INI than `old`?"""
    return any(getattr(old.paths, n) != getattr(new.paths, n) for n in REFERENCE_PATHS)


def reload_references(world: WorldState) -> WorldState:
    """Re-read everything from disk after a save named a new reference file.

    `build_world`, as `retry_setup` does, because the listxml's driver status
    is applied to the parsed machines (mame-curator-1257). When the rebuild
    fails, or the DAT no longer loads, `world` stands and a WARNING says so.
    """
    kept = "kept the reference data read before"
    rebuilt = _rebuild(world, kept)
    if rebuilt is None:
        return world
    if rebuilt.setup_required:
        logger.warning("%s: the DAT did not load", kept)
        return world
    return rebuilt


def _rebuild(world: WorldState, kept: str) -> WorldState | None:
    """`build_world` for `world`'s config; None, logging `kept`, when an input fails."""
    try:
        return build_world(world.config_path)
    except (ParserError, FilterError, ConfigError, OSError) as exc:
        logger.warning("%s: could not reload the world: %s", kept, exc)
        return None


def _compute_bytes_by_machine(machines: dict[str, Machine]) -> Mapping[str, int]:
    """DS02 G2: precompute `name -> sum(rom.size or 0)` for every machine.

    One-pass walk at WorldState construction (~43k machines * ~10
    ROMs each ≈ a few hundred ms on first parse). WorldState's
    `frozen=True` stops the field being reassigned, not the dict being
    changed: callers leave it alone by convention.
    """
    return {name: sum((r.size or 0) for r in machine.roms) for name, machine in machines.items()}


def replace_world(
    *,
    base: WorldState,
    config: AppConfig | None = None,
    overrides: Overrides | None = None,
    sessions: Sessions | None = None,
    notes: Mapping[str, str] | None = None,
    pictures: PictureChoices | None = None,
    themes: ThemeStore | None = None,
    review_state: ReviewState | None = None,
    ctx: FilterContext | None = None,
    rerun_filter: bool = False,
) -> WorldState:
    """Build a new WorldState from ``base`` with the given mutations applied.

    Recomputes ``filter_result`` and ``allowed_roots`` per the spec's
    re-computation triggers.

    P14 INV-4 — ``review_state`` is a **passive field swap**: it does NOT
    appear in the filter-recompute trigger set, because review state does
    not gate machine eligibility (every machine in the DAT is eligible
    regardless of whether it has been reviewed). The visibility filter
    is applied per-request inside ``api/routes/games.py``.
    """
    new_config = config if config is not None else base.config
    new_overrides = (
        migrate_clone_keys(overrides, base.cloneof_map, base.machines)
        if overrides is not None
        else base.overrides
    )
    new_sessions = sessions if sessions is not None else base.sessions
    new_notes = dict(notes) if notes is not None else dict(base.notes)
    new_review_state = review_state if review_state is not None else base.review_state
    new_ctx = ctx if ctx is not None else base.ctx

    if (
        rerun_filter
        or config is not None
        or overrides is not None
        or sessions is not None
        or ctx is not None
    ):
        filter_result = run_filter(
            base.machines, new_ctx, new_config.filters, new_overrides, new_sessions
        )
    else:
        filter_result = base.filter_result

    # FP09 B6: re-resolve allowlist only when config (the one input) changed.
    # Notes-only / sessions-only swaps preserve the prior tuple identity so
    # the no-op-PATCH idempotency contract (P01) holds end-to-end.
    #
    # FP09 Cluster R H2 — load-bearing invariant: `compose_allowlist` is a
    # PURE FUNCTION of `config.paths` + `config.fs.granted_roots`. If a
    # future refactor lets sessions / notes / overrides affect allowlist
    # composition (e.g. session-scoped path grants), DROP THIS SHORT-CIRCUIT
    # — silently eliding the recompute would break sandbox correctness.
    allowed_roots = (
        compose_allowlist(
            new_config, log_stale=new_config.fs.granted_roots != base.config.fs.granted_roots
        )
        if config is not None
        else base.allowed_roots
    )

    return WorldState(
        config_path=base.config_path,
        config=new_config,
        machines=base.machines,
        cloneof_map=base.cloneof_map,
        bios_chain=base.bios_chain,
        chd_required=base.chd_required,
        ctx=new_ctx,
        overrides=new_overrides,
        sessions=new_sessions,
        review_state=new_review_state,
        filter_result=filter_result,
        notes=new_notes,
        pictures=pictures if pictures is not None else base.pictures,
        themes=themes if themes is not None else base.themes,
        allowed_roots=allowed_roots,
        data_dir=base.data_dir,
        # DS02 G2: machines are immutable post-parse, so the precomputed
        # `bytes_by_machine` mapping is unchanged across PATCH /api/config
        # / sessions / notes swaps — pass through.
        listxml_build=base.listxml_build,
        bytes_by_machine=base.bytes_by_machine,
        # mame-curator-1095 § 4.2: derived from `machines`, which passes
        # through unchanged — so setup mode survives a config PATCH. Letting
        # it fall back to the default would clear the SPA's setup banner
        # while the library was still empty.
        setup_required=base.setup_required,
        dat_stamp=base.dat_stamp,
    )


_MERGE_MAX_DEPTH = 10  # FP21-N: depth cap on deep_merge recursion


def deep_merge(base: dict[str, Any], patch: dict[str, Any], *, _depth: int = 0) -> dict[str, Any]:
    """Recursive merge: scalars/lists replace; nested dicts merge.

    FP21-N: bounded recursion depth (``_MERGE_MAX_DEPTH``) so a
    pathological patch body of ``{"a": {"a": {"a": ...}}}`` can't
    stack-overflow the worker. Legitimate config sections are 1-2 levels
    deep; ``10`` is a generous ceiling. The route also validates the
    body against ``AppConfigPatch`` which forbids unknown top-level
    keys, so this depth cap is defence-in-depth.
    """
    if _depth >= _MERGE_MAX_DEPTH:
        # Treat over-deep patches as replace-at-this-level — preserves
        # idempotence should a patch ever nest a deep dict on purpose.
        return dict(patch)
    out = dict(base)
    for k, v in patch.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = deep_merge(out[k], v, _depth=_depth + 1)
        else:
            out[k] = v
    return out


def filter_relevant_changed(old: AppConfig, new: AppConfig) -> bool:
    """Return True iff a filter recompute is required."""
    return old.filters != new.filters
