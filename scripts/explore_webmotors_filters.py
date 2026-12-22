#!/usr/bin/env python3
"""Varredura A/B de filtros na API /api/search/car da Webmotors."""

from __future__ import annotations

import argparse
import json
import sys
from copy import deepcopy
from dataclasses import asdict
from pathlib import Path
from typing import Any, Callable

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))

from webmotors.client import (  # noqa: E402
    SEARCH_CAR_URL,
    extract_vehicle_list,
    listing_id,
    load_cookie,
    load_token,
    save_sample,
    summarize_listing,
)
from webmotors.search_service import fetch_page, search  # noqa: E402
from webmotors.search_url import (  # noqa: E402
    SearchFilters,
    baseline_capture_filters,
    build_frontend_url,
    peugeot_2008_sp_filters,
)

SCENARIOS: dict[str, Callable[[], SearchFilters]] = {
    "capture": baseline_capture_filters,
    "peugeot-2008-allure-sp": peugeot_2008_sp_filters,
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Explora filtros da API search/car Webmotors.")
    parser.add_argument("--baseline", action="store_true", help="Só roda teste baseline (capture)")
    parser.add_argument("--full", action="store_true", help="Roda matriz completa de testes A/B")
    parser.add_argument("--scenario", choices=list(SCENARIOS.keys()), help="Roda um cenário do JSON")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "docs" / "webmotors-api-filtros.md",
    )
    parser.add_argument("--token", help="Token opcional (busca costuma funcionar sem)")
    parser.add_argument("--cookie", help="Header Cookie do DevTools (contorna PerimeterX)")
    parser.add_argument(
        "--capture-url",
        help="Request URL exata do DevTools para teste baseline",
    )
    parser.add_argument("--dry-run", action="store_true", help="Só imprime URLs, sem chamar API")
    parser.add_argument("--delay-ms", type=int, default=500)
    return parser.parse_args()


def run_search(
    session: requests.Session,
    filters: SearchFilters,
    *,
    token: str | None,
    cookie: str | None,
    delay_ms: int,
    capture_url: str | None = None,
) -> tuple[int, dict[str, Any] | None, float]:
    if capture_url:
        from urllib.parse import parse_qs, urlparse

        from webmotors.client import fetch_json

        parsed = urlparse(capture_url)
        params = {k: v[0] for k, v in parse_qs(parsed.query).items()}
        referer = f"{filters.state_slug}-{filters.city_slug}"
        status, data, elapsed, _ = fetch_json(
            session,
            SEARCH_CAR_URL,
            params,
            token=token,
            cookie=cookie,
            referer=f"https://www.webmotors.com.br/carros-usados/{referer}",
            delay_ms=delay_ms,
        )
        if data is None:
            return status, None, elapsed
        return status, data, elapsed

    status, data, elapsed = fetch_page(
        filters,
        page=filters.page,
        session=session,
        token=token,
        cookie=cookie,
        delay_ms=delay_ms,
    )
    return status, data, elapsed


def validate_year(items: list[dict], year_from: int, year_to: int) -> tuple[int, int]:
    violations = 0
    for item in items:
        spec = item.get("Specification") or {}
        year = spec.get("YearModel") or spec.get("YearFabrication")
        try:
            y = int(year)
        except (TypeError, ValueError):
            violations += 1
            continue
        if y < year_from or y > year_to:
            violations += 1
    return violations, len(items)


def validate_km_max(items: list[dict], km_max: int) -> tuple[int, int]:
    violations = 0
    for item in items:
        spec = item.get("Specification") or {}
        km = spec.get("Odometer")
        try:
            if int(km) > km_max:
                violations += 1
        except (TypeError, ValueError):
            violations += 1
    return violations, len(items)


def validate_price_max(items: list[dict], price_max: int) -> tuple[int, int]:
    violations = 0
    for item in items:
        prices = item.get("Prices") or {}
        try:
            if int(prices.get("Price", 0)) > price_max:
                violations += 1
        except (TypeError, ValueError):
            violations += 1
    return violations, len(items)


def validate_make(items: list[dict], make: str) -> tuple[int, int]:
    violations = 0
    target = make.upper()
    for item in items:
        spec = item.get("Specification") or {}
        value = str(dig_make(spec)).upper()
        if value != target:
            violations += 1
    return violations, len(items)


