#!/usr/bin/env python3
"""Launcher local Car Hunter: FastAPI + UI + janela pywebview."""

from __future__ import annotations

import json
import os
import queue
import re
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path
from typing import Any, Optional

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import uvicorn

from webmotors.catalog import load_catalog
from webmotors.import_contract import build_import_bundle_from_reports
from webmotors.lane import resolve_schedule
from webmotors.report import build_report_view
from webmotors.runner import DEFAULT_LANES_FILE, DEFAULT_RESULTS, run_car_hunter

HOST = "127.0.0.1"
PORT = 8765
UI_DIR = Path(__file__).resolve().parent / "car_hunter_ui"

app = FastAPI(title="Car Hunter Launcher")
app.mount("/static", StaticFiles(directory=str(UI_DIR)), name="static")

_lock = threading.Lock()
_running = False
_last_summary: Optional[dict[str, Any]] = None
_last_error: Optional[str] = None
_subscribers: list = []
_subs_lock = threading.Lock()


class RunRequest(BaseModel):
    schedule: str = Field(default="daily")
    include_rejected: int = Field(default=10, ge=0, le=50)
    max_pages: Optional[int] = None
    delay_ms: int = Field(default=500, ge=0, le=5000)


def _broadcast(event: dict[str, Any]) -> None:
    payload = f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
    with _subs_lock:
        dead: list[queue.Queue] = []
        for q in _subscribers:
            try:
                q.put_nowait(payload)
            except queue.Full:
                dead.append(q)
        for q in dead:
            if q in _subscribers:
                _subscribers.remove(q)


def _progress(event: dict[str, Any]) -> None:
    _broadcast({"type": "progress", "payload": event})


def _run_job(req: RunRequest) -> None:
    global _running, _last_summary, _last_error
    try:
        summary = run_car_hunter(
            schedule=req.schedule,
            include_rejected=req.include_rejected,
            max_pages=req.max_pages,
            delay_ms=req.delay_ms,
            sync=True,
            progress_cb=_progress,
        )
        _last_summary = summary
        if summary.get("ok") is False:
            _last_error = summary.get("error") or "Busca falhou (health suspicious)"
            _progress({"phase": "error", "message": _last_error})
        else:
            _last_error = None
    except Exception as exc:  # noqa: BLE001 — surface to UI
        _last_error = str(exc)
        _progress({"phase": "error", "message": f"Erro: {exc}"})
    finally:
        with _lock:
            _running = False
        _broadcast({"type": "status", "running": False})


@app.get("/")
def index() -> FileResponse:
    return FileResponse(UI_DIR / "index.html")


@app.get("/api/status")
def status() -> dict[str, Any]:
    return {
        "running": _running,
        "last_summary": _last_summary,
        "last_error": _last_error,
        "results_dir": str(DEFAULT_RESULTS),
    }


_SCHEDULE_LABELS = {
    "daily": "daily — todas as lanes",
    "quick": "quick — lanes core",
    "loja": "loja — só loja/concessionária",
    "oferta": "oferta — 2008 faixa financiamento (~15 dias)",
}


@app.get("/api/schedules")
def schedules() -> dict[str, Any]:
    catalog = load_catalog(DEFAULT_LANES_FILE)
    # daily/full sempre; demais vêm de lanes.json (inclui loja com LOJ-*)
    names = ["daily"]
    for name in catalog.schedules:
        if name not in names and name not in ("full", "all"):
            names.append(name)
    out: dict[str, Any] = {}
    for name in names:
        try:
            lanes = resolve_schedule(catalog, name)
        except KeyError:
            continue
        label = _SCHEDULE_LABELS.get(name, f"{name} — {len(lanes)} lanes")
        out[name] = {
            "label": label,
            "n": len(lanes),
            "lanes": [lane.id for lane in lanes],
        }
    return out


@app.post("/api/run")
def start_run(req: RunRequest) -> dict[str, Any]:
    global _running
    with _lock:
        if _running:
            raise HTTPException(status_code=409, detail="Já existe uma varredura em andamento")
        _running = True
    _broadcast({"type": "status", "running": True})
    thread = threading.Thread(target=_run_job, args=(req,), daemon=True)
    thread.start()
    return {"ok": True, "message": "Varredura iniciada", "schedule": req.schedule}


