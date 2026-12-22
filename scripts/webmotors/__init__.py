"""Utilitários Python para APIs Webmotors."""

from .catalog import (
    compile_lanes_file,
    extract_lanes_block,
    load_catalog,
    load_catalog_from_doc,
    save_lanes_json,
    sync_doc_to_json,
)
from .lane import LaneSpec, LanesFile, load_lanes_file
from .normalize import VehicleListing, normalize_listing, vehicle_from_dict
from .report import (
    build_report_view,
    render_achados_report,
    render_view_as_markdown,
    verdicts_to_json,
    write_report,
)
from .import_contract import SCHEMA_VERSION, IMPORT_STATUSES, build_import_bundle
from .runner import run_car_hunter
from .search_service import AggregatedResult, SearchResult, search, search_lane, search_lanes
from .search_url import SearchFilters, build_frontend_url, build_search_request, filters_from_dict, filters_to_dict
from .triage import TriageVerdict, triage_aggregated, triage_from_search_json, triage_search_result, triage_vehicle

__all__ = [
    "AggregatedResult",
    "IMPORT_STATUSES",
    "LaneSpec",
    "LanesFile",
    "SCHEMA_VERSION",
    "SearchFilters",
    "SearchResult",
    "TriageVerdict",
    "VehicleListing",
    "build_frontend_url",
    "build_import_bundle",
    "build_report_view",
    "build_search_request",
    "compile_lanes_file",
    "extract_lanes_block",
    "filters_from_dict",
    "filters_to_dict",
    "load_catalog",
    "load_catalog_from_doc",
    "load_lanes_file",
    "normalize_listing",
    "render_achados_report",
    "render_view_as_markdown",
    "run_car_hunter",
    "save_lanes_json",
    "search",
    "search_lane",
    "search_lanes",
    "sync_doc_to_json",
    "triage_aggregated",
    "triage_from_search_json",
    "triage_search_result",
    "triage_vehicle",
    "vehicle_from_dict",
    "verdicts_to_json",
    "write_report",
]
