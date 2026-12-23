"""mame-curator-1291 group 08: the command-line findings of the 2026-12-07 review.

Each test names the finding it locks. The `serve` ones are in
`test_mame_curator_1226_single_instance.py`.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
import yaml

from mame_curator.cli import build_parser, run
from mame_curator.cli.commands._single_instance import InstanceLock
from mame_curator.updates.ini import INIRefreshReport
from mame_curator.updates.snaps import SnapsRefreshReport

_TESTS = Path(__file__).resolve().parents[1]
_MINI_DAT = _TESTS / "parser" / "fixtures" / "mini.dat.xml"
_LISTXML = _TESTS / "api" / "fixtures" / "api_listxml.xml"


def _run(*argv: str) -> int:
    return run(build_parser().parse_args(list(argv)))


@pytest.fixture
def ini_download(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_refresh(*, dest_dir: Path, client: Any) -> INIRefreshReport:
        return INIRefreshReport(updated=["catver.ini"])

    monkeypatch.setattr("mame_curator.updates.refresh_inis", fake_refresh)


@pytest.fixture
def config(tmp_path: Path) -> Path:
    path = tmp_path / "config.yaml"
    path.write_text("paths: {}\n", encoding="utf-8")
    return path


@pytest.fixture
def running_copy(config: Path) -> Iterator[None]:
    """`serve` runs with `config`, so it holds that folder's claim."""
    lock = InstanceLock(config.parent / "data")
    assert lock.claim("http://127.0.0.1:8080/")
    yield
    lock.release()


def _setup_args(folder: Path, *extra: str) -> list[str]:
    """`setup` with paths as given relative to the current folder, `folder`."""
    (folder / "roms").mkdir()
    (folder / "mame.xml").write_text("<mame></mame>\n", encoding="utf-8")
    flags = ["--source-roms", "roms", "--source-dat", "mame.xml"]
    return ["setup", *flags, "--dest-roms", "dest", "--retroarch-playlist", "mame.lpl", *extra]


# ---- 08.2: a running app would write its own copy of the config back --------


