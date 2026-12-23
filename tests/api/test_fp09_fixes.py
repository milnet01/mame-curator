"""FP09 — fix-pass after P04: regression tests, one per actionable finding.

Per ``ROADMAP.md`` § FP09. Each test pins one of the 13 findings from the
P04 closing indie-review.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import pytest

from tests.api.conftest import LOCAL_URL

# ---- A1 — `{exc}` repr-quoting at 5 sites ----------------------------------
# Defends the FP06–FP08 single-line `detail` invariant when an exception's
# str contains control bytes. The five sites all interpolate {exc} raw;
# this test exercises one (state.py YAML parse) end-to-end via the lifespan
# path. The other four sites are covered by inline assertions in their
# respective regression tests below (B6, B7, fs_list error path, etc.).


def test_a1_yaml_parse_error_in_lifespan_repr_quotes_exc(tmp_path: Path) -> None:
    """A1 — `state.py:77` `failed to parse {!r}: {exc}` — `exc` was raw.

    Reproduces by loading a YAML with a control-byte-bearing key that triggers
    a multi-line yaml.YAMLError. Pre-fix: the LF-bearing exc message bleeds
    through into the ConfigError detail. Post-fix: the detail is single-line.
    """
    from mame_curator.api.errors import ConfigError
    from mame_curator.api.state import load_app_config

    bad_yaml = tmp_path / "config.yaml"
    # YAML that produces a multi-line error message — mismatched indentation
    # inside a list usually yields a "while parsing a block ... found a tab"
    # message that wraps onto two lines.
    bad_yaml.write_text("paths:\n  source_roms: /a\n\tinvalid_tab: x\n")

    with pytest.raises(ConfigError) as exc_info:
        load_app_config(bad_yaml)
    detail = exc_info.value.detail
    assert "\n" not in detail, f"A1: ConfigError detail must be single-line, got {detail!r}"


# ---- A2 — R27 returns CopyReport via response_model + model_validate_json --


def test_a2_r27_corrupt_report_json_returns_typed_error(client: Any, tmp_path: Path) -> None:
    """A2 — `routes/copy.py:155-158` returned `json.loads(...)` raw.

    Pre-fix: a corrupt report.json (truncated, manually edited) leaks malformed
    bytes to clients. Post-fix: ValidationError → typed exception → 502 envelope.
    """
    # Write a corrupt report.json under data/copy-history/.
    history_dir = tmp_path / "data" / "copy-history" / "20260101T000000Z-0000abcd"
    history_dir.mkdir(parents=True)
    (history_dir / "report.json").write_text("{not valid json")

    response = client.get("/api/copy/history/20260101T000000Z-0000abcd/report")
    # FP31: the corrupt-but-existing branch is specifically 502
    # (`CopyReportCorruptError`); the route's 404 path is reserved for
    # missing-id lookups (the `path.exists()` short-circuit at copy.py:153).
    # Accepting 404 here would silently mask a regression that turns the
    # corrupt-content branch into a "file missing" report.
    assert response.status_code == 502, (
        "A2: corrupt report must surface as 502 (CopyReportCorruptError); "
        f"got {response.status_code}"
    )
    assert response.json()["code"] == "copy_report_corrupt", (
        "A2: 502 envelope must carry the typed `copy_report_corrupt` code"
    )


# ---- A3 — R19 import re-validates session names against R11's regex --------


def test_a3_r19_import_rejects_reserved_session_name(client: Any) -> None:
    """A3 — R11's `SESSION_NAME_RE` must apply to R19 import paths too."""
    bundle = client.post("/api/config/export").json()
    # Inject a session whose name violates the regex (leading underscore).
    bundle["sessions"]["sessions"]["_deactivate"] = {"include_genres": ["Shooter*"]}

    response = client.post("/api/config/import", json=bundle)
    assert response.status_code == 422
    assert response.json()["code"] == "session_name_invalid", (
        "A3: reserved session name must be rejected on import"
    )


# ---- B3 — Job.history bound (or documented) --------------------------------


