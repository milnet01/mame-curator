"""mame-curator-1291 — review fixes in parser/."""

from __future__ import annotations

from pathlib import Path

import pytest

from mame_curator.parser import DATError, INIError, parse_dat
from mame_curator.parser import ini as ini_mod


@pytest.mark.parametrize(
    "body",
    [
        '<machine name="a&#10;b"><description>x</description></machine>' * 2,
        '<machine name="a&#10;b"/>',
        '<machine name="a&#10;b"><description> </description></machine>',
        '<machine name="ok"><description>x</description><rom name="a&#10;b" size="big"/></machine>',
    ],
    ids=["duplicate", "no-description", "empty-description", "bad-rom-size"],
)
def test_a_name_from_the_dat_cannot_split_the_error_line(tmp_path: Path, body: str) -> None:
    dat = tmp_path / "d.xml"
    dat.write_text(f"<datafile>{body}</datafile>", encoding="utf-8")
    with pytest.raises(DATError) as excinfo:
        parse_dat(dat)
    assert "\n" not in str(excinfo.value)
    assert "'a\\nb'" in str(excinfo.value)


def test_an_oversized_ini_is_refused(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    path = tmp_path / "catver.ini"
    path.write_bytes(b"[Category]\npacman=Maze\n")
    monkeypatch.setattr(ini_mod, "_MAX_INI_BYTES", 8, raising=False)
    with pytest.raises(INIError, match="cap"):
        ini_mod.parse_catver(path)
