# parser/ spec

## Contract

- Streams a MAME non-merged DAT XML into typed `Machine` records keyed by short name.
- Tolerates a DAT path that is either a `.xml` file or a `.zip` containing a single `.xml`.
- Parses the five progettoSnaps reference INI files: `catver.ini`, `languages.ini`, `bestgames.ini`, `mature.ini`, `series.ini`.
- Parses the official MAME `-listxml` output (separate from the Pleasuredome DAT) for every fact the DAT leaves out: parent/clone links, CHD needs, BIOS chains, driver status and the MAME build.
- Splits a DAT `<manufacturer>` field that encodes both publisher and developer (e.g. `"Capcom (Sega license)"`) into a `(publisher, developer)` tuple.

## Public types

### `class Machine` (frozen Pydantic model)

| Field | Type | Source |
|---|---|---|
| `name` | `str` | DAT `<machine name="...">` (the short name) |
| `description` | `str` | DAT `<description>` |
| `year` | `int \| None` | DAT `<year>` (parsed; `"????"`, unparseable, and out-of-range values → `None`; see "Edge cases handled") |
| `manufacturer_raw` | `str \| None` | DAT `<manufacturer>` verbatim |
| `publisher` | `str \| None` | derived via `split_manufacturer` |
| `developer` | `str \| None` | derived via `split_manufacturer` (may equal publisher when no `(... license)` suffix) |
| `cloneof` | `str \| None` | DAT attribute |
| `romof` | `str \| None` | DAT attribute |
| `is_bios` | `bool` | DAT attribute `isbios="yes"` |
| `is_device` | `bool` | DAT attribute `isdevice="yes"` |
| `is_mechanical` | `bool` | DAT attribute `ismechanical="yes"` |
| `runnable` | `bool` | DAT attribute `runnable="no"` → `False`; default `True` |
| `roms` | `tuple[Rom, ...]` | DAT `<rom>` children |
| `biossets` | `tuple[BiosSet, ...]` | DAT `<biosset>` children |
| `driver_status` | `DriverStatus \| None` | DAT `<driver status="...">`; absent → filled from `-listxml` by `apply_driver_status`, else `None` |
| `sample_of` | `str \| None` | DAT attribute |

`Machine` is `frozen=True` (immutability per coding standards §3) and uses `model_config = ConfigDict(frozen=True, extra="forbid")`.

### `class Rom` (frozen)

| Field | Type | Notes |
|---|---|---|
| `name` | `str` | non-empty (`min_length=1`); a `<rom>` with missing or empty `name` is corruption → `DATError` |
| `size` | `int \| None` | non-negative (`ge=0`); negative sizes are nonsense and rejected by the model |
| `crc` | `str \| None` | |
| `sha1` | `str \| None` | |

### `class BiosSet` (frozen)

| Field | Type | Notes |
|---|---|---|
| `name` | `str` | non-empty (`min_length=1`); same discipline as `Rom.name` |
| `description` | `str \| None` | |
| `default` | `bool` | |

### `class DriverStatus` (str enum)

Member names: `GOOD`, `IMPERFECT`, `PRELIMINARY`. Underlying string values are lower-case (`"good"`, `"imperfect"`, `"preliminary"`) to match the DAT attribute verbatim — comparisons against the raw DAT string use the lower-case form; comparisons against the enum member use `DriverStatus.GOOD` etc.

The enum is **open-membership**: `<driver status="...">` values not in this set log a `logger.warning` and produce `Machine.driver_status = None`. They do *not* raise `DATError`. Rationale: MAME's schema has historically extended the set (`protection`, `palette`-style attributes); a closed enum would break parsing on every future MAME version. The warning is rate-limited to one log line per unique status string seen in a parse run (avoids log floods on a 43k-machine DAT).

### `class BIOSChainEntry` (frozen Pydantic model)

Per-machine view of the BIOS-chain join produced by `parse_listxml_bios_chain`.

- `romof: str | None` — name of the immediate parent ROM (the `romof=` attribute on `<machine>`), or `None` for machines with no parent ROM dependency.
- `biossets: tuple[str, ...]` — the `<biosset name="...">` children that this machine offers, in source order. These are BIOS option names inside this machine's own romset, not short names of other machines.
- `is_bios: bool` — `True` when the listxml `<machine>` carries `isbios="yes"`; `False` otherwise, including when the attribute is absent.

## Public functions

### `parse_dat(path: Path) -> dict[str, Machine]`

