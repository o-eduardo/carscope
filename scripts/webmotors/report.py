"""Relatório markdown / view compartilhada de achados Car Hunter."""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

from .triage import POSITIVE_STATUSES, STATUS_ORDER, TriageVerdict, TriageStatus

STATUS_LABELS: dict[TriageStatus, str] = {
    "lead_quente": "Lead quente",
    "achado": "Achado",
    "obvio": "Óbvio",
    "segunda_olhada": "Segunda olhada (B+)",
    "rebaixar": "Rebaixar",
    "descartado": "Descartado",
}

KM_COMPENSADA_LANE_IDS = frozenset({"EXP-KM-COMPENSADA", "LOJ-KM"})
KM_CORE_MAX = 70000

KM_COMPENSADA_NOTE = (
    "Negócios com km acima do perfil core (70–100k; EXP até 95k / LOJ até 100k). "
    "Validar com vendedor: histórico, sinistro, revisões."
)


def _verdict_dict(verdict: TriageVerdict | dict[str, Any]) -> dict[str, Any]:
    if isinstance(verdict, TriageVerdict):
        return verdict.to_dict()
    return verdict


def _vehicle(v: dict[str, Any]) -> dict[str, Any]:
    return v.get("vehicle") or {}


def _matched_lane_ids(v: dict[str, Any]) -> list[str]:
    matched = v.get("matched_lane_ids")
    if matched:
        return list(matched)
    lane_id = v.get("lane_id")
    return [lane_id] if lane_id else []


def _lanes_text(v: dict[str, Any]) -> str:
    lanes = _matched_lane_ids(v)
    return ", ".join(lanes) if lanes else "—"


def _is_km_compensada(v: dict[str, Any]) -> bool:
    """Positivos das lanes de km alta (acima do perfil core)."""
    if not KM_COMPENSADA_LANE_IDS.intersection(_matched_lane_ids(v)):
        return False
    km = _vehicle(v).get("km")
    return km is not None and km > KM_CORE_MAX


def _atencao_list(v: dict[str, Any]) -> list[str]:
    return list(v.get("atencao") or [])


def _atencao_text(v: dict[str, Any]) -> str:
    parts = _atencao_list(v)
    return ", ".join(parts) if parts else "—"


def _fmt_money(value: float | None) -> str:
    if value is None:
        return "—"
    return f"R$ {value:,.0f}".replace(",", ".")


def _fmt_km(value: int | None) -> str:
    if value is None:
        return "—"
    return f"{value:,}".replace(",", ".")


def _fmt_fipe(value: int | None) -> str:
    if value is None:
        return "—"
    return f"{value}%"


def _vehicle_label(v: dict[str, Any]) -> str:
    veh = _vehicle(v)
    year = veh.get("ano_modelo") or veh.get("ano_fabricacao") or "?"
    marca = veh.get("marca") or ""
    modelo = veh.get("modelo") or ""
    return f"{marca} {modelo} {year}".strip()


def _motivo_text(v: dict[str, Any]) -> str:
    parts = v.get("sinais_quentes") or v.get("motivos") or []
    return "; ".join(parts) if parts else "—"


def _status_cell(status: str) -> dict[str, str]:
    return {
        "type": "status",
        "value": status,
        "label": STATUS_LABELS.get(status, status),  # type: ignore[arg-type]
    }


def _link_cell(url: str | None) -> dict[str, str] | str:
    if not url:
        return "—"
    return {"type": "link", "label": "abrir", "href": url}


def _sort_verdict_dicts(verdicts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        verdicts,
        key=lambda v: (
            STATUS_ORDER.get(v.get("status"), 99),  # type: ignore[arg-type]
            _vehicle(v).get("preco") or 0,
            _vehicle(v).get("id") or 0,
        ),
    )


def _count_by_status(verdicts: list[dict[str, Any]]) -> dict[str, int]:
    counts: dict[str, int] = defaultdict(int)
    for verdict in verdicts:
        status = verdict.get("status")
        if status:
            counts[str(status)] += 1
    return dict(counts)


def _fmt_vendedor(veh: dict[str, Any]) -> str:
    tipo = str(veh.get("vendedor_tipo") or "").strip().upper()
    if tipo == "PF":
        return "PF"
    if tipo in ("PJ", "LOJA", "CONCESSIONARIA", "CONCESSIONÁRIA"):
        return "Loja"
    return tipo or "—"


