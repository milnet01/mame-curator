"""mame-curator-1225 — compressed playlists and Windows file names.

CR-02-9: an RZIP chunk must not inflate past the header's chunk size, and
a declared total past the cap is refused before anything is inflated.
CR-02-10: a short name that Windows reads as a device, or that holds a
character Windows forbids, is not a plain file name. No machine in MAME
0.287's listxml is affected (checked 2026-11-11).
"""

from __future__ import annotations

import json
import struct
import zlib
from pathlib import Path

import pytest
import zstandard

from mame_curator.copy import playlist
from mame_curator.copy.errors import PlaylistError
from mame_curator.copy.paths import is_safe_short_name


def _rzip_v1(chunk_size: int, chunks: list[bytes], total: int) -> bytes:
    out = b"#RZIPv\x01#" + struct.pack("<IQ", chunk_size, total)
    for raw in chunks:
        block = zlib.compress(raw)
        out += struct.pack("<I", len(block)) + block
    return out


def _lpl(tmp_path: Path, data: bytes) -> Path:
    path = tmp_path / "mame.lpl"
    path.write_bytes(data)
    return path


def test_a_chunk_that_inflates_past_the_chunk_size_is_refused(tmp_path: Path) -> None:
    body = json.dumps({"items": []}).encode().ljust(10_000)
    data = _rzip_v1(64, [body], len(body))
    with pytest.raises(PlaylistError):
        playlist.read_lpl(_lpl(tmp_path, data))


def test_a_chunk_size_of_zero_is_refused(tmp_path: Path) -> None:
    """mame-curator-1273 (RC30-01-4): zlib reads a limit of 0 as no limit."""
    body = json.dumps({"items": []}).encode().ljust(10_000)
    data = _rzip_v1(0, [body], len(body))
    with pytest.raises(PlaylistError):
        playlist.read_lpl(_lpl(tmp_path, data))


def test_a_zstd_chunk_that_inflates_past_the_chunk_size_is_refused(tmp_path: Path) -> None:
    """mame-curator-1273 (RC30-01-4): zstd ignores max_output_size when the
    frame declares its own size, so version 2 needs its own bound."""
    body = json.dumps({"items": []}).encode().ljust(10_000)
    block = zstandard.ZstdCompressor().compress(body)
    data = b"#RZIPv\x02#" + struct.pack("<IQ", 64, len(body))
    data += struct.pack("<I", len(block)) + block
    with pytest.raises(PlaylistError):
        playlist.read_lpl(_lpl(tmp_path, data))


def test_a_declared_total_past_the_cap_is_refused(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The chunk cannot be decompressed, so reading it first would fail otherwise.
    data = b"#RZIPv\x01#" + struct.pack("<IQ", 64, 100) + struct.pack("<I", 4) + b"junk"
    monkeypatch.setattr(playlist, "_RZIP_MAX_BYTES", 99)
    with pytest.raises(PlaylistError, match="over the 99 cap"):
        playlist.read_lpl(_lpl(tmp_path, data))


@pytest.mark.parametrize(
    "name",
    [
        *("con", "NUL", "Aux", "prn", "com1", "LPT9", "a*b", "a?b", 'a"b', "a<b", "a>b", "a|b"),
        # review-code 2026-12-07: Windows also reserves these, and a device
        # name with an extension or a trailing space or dot.
        *("con.x", "CON ", "nul.", "aux.zip", "conin$", "CONOUT$", "com¹", "lpt³"),
    ],
)
def test_a_name_windows_cannot_hold_is_refused(name: str) -> None:
    assert not is_safe_short_name(name)


@pytest.mark.parametrize(
    "name", ["pacman", "conan", "nulla", "com", "lpt", "aux2x", "1942", "console", "con_x"]
)
def test_a_plain_name_is_kept(name: str) -> None:
    assert is_safe_short_name(name)
