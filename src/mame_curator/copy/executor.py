"""Atomic copy primitive: `.tmp` + `os.replace` with mtime preservation."""

from __future__ import annotations

import contextlib
import logging
import os
import re
import shutil
import stat
import tempfile
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Literal

from mame_curator._atomic import fsync_file, fsync_parent_dir, replace_retrying
from mame_curator.copy.errors import CopyExecutionError
from mame_curator.copy.types import CopyOutcome, CopyOutcomeStatus

logger = logging.getLogger(__name__)

_CHUNK = 1024 * 1024  # 1 MiB

# How `copy_one` names a tmp file: `<short>.zip.`, mkstemp's 8 characters, `.tmp`.
_TMP_NAME = re.compile(r".+\.zip\.[a-z0-9_]{8}\.tmp")
# A tmp untouched for this long belongs to no running copy.
_TMP_STALE_S = 24 * 3600.0

# FAT and exFAT keep modification times in 2-second steps, and a daylight
# saving change can move a FAT time by exactly one hour (mame-curator-1230).
_MTIME_SLACK_S = 2.0
_DST_SHIFT_S = 3600.0


def _is_idempotent(src: Path, dst: Path) -> bool:
    if not dst.exists():
        return False
    s = src.stat()
    d = dst.stat()
    gap = abs(s.st_mtime - d.st_mtime)
    return s.st_size == d.st_size and (
        gap <= _MTIME_SLACK_S or abs(gap - _DST_SHIFT_S) <= _MTIME_SLACK_S
    )


def remove_stale_tmps(dest_dir: Path) -> None:
    """Delete the part-copied files that a killed run left in ``dest_dir``.

    Only a file named as `copy_one` names one and untouched for a day, so
    another run's copy in progress stays. A failure is logged and the run goes
    on, as a leftover does no harm but take space.
    """
    cutoff = time.time() - _TMP_STALE_S
    try:
        names = [n for n in os.listdir(dest_dir) if _TMP_NAME.fullmatch(n)]
    except FileNotFoundError:
        return  # a first run makes the folder later
    except OSError as exc:
        logger.warning("cannot look for old part-copied files: %s", exc)
        return
    for name in names:
        tmp = dest_dir / name
        try:
            st = tmp.lstat()
            # The change time too: a finished tmp has its source's old
            # modification time for a moment before it is renamed.
            if stat.S_ISREG(st.st_mode) and max(st.st_mtime, st.st_ctime) < cutoff:
                tmp.unlink()
        except OSError as exc:
            logger.warning("cannot remove an old part-copied file: %s", exc)


@contextlib.contextmanager
def _failure_names(path: Path) -> Iterator[None]:
    """Turn an OSError inside into a CopyExecutionError naming ``path``."""
    try:
        yield
    except OSError as exc:
        raise CopyExecutionError(f"copy failed: {exc}", path=path) from exc


def _chunked_copy(src: Path, tmp: Path, total: int, progress: Callable[[int, int], None]) -> None:
    done = 0
    ticked_done = False
    with _failure_names(src):
        fin = src.open("rb")
    with fin, tmp.open("wb") as fout:
        while True:
            with _failure_names(src):
                chunk = fin.read(_CHUNK)
            if not chunk:
                break
            fout.write(chunk)
            done += len(chunk)
            ticked_done = ticked_done or done == total
            progress(done, total)
        if not ticked_done:
            # An empty file, or one whose size changed since it was measured.
            progress(done, done)
        # FP27 B1: fsync the tmp's bytes to disk BEFORE the implicit
        # close (which is itself before os.replace at the caller).
        # Without this, a power cut within the kernel writeback window
        # (~30s default `dirty_expire_centisecs`) after os.replace
        # returned leaves dst pointing at an inode whose bytes never
        # reached the platter → zero-byte / truncated dst on reboot.
        fout.flush()
        fsync_file(fout.fileno())
    # Preserve mtime + permissions like shutil.copy2.
    shutil.copystat(src, tmp)


def copy_one(
    src: Path,
    dst: Path,
    *,
    short_name: str,
    role: Literal["winner", "bios"],
    progress: Callable[[int, int], None] | None = None,
) -> CopyOutcome:
    """Atomically copy `src` to `dst`; idempotent on size+mtime; chunked progress."""
    if _is_idempotent(src, dst):
        return CopyOutcome(
            short_name=short_name,
            role=role,
            status=CopyOutcomeStatus.SKIPPED_IDEMPOTENT,
            src=src,
            dst=dst,
            bytes=0,
        )

    dst.parent.mkdir(parents=True, exist_ok=True)
    # FP21-G: source can disappear between an upstream existence check
    # and this ``stat`` (TOCTOU). Return the SKIPPED variant instead of
    # raising ``FileNotFoundError`` — the runner already has typed
    # handling for "missing source"; "failed mid-copy" was the wrong
    # bucket for this case.
    try:
        total = src.stat().st_size
    except FileNotFoundError:
        return CopyOutcome(
            short_name=short_name,
            role=role,
            status=CopyOutcomeStatus.SKIPPED_MISSING_SOURCE,
            src=src,
            dst=dst,
            bytes=0,
        )
    # try/finally over try/except so KeyboardInterrupt, MemoryError, and any
    # other BaseException also trigger tmp cleanup. An OSError is wrapped into
    # CopyExecutionError; everything else propagates with the .tmp gone.
    # A unique name beside dst, so two runs into one folder cannot share a
    # tmp file, and os.replace stays on one filesystem (mame-curator-1230).
    fd, tmp_name = tempfile.mkstemp(dir=dst.parent, prefix=dst.name + ".", suffix=".tmp")
    os.close(fd)
    tmp = Path(tmp_name)
    completed = False
    try:
        # A read failure names the source (`_chunked_copy`); any other is the
        # destination's.
        with _failure_names(dst):
            # FP27 B1: both write paths now funnel through `_chunked_copy`
            # so the fsync-before-close + parent-dir fsync sequence covers
            # the no-progress branch too. The progress callback collapses
            # to a no-op for the no-progress case.
            _chunked_copy(
                src,
                tmp,
                total,
                progress if progress is not None else lambda _done, _total: None,
            )
            replace_retrying(tmp, dst)
            # FP27 B1: fsync the parent dir so the rename hits the
            # journal — same protocol as `mame_curator._atomic`.
            fsync_parent_dir(dst)
            completed = True
    finally:
        if not completed:
            with contextlib.suppress(OSError):
                tmp.unlink(missing_ok=True)

    return CopyOutcome(
        short_name=short_name,
        role=role,
        status=CopyOutcomeStatus.SUCCEEDED,
        src=src,
        dst=dst,
        bytes=total,
    )
