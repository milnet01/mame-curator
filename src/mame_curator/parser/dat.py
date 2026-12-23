"""Stream a MAME non-merged DAT XML into Machine records.

Uses lxml.iterparse so the 48 MB XML never lives in memory in full.
Each <machine> element is processed and then cleared.
"""

from __future__ import annotations

import logging
import lzma
import tempfile
import zipfile
import zlib
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import IO, Any

# XML safety: lxml is used with the hardened iterparse kwargs in
# HARDENED_ITERPARSE_KWARGS below (resolve_entities=False blocks Billion
# Laughs internal-entity expansion, no_network=True blocks http(s)/ftp DTD
# fetches, huge_tree=False refuses pathologically deep trees, load_dtd=False
# blocks external-DTD fetches). FP25-K(1): the previous comment leaned on
# "trusted source" framing — but Phase 4 exposes parse_dat through the API
# where the upstream path is network-controlled, so the safety guarantee
# now comes from the iterparse kwargs alone. defusedxml.lxml is deprecated
# upstream, so direct lxml + explicit kwargs is the supported path.
from lxml import etree
from pydantic import ValidationError

from mame_curator.parser.errors import DATError
from mame_curator.parser.manufacturer import split_manufacturer
from mame_curator.parser.models import BiosSet, DriverStatus, Machine, Rom

logger = logging.getLogger(__name__)

# FP20-A: cap zip-bomb decompressed size before extraction. The real
# Pleasuredome DAT is ~50 MiB extracted, so 256 MiB leaves ~5x headroom
# for legitimate growth without admitting a denial-of-disk attack.
# FP25-K(2): the upstream contract is "one .xml inside the zip" — the
# multi-member case is rejected earlier (DATError "contains multiple
# .xml files"), so the cap only ever applies to that single member's
# central-dir-declared decompressed size. Reading file_size is
# metadata-only; the cap fires before any payload is decompressed.
_MAX_DAT_BYTES = 256 * 1024 * 1024


# A zip member's body is corrupt: a stored member fails the CRC check
# (BadZipFile); a deflated one, the usual case, fails in the decompressor
# (zlib.error) or ends early (EOFError).
_MEMBER_CORRUPT_ERRORS = (zipfile.BadZipFile, zlib.error, EOFError, lzma.LZMAError)


# FP20-A: every ``etree.iterparse`` call site passes these kwargs directly.
# Unlike ``etree.parse``, iterparse does not accept ``parser=...``;
# the safety knobs are direct iterparse kwargs. Setting these explicitly
# is defense-in-depth even though no_network=True is already the default —
# the spec contract is "every iterparse spells out the hardened set."
HARDENED_ITERPARSE_KWARGS: dict[str, Any] = {
    "resolve_entities": False,
    "no_network": True,
    "huge_tree": False,
    "load_dtd": False,
}


def parse_dat(path: Path) -> dict[str, Machine]:
    """Parse a MAME non-merged DAT XML into a dict of Machine records.

    Accepts either a `.xml` file or a `.zip` containing a single `.xml`.
    """
    if not path.exists():
        raise DATError("DAT path does not exist", path=path)

    with _resolve_xml(path) as xml_path:
        return _stream_machines(xml_path, source=path)


def check_dat_start(path: Path) -> None:
    """Raise ``DATError`` unless ``path`` starts as a MAME DAT.

    mame-curator-1208: reads only up to the first ``<machine>``, which must
    read as ``parse_dat`` reads it, so the setup wizard can refuse another
    file at once. A fault further on is left to ``parse_dat``.
    """
    try:
        with _open_dat_stream(path) as stream:
            for _event, elem in etree.iterparse(
                stream, events=("end",), tag="machine", **HARDENED_ITERPARSE_KWARGS
            ):
                _machine_from_element(elem, set())
                return
    except DATError as exc:
        # mame-curator-1236: a machine's own fault is raised without a path.
        if exc.path is not None:
            raise
        raise DATError(str(exc), path=path) from exc
    except etree.XMLSyntaxError as exc:
        raise DATError(f"XML parse failed: {exc}", path=path) from exc
    except ValidationError as exc:
        raise DATError(f"first machine is not valid: {exc}", path=path) from exc
    except _MEMBER_CORRUPT_ERRORS as exc:
        raise DATError(f"DAT zip member is corrupt: {exc}", path=path) from exc
    except OSError as exc:
        raise DATError(f"failed to read DAT XML: {exc}", path=path) from exc
    raise DATError("DAT contained no <machine> elements", path=path)


@contextmanager
def _open_dat_stream(path: Path) -> Iterator[IO[bytes]]:
    """Yield the DAT's XML as a byte stream; a ``.zip``'s member is read, not unpacked.

    mame-curator-1214: the quick check stops at the first machine, so unpacking
    the whole member first would cost the time the check exists to save.
    """
    if path.suffix.lower() != ".zip":
        with path.open("rb") as file:
            yield file
        return
    with _open_dat_zip(path) as (zf, info):
        try:
            stream = zf.open(info)
        except (NotImplementedError, RuntimeError) as exc:
            # An unsupported compression method such as Deflate64, or an
            # encrypted member: zipfile refuses at open.
            raise DATError(f"DAT zip member could not be read: {exc!r}", path=path) from exc
        with stream:
            yield stream


