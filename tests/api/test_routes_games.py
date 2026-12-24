"""R01–R07 shape tests + L04 / L05 / L06 behavioral tests.

Per ``docs/specs/P04-http-api.md`` § Routes (Games + metadata) and § Tests.

Until Step 4 lands ``create_app``, every test fails at fixture-setup with
``NotImplementedError``. Step 4 makes them green by wiring the handlers.
"""

from __future__ import annotations

from typing import Any

# ---- Per-route shape tests (R01–R07) ----------------------------------------


def test_route_r01_shape_games_listing(client: Any) -> None:
    """R01 GET /api/games → GamesPage."""
    response = client.get("/api/games")
    assert response.status_code == 200
    body = response.json()
    for key in ("items", "page", "page_size", "total"):
        assert key in body, f"GamesPage missing field {key!r}"
    assert isinstance(body["items"], list)


def test_route_r02_shape_game_detail(client: Any) -> None:
    """R02 GET /api/games/{name} → GameDetail; 404 for unknown name."""
    response = client.get("/api/games/pacman")
    assert response.status_code == 200
    body = response.json()
    for key in (
        "short_name",
        "machine",
        "category",
        "languages",
        "bestgames_tier",
        "mature",
        "chd_required",
        "badges",
        "override",
        "parent",
    ):
        assert key in body, f"GameDetail missing field {key!r}"
    assert body["short_name"] == "pacman"

    not_found = client.get("/api/games/no_such_machine")
    assert not_found.status_code == 404
    assert not_found.json()["code"] == "game_not_found"


def test_route_r03_shape_alternatives(client: Any) -> None:
    """R03 GET /api/games/{name}/alternatives → Alternatives."""
    response = client.get("/api/games/pacman/alternatives")
    assert response.status_code == 200
    assert "items" in response.json()


def test_route_r04_shape_explanation(client: Any) -> None:
    """R04 GET /api/games/{name}/explanation → Explanation."""
    response = client.get("/api/games/pacman/explanation")
    assert response.status_code == 200
    body = response.json()
    for key in ("short_name", "parent", "candidates", "hits"):
        assert key in body


def test_route_r05_shape_notes_get(client: Any) -> None:
    """R05 GET /api/games/{name}/notes → Notes (empty string default)."""
    response = client.get("/api/games/pacman/notes")
    assert response.status_code == 200
    assert "notes" in response.json()


def test_route_r06_shape_notes_put(client: Any) -> None:
    """R06 PUT /api/games/{name}/notes → Notes."""
    response = client.put("/api/games/pacman/notes", json={"notes": "Best with arcade stick"})
    assert response.status_code == 200
    assert response.json()["notes"] == "Best with arcade stick"


def test_route_r07_shape_stats(client: Any) -> None:
    """R07 GET /api/stats → Stats."""
    response = client.get("/api/stats")
    assert response.status_code == 200
    body = response.json()
    for key in ("by_genre", "by_decade", "by_publisher", "by_driver_status", "total_bytes"):
        assert key in body


# ---- Behavioral tests -------------------------------------------------------


def test_notes_round_trip(client: Any) -> None:
    """L04 — PUT then GET returns the same body across world swap."""
    written = client.put("/api/games/pacman/notes", json={"notes": "test note"})
    assert written.status_code == 200

    read = client.get("/api/games/pacman/notes")
    assert read.status_code == 200
    assert read.json()["notes"] == "test note"

    # The PUT triggers a world swap (per spec § Re-computation triggers).
    # A subsequent GET on a different game should NOT carry over the value.
    other = client.get("/api/games/neogeo/notes")
    assert other.status_code == 200
    assert other.json()["notes"] == ""


def _listed(client: Any, **params: Any) -> list[str]:
    """The short names GET /api/games lists for ``params``, in order."""
    response = client.get("/api/games", params={"page_size": 500, **params})
    assert response.status_code == 200, response.text
    return [item["short_name"] for item in response.json()["items"]]


def test_explanation_returns_chain(two_game_client: Any) -> None:
    """L05 — explanation for a contested-group winner returns the tiebreaker chain;
    a solo winner returns hits=().
    """
    contested = two_game_client.get("/api/games/pacman/explanation")
    assert contested.status_code == 200
    body = contested.json()
    assert isinstance(body["hits"], list)
    # Spec: parent/clone group with 2+ candidates produces non-empty hits.
    # The mini DAT has pacman + pacmanf as a contested pair.
    assert len(body["hits"]) >= 1, "expected tiebreaker hits for contested group"

    solo = two_game_client.get("/api/games/sheriff/explanation")
    assert solo.status_code == 200, solo.text
    assert solo.json()["candidates"] == ["sheriff"]
    assert solo.json()["hits"] == []


