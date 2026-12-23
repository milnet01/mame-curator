"""Shared fixtures for ``tests/api/``.

Reuses the existing parser / copy fixture data files (mini DAT, INIs, listxml)
so the API tests don't duplicate them. Only API-specific fixture data lives in
``tests/api/fixtures/``.

The ``app`` and ``client`` fixtures call ``mame_curator.api.create_app`` which,
during Step 3, raises ``NotImplementedError``. Tests using these fixtures
therefore fail at fixture-setup time — that is the desired red state. Step 4's
implementation makes them pass.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest


@pytest.fixture(autouse=True)
def _reset_setup_probe_cache() -> None:
    """Each test starts with no remembered DAT probe or running folder check."""
    from mame_curator.api import disk_check
    from mame_curator.api.routes import stubs

    stubs._reset_probe_cache()
    disk_check._reset_running_checks()


@pytest.fixture
def configured_media_sources(request: pytest.FixtureRequest) -> list[str]:
    """The ``media.sources`` list baked into the test config.

    Defaults to ``["libretro"]`` so media-proxy tests are deterministic (the
    default 5-source chain would fan out to real hosts on a miss). Override via
    indirect parametrize — e.g. the chunk-9 readiness tests pass all five to
    exercise ``in_chain`` — ``@pytest.mark.parametrize("configured_media_sources",
    [[...]], indirect=True)``.
    """
    return getattr(request, "param", ["libretro"])


@pytest.fixture
def configured_snaps_dir(request: pytest.FixtureRequest) -> str | None:
    """Optional ``media.snaps_dir`` baked into the test config (mame-curator-1081).

    Default ``None`` omits the key entirely, so the config falls back to
    ``MediaConfig``'s default (``./data/snaps``) and every existing test is
    unaffected. Override via indirect parametrize to point the progettoSnaps
    read-path at a custom folder.
    """
    return getattr(request, "param", None)


PARSER_FIXTURES = Path(__file__).resolve().parents[1] / "parser" / "fixtures"
COPY_FIXTURES = Path(__file__).resolve().parents[1] / "copy" / "fixtures"
API_FIXTURES = Path(__file__).parent / "fixtures"


# These seven fixtures point at read-only reference files checked into the
# repo (never mutated by a test), so a single session-scoped build is reused
# across the whole api suite instead of being rebuilt per test.
@pytest.fixture(scope="session")
def mini_dat() -> Path:
    """6-machine DAT fixture (reused from parser tests)."""
    return PARSER_FIXTURES / "mini.dat.xml"


@pytest.fixture(scope="session")
def listxml() -> Path:
    """Listxml fixture with pacman/pacmanf cloneof + neogeo bios entries.

    The api/fixtures/api_listxml.xml fixture covers the mini DAT machines
    (pacman/pacmanf cloneof relationship) so the API tests' ``/api/games/
    pacman/explanation`` route returns a non-empty contested-group hit chain.
    """
    return API_FIXTURES / "api_listxml.xml"


@pytest.fixture(scope="session")
def catver_ini() -> Path:
    return PARSER_FIXTURES / "catver.ini"


@pytest.fixture(scope="session")
def languages_ini() -> Path:
    return PARSER_FIXTURES / "languages.ini"


@pytest.fixture(scope="session")
def bestgames_ini() -> Path:
    return PARSER_FIXTURES / "bestgames.ini"


@pytest.fixture(scope="session")
def mature_ini() -> Path:
    return PARSER_FIXTURES / "mature.ini"


@pytest.fixture(scope="session")
def series_ini() -> Path:
    return PARSER_FIXTURES / "series.ini"


@pytest.fixture
def source_dir(tmp_path: Path) -> Path:
    """Temporary source-rom directory with .zip files matching the mini DAT."""
    src = tmp_path / "src"
    src.mkdir()
    for short in ("pacman", "pacmanf", "neogeo", "z80", "3bagfull", "brokensim"):
        (src / f"{short}.zip").write_bytes(short.encode() * 100)
    return src


@pytest.fixture
def dest_dir(tmp_path: Path) -> Path:
    """Temporary destination directory (writable, empty)."""
    d = tmp_path / "dest"
    d.mkdir()
    return d


@pytest.fixture
def media_cache_dir(tmp_path: Path) -> Path:
    """Per-test media cache dir.

    P05's media subsystem caches fetched thumbnails to ``config.media.cache_dir``.
    Without overriding the default (``./data/media-cache`` relative to CWD),
    tests would share the cache and cross-pollute. ``tmp_path`` isolation
    keeps each test's cache fresh.
    """
    d = tmp_path / "media-cache"
    d.mkdir()
    return d


@pytest.fixture
def config_file(
    tmp_path: Path,
    mini_dat: Path,
    listxml: Path,
    catver_ini: Path,
    languages_ini: Path,
    bestgames_ini: Path,
    mature_ini: Path,
    series_ini: Path,
    source_dir: Path,
    dest_dir: Path,
    media_cache_dir: Path,
    configured_media_sources: list[str],
    configured_snaps_dir: str | None,
) -> Path:
    """Write a config.yaml under tmp_path that points at all reference files.

    Per ``docs/specs/P04-http-api.md`` § AppConfig schema. The shape mirrors
    ``config.example.yaml`` at the repo root.
    """
    # mame-curator-1081: only emit snaps_dir when a test overrides it, so the
    # default-path tests keep exercising MediaConfig's ./data/snaps fallback.
    snaps_dir_line = f"\n  snaps_dir: {configured_snaps_dir}" if configured_snaps_dir else ""
    config_yaml = f"""
