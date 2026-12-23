"""`mame-curator serve` subcommand handler."""

from __future__ import annotations

import argparse
import logging
import os
import re
import secrets
from typing import TYPE_CHECKING

from rich.console import Console
from rich.markup import escape

from mame_curator.cli.commands._browser import (
    _INSTANCE_HEADER,
    _browser_address,
    _browser_skip_reason,
    _hand_over,
    _maybe_open_browser,
)
from mame_curator.cli.commands._free_port import free_port
from mame_curator.cli.commands._single_instance import InstanceLock
from mame_curator.cli.commands._text import shown_path
from mame_curator.config_location import (
    ConfigSource,
    ensure_starter_config,
    resolve_config_path,
)
from mame_curator.filter import FilterError
from mame_curator.parser import ParserError

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi import FastAPI

    from mame_curator.api.schemas import ServerConfig

logger = logging.getLogger(__name__)

# Mirrors `ServerConfig.port`'s default; it does not set the app's port.
# `_resolve_port` returns it with no flag and no $PORT, and `_cmd_serve` then
# takes `server.port` instead, so only direct callers of `_resolve_port` see it.
DEFAULT_PORT = 8080
MIN_PORT = 1024
MAX_PORT = 65535
_DIGITS = re.compile(r"[0-9]+")


def _resolve_port(explicit: int | None) -> int:
    """Resolve the bind port: ``--port`` flag → ``$PORT`` → 8080.

    `run.sh` checks `$PORT` itself and passes it as `--port`, so `$PORT` is
    read here for `run.bat`, which leaves it to this check, and for callers
    that invoke `mame-curator serve` directly. The range and the message match
    `run.sh`'s check, so the error reads the same whichever way the user came in.

    Raises:
        ValueError: `$PORT` is set to something other than an integer in
            1024-65535. Never falls back to the default silently.
    """
    if explicit is not None:
        return explicit
    raw = os.environ.get("PORT", "")
    if not raw:
        return DEFAULT_PORT
    if not _DIGITS.fullmatch(raw) or not MIN_PORT <= int(raw) <= MAX_PORT:
        raise ValueError(
            f"PORT={raw!r} is not a valid port — expected an integer in {MIN_PORT}-{MAX_PORT}."
        )
    return int(raw)


def _load_server_config(path: Path) -> ServerConfig:
    """Read `config.yaml`'s `server:` block — and only that block.

    Full `AppConfig` validation belongs to the API lifespan; `serve` must
    still be able to start a server whose *other* sections are mid-edit.
    The block is read once and unconditionally, so a malformed one fails
    the command even when every relevant flag was supplied.

    Raises:
        ConfigError: `path` is unreadable, is not a YAML mapping, or its
            `server:` block fails `ServerConfig` validation.
    """
    # Imported here, not at module scope: `api.errors` pulls in FastAPI,
    # which `_cmd_serve` treats as an optional extra and reports on
    # separately (exit-1 path 3). This function only runs after that
    # import has already succeeded.
    from pydantic import ValidationError

    from mame_curator.api.errors import ConfigError
    from mame_curator.api.schemas import ServerConfig
    from mame_curator.api.state import ignore_unknown_keys, read_yaml_mapping

    raw = read_yaml_mapping(path)
    # `or {}` so an explicit `server:` with no value reads as "absent",
    # matching a file with no `server:` key at all.
    block = raw.get("server") or {}
    if isinstance(block, dict):
        # A non-mapping block is left for validation to refuse.
        ignore_unknown_keys(ServerConfig, block, where=str(path), prefix="server.")
    try:
        return ServerConfig.model_validate(block)
    except ValidationError as exc:
        # repr-quote `exc`: a Pydantic error message spans several lines, and
        # ConfigError's `detail` is single-line by API contract (FP09 A1).
        raise ConfigError(f"{str(path)!r} has an invalid `server:` block: {exc!r}") from exc


