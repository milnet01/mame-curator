"""mame-curator-1262: the setup check names the MAME version that wrote the
listxml, so a mismatch with the DAT is easy to spot (ADR-0003).
"""

from __future__ import annotations

from typing import Any


def test_the_setup_check_names_the_listxml_build(client: Any) -> None:
    reply = client.get("/api/setup/check")
    assert reply.status_code == 200, reply.text
    assert reply.json()["listxml_build"] == "0.284 (mame0284)"


def test_the_build_survives_a_settings_save(client: Any) -> None:
    assert client.patch("/api/config", json={"ui": {"theme": "light"}}).status_code == 200
    assert client.get("/api/setup/check").json()["listxml_build"] == "0.284 (mame0284)"
