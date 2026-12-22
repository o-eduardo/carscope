#!/usr/bin/env python3
"""Orquestrador Car Hunter: sync → busca → triagem → relatório de achados."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from webmotors.catalog import load_catalog, sync_doc_to_json  # noqa: E402
from webmotors.lane import get_enabled_lanes, get_lane, resolve_schedule  # noqa: E402
from webmotors.report import write_report  # noqa: E402
from webmotors.runner import (  # noqa: E402
    DEFAULT_DOC,
    DEFAULT_LANES_FILE,
    build_report_meta,
    default_output_paths,
    run_car_hunter,
)
from webmotors.triage import triage_from_search_json  # noqa: E402

DEFAULT_OUTPUT, _ = default_output_paths()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Car Hunter: sync lanes, busca Webmotors, triagem e report de achados. "
            "Sem argumentos = todas as lanes enabled (schedule daily)."
        )
    )
    parser.add_argument("--lane", help="ID de uma lane (ex: OBV-55K)")
    parser.add_argument("--lanes", help="IDs separados por vírgula")
    parser.add_argument("--all", action="store_true", help="Todas as lanes enabled")
    parser.add_argument("--schedule", help="Preset do catálogo (daily=todas, quick=5 core)")
    parser.add_argument("--doc", type=Path, default=DEFAULT_DOC)
    parser.add_argument("--lanes-file", type=Path, default=DEFAULT_LANES_FILE)
    parser.add_argument("--max-pages", type=int, help="Override de paginação")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--json", type=Path, help="JSON estruturado dos achados")
    parser.add_argument("--from-json", type=Path, help="Re-triagem a partir de JSON de busca")
    parser.add_argument("--include-rejected", type=int, default=0, metavar="N")
    parser.add_argument("--delay-ms", type=int, default=500)
    parser.add_argument("--token", help="Token JWT opcional")
    parser.add_argument("--cookie", help="Cookie PerimeterX")
    parser.add_argument("--sync", action="store_true", default=True, help="Sync .md → lanes.json antes (default)")
    parser.add_argument("--no-sync", action="store_true", help="Pula sync do .md")
    parser.add_argument("--sync-only", action="store_true", help="Só sincroniza lanes e encerra")
    parser.add_argument("--dry-run", action="store_true", help="Lista lanes sem buscar API")
    return parser.parse_args()


def resolve_lanes(args: argparse.Namespace, catalog) -> list:
    if args.lane:
        return [get_lane(catalog, args.lane)]
    if args.lanes:
        ids = [part.strip() for part in args.lanes.split(",") if part.strip()]
        return [get_lane(catalog, lane_id) for lane_id in ids]
    if args.schedule:
        return resolve_schedule(catalog, args.schedule)
    if args.all:
        return get_enabled_lanes(catalog)
    return resolve_schedule(catalog, "daily")


def main() -> int:
    args = parse_args()

    if not args.no_sync:
        in_sync = sync_doc_to_json(args.doc, args.lanes_file, check_only=False)
        if args.sync_only:
            if in_sync:
                print(f"Sem alterações: {args.lanes_file}")
            else:
                print(f"Sincronizado: {args.doc} → {args.lanes_file}")
            return 0

    catalog = load_catalog(args.lanes_file)
    lanes_by_id = {lane.id: lane for lane in catalog.lanes}

    if args.from_json:
        data = json.loads(args.from_json.read_text(encoding="utf-8"))
        verdicts = triage_from_search_json(data, lanes_by_id)
        meta = build_report_meta(
            lanes=list(lanes_by_id.values()),
            search_meta={"source": str(args.from_json)},
        )
        write_report(
            args.output,
            verdicts,
            meta,
            include_rejected_sample=args.include_rejected,
            json_path=args.json,
        )
        print(f"Report salvo: {args.output}")
        if args.json:
            print(f"JSON salvo: {args.json}")
        return 0

    lanes = resolve_lanes(args, catalog)
    if args.dry_run:
        print(f"Lanes ({len(lanes)}):")
        for lane in lanes:
            print(f"  {lane.id} — {lane.name} (alvo R$ {lane.price_target or '—'})")
        return 0

    lane_ids = None
    if args.lanes:
        lane_ids = [part.strip() for part in args.lanes.split(",") if part.strip()]

    schedule = args.schedule
    if not schedule and not (args.lane or lane_ids or args.all):
        schedule = "daily"

    summary = run_car_hunter(
        schedule=schedule,
        lane=args.lane,
        lanes=lane_ids,
        all_enabled=args.all,
        max_pages=args.max_pages,
        include_rejected=args.include_rejected,
        delay_ms=args.delay_ms,
        sync=False,
        doc=args.doc,
        lanes_file=args.lanes_file,
        output=args.output,
        json_path=args.json,
        token=args.token,
        cookie=args.cookie,
    )
    print(f"Report salvo: {summary['output']}")
    if summary.get("json"):
        print(f"JSON salvo: {summary['json']}")
    print(
        f"Triados: {summary['triados']} | "
        f"leads: {summary['leads']} | "
        f"achados: {summary['achados']} | "
        f"óbvios: {summary['obvios']} | "
        f"descartados: {summary['descartados']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
