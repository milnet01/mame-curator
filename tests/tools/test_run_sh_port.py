"""`$PORT` contract for `run.sh` — the bootstrap entry point.

`run.sh` reads `$PORT` and converts it into an explicit `--port` flag on
the `mame-curator serve` exec. These tests pin the four contract cases at
the shell layer:

1. `$PORT` is read on startup.
2. Present and valid (integer in 1024-65535) → passed through as `--port`.
3. Absent (unset or empty) → **no `--port` flag at all**, so `serve` can
   fall through to `config.yaml`'s `server.port`. The shell no longer
   defaults to 8080; forwarding an unconditional `--port 8080` would make
   the config layer unreachable through the project's primary entry point.
4. Present and invalid → exit non-zero naming the value and the range,
   before the exec; never a silent fall-back to 8080.

The script is run for real against a stub `uv` on `PATH` that records its
argv instead of syncing or serving, so the assertion is on the exact
command line `run.sh` builds — the layer that would otherwise quietly drop
the value. `tests/cli/test_serve_port_env.py` pins the Python half.

See `src/mame_curator/cli/spec.md` § "`serve` host, port and browser resolution".
"""

from __future__ import annotations

import os
import shutil
import stat
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

import pytest

# `run.sh` is the POSIX bootstrap; Windows ships `run.bat` instead, and the
# CI windows-latest runner has no `/usr/bin/env bash` to exec (the first push
# of this module reddened both Windows legs with WinError 2). The guard in
# `tests/docs/test_posix_only_tests_skip_on_win32.py` keeps the next
# shell-driving test module from reaching that runner unmarked.
pytestmark = pytest.mark.skipif(
    sys.platform == "win32",
    reason="run.sh is the POSIX bootstrap; Windows uses run.bat",
)

REPO_ROOT = Path(__file__).resolve().parents[2]
RUN_SH = REPO_ROOT / "run.sh"

_STUB_UV = """#!/usr/bin/env bash
printf '%s\\n' "$*" >> "${UV_LOG}"
exit 0
"""

_STUB_NOOP = """#!/usr/bin/env bash
exit 0
"""


class _Result:
    def __init__(self, returncode: int, stdout: str, stderr: str, uv_argv: list[str]):
        self.returncode = returncode
        self.stdout = stdout
        self.stderr = stderr
        self.uv_argv = uv_argv

    @property
    def serve_argv(self) -> str | None:
        """The `uv run mame-curator serve ...` line, if the exec was reached."""
        return next((line for line in self.uv_argv if "serve" in line), None)


RunSh = Callable[[str | None], _Result]


@pytest.fixture
def run_sh(tmp_path: Path) -> RunSh:
    """Return a callable that runs a copy of `run.sh` in a sandbox.

    The sandbox has a stub `uv` first on `PATH` (recording argv to a log
    rather than syncing or binding a port) and a `config.yaml`, which the
    no-config test removes. `python3` is the real one — the
    version gate at the top of the script is part of what's being run.

    The no-op `xdg-open` / `open` stubs are sandbox hygiene rather than
    fixtures for anything asserted here: `run.sh` no longer opens a browser
    (`_cmd_serve` polls the socket and opens it — `cli/spec.md` § Browser),
    and the stubs keep a regression that re-added the block from launching
    real browser windows across the suite.
    """
    sandbox = tmp_path / "sandbox"
    sandbox.mkdir()
    shutil.copy(RUN_SH, sandbox / "run.sh")
    (sandbox / "config.yaml").write_text("paths: {}\n")

    stub_bin = tmp_path / "bin"
    stub_bin.mkdir()
    for name, body in (("uv", _STUB_UV), ("xdg-open", _STUB_NOOP), ("open", _STUB_NOOP)):
        stub = stub_bin / name
        stub.write_text(body)
        stub.chmod(stub.stat().st_mode | stat.S_IXUSR)

    uv_log = tmp_path / "uv.log"
    uv_log.touch()

    def _run(port: str | None) -> _Result:
        env = {
            "PATH": f"{stub_bin}{os.pathsep}{os.environ['PATH']}",
            "HOME": str(tmp_path),
            "UV_LOG": str(uv_log),
        }
        if port is not None:
            env["PORT"] = port

        # Redirect to files rather than pipes. This originally worked
        # around `run.sh`'s backgrounded browser-opener subshell holding
        # the inherited descriptors for 2s; that block is gone, but a file
        # keeps any future background job from stalling the whole suite.
        out_path, err_path = tmp_path / "stdout", tmp_path / "stderr"
        with out_path.open("w") as out, err_path.open("w") as err:
            # S603 noqa rationale: bash plus a path to the project's own
            # script, inside a tmp_path sandbox, with no untrusted input.
            proc = subprocess.run(  # noqa: S603
                ["/usr/bin/env", "bash", str(sandbox / "run.sh")],
                stdout=out,
                stderr=err,
                env=env,
                cwd=str(sandbox),
                check=False,
                timeout=60,
            )
        return _Result(
            proc.returncode,
            out_path.read_text(),
            err_path.read_text(),
            uv_log.read_text().splitlines(),
        )

    return _run


