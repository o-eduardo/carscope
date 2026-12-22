"""Orquestração reutilizável Car Hunter (CLI + launcher UI)."""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from datetime import datetime
from pathlib import Path
from typing import Any

from .catalog import load_catalog, sync_doc_to_json
from .client import load_cookie, load_token
from .lane import LaneSpec, get_enabled_lanes, get_lane, resolve_schedule
from .report import write_report
from .search_service import search_lane, search_lanes
from .triage import triage_aggregated, triage_search_result

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = Path(__file__).resolve().parents[1]
DEFAULT_DOC = ROOT / "docs" / "webmotors-car-hunter-lanes.md"
DEFAULT_LANES_FILE = SCRIPTS / "lanes.json"
DEFAULT_RESULTS = ROOT / "results"

ProgressCb = Callable[[dict[str, Any]], None]


def default_output_paths(date: datetime | None = None) -> tuple[Path, Path]:
    stamp = (date or datetime.now()).strftime("%Y%m%d")
    base = DEFAULT_RESULTS / f"achados-{stamp}"
    return base.with_suffix(".md"), base.with_suffix(".json")


def build_report_meta(
    *,
    lanes: list[LaneSpec],
    schedule: str | None = None,
    search_meta: dict[str, Any] | None = None,
    health: dict[str, Any] | None = None,
) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "date": datetime.now().strftime("%Y-%m-%d"),
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "lanes_run": len(lanes),
        "lanes_ids": [lane.id for lane in lanes],
    }
    if schedule:
        meta["schedule"] = schedule
    if search_meta:
        meta["search"] = search_meta
    if health:
        meta["health"] = health
    return meta


def _lane_health_entries(lane_results: list[Any]) -> list[dict[str, Any]]:
    """Por lane: quantos veículos voltaram e erros HTTP capturados na busca.

    `SearchResult.errors` já existia (ex.: "HTTP 401 na página 1"), mas nada
    além desta função lia o campo — falhas de auth/bloqueio ficavam invisíveis:
    o report só mostrava poucos/nenhum achado, indistinguível de "mercado seco".
    """
    entries: list[dict[str, Any]] = []
    for result in lane_results:
        result_meta = result.meta or {}
        entries.append(
            {
                "lane_id": result_meta.get("lane_id"),
                "lane_name": result_meta.get("lane_name"),
                "total_returned": result_meta.get("total_returned", 0),
                "total_reported": result_meta.get("total_reported"),
                "errors": list(result.errors or []),
            }
        )
    return entries


def _build_search_health(
    *,
    lanes_run: int,
    total_vehicles: int,
    lane_entries: list[dict[str, Any]],
) -> dict[str, Any]:
    """Heurística simples para detectar falha silenciosa de busca.

    Duas evidências independentes:
    1. Erro HTTP explícito em qualquer lane (auth expirada, bloqueio, 429...).
    2. Produtividade média muito abaixo do normal — só avaliado com lanes_run
       >= 5, pois lanes estreitas isoladas (ex. ACH-2014) legitimamente trazem
       poucos veículos e gerariam falso positivo.
    """
    lanes_with_errors = [e for e in lane_entries if e.get("errors")]
    avg_per_lane = round(total_vehicles / lanes_run, 2) if lanes_run else 0.0

    reasons: list[str] = []
    if lanes_with_errors:
        reasons.append(f"{len(lanes_with_errors)}/{lanes_run} lane(s) com erro HTTP na busca")
    if lanes_run >= 5 and avg_per_lane < 2:
        reasons.append(f"média de {avg_per_lane} veículo(s)/lane — muito abaixo do esperado")

    return {
        "status": "suspicious" if reasons else "ok",
        "avg_vehicles_per_lane": avg_per_lane,
        "lanes_with_errors": lanes_with_errors,
        "reasons": reasons,
    }


def resolve_lanes_for_run(
    catalog,
    *,
    schedule: str | None = None,
    lane: str | None = None,
    lanes: list[str] | None = None,
    all_enabled: bool = False,
) -> tuple[list[LaneSpec], str | None]:
    if lane:
        return [get_lane(catalog, lane)], None
    if lanes:
        return [get_lane(catalog, lane_id) for lane_id in lanes], None
    if all_enabled:
        return get_enabled_lanes(catalog), None
    if schedule:
        return resolve_schedule(catalog, schedule), schedule
    return resolve_schedule(catalog, "daily"), "daily"


def _emit(progress_cb: ProgressCb | None, event: dict[str, Any]) -> None:
    if progress_cb:
        progress_cb(event)


