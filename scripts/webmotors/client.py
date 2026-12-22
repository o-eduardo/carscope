"""Cliente HTTP compartilhado para APIs Webmotors."""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import jwt
import requests
from dotenv import load_dotenv

BASE_URL = "https://www.webmotors.com.br"
SHOWROOM_URL = f"{BASE_URL}/api/extras/showroom"
SEARCH_CAR_URL = f"{BASE_URL}/api/search/car"
SAMPLES_DIR = Path(__file__).resolve().parents[1] / "samples"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/138.0.0.0 Safari/537.36"
)


def load_token(*, required: bool = False, cli_token: str | None = None) -> str | None:
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    token = (cli_token or os.environ.get("WEBMOTORS_AUTH_TOKEN") or "").strip()
    if token.lower().startswith("bearer "):
        token = token[7:].strip()
    if not token and required:
        print(
            "Erro: defina WEBMOTORS_AUTH_TOKEN no .env ou passe --token.",
            file=sys.stderr,
        )
        sys.exit(1)
    return token or None


def load_cookie() -> str | None:
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    cookie = (os.environ.get("WEBMOTORS_COOKIE") or "").strip()
    return cookie or None


def create_webmotors_session() -> requests.Session:
    """Session que NÃO herda HTTP(S)_PROXY do ambiente.

    O launcher às vezes sobe dentro de shells com proxy de sandbox
    (ex.: Cursor) apontando para 127.0.0.1 morto — aí todas as lanes
    falham com HTTP 0 em milissegundos e o report parece “vazio”.
    """
    session = requests.Session()
    session.trust_env = False
    return session


def mask_email(email: str | None) -> str:
    if not email or "@" not in email:
        return "(sem email)"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[0] + "*" * (len(local) - 2) + local[-1]
    return f"{masked_local}@{domain}"


def inspect_token(token: str, *, exit_on_expired: bool = True) -> dict[str, Any]:
    try:
        payload = jwt.decode(token, options={"verify_signature": False})
    except jwt.DecodeError as exc:
        print(f"Erro: token JWT inválido — {exc}", file=sys.stderr)
        sys.exit(1)

    exp = payload.get("exp")
    now = datetime.now(timezone.utc)
    remaining = None
    expired = False

    if isinstance(exp, (int, float)):
        exp_dt = datetime.fromtimestamp(exp, tz=timezone.utc)
        remaining = exp_dt - now
        expired = remaining.total_seconds() <= 0

    print("--- Token JWT ---")
    print(f"  email:     {mask_email(payload.get('email'))}")
    print(f"  token_use: {payload.get('token_use', '?')}")
    if exp:
        exp_dt = datetime.fromtimestamp(exp, tz=timezone.utc)
        print(f"  expira em: {exp_dt.astimezone().strftime('%Y-%m-%d %H:%M:%S %Z')}")
        if remaining is not None:
            hours, rem = divmod(int(remaining.total_seconds()), 3600)
            minutes, seconds = divmod(rem, 60)
            sign = "-" if expired else ""
            print(f"  restante:  {sign}{hours}h {minutes}m {seconds}s")
    print()

    if expired and exit_on_expired:
        print("Erro: token expirado.", file=sys.stderr)
        sys.exit(1)

    return payload


def build_headers(
    token: str | None = None,
    *,
    with_bearer: bool = False,
    referer: str | None = None,
    cookie: str | None = None,
) -> dict[str, str]:
    headers = {
        "accept": "application/json",
        "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        "accept-encoding": "gzip, deflate, br",
        "user-agent": USER_AGENT,
        "referer": referer or f"{BASE_URL}/carros-usados/sp-sao-paulo",
        "origin": BASE_URL,
        "sec-ch-ua": '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"macOS"',
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
    }
    if token:
        auth_value = f"Bearer {token}" if with_bearer else token
        headers["authorization"] = auth_value
    if cookie:
        headers["cookie"] = cookie
    return headers


def dig(obj: Any, *keys: str, default: Any = None) -> Any:
    current = obj
    for key in keys:
        if not isinstance(current, dict):
            return default
        current = current.get(key)
    return current if current is not None else default


