#!/usr/bin/env python3
"""Sincroniza lanes do bloco car-hunter-lanes no .md para scripts/lanes.json."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from webmotors.catalog import sync_doc_to_json  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DOC = ROOT / "docs" / "webmotors-car-hunter-lanes.md"
DEFAULT_JSON = Path(__file__).resolve().parent / "lanes.json"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Sync lanes: .md → lanes.json")
    parser.add_argument("--doc", type=Path, default=DEFAULT_DOC)
    parser.add_argument("--output", type=Path, default=DEFAULT_JSON)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Falha se lanes.json diverge do bloco no .md",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    in_sync = sync_doc_to_json(args.doc, args.output, check_only=args.check)

    if args.check:
        if in_sync:
            print(f"OK: {args.output} está em sync com {args.doc}")
            return 0
        print(f"ERRO: {args.output} diverge do bloco em {args.doc}", file=sys.stderr)
        print("Rode: python scripts/sync_lanes_from_doc.py", file=sys.stderr)
        return 1

    if in_sync:
        print(f"Sem alterações: {args.output}")
    else:
        print(f"Sincronizado: {args.doc} → {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
