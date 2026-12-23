"""Opening the browser for `serve`, on this server or on a copy already running.

`cli/spec.md` § Browser and § One copy per data folder. An open waits until the
right server answers, and a failed one never reaches the server.
"""

from __future__ import annotations

import http.client
import ipaddress
import logging
import threading
import time
import webbrowser
from pathlib import Path
from urllib.parse import urlsplit

from rich.console import Console
from rich.markup import escape

from mame_curator.cli.commands._single_instance import is_claimed, running_url
from mame_curator.cli.commands._text import shown_path

logger = logging.getLogger(__name__)

# Browser poll budget. Module-level so a test can monkeypatch them.
_BROWSER_POLL_INTERVAL_S = 0.1
_BROWSER_CONNECT_TIMEOUT_S = 0.25
_BROWSER_POLL_TIMEOUT_S = 300.0

# uvicorn puts this on every reply, with a value made fresh for each `serve`
# run, so the browser poller can tell this server from whatever else holds the
# port, including another copy of this app. It proves identity to ourselves on
# loopback and guards nothing, so it is not a secret.
_INSTANCE_HEADER = "x-mame-curator-instance"


def _is_wildcard(host: str) -> bool:
    """Is `host` an address to listen on rather than one to connect to?

    A bare `ip_address(host).is_unspecified` is not a conforming test: it
    raises on the empty string, which is itself a wildcard, and on any
    hostname, for which the answer is "no".
    """
    if not host:  # empty string IS a wildcard
        return True
    try:
        return ipaddress.ip_address(host.strip("[]")).is_unspecified
    except ValueError:  # a hostname, not a literal address
        return False  # use it as given


def _answers_as_this_server(host: str, port: int, instance: str | None) -> bool:
    """Does the server at `host:port` carry this identity header (None: any copy's)?

    Any status counts: uvicorn adds the header to every reply, and only
    identity is being asked. A port that refuses, stays silent or speaks
    something other than HTTP is simply not this server, yet.
    """
    connection = http.client.HTTPConnection(host, port, timeout=_BROWSER_CONNECT_TIMEOUT_S)
    try:
        connection.request("HEAD", "/")
        found = connection.getresponse().getheader(_INSTANCE_HEADER)
        return found is not None if instance is None else found == instance
    except (OSError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def _open_browser_when_ready(host: str, port: int, instance: str) -> None:
    """Poll `host:port` until this server answers there, then open a browser.

    A fixed delay is not a conforming implementation: uvicorn runs the
    application lifespan — which parses a ~48 MB DAT, tens of seconds on a
    cold cache — *before* it creates the listening socket, so any constant
    is simultaneously too short on a cold start and too long on a warm one.
    A port that merely accepts is not enough either: another program, or
    another copy of this app, may hold it, and this copy is about to fail to
    bind.

    Best-effort by contract: every failure path returns rather than
    raising, and each non-open outcome logs its own distinguishable line.
    """
    connect_host, url = _browser_address(host, port)
    deadline = time.monotonic() + _BROWSER_POLL_TIMEOUT_S

    while time.monotonic() < deadline:
        if not _answers_as_this_server(connect_host, port, instance):
            time.sleep(_BROWSER_POLL_INTERVAL_S)
            continue
        _open_url(url)
        return

    logger.debug("browser open gave up: %s not accepting after %ss", url, _BROWSER_POLL_TIMEOUT_S)


def _browser_address(host: str, port: int) -> tuple[str, str]:
    """`(host to connect to, URL to open)` for a server bound to `host:port`."""
    connect_host = "127.0.0.1" if _is_wildcard(host) else host.strip("[]")
    # An IPv6 literal needs brackets in a URL, and none on a socket.
    url_host = f"[{connect_host}]" if ":" in connect_host else connect_host
    return connect_host, f"http://{url_host}:{port}/"


def _open_url(url: str) -> None:
    """Open `url` in the browser; best-effort, so every failure only logs."""
    try:
        if not webbrowser.open(url):
            logger.debug("browser open failed: no browser could be started")
    except Exception as exc:  # noqa: BLE001 - last resort: any backend error only logs
        # Deliberately broad, and the one place in `cli/` where that is
        # right: it may run in a daemon thread, `webbrowser` backends
        # raise whatever their platform opener raises, and cli/spec.md
        # § Browser requires that a failed open can never reach the
        # server or the exit code. An escaping exception here would
        # print a traceback the user can do nothing about.
        logger.debug("browser open failed: %s", exc)


def _browser_skip_reason(*, enabled: bool, suppressed: bool, managed: bool) -> str | None:
    """Why the browser must not open, or None when it may.

    `suppressed` is `--no-open-browser`, `enabled` is
    `server.open_browser_on_start`, and `managed` is `LWSM_MANAGED=1`:
    LocalWebServerManager has its own Open button, and the user picks the
    browser there. The flag is a one-way suppression: it can turn an open
    off, and there is deliberately no flag that forces one on against a
    config saying false.
    """
    if suppressed:
        return "disabled by flag"
    if managed:
        return "started by LocalWebServerManager"
    if not enabled:
        return "disabled by config"
    return None


def _maybe_open_browser(
    host: str, port: int, instance: str, *, enabled: bool, suppressed: bool, managed: bool
) -> None:
    """Start the browser poller, or log the reason it was skipped."""
    reason = _browser_skip_reason(enabled=enabled, suppressed=suppressed, managed=managed)
    if reason is not None:
        logger.debug("browser open skipped: %s", reason)
    elif port == 0:
        # `--port 0` is "any free port"; the port uvicorn actually binds is
        # not knowable here, so the poll target would be unconnectable by
        # construction and would burn the whole budget before giving up.
        logger.debug("browser open skipped: port 0 (bound port not knowable before listen)")
    else:
        threading.Thread(
            target=_open_browser_when_ready, args=(host, port, instance), daemon=True
        ).start()


def _hand_over(
    data_dir: Path, config_path: Path, skip_reason: str | None, err_console: Console
) -> int:
    """Another copy holds this data folder: point the user at it, start nothing."""
    url = running_url(data_dir)
    if url is None:
        err_console.print(
            f"[red]error:[/red] MAME Curator is already running with {shown_path(config_path)}. "
            "Use the copy that is open, or close it first."
        )
        return 1
    Console(soft_wrap=True).print(f"MAME Curator is already running at {escape(url)}")
    if skip_reason is not None:
        logger.debug("browser open skipped: %s", skip_reason)
        return 0
    try:
        return _open_when_running_copy_answers(url, data_dir, err_console)
    except KeyboardInterrupt:
        return 130


def _open_when_running_copy_answers(url: str, data_dir: Path, err_console: Console) -> int:
    """Open `url` once the copy that recorded it answers there; the exit code.

    A copy claims the folder before it loads the library, and only then listens.
    """
    address = urlsplit(url)
    deadline = time.monotonic() + _BROWSER_POLL_TIMEOUT_S
    said = False
    while time.monotonic() < deadline:
        if _answers_as_this_server(address.hostname or "", address.port or 80, None):
            _open_url(url)
            return 0
        if not is_claimed(data_dir):
            err_console.print("[red]error:[/red] that copy has closed. Please start it again.")
            return 1
        if not said:
            Console(soft_wrap=True).print("It is still starting. Waiting for it to be ready.")
            said = True
        time.sleep(_BROWSER_POLL_INTERVAL_S)
    logger.debug("browser open gave up: %s not accepting after %ss", url, _BROWSER_POLL_TIMEOUT_S)
    return 0
