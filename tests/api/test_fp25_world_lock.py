"""FP25-A: ``world_lock`` covers all seven remaining mutation routes.

FP20-C wired the lock across five of the seven routes named in
``docs/specs/P04-http-api.md`` lines 104-115 (PATCH /api/config, two snapshot
restore-shaped routes, fs grant/revoke). The remaining seven are in
``api/routes/curate.py`` (overrides POST/DELETE; sessions POST/DELETE,
activate, _deactivate) and ``api/routes/games.py`` (notes PUT). All seven
mutate ``app.state.world`` via the read-merge-write-set_world pattern, so
they must run under ``async with request.app.state.world_lock``.

Tests:

1. Each of the seven routes is an ``async def`` (introspection — sync
   handlers run in Starlette's threadpool which would race on the
   read-merge-write block even before the missing-lock issue).
2. Each route acquires ``app.state.world_lock`` during execution. The
   lock is monkey-patched to a tracking subclass that records every
   acquire/release pair.
3. Each route keeps an edit made while it waits for the lock: it reads the
   world only once it holds the lock.
"""

from __future__ import annotations

import asyncio
import inspect
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import httpx
import pytest

from mame_curator.api.state import replace_world
from mame_curator.filter import ReviewState
from tests.api.conftest import LOCAL_URL

# The seven routes named in P04 spec lines 104-115 that FP25-A converts.
CURATE_ROUTE_FUNCS = (
    "post_override",
    "delete_override",
    "upsert_session",
    "delete_session",
    "deactivate_session",
    "activate_session",
)
GAMES_ROUTE_FUNCS = ("put_notes",)


_SEED_OVERRIDE = ("/api/overrides", {"parent": "pacman", "winner": "pacmanf"})
_SEED_SESSION = ("/api/sessions", {"name": "s1", "session": {"include_genres": ["X"]}})
_SEED_ACTIVE: tuple[str, dict[str, Any]] = ("/api/sessions/s1/activate", {})

# (module, func) for every mutation route FP25-A converts to async + lock.
ASYNC_MUTATION_ROUTES = [
    *(("mame_curator.api.routes.curate", n) for n in CURATE_ROUTE_FUNCS),
    *(("mame_curator.api.routes.games", n) for n in GAMES_ROUTE_FUNCS),
]


@pytest.mark.parametrize(("module", "name"), ASYNC_MUTATION_ROUTES)
def test_fp25_a_mutation_route_is_async(module: str, name: str) -> None:
    """Each of the seven P04-spec mutation routes must be ``async def``.

    Sync handlers run in Starlette's threadpool — the read-merge-write block
    races with itself across threads. Converting to async + lock eliminates
    the threadpool race entirely. (``docs/specs/P04-http-api.md`` lines 104-115;
    ROADMAP § FP25-A.)
    """
    import importlib

    fn = getattr(importlib.import_module(module), name)
    assert inspect.iscoroutinefunction(fn), (
        f"{name} must be `async def` after FP25-A (see ROADMAP § FP25-A "
        "and docs/specs/P04-http-api.md lines 104-115)"
    )


class _TrackingLock:
    """``asyncio.Lock`` wrapper that records each acquire/release pair
    AND exposes a ``held`` flag for use by a ``set_world`` patch that
    asserts the critical-section invariant.

    Drop-in compatible with ``async with`` (returns ``self`` from
    ``__aenter__``). The real lock is held for the duration of the
    critical section; we intercept the boundary to keep books.

    FP26-A — strengthens the L1-H1 / L1-H2 indie-review findings: the
    per-route tests now prove ``set_world`` runs INSIDE the
    ``async with`` block, not just that ``__aenter__`` fired.

    FP26-N: deliberately NOT subclassing ``asyncio.Lock``. The lock's
    internal state (waiters list, locked-flag manipulation) is private
    and unstable across CPython minor versions; subclassing risks
    breaking on a 3.13 → 3.14 upgrade. The duck-type pattern is enough
    because no production code does ``isinstance(lock, asyncio.Lock)``
    (verified by ``grep -rn 'isinstance.*Lock' src/``).
    """

    def __init__(self, inner: asyncio.Lock) -> None:
        self._inner = inner
        self.acquires = 0
        self.releases = 0
        self.held = False
        self.waiting = asyncio.Event()

    async def __aenter__(self) -> _TrackingLock:
        self.waiting.set()
        await self._inner.acquire()
        self.acquires += 1
        self.held = True
        return self

    async def __aexit__(self, *exc: object) -> None:
        self.held = False
        self.releases += 1
        self._inner.release()

    # Some FastAPI internals may call ``.locked()``; surface it.
    def locked(self) -> bool:
        return self._inner.locked()


