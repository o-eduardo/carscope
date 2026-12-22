# Data Engineering architecture overview

**Status:** design approved; platform implementation not started.

## Target flow

1. Local Python Hunter writes immutable Bronze JSON. Planned store: S3.
2. Airflow orchestrates hunt and downstream jobs. **Planned.**
3. On-demand processing builds Silver and Gold with Python, dbt, and DuckDB. **Planned.**
4. The SPA reads the last published Gold JSON. **Planned.**
5. Any complete Bronze batch can be replayed without calling Webmotors. **Planned.**

```mermaid
flowchart LR
  SRC[Unofficial listing HTTP] --> H[Local Hunter]
  H --> B[Bronze JSON]
  B --> S[Silver Parquet]
  S --> G[Gold snapshots]
  G --> SPA[React SPA]
  B -.->|replay without source| S
```

## Current runtime

The local Hunter writes dated triage reports under `results/`. Those files are gitignored. They are not a Bronze archive.

## Design constraints

- Only Hunter writes Bronze.
- dbt never calls Webmotors.
- The SPA never opens DuckDB.
- Processing jobs must not receive ingest cookies.
- Failed quality gates keep the previous Gold snapshot.

See [technical architecture](../brand-new-car-2.0/03-technical-architecture.md) and [data architecture](../brand-new-car-2.0/04-data-architecture.md).
