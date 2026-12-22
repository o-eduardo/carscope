"""Contrato estável Car Hunter → Simulador (Garagem).

schemaVersion 1 — desacoplado da UI do launcher e do bloco `view` do report.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

IMPORT_STATUSES = frozenset({"lead_quente", "achado", "obvio", "segunda_olhada"})
SCHEMA_VERSION = 1

_STATUS_RANK = {"lead_quente": 0, "achado": 1, "obvio": 2, "segunda_olhada": 3}


def _unique_lanes(*sources: Any) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for source in sources:
        if not source:
            continue
        items = source if isinstance(source, (list, tuple)) else [source]
        for item in items:
            lane = str(item or "").strip()
            if not lane or lane in seen:
                continue
            seen.add(lane)
            out.append(lane)
    return out


def _opportunity_from_verdict(verdict: dict[str, Any]) -> dict[str, Any] | None:
    status = str(verdict.get("status") or "")
    if status not in IMPORT_STATUSES:
        return None

    vehicle = verdict.get("vehicle") or {}
    listing_id = vehicle.get("id") or vehicle.get("raw_unique_id")
    if listing_id is None:
        return None
    try:
        listing_id = int(listing_id)
    except (TypeError, ValueError):
        return None
    if listing_id <= 0:
        return None

    lanes = _unique_lanes(
        verdict.get("matched_lane_ids"),
        vehicle.get("lane_ids"),
        verdict.get("lane_id"),
        vehicle.get("lane_id"),
    )
    primary_lane = str(verdict.get("lane_id") or vehicle.get("lane_id") or (lanes[0] if lanes else "") or "")

    return {
        "listingId": listing_id,
        "listingUrl": str(vehicle.get("url") or ""),
        "status": status,
        "motivos": list(verdict.get("motivos") or []),
        "sinaisQuentes": list(verdict.get("sinais_quentes") or []),
        "atencao": list(verdict.get("atencao") or []),
        "lanes": lanes,
        "primaryLane": primary_lane,
        "ratingLetra": verdict.get("rating_letra"),
        "ratingScore": verdict.get("rating_score"),
        "ratingPromoted": bool(verdict.get("rating_promoted")),
        "vehicle": {
            "marca": str(vehicle.get("marca") or ""),
            "modelo": str(vehicle.get("modelo") or ""),
            "versao": str(vehicle.get("versao") or ""),
            "anoFabricacao": vehicle.get("ano_fabricacao"),
            "anoModelo": vehicle.get("ano_modelo"),
            "km": vehicle.get("km"),
            "preco": vehicle.get("preco"),
            "cambio": str(vehicle.get("cambio") or ""),
            "cor": vehicle.get("cor"),
            "vendedorTipo": str(vehicle.get("vendedor_tipo") or ""),
            "fipePercent": vehicle.get("fipe_percent"),
            "createdDate": vehicle.get("created_date"),
            "goodDeal": bool(vehicle.get("good_deal")),
            "revisaoAgenda": bool(vehicle.get("revisao_agenda")),
            "revisaoConcessionaria": bool(vehicle.get("revisao_concessionaria")),
            "atributos": list(vehicle.get("atributos") or []),
            "descricao": str(vehicle.get("descricao") or ""),
            "qtdFotos": int(vehicle.get("qtd_fotos") or 0),
            "fotoPrincipal": vehicle.get("foto_principal"),
        },
    }


def _merge_opportunities(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Mesma listingId: une lanes e preserva o melhor status.

    Em empate de status, prefere `incoming` (chame com reports do mais antigo → mais novo
    para preço/dados do anúncio refletirem a varredura mais recente).
    """
    rank_in = _STATUS_RANK.get(incoming["status"], 99)
    rank_ex = _STATUS_RANK.get(existing["status"], 99)
    keep_incoming = rank_in <= rank_ex
    base = dict(incoming if keep_incoming else existing)
    other = existing if keep_incoming else incoming
    base["lanes"] = _unique_lanes(base.get("lanes"), other.get("lanes"))
    base["motivos"] = _unique_lanes(base.get("motivos"), other.get("motivos"))
    base["sinaisQuentes"] = _unique_lanes(base.get("sinaisQuentes"), other.get("sinaisQuentes"))
    base["atencao"] = _unique_lanes(base.get("atencao"), other.get("atencao"))
    if not base.get("primaryLane") and other.get("primaryLane"):
        base["primaryLane"] = other["primaryLane"]
    # Mantém o melhor rating proxy entre as duas versões
    score_base = base.get("ratingScore")
    score_other = other.get("ratingScore")
    if score_other is not None and (score_base is None or score_other > score_base):
        base["ratingScore"] = score_other
        base["ratingLetra"] = other.get("ratingLetra")
    base["ratingPromoted"] = bool(base.get("ratingPromoted") or other.get("ratingPromoted"))
    return base


