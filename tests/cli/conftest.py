"""Shared by the CLI tests."""

from __future__ import annotations

import pytest

from mame_curator.cli.commands import _free_port


@pytest.fixture(autouse=True)
def _every_port_is_free(monkeypatch: pytest.MonkeyPatch) -> None:
    """Tests that expect port 8080 pass on a machine where it is taken.

    `test_mame_curator_1293_free_port.py` puts the real check back.
    """
    monkeypatch.setattr(_free_port, "port_is_taken", lambda host, port: False)
