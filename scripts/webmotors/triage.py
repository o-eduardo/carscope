"""Triagem pós-busca Car Hunter (regras do doc de lanes)."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field, replace
from datetime import datetime, timezone
from typing import Any, Literal

from .defaults import (
    ATTENTION_KEYWORDS,
    DISCOURAGED_MAKES,
    EXCLUDED_CAMBIO_EXACT,
    EXCLUDED_MAKES,
    EXCLUDED_MODELS,
    EXCLUDED_TRANSMISSION_KEYWORDS,
    FIPE_ACHADO_MAX,
    FIPE_LEAD_QUENTE_MAX,
    FIPE_SUSPEITO_MAX,
    HOT_ANO_MINIMO,
    HOT_PRECO_LIMITE,
    LEILAO_NEGATION_PATTERNS,
    MANUAL_MARKERS,
    MAX_COMPRA,
    MAX_PRECOATE,
    PEUGEOT_ALLOWED_MODELS,
    PEUGEOT_MAKE,
    PEUGEOT_MIN_YEAR,
    RISK_KEYWORDS,
    RISK_KEYWORD_WORDS,
)
from .lane import LaneSpec
from .normalize import VehicleListing, vehicle_from_dict
from .rating import PROMOTE_LETRAS, calcular_rating_proxy
from .search_service import AggregatedResult, SearchResult

TriageStatus = Literal[
    "achado",
    "lead_quente",
    "obvio",
    "segunda_olhada",
    "rebaixar",
    "descartado",
]

POSITIVE_STATUSES = frozenset(
    {"achado", "lead_quente", "obvio", "segunda_olhada", "rebaixar"}
)
IMPORTABLE_STATUSES = frozenset({"achado", "lead_quente", "obvio", "segunda_olhada"})

STATUS_ORDER: dict[TriageStatus, int] = {
    "lead_quente": 0,
    "achado": 1,
    "obvio": 2,
    "segunda_olhada": 3,
    "rebaixar": 4,
    "descartado": 5,
}


@dataclass
class TriageVerdict:
    vehicle: VehicleListing
    lane: LaneSpec
    status: TriageStatus
    motivos: list[str] = field(default_factory=list)
    sinais_quentes: list[str] = field(default_factory=list)
    matched_lane_ids: list[str] = field(default_factory=list)
    atencao: list[str] = field(default_factory=list)
    rating_letra: str | None = None
    rating_score: int | None = None
    rating_promoted: bool = False
    soft_motivos: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "status": self.status,
            "motivos": self.motivos,
            "sinais_quentes": self.sinais_quentes,
            "lane_id": self.lane.id,
            "lane_name": self.lane.name,
            "matched_lane_ids": self.matched_lane_ids,
            "atencao": self.atencao,
            "rating_letra": self.rating_letra,
            "rating_score": self.rating_score,
            "rating_promoted": self.rating_promoted,
            "soft_motivos": self.soft_motivos,
            "vehicle": self.vehicle.to_dict(),
        }


def _normalize_text(text: str) -> str:
    normalized = unicodedata.normalize("NFD", str(text or ""))
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii")
    return ascii_text.lower()


def _normalize_marca(marca: str) -> str:
    return marca.strip().upper()


def _normalize_modelo(modelo: str) -> str:
    return modelo.strip().upper()


def _is_excluded_model(vehicle: VehicleListing) -> bool:
    modelo = _normalize_modelo(vehicle.modelo)
    if modelo in EXCLUDED_MODELS:
        return True
    return any(excluded in modelo.split() for excluded in EXCLUDED_MODELS)


def _is_manual(cambio: str) -> bool:
    lower = _normalize_text(cambio)
    if any(m in lower for m in MANUAL_MARKERS):
        return "autom" not in lower
    return False


def _risk_haystack(vehicle: VehicleListing) -> str:
    parts = [
        getattr(vehicle, "descricao", "") or "",
        vehicle.versao,
        vehicle.modelo,
        vehicle.vendedor_nome or "",
        *vehicle.atributos,
    ]
    return _normalize_text(" ".join(parts))


def _has_leilao_negation(haystack: str) -> bool:
    return any(pattern in haystack for pattern in LEILAO_NEGATION_PATTERNS)


def _mentions_leilao(haystack: str) -> bool:
    """Menção a leilão que não é só negação (ex.: 'sem leilão')."""
    if "leilao" not in haystack:
        return False
    if _has_leilao_negation(haystack):
        # Ainda pode haver menção positiva além da negação — se só nega, ok.
        # Remove trechos de negação e verifica se sobra "leilao".
        cleaned = haystack
        for pattern in LEILAO_NEGATION_PATTERNS:
            cleaned = cleaned.replace(pattern, " ")
        return "leilao" in cleaned
    return True


def _attention_flags(vehicle: VehicleListing) -> list[str]:
    flags: list[str] = []

    # Preço "bom demais": FIPE muito abaixo do mercado → investigar origem.
    # Não depende de texto — é derivado do desvio de preço.
    fipe = vehicle.fipe_percent
    if fipe is not None and 0 < fipe < FIPE_SUSPEITO_MAX:
        flags.append(f"preço {round(100 - fipe)}% abaixo da FIPE — investigar origem")

    haystack = _risk_haystack(vehicle)
    if haystack.strip():
        for keyword in ATTENTION_KEYWORDS:
            if keyword in haystack:
                flags.append(keyword)

    return _unique_preserve_order(flags)


def _risk_signal_exclusions(vehicle: VehicleListing) -> list[str]:
    if getattr(vehicle, "auction", False):
        return ["Auction=true na WebMotors"]

    if getattr(vehicle, "alienado", False):
        return ["Alienado"]

    haystack = _risk_haystack(vehicle)
    if not haystack.strip():
        return []

    # Qualquer leilão (incl. financeira) — salvo negações explícitas
    if _mentions_leilao(haystack):
        return ["Sinal de risco no anúncio: leilao"]

    if "alienacao" in haystack or "alienado" in haystack:
        return ["Sinal de risco no anúncio: alienado"]

    for keyword in RISK_KEYWORDS:
        if keyword in haystack:
            return [f"Sinal de risco no anúncio: {keyword}"]

    for word in RISK_KEYWORD_WORDS:
        if re.search(rf"\b{re.escape(word)}\b", haystack):
            return [f"Sinal de risco no anúncio: {word}"]

    return []


def _vehicle_year(vehicle: VehicleListing) -> int:
    return vehicle.ano_modelo or vehicle.ano_fabricacao or 0


def _bad_transmission_exclusions(vehicle: VehicleListing) -> list[str]:
    reasons: list[str] = []
    cambio_norm = _normalize_text(vehicle.cambio)

    if cambio_norm in EXCLUDED_CAMBIO_EXACT:
        reasons.append(f"Câmbio excluído: {vehicle.cambio}")

    if "automatiz" in cambio_norm and "dct" not in cambio_norm:
        reasons.append(f"Câmbio pseudo-automático: {vehicle.cambio}")

    haystack = _normalize_text(" ".join([vehicle.versao, vehicle.modelo, vehicle.cambio]))
    for keyword in EXCLUDED_TRANSMISSION_KEYWORDS:
        if keyword in haystack:
            reasons.append(f"Câmbio pseudo-auto detectado ({keyword.strip()})")
            break

    return reasons


def _peugeot_exclusions(vehicle: VehicleListing) -> list[str]:
    marca = _normalize_marca(vehicle.marca)
    if marca != PEUGEOT_MAKE:
        return []

    reasons: list[str] = []
    modelo = _normalize_modelo(vehicle.modelo)
    if modelo not in PEUGEOT_ALLOWED_MODELS:
        reasons.append("Peugeot: apenas 208 e 2008 permitidos")

    year = _vehicle_year(vehicle)
    if year < PEUGEOT_MIN_YEAR:
        reasons.append(f"Peugeot: ano {year} < {PEUGEOT_MIN_YEAR} (câmbio 4 marchas)")

    return reasons


def _dias_no_ar(vehicle: VehicleListing) -> int | None:
    """Dias desde a publicação (CreatedDate). None se ausente/inválido."""
    raw = getattr(vehicle, "created_date", None)
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return max(0, (datetime.now(timezone.utc) - dt).days)


def _collect_hot_signals(vehicle: VehicleListing, lane: LaneSpec) -> list[str]:
    signals: list[str] = []
    target = lane.price_target or MAX_COMPRA

    if vehicle.fipe_percent is not None and vehicle.fipe_percent < FIPE_LEAD_QUENTE_MAX:
        signals.append(f"FIPE < {FIPE_LEAD_QUENTE_MAX}%")

    tipo = (vehicle.vendedor_tipo or "").strip().upper()
    if vehicle.preco <= target:
        if tipo == "PF":
            signals.append("PF com preço ≤ alvo da lane")
        elif tipo in ("PJ", "LOJA", "CONCESSIONARIA", "CONCESSIONÁRIA"):
            # Loja responde mais fácil que PF — sinal simétrico para não enterrar PJ
            signals.append("Loja/PJ com preço ≤ alvo da lane")

    year = _vehicle_year(vehicle)
    if vehicle.preco <= HOT_PRECO_LIMITE and year >= HOT_ANO_MINIMO:
        signals.append(f"Preço ≤ {HOT_PRECO_LIMITE // 1000}k com ano ≥ {HOT_ANO_MINIMO}")

    # HOT-PARADO / LOJ-PARADO: com CreatedDate propagado, só vira lead quente se
    # realmente está parado (≥ 60d). Antes marcava TODO anúncio da lane como quente (B9).
    if lane.id in ("HOT-PARADO", "LOJ-PARADO"):
        dias = _dias_no_ar(vehicle)
        if dias is None:
            signals.append("Verificar dias no ar manualmente (≥ 60d)")
        elif dias >= 60:
            signals.append(f"≥ 60 dias no ar ({dias}d) — parado, margem p/ negociar")

    return signals


def _hard_exclusions(vehicle: VehicleListing) -> list[str]:
    """Risco / política — nunca resgatável por rating."""
    reasons: list[str] = []
    marca = _normalize_marca(vehicle.marca)

    if marca in EXCLUDED_MAKES:
        reasons.append(f"Marca excluída: {vehicle.marca}")

    if _is_excluded_model(vehicle):
        reasons.append(f"Modelo excluído: {vehicle.marca} {vehicle.modelo}")

    reasons.extend(_bad_transmission_exclusions(vehicle))
    reasons.extend(_peugeot_exclusions(vehicle))

    if _is_manual(vehicle.cambio):
        reasons.append(f"Câmbio manual: {vehicle.cambio}")

    if vehicle.preco > MAX_PRECOATE:
        reasons.append(
            f"Preço R$ {vehicle.preco:,.0f} > folga máxima R$ {MAX_PRECOATE:,.0f}"
        )

    reasons.extend(_risk_signal_exclusions(vehicle))
    return reasons


def _soft_exclusions(vehicle: VehicleListing) -> list[str]:
    """Candidatos a segunda olhada se rating proxy ≥ B."""
    reasons: list[str] = []
    marca = _normalize_marca(vehicle.marca)

    if marca in DISCOURAGED_MAKES or any(d in marca for d in DISCOURAGED_MAKES):
        reasons.append(f"Marca desencorajada: {vehicle.marca}")

    if MAX_COMPRA < vehicle.preco <= MAX_PRECOATE:
        reasons.append(
            f"Preço R$ {vehicle.preco:,.0f} entre teto ({MAX_COMPRA:,.0f}) e folga ({MAX_PRECOATE:,.0f})"
        )

    return reasons


def _global_exclusions(vehicle: VehicleListing) -> list[str]:
    """Compat: hard + soft (testes legados que esperam lista única)."""
    return _hard_exclusions(vehicle) + _soft_exclusions(vehicle)


def _attach_rating(verdict: TriageVerdict) -> TriageVerdict:
    rating = calcular_rating_proxy(verdict.vehicle)
    return replace(
        verdict,
        rating_letra=str(rating["letra"]),
        rating_score=int(rating["score"]),
    )


def _promote_if_b_plus(verdict: TriageVerdict, soft_motivos: list[str] | None = None) -> TriageVerdict:
    """Promove rebaixar / soft-reject para segunda_olhada quando letra ≥ B."""
    verdict = _attach_rating(verdict)
    letra = verdict.rating_letra or ""
    if letra not in PROMOTE_LETRAS:
        return verdict

    soft = list(soft_motivos or verdict.soft_motivos)
    motivos = list(verdict.motivos)
    note = f"Promovido por rating proxy {letra} ({verdict.rating_score})"
    if note not in motivos:
        motivos.insert(0, note)
    for reason in soft:
        if reason not in motivos:
            motivos.append(reason)

    return replace(
        verdict,
        status="segunda_olhada",
        motivos=motivos,
        soft_motivos=soft,
        rating_promoted=True,
    )


def triage_vehicle(vehicle: VehicleListing, lane: LaneSpec) -> TriageVerdict:
    hard = _hard_exclusions(vehicle)
    if hard:
        return TriageVerdict(
            vehicle=vehicle,
            lane=lane,
            status="descartado",
            motivos=hard,
        )

    soft = _soft_exclusions(vehicle)
    if soft:
        # Soft-only: só importa se rating ≥ B
        candidate = TriageVerdict(
            vehicle=vehicle,
            lane=lane,
            status="rebaixar",
            motivos=list(soft),
            soft_motivos=list(soft),
            atencao=_attention_flags(vehicle),
        )
        promoted = _promote_if_b_plus(candidate, soft)
        if promoted.rating_promoted:
            return promoted
        return replace(
            promoted,
            status="descartado",
            motivos=[
                *soft,
                f"Rating proxy {promoted.rating_letra} ({promoted.rating_score}) < B — não promove",
            ],
        )

    atencao = _attention_flags(vehicle)
    target = lane.price_target or MAX_COMPRA
    sinais = _collect_hot_signals(vehicle, lane)

    if sinais:
        return _attach_rating(
            TriageVerdict(
                vehicle=vehicle,
                lane=lane,
                status="lead_quente",
                motivos=sinais,
                sinais_quentes=sinais,
                atencao=atencao,
            )
        )

    if lane.id.startswith("OBV-") and vehicle.preco <= MAX_COMPRA:
        return _attach_rating(
            TriageVerdict(
                vehicle=vehicle,
                lane=lane,
                status="obvio",
                motivos=["Lane óbvio com preço ≤ teto de compra"],
                atencao=atencao,
            )
        )

    fipe = vehicle.fipe_percent
    if vehicle.preco <= target and fipe is not None and fipe < FIPE_ACHADO_MAX:
        return _attach_rating(
            TriageVerdict(
                vehicle=vehicle,
                lane=lane,
                status="achado",
                motivos=[f"Preço ≤ alvo (R$ {target:,.0f}) e FIPE < {FIPE_ACHADO_MAX}%"],
                atencao=atencao,
            )
        )

    if vehicle.preco <= MAX_COMPRA and vehicle.preco > target:
        if fipe is None or fipe >= FIPE_ACHADO_MAX:
            rebaixar = TriageVerdict(
                vehicle=vehicle,
                lane=lane,
                status="rebaixar",
                motivos=["Entre alvo e teto sem FIPE abaixo — caro para a idade"],
                atencao=atencao,
            )
            return _promote_if_b_plus(rebaixar)

    if vehicle.preco <= target:
        return _attach_rating(
            TriageVerdict(
                vehicle=vehicle,
                lane=lane,
                status="achado",
                motivos=[f"Preço ≤ alvo (R$ {target:,.0f})"],
                atencao=atencao,
            )
        )

    rebaixar = TriageVerdict(
        vehicle=vehicle,
        lane=lane,
        status="rebaixar",
        motivos=["Não atingiu critérios de achado ou lead quente"],
        atencao=atencao,
    )
    return _promote_if_b_plus(rebaixar)


def triage_search_result(result: SearchResult, lane: LaneSpec) -> list[TriageVerdict]:
    return dedupe_verdicts_by_fingerprint(
        [triage_vehicle(vehicle, lane) for vehicle in result.vehicles]
    )


def _unique_preserve_order(items: list[str]) -> list[str]:
    return list(dict.fromkeys(item for item in items if item))


def _merge_text_lists(*lists: list[str]) -> list[str]:
    seen: set[str] = set()
    merged: list[str] = []
    for lst in lists:
        for item in lst:
            if item not in seen:
                seen.add(item)
                merged.append(item)
    return merged


def pick_best_verdict(verdicts: list[TriageVerdict]) -> TriageVerdict:
    if not verdicts:
        raise ValueError("pick_best_verdict requer ao menos um veredito")

    matched_lane_ids = sorted(
        _unique_preserve_order(
            lane_id
            for verdict in verdicts
            for lane_id in (
                *verdict.matched_lane_ids,
                verdict.lane.id,
                *(verdict.vehicle.lane_ids or []),
            )
        )
    )

    if len(verdicts) == 1:
        verdict = verdicts[0]
        vehicle = replace(
            verdict.vehicle,
            lane_ids=matched_lane_ids,
            lane_id=verdict.vehicle.lane_id or (matched_lane_ids[0] if matched_lane_ids else None),
        )
        return TriageVerdict(
            vehicle=vehicle,
            lane=verdict.lane,
            status=verdict.status,
            motivos=list(verdict.motivos),
            sinais_quentes=list(verdict.sinais_quentes),
            matched_lane_ids=matched_lane_ids,
            atencao=list(verdict.atencao),
            rating_letra=verdict.rating_letra,
            rating_score=verdict.rating_score,
            rating_promoted=verdict.rating_promoted,
            soft_motivos=list(verdict.soft_motivos),
        )

    best = min(
        verdicts,
        key=lambda verdict: (
            STATUS_ORDER.get(verdict.status, 99),
            -len(verdict.sinais_quentes),
            -(verdict.rating_score or 0),
            verdict.lane.id,
        ),
    )
    all_sinais = _merge_text_lists(*(verdict.sinais_quentes for verdict in verdicts))
    all_motivos = _merge_text_lists(*(verdict.motivos for verdict in verdicts))
    all_atencao = _merge_text_lists(*(verdict.atencao for verdict in verdicts))
    all_soft = _merge_text_lists(*(verdict.soft_motivos for verdict in verdicts))

    if best.status == "lead_quente":
        motivos = all_sinais or list(best.motivos)
        sinais_quentes = all_sinais
    else:
        motivos = all_motivos
        sinais_quentes = all_sinais

    vehicle = replace(
        best.vehicle,
        lane_ids=matched_lane_ids,
        lane_id=best.vehicle.lane_id or (matched_lane_ids[0] if matched_lane_ids else None),
    )
    return TriageVerdict(
        vehicle=vehicle,
        lane=best.lane,
        status=best.status,
        motivos=motivos,
        sinais_quentes=sinais_quentes,
        matched_lane_ids=matched_lane_ids,
        atencao=all_atencao,
        rating_letra=best.rating_letra,
        rating_score=best.rating_score,
        rating_promoted=best.rating_promoted or any(v.rating_promoted for v in verdicts),
        soft_motivos=all_soft,
    )


def _listing_fingerprint(vehicle: VehicleListing) -> str:
    """Chave de conteúdo: mesmo carro republicado com UniqueIds diferentes."""
    ano = vehicle.ano_modelo or vehicle.ano_fabricacao or 0
    preco = int(round(float(vehicle.preco or 0)))
    km = vehicle.km if vehicle.km is not None else -1
    fipe = vehicle.fipe_percent if vehicle.fipe_percent is not None else -1
    return "|".join(
        [
            _normalize_marca(vehicle.marca),
            _normalize_modelo(vehicle.modelo),
            str(ano),
            str(preco),
            str(km),
            _normalize_text(vehicle.versao),
            str(fipe),
        ]
    )


def _seller_rank(verdict: TriageVerdict) -> int:
    """Menor = preferido no dedupe. Loja/PJ primeiro (contato mais fácil que PF)."""
    tipo = (verdict.vehicle.vendedor_tipo or "").strip().upper()
    if tipo in ("PJ", "LOJA", "CONCESSIONARIA", "CONCESSIONÁRIA"):
        return 0
    if tipo == "PF":
        return 1
    return 2


def pick_best_fingerprint_verdict(verdicts: list[TriageVerdict]) -> TriageVerdict:
    """Escolhe 1 anúncio entre clones de fingerprint (IDs/lojas diferentes)."""
    if not verdicts:
        raise ValueError("pick_best_fingerprint_verdict requer ao menos um veredito")

    best = min(
        verdicts,
        key=lambda verdict: (
            STATUS_ORDER.get(verdict.status, 99),
            -len(verdict.sinais_quentes),
            _seller_rank(verdict),
            verdict.vehicle.id,
        ),
    )
    merged = pick_best_verdict(verdicts)
    # Preferir o anúncio do best (loja/PJ sobre PF), mantendo lanes/atenção unidos
    motivos = list(merged.motivos)
    if len(verdicts) > 1:
        note = f"Mesmo anúncio em {len(verdicts)} listagens (fingerprint; preferiu loja/PJ)"
        if note not in motivos:
            motivos.append(note)

    merged_lanes = list(merged.matched_lane_ids)
    vehicle = replace(
        best.vehicle,
        lane_ids=merged_lanes,
        lane_id=best.vehicle.lane_id or (merged_lanes[0] if merged_lanes else None),
    )
    return TriageVerdict(
        vehicle=vehicle,
        lane=best.lane,
        status=best.status,
        motivos=motivos,
        sinais_quentes=list(merged.sinais_quentes),
        matched_lane_ids=merged_lanes,
        atencao=list(merged.atencao),
        rating_letra=best.rating_letra,
        rating_score=best.rating_score,
        rating_promoted=best.rating_promoted or merged.rating_promoted,
        soft_motivos=list(merged.soft_motivos),
    )


def dedupe_verdicts_by_fingerprint(verdicts: list[TriageVerdict]) -> list[TriageVerdict]:
    groups: dict[str, list[TriageVerdict]] = {}
    order: list[str] = []
    for verdict in verdicts:
        key = _listing_fingerprint(verdict.vehicle)
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append(verdict)
    return [pick_best_fingerprint_verdict(groups[key]) for key in order]


def _triage_vehicle_across_lanes(
    vehicle: VehicleListing,
    lanes_by_id: dict[str, LaneSpec],
) -> TriageVerdict | None:
    lane_ids = _unique_preserve_order([*(vehicle.lane_ids or []), *([vehicle.lane_id] if vehicle.lane_id else [])])
    lane_verdicts = []
    for lane_id in lane_ids:
        lane = lanes_by_id.get(lane_id)
        if lane is None:
            continue
        lane_verdicts.append(triage_vehicle(vehicle, lane))
    if not lane_verdicts:
        return None
    return pick_best_verdict(lane_verdicts)


def _triage_vehicles_across_lanes(
    vehicles: list[VehicleListing],
    lanes_by_id: dict[str, LaneSpec],
) -> list[TriageVerdict]:
    verdicts: list[TriageVerdict] = []
    for vehicle in vehicles:
        verdict = _triage_vehicle_across_lanes(vehicle, lanes_by_id)
        if verdict is not None:
            verdicts.append(verdict)
    return dedupe_verdicts_by_fingerprint(verdicts)


def _merge_vehicles_from_lane_json(
    lane_results: list[dict[str, Any]],
) -> list[VehicleListing]:
    merged: dict[int, VehicleListing] = {}
    for lane_data in lane_results:
        lane_id = str(lane_data.get("meta", {}).get("lane_id", ""))
        for raw in lane_data.get("vehicles", []):
            vehicle = vehicle_from_dict(raw)
            if lane_id:
                vehicle.lane_ids = _unique_preserve_order([*(vehicle.lane_ids or []), lane_id])
                vehicle.lane_id = vehicle.lane_id or lane_id
            existing = merged.get(vehicle.id)
            if existing is None:
                merged[vehicle.id] = vehicle
                continue
            existing.lane_ids = _unique_preserve_order(
                [*(existing.lane_ids or []), *(vehicle.lane_ids or [])]
            )
    return list(merged.values())


def triage_aggregated(
    aggregated: AggregatedResult,
    lanes_by_id: dict[str, LaneSpec],
) -> list[TriageVerdict]:
    return _triage_vehicles_across_lanes(aggregated.vehicles, lanes_by_id)


def triage_from_search_json(
    data: dict[str, Any],
    lanes_by_id: dict[str, LaneSpec],
) -> list[TriageVerdict]:
    """Re-triagem a partir de JSON salvo (SearchResult ou AggregatedResult)."""
    if "lanes" in data:
        if data.get("vehicles"):
            vehicles = [vehicle_from_dict(v) for v in data["vehicles"]]
        else:
            vehicles = _merge_vehicles_from_lane_json(data["lanes"])
        return _triage_vehicles_across_lanes(vehicles, lanes_by_id)

    lane_id = str(data.get("meta", {}).get("lane_id", ""))
    lane = lanes_by_id.get(lane_id)
    if lane is None:
        raise KeyError(f"Lane não encontrada no catálogo: {lane_id}")
    vehicles = [vehicle_from_dict(v) for v in data.get("vehicles", [])]
    return [triage_vehicle(vehicle, lane) for vehicle in vehicles]