@pytest.fixture
def tracking_client(
    client: Any, monkeypatch: pytest.MonkeyPatch
) -> Iterator[tuple[Any, _TrackingLock]]:
    """Yield a TestClient whose ``app.state.world_lock`` is wrapped in a
    tracker AND whose ``set_world`` is intercepted to assert the lock is
    held at every call.

    FP26-A: prior to this hardening, a route that did
    ``async with lock: pass`` and then ran set_world OUTSIDE the lock
    would have passed the per-route tests. Now any such regression fires
    an ``AssertionError`` at the set_world call site itself.
    """
    real_lock = client.app.state.world_lock
    tracker = _TrackingLock(real_lock)
    client.app.state.world_lock = tracker

    # Patch ``set_world`` at every import site (`_deps` is the source of
    # truth; the route modules import it by name, so the
    # ``from mame_curator.api.routes._deps import set_world`` binding
    # captured a reference at import time — patching ``_deps.set_world``
    # alone doesn't reach the route modules' local names).
    from mame_curator.api.routes import _deps, curate
    from mame_curator.api.routes import config as config_module
    from mame_curator.api.routes import fs as fs_module
    from mame_curator.api.routes import games as games_module

    real_set_world = _deps.set_world

    def asserted_set_world(request: Any, world: Any) -> None:
        assert tracker.held, (
            "FP26-A: set_world called outside world_lock — the critical-section invariant is broken"
        )
        real_set_world(request, world)

    monkeypatch.setattr(_deps, "set_world", asserted_set_world)
    monkeypatch.setattr(curate, "set_world", asserted_set_world)
    monkeypatch.setattr(games_module, "set_world", asserted_set_world)
    monkeypatch.setattr(config_module, "set_world", asserted_set_world)
    monkeypatch.setattr(fs_module, "set_world", asserted_set_world)
    try:
        yield client, tracker
    finally:
        client.app.state.world_lock = real_lock


def test_fp25_a_post_override_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    resp = client.post("/api/overrides", json={"parent": "pacman", "winner": "pacmanf"})
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "post_override must acquire world_lock"
    assert tracker.releases == tracker.acquires


def test_fp25_a_delete_override_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    client.post("/api/overrides", json={"parent": "pacman", "winner": "pacmanf"})
    tracker.acquires = 0
    tracker.releases = 0
    resp = client.delete("/api/overrides/pacman")
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "delete_override must acquire world_lock"
    assert tracker.releases == tracker.acquires


def test_fp25_a_upsert_session_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    resp = client.post(
        "/api/sessions",
        json={"name": "s1", "session": {"include_genres": ["Shooter*"]}},
    )
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "upsert_session must acquire world_lock"
    # FP31: also pin releases==acquires so a route that acquires but never
    # releases (production deadlock) cannot silently pass this test.
    assert tracker.releases == tracker.acquires


def test_fp25_a_delete_session_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    client.post(
        "/api/sessions",
        json={"name": "s1", "session": {"include_genres": ["X"]}},
    )
    tracker.acquires = 0
    tracker.releases = 0
    resp = client.delete("/api/sessions/s1")
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "delete_session must acquire world_lock"
    assert tracker.releases == tracker.acquires


def test_fp25_a_activate_session_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    client.post(
        "/api/sessions",
        json={"name": "s1", "session": {"include_genres": ["X"]}},
    )
    tracker.acquires = 0
    tracker.releases = 0
    resp = client.post("/api/sessions/s1/activate", json={})
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "activate_session must acquire world_lock"
    assert tracker.releases == tracker.acquires


def test_fp25_a_deactivate_session_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    client.post(
        "/api/sessions",
        json={"name": "s1", "session": {"include_genres": ["X"]}},
    )
    client.post("/api/sessions/s1/activate", json={})
    tracker.acquires = 0
    tracker.releases = 0
    resp = client.post("/api/sessions/_deactivate", json={})
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "deactivate_session must acquire world_lock"
    assert tracker.releases == tracker.acquires


def test_fp25_a_put_notes_acquires_world_lock(tracking_client: Any) -> None:
    client, tracker = tracking_client
    resp = client.put("/api/games/pacman/notes", json={"notes": "test note"})
    assert resp.status_code == 200
    assert tracker.acquires >= 1, "put_notes must acquire world_lock"
    assert tracker.releases == tracker.acquires