def _fmt_rating(v: dict[str, Any]) -> str:
    letra = v.get("rating_letra")
    score = v.get("rating_score")
    if not letra:
        return "—"
    promoted = " ★" if v.get("rating_promoted") else ""
    if score is not None:
        return f"{letra} ({score}){promoted}"
    return f"{letra}{promoted}"


def _is_segunda_olhada(v: dict[str, Any]) -> bool:
    return v.get("status") == "segunda_olhada" or bool(v.get("rating_promoted"))


def _highlight_row(v: dict[str, Any]) -> list[Any]:
    veh = _vehicle(v)
    return [
        _vehicle_label(v),
        _fmt_money(veh.get("preco")),
        _fmt_fipe(veh.get("fipe_percent")),
        _fmt_km(veh.get("km")),
        _fmt_vendedor(veh),
        _fmt_rating(v),
        _status_cell(str(v.get("status") or "")),
        _atencao_text(v),
        _lanes_text(v),
        _motivo_text(v),
        _link_cell(veh.get("url")),
    ]


def _km_compensada_row(v: dict[str, Any]) -> list[Any]:
    veh = _vehicle(v)
    return [
        _vehicle_label(v),
        _fmt_money(veh.get("preco")),
        _fmt_fipe(veh.get("fipe_percent")),
        _fmt_km(veh.get("km")),
        _fmt_vendedor(veh),
        _fmt_rating(v),
        _status_cell(str(v.get("status") or "")),
        _lanes_text(v),
        _motivo_text(v),
        _link_cell(veh.get("url")),
    ]


def _segunda_olhada_row(v: dict[str, Any]) -> list[Any]:
    veh = _vehicle(v)
    return [
        _vehicle_label(v),
        _fmt_money(veh.get("preco")),
        _fmt_fipe(veh.get("fipe_percent")),
        _fmt_km(veh.get("km")),
        _fmt_vendedor(veh),
        _fmt_rating(v),
        _motivo_text(v),
        _lanes_text(v),
        _link_cell(veh.get("url")),
    ]


def _atencao_row(v: dict[str, Any]) -> list[Any]:
    veh = _vehicle(v)
    return [
        _vehicle_label(v),
        _fmt_money(veh.get("preco")),
        _fmt_fipe(veh.get("fipe_percent")),
        _fmt_vendedor(veh),
        _atencao_text(v),
        _lanes_text(v),
        _link_cell(veh.get("url")),
    ]


def _rejected_row(v: dict[str, Any]) -> list[Any]:
    veh = _vehicle(v)
    return [
        _vehicle_label(v),
        _lanes_text(v),
        _fmt_money(veh.get("preco")),
        _motivo_text(v),
        _link_cell(veh.get("url")),
    ]