class _HideKnownStartupFailure(logging.Filter):
    """Drop uvicorn's traceback once the lifespan has recorded a typed failure.

    A failure the user caused gets one line from `_run_server`, not a stack
    (`cli/spec.md` § "Errors the CLI catches"). Any other failure records
    nothing here, so a bug in our own code still shows its traceback.
    """

    def __init__(self, app: FastAPI) -> None:
        super().__init__()
        self._app = app

    def filter(self, record: logging.LogRecord) -> bool:
        return getattr(self._app.state, "startup_error", None) is None


def _run_server(
    app: FastAPI, host: str, port: int, instance: str, config_path: Path, err_console: Console
) -> int:
    """Run uvicorn, and translate how it ended into an exit code.

    Everything from the socket inwards belongs to `api/`; this owns only
    the startup failures and the exit code (`cli/spec.md` § Out of scope).
    """
    import uvicorn

    uvicorn_logger = logging.getLogger("uvicorn.error")
    hide_known_failure = _HideKnownStartupFailure(app)
    uvicorn_logger.addFilter(hide_known_failure)
    try:
        # mame-curator-1268: the "auto" websockets backend loads websockets'
        # deprecated legacy API. Nothing here serves websockets; sansio is the
        # non-deprecated backend, from the package _selftest.py checks.
        uvicorn.run(
            app,
            host=host,
            port=port,
            log_level="info",
            headers=[(_INSTANCE_HEADER, instance)],
            ws="websockets-sansio",
        )
    except (OSError, OverflowError) as exc:
        # OverflowError, not an OSError subclass, is what `socket.bind`
        # raises for a resolved port outside 0-65535 — reachable from both
        # `--port` and `server.port`, neither of which is range-checked.
        err_console.print(
            f"[red]error:[/red] failed to bind {escape(host)}:{port}: {escape(str(exc))}"
        )
        return 1
    except SystemExit:
        # mame-curator-1139: uvicorn reports a startup failure by calling
        # `sys.exit` itself, with 1 for a failed bind and 3 for a failed
        # lifespan. The code is its own; ours for "failed to start" is 1, and 3
        # means a cancelled copy (`cli/spec.md` § Exit codes).
        cause = getattr(app.state, "startup_error", None)
        if cause is not None:
            reason = " ".join(str(cause).split())
            err_console.print(
                f"[red]error:[/red] could not start with {shown_path(config_path)}: "
                f"{escape(reason)}"
            )
        else:
            err_console.print(
                f"[red]error:[/red] the server could not start on {escape(host)}:{port}. "
                "The lines above say why. If the port is in use, MAME Curator may "
                "already be running."
            )
        return 1
    except KeyboardInterrupt:
        # FP28 D1: uvicorn catches Ctrl-C internally and returns normally
        # in the current version; this except is defence-in-depth for a
        # future re-raise. POSIX convention for SIGINT is exit 130.
        return 130
    finally:
        uvicorn_logger.removeFilter(hide_known_failure)
    # FP28 D1: fall-through is also 130, not 0 — uvicorn's internal
    # KeyboardInterrupt catch means the function reaches here when the
    # user Ctrl-C'd a healthy server. The visible exit code must reflect
    # the signal, not a clean shutdown.
    return 130


