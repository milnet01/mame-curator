"""mame-curator-1300 — the retry button asks a source past its cached "no picture"."""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from tests.media.test_mame_curator_1300_look_again import _Upstream


@pytest.mark.parametrize("configured_media_sources", [["arcadeDB"]], indirect=True)
def test_the_retry_button_asks_the_source_again(client: Any) -> None:
    upstream = _Upstream()
    client.app.state.media_client = httpx.AsyncClient(transport=httpx.MockTransport(upstream))
    assert client.get("/media/pacman/boxart").status_code == 404
    upstream.has_art = True

    reply = client.post("/api/media/pacman/retry")

    assert reply.json() == {"short_name": "pacman", "found": True}