# ---- Cases 1-3: the paths that must not change -----------------------


@pytest.mark.parametrize("port", [None, ""], ids=["unset", "empty"])
def test_port_absent_execs_without_a_port_flag(run_sh: RunSh, port: str | None) -> None:
    """Case 3 — no `$PORT` means no `--port`, leaving `server.port` reachable.

    The exit code is asserted alongside the argv because `serve_argv`
    returns None both for "the script aborted" and for "the exec happened
    but matched nothing", and an unguarded empty `$PORT` reaching the
    validation regex aborts the bootstrap — which is exactly the failure
    dropping the `:-8080` default introduces if the guard is omitted.
    """
    result = run_sh(port)
    assert result.returncode == 0
    assert result.serve_argv == "run --no-dev mame-curator serve"


def test_port_absent_announces_no_url(run_sh: RunSh) -> None:
    """The shell cannot know the port once it can come from `server.port`.

    `URL="http://127.0.0.1:${PORT}/"` with an empty `$PORT` renders as
    `http://127.0.0.1:/` — a broken link the user would click.
    """
    result = run_sh(None)
    assert "http://127.0.0.1:/" not in result.stdout
    assert "Starting MAME Curator" in result.stdout


def test_port_valid_execs_that_port(run_sh: RunSh) -> None:
    """Case 2 — a valid `$PORT` reaches the exec as an explicit flag."""
    result = run_sh("5999")
    assert result.returncode == 0
    assert result.serve_argv == "run --no-dev mame-curator serve --port 5999"
    assert "http://127.0.0.1:5999/" in result.stdout, (
        "the announced URL must name the port actually bound"
    )


@pytest.mark.parametrize("raw", ["1024", "65535"])
def test_port_range_boundaries_are_accepted(run_sh: RunSh, raw: str) -> None:
    """Case 2 — the range is inclusive at both ends."""
    result = run_sh(raw)
    assert result.returncode == 0
    assert result.serve_argv == f"run --no-dev mame-curator serve --port {raw}"


@pytest.mark.parametrize(("raw", "port"), [("08080", "8080"), ("0000008080", "8080")])
def test_port_with_leading_zeros_is_accepted(run_sh: RunSh, raw: str, port: str) -> None:
    """Case 2 — `serve` accepts leading zeros in `$PORT`, so this script does too."""
    result = run_sh(raw)
    assert result.returncode == 0, result.stderr
    assert result.serve_argv == f"run --no-dev mame-curator serve --port {port}"
    assert f"http://127.0.0.1:{port}/" in result.stdout


# ---- Case 4: the gap this contract closes ----------------------------


@pytest.mark.parametrize(
    "raw",
    [
        "abc",  # reached argparse: "invalid int value: 'abc'", no range
        "80",  # reached the bind: permission denied
        "1023",  # one below the boundary
        "65536",  # one above the boundary
        "99999",  # reached the bind: invalid port
        "999999999999999999999999",  # wider than `test -lt` can compare
        "-1",
        "80.5",
        "8080abc",
        " 8080",
    ],
)
def test_port_invalid_exits_nonzero_before_exec(run_sh: RunSh, raw: str) -> None:
    """Case 4 — named error, non-zero exit, and `serve` never reached."""
    result = run_sh(raw)
    assert result.returncode != 0, f"PORT={raw!r} must not be accepted"
    assert raw in result.stderr, f"error must name the offending value: {result.stderr!r}"
    assert "1024-65535" in result.stderr, f"error must name the expected range: {result.stderr!r}"
    # No exec at all is also the proof of "never silently falls back to
    # 8080" — a fallback would show up here as a `--port 8080` line.
    assert result.serve_argv is None, f"invalid PORT reached the server: {result.serve_argv!r}"


def test_no_config_goes_straight_to_serve(run_sh: RunSh, tmp_path: Path) -> None:
    """mame-curator-1145 INV-13 — a first run is answered in the browser."""
    (tmp_path / "sandbox" / "config.yaml").unlink()

    result = run_sh(None)

    assert result.returncode == 0, result.stderr
    assert not [line for line in result.uv_argv if "mame-curator setup" in line]
    assert result.serve_argv is not None