def run_car_hunter(
    *,
    schedule: str | None = "daily",
    lane: str | None = None,
    lanes: list[str] | None = None,
    all_enabled: bool = False,
    max_pages: int | None = None,
    include_rejected: int = 10,
    delay_ms: int = 500,
    sync: bool = True,
    doc: Path | None = None,
    lanes_file: Path | None = None,
    output: Path | None = None,
    json_path: Path | None = None,
    token: str | None = None,
    cookie: str | None = None,
    progress_cb: ProgressCb | None = None,
) -> dict[str, Any]:
    """Sync → busca → triagem → report. Retorna resumo com paths e contagens."""
    doc = doc or DEFAULT_DOC
    lanes_file = lanes_file or DEFAULT_LANES_FILE
    md_path, default_json = default_output_paths()
    output = output or md_path
    json_path = json_path if json_path is not None else default_json

    _emit(progress_cb, {"phase": "start", "message": "Iniciando Car Hunter"})

    if sync:
        _emit(progress_cb, {"phase": "sync", "message": "Sincronizando lanes do doc"})
        sync_doc_to_json(doc, lanes_file, check_only=False)

    catalog = load_catalog(lanes_file)
    selected, effective_schedule = resolve_lanes_for_run(
        catalog,
        schedule=schedule,
        lane=lane,
        lanes=lanes,
        all_enabled=all_enabled,
    )
    lanes_by_id = {item.id: item for item in catalog.lanes}

    _emit(
        progress_cb,
        {
            "phase": "lanes_ready",
            "message": f"{len(selected)} lane(s) — schedule {effective_schedule or schedule or 'custom'}",
            "lanes_ids": [item.id for item in selected],
            "n": len(selected),
        },
    )

    auth_token = load_token(required=False, cli_token=token)
    auth_cookie = cookie if cookie is not None else load_cookie()

    if len(selected) == 1:
        _emit(
            progress_cb,
            {
                "phase": "search",
                "lane": selected[0].id,
                "i": 1,
                "n": 1,
                "message": f"Buscando {selected[0].id}",
            },
        )
        search_result = search_lane(
            selected[0],
            max_pages=max_pages,
            token=auth_token,
            cookie=auth_cookie,
            delay_ms=delay_ms,
        )
        verdicts = triage_search_result(search_result, selected[0])
        search_meta = search_result.meta
        lane_entries = _lane_health_entries([search_result])
        total_vehicles = len(search_result.vehicles)
    else:
        aggregated = search_lanes(
            selected,
            max_pages=max_pages,
            token=auth_token,
            cookie=auth_cookie,
            delay_ms=delay_ms,
            progress_cb=progress_cb,
        )
        _emit(progress_cb, {"phase": "triage", "message": "Triando e deduplicando"})
        verdicts = triage_aggregated(aggregated, lanes_by_id)
        search_meta = aggregated.meta
        lane_entries = _lane_health_entries(aggregated.lanes)
        total_vehicles = len(aggregated.vehicles)

    health = _build_search_health(
        lanes_run=len(selected),
        total_vehicles=total_vehicles,
        lane_entries=lane_entries,
    )
    if health["status"] == "suspicious":
        _emit(
            progress_cb,
            {
                "phase": "health_warning",
                "message": f"⚠ Possível falha na busca: {'; '.join(health['reasons'])}",
            },
        )

    meta = build_report_meta(
        lanes=selected,
        schedule=effective_schedule or schedule,
        search_meta=search_meta,
        health=health,
    )

    _emit(progress_cb, {"phase": "report", "message": "Gerando relatório"})
    write_report(
        output,
        verdicts,
        meta,
        include_rejected_sample=include_rejected,
        json_path=json_path,
    )

    counts = Counter(v.status for v in verdicts)
    health_status = (health or {}).get("status") or "ok"
    health_reasons = (health or {}).get("reasons") or []
    ok = health_status != "suspicious"
    error_message = None
    if not ok:
        error_message = "Busca falhou (possível rede/proxy/cookie): " + "; ".join(health_reasons)

    summary = {
        "ok": ok,
        "error": error_message,
        "output": str(output),
        "json": str(json_path) if json_path else None,
        "lanes_run": len(selected),
        "lanes_ids": [item.id for item in selected],
        "schedule": effective_schedule or schedule,
        "include_rejected": include_rejected,
        "triados": len(verdicts),
        "leads": counts.get("lead_quente", 0),
        "achados": counts.get("achado", 0),
        "obvios": counts.get("obvio", 0),
        "segunda_olhada": counts.get("segunda_olhada", 0),
        "rebaixar": counts.get("rebaixar", 0),
        "descartados": counts.get("descartado", 0),
        "meta": meta,
        "health": health,
    }
    _emit(progress_cb, {"phase": "done", "message": "Concluído" if ok else error_message, "summary": summary})
    return summary