def build_report_view(
    verdicts: list[TriageVerdict] | list[dict[str, Any]],
    meta: dict[str, Any],
    *,
    include_rejected_sample: int = 0,
) -> dict[str, Any]:
    """Estrutura compartilhada do report (MD + UI)."""
    rows = [_verdict_dict(v) for v in verdicts]
    rows = _sort_verdict_dicts(rows)
    counts = _count_by_status(rows)
    positives = [v for v in rows if v.get("status") in POSITIVE_STATUSES]
    segunda = _sort_verdict_dicts([v for v in positives if _is_segunda_olhada(v)])
    km_compensada = _sort_verdict_dicts(
        [v for v in positives if _is_km_compensada(v) and not _is_segunda_olhada(v)]
    )
    highlights = _sort_verdict_dicts(
        [
            v
            for v in positives
            if not _is_km_compensada(v) and not _is_segunda_olhada(v)
        ]
    )
    destaques_count = sum(1 for v in highlights if v.get("status") != "rebaixar")
    com_atencao = sum(1 for v in positives if _atencao_list(v))

    date_label = meta.get("date") or datetime.now().strftime("%Y-%m-%d")
    generated = meta.get("generated_at") or datetime.now().isoformat(timespec="seconds")

    metrics = [
        {"label": "Lanes rodadas", "value": meta.get("lanes_run", meta.get("lane_id", "—"))},
        {"label": "Veículos triados", "value": len(rows)},
        {"label": "Leads quentes", "value": counts.get("lead_quente", 0)},
        {"label": "Achados", "value": counts.get("achado", 0)},
        {"label": "Óbvios", "value": counts.get("obvio", 0)},
        {"label": "Segunda olhada (B+)", "value": counts.get("segunda_olhada", 0)},
        {"label": "Rebaixar", "value": counts.get("rebaixar", 0)},
        {"label": "Descartados", "value": counts.get("descartado", 0)},
        {"label": "Com atenção", "value": com_atencao},
        {"label": "Km compensada", "value": len(km_compensada)},
        {"label": "Destaques (sem rebaixar)", "value": destaques_count},
        {"label": "Total relevantes", "value": len(positives)},
    ]

    sections: list[dict[str, Any]] = []

    health = meta.get("health") or {}
    if health.get("status") == "suspicious":
        reasons_text = "; ".join(health.get("reasons") or []) or "anomalia detectada"
        sections.append(
            {
                "id": "health_warning",
                "title": "Possível falha na busca",
                "kind": "warning",
                "text": (
                    f"Esta execução pode ter falhado parcialmente: {reasons_text}. "
                    "Os números abaixo podem não refletir o mercado real — considere rodar novamente."
                ),
            }
        )

    if not highlights and not km_compensada and not segunda:
        sections.append(
            {
                "id": "empty",
                "title": "",
                "kind": "empty",
                "text": "Nenhum achado relevante nesta execução.",
            }
        )
    else:
        if highlights:
            sections.append(
                {
                    "id": "destaques",
                    "title": "Destaques",
                    "kind": "table",
                    "columns": [
                        "Veículo",
                        "Preço",
                        "FIPE",
                        "Km",
                        "Vendedor",
                        "Rating",
                        "Status",
                        "Atenção",
                        "Lanes",
                        "Motivo",
                        "Link",
                    ],
                    "rows": [_highlight_row(v) for v in highlights],
                }
            )
        if segunda:
            sections.append(
                {
                    "id": "segunda_olhada",
                    "title": "Segunda olhada (rating B+)",
                    "kind": "table",
                    "note": (
                        "Carros que cairiam em rebaixar / soft-reject, mas o rating proxy "
                        "(taxa por ano, espelho da garagem) ficou ≥ B. Vale contatar com cautela."
                    ),
                    "columns": [
                        "Veículo",
                        "Preço",
                        "FIPE",
                        "Km",
                        "Vendedor",
                        "Rating",
                        "Motivo",
                        "Lanes",
                        "Link",
                    ],
                    "rows": [_segunda_olhada_row(v) for v in segunda],
                }
            )
        if km_compensada:
            sections.append(
                {
                    "id": "km_compensada",
                    "title": "Km compensada",
                    "kind": "table",
                    "note": KM_COMPENSADA_NOTE,
                    "columns": [
                        "Veículo",
                        "Preço",
                        "FIPE",
                        "Km",
                        "Vendedor",
                        "Rating",
                        "Status",
                        "Lanes",
                        "Motivo",
                        "Link",
                    ],
                    "rows": [_km_compensada_row(v) for v in km_compensada],
                }
            )
        attention_rows = _sort_verdict_dicts([v for v in positives if _atencao_list(v)])
        if attention_rows:
            sections.append(
                {
                    "id": "atencao",
                    "title": "Atenção (estado / pós-venda)",
                    "kind": "table",
                    "columns": ["Veículo", "Preço", "FIPE", "Vendedor", "Atenção", "Lanes", "Link"],
                    "rows": [_atencao_row(v) for v in attention_rows],
                }
            )

    if include_rejected_sample > 0:
        rejected = [v for v in rows if v.get("status") == "descartado"]
        rejected = _sort_verdict_dicts(rejected)[:include_rejected_sample]
        if rejected:
            sections.append(
                {
                    "id": "descartados",
                    "title": "Descartados (amostra)",
                    "kind": "table",
                    "columns": ["Veículo", "Lanes", "Preço", "Motivo", "Link"],
                    "rows": [_rejected_row(v) for v in rejected],
                }
            )

    return {
        "title": f"Car Hunter — Achados ({date_label})",
        "metrics": metrics,
        "schedule": meta.get("schedule"),
        "lanes_ids": meta.get("lanes_ids") or [],
        "sections": sections,
        "footer": f"Gerado em {generated}",
    }


