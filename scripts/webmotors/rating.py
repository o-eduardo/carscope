"""Rating proxy Car Hunter — espelho de src/utils/ratingEngine.js + getTaxaMensal.

Usa taxa por ano (Santander default) porque o hunt não tem cotação real de banco.
A letra tende a bater com a garagem; o score exato pode divergir após cenário Itaú.
"""

from __future__ import annotations

import unicodedata
from datetime import datetime
from typing import Any

from .normalize import VehicleListing

PESOS = {
    "ano": 0.25,
    "kmAnual": 0.20,
    "kmAbsoluto": 0.15,
    "taxa": 0.15,
    "marca": 0.10,
    "cambio": 0.07,
    "historico": 0.05,
    "vendedor": 0.03,
}

CONFIABILIDADE_MARCA = {
    "toyota": 100,
    "honda": 100,
    "hyundai": 75,
    "kia": 75,
    "volkswagen": 75,
    "chevrolet": 75,
    "fiat": 60,
    "nissan": 60,
    "renault": 60,
    "peugeot": 45,
    "citroen": 45,
    "chery": 35,
    "jac": 35,
    "ford": 20,
}

MARCAS_CVT_CONSOLIDADO = frozenset({"honda", "nissan"})
AJUSTE_LEILAO_FINANCEIRA = -8
PROMOTE_LETRAS = frozenset({"A", "B"})


def normalizar_marca(marca: str) -> str:
    text = unicodedata.normalize("NFD", str(marca or ""))
    ascii_text = text.encode("ascii", "ignore").decode("ascii").lower()
    ascii_text = ascii_text.replace("caoa chery", "chery").replace("caoa", "chery")
    return ascii_text.strip()


def get_taxa_mensal(ano_carro: int | None, banco: str = "santander") -> float:
    """Espelho de calculations.js getTaxaMensal."""
    ano = int(ano_carro) if ano_carro else 0
    if not ano:
        return 0.0201
    if banco == "itau":
        if ano >= 2022:
            return 0.0195
        if ano >= 2020:
            return 0.0217
        if ano >= 2018:
            return 0.0246
        return 0.0275
    if ano >= 2022:
        return 0.0201
    if ano >= 2020:
        return 0.0217
    if ano >= 2018:
        return 0.0243
    if ano >= 2016:
        return 0.0260
    return 0.0275


def pontuar_ano(ano: int) -> int:
    if ano >= 2023:
        return 100
    tabela = {2022: 95, 2021: 88, 2020: 80, 2019: 65, 2018: 50, 2017: 35}
    return tabela.get(ano, 20)


def pontuar_km_anual(km_total: float, ano_carro: int) -> int:
    ano_atual = datetime.now().year
    anos = max(ano_atual - int(ano_carro or 0), 1)
    km_anual = float(km_total or 0) / anos
    if km_anual <= 10000:
        return 100
    if km_anual <= 14000:
        return 85
    if km_anual <= 20000:
        return 65
    if km_anual <= 30000:
        return 40
    return 10


def pontuar_km_absoluto(km: float) -> int:
    k = float(km or 0)
    if k <= 40000:
        return 100
    if k <= 70000:
        return 80
    if k <= 100000:
        return 55
    if k <= 130000:
        return 30
    return 10


def pontuar_taxa(taxa_mensal: float) -> int:
    t = float(taxa_mensal)
    if t <= 0.0195:
        return 100
    if t <= 0.0201:
        return 90
    if t <= 0.0217:
        return 75
    if t <= 0.0243:
        return 55
    if t <= 0.0275:
        return 35
    return 15


def pontuar_marca(marca: str) -> int:
    return CONFIABILIDADE_MARCA.get(normalizar_marca(marca), 35)


def map_cambio(cambio: str) -> str:
    t = str(cambio or "").lower()
    if "cvt" in t:
        return "cvt"
    if "manual" in t:
        return "manual"
    if "autom" in t:
        return "automatico"
    return "automatico"


def pontuar_cambio(tipo_cambio: str, marca: str) -> int:
    tc = str(tipo_cambio or "").lower()
    if tc == "automatico":
        return 100
    if tc == "manual":
        return 60
    if tc == "cvt":
        return 90 if normalizar_marca(marca) in MARCAS_CVT_CONSOLIDADO else 65
    return 60


def derive_historico(revisao_agenda: bool, revisao_concessionaria: bool) -> str:
    if revisao_concessionaria:
        return "completo"
    if revisao_agenda:
        return "parcial"
    return "nenhum"


def pontuar_historico(historico: str | bool) -> int:
    if historico is True:
        return 100
    if historico is False:
        return 20
    return {"completo": 100, "parcial": 60, "vistoria": 40, "nenhum": 20}.get(str(historico), 20)


def map_vendedor(vendedor_tipo: str) -> str:
    t = str(vendedor_tipo or "").upper()
    if t in ("PJ", "LOJA") or "LOJA" in t or "CONCESS" in t:
        return "loja"
    if t == "PF" or "PESSOA" in t:
        return "pessoa_fisica"
    return "pessoa_fisica"


def pontuar_vendedor(tipo_vendedor: str) -> int:
    if tipo_vendedor == "loja":
        return 80
    return 70


def get_rating_letra(score: int) -> str:
    if score >= 85:
        return "A"
    if score >= 70:
        return "B"
    if score >= 50:
        return "C"
    return "D"


def vehicle_year(vehicle: VehicleListing) -> int:
    return int(vehicle.ano_modelo or vehicle.ano_fabricacao or 0)


def calcular_rating_proxy(
    vehicle: VehicleListing,
    *,
    banco: str = "santander",
    leilao_financeira: bool = False,
) -> dict[str, Any]:
    """Rating proxy a partir do listing Webmotors."""
    ano = vehicle_year(vehicle)
    km = float(vehicle.km or 0)
    taxa = get_taxa_mensal(ano, banco)
    tipo_cambio = map_cambio(vehicle.cambio)
    historico = derive_historico(vehicle.revisao_agenda, vehicle.revisao_concessionaria)
    tipo_vendedor = map_vendedor(vehicle.vendedor_tipo)

    pontos = {
        "ano": pontuar_ano(ano),
        "kmAnual": pontuar_km_anual(km, ano),
        "kmAbsoluto": pontuar_km_absoluto(km),
        "taxa": pontuar_taxa(taxa),
        "marca": pontuar_marca(vehicle.marca),
        "cambio": pontuar_cambio(tipo_cambio, vehicle.marca),
        "historico": pontuar_historico(historico),
        "vendedor": pontuar_vendedor(tipo_vendedor),
    }
    score_raw = sum(pontos[k] * PESOS[k] for k in PESOS)
    ajuste = AJUSTE_LEILAO_FINANCEIRA if leilao_financeira else 0
    score = max(0, min(100, round(score_raw) + ajuste))
    letra = get_rating_letra(score)
    return {
        "elegivel": True,
        "score": score,
        "letra": letra,
        "taxa_usada": taxa,
        "taxa_proxy": True,
        "banco_proxy": banco,
        "promovivel": letra in PROMOTE_LETRAS,
        "pontos": pontos,
        "tipo_cambio": tipo_cambio,
        "historico": historico,
        "tipo_vendedor": tipo_vendedor,
    }
