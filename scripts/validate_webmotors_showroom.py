#!/usr/bin/env python3
"""Valida acesso autenticado à API Showroom da Webmotors."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))

from webmotors.client import (  # noqa: E402
    SHOWROOM_URL,
    extract_vehicle_list,
    fetch_json,
    inspect_token,
    listing_id,
    load_token,
    save_sample,
    summarize_listing,
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Valida acesso à API Showroom da Webmotors com token do DevTools."
    )
    parser.add_argument("--token", help="JWT (alternativa a WEBMOTORS_AUTH_TOKEN no .env)")
    parser.add_argument("--vehicle-type", type=int, default=1)
    parser.add_argument("--page", type=int, default=1)
    parser.add_argument("--per-page", type=int, default=25)
    parser.add_argument("--sort", type=int, default=1)
    parser.add_argument("--site", default="true", choices=["true", "false"])
    parser.add_argument("--skip-pagination", action="store_true")
    return parser.parse_args()


def build_showroom_params(args: argparse.Namespace, page: int) -> dict[str, str | int]:
    return {
        "vehicle_type": args.vehicle_type,
        "actual_page": page,
        "display_per_page": args.per_page,
        "sort": args.sort,
        "site": args.site,
    }


def print_summary(label: str, data: dict, elapsed_ms: float, status: int) -> list[dict]:
    print(f"--- {label} ---")
    print(f"  status:     {status}")
    print(f"  tempo:      {elapsed_ms:.0f} ms")
    print(f"  chaves:     {', '.join(sorted(data.keys()))}")
    vehicles = extract_vehicle_list(data)
    print(f"  veículos:   {len(vehicles)}")

    for idx, vehicle in enumerate(vehicles[:3], start=1):
        s = summarize_listing(vehicle)
        print(
            f"  [{idx}] {s['marca']} {s['modelo']} {s['ano']} | "
            f"R$ {s['preco']} | {s['km']} km | {s['cidade']}"
        )
    print()
    return vehicles


def main() -> int:
    args = parse_args()
    token = load_token(required=True, cli_token=args.token)
    inspect_token(token)

    params_page1 = build_showroom_params(args, args.page)
    print("--- Request ---")
    print(f"  URL:    {SHOWROOM_URL}")
    print(f"  params: {params_page1}\n")

    ok = True
    page1_ids: set[str] = set()

    with requests.Session() as session:
        status1, data1, elapsed1, raw1 = fetch_json(
            session, SHOWROOM_URL, params_page1, token=token, delay_ms=0
        )
        print("  Autenticação: token direto (sem Bearer, com fallback)")

        if status1 != 200 or data1 is None:
            if raw1:
                print(f"  Resposta salva: {save_sample('showroom-page1', None, raw_text=raw1)}")
            return 1

        path1 = save_sample("showroom-page1", data1)
        vehicles1 = print_summary("Página 1", data1, elapsed1, status1)
        print(f"  Amostra salva: {path1}")
        page1_ids = {listing_id(v) for v in vehicles1 if listing_id(v)}

        if not args.skip_pagination:
            params_page2 = build_showroom_params(args, args.page + 1)
            status2, data2, elapsed2, raw2 = fetch_json(
                session, SHOWROOM_URL, params_page2, token=token, delay_ms=0
            )
            if status2 != 200 or data2 is None:
                if raw2:
                    print(f"  Resposta salva: {save_sample('showroom-page2', None, raw_text=raw2)}")
                ok = False
            else:
                path2 = save_sample("showroom-page2", data2)
                vehicles2 = print_summary("Página 2", data2, elapsed2, status2)
                print(f"  Amostra salva: {path2}")
                page2_ids = {listing_id(v) for v in vehicles2 if listing_id(v)}
                if not vehicles2:
                    print("  Paginação: página 2 vazia.")
                elif page1_ids.isdisjoint(page2_ids):
                    print("  Paginação: OK — IDs diferentes entre páginas.")
                elif page1_ids & page2_ids:
                    print("  Paginação: aviso — IDs repetidos.")

    print()
    if ok:
        print("Resultado: SUCESSO — API Showroom acessível com o token informado.")
        return 0
    print("Resultado: FALHA.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