paths:
  source_roms: {source_dir}
  source_dat: {mini_dat}
  dest_roms: {dest_dir}
  retroarch_playlist: {dest_dir}/mame.lpl
  catver: {catver_ini}
  languages: {languages_ini}
  bestgames: {bestgames_ini}
  mature: {mature_ini}
  series: {series_ini}
  listxml: {listxml}

server:
  host: 127.0.0.1
  port: 8080
  open_browser_on_start: false

filters:
  drop_bios_devices_mechanical: true
  drop_categories: []
  drop_genres: []
  drop_publishers: []
  drop_developers: []
  drop_japanese_only_text: false
  drop_preliminary_emulation: true
  drop_chd_required: true
  drop_mature: false

  region_priority: ["World", "USA", "Europe", "Japan"]
  preferred_genres: []
  preferred_publishers: []
  preferred_developers: []
  prefer_parent_over_clone: true
  prefer_good_driver: true

media:
  fetch_videos: false
  cache_dir: {media_cache_dir}
  # P10 chunk 7: the fallback chain defaults to libretro-only so media-proxy
  # tests are deterministic (the default 5-source chain would fan out to
  # arcadeDB / wikipedia real hosts on a libretro miss). Overridable via the
  # `configured_media_sources` fixture (chunk-9 readiness tests pass all five).
  # NOTE: keep this YAML ASCII-only -- write_text() here uses the platform
  # encoding (cp1252 on Windows), but load_app_config reads utf-8, so a
  # non-ASCII byte crashes the Windows CI.
  sources: {json.dumps(configured_media_sources)}{snaps_dir_line}

ui:
  theme: dark
  layout: masonry

updates:
  channel: stable
  check_on_startup: false
  ini_check_on_startup: false

fs:
  granted_roots: []
"""
    path = tmp_path / "config.yaml"
    path.write_text(config_yaml.lstrip())
    return path


# mame-curator-1225: OriginGuard checks the Host of every request, so a test
# client must address the app as a local host, not "testserver".
LOCAL_URL = "http://127.0.0.1"


@pytest.fixture
def fake_home(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Override ``Path.home()`` to a controlled subdir under ``tmp_path``.

    Without this, on Windows CI the system tmp lives under ``USERPROFILE``,
    so any pytest ``tmp_path``-derived directory is "already covered" by
    the home allowlist root that ``compose_allowlist`` adds — collapsing
    the grant tests to 409. Linux/macOS CI with ``HOME=/home/runner`` also
    catches relative paths like ``../../etc/passwd`` resolving back inside
    home, masking the sandbox check. Setting both ``HOME`` and
    ``USERPROFILE`` to a known subdir keeps the home root small and
    predictable for every test platform.
    """
    home = tmp_path / "fake_home"
    home.mkdir(exist_ok=True)
    monkeypatch.setenv("HOME", str(home))
    monkeypatch.setenv("USERPROFILE", str(home))
    return home


@pytest.fixture
def app(config_file: Path, fake_home: Path) -> Any:
    """FastAPI application instance.

    The ``fake_home`` fixture must run BEFORE ``create_app`` — the latter
    calls ``compose_allowlist`` which calls ``Path.home()``.
    """
    from mame_curator.api import create_app

    return create_app(config_file)


@pytest.fixture
def client(app: Any) -> Iterator[Any]:
    """``fastapi.testclient.TestClient`` bound to the application instance."""
    from fastapi.testclient import TestClient

    with TestClient(app, base_url=LOCAL_URL) as c:
        yield c


@pytest.fixture
def two_game_client(
    config_file: Path, mini_dat: Path, tmp_path: Path, fake_home: Path
) -> Iterator[Any]:
    """A client whose Library lists two games: pacman and sheriff.

    The mini DAT lists only pacman, so a filter, order or page there cannot
    show what it leaves out. By title pacman comes first; by year sheriff does.
    """
    from fastapi.testclient import TestClient

    from mame_curator.api import create_app

    sheriff = """    <machine name="sheriff">
        <description>Sheriff</description>
        <year>1979</year>
        <manufacturer>Nintendo</manufacturer>
        <rom name="sheriff.f1" size="8192" crc="44444444"/>
        <driver status="good"/>
    </machine>
</datafile>"""
    dat = tmp_path / "two-games.dat.xml"
    text = mini_dat.read_text(encoding="utf-8")
    dat.write_text(text.replace("</datafile>", sheriff), encoding="utf-8")
    config = config_file.read_text()
    assert str(mini_dat) in config
    config_file.write_text(config.replace(str(mini_dat), str(dat)))
    with TestClient(create_app(config_file), base_url=LOCAL_URL) as c:
        yield c


@pytest.fixture
def app_started(app: Any) -> Iterator[Any]:
    """Yield ``app`` AFTER the FastAPI lifespan has run.

    Some tests only want the lifespan side effect (``app.state.world``
    populated) and never actually issue HTTP requests. Pre-FP06 these
    requested ``client: TestClient`` and immediately ``del client`` —
    the spelling read like a leak, not the lifespan-only contract it
    actually was. This fixture states the intent in its name.
    """
    from fastapi.testclient import TestClient

    with TestClient(app, base_url=LOCAL_URL):
        yield app