def test_run_bat_never_runs_setup() -> None:
    """mame-curator-1145 INV-13 — read as text, so it runs off Windows too.

    `test_run_bat_port.py` skips itself anywhere but Windows.
    """
    assert "mame-curator setup" not in (REPO_ROOT / "run.bat").read_text(encoding="utf-8")


# ---- The Python gate (review-code 2026-11-02, lane 02) ----------------


def _stub_python(version: str) -> str:
    """A fake interpreter: `sys.exit` code asks the gate, anything else its version."""
    major, minor = (int(part) for part in version.split("."))
    verdict = 0 if (major, minor) >= (3, 12) else 1
    return f"""#!/bin/sh
case "$2" in
    *sys.exit*) exit {verdict} ;;
    *) echo {version} ;;
esac
"""


def _run_with_only(
    tmp_path: Path, stubs: dict[str, str], tools: tuple[str, ...] = ()
) -> subprocess.CompletedProcess[str]:
    """Run `run.sh` with a `PATH` holding only `stubs` and the tools it needs."""
    sandbox = tmp_path / "gate"
    sandbox.mkdir()
    shutil.copy(RUN_SH, sandbox / "run.sh")
    only = tmp_path / "only"
    only.mkdir()
    for tool in ("bash", "dirname", "cat", *tools):
        found = shutil.which(tool)
        assert found is not None
        (only / tool).symlink_to(found)
    uv_log = tmp_path / "gate-uv.log"
    uv_log.touch()
    for name, body in stubs.items():
        stub = only / name
        stub.write_text(body)
        stub.chmod(stub.stat().st_mode | stat.S_IXUSR)
    bash = shutil.which("bash")
    assert bash is not None
    # S603: bash plus a path to the project's own script, in a tmp_path sandbox.
    return subprocess.run(  # noqa: S603
        [bash, str(sandbox / "run.sh")],
        capture_output=True,
        text=True,
        env={
            "PATH": str(only),
            "HOME": str(tmp_path),
            "UV_LOG": str(uv_log),
            "TMPDIR": str(tmp_path),
        },
        cwd=str(sandbox),
        check=False,
        timeout=60,
    )


def _run_with_pythons(tmp_path: Path, pythons: dict[str, str]) -> subprocess.CompletedProcess[str]:
    stubs = {name: _stub_python(version) for name, version in pythons.items()}
    return _run_with_only(tmp_path, {"uv": _STUB_UV, **stubs})


def test_a_side_by_side_python_passes_the_gate(tmp_path: Path) -> None:
    """Following the hint on Ubuntu or Fedora leaves `python3` old: it must still start."""
    result = _run_with_pythons(tmp_path, {"python3": "3.9", "python3.12": "3.12"})
    assert result.returncode == 0, result.stderr
    assert "too old" not in result.stderr


def test_a_versioned_python_alone_passes_the_gate(tmp_path: Path) -> None:
    result = _run_with_pythons(tmp_path, {"python3.13": "3.13"})
    assert result.returncode == 0, result.stderr


def test_a_too_old_python_is_told_where_to_get_a_new_one(tmp_path: Path) -> None:
    result = _run_with_pythons(tmp_path, {"python3": "3.9"})
    assert result.returncode == 1
    assert "Python 3.9 is too old" in result.stderr
    assert "Install Python 3.12 or newer" in result.stderr


def test_no_python_at_all_is_still_named(tmp_path: Path) -> None:
    result = _run_with_pythons(tmp_path, {})
    assert result.returncode == 1
    assert "python3 not found" in result.stderr
    assert "Install Python 3.12 or newer" in result.stderr


def test_a_python_that_does_not_run_gets_the_install_words(tmp_path: Path) -> None:
    """review-code 09.4 — macOS ships a `python3` that only offers developer tools."""
    broken = "#!/bin/sh\nexit 1\n"
    result = _run_with_only(tmp_path, {"uv": _STUB_UV, "python3": broken})
    assert result.returncode == 1
    assert "Install Python 3.12 or newer" in result.stderr
    assert "python3 is installed but does not run" in result.stderr


# ---- Fetching uv ------------------------------------------------------


def test_a_failed_uv_download_says_what_to_do(tmp_path: Path) -> None:
    """review-code 09.10 — no network left only curl's own words, and a temporary file."""
    stubs = {"python3": _stub_python("3.13"), "curl": "#!/bin/sh\nexit 6\n"}
    result = _run_with_only(tmp_path, stubs, tools=("mktemp", "rm"))
    assert result.returncode == 1
    assert "Check your internet connection" in result.stderr
    assert not list(tmp_path.glob("tmp*")), "the download was left behind"
