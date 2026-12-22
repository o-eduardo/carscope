"""Normalização de anúncios Webmotors para formato padrão."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import asdict, dataclass, field
from typing import Any

from .client import BASE_URL, dig
from .defaults import IMAGE_BASE

REVISAO_AGENDA_MARKERS = ("agenda do carro", "agenda")
REVISAO_CONC_MARKERS = ("concessionária", "concessionaria")


@dataclass
class VehicleListing:
    id: int
    url: str
    marca: str
    modelo: str
    versao: str
    ano_fabricacao: int | None
    ano_modelo: int | None
    km: int | None
    preco: float
    cambio: str
    cor: str | None
    cidade: str
    estado: str
    vendedor_tipo: str
    vendedor_nome: str | None
    fipe_percent: int | None
    good_deal: bool
    revisao_agenda: bool
    revisao_concessionaria: bool
    atributos: list[str] = field(default_factory=list)
    descricao: str = ""
    foto_principal: str | None = None
    qtd_fotos: int = 0
    lane_id: str | None = None
    lane_ids: list[str] = field(default_factory=list)
    raw_unique_id: int = 0
    auction: bool = False
    alienado: bool = False
    created_date: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _is_alienado_attr(attr_names: list[str]) -> bool:
    return any(
        unicodedata.normalize("NFD", name)
        .encode("ascii", "ignore")
        .decode("ascii")
        .lower()
        .strip()
        == "alienado"
        for name in attr_names
    )


def vehicle_from_dict(data: dict[str, Any]) -> VehicleListing:
    atributos = list(data.get("atributos") or [])
    alienado = bool(data.get("alienado")) or _is_alienado_attr(atributos)
    return VehicleListing(
        id=int(data["id"]),
        url=str(data["url"]),
        marca=str(data.get("marca", "")),
        modelo=str(data.get("modelo", "")),
        versao=str(data.get("versao", "")),
        ano_fabricacao=data.get("ano_fabricacao"),
        ano_modelo=data.get("ano_modelo"),
        km=data.get("km"),
        preco=float(data.get("preco", 0)),
        cambio=str(data.get("cambio", "")),
        cor=data.get("cor"),
        cidade=str(data.get("cidade", "")),
        estado=str(data.get("estado", "")),
        vendedor_tipo=str(data.get("vendedor_tipo", "")),
        vendedor_nome=data.get("vendedor_nome"),
        fipe_percent=data.get("fipe_percent"),
        good_deal=bool(data.get("good_deal", False)),
        revisao_agenda=bool(data.get("revisao_agenda", False)),
        revisao_concessionaria=bool(data.get("revisao_concessionaria", False)),
        atributos=atributos,
        descricao=str(data.get("descricao") or ""),
        foto_principal=data.get("foto_principal"),
        qtd_fotos=int(data.get("qtd_fotos", 0)),
        lane_id=data.get("lane_id"),
        lane_ids=list(data.get("lane_ids") or []),
        raw_unique_id=int(data.get("raw_unique_id", data["id"])),
        auction=bool(data.get("auction", False)),
        alienado=alienado,
        created_date=data.get("created_date"),
    )


def _slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFD", str(text or ""))
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower())
    return slug.strip("-")


def _to_int(value: Any) -> int | None:
    if value is None:
        return None
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def _to_float(value: Any) -> float:
    if value is None:
        return 0.0
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _parse_attributes(spec: dict[str, Any]) -> list[str]:
    attrs = spec.get("VehicleAttributes") or []
    return [str(a.get("Name", "")).strip() for a in attrs if a.get("Name")]


def _has_revisao_marker(names: list[str], markers: tuple[str, ...]) -> bool:
    for name in names:
        lower = name.lower()
        if "revis" not in lower:
            continue
        if any(m in lower for m in markers):
            return True
    return False


def _photo_url(path: str | None) -> str | None:
    if not path:
        return None
    clean = path.replace("\\", "/")
    return f"{IMAGE_BASE}{clean}"


def build_listing_url(item: dict[str, Any], spec: dict[str, Any], unique_id: int) -> str:
    make = _slugify(dig(spec, "Make", "Value", default="carro"))
    model = _slugify(dig(spec, "Model", "Value", default="modelo"))
    version = _slugify(dig(spec, "Version", "Value", default="versao"))
    ports = spec.get("NumberPorts") or "4"
    year = _to_int(spec.get("YearModel")) or _to_int(spec.get("YearFabrication")) or 0
    return (
        f"{BASE_URL}/comprar/{make}/{model}/{version}/"
        f"{ports}-portas/{year}/{unique_id}"
    )


def normalize_listing(
    item: dict[str, Any],
    *,
    lane_id: str | None = None,
) -> VehicleListing | None:
    if not isinstance(item, dict):
        return None

    unique_id = _to_int(item.get("UniqueId") or item.get("advertise_id"))
    if not unique_id:
        return None

    spec = item.get("Specification") or {}
    prices = item.get("Prices") or {}
    seller = item.get("Seller") or {}
    media = item.get("Media") or {}
    photos = media.get("Photos") or []

    attr_names = _parse_attributes(spec)
    photo_path = item.get("PhotoPath") or (photos[0].get("PhotoPath") if photos else None)

    seller_name = seller.get("FantasyName") or dig(seller, "AdType", "Value")
    auction = bool(spec.get("Auction"))
    alienado = _is_alienado_attr(attr_names)

    return VehicleListing(
        id=unique_id,
        raw_unique_id=unique_id,
        url=build_listing_url(item, spec, unique_id),
        marca=str(dig(spec, "Make", "Value", default="")),
        modelo=str(dig(spec, "Model", "Value", default="")),
        versao=str(dig(spec, "Version", "Value", default="")),
        ano_fabricacao=_to_int(spec.get("YearFabrication")),
        ano_modelo=_to_int(spec.get("YearModel")),
        km=_to_int(spec.get("Odometer")),
        preco=_to_float(prices.get("Price") or prices.get("SearchPrice")),
        cambio=str(spec.get("Transmission") or ""),
        cor=dig(spec, "Color", "Primary"),
        cidade=str(seller.get("City") or ""),
        estado=str(seller.get("State") or ""),
        vendedor_tipo=str(seller.get("SellerType") or ""),
        vendedor_nome=str(seller_name) if seller_name else None,
        fipe_percent=_to_int(item.get("FipePercent")),
        good_deal=bool(item.get("GoodDeal")),
        created_date=(str(item["CreatedDate"]) if item.get("CreatedDate") else None),
        revisao_agenda=_has_revisao_marker(attr_names, REVISAO_AGENDA_MARKERS),
        revisao_concessionaria=_has_revisao_marker(attr_names, REVISAO_CONC_MARKERS),
        atributos=attr_names,
        descricao=str(item.get("LongComment") or ""),
        foto_principal=_photo_url(photo_path),
        qtd_fotos=len(photos) if photos else (1 if photo_path else 0),
        lane_id=lane_id,
        lane_ids=[lane_id] if lane_id else [],
        auction=auction,
        alienado=alienado,
    )
