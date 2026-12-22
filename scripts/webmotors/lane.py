"""Especificação de lanes Car Hunter (input de negócio)."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Union

ScheduleValue = Union[str, list[str]]

from .defaults import ATTRIBUTE_ALIASES, SP_CITY_SLUG, SP_GEO, SP_STATE_LABEL, SP_STATE_SLUG
from .search_url import SearchFilters, filters_from_dict, filters_to_dict


@dataclass
class LaneSpec:
    id: str
    name: str
    group: str
    filters: SearchFilters
    max_pages: int = 3
    price_target: int | None = None
    enabled: bool = True
    notes: str | None = None

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        filters_data = filters_to_dict(self.filters)
        if self.filters.attributes:
            joined = set(self.filters.attributes)
            if joined == set(ATTRIBUTE_ALIASES["agenda_ou_concessionaria"]):
                filters_data["attributes"] = ["agenda_ou_concessionaria"]
            elif joined == set(ATTRIBUTE_ALIASES["concessionaria"]):
                filters_data["attributes"] = ["concessionaria"]
            elif joined == set(ATTRIBUTE_ALIASES["agenda"]):
                filters_data["attributes"] = ["agenda"]
        data["filters"] = filters_data
        return data


FULL_SCHEDULE_NAMES = frozenset({"daily", "full", "all"})


@dataclass
class LanesFile:
    lanes: list[LaneSpec]
    schedules: dict[str, ScheduleValue] = field(default_factory=dict)


def resolve_attributes(raw: list[str] | None) -> tuple[str, ...]:
    if not raw:
        return ()
    resolved: list[str] = []
    for item in raw:
        key = item.strip()
        if key in ATTRIBUTE_ALIASES:
            resolved.extend(ATTRIBUTE_ALIASES[key])
        elif key:
            resolved.append(key)
    return tuple(resolved)


def lane_from_dict(data: dict[str, Any]) -> LaneSpec:
    filters_data = dict(data.get("filters") or {})
    filters = filters_from_dict(filters_data)
    if "attributes" in filters_data:
        filters.attributes = resolve_attributes(filters_data["attributes"])

    return LaneSpec(
        id=str(data["id"]),
        name=str(data.get("name") or data["id"]),
        group=str(data.get("group") or "?"),
        filters=filters,
        max_pages=int(data.get("max_pages", 3)),
        price_target=data.get("price_target"),
        enabled=bool(data.get("enabled", True)),
        notes=data.get("notes"),
    )


def load_lanes_file(path: Path | str) -> LanesFile:
    path = Path(path)
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, list):
        lanes = [lane_from_dict(item) for item in raw]
        return LanesFile(lanes=lanes)
    lanes = [lane_from_dict(item) for item in raw.get("lanes", [])]
    schedules = raw.get("schedules") or {}
    return LanesFile(lanes=lanes, schedules=schedules)


def get_lane(lanes_file: LanesFile, lane_id: str) -> LaneSpec:
    for lane in lanes_file.lanes:
        if lane.id == lane_id:
            return lane
    raise KeyError(f"Lane não encontrada: {lane_id}")


def get_enabled_lanes(lanes_file: LanesFile) -> list[LaneSpec]:
    return [lane for lane in lanes_file.lanes if lane.enabled]


def _schedule_is_full(value: ScheduleValue | None) -> bool:
    return value == "all" or value == "*"


def resolve_schedule(lanes_file: LanesFile, schedule_name: str) -> list[LaneSpec]:
    if schedule_name in FULL_SCHEDULE_NAMES:
        return get_enabled_lanes(lanes_file)

    value = lanes_file.schedules.get(schedule_name)
    if value is None:
        raise KeyError(f"Schedule não encontrado: {schedule_name}")
    if _schedule_is_full(value):
        return get_enabled_lanes(lanes_file)
    if isinstance(value, list):
        return [get_lane(lanes_file, lane_id) for lane_id in value]
    raise KeyError(f"Schedule inválido: {schedule_name}")


def default_sp_filters(**overrides: Any) -> SearchFilters:
    base = {
        "state_slug": SP_STATE_SLUG,
        "city_slug": SP_CITY_SLUG,
        "state_label": SP_STATE_LABEL,
        "geo": SP_GEO,
        "transmission": "automatic",
        "sellers": ["pf", "loja", "concessionaria"],
    }
    base.update(overrides)
    f = filters_from_dict(base)
    if "attributes" in overrides:
        f.attributes = resolve_attributes(overrides["attributes"])
    return f