@contextmanager
def _open_dat_zip(path: Path) -> Iterator[tuple[zipfile.ZipFile, zipfile.ZipInfo]]:
    """Open a DAT ``.zip`` and yield its one ``.xml`` member, past every zip defence."""
    # Open + cleanup are split so the consumer's `with` body can raise without
    # that exception being captured by the open's `except` clauses. The
    # `try/finally` after a successful open binds `zf.close()` to the next
    # bytecode boundary, eliminating the fd-leak window the prior
    # `zip_ctx = ZipFile(path); with zip_ctx as zf:` pattern had between
    # assignment and `__enter__` (FP04 A2).
    try:
        zf = zipfile.ZipFile(path)
    except zipfile.BadZipFile as exc:
        # Per parser/spec.md "Edge cases": corrupt/truncated zips raise
        # DATError with the path, not a bare BadZipFile. The CLI's
        # ParserError catch then converts this to a user-facing stderr
        # message instead of a raw Python traceback.
        raise DATError(f"DAT zip is corrupt or truncated: {exc}", path=path) from exc
    except OSError as exc:
        # FP04 A1: PermissionError, IsADirectoryError, EIO etc. are disjoint
        # from BadZipFile. Same CLI-spec contract — typed error, not raw OSError.
        raise DATError(f"failed to open DAT zip: {exc}", path=path) from exc
    try:
        xml_members = [n for n in zf.namelist() if n.lower().endswith(".xml")]
        if len(xml_members) == 0:
            raise DATError("DAT zip contains zero .xml files", path=path)
        if len(xml_members) > 1:
            raise DATError(f"DAT zip contains multiple .xml files: {xml_members}", path=path)
        member = xml_members[0]
        # Per parser/spec.md G5: defend against zip-slip. The API passes
        # parse_dat a path it was sent, so the zip is not trusted. Reject
        # absolute paths and any `..` traversal component before unpacking.
        member_path = Path(member)
        if member_path.is_absolute() or ".." in member_path.parts:
            raise DATError(
                f"DAT zip member {member!r} has an unsafe path (absolute or '..')",
                path=path,
            )
        # FP20-A: refuse extraction if the central-dir advertises a
        # decompressed size beyond the cap. Reading file_size is metadata-
        # only and never decompresses payload — so a malicious 100 KB zip
        # claiming gigabytes can't fill the tempdir.
        info = zf.getinfo(member)
        if info.file_size > _MAX_DAT_BYTES:
            raise DATError(
                f"DAT zip member {member!r} declared size {info.file_size} "
                f"exceeds size cap {_MAX_DAT_BYTES} (zip-bomb defence)",
                path=path,
            )
        yield zf, info
    finally:
        zf.close()


@contextmanager
def _resolve_xml(path: Path) -> Iterator[Path]:
    """Yield a Path to the actual XML, extracting from .zip if needed."""
    if path.suffix.lower() != ".zip":
        yield path
        return
    with _open_dat_zip(path) as (zf, info), tempfile.TemporaryDirectory() as tmp:
        try:
            extracted = zf.extract(info, path=tmp)
        except _MEMBER_CORRUPT_ERRORS as exc:
            raise DATError(f"DAT zip member is corrupt: {exc}", path=path) from exc
        except (NotImplementedError, RuntimeError, OSError) as exc:
            # An unsupported compression method such as Deflate64
            # (NotImplementedError), an encrypted member (RuntimeError),
            # a corrupt bzip2 stream or a full disk (OSError).
            raise DATError(f"DAT zip member could not be extracted: {exc!r}", path=path) from exc
        yield Path(extracted)


def _stream_machines(xml_path: Path, *, source: Path) -> dict[str, Machine]:
    """Read every machine from ``xml_path``; errors name ``source``, the user's file.

    mame-curator-1236: for a ``.zip`` the two differ, and ``xml_path`` is a
    temp file that is gone by the time anyone reads the error.
    """
    machines: dict[str, Machine] = {}
    seen_unknown_statuses: set[str] = set()
    try:
        # mame-curator-1289: opened here, not by iterparse, so a parse that
        # raises part-way still closes the file.
        with xml_path.open("rb") as xml_file:
            for _event, elem in etree.iterparse(
                xml_file,
                events=("end",),
                tag="machine",
                **HARDENED_ITERPARSE_KWARGS,
            ):
                machine = _machine_from_element(elem, seen_unknown_statuses)
                if machine.name in machines:
                    raise DATError(f"duplicate machine name: {machine.name!r}", path=source)
                machines[machine.name] = machine
                # Canonical lxml fast-iter cleanup: clear() empties the element's children
                # but doesn't detach it from the parent <datafile>, so the spine accumulates
                # empty <machine> siblings throughout the parse — defeating streaming on a
                # 43k-machine DAT. Detaching previous siblings keeps memory bounded to ~1.
                elem.clear()
                while elem.getprevious() is not None:
                    del elem.getparent()[0]
    except DATError as exc:
        # mame-curator-1236: a machine's own fault is raised without a path.
        if exc.path is not None:
            raise
        raise DATError(str(exc), path=source) from exc
    except etree.XMLSyntaxError as exc:
        raise DATError(f"XML parse failed: {exc}", path=source) from exc
    except OSError as exc:
        # FP04 A3: an OSError from opening or reading (file disappeared race,
        # EIO, perms revoked between exists() and read) would otherwise
        # propagate raw past the CLI's ParserError catch.
        raise DATError(f"failed to read DAT XML: {exc}", path=source) from exc
    if not machines:
        raise DATError(
            "DAT contained no <machine> elements; check that this file is actually a MAME DAT",
            path=source,
        )
    return machines


