"""mame-curator-1300 — Ctrl-C during ``copy --apply`` cancels the run, without a traceback."""

from __future__ import annotations

import json
import signal
from pathlib import Path
from typing import Any

import pytest

from mame_curator.cli import build_parser, run
from mame_curator.copy import executor, runner


@pytest.mark.parametrize("presses", [1, 2])
def test_ctrl_c_during_a_copy_exits_130(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, presses: int
) -> None:
    monkeypatch.chdir(tmp_path)
    games, dest = tmp_path / "games", tmp_path / "dest"
    games.mkdir()
    dest.mkdir()
    machines = "".join(
        f'<machine name="{n}"><description>{n}</description></machine>' for n in ("a", "b")
    )
    for n in ("a", "b"):
        (games / f"{n}.zip").write_bytes(b"x")
    dat = tmp_path / "tiny.xml"
    dat.write_text(f"<mame>{machines}</mame>", encoding="utf-8")
    report = tmp_path / "report.json"
    report.write_text(json.dumps({"winners": ["a", "b"]}), encoding="utf-8")
    real = executor.copy_one

    def interrupted(*args: Any, **kwargs: Any) -> Any:
        for _ in range(presses):
            signal.raise_signal(signal.SIGINT)
        return real(*args, **kwargs)

    monkeypatch.setattr(runner, "copy_one", interrupted)
    before = signal.getsignal(signal.SIGINT)
    args = build_parser().parse_args(
        [
            "copy", "--apply",
            "--dat", str(dat), "--listxml", str(dat),
            "--filter-report", str(report),
            "--source", str(games), "--dest", str(dest),
        ]
    )  # fmt: skip

    assert run(args) == 130

    assert signal.getsignal(signal.SIGINT) is before
    # One press lets the file under way finish; a second stops inside it.
    assert [p.name for p in dest.iterdir()] == (["a.zip"] if presses == 1 else [])
