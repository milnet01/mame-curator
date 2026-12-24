"""Ctrl-C during `mame-curator copy` (mame-curator-1300)."""

from __future__ import annotations

import contextlib
import os
import signal
from collections.abc import Iterator
from types import FrameType

from mame_curator.copy import CopyController

_NOTICE = b"\nstopping after the current file; press Ctrl-C again to stop at once\n"


@contextlib.contextmanager
def cancel_on_ctrl_c(controller: CopyController) -> Iterator[None]:
    """While inside, the first Ctrl-C cancels the copy; the next one interrupts."""

    def stop(_signum: int, _frame: FrameType | None) -> None:
        signal.signal(signal.SIGINT, previous)
        controller.cancel()
        with contextlib.suppress(OSError):  # no usable stderr
            # Not a Console: the signal can land in the middle of one of its writes.
            os.write(2, _NOTICE)

    previous = signal.signal(signal.SIGINT, stop)
    try:
        yield
    finally:
        signal.signal(signal.SIGINT, previous)
