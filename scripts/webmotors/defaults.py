"""Defaults operacionais Car Hunter (São Paulo)."""

from .search_url import TRANSMISSION_AUTOMATIC

SP_GEO = (-23.5505199, -46.6333094, 50)
SP_STATE_SLUG = "sp"
SP_CITY_SLUG = "sao-paulo"
SP_STATE_LABEL = "São Paulo"

DEFAULT_TRANSMISSION = list(TRANSMISSION_AUTOMATIC)
MAX_COMPRA = 60000
PRECOATE_FOLGA = 2000
MAX_PRECOATE = MAX_COMPRA + PRECOATE_FOLGA
FIPE_ACHADO_MAX = 98
FIPE_LEAD_QUENTE_MAX = 95
# FIPE abaixo deste % = "preço bom demais": desconto grande o bastante para
# exigir investigação de origem (sinistro, leilão, débitos). Vira atenção, não lead.
FIPE_SUSPEITO_MAX = 80
HOT_PRECO_LIMITE = 47000
HOT_ANO_MINIMO = 2018

EXCLUDED_MAKES = frozenset({"RENAULT", "FORD"})
DISCOURAGED_MAKES = frozenset({"CHERY", "JAC", "CAOA CHERY", "CAOA"})
EXCLUDED_MODELS = frozenset({
    "MOBI", "AIRCROSS", "FOX", "UP", "ONIX", "C3",
    "TUCSON", "PICANTO", "SPIN", "PALIO",
})

PEUGEOT_MAKE = "PEUGEOT"
PEUGEOT_ALLOWED_MODELS = frozenset({"208", "2008"})
PEUGEOT_MIN_YEAR = 2019

EXCLUDED_CAMBIO_EXACT = frozenset({
    "automatizada",
    "automatizado",
    "semi-automática",
    "semi-automatica",
})

EXCLUDED_TRANSMISSION_KEYWORDS = (
    "automatizado",
    "i-motion",
    "i motion",
    "dualogic",
    "easytronic",
    "powershift",
    "power shift",
    " al4",
    " at8",
    "/al4",
    "/at8",
)

# Frases / palavras (substring no texto normalizado sem acento)
# Leilão (qualquer) e Alienado são risco duro via flags estruturados + texto em triage.py
RISK_KEYWORDS = (
    "limpa patio",
    "recuperado",
    "recuperado de roubo",
    "recuperado de furto",
    "historico de roubo",
    "historico de furto",
    "sinistro",
    "sinistrado",
    "indenizacao integral",
    "perda total",
    "media monta",
    "grande monta",
    "pequena monta",
    "sucata",
    "salvado",
    "recuperavel",
    "restricao judicial",
    "restricao administrativa",
    "chassi remarcado",
    "motor remarcado",
    "chassi remarc",
    "motor remarc",
)

# Tokens curtos: só match com word-boundary
RISK_KEYWORD_WORDS = frozenset({"pt"})

# Atenção (não descarta) — estado / pós-venda fraco (leilão e alienado viraram descarte)
ATTENTION_KEYWORDS = (
    "repasse",
    "repasse no estado",
    "sem garantia",
    "sem revisao",
    "precisa fazer",
    "pequenos reparos",
    "alguns detalhes",
    "pequenos detalhes",
    "detalhes a fazer",
)

# Negações: texto fala de leilão para negar passagem — não descartar
LEILAO_NEGATION_PATTERNS = (
    "sem leilao",
    "nao e de leilao",
    "nao e leilao",
    "nunca foi a leilao",
    "nunca foi de leilao",
    "sem passagem por leilao",
    "sem historico de leilao",
    "sem passagem de leilao",
)

REPASSE_KEYWORDS = RISK_KEYWORDS  # alias legado
MANUAL_MARKERS = ("manual",)

REVISAO_AGENDA = "Todas as revisões feitas pela agenda do carro"
REVISAO_CONCESSIONARIA = "Todas as revisões feitas pela concessionária"
REVISAO_AGENDA_OU_CONC = [REVISAO_AGENDA, REVISAO_CONCESSIONARIA]

ATTRIBUTE_ALIASES: dict[str, list[str]] = {
    "agenda_ou_concessionaria": REVISAO_AGENDA_OU_CONC,
    "concessionaria": [REVISAO_CONCESSIONARIA],
    "agenda": [REVISAO_AGENDA],
}

IMAGE_BASE = "https://image.webmotors.com.br/_fotos/AnuncioUsados/gigante/"