def test_explanation_leaves_out_versions_the_filters_dropped(client: Any) -> None:
    """mame-curator-1273 (RC30-05-1): the explanation reads filter/spec's
    `contested_groups`, so a clone Phase A dropped is no candidate.

    drop_year_after 1980 drops pacmanf (1981), leaving pacman alone in its
    family: one candidate and no tiebreaker hits.
    """
    filters = client.get("/api/config").json()["filters"]
    saved = client.patch("/api/config", json={"filters": {**filters, "drop_year_after": 1980}})
    assert saved.status_code == 200, saved.text
    body = client.get("/api/games/pacman/explanation").json()
    assert body["candidates"] == ["pacman"]
    assert body["hits"] == []


def test_stats_aggregations(two_game_client: Any) -> None:
    """L06 — counts by genre / decade / publisher / driver-status match
    a hand count of the two listed games, pacman and sheriff.
    """
    response = two_game_client.get("/api/stats")
    assert response.status_code == 200
    assert response.json() == {
        "by_genre": {"Maze / Collect": 1, "": 1},
        "by_decade": {"1980s": 1, "1970s": 1},
        "by_publisher": {"Namco": 1, "Nintendo": 1},
        "by_driver_status": {"unknown": 1, "good": 1},
        "total_bytes": 4096 + 8192,
    }


def test_cloneof_map_collapses_winners(client: Any) -> None:
    """Regression for FP23: non-empty cloneof_map ⇒ winners < machines.

    The api_listxml fixture (tests/api/fixtures/api_listxml.xml) maps
    pacmanf → pacman as a clone-of relationship. With the cloneof_map
    populated, the runner groups pacmanf under pacman; pick_winner
    picks one of them, so only pacman is listed.

    If this test ever fails, the picker-collapse path has regressed —
    most likely paths.listxml is null again (the FP23 symptom), or
    parse_listxml_cloneof returns empty, or state.py drops
    cloneof_map on the floor between parser and FilterContext.
    Diagnose by checking /api/setup/check (P15 § B2 adds
    cloneof_map_size to the response).
    """
    assert _listed(client) == ["pacman"], "cloneof_map likely empty (regression of FP23)"


def test_total_bytes_matches_filtered_sum(two_game_client: Any) -> None:
    """P15 § 4.3.2: GamesPage.total_bytes equals sum of ROM bytes
    over the filtered slice (not the page slice).

    With two games listed, /api/games?page_size=1 returns one card on
    page 1 of 2, but total_bytes covers both: the bottom-bar reads the
    same regardless of pagination.
    """
    paged = two_game_client.get("/api/games", params={"page_size": 1}).json()
    assert [item["short_name"] for item in paged["items"]] == ["pacman"]
    assert paged["total_bytes"] == 4096 + 8192
    narrowed = two_game_client.get("/api/games", params={"year_max": 1979}).json()
    assert narrowed["total_bytes"] == 8192


def test_fp21_j_launch_returns_typed_retroarch_not_configured(client: Any) -> None:
    """FP21-J: ``POST /api/games/{name}/launch`` with no RetroArch paths
    returns the typed envelope ``code='retroarch_not_configured'`` (422),
    NOT a bare ``HTTPException`` whose ``code`` field is empty.

    The fixture config has no ``paths.retroarch`` / ``paths.retroarch_core``
    set, so this route hits the typed-error branch by default.
    """
    resp = client.post("/api/games/pacman/launch")
    assert resp.status_code == 422
    body = resp.json()
    assert body["code"] == "retroarch_not_configured", f"expected typed code, got {body!r}"
    # `detail` carries human-readable copy; toastApiError will swap it
    # for `strings.errors.byCode.retroarch_not_configured`.
    assert "RetroArch" in body["detail"]


def test_fp21_j_launch_returns_typed_game_not_found_for_unknown(client: Any) -> None:
    """FP21-J: unknown short name still routes through GameNotFoundError
    (404). Confirms the typed error path is unbroken by the J refactor.
    """
    resp = client.post("/api/games/no_such_machine/launch")
    assert resp.status_code == 404
    assert resp.json()["code"] == "game_not_found"


# DS04 T3.3 + R1a: deleted `test_no_listxml_self_parents_every_machine`.
# The function body was a pure `pytest.skip(...)` and its rationale
# pointed at a line in `tests/filter/test_runner.py` that did not pin
# the contract it claimed (line 156 is `test_override_target_must_be_
# same_parent_clone_group`, populated cloneof_map only). The actual
# inverse coverage — "non-empty cloneof_map ⇒ winners < machines" —
# lives directly above this comment at `test_cloneof_map_collapses_
# winners`, which exercises the FP23 regression invariant. A
# regression that empties cloneof_map (the no-listxml symptom) makes
# that test fail because pacmanf would be listed too.