@app.get("/api/events")
def events() -> StreamingResponse:
    q: queue.Queue = queue.Queue(maxsize=200)
    with _subs_lock:
        _subscribers.append(q)

    def gen():
        try:
            yield f"data: {json.dumps({'type': 'status', 'running': _running})}\n\n"
            while True:
                try:
                    item = q.get(timeout=15)
                    yield item
                except queue.Empty:
                    yield ": keepalive\n\n"
        finally:
            with _subs_lock:
                if q in _subscribers:
                    _subscribers.remove(q)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


def _open_path(path: Path) -> bool:
    if not path.exists():
        return False
    subprocess.run(["open", str(path)], check=False)
    return True


_DATED_REPORT_RE = re.compile(r"^achados-(\d{8})", re.IGNORECASE)
_NOISE_REPORT_RE = re.compile(r"(smoke|quick|dedup|obv)", re.IGNORECASE)

# União de reports ao atualizar a garagem: janela + teto de arquivos.
IMPORT_REPORT_LOOKBACK_DAYS = 14
IMPORT_REPORT_MAX_FILES = 20


def _report_sort_key(path: Path) -> tuple[str, float, str]:
    """Ordena por data no nome (YYYYMMDD), depois mtime, depois nome."""
    match = _DATED_REPORT_RE.match(path.stem)
    date_key = match.group(1) if match else "00000000"
    try:
        mtime = path.stat().st_mtime
    except OSError:
        mtime = 0.0
    return (date_key, mtime, path.name)


def _pick_latest_report(pattern: str) -> Path | None:
    """Escolhe o report de produção mais recente; ignora smoke/quick quando há dated."""
    candidates = list(DEFAULT_RESULTS.glob(pattern))
    if not candidates:
        return None

    dated = [p for p in candidates if _DATED_REPORT_RE.match(p.stem)]
    if dated:
        pool = dated
    else:
        clean = [p for p in candidates if not _NOISE_REPORT_RE.search(p.stem)]
        pool = clean or candidates

    pool.sort(key=_report_sort_key, reverse=True)
    return pool[0]


def _resolve_report_json() -> Path | None:
    if _last_summary and _last_summary.get("json"):
        path = Path(_last_summary["json"])
        if path.exists():
            return path
    return _pick_latest_report("achados-*.json")


def _list_import_report_paths() -> list[Path]:
    """Reports dated na janela (antigo → novo) para união append no import-bundle.

    Inclui o JSON da sessão atual (`_last_summary`) mesmo que caia fora da janela
    ou ainda não esteja no padrão dated.
    """
    from datetime import date, datetime, timedelta

    candidates = list(DEFAULT_RESULTS.glob("achados-*.json"))
    dated = [p for p in candidates if _DATED_REPORT_RE.match(p.stem)]

    if dated:
        cutoff = date.today() - timedelta(days=IMPORT_REPORT_LOOKBACK_DAYS)
        pool: list[Path] = []
        for path in dated:
            match = _DATED_REPORT_RE.match(path.stem)
            if not match:
                continue
            try:
                report_day = datetime.strptime(match.group(1), "%Y%m%d").date()
            except ValueError:
                continue
            if report_day >= cutoff:
                pool.append(path)
        if not pool:
            pool = list(dated)
        pool.sort(key=_report_sort_key)  # antigo → novo
        if len(pool) > IMPORT_REPORT_MAX_FILES:
            pool = pool[-IMPORT_REPORT_MAX_FILES:]
    else:
        clean = [p for p in candidates if not _NOISE_REPORT_RE.search(p.stem)]
        pool = sorted(clean or candidates, key=_report_sort_key)
        if len(pool) > IMPORT_REPORT_MAX_FILES:
            pool = pool[-IMPORT_REPORT_MAX_FILES:]

    if _last_summary and _last_summary.get("json"):
        last = Path(_last_summary["json"])
        if last.exists():
            resolved = {p.resolve() for p in pool}
            if last.resolve() not in resolved:
                pool.append(last)

    return pool


