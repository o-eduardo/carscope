"""Catálogo Car Hunter: extrai lanes do .md e sincroniza para lanes.json."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from .lane import LaneSpec, LanesFile, lane_from_dict

LANES_FENCE = "car-hunter-lanes"
_BLOCK_PATTERN = re.compile(
    rf"```{LANES_FENCE}\s*\n(.*?)\n```",
    re.DOTALL,
)


def extract_lanes_block(md_path: Path | str) -> dict[str, Any]:
    path = Path(md_path)
    text = path.read_text(encoding="utf-8")
    match = _BLOCK_PATTERN.search(text)
    if not match:
        raise ValueError(f"Bloco `{LANES_FENCE}` não encontrado em {path}")
    return json.loads(match.group(1))


def compile_lanes_file(data: dict[str, Any]) -> LanesFile:
    if isinstance(data.get("lanes"), list):
        lanes = [lane_from_dict(item) for item in data["lanes"]]
        schedules = data.get("schedules") or {}
        return LanesFile(lanes=lanes, schedules=schedules)
    raise ValueError("JSON do catálogo deve conter chave 'lanes' (lista)")


def lanes_file_to_dict(lanes_file: LanesFile) -> dict[str, Any]:
    return {
        "schedules": lanes_file.schedules,
        "lanes": [lane.to_dict() for lane in lanes_file.lanes],
    }


def save_lanes_json(lanes_file: LanesFile, path: Path | str) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(lanes_file_to_dict(lanes_file), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return path


def load_catalog(path: Path | str) -> LanesFile:
    path = Path(path)
    data = json.loads(path.read_text(encoding="utf-8"))
    return compile_lanes_file(data)


def load_catalog_from_doc(md_path: Path | str) -> LanesFile:
    return compile_lanes_file(extract_lanes_block(md_path))


def lanes_data_equal(a: dict[str, Any], b: dict[str, Any]) -> bool:
    return json.dumps(a, sort_keys=True, ensure_ascii=False) == json.dumps(
        b, sort_keys=True, ensure_ascii=False
    )


def sync_doc_to_json(
    md_path: Path | str,
    json_path: Path | str,
    *,
    check_only: bool = False,
) -> bool:
    """Sincroniza .md → lanes.json. Retorna True se já estava em sync (--check)."""
    md_path = Path(md_path)
    json_path = Path(json_path)
    compiled = load_catalog_from_doc(md_path)
    new_data = lanes_file_to_dict(compiled)

    if json_path.exists():
        existing = json.loads(json_path.read_text(encoding="utf-8"))
        if lanes_data_equal(existing, new_data):
            return True
        if check_only:
            return False
    elif check_only:
        return False

    if not check_only:
        save_lanes_json(compiled, json_path)
    return False
