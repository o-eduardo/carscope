# CarScope

CarScope is an **automotive intelligence product** and a **Data Engineering portfolio project**.

It helps a buyer compare used-vehicle opportunities against budget, financing, ownership cost, and listing quality. The longer-term platform is designed to turn listing extracts into versioned market data products.

Portuguese overview: [README.pt-BR.md](README.pt-BR.md)

## What works today

- React + Vite decision app: budget, garage, scenarios, decision center, analysis, and goals
- Local persistence, with an optional personal SAM + DynamoDB API
- Local Car Hunter against unofficial Webmotors HTTP endpoints
- Import contract from Hunter reports into the garage
- Unit tests for core JavaScript engines and Hunter contract helpers

## What is planned

These capabilities are specified in [`docs/`](docs/README.md). They are **not** implemented in this repository yet:

- Public hosting and optional Cognito identity
- Immutable Bronze storage and replay
- Local Airflow orchestration
- On-demand processing with Python, dbt, and DuckDB
- Published Gold snapshots for the app
- Market Intelligence views

## Architecture

Start with the [documentation index](docs/README.md).

```mermaid
flowchart LR
  Buyer[Buyer] --> SPA[React SPA]
  SPA --> Local[localStorage]
  SPA -.->|optional personal API| SAM[SAM Lambda plus DynamoDB]
  Operator[Operator] --> Hunter[Local Car Hunter]
  Hunter --> Reports[Local hunt reports]
  Reports --> SPA
```

The diagram shows the current runtime. The approved target architecture adds a lake, orchestration, and published Gold snapshots. Those pieces remain planned.

## Quick start

See [docs/development/setup.md](docs/development/setup.md).

```bash
cp .env.example .env
npm install
npm run dev
```

## Data source notice

Car Hunter uses unofficial Webmotors endpoints for local research. This project is not affiliated with Webmotors. Do not commit cookies, tokens, raw listing dumps, or seller contact data.

Listed prices are asking prices. A missing listing is not evidence that a vehicle was sold.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
