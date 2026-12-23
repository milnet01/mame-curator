"""End-to-end tests for `run_copy` orchestrator — dry-run + apply + playlist conflict.

DS05 Cluster B: pause/resume/cancel + DS01 + FP05 tests extracted
to `test_runner_lifecycle.py` so the file stays under the 500-line
hard cap. The `_machine` / `_plan` factory helpers moved to
`_runner_helpers.py` (sibling, leading-underscore = not a test file)
so both this file and the lifecycle file import the same factories.
"""

from __future__ import annotations

import json
from pathlib import Path

from mame_curator.copy import run_copy
from mame_curator.copy.types import (
    ConflictStrategy,
    CopyOutcomeStatus,
    CopyReportStatus,
)
from mame_curator.parser.listxml import BIOSChainEntry

from ._runner_helpers import _machine, _plan

# --- Dry-run -------------------------------------------------------------


def test_copy_dry_run_no_writes(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Dry-run leaves dest dir untouched."""
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
        dry_run=True,
    )
    report = run_copy(plan)
    assert report.status is CopyReportStatus.OK
    # No files created.
    assert list(dest_dir.iterdir()) == []
    # Report still shows what would have happened.
    assert report.plan_summary.winners_count == 1
    assert "neogeo" in report.bios_included


# --- Apply (golden path) -------------------------------------------------


def test_copy_apply_succeeds_and_writes_files(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Full apply: winner + transitive BIOS deps land at dest, plus mame.lpl."""
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94", "The King of Fighters '94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
    )
    report = run_copy(plan)
    assert report.status is CopyReportStatus.OK
    # Winner zip copied.
    assert (dest_dir / "kof94.zip").exists()
    # BIOS deps copied (neogeo + euro + us; all also in source fixture).
    assert (dest_dir / "neogeo.zip").exists()
    # Playlist written.
    lpl = dest_dir / "mame.lpl"
    assert lpl.exists()
    parsed = json.loads(lpl.read_text(encoding="utf-8"))
    assert parsed["items"][0]["label"] == "The King of Fighters '94"


def test_copy_handles_missing_source(
    tmp_path: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Winner listed but .zip missing on disk → SKIPPED_MISSING_SOURCE; no crash."""
    src = tmp_path / "source"
    src.mkdir()
    # Only kof94 exists in source; ghost does not.
    (src / "kof94.zip").write_bytes(b"x" * 100)
    plan = _plan(
        winners=("kof94", "ghost"),
        machines={"kof94": _machine("kof94"), "ghost": _machine("ghost")},
        bios_chain=bios_chain,
        source_dir=src,
        dest_dir=dest_dir,
    )
    report = run_copy(plan)
    # ghost reported as skipped, kof94 succeeded.
    statuses = {o.short_name: o.status for o in (*report.succeeded, *report.skipped)}
    assert statuses["ghost"] is CopyOutcomeStatus.SKIPPED_MISSING_SOURCE
    assert statuses["kof94"] is CopyOutcomeStatus.SUCCEEDED


def test_copy_idempotent_rerun_skips_already_copied(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Re-running a clean apply is a no-op (everything SKIPPED_IDEMPOTENT)."""
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
    )
    run_copy(plan)
    second = run_copy(plan)
    assert second.status is CopyReportStatus.OK
    assert sorted((o.short_name, o.status) for o in second.skipped) == [
        ("kof94", CopyOutcomeStatus.SKIPPED_IDEMPOTENT),
        ("neogeo", CopyOutcomeStatus.SKIPPED_IDEMPOTENT),
    ]
    assert second.succeeded == ()