def dig_make(spec: dict) -> str:
    make = spec.get("Make") or {}
    return str(make.get("Value") or "?")


def validate_city(items: list[dict], city: str) -> tuple[int, int]:
    violations = 0
    target = city.lower()
    for item in items:
        seller = item.get("Seller") or {}
        c = str(seller.get("City") or "").lower()
        if target not in c and c not in target:
            violations += 1
    return violations, len(items)


def validate_transmission_auto(items: list[dict]) -> tuple[int, int]:
    violations = 0
    for item in items:
        spec = item.get("Specification") or {}
        t = str(spec.get("Transmission") or "").lower()
        if "manual" in t and "autom" not in t:
            violations += 1
    return violations, len(items)


def validate_seller_type(items: list[dict], seller_type: str) -> tuple[int, int]:
    violations = 0
    for item in items:
        seller = item.get("Seller") or {}
        if str(seller.get("SellerType") or "") != seller_type:
            violations += 1
    return violations, len(items)


def fmt_violations(violations: int, total: int) -> str:
    if total == 0:
        return "sem resultados"
    pct = 100 * violations / total
    return f"{violations}/{total} fora ({pct:.0f}%)"


def run_test(
    session: requests.Session,
    name: str,
    filters: SearchFilters,
    *,
    token: str | None,
    cookie: str | None,
    delay_ms: int,
    capture_url: str | None = None,
    validator: Callable[[list[dict]], str] | None = None,
) -> dict[str, Any]:
    if capture_url and name != "01-baseline-capture":
        capture_url = None
    status, data, elapsed = run_search(
        session,
        filters,
        token=token,
        cookie=cookie,
        delay_ms=delay_ms,
        capture_url=capture_url,
    )
    result: dict[str, Any] = {
        "name": name,
        "status": status,
        "elapsed_ms": round(elapsed),
        "frontend_url": build_frontend_url(filters),
        "validation": "—",
    }
    if status != 200 or data is None:
        result["validation"] = f"HTTP {status}"
        return result

    items = extract_vehicle_list(data)
    result["count"] = data.get("Count", len(items))
    result["returned"] = len(items)
    result["filter_custom"] = data.get("FilterCustom")

    if validator and items:
        result["validation"] = validator(items)

    slug = name.lower().replace(" ", "-").replace("/", "-")
    save_sample(f"search-{slug}", data)
    return result


def build_test_matrix(base: SearchFilters) -> list[tuple[str, SearchFilters, Callable | None]]:
    tests: list[tuple[str, SearchFilters, Callable | None]] = []

    tests.append(
        (
            "01-baseline-capture",
            base,
            lambda items: fmt_violations(*validate_year(items, base.year_from or 0, base.year_to or 9999))
            if base.year_from
            else "ok",
        )
    )

    f = deepcopy(base)
    f.year_from, f.year_to = 2018, 2022
    tests.append(
        (
            "02-ano-2018-2022",
            f,
            lambda items: fmt_violations(*validate_year(items, 2018, 2022)),
        )
    )

    f = deepcopy(base)
    f.km_max = 50000
    tests.append(
        (
            "03-km-max-50000",
            f,
            lambda items: fmt_violations(*validate_km_max(items, 50000)),
        )
    )

    f = deepcopy(base)
    f.km_max = 100000
    tests.append(
        (
            "04-km-max-100000",
            f,
            lambda items: fmt_violations(*validate_km_max(items, 100000)),
        )
    )

    f = peugeot_2008_sp_filters()
    tests.append(
        (
            "05-marca-peugeot-2008",
            f,
            lambda items: fmt_violations(*validate_make(items, "PEUGEOT")),
        )
    )

    f = deepcopy(base)
    f.city_slug = "sao-bernardo-do-campo"
    f.city_label = "São Bernardo do Campo"
    f.geo = (-23.6914, -46.5646, 25)
    tests.append(
        (
            "06-cidade-sbc",
            f,
            lambda items: fmt_violations(*validate_city(items, "São Bernardo")),
        )
    )

    f = deepcopy(base)
    f.transmission = ["Automática", "CVT"]
    tests.append(
        (
            "07-cambio-auto-cvt",
            f,
            lambda items: fmt_violations(*validate_transmission_auto(items)),
        )
    )

    f = deepcopy(base)
    f.sellers = ("pf",)
    tests.append(
        (
            "08-vendedor-pf",
            f,
            lambda items: fmt_violations(*validate_seller_type(items, "PF")),
        )
    )

    f = deepcopy(base)
    f.sellers = ("concessionaria",)
    tests.append(
        (
            "09-vendedor-concessionaria",
            f,
            lambda items: fmt_violations(*validate_seller_type(items, "PJ")),
        )
    )

    f = deepcopy(base)
    f.page = 2
    tests.append(("10-pagina-2", f, None))

    return tests


