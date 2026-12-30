# CarScope

CarScope is an **automotive intelligence product**. The data platform lives in [`o-eduardo/carscope-data`](https://github.com/o-eduardo/carscope-data).

It helps a buyer compare used-vehicle opportunities against budget, financing, ownership cost, and listing quality.

Portuguese overview: [README.pt-BR.md](README.pt-BR.md)

## What works today

- React + Vite decision app: budget, garage, scenarios, decision center, analysis, and goals
- Local persistence, with an optional personal SAM + DynamoDB API (frozen; local only)
- Garage import from the Hunter operator on `:8765`, started from the **data** repository
- Unit tests for core JavaScript engines and import helpers

## What is planned

- Consume published Gold JSON from `carscope-data` (after L3)
- Market Intelligence views (Phase 3)
- Public hosting, Cognito, and remote API work are **out of the active plan**

Data Engineering (Bronze, Dagster, Iceberg, dbt, replay, quality) is **priority 1** and is implemented in `carscope-data`, not in this repository.

## Architecture

Start with the [documentation index](docs/README.md).

```mermaid
flowchart LR
  Buyer[Buyer] --> SPA[React SPA]
  SPA --> Local[localStorage]
  SPA -.->|optional personal API| SAM[SAM Lambda plus DynamoDB]
  DataRepo[carscope-data] --> Hunter[Hunter operator :8765]
  Hunter --> SPA
```

Until Gold exists, the SPA still imports the Hunter bundle. After publish, consume switches explicitly to the synced JSON file. The SPA must not call Webmotors in the target architecture.

## Rating

Garage rating lives in `src/utils/ratingEngine.js`. The Python proxy lives in `carscope-data`. Until Gold publishes rating as the single source, the two copies are accepted and **flagged**. Letter should align; score may diverge.

## Webmotors helpers in the SPA

`src/utils/webmotors/*` and the Vite `/api/webmotors` proxy remain for local listing autofill. They conflict with “the app never calls Webmotors” and should be discontinued when Gold exists.

## Quick start

See [docs/development/setup.md](docs/development/setup.md).

```bash
cp .env.example .env
npm install
npm run dev
```

To import opportunities, start the operator from `carscope-data` on port `8765`.

## Data source notice

Car Hunter uses unofficial Webmotors endpoints for local research. This project is not affiliated with Webmotors. Do not commit cookies, tokens, raw listing dumps, or seller contact data.

Listed prices are asking prices. A missing listing is not evidence that a vehicle was sold.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [backlog framework](docs/backlog/README.md).

## License

[MIT](LICENSE)