def test_copy_report_completeness(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Every winner-or-BIOS appears in exactly one of succeeded/skipped/failed."""
    plan = _plan(
        winners=("kof94", "sf2ce"),
        machines={"kof94": _machine("kof94"), "sf2ce": _machine("sf2ce")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
    )
    report = run_copy(plan)
    # mame-curator-1109: only isbios machines join the plan — not the
    # <biosset> option names (euro, us) or the non-BIOS parent sf2.
    expected = ["cps1bios", "kof94", "neogeo", "sf2ce"]
    # A list, so a name in two buckets, or twice in one, shows up.
    actual = sorted(o.short_name for o in (*report.succeeded, *report.skipped, *report.failed))
    assert actual == expected


def test_copy_progress_callback_emits_per_file(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """N copy operations → N progress events (one per file)."""
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
    )
    file_events: list[str] = []

    def on_progress(short: str, done: int, total: int) -> None:
        if done == total:  # one event per file when done==total
            file_events.append(short)

    run_copy(plan, on_progress=on_progress)
    # 1 winner + 1 BIOS (neogeo) = 2 files; euro/us are biosset option
    # names, not files (mame-curator-1109).
    assert sorted(file_events) == ["kof94", "neogeo"]


def test_copy_missing_source_still_invokes_on_progress(
    tmp_path: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """mame-curator-1103 B2 — a SKIPPED_MISSING_SOURCE winner must still
    drive on_progress exactly once, done == total, so a progress consumer
    (the SSE ``ProgressSynthesizer`` / frontend counter) can count it as
    processed.

    Investigation note (verbatim): "The runner skips a missing source with
    no progress event, so a skipped file never counts as done." User
    decision: "count a skipped file as processed, so the counter reaches
    its total and the finish screen lists what was skipped."

    Pre-fix: the ``if not src.exists(): ... continue`` branch never calls
    ``on_progress`` for the skipped short name, so ``ghost`` produces zero
    calls here.
    """
    src = tmp_path / "source"
    src.mkdir()
    # Only kof94 exists in source; ghost does not.
    (src / "kof94.zip").write_bytes(b"x" * 100)
    plan = _plan(
        winners=("kof94", "ghost"),
        machines={"kof94": _machine("kof94"), "ghost": _machine("ghost")},
        bios_chain=bios_chain,
        source_dir=src,
        dest_dir=dest_dir,
    )
    calls: list[tuple[str, int, int]] = []

    def on_progress(short: str, done: int, total: int) -> None:
        calls.append((short, done, total))

    run_copy(plan, on_progress=on_progress)

    ghost_calls = [c for c in calls if c[0] == "ghost"]
    assert len(ghost_calls) == 1, (
        f"expected exactly one on_progress call for the skipped 'ghost' "
        f"short name, got {len(ghost_calls)}: {ghost_calls}"
    )
    _, done, total = ghost_calls[0]
    assert done == total, (
        f"skipped file's progress call must report done == total so it "
        f"counts as processed; got done={done}, total={total}"
    )


# --- Playlist conflict ----------------------------------------------------


def test_existing_playlist_append_no_conflict(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Append mode adds new games without disturbing existing entries."""
    # Pre-existing playlist with one entry.
    existing = {
        "version": "1.5",
        "default_core_path": "",
        "default_core_name": "",
        "label_display_mode": 0,
        "right_thumbnail_mode": 0,
        "left_thumbnail_mode": 0,
        "sort_mode": 0,
        "items": [
            {
                "path": str((dest_dir / "preexisting.zip").resolve()),
                "label": "Pre-existing Game",
                "core_path": "DETECT",
                "core_name": "DETECT",
                "crc32": "00000000|crc",
                "db_name": "MAME.lpl",
            }
        ],
    }
    (dest_dir / "mame.lpl").write_text(json.dumps(existing, indent=2), encoding="utf-8")

    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94", "KoF '94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
        conflict_strategy=ConflictStrategy.APPEND,
    )
    report = run_copy(plan)
    assert report.status is CopyReportStatus.OK
    parsed = json.loads((dest_dir / "mame.lpl").read_text(encoding="utf-8"))
    labels = [item["label"] for item in parsed["items"]]
    assert "Pre-existing Game" in labels
    assert "KoF '94" in labels


def test_existing_playlist_overwrite_discards_old(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Overwrite discards the entire existing playlist."""
    (dest_dir / "mame.lpl").write_text(json.dumps({"items": [{"label": "old"}]}), encoding="utf-8")
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94", "KoF '94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
        conflict_strategy=ConflictStrategy.OVERWRITE,
    )
    report = run_copy(plan)
    assert report.status is CopyReportStatus.OK
    parsed = json.loads((dest_dir / "mame.lpl").read_text(encoding="utf-8"))
    labels = [item["label"] for item in parsed["items"]]
    assert "old" not in labels
    assert "KoF '94" in labels


def test_existing_playlist_cancel_makes_no_writes(
    source_dir: Path, dest_dir: Path, bios_chain: dict[str, BIOSChainEntry]
) -> None:
    """Cancel strategy when playlist exists → CANCELLED_PLAYLIST_CONFLICT, no writes."""
    (dest_dir / "mame.lpl").write_text('{"items": []}', encoding="utf-8")
    plan = _plan(
        winners=("kof94",),
        machines={"kof94": _machine("kof94")},
        bios_chain=bios_chain,
        source_dir=source_dir,
        dest_dir=dest_dir,
        conflict_strategy=ConflictStrategy.CANCEL,
    )
    report = run_copy(plan)
    assert report.status is CopyReportStatus.CANCELLED_PLAYLIST_CONFLICT
    assert [p.name for p in dest_dir.iterdir()] == ["mame.lpl"]
    assert (dest_dir / "mame.lpl").read_text(encoding="utf-8") == '{"items": []}'
