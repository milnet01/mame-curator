"""mame-curator-1291 — the copy job's review findings (03.*) and a report's warnings.

Each test names the finding it covers; the contract is ``api/spec.md``
§ Copy job lifecycle.
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import threading
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest

from mame_curator.api import jobs as jobs_module
from mame_curator.api.job_preflight import check_playlist_conflict
from mame_curator.api.jobs import Job, JobManager
from mame_curator.api.schemas import JobEvent
from mame_curator.copy import ConflictStrategy, CopyController, CopyPlan
from mame_curator.copy.types import CopyReport, CopyReportStatus, PlanSummary

_NO_HANG_SECONDS = 20


def _start(client: Any, *names: str, strategy: str = "OVERWRITE") -> Any:
    body = {"selected_names": names, "conflict_strategy": strategy}
    return client.post("/api/copy/start", json=body)


# ---- 03.4: an out-of-date zip at the destination ---------------------------


def test_a_cancel_copy_over_an_out_of_date_zip_is_refused_at_the_start(
    client: Any, source_dir: Path, dest_dir: Path
) -> None:
    """The run's own test is size and date, so the start must not accept by name."""
    zip_there = dest_dir / "pacman.zip"
    zip_there.write_bytes(b"an older, shorter version")
    playlist = {"version": "1.5", "items": [{"path": str(zip_there), "label": "Pac-Man"}]}
    (dest_dir / "mame.lpl").write_text(json.dumps(playlist), encoding="utf-8")

    refused = _start(client, "pacman", strategy="CANCEL")

    assert refused.status_code == 409, refused.text
    assert refused.json()["code"] == "playlist_conflict_cancelled"

    shutil.copy2(source_dir / "pacman.zip", zip_there)
    assert _start(client, "pacman", strategy="CANCEL").status_code == 200


# ---- 03.6: disk checks leave the event loop free ---------------------------