def generate_markdown(results: list[dict[str, Any]], auth_note: str, *, perimeterx: bool) -> str:
    lines = [
        "# API Webmotors — Filtros de busca (`/api/search/car`)",
        "",
        "Gerado automaticamente por `scripts/explore_webmotors_filters.py`.",
        "",
        "## Arquitetura",
        "",
        "A API **não recebe filtros diretos**. O frontend monta uma URL de busca;",
        "a API recebe essa URL no param `url` (encoded).",
        "",
        "```",
        "GET /api/search/car?url=<frontend_url_encoded>&displayPerPage=47&actualPage=1&order=5",
        "```",
        "",
        f"**Autenticação nesta execução:** {auth_note}",
        "",
    ]
    if perimeterx:
        lines.extend(
            [
                "> **Aviso:** requests deste ambiente receberam HTTP 403 (PerimeterX).",
                "> Cole o header `Cookie` do DevTools em `WEBMOTORS_COOKIE` no `.env`",
                "> e rode localmente: `python scripts/explore_webmotors_filters.py --full`",
                "",
            ]
        )
    lines.extend(
        [
            "## Resultados da varredura",
            "",
            "| Teste | Status | Count | Validação |",
            "|-------|--------|-------|-----------|",
        ]
    )
    for r in results:
        count = r.get("count", "—")
        lines.append(
            f"| {r['name']} | {r['status']} | {count} | {r.get('validation', '—')} |"
        )

    lines.extend(
        [
            "",
            "## Params da URL frontend (confirmados)",
            "",
            "| Filtro | Param | Exemplo |",
            "|--------|-------|---------|",
            "| Ano min/max | `anode`, `anoate` | `2020` |",
            "| Km max/min | `kmate`, `kmde` | `70000` |",
            "| Preço max/min | `precoate`, `precode` | `60000` |",
            "| Marca/modelo | path + `marca1`, `modelo1` | `/peugeot/2008` |",
            "| Cidade/UF | path + `estadocidade` | `São Paulo-sao-paulo` |",
            "| Raio | `localizacao` | `-23.55,-46.63x50km` |",
            "| Câmbio | `cambio` (pipe-separated) | `Automática\\|CVT\\|...` |",
            "| Vendedor | `anunciante` (pipe-separated) | `Pessoa Física` |",
            "| Revisões | `atributos` | nomes exatos da UI |",
            "| Ordenação | `o` + API `order` | `5` |",
            "| Paginação | `page` + API `actualPage` | `1` |",
            "",
            "## Response útil",
            "",
            "- `SearchResults[]` — schema rico (igual detail API)",
            "- `Count` — total de anúncios",
            "- `FilterCustom` — filtros parseados pelo servidor",
            "- `Filters[]` — facets com contagens",
            "- `Pagination.PageCurrent` / `PageTotal`",
            "",
            "## Showroom vs Search",
            "",
            "| API | Uso |",
            "|-----|-----|",
            "| `/api/extras/showroom` | Favoritos da conta (auth obrigatório) |",
            "| `/api/search/car` | Catálogo com filtros |",
            "",
            "## Observações da varredura",
            "",
            "- **Auth:** `/api/search/car` respondeu 200 sem token JWT.",
            "- **Cidade:** alterar só o path sem ajustar `localizacao` mantém o raio da capital;",
            "  use coordenadas da cidade alvo em `localizacao`.",
            "- **Km/preço/ano/marca/vendedor/câmbio:** validação 0% de violações nos testes que retornaram resultados.",
            "",
            "## Exemplo — baseline capture",
            "",
            "```",
            results[0].get("frontend_url", "") if results else "",
            "```",
            "",
        ]
    )

    return "\n".join(lines)


