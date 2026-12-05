"""mame-curator-1285: a recycle_partial cancel keeps a file that replaced an older one.

copy/spec.md § Pause / resume / cancel. A copy that overwrote an older, different
zip of the same name has already destroyed the old version; recycling the new one
would leave the old playlist naming a file that is gone.
"""

from __future__ import annotations

from pathlib import Path

from mame_curator.copy import CopyController, run_copy
from mame_curator.copy.types import CopyReportStatus
from mame_curator.parser.listxml import BIOSChainEntry

from ._runner_helpers import _machine, _plan


def test_recycle_partial_cancel_keeps_a_file_that_replaced_an_older_one(tmp_path: Path) -> None:
    src, dest = tmp_path / "src", tmp_path / "dest"
    src.mkdir()
    dest.mkdir()
    for name in ("kof94", "neogeo"):
        (src / f"{name}.zip").write_bytes(b"new " + name.encode())
    # An older, different kof94.zip is already at the destination.
    (dest / "kof94.zip").write_bytes(b"older version")
    bios_chain = {
        "kof94": BIOSChainEntry(romof="neogeo"),
        "neogeo": BIOSChainEntry(is_bios=True),
    }
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94")},
        bios_chain=bios_chain,
        source_dir=src,
        dest_dir=dest,
    )
    controller = CopyController()

    def on_progress(short: str, done: int, total: int) -> None:
        if short == "neogeo" and done == total:
            controller.cancel(recycle_partial=True)

    report = run_copy(plan, controller=controller, on_progress=on_progress, data_dir=tmp_path)

    assert report.status is CopyReportStatus.CANCELLED
    # The replacing copy stays, so the game is still on the drive.
    assert (dest / "kof94.zip").read_bytes() == b"new kof94"
    assert [o.short_name for o in report.succeeded] == ["kof94"]
    assert any("kof94.zip" in w for w in report.warnings)
    # A file new to the folder is still recycled.
    assert {r.original_path.name for r in report.recycled} == {"neogeo.zip"}
    assert not (dest / "neogeo.zip").exists()