- Accepts `.xml` or `.zip`. For `.zip`, extracts to a temp file (single XML inside) and parses that.
- Streams via `lxml.iterparse(events=("end",), tag="machine", **HARDENED_ITERPARSE_KWARGS)` — never loads the full tree. Uses the canonical fast-iter idiom (`Element.clear()` plus `getprevious()` + `del parent[0]`) so the spine of empty siblings does not accumulate across the parse.
- **`HARDENED_ITERPARSE_KWARGS`** (FP20-A, defined in `parser/dat.py` and re-exported to `listxml.py`) pins four safety knobs at every `iterparse` call site:
  - `resolve_entities=False` — blocks Billion Laughs internal-entity expansion (lol1→lol2→…→lol5 DoS) AND the XXE `file://` entity-content leak that `no_network=True` alone does not block.
  - `no_network=True` — already the lxml default; pinned explicitly so a future lxml default-change can't silently relax the contract.
  - `huge_tree=False` — refuses pathologically deep XML trees.
  - `load_dtd=False` — refuses external DTD subset fetches.
- **Zip-bomb protection** (FP20-A): before `zf.extract`, reads `zf.getinfo(member).file_size` from the central directory (metadata only, no decompression) and refuses extraction if it exceeds `_MAX_DAT_BYTES` (256 MiB — ~5× headroom over the real ~50 MiB Pleasuredome DAT). A malicious 100 KB upload declaring gigabytes in its central directory raises `DATError` before any payload touches the tempdir.
- **Zip-slip protection**: rejects any `.zip` member whose path is absolute or contains `..` components → `DATError`. Defense in depth even when the threat model nominally trusts the source, because Phase 4's API exposes `parse_dat` to network-controlled inputs.
- Returns a dict keyed by `Machine.name`. Two machines with the same name is a `ParserError`.
- Raises `ParserError` on malformed XML, missing root element, missing required attributes, or duplicate `name`.

### `check_dat_start(path: Path) -> None`

