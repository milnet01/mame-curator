"""Static-file mount for the SPA bundle.

P06 step 9: ``api/app.py`` mounts ``frontend/dist/`` at ``/`` when the
directory exists (production path). The mount is conditional and lazy —
in dev mode, ``frontend/dist/`` is absent and the developer runs the
Vite dev server on :5173.

Tests verify both halves of the conditional plus the precedence rule
(API routes outrank the catch-all mount).
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.api.conftest import LOCAL_URL


def _mount_names(app: Any) -> list[str]:
    """Return the names of every Mount route on the app, top-to-bottom."""
    from starlette.routing import Mount

    return [r.name for r in app.routes if isinstance(r, Mount) and r.name]


def _rebuilt_client(
    dist: Path,
    monkeypatch: pytest.MonkeyPatch,
    config_file: Path,
) -> TestClient:
    """Point ``app.py``'s ``frontend_dist()`` at ``dist``, rebuild the app
    via ``create_app``, and wrap it in a ``TestClient``.

    All four mount tests repeated this monkeypatch-and-rebuild dance
    (mame-curator-1054a). The rebuilt app stays reachable via ``client.app``
    for the mount-name assertions.

    Patching the *function* rather than a module constant is also what
    pins mame-curator-1095 INV-11's "resolved at construction, not at
    import": were the path captured at import time again, every test
    below would serve the real ``frontend/dist`` and fail.
    """
    from mame_curator.api import app as app_module
    from mame_curator.api import create_app

    monkeypatch.setattr(app_module, "frontend_dist", lambda: dist)
    return TestClient(create_app(config_file), base_url=LOCAL_URL)


def test_static_mount_absent_when_dist_missing(
    monkeypatch: pytest.MonkeyPatch,
    config_file: Path,
    fake_home: Path,
) -> None:
    """Without frontend/dist/, no `frontend` mount is registered."""
    client = _rebuilt_client(Path("/nonexistent-frontend-dist"), monkeypatch, config_file)
    assert "frontend" not in _mount_names(client.app)


def test_static_mount_registered_and_serves_index(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    config_file: Path,
    fake_home: Path,
) -> None:
    """With a stub frontend/dist/, the mount serves index.html on GET /.

    Builds a minimal stub (one ``index.html``), points ``frontend_dist()``
    at it, rebuilds the app, and asserts the mount
    serves the stub body. Also asserts the existing /api/health endpoint
    still wins precedence over the catch-all mount.
    """
    stub = tmp_path / "frontend" / "dist"
    stub.mkdir(parents=True)
    sentinel_html = "<!doctype html><title>P06 stub</title>"
    (stub / "index.html").write_text(sentinel_html, encoding="utf-8")

    client = _rebuilt_client(stub, monkeypatch, config_file)
    assert "frontend" in _mount_names(client.app)

    with client:
        # GET /  → SPA index.
        spa = client.get("/")
        assert spa.status_code == 200
        assert "P06 stub" in spa.text

        # GET /unknown/route → react-router fallback (html=True).
        fallback = client.get("/unknown/spa/route")
        assert fallback.status_code == 200
        assert "P06 stub" in fallback.text

        # GET /api/* still routes to the API, not the mount.
        # /api/games is the canonical R01 route and does not require a job.
        api = client.get("/api/games?page=1&page_size=1")
        assert api.status_code == 200
        # Response shape is the GamesPage envelope, not the SPA HTML.
        body = api.json()
        assert "items" in body
        assert "total" in body


def test_undefined_api_path_returns_404_not_spa_html(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    config_file: Path,
    fake_home: Path,
) -> None:
    """FP11 § A2: undefined /api/* must 404, NOT cascade to index.html.

    Without the prefix carve-out, a typo'd `/api/sesions/foo` would
    fall through the SPA mount and return 200 + HTML, masking a real
    routing bug. The frontend's zod validator rejects HTML as JSON
    and the user sees a generic toast — drift between contract and
    behaviour.
    """
    stub = tmp_path / "frontend" / "dist"
    stub.mkdir(parents=True)
    (stub / "index.html").write_text("<!doctype html><title>SPA</title>", encoding="utf-8")

    client = _rebuilt_client(stub, monkeypatch, config_file)
    with client:
        # Each of these is either an unrouted /api or /media path. The
        # exact 4xx code varies (router 404 vs media-kind 400) — what
        # matters is "NOT 200 + SPA HTML cascade".
        for path in (
            "/api/typo",
            "/api/games/typo/notes/extra",
            "/media/x",  # too few path segments — router 404
            "/media/x/y/z",  # too many path segments — router 404
        ):
            r = client.get(path)
            assert 400 <= r.status_code < 500, (
                f"{path}: expected 4xx (no SPA cascade), got {r.status_code}"
            )
            assert "<title>SPA</title>" not in r.text, (
                f"{path}: SPA HTML cascaded — fix _SPAStaticFiles carve-out"
            )


def test_missing_asset_returns_404_not_spa_html(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    config_file: Path,
    fake_home: Path,
) -> None:
    """FP11 § A2: GET /assets/missing.js MUST 404, never serve index.html.

    If the SPA fallback returns index.html for missing assets, the
    browser parses HTML as JS → `Uncaught SyntaxError: Unexpected
    token '<'` → opaque SPA boot failure with no clue what went
    wrong.
    """
    stub = tmp_path / "frontend" / "dist"
    (stub / "assets").mkdir(parents=True)
    (stub / "index.html").write_text("<!doctype html><title>SPA</title>", encoding="utf-8")
    (stub / "assets" / "real.js").write_text("// real asset", encoding="utf-8")

    client = _rebuilt_client(stub, monkeypatch, config_file)
    with client:
        # Real asset still serves.
        ok = client.get("/assets/real.js")
        assert ok.status_code == 200
        assert "real asset" in ok.text

        # Missing asset 404s (does NOT cascade to index.html).
        missing = client.get("/assets/missing.js")
        assert missing.status_code == 404
        assert "<title>SPA</title>" not in missing.text


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        # POSIX form — already worked.
        ("api/typo", True),
        ("media/foo/bar", True),
        ("assets/missing.js", True),
        # Windows form — was the regression.
        (r"api\typo", True),
        (r"media\foo\bar", True),
        (r"assets\missing.js", True),
        # The bare folder (mame-curator-1226).
        ("api", True),
        ("media", True),
        # A name that only starts like one is not under it.
        ("apiary", False),
        # Non-carve-out paths must still cascade to the SPA shell.
        ("sessions/foo", False),
        (r"sessions\foo", False),
        ("help/topic-x", False),
        ("", False),
    ],
)
def test_carveout_normalises_windows_backslashes(path: str, expected: bool) -> None:
    """FP11 § A2 (Windows fix): Starlette's ``StaticFiles`` joins URL paths
    against the on-disk dir using ``os.path``, so Windows hands
    ``_SPAStaticFiles.get_response`` a backslash-form path
    (``api\\typo`` instead of ``api/typo``). The carve-out check MUST
    normalise to forward slashes before comparing against
    ``_NO_FALLBACK_DIRS``, otherwise typo'd API paths cascade to
    ``index.html`` on Windows but not Linux.

    The Windows-only failure surfaced via CI on the FP11 push; this
    Linux-runnable property test guards the regression so future runs
    catch it without needing the Windows runner.

    Parametrized so the first failure doesn't mask the others.
    """
    from mame_curator.api.app import _SPAStaticFiles

    actual = _SPAStaticFiles._is_reserved(path)
    assert actual is expected, f"path={path!r}: expected carve-out match={expected}, got {actual}"
