"""mame-curator-1299 — programs the desktop bundle starts get the system's libraries.

PyInstaller points ``LD_LIBRARY_PATH`` at the bundle. Left in place, the
browser opener and RetroArch load the bundle's libraries and can crash.
"""

from __future__ import annotations

import os
import runpy
import sys
from pathlib import Path

import pytest

_ENTRY = Path(__file__).parents[2] / "packaging" / "entry.py"


@pytest.mark.parametrize("before", [None, "/opt/mine"], ids=["unset", "set-by-the-user"])
def test_the_bundle_gives_the_library_path_back(
    monkeypatch: pytest.MonkeyPatch, before: str | None
) -> None:
    seen: list[str | None] = []

    def main() -> int:
        seen.append(os.environ.get("LD_LIBRARY_PATH"))
        return 0

    monkeypatch.setattr("mame_curator.main.main", main)
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setenv("LD_LIBRARY_PATH", "/bundle/_internal")
    monkeypatch.delenv("LD_LIBRARY_PATH_ORIG", raising=False)
    if before is not None:
        monkeypatch.setenv("LD_LIBRARY_PATH_ORIG", before)

    with pytest.raises(SystemExit):
        runpy.run_path(str(_ENTRY))

    assert seen == [before]