- Raises `DATError` unless the file starts as a MAME DAT: its first `<machine>` must read as `parse_dat` reads it. `.xml` or `.zip`, with the same zip defences and `HARDENED_ITERPARSE_KWARGS`.
- Reads only up to the first machine, so it answers at once on the real DAT. A fault further on passes here and is left to `parse_dat` (mame-curator-1208, the setup wizard's list step).
- Reads a `.zip`'s member as a stream and never unpacks it (mame-curator-1214). The member rules match `parse_dat`'s: one `.xml` member, no zip-slip name, the size cap. A corrupt member body, an unsupported compression method or an encrypted member raises `DATError`.

### `parse_catver(path: Path) -> dict[str, str]`

- Returns `{shortname: category}`.
- Tolerates blank lines, lines starting with `;` or `#`, and section headers in `[brackets]`.
- Excludes progettoSnaps configuration-metadata sections (see "Metadata-section handling" below).
- Skips the `[VerAdded]` section. Its keys are shortnames, but its values are MAME versions, not categories.

### INI file formats

All five files open with a `[FOLDER_SETTINGS]` section (tool settings such as `RootFolderIcon mame`), a `;;` comment line naming the file's MAME version, and a `[ROOT_FOLDER]` header. progettoSnaps ships them with CRLF line endings; LF reads the same.

- `catver.ini` lists `shortname=category` lines under `[Category]`, then `[VerAdded]`.
- `languages.ini`, `bestgames.ini` and `series.ini` are MAME folder files: one `[Section]` per language, rating band or series, with one bare shortname per line under it.
- `mature.ini` lists bare shortnames directly under `[ROOT_FOLDER]`.

Before mame-curator-1220 the four folder-file parsers read `key=value` lines, so each returned nothing on the real files.

### `parse_languages(path: Path) -> dict[str, list[str]]`

- Returns `{shortname: [lang, ...]}`; each language is the name of a section listing the machine.
- A machine listed under several language sections gets every one, once each, in file order. That is data, not a conflict, and does not warn.

### `parse_bestgames(path: Path) -> dict[str, str]`

- Returns `{shortname: band}`, where `band` is the name of the section listing the machine, e.g. `"90 to 100 (Best Games)"`.
- A machine listed under two bands → the last wins; warn via `logger.warning`.

### `parse_mature(path: Path) -> set[str]`

- Returns the set of shortnames listed as adult content: every bare line under any section except `[FOLDER_SETTINGS]`, `[ROOT_FOLDER]` included.

### `parse_series(path: Path) -> dict[str, str]`

- Returns `{shortname: series_name}`, where `series_name` is the name of the section listing the machine.
- A machine listed under two series → the last wins; warn via `logger.warning`.

### `parse_listxml(path: Path) -> ListxmlFacts`

- Streams the listxml **once** and returns a frozen `ListxmlFacts` with four facts — `cloneof`, `bios_chain`, `disks: frozenset[str]` and `driver_status` — each exactly what the matching single-fact function below returns (mame-curator-1118). A fifth field, `build`, is the root's `build` attribute (the MAME version that wrote the file), or `None`; it is logged at INFO (ADR-0003).
- A caller needing more than one fact calls this. Each single-fact function is a full pass over the ~300 MB file, and three of them in a row made startup read it three or four times. `api/state.py` (`build_world`) and the `filter` and `copy` subcommands call it once.
- The only `lxml.iterparse` pass in `listxml.py`: it clears each element and detaches previous siblings to keep memory bounded across the 43k-machine listxml, and splats `HARDENED_ITERPARSE_KWARGS` (XXE / Billion Laughs / `file://` URI defence — see `parse_dat` above). Missing file, malformed XML, a mid-read `OSError` and a file with no named `<machine>` all raise `ListxmlError`.
- It reads every machine's `<driver>` whichever fact the caller wants, so an unknown driver status is logged once per value on every call, `copy` included.
- The single-fact functions below each call it and return one field, so each is a full pass. No application code calls them since mame-curator-1118.

### `parse_listxml_disks(path: Path) -> set[str]`

- Returns the set of machine shortnames that have at least one `<disk>` child.

### `parse_listxml_cloneof(path: Path) -> dict[str, str]`

- Returns `{clone_short_name: parent_short_name}` for every machine with a non-empty `cloneof` attribute. Parents and standalone machines are absent from the map.
- Used by `filter/` to reconstruct parent/clone relationships that the Pleasuredome DAT strips.
- Streaming + hardening contract as `parse_listxml`, which it calls.

### `parse_listxml_bios_chain(path: Path) -> dict[str, BIOSChainEntry]`

- Returns `{machine_short_name: BIOSChainEntry}` with one entry for **every** `<machine>` that carries a `name`, joining the listxml's `romof` chain with the per-machine `<biosset>` children and `isbios` flag. A name absent from the result is absent from the listxml. The chain is consumed by `copy/bios.py` (BIOS-dependency resolution), `copy/types.py` (`bios_chain` field of `CopyPlan`), `api/state.py` (WorldState assembly), `api/routes/games.py` (the `BIOS_MISSING` badge and filter, through `resolve_bios_dependencies` — membership alone is not a BIOS signal), and `cli/commands/copy.py` (the `copy` subcommand). `api/state.py` and `copy` read it from `parse_listxml(...).bios_chain`.
- The accompanying `BIOSChainEntry` Pydantic model carries `romof: str | None` + `biossets: tuple[str, ...]` + `is_bios: bool` — the per-machine view of the chain.
- Streaming + hardening contract as `parse_listxml`, which it calls.

### `parse_listxml_driver_status(path: Path) -> dict[str, DriverStatus]`

- Returns `{machine_short_name: DriverStatus}` from each `<machine>`'s `<driver status="...">`. Pleasuredome DATs carry no `<driver>` element, so this is where `driver_status` comes from on real data (mame-curator-1099). A machine with no `<driver>`, or a status outside `DriverStatus`, is absent; unknown statuses follow `DriverStatus`'s open-membership rule (logged once each).
- Streaming + hardening contract as `parse_listxml`, which it calls.

### `apply_driver_status(machines: dict[str, Machine], statuses: dict[str, DriverStatus]) -> dict[str, Machine]`

- Returns `machines` with each `driver_status` that is `None` filled from `statuses`. A value the DAT supplied wins; a machine absent from `statuses` stays `None`. `api/state.py` (WorldState assembly) and the `filter` subcommand apply it whenever a listxml is configured, before the filter runs.

### `split_manufacturer(raw: str | None) -> tuple[str | None, str | None]`

- Returns `(publisher, developer)`.
- `None` or empty input → `(None, None)`.
- `"Capcom"` → `("Capcom", "Capcom")`.
- `"Capcom (Sega license)"` → `("Capcom", "Sega")` — last `( ... license)` parenthetical is the developer.
- `"Bally / Midway"` → `("Bally / Midway", "Bally / Midway")` — slashes are kept verbatim; we do not attempt to split co-publisher cases.

## Metadata-section handling (all five INI parsers)

progettoSnaps INI files ship under section headers `[FOLDER_SETTINGS]` and `[ROOT_FOLDER]` containing tool configuration (icons, sort orders, UI hints). These keys are not machine shortnames and must not pollute the parsed output. The INI parsers filter these section names from their input via the shared `_META_SECTIONS = frozenset({"FOLDER_SETTINGS", "ROOT_FOLDER"})` deny-list. The exception is `parse_mature`: the real `mature.ini` lists its names under `[ROOT_FOLDER]`, so it skips only `[FOLDER_SETTINGS]`. New metadata sections introduced by future progettoSnaps versions should be added to `_META_SECTIONS`, not handled per-parser.

## Encoding policy (all five INI parsers)

A file over 64 MiB raises `INIError`.

INI files are read as UTF-8. Files containing bytes that aren't valid UTF-8 trigger a `logger.warning("invalid UTF-8 in <path>; falling back to latin-1")` and are then re-decoded as latin-1, which accepts every byte. The parser never silently substitutes U+FFFD without surfacing the warning, and never refuses to load a real-world progettoSnaps file just because some character was mojibake.

## Errors

- `ParserError(Exception)` — raised on malformed input. Sub-classes: `DATError`, `INIError`, `ListxmlError`. All carry the source path and a one-sentence cause. A machine or ROM name taken from the DAT is quoted with `repr()`, so it cannot split the message. The source path is the file the caller passed: for a `.zip`, the zip, never the temp file it was unpacked to (mame-curator-1236).

## Edge cases handled

- DAT `.zip` containing zero or multiple `.xml` files → `DATError` with the count.
- DAT `<year>` is `"????"` or `"19??"` → `Machine.year = None`.
- DAT `<machine>` with no `<description>` → `DATError` (description is required).
- DAT containing zero `<machine>` elements (valid XML but wrong root, or genuinely empty) → `DATError("DAT contained no <machine> elements")`. Without this, the user gets a confusing silent `{}` instead of a clear "wrong file?" signal.
- DAT `<rom>` or `<biosset>` with missing or empty `name` attribute → `DATError`. Empty names are corruption (downstream dedup-by-name would silently collide). Mirrors the `<machine>` discipline.
- DAT `<year>` outside `[1970, 2100]` → `Machine.year = None`. MAME's earliest video output (Computer Space) is 1971; values like `<year>1</year>` or `<year>9999</year>` are typos in the DAT, not legitimate dates. Bound is conservative on both ends to leave room for re-released or compilation entries.
- DAT attribute combinations: `isbios + isdevice` is allowed (some entries have both); we record both.
- **Pleasuredome DATs strip `cloneof` and `romof`.** Verified empirically: both the merged and non-merged Pleasuredome 0.284 DATs contain zero `cloneof=` / `romof=` attributes. As a consequence, parsing the Pleasuredome DAT alone yields `cloneof=None` for every machine. Parent/clone relationships come from the official MAME `-listxml` (acquired separately — see design §6.1 "Where `-listxml` comes from" for the tiered acquisition flow, and ADR-0003 for the rationale) and are joined onto Pleasuredome machines by short name in Phase 2's filter. The parser itself is faithful to the DAT and does not synthesize relationships.
- `catver.ini` shortname appearing twice → last write wins; warn via `logger.warning`. For the folder files, see each parser above.
- `catver.ini` line with no `=` separator → skipped silently (matches progettoSnaps' own tolerance).
- INI lines before the first `[Section]` header → skipped by all five parsers (their section name is `""`).
- INI section header with an inline trailing comment (`[Mature] ; old format`, `[Best]# tier`) → recognized as `Mature` / `Best`. The walker truncates at the first `]` rather than requiring it as the last character. Without this tolerance, an inline-commented `[FOLDER_SETTINGS]` header silently fails to filter and its keys leak into the parsed output. A `[…` line with no closing bracket is malformed and skipped.
- INI file with non-UTF-8 bytes → see "Encoding policy" above (warn + fall back to latin-1, never silent).
- DAT zip member with absolute path or `..` component → `DATError` ("zip-slip"). The API passes `parse_dat` a path it was sent, so the zip is not trusted.
- DAT `.zip` that is corrupt or truncated (the file is not a valid zip archive) → `DATError("DAT zip is corrupt or truncated: ..."`, path attached). A valid archive whose `.xml` member body is corrupt (bad CRC, or compressed data that will not decompress) → `DATError("DAT zip member is corrupt: ..."`, path attached). A member that cannot be extracted for another reason (an unsupported compression method such as Deflate64, an encrypted member, a corrupt bzip2 stream, a full disk) → `DATError("DAT zip member could not be extracted: ..."`, path attached). The parser MUST NOT propagate `zipfile.BadZipFile`, `zlib.error`, `EOFError`, `lzma.LZMAError`, `NotImplementedError`, `RuntimeError` or `OSError` from member extraction to the caller — every CLI-visible error path stays inside `ParserError` so the CLI's catch boundary holds and the user sees a structured message rather than a Python traceback.

## Out of scope

- Filtering or picking — handled by `filter/`.
- Downloading the INI / listxml files — handled by the shared `downloads.py` primitive (introduced with `updates/`) and the wizard (`setup/`).
- Acquiring the official MAME `-listxml` itself — the parser consumes it once it's on disk; how it got there is the wizard's problem (see design §6.1 "Where `-listxml` comes from").
- Verifying that DAT short names match a known set — handled by API startup validation.
- Software-list routing (post-v1, see design §13).