def _load_reports(paths: list[Path]) -> tuple[list[dict[str, Any]], list[str]]:
    reports: list[dict[str, Any]] = []
    loaded: list[str] = []
    for path in paths:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if isinstance(data, dict):
            reports.append(data)
            loaded.append(str(path))
    return reports, loaded


@app.get("/api/report")
def get_report() -> dict[str, Any]:
    path = _resolve_report_json()
    if not path:
        raise HTTPException(status_code=404, detail="Nenhum report encontrado")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=500, detail=f"Falha ao ler report: {exc}") from exc
    include_rejected = 10
    if _last_summary and _last_summary.get("include_rejected") is not None:
        include_rejected = int(_last_summary["include_rejected"])
    if not data.get("view"):
        data["view"] = build_report_view(
            data.get("verdicts") or [],
            data.get("meta") or {},
            include_rejected_sample=include_rejected,
        )
    return {
        "ok": True,
        "path": str(path),
        "include_rejected": include_rejected,
        "report": data,
        "view": data["view"],
    }


@app.get("/api/import-bundle")
def get_import_bundle() -> dict[str, Any]:
    """Contrato estável Car Hunter → Garagem (schemaVersion 1).

    Une oportunidades dos reports dated recentes (append por listingId).
    Não substitui a garagem — o app só acrescenta/atualiza a partir deste bundle.
    """
    paths = _list_import_report_paths()
    if not paths:
        raise HTTPException(status_code=404, detail="Nenhum report encontrado")
    reports, loaded = _load_reports(paths)
    if not reports:
        raise HTTPException(status_code=500, detail="Falha ao ler reports de importação")
    bundle = build_import_bundle_from_reports(reports)
    return {
        "ok": True,
        "path": loaded[-1] if loaded else str(paths[-1]),
        "paths": loaded,
        "bundle": bundle,
    }


@app.get("/api/open-report")
def open_report() -> dict[str, Any]:
    if _last_summary and _last_summary.get("output"):
        path = Path(_last_summary["output"])
        if _open_path(path):
            return {"ok": True, "path": str(path)}
    # fallback: latest production achados-*.md
    path = _pick_latest_report("achados-*.md")
    if path and _open_path(path):
        return {"ok": True, "path": str(path)}
    raise HTTPException(status_code=404, detail="Nenhum report encontrado")


@app.get("/api/open-results")
def open_results() -> dict[str, Any]:
    DEFAULT_RESULTS.mkdir(parents=True, exist_ok=True)
    _open_path(DEFAULT_RESULTS)
    return {"ok": True, "path": str(DEFAULT_RESULTS)}


def _wait_server(timeout: float = 8.0) -> bool:
    import urllib.request

    deadline = time.time() + timeout
    url = f"http://{HOST}:{PORT}/api/status"
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=0.5) as resp:
                if resp.status == 200:
                    return True
        except Exception:  # noqa: BLE001
            time.sleep(0.15)
    return False


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    api_only = "--api-only" in args or os.environ.get("CAR_HUNTER_API_ONLY", "").strip() in {
        "1",
        "true",
        "yes",
    }

    if api_only:
        # Modo estável para a Garagem (Vite proxy → :8765). Sem pywebview —
        # o launcher com janela encerra o servidor ao fechar a janela.
        uvicorn.run(app, host=HOST, port=PORT, log_level="info")
        return 0

    config = uvicorn.Config(app, host=HOST, port=PORT, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    if not _wait_server():
        print(f"Falha ao subir servidor em http://{HOST}:{PORT}", file=sys.stderr)
        return 1

    url = f"http://{HOST}:{PORT}/"
    print(f"Car Hunter em {url}")

    try:
        import webview

        webview.create_window("Car Hunter", url, width=1120, height=780)
        webview.start()
    except Exception as exc:  # noqa: BLE001
        print(f"pywebview indisponível ({exc}); abrindo no browser…")
        webbrowser.open(url)
        try:
            while thread.is_alive():
                time.sleep(0.5)
        except KeyboardInterrupt:
            pass

    server.should_exit = True
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