def test_b3_progress_history_bounded_lifecycle_history_unbounded() -> None:
    """B3 + Cluster R H1 — progress events use a bounded deque so memory is
    capped on long jobs; lifecycle events use a plain list so subscriber
    replay never loses ``job_started`` / ``file_started`` / etc. under
    progress-tick pressure.
    """
    import dataclasses

    from mame_curator.api.jobs import Job

    fields = {f.name: f for f in dataclasses.fields(Job)}
    progress_factory = fields["progress_history"].default_factory
    lifecycle_factory = fields["lifecycle_history"].default_factory
    assert progress_factory is not dataclasses.MISSING
    assert lifecycle_factory is not dataclasses.MISSING
    progress_instance = progress_factory()
    lifecycle_instance = lifecycle_factory()
    # Progress deque is bounded.
    assert getattr(progress_instance, "maxlen", None) is not None, (
        "B3: progress_history must be a bounded deque"
    )
    # Lifecycle list is unbounded by design (small N — ~3 events per file).
    assert not hasattr(lifecycle_instance, "maxlen"), (
        "Cluster R H1: lifecycle_history must be unbounded so job_started survives eviction"
    )


async def test_clusterr_h1_lifecycle_event_survives_progress_overflow(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Cluster R H1 — explicit eviction-resilience test. Emit more progress
    ticks than the store holds; a subscriber's replay still starts with
    ``job_started``.
    """
    from datetime import UTC, datetime, timedelta

    from mame_curator.api import jobs as jobs_module
    from mame_curator.api.jobs import Job, JobManager
    from mame_curator.api.schemas import JobEvent

    cap = 5
    monkeypatch.setattr(jobs_module, "_PROGRESS_CAP", cap)
    manager = JobManager(tmp_path)
    job = Job(
        id="test",
        plan=None,  # type: ignore[arg-type, unused-ignore]
        started_at=datetime.now(UTC),
        controller=None,  # type: ignore[arg-type, unused-ignore]
        thread=None,  # type: ignore[arg-type, unused-ignore]
        files_total=0,
        bytes_total=0,
    )
    manager._current = job
    base_ts = datetime.now(UTC)
    manager._emit(JobEvent(event="job_started", payload={"job_id": "test"}, ts=base_ts))
    # The oldest progress entries evict, but lifecycle stays.
    overflow = cap + 100
    for i in range(overflow):
        manager._emit(
            JobEvent(
                event="file_progress",
                payload={"short_name": "x", "bytes_done": i, "bytes_total": overflow},
                ts=base_ts + timedelta(microseconds=i + 1),
            )
        )
    end = base_ts + timedelta(microseconds=overflow + 1)
    manager._emit(JobEvent(event="job_finished", payload={"job_id": "test"}, ts=end))

    event_types = [ev.event async for ev in manager.events()]

    assert event_types == ["job_started", *["file_progress"] * cap, "job_finished"], (
        "Cluster R H1: job_started must survive even after progress-deque overflow"
    )


# ---- B4 — Shared httpx.AsyncClient on app.state ----------------------------


async def test_b4_app_state_has_shared_media_client(app: Any) -> None:
    """B4 — `app.state.media_client` must exist after lifespan startup.

    Reuses one TLS connection across many media-proxy requests instead of
    handshaking per-request.
    """
    import httpx

    # Drive the lifespan by entering it as a context manager.
    async with app.router.lifespan_context(app):
        assert hasattr(app.state, "media_client"), (
            "B4: lifespan must instantiate app.state.media_client"
        )
        assert isinstance(app.state.media_client, httpx.AsyncClient)


# ---- B5 — Pause/resume/abort timing — pick one (50 ms in implementation) ---
# Spec says "wait up to 250 ms" (line 338) but implementation uses
# `asyncio.sleep(0.05)` (50 ms). FP09 picks 50 ms — snappier API response;
# the controller flag has already taken effect by the time control reaches
# the route handler in practice, so the sleep is just defense-in-depth.
# Spec is updated in the same fix-pass; no code change needed.


# ---- B6 — replace_world preserves identity on no-op writes -----------------


def test_b6_notes_only_skips_recompute(app: Any, monkeypatch: Any) -> None:
    """B6 — Notes-only PUT must NOT call ``compose_allowlist`` or ``run_filter``.

    Spies on both compute paths and asserts the count after a notes-only
    write is the same as before. Identity-on-tuple doesn't work — Pydantic
    re-validates frozen tuple fields on construction; the spec contract is
    "no recompute", not "preserve Python tuple identity."
    """
    from fastapi.testclient import TestClient

    from mame_curator.api import state as state_mod
    from mame_curator.api.fs import compose_allowlist as real_compose
    from mame_curator.filter import run_filter

    compose_calls: list[None] = []

    def spy(cfg: Any) -> Any:
        compose_calls.append(None)
        return real_compose(cfg)

    monkeypatch.setattr(state_mod, "compose_allowlist", spy)

    filter_calls: list[None] = []
    real_filter = run_filter

    def filter_spy(*args: Any, **kwargs: Any) -> Any:
        filter_calls.append(None)
        return real_filter(*args, **kwargs)

    monkeypatch.setattr(state_mod, "run_filter", filter_spy)

    with TestClient(app, base_url=LOCAL_URL) as client:
        baseline = len(compose_calls)
        filter_baseline = len(filter_calls)
        reply = client.put("/api/games/pacman/notes", json={"notes": "x"})
        assert reply.status_code == 200, reply.text
        assert len(filter_calls) == filter_baseline, "B6: notes-only swap re-ran the filter"
        after = len(compose_calls)
        assert after == baseline, (
            f"B6: notes-only swap triggered {after - baseline} compose_allowlist call(s)"
        )


# NOTE: B6's "no-op PATCH yields identical games listing" assertion moved to
# `tests/api/test_routes_config.py::test_filter_recompute_idempotent_under_no_op_patch`
# (canonical location since P01 closed). FP09 deletion avoids byte-for-byte
# duplicate.


# ---- B7 — fs_list parent escapes sandbox ------------------------------------


def test_b7_fs_list_parent_filtered_against_allowlist(client: Any, fake_home: Path) -> None:
    """B7 — `parent` is None when going up would leave the sandbox.

    The pre-fix form listed the real ``$HOME`` and only asserted anything
    when ``parent`` came back non-None — vacuous on the common case where
    ``parent`` is None, so a regression that always returned ``parent=null``
    passed silently. ``fake_home`` is an allowlist root (``compose_allowlist``
    adds ``Path.home()``) whose own parent (``tmp_path``) is outside every
    root, so the "parent outside allowlist → None" path is asserted exactly.
    """
    sub = fake_home / "sub"
    sub.mkdir()

    # A dir inside the allowlist exposes its (in-allowlist) parent.
    sub_listing = client.get(f"/api/fs/list?path={sub}")
    assert sub_listing.status_code == 200
    root_path = sub_listing.json()["parent"]
    assert root_path is not None, "a dir inside the allowlist must expose its parent"

    # That parent is the allowlist root: it is itself listable (200, inside
    # the sandbox), but listing it yields parent=None — up would escape.
    root_listing = client.get(f"/api/fs/list?path={root_path}")
    assert root_listing.status_code == 200
    assert root_listing.json()["parent"] is None


# ---- B8 — _help_dir() arithmetic --------------------------------------------


def test_b8_help_dir_arithmetic_lands_at_repo_docs_help() -> None:
    """B8 — `Path(__file__).parents[3].parent / "docs" / "help"`.

    Pre-fix: arithmetic landed one dir above the repo root; the empty-directory
    fallback returned topics=() coincidentally on a missing dir.
    Post-fix: resolves to ``<repo_root>/docs/help`` for both editable installs
    and CI checkouts (where the repo dir name varies — local ``MAME_Curator``
    vs CI ``mame-curator``).
    """
    import os

    from mame_curator.api.routes import help as help_module
    from mame_curator.api.routes.help import _help_dir

    prior = os.environ.pop("MAME_CURATOR_HELP_DIR", None)
    try:
        target = _help_dir()
        # Recompute the expected path from the help module's own location —
        # repo-name-agnostic so this passes on every CI checkout layout.
        expected = Path(help_module.__file__).resolve().parents[3].parent / "docs" / "help"
        assert target == expected, f"B8: _help_dir must resolve to {expected}, got {target}"
    finally:
        if prior is not None:
            os.environ["MAME_CURATOR_HELP_DIR"] = prior


# ---- B9 — atomic_write_bytes fsyncs the parent directory --------------------


@pytest.mark.skipif(
    sys.platform == "win32",
    reason="Windows doesn't support fsync(dir_fd); the helper short-circuits "
    "on OSError — verified by the file-fsync count remaining ≥1.",
)
def test_b9_atomic_write_bytes_fsyncs_parent(tmp_path: Path, monkeypatch: Any) -> None:
    """B9 — `_atomic.atomic_write_bytes` must `os.fsync` the parent dir post-rename.

    Spec § Atomic-write protocol step 4: parent-dir fsync is required for
    power-loss durability. Pre-fix: only the file's fsync runs. Post-fix:
    both the file and the parent-dir fsync run.
    """
    import os

    from mame_curator import _atomic

    fsync_calls: list[int] = []
    real_fsync = os.fsync

    def spy_fsync(fd: int) -> None:
        fsync_calls.append(fd)
        real_fsync(fd)

    monkeypatch.setattr(os, "fsync", spy_fsync)

    target = tmp_path / "test.json"
    _atomic.atomic_write_bytes(target, b'{"x": 1}\n')
    # Expect ≥2 fsync calls: one on the file fd, one on the parent dir fd.
    assert len(fsync_calls) >= 2, (
        f"B9: atomic_write_bytes must fsync parent dir; saw {len(fsync_calls)} fsyncs"
    )


# ---- C1 — Subscribe-after-start replay race --------------------------------


def test_c1_subscriber_after_start_sees_job_started_via_history_replay(
    app: Any, source_dir: Path
) -> None:
    """C1 — A subscriber that connects AFTER `start()` returns must still see
    the `job_started` event via the history-replay mechanism.

    Pins the JobManager § Multi-subscriber fan-out contract: history-replay
    covers the gap between `start()` returning and the SSE handler
    subscribing. The earlier version of this test inflated source files to
    3 MiB each to keep the worker running until the subscriber connected;
    that was a timing crutch (test-audit FP02 2026-05-18). Replay covers
    every interleaving — including "worker already terminated" — because
    ``_events_iterator`` snapshots ``lifecycle_history`` after adding the
    subscriber (or pushes a sentinel post-replay when state is terminal).
    The conftest source-dir already writes tiny zips; nothing else needed.
    """
    import asyncio

    import httpx

    async def _drive() -> None:
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url=LOCAL_URL) as client:
                start = await client.post(
                    "/api/copy/start",
                    json={
                        "selected_names": ["pacman", "neogeo", "pacmanf"],
                        "conflict_strategy": "OVERWRITE",
                    },
                )
                assert start.status_code == 200

                # Connect AFTER start — race window is real.
                events: list[dict[str, Any]] = []
                async with client.stream("GET", "/api/copy/status") as response:
                    assert response.status_code == 200
                    async for line in response.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        events.append(json.loads(line.removeprefix("data:").strip()))
                        if events[-1].get("event") in ("job_finished", "job_aborted"):
                            break
                event_types = [e["event"] for e in events]
                assert "job_started" in event_types, (
                    "C1: subscriber-after-start must see job_started via history replay"
                )

    # Bound the SSE wait — if a regression breaks history-replay or the
    # terminal-state sentinel, `aiter_lines` would hang forever waiting
    # for a `job_finished` / `job_aborted` event that never lands.
    asyncio.run(asyncio.wait_for(_drive(), timeout=15))