@pytest.mark.usefixtures("ini_download", "running_copy")
def test_refresh_inis_leaves_the_config_of_a_running_app(
    config: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert _run("refresh-inis", "--dest", str(tmp_path / "inis"), "--config", str(config)) == 0
    assert config.read_text(encoding="utf-8") == "paths: {}\n"
    assert "Close it, then run this command again" in capsys.readouterr().out


@pytest.mark.usefixtures("running_copy")
def test_setup_force_leaves_the_config_of_a_running_app(
    config: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.chdir(tmp_path)
    assert _run(*_setup_args(tmp_path, "--out", str(config), "--force")) == 1
    assert config.read_text(encoding="utf-8") == "paths: {}\n"
    assert "is running with" in capsys.readouterr().err


# ---- 08.4, 08.5: files that are not what the command expects ----------------


@pytest.mark.usefixtures("ini_download")
def test_refresh_inis_says_a_config_is_not_utf8(
    config: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    config.write_bytes(b"paths: {}  # caf\xe9\n")
    assert _run("refresh-inis", "--dest", str(tmp_path / "inis"), "--config", str(config)) == 0
    assert "was not updated" in capsys.readouterr().out


@pytest.mark.parametrize(
    "report",
    [
        b'["pacman"]',
        b'{"winners": [{"name": "pacman"}]}',
        b'{"winners": [["pacman"]]}',
        b'{"winners": null}',
        b'{"winners": ["caf\xe9"]}',
    ],
)
def test_a_malformed_filter_report_is_one_line(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], report: bytes
) -> None:
    path = tmp_path / "report.json"
    path.write_bytes(report)
    inputs = ["--dat", str(_MINI_DAT), "--listxml", str(_LISTXML), "--filter-report", str(path)]
    folders = ["--source", str(tmp_path), "--dest", str(tmp_path / "dest")]
    assert _run("copy", "--dry-run", *inputs, *folders) == 1
    err = capsys.readouterr().err
    assert "filter report" in err
    assert len(err.splitlines()) == 1


# ---- 08.3: which data folder `copy` uses ------------------------------------


@pytest.fixture
def two_data_folders(
    config: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> dict[str, Path]:
    """The config's data folder, and `./data` where the command runs."""
    here = tmp_path / "here"
    here.mkdir()
    monkeypatch.chdir(here)
    return {"config": config.parent / "data", "here": here / "data"}


@pytest.mark.parametrize("used", ["config", "here"])
def test_purge_recycle_purges_and_names_one_data_folder(
    config: Path,
    two_data_folders: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    used: str,
) -> None:
    for folder in two_data_folders.values():
        old = folder / "recycle" / "20200101T000000Z-0000"
        old.mkdir(parents=True)
        (old / "pacman.zip").write_bytes(b"rom")
        os.utime(old, (0, 0))
    flags = ["--config", str(config)] if used == "config" else []

    assert _run("copy", "--purge-recycle", *flags) == 0

    emptied = [name for name, d in two_data_folders.items() if not any((d / "recycle").iterdir())]
    assert emptied == [used]
    assert f"data folder: '{two_data_folders[used]}'" in capsys.readouterr().out


@pytest.mark.parametrize("used", ["config", "here"])
def test_copy_logs_in_and_names_one_data_folder(
    config: Path,
    two_data_folders: dict[str, Path],
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    used: str,
) -> None:
    (tmp_path / "report.json").write_text('{"winners": ["pacman"]}', encoding="utf-8")
    (tmp_path / "roms").mkdir()
    (tmp_path / "roms" / "pacman.zip").write_bytes(b"rom")
    (tmp_path / "dest").mkdir()
    flags = ["--config", str(config)] if used == "config" else []
    inputs = ["--dat", str(_MINI_DAT), "--listxml", str(_LISTXML)]
    inputs += ["--filter-report", str(tmp_path / "report.json")]
    inputs += ["--source", str(tmp_path / "roms"), "--dest", str(tmp_path / "dest")]

    assert _run("copy", "--apply", *inputs, *flags) == 0

    logged = [n for n, d in two_data_folders.items() if (d / "activity.jsonl").exists()]
    assert logged == [used]
    assert f"data folder: '{two_data_folders[used]}'" in capsys.readouterr().out


def test_copy_refuses_a_config_that_is_not_there(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """A mistyped path must not start a second data folder beside it."""
    assert _run("copy", "--purge-recycle", "--config", str(tmp_path / "typo.yaml")) == 1
    assert "typo.yaml" in capsys.readouterr().err
    assert list(tmp_path.iterdir()) == []


def test_copy_refuses_a_folder_as_its_config(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """The data folder would be the one beside the folder, not the one in it."""
    monkeypatch.chdir(tmp_path)
    folder = tmp_path / "curator"
    folder.mkdir()
    assert _run("copy", "--purge-recycle", "--config", str(folder)) == 1
    printed = capsys.readouterr()
    assert f"'{folder}' is a folder" in printed.err
    assert "config.yaml file" in printed.err
    assert "data folder:" not in printed.out


# ---- 07.8, 08.7: refresh-snaps ----------------------------------------------


@pytest.mark.parametrize("url", ["file:///etc/passwd", "https://exa\x01mple.test/p.zip"])
def test_refresh_snaps_with_a_bad_url_is_one_line(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], url: str
) -> None:
    assert _run("refresh-snaps", "--dest", str(tmp_path), "--url", url) == 1
    assert len(capsys.readouterr().err.splitlines()) == 1


def test_refresh_snaps_does_not_break_a_long_address(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    url = "https://example.test/" + "a" * 120 + ".zip"

    async def fake_refresh(**_kwargs: Any) -> SnapsRefreshReport:
        return SnapsRefreshReport(True, url, files_extracted=1, files_skipped=0)

    monkeypatch.setattr("mame_curator.updates.refresh_snaps", fake_refresh)
    assert _run("refresh-snaps", "--dest", str(tmp_path)) == 0
    assert url in capsys.readouterr().out


# ---- 08.8: `serve` may start from another folder -----------------------------


def test_setup_saves_absolute_paths(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    work = tmp_path / "work"
    work.mkdir()
    monkeypatch.chdir(work)
    out = tmp_path / "elsewhere" / "config.yaml"
    assert _run(*_setup_args(work, "--out", str(out))) == 0
    assert yaml.safe_load(out.read_text(encoding="utf-8"))["paths"] == {
        "source_roms": str(work / "roms"),
        "source_dat": str(work / "mame.xml"),
        "dest_roms": str(work / "dest"),
        "retroarch_playlist": str(work / "mame.lpl"),
    }


def test_setup_keeps_relative_paths_in_this_folders_config(
    config: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """`serve` reads a ./config.yaml only from this folder, as for `refresh-inis`."""
    monkeypatch.chdir(tmp_path)
    assert _run(*_setup_args(tmp_path, "--force")) == 0
    assert "source_roms: roms\n" in config.read_text(encoding="utf-8")