def test_validate_round_trip(client: Any) -> None:
    """P15 § 5.1: POST /api/games/validate splits names into
    {existing, missing} against world.machines.

    Set-lookup; no pagination, no filter chain. Used pre-Copy to
    drop orphaned cart items after a DAT swap.
    """
    resp = client.post(
        "/api/games/validate",
        json={"short_names": ["pacman", "definitely_not_a_real_game", "pacmanf"]},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert sorted(body["existing"]) == ["pacman", "pacmanf"]
    assert body["missing"] == ["definitely_not_a_real_game"]


def test_validate_empty_input_returns_empty_pair(client: Any) -> None:
    """Empty cart pre-Copy is a valid case (user clicked Copy after
    Clear all without re-adding); endpoint returns {[], []}."""
    resp = client.post("/api/games/validate", json={"short_names": []})
    assert resp.status_code == 200
    assert resp.json() == {"existing": [], "missing": [], "total_bytes": 0}


def test_validate_rejects_oversized_list(client: Any) -> None:
    """FP24-F: ValidateRequest.short_names must be bounded so a
    user-controlled list can't exhaust server memory.

    The cap (10,000) is well above the cart MAX_CART_SIZE (10,000)
    and below any plausible legit usage; one extra item should hit
    422.
    """
    payload = {"short_names": [f"x{i}" for i in range(10_001)]}
    resp = client.post("/api/games/validate", json=payload)
    assert resp.status_code == 422


def test_validate_rejects_oversized_item(client: Any) -> None:
    """FP24-F: per-item cap rejects pathological-length names.

    Real shortnames are <= 24 chars; 64 leaves a comfortable margin
    while pinning the upper bound.
    """
    payload = {"short_names": ["a" * 65]}
    resp = client.post("/api/games/validate", json=payload)
    assert resp.status_code == 422


# ---- P14 — review_state per-request filter (chunk 5) ------------------------


def test_review_state_query_param_pending_excludes_marked(two_game_client: Any) -> None:
    """INV-10 — ?review_state=pending excludes any game in the sparse state map."""
    two_game_client.post("/api/state", json={"short_name": "pacman", "state": "reviewed"})
    assert _listed(two_game_client, review_state="pending") == ["sheriff"]


def test_review_state_query_param_filters_to_marked(two_game_client: Any) -> None:
    """INV-10 — ?review_state=reviewed returns only games with that state."""
    two_game_client.post("/api/state", json={"short_name": "pacman", "state": "reviewed"})
    assert _listed(two_game_client, review_state="reviewed") == ["pacman"]


def test_review_state_query_param_all_is_default(two_game_client: Any) -> None:
    """?review_state=all (the default) lists marked and unmarked games alike."""
    two_game_client.post("/api/state", json={"short_name": "pacman", "state": "reviewed"})
    assert _listed(two_game_client) == ["pacman", "sheriff"]
    assert _listed(two_game_client, review_state="all") == ["pacman", "sheriff"]


def test_review_state_query_param_invalid_value_returns_422(client: Any) -> None:
    """INV-10 — Pydantic enum rejects unknown values."""
    response = client.get("/api/games?review_state=approved")
    assert response.status_code == 422


def test_review_state_per_request_filter_composes_with_other_filters(
    two_game_client: Any,
) -> None:
    """The review-state and year filters both apply: a game must pass each."""
    two_game_client.post("/api/state", json={"short_name": "pacman", "state": "reviewed"})
    assert _listed(two_game_client, review_state="reviewed", year_min=1980) == ["pacman"]
    assert _listed(two_game_client, review_state="reviewed", year_max=1979) == []


def test_after_starts_behind_a_game_marked_since(two_game_client: Any) -> None:
    """mame-curator-1304 — marking the games held must not make a page pass one over."""
    two_game_client.post("/api/state", json={"short_name": "pacman", "state": "reviewed"})
    second: dict[str, Any] = {"review_state": "pending", "page": 2, "page_size": 1}
    # By number, the marked game's place is taken and sheriff is passed over.
    assert _listed(two_game_client, **second) == []
    assert _listed(two_game_client, after="pacman", **second) == ["sheriff"]
    # A name the list does not hold leaves the number to decide.
    assert _listed(two_game_client, after="gone", page=2, page_size=1) == ["sheriff"]
