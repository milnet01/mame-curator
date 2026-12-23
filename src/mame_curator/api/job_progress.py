"""What a copy job tells its client: the sizes up front, the per-file events, and the end."""

from __future__ import annotations

from asyncio import AbstractEventLoop
from datetime import UTC, datetime
from pathlib import Path
from typing import TYPE_CHECKING, Any, get_args

from mame_curator.api.schemas import JobEvent
from mame_curator.copy import (
    BIOSResolutionWarning,
    CopyOutcomeStatus,
    CopyPlan,
    CopyReport,
    CopyReportStatus,
)

if TYPE_CHECKING:
    from mame_curator.api.jobs import JobManager


class ProgressSynthesizer:
    """Worker-thread on_progress callback; converts ticks into JobEvents."""

    def __init__(self, loop: AbstractEventLoop, sink: JobManager) -> None:
        """Build a synthesizer bound to ``loop`` for thread-safe event dispatch."""
        self._loop = loop
        self._sink = sink
        self._seen: set[str] = set()
        # A copy can reach 100% and then fail at the rename, which ticks it
        # done again; each file finishes once (mame-curator-1230).
        self._finished: set[str] = set()
        # mame-curator-1103: job-wide count carried on each file_finished,
        # so a client (or a reconnect replay) reads the count, not a tally.
        self._files_done = 0

    def __call__(self, short: str, bytes_done: int, bytes_total: int) -> None:
        """Turn one tick into `file_started` (first tick), `file_progress`, `file_finished`."""
        ts = datetime.now(UTC)
        if short not in self._seen:
            self._seen.add(short)
            self._dispatch(
                JobEvent(
                    event="file_started",
                    payload={"short_name": short, "bytes_total": bytes_total},
                    ts=ts,
                )
            )
        self._dispatch(
            JobEvent(
                event="file_progress",
                payload={
                    "short_name": short,
                    "bytes_done": bytes_done,
                    "bytes_total": bytes_total,
                },
                ts=ts,
            )
        )
        if bytes_done == bytes_total and short not in self._finished:
            self._finished.add(short)
            self._files_done += 1
            self._dispatch(
                JobEvent(
                    event="file_finished",
                    payload={
                        "short_name": short,
                        "bytes": bytes_total,
                        "files_done": self._files_done,
                    },
                    ts=ts,
                )
            )

    def _dispatch(self, event: JobEvent) -> None:
        self._loop.call_soon_threadsafe(self._sink._emit, event)


def input_sizes(plan: CopyPlan, bios_set: frozenset[str]) -> dict[str, int]:
    """The size of each source zip a job will copy; a missing one is left out."""
    sizes: dict[str, int] = {}
    for short in (*plan.winners, *bios_set):
        try:
            sizes[short] = (plan.source_dir / f"{short}.zip").stat().st_size
        except OSError:
            continue
    return sizes


# Enough to act on; the report on disk holds them all.
_MAX_WARNINGS_SENT = 20
_BIOS_WARNING_KINDS = get_args(BIOSResolutionWarning.model_fields["kind"].annotation)


def warnings_payload(report: CopyReport | None) -> dict[str, Any]:
    """The end event's ``warnings`` (the first few) and ``warnings_total``.

    A game missing from the listxml is left out: the stream already sent a
    ``bios_warning`` for it, and with no listxml that is every game.
    """
    bios_endings = tuple(f": {kind}" for kind in _BIOS_WARNING_KINDS)
    warnings = [w for w in report.warnings if not w.endswith(bios_endings)] if report else []
    return {"warnings": warnings[:_MAX_WARNINGS_SENT], "warnings_total": len(warnings)}


def end_event(
    job_id: str, report: CopyReport, *, report_path: Path, report_saved: bool
) -> JobEvent:
    """``job_finished`` for a run that reached its end, else ``job_aborted``."""
    now = datetime.now(UTC)
    if report.status not in (CopyReportStatus.OK, CopyReportStatus.PARTIAL_FAILURE):
        return JobEvent(
            event="job_aborted",
            payload={
                "job_id": job_id,
                "reason": report.status.value,
                "recycled_count": len(report.recycled),
                **warnings_payload(report),
            },
            ts=now,
        )

    def missing(role: str) -> int:
        # Skipped, not failed, so an OK job can have some.
        return sum(
            o.role == role and o.status is CopyOutcomeStatus.SKIPPED_MISSING_SOURCE
            for o in report.skipped
        )

    return JobEvent(
        event="job_finished",
        payload={
            "job_id": job_id,
            "status": report.status.value,
            "report_path": str(report_path),
            # mame-curator-1226: the path is where it would be; this says
            # whether it is there.
            "report_saved": report_saved,
            "bios_missing": missing("bios"),
            "games_missing": missing("winner"),  # mame-curator-1164
            **warnings_payload(report),
        },
        ts=now,
    )
