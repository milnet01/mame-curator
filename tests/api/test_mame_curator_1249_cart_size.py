"""mame-curator-1249 (CR-08-4): the cart check also says the cart's size.

User decision 2026-11-16: the bottom bar shows the chosen games' total
size. The size of a game is the same figure ``GET /api/games`` sums.
"""

from __future__ import annotations

from typing import Any


def test_the_cart_check_sums_the_games_that_exist(client: Any) -> None:
    sizes = client.app.state.world.bytes_by_machine
    resp = client.post(
        "/api/games/validate",
        json={"short_names": ["pacman", "definitely_not_a_real_game", "pacmanf"]},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["total_bytes"] == sizes["pacman"] + sizes["pacmanf"]
    assert resp.json()["total_bytes"] > 0


def test_a_game_listed_twice_counts_once(client: Any) -> None:
    sizes = client.app.state.world.bytes_by_machine
    resp = client.post("/api/games/validate", json={"short_names": ["pacman", "pacman"]})
    assert resp.json()["total_bytes"] == sizes["pacman"]
