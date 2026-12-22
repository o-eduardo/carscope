"""Monta URLs de busca Webmotors (frontend) e params da API /api/search/car."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal, Sequence
from urllib.parse import urlencode

from .client import BASE_URL, SEARCH_CAR_URL

SellerKey = Literal["pf", "loja", "concessionaria"]

# Valores pipe-separated para filtro "automático" (capture DevTools)
# Exclui Automatizada/Semi-automática (AMT) — triagem reforça pseudo-auto
TRANSMISSION_AUTOMATIC = [
    "Automática",
    "Automático",
    "Automática Sequencial",
    "Automatizada DCT",
    "CVT",
    "DHT",
]

TRANSMISSION_MANUAL = ["Manual"]

SELLER_LABELS: dict[SellerKey, str] = {
    "pf": "Pessoa Física",
    "loja": "Loja",
    "concessionaria": "Concessionária",
}

# slug → valor marca1 na query (uppercase como no site)
MAKE_SLUG_TO_MARCA1: dict[str, str] = {
    "peugeot": "PEUGEOT",
    "citroen": "CITROËN",
    "hyundai": "HYUNDAI",
    "renault": "RENAULT",
    "ford": "FORD",
    "chevrolet": "CHEVROLET",
    "volkswagen": "VOLKSWAGEN",
    "fiat": "FIAT",
    "honda": "HONDA",
    "toyota": "TOYOTA",
    "nissan": "NISSAN",
}


@dataclass
class SearchFilters:
    state_slug: str = "sp"
    city_slug: str = "sao-paulo"
    state_label: str = "São Paulo"
    city_label: str | None = None
    make_slug: str | None = None
    model_slug: str | None = None
    marca1: str | None = None
    modelo1: str | None = None
    year_from: int | None = None
    year_to: int | None = None
    km_min: int | None = None
    km_max: int | None = None
    price_min: int | None = None
    price_max: int | None = None
    transmission: Sequence[str] | None = None
    sellers: Sequence[SellerKey] = ("loja", "concessionaria", "pf")
    attributes: Sequence[str] = ()
    geo: tuple[float, float, int] | None = (-23.5505199, -46.6333094, 50)
    page: int = 1
    order: int = 5
    display_per_page: int = 47
    tipoveiculo: str = "carros-usados"
    lkid: int = 1000


def _pipe_join(values: Sequence[str]) -> str:
    return "|".join(values)


def _estadocidade(filters: SearchFilters) -> str:
    city = filters.city_label or filters.city_slug.replace("-", " ").title()
    if city.lower().startswith("sao paulo") and filters.city_slug == "sao-paulo":
        city = "São Paulo"
    return f"{filters.state_label}-{filters.city_slug}"


def build_frontend_url(filters: SearchFilters) -> str:
    path = f"/carros-usados/{filters.state_slug}-{filters.city_slug}"
    if filters.make_slug:
        path += f"/{filters.make_slug}"
    if filters.model_slug:
        path += f"/{filters.model_slug}"

    query: dict[str, str | int] = {
        "lkid": filters.lkid,
        "tipoveiculo": filters.tipoveiculo,
        "o": filters.order,
        "page": filters.page,
    }

    if filters.geo:
        lat, lng, radius_km = filters.geo
        query["localizacao"] = f"{lat},{lng}x{radius_km}km"

    query["estadocidade"] = _estadocidade(filters)

    if filters.km_max is not None:
        query["kmate"] = filters.km_max
    if filters.km_min is not None:
        query["kmde"] = filters.km_min
    if filters.price_max is not None:
        query["precoate"] = filters.price_max
    if filters.price_min is not None:
        query["precode"] = filters.price_min
    if filters.year_from is not None:
        query["anode"] = filters.year_from
    if filters.year_to is not None:
        query["anoate"] = filters.year_to

    if filters.sellers:
        query["anunciante"] = _pipe_join(SELLER_LABELS[s] for s in filters.sellers)

    if filters.attributes:
        query["atributos"] = _pipe_join(filters.attributes)

    if filters.transmission:
        query["cambio"] = _pipe_join(filters.transmission)

    marca1 = filters.marca1
    if not marca1 and filters.make_slug:
        marca1 = MAKE_SLUG_TO_MARCA1.get(filters.make_slug.lower())
    if marca1:
        query["marca1"] = marca1
    if filters.modelo1:
        query["modelo1"] = filters.modelo1
    elif filters.model_slug and filters.model_slug.isalpha():
        query["modelo1"] = filters.model_slug.upper()

    return f"{BASE_URL}{path}?{urlencode(query)}"


def build_api_params(filters: SearchFilters) -> dict[str, Any]:
    frontend_url = build_frontend_url(filters)
    return {
        "url": frontend_url,
        "displayPerPage": filters.display_per_page,
        "actualPage": filters.page,
        "showMenu": "true",
        "showCount": "true",
        "showBreadCrumb": "true",
        "order": filters.order,
        "mediaZeroKm": "false",
    }


def build_search_request(filters: SearchFilters) -> tuple[str, dict[str, Any]]:
    return SEARCH_CAR_URL, build_api_params(filters)


def baseline_capture_filters() -> SearchFilters:
    """Reproduz o capture DevTools: SP 2020, km≤70k, preço≤60k, automático."""
    return SearchFilters(
        year_from=2020,
        year_to=2020,
        km_max=70000,
        price_max=60000,
        transmission=list(TRANSMISSION_AUTOMATIC),
        sellers=("loja", "concessionaria", "pf"),
        attributes=(
            "Todas as revisões feitas pela agenda do carro",
            "Todas as revisões feitas pela concessionária",
        ),
    )


def peugeot_2008_sp_filters() -> SearchFilters:
    return SearchFilters(
        make_slug="peugeot",
        model_slug="2008",
        marca1="PEUGEOT",
        modelo1="2008",
        year_from=2018,
        year_to=2022,
        km_max=100000,
        price_max=65000,
        transmission=list(TRANSMISSION_AUTOMATIC),
        sellers=("pf",),
        attributes=("Todas as revisões feitas pela concessionária",),
    )


def _parse_transmission(value: Any) -> list[str] | None:
    if value == "automatic":
        return list(TRANSMISSION_AUTOMATIC)
    if value == "manual":
        return list(TRANSMISSION_MANUAL)
    if isinstance(value, str) and value:
        return [value]
    if isinstance(value, (list, tuple)):
        return [str(v) for v in value if v]
    return None


def _parse_geo(value: Any) -> tuple[float, float, int] | None:
    if value is None:
        return None
    if isinstance(value, (list, tuple)) and len(value) == 3:
        return (float(value[0]), float(value[1]), int(value[2]))
    return None


def filters_from_dict(data: dict[str, Any]) -> SearchFilters:
    """Converte dict JSON (lane ou CLI) em SearchFilters."""
    transmission = _parse_transmission(data.get("transmission", "automatic"))
    if transmission is None:
        transmission = list(TRANSMISSION_AUTOMATIC)

    sellers_raw = data.get("sellers", ["pf", "loja", "concessionaria"])
    sellers: tuple[SellerKey, ...] = tuple(sellers_raw)  # type: ignore[assignment]

    geo = _parse_geo(data.get("geo"))
    if "geo" not in data and geo is None:
        geo = (-23.5505199, -46.6333094, 50)

    attrs = data.get("attributes")
    attributes: tuple[str, ...] = ()
    if isinstance(attrs, list) and attrs and isinstance(attrs[0], str):
        if attrs[0] not in ("agenda_ou_concessionaria", "concessionaria", "agenda"):
            attributes = tuple(attrs)

    return SearchFilters(
        state_slug=str(data.get("state_slug", "sp")),
        city_slug=str(data.get("city_slug", "sao-paulo")),
        state_label=str(data.get("state_label", "São Paulo")),
        city_label=data.get("city_label"),
        make_slug=data.get("make_slug"),
        model_slug=data.get("model_slug"),
        marca1=data.get("marca1"),
        modelo1=data.get("modelo1"),
        year_from=data.get("year_from"),
        year_to=data.get("year_to"),
        km_min=data.get("km_min"),
        km_max=data.get("km_max"),
        price_min=data.get("price_min"),
        price_max=data.get("price_max"),
        transmission=transmission,
        sellers=sellers,
        attributes=attributes,
        geo=geo,
        page=int(data.get("page", 1)),
        order=int(data.get("order", 5)),
        display_per_page=int(data.get("display_per_page", 47)),
        tipoveiculo=str(data.get("tipoveiculo", "carros-usados")),
        lkid=int(data.get("lkid", 1000)),
    )


def filters_to_dict(filters: SearchFilters) -> dict[str, Any]:
    """Serializa SearchFilters para dict JSON."""
    if filters.transmission == list(TRANSMISSION_AUTOMATIC):
        transmission: str | list[str] = "automatic"
    elif filters.transmission:
        transmission = list(filters.transmission)
    else:
        transmission = []

    data: dict[str, Any] = {
        "state_slug": filters.state_slug,
        "city_slug": filters.city_slug,
        "state_label": filters.state_label,
        "year_from": filters.year_from,
        "year_to": filters.year_to,
        "km_max": filters.km_max,
        "km_min": filters.km_min,
        "price_max": filters.price_max,
        "price_min": filters.price_min,
        "transmission": transmission,
        "sellers": list(filters.sellers),
        "attributes": list(filters.attributes),
        "order": filters.order,
        "display_per_page": filters.display_per_page,
    }
    if filters.city_label:
        data["city_label"] = filters.city_label
    if filters.make_slug:
        data["make_slug"] = filters.make_slug
    if filters.model_slug:
        data["model_slug"] = filters.model_slug
    if filters.marca1:
        data["marca1"] = filters.marca1
    if filters.modelo1:
        data["modelo1"] = filters.modelo1
    if filters.geo:
        data["geo"] = list(filters.geo)
    return data