def test_a_copy_start_reads_the_disk_off_the_event_loop(
    client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    on_loop: dict[str, bool] = {}

    def recording(name: str, real: Any) -> Any:
        def call(*args: Any, **kwargs: Any) -> Any:
            try:
                asyncio.get_running_loop()
                on_loop[name] = True
            except RuntimeError:
                on_loop[name] = False
            return real(*args, **kwargs)

        return call

    from mame_curator.api.routes import copy as copy_routes

    monkeypatch.setattr(
        copy_routes,
        "check_playlist_conflict",
        recording("playlist", check_playlist_conflict),
    )
    real_stat = Path.stat

    def recording_stat(self: Path, **kwargs: Any) -> os.stat_result:
        if self.name == "pacman.zip" and "sizes" not in on_loop:
            recording("sizes", lambda: None)()
        return real_stat(self, **kwargs)

    monkeypatch.setattr(Path, "stat", recording_stat)

    assert _start(client, "pacman").status_code == 200
    assert on_loop == {"playlist": False, "sizes": False}


# ---- the manager on its own ------------------------------------------------


def _job(tmp_path: Path) -> Job:
    plan = CopyPlan(
        winners=(),
        machines={},
        bios_chain={},
        chd_required=frozenset(),
        source_dir=tmp_path,
        dest_dir=tmp_path,
        conflict_strategy=ConflictStrategy.OVERWRITE,
        append_decisions={},
    )
    return Job(
        id="20261223T000000Z-00000000",
        plan=plan,
        started_at=datetime.now(UTC),
        controller=CopyController(),
        thread=threading.Thread(target=lambda: None),
        files_total=0,
        bytes_total=0,
    )


def _event(kind: Any, **payload: Any) -> JobEvent:
    return JobEvent(event=kind, payload=payload, ts=datetime.now(UTC))


# ---- 03.7: a second copy of the same games ---------------------------------


def test_the_byte_count_reaches_the_total_when_files_are_skipped(
    client: Any, source_dir: Path, dest_dir: Path
) -> None:
    for name in ("pacman", "pacmanf"):
        shutil.copy2(source_dir / f"{name}.zip", dest_dir / f"{name}.zip")
    manager: JobManager = client.app.state.job

    assert _start(client, "pacman", "pacmanf").status_code == 200
    job = manager.replayable
    assert job is not None
    job.thread.join(timeout=_NO_HANG_SECONDS)
    # Any request after the join runs behind the worker's queued events.
    client.get("/api/copy/current")

    assert job.bytes_total > 0
    assert job.bytes_done == job.bytes_total


# ---- 03.8: a client that reads slowly --------------------------------------


@pytest.mark.asyncio
async def test_a_slow_client_misses_only_progress(tmp_path: Path) -> None:
    job = _job(tmp_path)
    job.lifecycle_history = [_event("job_started")]
    manager = JobManager(tmp_path, loop=asyncio.get_running_loop())
    manager._current = job
    stream = manager.events()
    assert (await anext(stream)).event == "job_started"

    manager._emit(_event("paused"))
    manager._emit(_event("resumed"))
    for i in range(jobs_module._QUEUE_SIZE + 10):
        manager._emit(_event("file_progress", short_name="a", bytes_done=i))
    manager._emit(_event("file_finished", short_name="a", bytes=1))
    manager._emit(_event("job_finished"))

    async def rest() -> list[str]:
        return [ev.event async for ev in stream]

    seen = await asyncio.wait_for(rest(), timeout=_NO_HANG_SECONDS)

    assert [e for e in seen if e != "file_progress"] == [
        "paused",
        "resumed",
        "file_finished",
        "job_finished",
    ]
    assert len(seen) <= jobs_module._QUEUE_SIZE + 4, "progress must still be bounded"


# ---- a report's warnings reach the stream ----------------------------------


def _report(status: CopyReportStatus, *warnings: str) -> CopyReport:
    when = datetime(2026, 12, 23, tzinfo=UTC)
    return CopyReport(
        session_id="s",
        started_at=when,
        finished_at=when,
        status=status,
        plan_summary=PlanSummary(
            winners_count=0,
            bios_count=0,
            conflict_strategy=ConflictStrategy.CANCEL,
            source_dir=Path("roms"),
            dest_dir=Path("dest"),
        ),
        warnings=warnings,
    )


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("status", "event"),
    [
        (CopyReportStatus.OK, "job_finished"),
        (CopyReportStatus.CANCELLED, "job_aborted"),
    ],
)
async def test_the_end_event_carries_the_report_s_warnings(
    tmp_path: Path, status: CopyReportStatus, event: str
) -> None:
    manager = JobManager(tmp_path / "history", loop=asyncio.get_running_loop())
    job = _job(tmp_path)
    manager._current = job

    # The stream already sent the BIOS one as its own `bios_warning`.
    manager._on_worker_done(_report(status, "'pacman': missing_from_listxml", "recycle failed"))

    end = job.lifecycle_history[-1]
    assert end.event == event
    assert end.payload["warnings"] == ["recycle failed"]
    assert end.payload["warnings_total"] == 1


@pytest.mark.asyncio
async def test_the_end_event_caps_the_warnings_and_counts_them_all(tmp_path: Path) -> None:
    manager = JobManager(tmp_path / "history", loop=asyncio.get_running_loop())
    job = _job(tmp_path)
    manager._current = job

    manager._on_worker_done(_report(CopyReportStatus.OK, *(f"warning {i}" for i in range(50))))

    payload = job.lifecycle_history[-1].payload
    assert payload["warnings"] == [f"warning {i}" for i in range(20)]
    assert payload["warnings_total"] == 50


@pytest.mark.asyncio
async def test_a_crashed_copy_s_end_event_carries_its_warnings(tmp_path: Path) -> None:
    manager = JobManager(tmp_path / "history", loop=asyncio.get_running_loop())
    job = _job(tmp_path)
    manager._current = job

    manager._on_worker_error("boom", _report(CopyReportStatus.ERROR, "recycle failed"))

    assert job.lifecycle_history[-1].payload["warnings"] == ["recycle failed"]
