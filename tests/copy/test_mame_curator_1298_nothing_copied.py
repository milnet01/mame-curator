"""mame-curator-1298: an OVERWRITE copy that brings no game keeps the playlist.

With the source drive unplugged every winner is missing; the run used to write
an empty playlist and report OK. Contract: ``copy/spec.md`` § Which winners
become entries.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from mame_curator.cli import build_parser, run
from mame_curator.copy import run_copy
from mame_curator.copy.types import ConflictStrategy, CopyPlan, CopyReport, CopyReportStatus

from ._runner_helpers import _machine, _plan

_OLD_PLAYLIST = b'{"version": "1.5", "items": [{"path": "/old/sf2.zip", "label": "old"}]}'


def _folders(tmp_path: Path) -> tuple[Path, Path]:
    """An empty source, and a destination holding a playlist and two old games."""
    source, dest = tmp_path / "source", tmp_path / "dest"
    source.mkdir()
    dest.mkdir()
    (dest / "mame.lpl").write_bytes(_OLD_PLAYLIST)
    (dest / "sf2.zip").write_bytes(b"old sf2")
    (dest / "pacman.zip").write_bytes(b"old pacman")
    return source, dest


def _overwrite_plan(source: Path, dest: Path, *winners: str) -> CopyPlan:
    return _plan(
        winners=winners,
        machines={name: _machine(name) for name in winners},
        bios_chain={},
        source_dir=source,
        dest_dir=dest,
        conflict_strategy=ConflictStrategy.OVERWRITE,
        delete_existing_zips=True,
    )


def _assert_nothing_changed(report: CopyReport, dest: Path) -> None:
    assert report.status is CopyReportStatus.PARTIAL_FAILURE
    assert any("No game was copied" in warning for warning in report.warnings)
    assert (dest / "mame.lpl").read_bytes() == _OLD_PLAYLIST
    assert (dest / "sf2.zip").is_file()
    assert not report.recycled


def test_every_source_missing_keeps_the_playlist_and_the_old_files(tmp_path: Path) -> None:
    source, dest = _folders(tmp_path)

    report = run_copy(_overwrite_plan(source, dest, "pacman"), data_dir=tmp_path / "data")

    _assert_nothing_changed(report, dest)


def test_every_copy_failing_keeps_the_playlist_and_the_old_files(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source, dest = _folders(tmp_path)
    (source / "pacman.zip").write_bytes(b"new pacman")

    def fail(*_: object, **__: object) -> None:
        raise OSError("disk gone")

    monkeypatch.setattr("mame_curator.copy.runner.copy_one", fail)

    report = run_copy(_overwrite_plan(source, dest, "pacman"), data_dir=tmp_path / "data")

    _assert_nothing_changed(report, dest)


def test_a_partly_missing_overwrite_lists_the_games_whose_old_copy_is_there(
    tmp_path: Path,
) -> None:
    source, dest = _folders(tmp_path)
    (source / "galaga.zip").write_bytes(b"new galaga")

    report = run_copy(
        _overwrite_plan(source, dest, "galaga", "pacman", "gone"), data_dir=tmp_path / "data"
    )

    assert report.status is CopyReportStatus.OK
    items = json.loads((dest / "mame.lpl").read_text(encoding="utf-8"))["items"]
    assert sorted(Path(item["path"]).name for item in items) == ["galaga.zip", "pacman.zip"]


def test_the_command_line_says_nothing_was_copied_and_exits_non_zero(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    source, dest = _folders(tmp_path)
    monkeypatch.chdir(tmp_path)  # the CLI's data folder is ./data
    xml = tmp_path / "tiny.xml"
    xml.write_text(
        '<?xml version="1.0"?><mame><machine name="pacman">'
        "<description>Pac-Man</description></machine></mame>",
        encoding="utf-8",
    )
    wanted = tmp_path / "filter-report.json"
    wanted.write_text(json.dumps({"winners": ["pacman"]}), encoding="utf-8")
    args = ["copy", "--apply", "--conflict", "overwrite", "--dat", str(xml)]
    args += ["--listxml", str(xml), "--filter-report", str(wanted)]
    args += ["--source", str(source), "--dest", str(dest)]

    code = run(build_parser().parse_args(args))

    assert code == 1
    assert "No game was copied" in capsys.readouterr().err
    assert (dest / "mame.lpl").read_bytes() == _OLD_PLAYLIST
