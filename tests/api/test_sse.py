"""L01 — SSE copy-progress event-stream test.

Per ``docs/specs/P04-http-api.md`` § Tests, L01:

> ``httpx.AsyncClient`` consumer reads
> ``job_started → file_started* → file_progress* → file_finished* → job_finished``
> for a 3-file fixture plan. Fixture must be a non-dry-run, non-idempotent
> plan (real source files ≥ 2 MiB so ``_chunked_copy`` emits ≥2 ticks per
> file); otherwise ``file_progress*`` matches zero and the test would pass
> vacuously.
"""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from tests.api.conftest import LOCAL_URL


@pytest.mark.slow
@pytest.mark.asyncio
async def test_sse_copy_progress_streams_events(app: Any, source_dir: Path) -> None:
    """L01 — full SSE event sequence on a 3-file plan."""
    # Per the L01 fixture note: real source files must be ≥ 2 MiB so that
    # _chunked_copy (1 MiB chunks) emits multiple file_progress ticks per file.
    # FP31: marked @pytest.mark.slow — writes ~9 MiB and copies it back
    # through the worker, ~18 MiB total I/O per invocation. Belongs in the
    # slow-tier alongside the @pytest.mark.slow tests in test_routes_activity.
    for short in ("pacman", "neogeo", "pacmanf"):
        zip_path = source_dir / f"{short}.zip"
        zip_path.write_bytes(b"PK\x05\x06" + b"\0" * (3 * 1024 * 1024))  # ~3 MiB

    transport = httpx.ASGITransport(app=app)
    # httpx.ASGITransport does not run the FastAPI lifespan automatically;
    # drive it manually so app.state.world / .job exist when handlers fire.
    async with (
        asyncio.timeout(30),  # a stream that never ends fails here
        app.router.lifespan_context(app),
        httpx.AsyncClient(transport=transport, base_url=LOCAL_URL) as client,
    ):
        # Start the copy job.
        start = await client.post(
            "/api/copy/start",
            json={
                "selected_names": ["pacman", "neogeo", "pacmanf"],
                "conflict_strategy": "OVERWRITE",
            },
        )
        assert start.status_code == 200

        # Consume the SSE stream.
        events: list[dict[str, Any]] = []
        async with client.stream("GET", "/api/copy/status") as response:
            assert response.status_code == 200
            async for line in response.aiter_lines():
                if not line.startswith("data:"):
                    continue
                payload = line.removeprefix("data:").strip()
                events.append(json.loads(payload))
                if events[-1].get("event") in ("job_finished", "job_aborted"):
                    break

    event_types = [e["event"] for e in events]
    assert event_types[0] == "job_started", "first event must be job_started"
    assert event_types[-1] == "job_finished", "last event must be job_finished"
    assert "file_started" in event_types
    for short in ("pacman", "neogeo", "pacmanf"):
        ticks = [
            e
            for e in events
            if e["event"] == "file_progress" and e["payload"]["short_name"] == short
        ]
        assert len(ticks) >= 2, f"{short}: ≥2 MiB fixture must emit progress along the way"
    assert "file_finished" in event_types
    # The invariant: every file_started precedes its matching file_finished,
    # AND each short_name appears in both start and finish event sets.
    # Don't lock in sequential file processing — a concurrent implementation
    # is equally valid as long as start-before-matching-finish holds.
    file_started_shorts = [
        e["payload"]["short_name"] for e in events if e["event"] == "file_started"
    ]
    file_finished_shorts = [
        e["payload"]["short_name"] for e in events if e["event"] == "file_finished"
    ]
    assert set(file_started_shorts) == {"pacman", "neogeo", "pacmanf"}
    assert set(file_started_shorts) == set(file_finished_shorts), (
        "file_started and file_finished must cover the same set of files"
    )
    for short in set(file_started_shorts):
        start_idx = next(
            i
            for i, e in enumerate(events)
            if e["event"] == "file_started" and e["payload"]["short_name"] == short
        )
        finish_idx = next(
            i
            for i, e in enumerate(events)
            if e["event"] == "file_finished" and e["payload"]["short_name"] == short
        )
        assert start_idx < finish_idx, f"{short}: file_started must precede file_finished"

    # FP24-A: job_started payload keys must match the typed JobStartedPayload
    # contract (frontend api/types.ts:721-723 + JobStatus model). Earlier
    # versions emitted total_files/total_bytes which left the progress bar
    # pinned at 0/0 because the consumer reads files_total/bytes_total.
    job_started = events[0]
    assert "files_total" in job_started["payload"], (
        "job_started must emit files_total (typed contract); "
        f"saw keys: {sorted(job_started['payload'].keys())}"
    )
    assert "bytes_total" in job_started["payload"], (
        "job_started must emit bytes_total (typed contract); "
        f"saw keys: {sorted(job_started['payload'].keys())}"
    )
    assert "total_files" not in job_started["payload"], (
        "job_started must not emit drifted total_files key"
    )
    assert "total_bytes" not in job_started["payload"], (
        "job_started must not emit drifted total_bytes key"
    )