def _machine_from_element(elem: Any, seen_unknown_statuses: set[str]) -> Machine:
    name = elem.get("name")
    if not name:
        raise DATError("machine element missing required 'name' attribute")
    description_elem = elem.find("description")
    if description_elem is None:
        raise DATError(f"machine {name!r} missing required <description>")
    # FP28 B3: itertext() walks child element text + tails, so a
    # mixed-content <description>Foo <i>bar</i> baz</description> yields
    # the full "Foo bar baz" rather than only ".text" ("Foo "). MAME DATs
    # don't currently ship mixed-content, but the fix is defensive.
    description = "".join(description_elem.itertext()).strip()
    if not description:
        raise DATError(f"machine {name!r} missing required <description>")

    raw_manufacturer = _text(elem, "manufacturer")
    publisher, developer = split_manufacturer(raw_manufacturer)

    return Machine(
        name=name,
        description=description,
        year=_year_or_none(_text(elem, "year")),
        manufacturer_raw=raw_manufacturer,
        publisher=publisher,
        developer=developer,
        cloneof=elem.get("cloneof"),
        romof=elem.get("romof"),
        is_bios=elem.get("isbios") == "yes",
        is_device=elem.get("isdevice") == "yes",
        is_mechanical=elem.get("ismechanical") == "yes",
        runnable=elem.get("runnable") != "no",
        roms=tuple(_rom_from_element(r) for r in elem.findall("rom")),
        biossets=tuple(_biosset_from_element(b) for b in elem.findall("biosset")),
        driver_status=driver_status_from_element(elem.find("driver"), seen_unknown_statuses),
        sample_of=elem.get("sampleof"),
    )


def _text(elem: Any, child: str) -> str | None:
    found = elem.find(child)
    if found is None or not found.text:
        return None
    return str(found.text)


_MIN_PLAUSIBLE_YEAR = 1970
_MAX_PLAUSIBLE_YEAR = 2100


def _year_or_none(raw: str | None) -> int | None:
    """Per parser/spec.md G2: <year> values outside [1970, 2100] → None.

    MAME's earliest video output (Computer Space) is 1971; values like 1 or
    9999 are DAT typos, not legitimate dates. Out-of-range silently → None
    rather than DATError so a single typo in a 43k-machine DAT doesn't fail
    the whole parse.
    """
    if not raw:
        return None
    try:
        year = int(raw)
    except ValueError:
        return None
    if year < _MIN_PLAUSIBLE_YEAR or year > _MAX_PLAUSIBLE_YEAR:
        return None
    return year


def _rom_from_element(elem: Any) -> Rom:
    raw_size = elem.get("size")
    try:
        size = int(raw_size) if raw_size else None
    except ValueError as exc:
        rom_name = elem.get("name", "<unnamed>")
        raise DATError(f"rom {rom_name!r} has non-integer size {raw_size!r}") from exc
    try:
        return Rom(
            name=elem.get("name", ""),
            size=size,
            crc=elem.get("crc"),
            sha1=elem.get("sha1"),
        )
    except ValidationError as exc:
        raise DATError(f"<rom> validation failed: {exc.errors(include_url=False)}") from exc


def _biosset_from_element(elem: Any) -> BiosSet:
    try:
        return BiosSet(
            name=elem.get("name", ""),
            description=elem.get("description"),
            default=elem.get("default") == "yes",
        )
    except ValidationError as exc:
        raise DATError(f"<biosset> validation failed: {exc.errors(include_url=False)}") from exc


def driver_status_from_element(elem: Any, seen_unknown_statuses: set[str]) -> DriverStatus | None:
    """Parse <driver status="...">; unknown values log once per status string.

    Used by both the DAT and the `-listxml` parser. Per parser/spec.md G3:
    DriverStatus is open-membership. Future MAME schema additions log a
    warning and return None — they do NOT raise DATError. The caller passes
    one `seen_unknown_statuses` set for its whole file, to avoid log floods
    on a 43k-machine input where one unknown status would otherwise produce
    ~3% of all log lines.
    """
    if elem is None:
        return None
    status = elem.get("status")
    if status is None:
        return None
    try:
        return DriverStatus(status)
    except ValueError:
        if status not in seen_unknown_statuses:
            logger.warning("unknown driver status %r — logging once per status string", status)
            seen_unknown_statuses.add(status)
        return None
