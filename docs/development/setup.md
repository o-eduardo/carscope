# Development environment

## Prerequisites

- Node.js 20+
- Python 3.9+ for Car Hunter
- Optional: AWS SAM CLI, only if exercising the existing personal API

## Application

```bash
cp .env.example .env
npm install
npm run dev
```

Keep `VITE_STORAGE=local` unless you are testing the optional personal remote API.

Checks:

```bash
npm run lint
npm test
npm run build
```

## Car Hunter (local)

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r scripts/requirements.txt
python scripts/run_car_hunter_report.py --dry-run
```

The committed lane catalog is synthetic. Put Webmotors cookie or token values in `.env` only when a live hunt is required. Never commit `.env`, `results/`, or `scripts/samples/*.json`.

Hunter unit tests:

```bash
cd scripts
python -m unittest webmotors.test_import_contract webmotors.test_rating_soft webmotors.test_search_health webmotors.test_triage_leilao
```

## What is not required yet

Airflow, dbt, Docker Compose, Terraform, and S3 are planned. They are not part of current setup.
