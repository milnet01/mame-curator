"""mame-curator-1300 — ``copy`` refuses one folder as both source and destination."""

from __future__ import annotations

from pathlib import Path

import pytest

from mame_curator.cli import build_parser, run
from tests.copy.test_cli_copy import _stub_inputs


@pytest.mark.parametrize("through_a_link", [False, True])
def test_one_folder_for_games_and_destination_is_refused(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    through_a_link: bool,
) -> None:
    monkeypatch.chdir(tmp_path)
    dat, listxml, report = _stub_inputs(tmp_path)
    games = tmp_path / "games"
    games.mkdir()
    (games / "x.zip").write_bytes(b"x")
    (games / "other.zip").write_bytes(b"not selected")
    dest = games
    if through_a_link:
        dest = tmp_path / "link"
        try:
            dest.symlink_to(games, target_is_directory=True)
        except OSError:
            pytest.skip("this machine cannot make a symlink")
    args = build_parser().parse_args(
        [
            "copy", "--apply", "--conflict", "overwrite", "--delete-existing-zips",
            "--dat", str(dat), "--listxml", str(listxml),
            "--filter-report", str(report),
            "--source", str(games), "--dest", str(dest),
        ]
    )  # fmt: skip

    assert run(args) == 1

    assert "one folder" in " ".join(capsys.readouterr().err.split())
    assert sorted(p.name for p in games.iterdir()) == ["other.zip", "x.zip"]
