"""mame-curator-1251 — the frontend's value lists match the server's.

`tools/check_api_types_sync.py` compares interface field names only, so a
value the server adds to one of these lists would reach the frontend's
`z.enum` as `response_shape_invalid`. Each pair here is one list written
twice, in Python and in `frontend/src/api/schemas*.ts`. RR-04-4 named the
copy job's event names; the rest are the same shape.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from enum import StrEnum
from pathlib import Path
from typing import Any, get_args

import pytest

from mame_curator.api.schemas import UiConfig
from mame_curator.api.schemas_copy import JobEvent, JobState
from mame_curator.api.schemas_games import Badge
from mame_curator.api.themes import COLOR_NAMES, ThemeFile
from mame_curator.copy.types import AppendDecisionKind, ConflictStrategy, CopyReportStatus
from mame_curator.filter.review_state import ReviewStateValue
from mame_curator.media.sources import Kind
from mame_curator.parser.models import DriverStatus

_FRONTEND_API = Path(__file__).resolve().parents[2] / "frontend" / "src" / "api"
SCHEMAS_TS = "\n".join(
    path.read_text(encoding="utf-8") for path in sorted(_FRONTEND_API.glob("schemas*.ts"))
)


def _field(model: Any, name: str) -> tuple[Any, ...]:
    return get_args(model.model_fields[name].annotation)


def _values(source: Any) -> set[str]:
    if isinstance(source, type) and issubclass(source, StrEnum):
        return {member.value for member in source}
    values: Iterable[Any] = source if isinstance(source, tuple) else get_args(source)
    return set(values)


PAIRS: dict[str, Any] = {
    "JobEventNameSchema": _field(JobEvent, "event"),
    "JobStateSchema": JobState,
    "ThemeNameSchema": _field(UiConfig, "theme"),
    "ThemeBaseSchema": _field(ThemeFile, "base"),
    "ThemeColorSchema": COLOR_NAMES,
    "LayoutNameSchema": _field(UiConfig, "layout"),
    "SortKeySchema": _field(UiConfig, "default_sort"),
    "CartClearOnCopySchema": _field(UiConfig, "cart_clear_on_copy"),
    "BadgeSchema": Badge,
    "ReviewStateValueSchema": ReviewStateValue,
    "DriverStatusSchema": DriverStatus,
    "MediaKindSchema": Kind,
    "ConflictStrategySchema": ConflictStrategy,
    "AppendDecisionKindSchema": AppendDecisionKind,
    "CopyReportStatusSchema": CopyReportStatus,
}


def _ts_enum(name: str) -> set[str]:
    found = re.search(rf"export const {name} = z\.enum\(\[(.*?)\]\)", SCHEMAS_TS, re.DOTALL)
    assert found, f"{name} is not a z.enum in schemas*.ts"
    return set(re.findall(r'"([^"]+)"', found.group(1)))


@pytest.mark.parametrize("schema", sorted(PAIRS))
def test_the_frontend_list_matches_the_server(schema: str) -> None:
    assert _ts_enum(schema) == _values(PAIRS[schema])


def test_every_frontend_enum_is_compared() -> None:
    enums = set(re.findall(r"export const (\w+) = z\.enum\(", SCHEMAS_TS))
    assert enums == set(PAIRS)
