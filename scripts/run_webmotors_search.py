#!/usr/bin/env python3
"""CLI de busca pura Webmotors (lanes Car Hunter).

Para sync, triagem e relatório de achados use: python scripts/run_car_hunter_report.py
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from webmotors.client import load_cookie, load_token  # noqa: E402
from webmotors.lane import (  # noqa: E402
    get_enabled_lanes,
    get_lane,
    load_lanes_file,
    resolve_schedule,
)
from webmotors.search_service import AggregatedResult, SearchResult, search, search_lane, search_lanes  # noqa: E402
from webmotors.search_url import SearchFilters, build_frontend_url, build_search_request, filters_from_dict  # noqa: E402

DEFAULT_LANES_FILE = Path(__file__).resolve().parent / "lanes.json"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Busca Webmotors por lane ou filtros JSON. "
            "Sem argumentos = todas as lanes enabled (schedule daily)."
        )
    )
    parser.add_argument("--lane", help="ID de uma lane (ex: OBV-55K)")
    parser.add_argument("--lanes", help="IDs separados por vírgula")
    parser.add_argument("--all", action="store_true", help="Todas as lanes enabled")
    parser.add_argument("--schedule", help="Preset do lanes.json (daily=todas, quick=5 core)")
    parser.add_argument("--filters", type=Path, help="JSON com filtros ad hoc")
    parser.add_argument("--lanes-file", type=Path, default=DEFAULT_LANES_FILE)
    parser.add_argument("--max-pages", type=int, help="Override de paginação")
    parser.add_argument("--output", type=Path, help="Arquivo JSON de saída (stdout se omitido)")
    parser.add_argument("--csv", type=Path, help="Export CSV opcional")
    parser.add_argument("--delay-ms", type=int, default=500)
    parser.add_argument("--token", help="Token JWT opcional")
    parser.add_argument("--cookie", help="Cookie PerimeterX (ou WEBMOTORS_COOKIE)")
    parser.add_argument("--dry-run", action="store_true", help="Só imprime URLs, sem API")
    return parser.parse_args()


def write_csv(path: Path, vehicles: list[dict]) -> None:
    if not vehicles:
        path.write_text("", encoding="utf-8")
        return
    fieldnames = list(vehicles[0].keys())
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        for row in vehicles:
            flat = dict(row)
            if isinstance(flat.get("atributos"), list):
                flat["atributos"] = " | ".join(flat["atributos"])
            if isinstance(flat.get("lane_ids"), list):
                flat["lane_ids"] = ",".join(flat["lane_ids"])
            writer.writerow(flat)


def emit_json(payload: dict, output: Path | None) -> None:
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(text, encoding="utf-8")
        print(f"JSON salvo: {output}")
    else:
        print(text)


def dry_run_lanes(lanes) -> int:
    for lane in lanes:
        url = build_frontend_url(lane.filters)
        print(f"{lane.id}\t{lane.name}")
        print(f"  {url}")
        print()
    return 0


def dry_run_filters(filters: SearchFilters) -> int:
    print(build_frontend_url(filters))
    print()
    print(json.dumps(build_search_request(filters)[1], indent=2, ensure_ascii=False))
    return 0


def resolve_lane_list(args: argparse.Namespace, lanes_file) -> list:
    if args.lane:
        return [get_lane(lanes_file, args.lane)]
    if args.lanes:
        ids = [part.strip() for part in args.lanes.split(",") if part.strip()]
        return [get_lane(lanes_file, lane_id) for lane_id in ids]
    if args.schedule:
        return resolve_schedule(lanes_file, args.schedule)
    if args.all:
        return get_enabled_lanes(lanes_file)
    return resolve_schedule(lanes_file, "daily")


def main() -> int:
    args = parse_args()
    token = load_token(required=False, cli_token=args.token)
    cookie = args.cookie or load_cookie()

    if args.filters:
        filters = filters_from_dict(json.loads(args.filters.read_text(encoding="utf-8")))
        if args.dry_run:
            return dry_run_filters(filters)
        result = search(
            filters,
            max_pages=args.max_pages or 1,
            token=token,
            cookie=cookie,
            delay_ms=args.delay_ms,
        )
        payload = result.to_dict()
        emit_json(payload, args.output)
        if args.csv:
            write_csv(args.csv, payload["vehicles"])
            print(f"CSV salvo: {args.csv}")
        return 0 if not result.errors else 1

    lanes_file = load_lanes_file(args.lanes_file)
    lanes = resolve_lane_list(args, lanes_file)

    if args.dry_run:
        return dry_run_lanes(lanes)

    if len(lanes) == 1:
        result: SearchResult | AggregatedResult = search_lane(
            lanes[0],
            max_pages=args.max_pages,
            token=token,
            cookie=cookie,
            delay_ms=args.delay_ms,
        )
    else:
        result = search_lanes(
            lanes,
            max_pages=args.max_pages,
            token=token,
            cookie=cookie,
            delay_ms=args.delay_ms,
        )

    payload = result.to_dict()
    emit_json(payload, args.output)
    if args.csv:
        write_csv(args.csv, payload["vehicles"])
        print(f"CSV salvo: {args.csv}")

    errors = []
    if isinstance(result, SearchResult):
        errors = result.errors
    else:
        for lane_result in result.lanes:
            errors.extend(lane_result.errors)

    if errors:
        for err in errors:
            print(f"Aviso: {err}", file=sys.stderr)
        return 1

    total = payload["meta"].get("total_returned", payload["meta"].get("total_vehicles", 0))
    print(f"Concluído: {total} veículo(s) — {datetime.now().strftime('%H:%M:%S')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
