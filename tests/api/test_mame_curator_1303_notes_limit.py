"""mame-curator-1303 — the notes box says how much it holds, so its limit must
be the one the server enforces."""

import re
from pathlib import Path

from mame_curator.api.schemas_games import NOTE_MAX_CHARS

SCHEMAS_TS = Path(__file__).parents[2] / "frontend" / "src" / "api" / "schemas_games.ts"


def test_the_box_uses_the_servers_note_limit() -> None:
    declared = re.findall(
        r"^export const NOTE_MAX_CHARS = (\d+);$", SCHEMAS_TS.read_text(encoding="utf-8"), re.M
    )
    assert declared == [str(NOTE_MAX_CHARS)]
