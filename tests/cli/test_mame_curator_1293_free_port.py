"""mame-curator-1293: `serve` starts on a free port when the usual one is taken.

`cli/spec.md` § Port, "A taken port". The other program is a real listening
socket; only uvicorn is replaced.
"""

from __future__ import annotations

import argparse
import errno
import socket
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest

from mame_curator.cli.commands import _browser as browser_mod
from mame_curator.cli.commands import _free_port
from mame_curator.cli.commands._free_port import free_port
from mame_curator.cli.commands._single_instance import InstanceLock, running_url
from mame_curator.cli.commands.serve import _cmd_serve

_HOST = "127.0.0.1"
_real_check = _free_port.port_is_taken  # before conftest replaces it


@pytest.fixture(autouse=True)
def _real_ports(monkeypatch: pytest.MonkeyPatch, _every_port_is_free: None) -> None:
    monkeypatch.setattr(_free_port, "port_is_taken", _real_check)
    monkeypatch.delenv("PORT", raising=False)
    monkeypatch.delenv("LWSM_MANAGED", raising=False)


@pytest.fixture
def taken() -> Iterator[int]:
    """A port another program is listening on."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as other:
        other.bind((_HOST, 0))
        other.listen()
        yield other.getsockname()[1]


@pytest.fixture
def config(tmp_path: Path, taken: int) -> Path:
    path = tmp_path / "config.yaml"
    path.write_text(f"server: {{port: {taken}}}\n", encoding="utf-8")
    return path


def _serve(config: Path, *, port: int | None = None) -> tuple[int, dict[str, Any]]:
    """Run `serve` with the server replaced; its exit code and what it was given."""
    seen: dict[str, Any] = {}

    def fake_run(*_args: Any, **kwargs: Any) -> None:
        seen.update(kwargs, url=running_url(config.parent / "data"))

    args = argparse.Namespace(config=config, host=None, port=port, no_open_browser=False)
    with (
        patch("mame_curator.api.create_app"),
        patch("uvicorn.run", side_effect=fake_run),
        patch.object(browser_mod, "_open_browser_when_ready") as opener,
    ):
        code = _cmd_serve(args)
    seen["opener"] = opener.call_args
    return code, seen


def test_a_taken_config_port_moves_to_the_next_free_one(
    config: Path, taken: int, capsys: pytest.CaptureFixture[str]
) -> None:
    _, seen = _serve(config)

    port = seen["port"]
    assert taken < port <= taken + 10
    assert not _real_check(_HOST, port)
    assert seen["opener"].args[1] == port
    assert seen["url"] == f"http://{_HOST}:{port}/"
    out = capsys.readouterr().out
    assert f"port {taken}" in out
    assert f"http://{_HOST}:{port}/" in out


def test_a_free_port_is_kept_and_nothing_is_said(
    config: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(_free_port, "port_is_taken", lambda host, port: False)
    _, seen = _serve(config)
    assert f"port: {seen['port']}" in config.read_text(encoding="utf-8")
    assert "Another program" not in capsys.readouterr().out


def test_a_port_the_user_named_is_never_swapped(
    config: Path, taken: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert _serve(config, port=taken)[1]["port"] == taken
    monkeypatch.setenv("PORT", str(taken))
    assert _serve(config)[1]["port"] == taken


def test_localwebservermanager_keeps_the_port_it_knows(
    config: Path, taken: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("LWSM_MANAGED", "1")
    assert _serve(config)[1]["port"] == taken


def test_a_second_launch_hands_over_and_does_not_mention_ports(
    config: Path, taken: int, capsys: pytest.CaptureFixture[str]
) -> None:
    first = InstanceLock(config.parent / "data")
    url = f"http://{_HOST}:{taken}/"
    assert first.claim(url)
    try:
        with (
            patch.object(browser_mod, "_answers_as_this_server", return_value=True),
            patch("webbrowser.open", return_value=True) as opened,
        ):
            code, seen = _serve(config)
    finally:
        first.release()
    assert code == 0
    assert "port" not in seen
    opened.assert_called_once_with(url)
    assert "Another program" not in capsys.readouterr().out


def test_the_first_port_is_kept_when_none_is_free(monkeypatch: pytest.MonkeyPatch) -> None:
    asked: list[int] = []

    def all_taken(host: str, port: int) -> bool:
        asked.append(port)
        return True

    monkeypatch.setattr(_free_port, "port_is_taken", all_taken)
    assert free_port(_HOST, 8080) == 8080
    assert asked == list(range(8080, 8091))
    asked.clear()
    assert free_port(_HOST, 65530) == 65530
    assert max(asked) == 65535


def test_port_zero_is_not_checked(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(_free_port, "port_is_taken", lambda host, port: True)
    assert free_port(_HOST, 0) == 0


@pytest.mark.parametrize(
    ("failure", "is_taken"),
    [
        (OSError(errno.EADDRINUSE, "in use"), True),
        (OSError(errno.EACCES, "reserved"), True),
        (OSError(errno.EADDRNOTAVAIL, "not this computer's address"), False),
        (OverflowError("port must be 0-65535"), False),
    ],
)
def test_only_a_port_that_is_not_free_counts_as_taken(failure: Exception, is_taken: bool) -> None:
    with patch.object(socket.socket, "bind", side_effect=failure):
        assert _real_check(_HOST, 8080) is is_taken


def test_an_unknown_host_is_left_for_the_server_to_report() -> None:
    with patch.object(socket, "getaddrinfo", side_effect=socket.gaierror("unknown")):
        assert _real_check("no-such-host.invalid", 8080) is False
