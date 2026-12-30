# Development environment

## Prerequisites

- Node.js 20+
- Optional: AWS SAM CLI, only if exercising the frozen personal API
- Optional: the Hunter operator from [`carscope-data`](https://github.com/o-eduardo/carscope-data) on port `8765`, if importing opportunities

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

## Hunter operator (other repository)

The Python Hunter, UI, and `:8765` API moved to `carscope-data`. From that repo:

```bash
python scripts/car_hunter_app.py --api-only
```

The Vite proxy `/api/car-hunter` still forwards to `http://127.0.0.1:8765` until Gold publish exists.

## What is not required yet

Gold sync, hosting, Cognito, and the data-platform Compose stack are not part of this app setup. Compose and Dagster belong to `carscope-data`.