def _finalize_bundle(
    by_id: dict[int, dict[str, Any]],
    *,
    generated_at: str,
    source: dict[str, Any],
) -> dict[str, Any]:
    opportunities = sorted(
        by_id.values(),
        key=lambda item: (
            _STATUS_RANK.get(item["status"], 99),
            float(item.get("vehicle", {}).get("preco") or 0),
            item["listingId"],
        ),
    )

    by_status = {"lead_quente": 0, "achado": 0, "obvio": 0, "segunda_olhada": 0}
    for item in opportunities:
        status = item["status"]
        if status in by_status:
            by_status[status] += 1

    return {
        "schemaVersion": SCHEMA_VERSION,
        "generatedAt": generated_at,
        "source": source,
        "summary": {
            "imported": len(opportunities),
            "byStatus": by_status,
        },
        "opportunities": opportunities,
    }


def build_import_bundle_from_reports(reports: list[dict[str, Any]]) -> dict[str, Any]:
    """Une oportunidades de vários reports (append por listingId).

    Processar do mais antigo ao mais novo: empate de status fica com dados do report
    mais recente; lanes/motivos são união.
    """
    by_id: dict[int, dict[str, Any]] = {}
    schedules: list[str] = []
    report_dates: list[str] = []
    run_ids: list[str] = []
    lanes_run: list[str] = []
    generated_at = datetime.now(timezone.utc).isoformat()
    merged_count = 0

    for report in reports:
        if not isinstance(report, dict):
            continue
        merged_count += 1
        meta = report.get("meta") or {}
        search = meta.get("search") or {}

        schedule = meta.get("schedule")
        if schedule:
            schedules.append(str(schedule))
        date = meta.get("date")
        if date:
            report_dates.append(str(date))
        run_id = search.get("run_id")
        if run_id:
            run_ids.append(str(run_id))
        lanes_run = _unique_lanes(lanes_run, meta.get("lanes_ids") or [])
        if meta.get("generated_at"):
            generated_at = str(meta["generated_at"])

        for verdict in report.get("verdicts") or []:
            if not isinstance(verdict, dict):
                continue
            opportunity = _opportunity_from_verdict(verdict)
            if opportunity is None:
                continue
            listing_id = opportunity["listingId"]
            if listing_id in by_id:
                by_id[listing_id] = _merge_opportunities(by_id[listing_id], opportunity)
            else:
                by_id[listing_id] = opportunity

    return _finalize_bundle(
        by_id,
        generated_at=generated_at,
        source={
            "runId": run_ids[-1] if run_ids else None,
            "schedule": schedules[-1] if schedules else None,
            "lanesRun": list(lanes_run),
            "reportDate": report_dates[-1] if report_dates else None,
            "reportsMerged": merged_count,
            "reportDates": _unique_lanes(report_dates),
            "schedules": _unique_lanes(schedules),
            "runIds": _unique_lanes(run_ids),
        },
    )


def build_import_bundle(report: dict[str, Any]) -> dict[str, Any]:
    """Converte um report `achados-*.json` no contrato de importação da Garagem."""
    return build_import_bundle_from_reports([report])