def _cell_to_md(cell: Any) -> str:
    if isinstance(cell, dict):
        if cell.get("type") == "link":
            return f"[{cell.get('label', 'abrir')}]({cell.get('href', '')})"
        if cell.get("type") == "status":
            return str(cell.get("label") or cell.get("value") or "")
        return str(cell)
    return str(cell)


def _append_md_table(lines: list[str], columns: list[str], rows: list[list[Any]]) -> None:
    lines.append("| " + " | ".join(columns) + " |")
    lines.append("|" + "|".join("---" for _ in columns) + "|")
    for row in rows:
        lines.append("| " + " | ".join(_cell_to_md(c) for c in row) + " |")
    lines.append("")


def render_view_as_markdown(view: dict[str, Any]) -> str:
    lines: list[str] = []
    lines.append(f"# {view.get('title', 'Car Hunter — Achados')}")
    lines.append("")

    lines.append("## Resumo")
    lines.append("")
    lines.append("| Métrica | Valor |")
    lines.append("|---------|-------|")
    for metric in view.get("metrics") or []:
        lines.append(f"| {metric.get('label', '')} | {metric.get('value', '')} |")
    lines.append("")

    if view.get("schedule"):
        lines.append(f"**Schedule:** `{view['schedule']}`")
        lines.append("")
    lanes_ids = view.get("lanes_ids") or []
    if lanes_ids:
        lines.append(f"**Lanes:** {', '.join(lanes_ids)}")
        lines.append("")

    for section in view.get("sections") or []:
        kind = section.get("kind")
        if kind == "empty":
            text = section.get("text") or "Nenhum achado relevante nesta execução."
            lines.append(f"_{text}_")
            lines.append("")
            continue
        if kind == "warning":
            lines.append(f"> ⚠️ **{section.get('title', 'Atenção')}**")
            lines.append(f"> {section.get('text', '')}")
            lines.append("")
            continue
        title = section.get("title")
        if title:
            lines.append(f"## {title}")
            lines.append("")
        if section.get("note"):
            lines.append(section["note"])
            lines.append("")
        if kind == "table":
            _append_md_table(
                lines,
                list(section.get("columns") or []),
                list(section.get("rows") or []),
            )

    lines.append("---")
    lines.append("")
    footer = view.get("footer") or ""
    if footer:
        lines.append(f"*{footer}*")
    return "\n".join(lines)


def render_achados_report(
    verdicts: list[TriageVerdict],
    meta: dict[str, Any],
    *,
    include_rejected_sample: int = 0,
) -> str:
    view = build_report_view(
        verdicts,
        meta,
        include_rejected_sample=include_rejected_sample,
    )
    return render_view_as_markdown(view)


def verdicts_to_json(
    verdicts: list[TriageVerdict],
    meta: dict[str, Any],
    *,
    include_rejected_sample: int = 0,
) -> dict[str, Any]:
    sorted_objs = sorted(
        verdicts,
        key=lambda v: (
            STATUS_ORDER.get(v.status, 99),
            v.vehicle.preco,
            v.vehicle.id,
        ),
    )
    view = build_report_view(
        sorted_objs,
        meta,
        include_rejected_sample=include_rejected_sample,
    )
    sorted_verdicts = [v.to_dict() for v in sorted_objs]
    return {
        "meta": meta,
        "summary": _count_by_status(sorted_verdicts),
        "verdicts": sorted_verdicts,
        "view": view,
    }


def write_report(
    path: Path | str,
    verdicts: list[TriageVerdict],
    meta: dict[str, Any],
    *,
    include_rejected_sample: int = 0,
    json_path: Path | str | None = None,
) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    markdown = render_achados_report(
        verdicts,
        meta,
        include_rejected_sample=include_rejected_sample,
    )
    path.write_text(markdown, encoding="utf-8")

    if json_path:
        json_path = Path(json_path)
        json_path.parent.mkdir(parents=True, exist_ok=True)
        json_path.write_text(
            json.dumps(
                verdicts_to_json(
                    verdicts,
                    meta,
                    include_rejected_sample=include_rejected_sample,
                ),
                ensure_ascii=False,
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )

    return path
