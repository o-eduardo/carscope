"""Serviço de busca Webmotors com paginação e output padronizado."""

from __future__ import annotations

import time
import uuid
from copy import deepcopy
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

import requests

from .client import SEARCH_CAR_URL, create_webmotors_session, extract_vehicle_list, fetch_json, load_cookie
from .lane import LaneSpec
from .normalize import VehicleListing, normalize_listing
from .search_url import SearchFilters, build_frontend_url, build_search_request


@dataclass
class SearchResult:
    meta: dict[str, Any]
    vehicles: list[VehicleListing] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "meta": self.meta,
            "vehicles": [v.to_dict() for v in self.vehicles],
            "errors": self.errors,
        }


@dataclass
class AggregatedResult:
    meta: dict[str, Any]
    lanes: list[SearchResult] = field(default_factory=list)
    vehicles: list[VehicleListing] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "meta": self.meta,
            "lanes": [lane.to_dict() for lane in self.lanes],
            "vehicles": [v.to_dict() for v in self.vehicles],
        }


def _now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def _page_total(data: dict[str, Any]) -> int | None:
    pagination = data.get("Pagination") or {}
    total = pagination.get("PageTotal")
    if total is not None:
        try:
            return int(total)
        except (TypeError, ValueError):
            pass
    return None


def fetch_page(
    filters: SearchFilters,
    *,
    page: int = 1,
    session: requests.Session | None = None,
    token: str | None = None,
    cookie: str | None = None,
    delay_ms: int = 0,
) -> tuple[int, dict[str, Any] | None, float]:
    """Uma página bruta da API (para ferramentas de diagnóstico)."""
    owns_session = session is None
    if session is None:
        session = create_webmotors_session()
    cookie = cookie if cookie is not None else load_cookie()

    page_filters = deepcopy(filters)
    page_filters.page = page
    _, params = build_search_request(page_filters)
    referer = build_frontend_url(page_filters).split("?")[0]

    try:
        status, data, elapsed, _ = fetch_json(
            session,
            SEARCH_CAR_URL,
            params,
            token=token,
            cookie=cookie,
            referer=referer,
            delay_ms=delay_ms,
        )
        if data is None or not isinstance(data, dict):
            return status, None, elapsed
        return status, data, elapsed
    finally:
        if owns_session:
            session.close()


def search(
    filters: SearchFilters,
    *,
    max_pages: int = 1,
    session: requests.Session | None = None,
    token: str | None = None,
    cookie: str | None = None,
    delay_ms: int = 500,
    lane_id: str | None = None,
    lane_name: str | None = None,
) -> SearchResult:
    owns_session = session is None
    if session is None:
        session = create_webmotors_session()

    cookie = cookie if cookie is not None else load_cookie()
    errors: list[str] = []
    vehicles: list[VehicleListing] = []
    seen_ids: set[int] = set()

    start = time.perf_counter()
    frontend_url = build_frontend_url(filters)
    total_reported: int | None = None
    pages_fetched = 0
    page_total: int | None = None

    try:
        for page in range(1, max_pages + 1):
            page_filters = deepcopy(filters)
            page_filters.page = page
            _, params = build_search_request(page_filters)
            referer = build_frontend_url(page_filters).split("?")[0]

            status, data, _, err_detail = fetch_json(
                session,
                SEARCH_CAR_URL,
                params,
                token=token,
                cookie=cookie,
                referer=referer,
                delay_ms=delay_ms if page > 1 else 0,
            )
            pages_fetched = page

            if status != 200 or data is None:
                detail = f" — {err_detail[:180]}" if err_detail else ""
                errors.append(f"HTTP {status} na página {page}{detail}")
                break

            if total_reported is None:
                try:
                    total_reported = int(data.get("Count", 0))
                except (TypeError, ValueError):
                    total_reported = None

            page_total = _page_total(data)
            items = extract_vehicle_list(data)
            if not items:
                break

            for item in items:
                listing = normalize_listing(item, lane_id=lane_id)
                if not listing or listing.id in seen_ids:
                    continue
                seen_ids.add(listing.id)
                vehicles.append(listing)

            if page_total is not None and page >= page_total:
                break
    finally:
        if owns_session:
            session.close()

    duration_ms = round((time.perf_counter() - start) * 1000)
    meta = {
        "lane_id": lane_id,
        "lane_name": lane_name,
        "searched_at": _now_iso(),
        "frontend_url": frontend_url,
        "pages_fetched": pages_fetched,
        "total_reported": total_reported,
        "total_returned": len(vehicles),
        "duration_ms": duration_ms,
    }
    return SearchResult(meta=meta, vehicles=vehicles, errors=errors)


def search_lane(
    lane: LaneSpec,
    *,
    max_pages: int | None = None,
    session: requests.Session | None = None,
    token: str | None = None,
    cookie: str | None = None,
    delay_ms: int = 500,
) -> SearchResult:
    return search(
        lane.filters,
        max_pages=max_pages if max_pages is not None else lane.max_pages,
        session=session,
        token=token,
        cookie=cookie,
        delay_ms=delay_ms,
        lane_id=lane.id,
        lane_name=lane.name,
    )


def _merge_vehicles(existing: dict[int, VehicleListing], incoming: list[VehicleListing]) -> None:
    for vehicle in incoming:
        current = existing.get(vehicle.id)
        if current is None:
            existing[vehicle.id] = vehicle
            continue
        merged_ids = list(dict.fromkeys([*current.lane_ids, *vehicle.lane_ids]))
        current.lane_ids = merged_ids
        current.lane_id = current.lane_id or vehicle.lane_id


def search_lanes(
    lanes: list[LaneSpec],
    *,
    max_pages: int | None = None,
    token: str | None = None,
    cookie: str | None = None,
    delay_ms: int = 500,
    progress_cb: Any | None = None,
) -> AggregatedResult:
    cookie = cookie if cookie is not None else load_cookie()
    lane_results: list[SearchResult] = []
    merged: dict[int, VehicleListing] = {}
    start = time.perf_counter()
    total = len(lanes)

    with create_webmotors_session() as session:
        for index, lane in enumerate(lanes, start=1):
            if progress_cb:
                progress_cb(
                    {
                        "phase": "search",
                        "lane": lane.id,
                        "lane_name": lane.name,
                        "i": index,
                        "n": total,
                        "message": f"Buscando {lane.id} ({index}/{total})",
                    }
                )
            result = search_lane(
                lane,
                max_pages=max_pages,
                session=session,
                token=token,
                cookie=cookie,
                delay_ms=delay_ms,
            )
            lane_results.append(result)
            _merge_vehicles(merged, result.vehicles)
            if progress_cb:
                progress_cb(
                    {
                        "phase": "search_done",
                        "lane": lane.id,
                        "lane_name": lane.name,
                        "i": index,
                        "n": total,
                        "returned": result.meta.get("total_returned", 0),
                        "message": (
                            f"{lane.id}: {result.meta.get('total_returned', 0)} veículo(s)"
                        ),
                    }
                )

    duration_ms = round((time.perf_counter() - start) * 1000)
    meta = {
        "run_id": str(uuid.uuid4()),
        "searched_at": _now_iso(),
        "lanes_run": len(lanes),
        "total_vehicles": len(merged),
        "duration_ms": duration_ms,
    }
    return AggregatedResult(meta=meta, lanes=lane_results, vehicles=list(merged.values()))
