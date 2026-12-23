"""Is this path there? An answer within a set time, even for a dead network drive.

A check on a mount whose server has gone can block for minutes, or for good.
``check_paths`` waits ``WAIT_S`` at most and then counts the path as gone.
"""

from __future__ import annotations

import os
import shutil
import threading
import time
from collections.abc import Iterable
from concurrent.futures import Future
from dataclasses import dataclass
from pathlib import Path

# Long enough for a sleeping USB drive to wake, so it is not taken for a gone one.
WAIT_S = 10.0
# A blocked check may never end, even once the drive is mounted again, so a
# later request starts a new one after this long.
_START_AGAIN_S = 60.0


@dataclass(frozen=True)
class Found:
    """What the disk said about a path: where it leads, and what is there."""

    path: Path
    exists: bool = False
    is_folder: bool = False
    is_program: bool = False


@dataclass(frozen=True)
class _Check:
    started: float
    answer: Future[Found]


# The checks still running, so a dead drive holds one thread and not one per request.
_running: dict[Path, _Check] = {}
_running_lock = threading.Lock()


def _reset_running_checks() -> None:
    """Test hook: forget the checks still running (coding-standards § 3)."""
    with _running_lock:
        _running.clear()


def _is_program(raw: Path) -> bool:
    if os.name == "nt":  # not sys.platform: mypy would call one half unreachable
        # os.X_OK says little there; `which` goes by the extension, as Windows does.
        return shutil.which(str(raw)) is not None
    # A file, not just X_OK: a folder carries the execute bit too.
    return os.path.isfile(raw) and os.access(raw, os.X_OK)


def where_it_leads(raw: str | Path) -> Path:
    """``raw`` with its links followed; one that loops back on itself stays as it is.

    Not ``Path.resolve``: on Python 3.12 it raises RuntimeError for such a loop.
    """
    return Path(os.path.realpath(raw))


def _look(raw: Path) -> Found:
    path = where_it_leads(raw)
    return Found(
        path=path,
        exists=os.path.exists(path),
        is_folder=os.path.isdir(path),
        is_program=_is_program(raw),
    )


def _run(raw: Path, check: _Check) -> None:
    try:
        found = _look(raw)
    except Exception as exc:  # noqa: BLE001 - thread boundary: `_result` raises it again
        check.answer.set_exception(exc)
    else:
        check.answer.set_result(found)
    finally:
        with _running_lock:
            if _running.get(raw) is check:
                del _running[raw]


def _start(raw: Path) -> _Check:
    """The check running for ``raw``, or a new one."""
    now = time.monotonic()
    with _running_lock:
        check = _running.get(raw)
        if check is None or now - check.started > _START_AGAIN_S:
            check = _running[raw] = _Check(started=now, answer=Future())
            # Not a thread pool: Python waits for a pool's threads at exit.
            threading.Thread(target=_run, args=(raw, check), name="path-check", daemon=True).start()
        return check


def _result(raw: Path, check: _Check) -> Found | None:
    left = max(0.0, check.started + WAIT_S - time.monotonic())
    try:
        return check.answer.result(timeout=left)
    except TimeoutError:
        # Not resolved: that would wait on the same drive.
        return Found(path=Path(os.path.abspath(raw)))
    except (OSError, ValueError):  # ValueError: a NUL byte in the path.
        return None


def check_paths(raws: Iterable[Path]) -> list[Found | None]:
    """What the disk says of each path; ``None`` for one the system cannot resolve.

    The checks run side by side, so the whole call takes ``WAIT_S`` at most.
    It blocks, so an ``async`` caller runs it in a thread.
    """
    checks = [(raw, _start(raw)) for raw in raws]
    return [_result(raw, check) for raw, check in checks]
