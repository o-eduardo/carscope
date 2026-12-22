#!/bin/bash
cd "$(dirname "$0")/.."
source .venv/bin/activate
# --api-only: API fica no ar para o proxy do Vite (Garagem).
# Sem isso, fechar a janela pywebview derruba o servidor no meio da varredura.
exec python scripts/car_hunter_app.py --api-only