@pytest.mark.parametrize("route", ["save", "restore", "import", "grant", "revoke"])
def test_config_and_folder_routes_acquire_world_lock(
    tracking_client: Any, tmp_path: Path, route: str
) -> None:
    """The five routes FP20-C put under the lock (api/spec.md § route table)."""
    client, tracker = tracking_client
    request: tuple[str, str, Any]
    save = ("PATCH", "/api/config", {"ui": {"theme": "light"}})
    grant = ("POST", "/api/fs/allowed-roots", {"path": str(tmp_path)})
    if route == "save":
        request = save
    elif route == "restore":
        client.request(save[0], save[1], json=save[2])
        [snapshot] = client.get("/api/config/snapshots").json()["items"]
        request = ("POST", f"/api/config/snapshots/{snapshot['id']}/restore", {})
    elif route == "import":
        request = ("POST", "/api/config/import", client.post("/api/config/export").json())
    elif route == "grant":
        request = grant
    else:
        roots = client.request(grant[0], grant[1], json=grant[2]).json()["roots"]
        [granted] = [r["id"] for r in roots if r["source"] == "granted"]
        request = ("DELETE", f"/api/fs/allowed-roots/{granted}", {})
    tracker.acquires = tracker.releases = 0

    method, url, body = request
    resp = client.request(method, url, json=body)

    assert resp.status_code == 200, resp.text
    assert tracker.acquires == 1
    assert tracker.releases == 1


@pytest.mark.parametrize(
    ("seed", "method", "url", "body", "landed"),
    [
        pytest.param(
            [],
            "POST",
            "/api/overrides",
            {"parent": "pacman", "winner": "pacmanf"},
            lambda w: w.overrides.entries.get("pacman") == "pacmanf",
            id="post_override",
        ),
        pytest.param(
            [_SEED_OVERRIDE],
            "DELETE",
            "/api/overrides/pacman",
            None,
            lambda w: "pacman" not in w.overrides.entries,
            id="delete_override",
        ),
        pytest.param(
            [],
            "POST",
            "/api/sessions",
            {"name": "s1", "session": {"include_genres": ["X"]}},
            lambda w: "s1" in w.sessions.sessions,
            id="upsert_session",
        ),
        pytest.param(
            [_SEED_SESSION],
            "DELETE",
            "/api/sessions/s1",
            None,
            lambda w: "s1" not in w.sessions.sessions,
            id="delete_session",
        ),
        pytest.param(
            [_SEED_SESSION],
            "POST",
            "/api/sessions/s1/activate",
            {},
            lambda w: w.sessions.active == "s1",
            id="activate_session",
        ),
        pytest.param(
            [_SEED_SESSION, _SEED_ACTIVE],
            "POST",
            "/api/sessions/_deactivate",
            {},
            lambda w: w.sessions.active is None,
            id="deactivate_session",
        ),
        pytest.param(
            [],
            "PUT",
            "/api/games/pacman/notes",
            {"notes": "n"},
            lambda w: w.notes.get("pacman") == "n",
            id="put_notes",
        ),
    ],
)
def test_fp25_a_concurrent_cross_route_mutations_both_land(
    app: Any,
    seed: list[tuple[str, dict[str, Any]]],
    method: str,
    url: str,
    body: dict[str, Any] | None,
    landed: Callable[[Any], bool],
) -> None:
    """An edit that lands while a route waits for the lock survives it.

    The test holds the lock, sends the request, makes its own edit once the
    route is waiting, then lets go. A route that read the world before it took
    the lock would write the old one back and lose that edit. P04 spec lines
    104-115 mandate the lock contract.
    """

    async def _drive() -> None:
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url=LOCAL_URL) as ac:
                for seed_url, seed_body in seed:
                    seeded = await ac.post(seed_url, json=seed_body)
                    assert seeded.status_code == 200, seeded.text

                real_lock = app.state.world_lock
                tracker = _TrackingLock(real_lock)
                app.state.world_lock = tracker

                async with real_lock:
                    request = asyncio.create_task(ac.request(method, url, json=body))
                    await asyncio.wait_for(tracker.waiting.wait(), timeout=10)
                    app.state.world = replace_world(
                        base=app.state.world,
                        review_state=ReviewState.model_validate(
                            {"entries": {"pacman": "reviewed"}}
                        ),
                    )
                response = await request

                assert response.status_code == 200, response.text
                assert landed(app.state.world), "the route's own edit is missing"
                assert "pacman" in app.state.world.review_state.entries, (
                    "the other edit was lost: the world was read outside the lock"
                )

    asyncio.run(_drive())