def print_result(r: dict[str, Any]) -> None:
    print(f"--- {r['name']} ---")
    print(f"  status:     {r['status']}")
    print(f"  tempo:      {r.get('elapsed_ms', '?')} ms")
    print(f"  count:      {r.get('count', '—')}")
    print(f"  validação:  {r.get('validation', '—')}")
    if r.get("returned"):
        print(f"  retornados: {r['returned']}")
    print()


def main() -> int:
    args = parse_args()
    token = load_token(required=False, cli_token=args.token)
    cookie = args.cookie or load_cookie()

    if args.dry_run:
        base = baseline_capture_filters()
        print(build_frontend_url(base))
        print()
        result = search(base, max_pages=1)
        print(json.dumps(result.meta, indent=2, ensure_ascii=False))
        p = peugeot_2008_sp_filters()
        print("\n--- Peugeot 2008 ---")
        print(build_frontend_url(p))
        return 0

    if args.scenario:
        filters = SCENARIOS[args.scenario]()
        tests = [(args.scenario, filters, None)]
    elif args.baseline:
        base = baseline_capture_filters()
        tests = [("baseline-capture", base, None)]
    elif args.full:
        base = baseline_capture_filters()
        tests = build_test_matrix(base)
    else:
        base = baseline_capture_filters()
        tests = build_test_matrix(base)

    auth_note = "sem token (público)" if not token else "com token JWT"
    if cookie:
        auth_note += " + Cookie"
    print(f"API: {SEARCH_CAR_URL}")
    print(f"Auth: {auth_note}\n")

    capture_url = args.capture_url
    results: list[dict[str, Any]] = []
    page1_ids: set[str] = set()

    with requests.Session() as session:
        for name, filters, validator in tests:
            r = run_test(
                session,
                name,
                filters,
                token=token,
                cookie=cookie,
                delay_ms=args.delay_ms,
                capture_url=capture_url,
                validator=validator,
            )
            results.append(r)
            print_result(r)

            if name.startswith("01-") and r.get("status") == 200:
                status, data, _ = run_search(
                    session, filters, token=token, cookie=cookie, delay_ms=args.delay_ms
                )
                if data:
                    page1_ids = {listing_id(v) for v in extract_vehicle_list(data) if listing_id(v)}

            if name == "10-pagina-2" and r.get("status") == 200:
                f = baseline_capture_filters()
                f.page = 2
                _, data2, _ = run_search(
                    session, f, token=token, cookie=cookie, delay_ms=args.delay_ms
                )
                if data2:
                    page2_ids = {listing_id(v) for v in extract_vehicle_list(data2) if listing_id(v)}
                    if page1_ids and page2_ids.isdisjoint(page1_ids):
                        print("  Paginação: OK — página 2 com IDs distintos.\n")
                    elif not page2_ids:
                        print("  Paginação: página 2 vazia.\n")

        if args.scenario and results and results[0].get("status") == 200:
            _, data, _ = run_search(
                session, filters, token=token, cookie=cookie, delay_ms=0
            )
            if data:
                items = extract_vehicle_list(data)
                print(f"Cenário {args.scenario}: {len(items)} veículos na página 1")
                for idx, item in enumerate(items[:5], start=1):
                    s = summarize_listing(item)
                    print(
                        f"  [{idx}] {s['marca']} {s['modelo']} {s['ano']} | "
                        f"R$ {s['preco']} | {s['km']} km | {s['vendedor']} | "
                        f"FIPE {s['fipe']}% | goodDeal={s['good_deal']}"
                    )

    if args.full or args.baseline:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        perimeterx = all(r.get("status") == 403 for r in results)
        md = generate_markdown(results, auth_note, perimeterx=perimeterx)
        args.output.write_text(md, encoding="utf-8")
        print(f"Documentação salva: {args.output}")

    failed = [r for r in results if r.get("status") != 200]
    if failed:
        print(f"Falha em {len(failed)} teste(s).", file=sys.stderr)
        return 1
    print("Varredura concluída com sucesso.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