def _cmd_serve(args: argparse.Namespace) -> int:
    err_console = Console(stderr=True, soft_wrap=True)

    # --- Stage 1: before any config I/O -------------------------------
    # Validates $PORT and raises on an invalid one. The value is computed
    # here; whether it WINS is decided in stage 2, once `server` exists.
    # Collapsing the two into one if/else would push the $PORT error after
    # the config-existence check, which reverses the exit-1 path ordering.
    try:
        port_from_flag_or_env = _resolve_port(args.port)
    except ValueError as exc:
        # `escape` because the offending value is user input and rich would
        # otherwise eat any `[...]` in it as a style tag — `PORT='[abc]'`
        # printed as `PORT=''`, dropping the one thing spec.md § "Error
        # messages" requires the message to carry verbatim.
        err_console.print(f"[red]error:[/red] {escape(str(exc))}")
        return 1

    # `server.port` is reachable only when neither of the layers above was
    # supplied. Re-derived from the inputs rather than inferred from
    # `_resolve_port`'s return value: that returns 8080 identically for
    # "nothing was set" and for an explicit `--port 8080`, so inferring it
    # would let `server.port` beat an explicit flag.
    use_config_port = args.port is None and not os.environ.get("PORT", "")

    # Resolution and starter-config creation replace the old
    # `args.config.exists()` check, and sit HERE rather than at the top of
    # the function: `cli/spec.md` pins the $PORT raise before any config
    # I/O, and `test_invalid_port_checked_before_config` fails if this is
    # hoisted above it.
    config_path, config_source = resolve_config_path(args.config)
    if config_source is ConfigSource.USER:
        try:
            ensure_starter_config(config_path)
        except OSError as exc:
            err_console.print(
                f"[red]error:[/red] cannot create config at "
                f"{shown_path(config_path)}: {escape(str(exc))}"
            )
            return 1
    if not config_path.exists():
        # Only reachable for an explicit --config: layer 2 is skipped when
        # absent and layer 3 was just created.
        err_console.print(
            f"[red]error:[/red] config file not found: {shown_path(config_path)} — "
            "check the path, or run `mame-curator setup --out` with it first"
        )
        return 1

    try:
        # `uvicorn` is imported for the probe, not for use here — `_run_server`
        # imports it again where it is actually called. Its absence must be
        # reported as the one actionable line below (exit-1 path 3) rather
        # than as an ImportError traceback from deeper in the command.
        import uvicorn  # noqa: F401

        from mame_curator.api.errors import ConfigError
        from mame_curator.api.state import data_dir_for
    except ImportError as exc:
        err_console.print(
            f"[red]error:[/red] the web-server packages could not be loaded "
            f"({escape(str(exc))}); reinstall MAME Curator"
        )
        return 1

    # --- Stage 2: after the config file exists and the extras imported --
    try:
        server = _load_server_config(config_path)
    except ConfigError as exc:
        err_console.print(f"[red]error:[/red] {escape(str(exc))}")
        return 1

    wanted_port = server.port if use_config_port else port_from_flag_or_env
    host = args.host or server.host
    managed = os.environ.get("LWSM_MANAGED") == "1"
    # A port the user named, or one LocalWebServerManager's own Open button
    # points at, is used or refused, never swapped.
    port = free_port(host, wanted_port) if use_config_port and not managed else wanted_port
    skip_reason = _browser_skip_reason(
        enabled=server.open_browser_on_start,
        suppressed=args.no_open_browser,
        managed=managed,
    )

    data_dir = data_dir_for(config_path)
    lock = InstanceLock(data_dir)
    if not lock.claim("" if port == 0 else _browser_address(host, port)[1]):
        return _hand_over(data_dir, config_path, skip_reason, err_console)
    if port != wanted_port:
        Console(soft_wrap=True).print(
            f"Another program is using port {wanted_port}, so MAME Curator will open at "
            f"{escape(_browser_address(host, port)[1])}"
        )
    try:
        return _start(args, config_path, host, port, server, err_console)
    finally:
        lock.release()


def _start(
    args: argparse.Namespace,
    config_path: Path,
    host: str,
    port: int,
    server: ServerConfig,
    err_console: Console,
) -> int:
    """Build the app and run it: stage 3, with this copy's claim held."""
    from mame_curator.api import create_app
    from mame_curator.api.errors import ConfigError

    # A safety net: create_app validates nothing today, and a config error
    # surfaces later as `_run_server`'s SystemExit. Only the typed errors are
    # caught; a programmer error keeps its traceback (coding-standards § 9).
    try:
        app = create_app(config_path, bind_host=host)
    except (ConfigError, ParserError, FilterError) as exc:
        err_console.print(f"[red]error:[/red] failed to create app: {escape(str(exc))}")
        return 1

    instance = secrets.token_hex(16)
    _maybe_open_browser(
        host,
        port,
        instance,
        enabled=server.open_browser_on_start,
        suppressed=args.no_open_browser,
        managed=os.environ.get("LWSM_MANAGED") == "1",
    )

    return _run_server(app, host, port, instance, config_path, err_console)