def extract_vehicle_list(data: Any) -> list[Any]:
    if not isinstance(data, dict):
        return []
    for key in ("SearchResults", "results", "Results", "Items", "items", "data", "vehicles"):
        value = data.get(key)
        if isinstance(value, list):
            return value
    for value in data.values():
        if isinstance(value, list) and value and isinstance(value[0], dict):
            return value
    return []


def listing_id(item: dict[str, Any]) -> str:
    return str(
        item.get("UniqueId")
        or item.get("advertise_id")
        or item.get("guid")
        or item.get("id")
        or ""
    )


def summarize_listing(item: Any) -> dict[str, str]:
    if not isinstance(item, dict):
        return {
            "marca": "?",
            "modelo": "?",
            "ano": "?",
            "preco": "?",
            "km": "?",
            "cidade": "?",
            "vendedor": "?",
            "fipe": "?",
            "good_deal": "?",
        }

    spec = item.get("Specification") or item.get("specification") or {}
    prices = item.get("Prices") or item.get("prices") or {}
    seller = item.get("Seller") or item.get("seller") or item.get("Dealer") or {}

    make = (
        item.get("brand")
        or dig(spec, "Make", "Value")
        or dig(item, "Make", "Value")
        or item.get("make")
        or "?"
    )
    model = (
        item.get("model")
        or dig(spec, "Model", "Value")
        or dig(item, "Model", "Value")
        or "?"
    )
    year = (
        item.get("year_model")
        or item.get("year_fabrication")
        or spec.get("YearModel")
        or spec.get("YearFabrication")
        or item.get("year")
        or "?"
    )
    price = prices.get("Price") or prices.get("SearchPrice") or item.get("price") or "?"
    km = item.get("odometer") or spec.get("Odometer") or item.get("km") or "?"
    city = item.get("city") or seller.get("City") or dig(item, "City", "Value") or "?"
    seller_type = (
        seller.get("SellerType")
        or item.get("seller_type")
        or dig(seller, "AdType", "Value")
        or "?"
    )
    fipe = item.get("FipePercent") if item.get("FipePercent") is not None else "?"
    good_deal = item.get("GoodDeal") if item.get("GoodDeal") is not None else "?"

    return {
        "marca": str(make),
        "modelo": str(model),
        "ano": str(year),
        "preco": str(price),
        "km": str(km),
        "cidade": str(city),
        "vendedor": str(seller_type),
        "fipe": str(fipe),
        "good_deal": str(good_deal),
    }


def save_sample(name: str, content: Any, *, raw_text: str | None = None) -> Path:
    SAMPLES_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    if raw_text is not None:
        path = SAMPLES_DIR / f"{name}-{timestamp}.txt"
        path.write_text(raw_text, encoding="utf-8")
    else:
        path = SAMPLES_DIR / f"{name}-{timestamp}.json"
        path.write_text(json.dumps(content, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def fetch_json(
    session: requests.Session,
    url: str,
    params: dict[str, Any],
    *,
    token: str | None = None,
    cookie: str | None = None,
    referer: str | None = None,
    delay_ms: int = 400,
) -> tuple[int, Any | None, float, str | None]:
    """GET JSON. Tenta sem Bearer, depois com Bearer se 401 e token presente."""
    attempts: list[tuple[str | None, bool]] = [(token, False)]
    if token:
        attempts.append((token, True))

    last_status = 0
    last_raw: str | None = None
    last_elapsed = 0.0

    for auth_token, with_bearer in attempts:
        if auth_token is None and with_bearer:
            continue
        headers = build_headers(auth_token, with_bearer=with_bearer, referer=referer, cookie=cookie)
        start = time.perf_counter()
        try:
            response = session.get(url, headers=headers, params=params, timeout=30)
        except requests.RequestException as exc:
            print(f"Erro de rede: {exc}", file=sys.stderr)
            return 0, None, 0.0, f"rede: {exc}"
        last_elapsed = (time.perf_counter() - start) * 1000
        last_status = response.status_code

        if response.status_code == 401 and token and not with_bearer:
            continue
        if response.status_code == 429:
            time.sleep(3)
            continue

        try:
            if delay_ms > 0:
                time.sleep(delay_ms / 1000)
            return response.status_code, response.json(), last_elapsed, None
        except json.JSONDecodeError:
            last_raw = response.text
            return response.status_code, None, last_elapsed, last_raw

    return last_status, None, last_elapsed, last_raw
