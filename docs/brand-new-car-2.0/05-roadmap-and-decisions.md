# Deliverable 5 — Roadmap and Decisions

**Product:** CarScope (existing specs: Brand New Car 2.0)  
**Companion:** [01](01-discovery-report.md) · [02](02-prd.md) · [03](03-technical-architecture.md) · [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) · [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md) · [carscope-data 07](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/07-portfolio-case.md)

This phase **does not implement** the product. It sequences work and records decisions.

**Review update (2026-12-21):** Data Engineering roadmap now includes S3, on-demand Fargate processing, Terraform, and Bronze replay. Application Phase 1 is unchanged.

**Split update (2026-12-30):** ADP moved to [`carscope-data`](https://github.com/o-eduardo/carscope-data) and is now priority 1. DE-1…DE-4 are replaced there by L0–L4 (local-first, Dagster, Iceberg, Soda). This app’s hosting, Cognito, and remote API stay out of the active plan. Iceberg is in the data MVP. Spark and Kafka remain out.

---

## Recommended target architecture (summary)

One product, four planes:

1. **Product runtime** — existing React SPA with local persistence. Frozen SAM Lambda + DynamoDB remain optional and local. Hosting, Cognito, and remote API are out of the active plan.
2. **Control plane** — owned by `carscope-data`: local Compose + Dagster. Airflow is not the data orchestrator.
3. **Ingest** — local Python Hunter in `carscope-data` writes Bronze to `LAKE_ROOT`. No cloud scrape in MVP.
4. **Execution + lake** — local Python Silver, Iceberg, dbt Core + DuckDB, quality, and Gold publish. SPA later reads last published JSON via local sync.

Preserve JS financial engines. Hunter Python lives in the data repo. Do not add Spark, Kafka, Snowflake, MWAA, or NAT Gateway. Iceberg is in the data MVP.

---

## Recommended MVP scope (Phase 1)

**In:** Orçamento, Garagem, Cenários, Central de Decisão, Análise, Metas; localStorage; README; CI tests; backup v3; import from Hunter `:8765` until Gold exists.

**Out of the active plan:** static hosting, Cognito, remote API, production Webmotors from the browser, RDS, always-on hunter.

ADP / L0–L4 is priority 1 and lives in `carscope-data`.

---

## Technology decisions and rationale

| Topic | Decision | Rationale |
|-------|----------|-----------|
| SPA | Keep React/Vite | Product already works |
| App DB | DynamoDB blob per user | Matches `loadAll`/`saveAll`; 400 KB watch |
| Local app DB | localStorage, not Postgres | Postgres is unused by the app |
| Auth | Cognito deferred | Out of the active plan |
| SPA host | Hosting deferred | Out of the active plan |
| App IaC | AWS SAM frozen | Optional personal API; local only |
| Data IaC | Terraform later | AWS migration is after local-first |
| DE orchestrator | Dagster in `carscope-data` | Replaces Airflow |
| DE processing | Local Python / dbt / DuckDB | Local-first; Fargate is not the first increment |
| Lake | `LAKE_ROOT` mirroring S3 prefixes | Local now; S3 later without layout change |
| Transform | dbt Core + DuckDB + Iceberg | Iceberg is in the data MVP |
| Ingest | Hunter in `carscope-data` | Do not rewrite Hunter; do not scrape from AWS in MVP |
| Market API | Published Gold JSON | App independent of Compose after L3 |
| Secrets | `.env` local for Webmotors | Processing must not hold ingest cookies |

---

## Data Engineering roadmap

ADP is priority 1. DE-1…DE-4 are replaced by L0–L4 in [`carscope-data`](https://github.com/o-eduardo/carscope-data). This app does not implement the lake.

```mermaid
flowchart LR
  L0[L0Foundation]
  L1[L1Bronze]
  L2[L2SilverIceberg]
  L3[L3DbtGold]
  L4[L4ReplayQuality]
  P3[Phase3AMI]
  L0 --> L1 --> L2 --> L3 --> L4 --> P3
```

| Increment | Owner | Status |
|-----------|-------|--------|
| L0 foundation, `LAKE_ROOT`, empty Dagster, Compose, synthetic fixtures | `carscope-data` | Implemented in the data repo after L0 |
| L1 Bronze + `_ingest.json` + Soda | `carscope-data` | Planned |
| L2 Silver Iceberg + local catalog | `carscope-data` | Planned |
| L3 dbt, SCD2, publish `opportunities_latest.json` | `carscope-data` | Planned |
| L4 replay, Elementary, SLOs, quality report | `carscope-data` | Planned |
| SPA consume of published Gold | this app | Planned after L3; until then import stays `:8765` |

Until Gold exists, garage import continues through the Hunter bundle on `:8765`. Rating JS×Python stays flagged until Gold publishes rating.

### Advanced portfolio capabilities (after data MVP)

| Capability | When justified |
|------------|----------------|
| AMI marts + SPA J7 | Multiple observation batches exist |
| IPCA real prices | Public seed available |
| S3 / AWS migration | Local-first lake is no longer enough |
| Extra listing sources | Webmotors insufficient or blocked |
| Spark | Volume **measured**, not anticipated |

---

## Product phases

### Phase 1 — Local application

**Goal:** the buyer completes the core journey on the author’s machine. Hosting, Cognito, and remote API are out of the active plan.

Hygiene, git/CI, engine freeze, local persistence. ADP is already priority 1 in `carscope-data`.

### Phase 2 — Automotive Data Platform

Equals L0–L4 in `carscope-data`: local lake, Dagster, Iceberg, dbt/Gold publish, observations, configuration identity, replay.

**Risks:** Webmotors block/ToS; cookie expiry; dual rating drift; overbuilding orchestration before Bronze exists; laptop scheduler downtime.

### Phase 3 — Market Intelligence (descriptive)

J7 series with n-gate, optional IPCA, no transaction or causal claims.

### Phase 4 — Research (optional)

Association studies, extra sources, licensed FIPE — not Buyer causal UI.

---

## Dependencies

```mermaid
flowchart TB
  engines[JSEnginesAndTests]
  l0[L0Foundation]
  bronze[L1Bronze]
  silver[L2SilverIceberg]
  gold[L3DbtGold]
  replay[L4Replay]
  spaM[SPAMarketGET]
  ami[AMISeriesJSON]
  engines --> spaM
  l0 --> bronze --> silver --> gold --> replay --> spaM
  replay --> ami
```

- Gold publish does **not** depend on Cognito or hosting.
- Replay depends on Bronze contracts, not on a live Hunter.
- Local processing depends on `LAKE_ROOT` Bronze; it does not depend on Webmotors availability.

---

## Priorities (implementation-ready order)

1. L0–L4 in `carscope-data` (ADP first).
2. Keep this app local: README, CI `web`, engines, import `:8765` until Gold exists.
3. After L3: SPA consume of published Gold JSON.
4. AMI Gold + SPA J7 (Phase 3).
5. Hosting, Cognito, and remote API stay out of the active plan.
6. Only then: optional research and AWS migration.

---

## ADR candidates

These are **candidates** to write as `docs/adr/NNNN.md` when implementation starts. Not approved ADRs until signed. Data-platform ADRs accepted on 2026-12-30 live in [`carscope-data`](https://github.com/o-eduardo/carscope-data/tree/main/docs/adr).

| ID | Title | Default recommendation | Alternatives |
|----|--------|------------------------|--------------|
| ADR-001 | Per-user DynamoDB JSON blob vs single-table entities | Blob until 400 KB or query needs | Entity items |
| ADR-002 | Cognito vs API key vs local-only | Cognito for multi-user; local-only valid MVP | API key; local-only |
| ADR-003 | SPA hosting Pages vs S3+CloudFront | Pages | S3+CloudFront |
| ADR-004 | Rating source of truth JS vs Python | JS engines canonical; Python must match tests | Shared library |
| ADR-005 | Unofficial Webmotors ingest location | **Local Hunter only in MVP**; Fargate ingest later only after legal/ops gate | Fargate scrape now |
| ADR-006 | Market consume via static JSON vs Lambda | Static/S3 GET | Lambda proxy |
| ADR-007 | No Postgres in application runtime | Confirmed; Postgres allowed for Airflow metadata only | App Postgres |
| ADR-008 | Airflow local vs cloud orchestrator | Local Compose for MVP | MWAA; Airflow on ECS; Step Functions |
| ADR-009 | Gold opportunities contract v1 extension vs new API | Extend import-bundle | New API |
| ADR-010 | Secrets Manager vs local `.env` | `.env` for Webmotors; IAM roles for Fargate | Secrets Manager |
| ADR-011 | Historical store: append-only observations vs latest-state listing row | Append-only `fct_listing_observation` | Latest-state only |
| ADR-012 | Automotive identity | `vehicle_config_id`; listingId for ads; FIPE optional reference | SKU; FIPE as PK |
| ADR-013 | Aggregation grain | Distinct listing_id per period; last observation in period | Average all observations |
| ADR-014 | Listed ask vs transaction; sold inference | Never treat ask as sold; never infer sold from absence | Infer sold |
| ADR-015 | AMI consume via static JSON vs querying DuckDB from SPA | Static JSON | DuckDB-WASM |
| ADR-016 | Lake system of record | S3 Bronze/Silver/Gold | Laptop disk |
| ADR-017 | Processing runtime | On-demand Fargate | Local-only dbt; always-on ECS; Glue/Spark |
| ADR-018 | DuckDB deployment | Ephemeral in-task engine; Parquet durable | Shared DuckDB file on S3/EFS |
| ADR-019 | Network for Fargate | Public subnet + public IP + S3 gateway endpoint; no NAT | Private subnet + NAT |
| ADR-020 | IaC split | SAM for app API; Terraform for data platform | Terraform everything now |
| ADR-021 | EventBridge / Step Functions | Defer until cloud orchestration | Add in MVP beside Airflow |
| ADR-022 | Bronze as replay source vs re-scrape | Replay any complete S3 Bronze batch without Webmotors | Re-hunt to rebuild Silver/Gold |
| ADR-023 | Quality tooling | Python contracts + dbt tests | Great Expectations in MVP |

### ADR-022 sketch (replay)

- **Context:** Parser and model bugs are inevitable. Re-scraping unofficial APIs is fragile, rate-limited, and not reproducible.
- **Decision:** Bronze on S3 is immutable input. `carscope_replay` rebuilds derived layers.
- **Trade-off:** Storage of raw JSON; discipline not to overwrite prefixes.
- **Consequence:** Portfolio demo can block Webmotors egress and still republish Gold.

### ADR-005 sketch (ingest location)

- **Context:** Unofficial API, cookies, PerimeterX, ToS unclear.
- **Decision:** MVP ingest stays on the Operator machine. Cloud processing starts at Bronze.
- **Trade-off:** Hunt SLA depends on the laptop. That is accepted and documented.
- **Future:** Fargate ingest only after authorization, auth reliability, IP blocking, credential management, and ops feasibility are validated. No automatic credential renewal assumed.

---

## Decisions that require product-owner approval

| ID | Question | Options | Spec default if unanswered |
|----|----------|---------|----------------------------|
| Q1 | Phase 1 users | Public multi-user / public demo no accounts / personal portfolio | **Cognito as target, localStorage as shippable MVP** |
| Q2 | Webmotors legality | Proceed local unofficial with warning / pause ADP until official API | **Proceed locally with explicit unofficial warning**; no cloud ingest in MVP |
| Q3 | Frontend host | Cloudflare Pages / GitHub Pages / S3+CloudFront | **Pages** (either CF or GH) |
| Q4 | Phase 1 persistence model | Blob / entity items | **Blob** |
| Q5 | Initialize git in this workspace | Yes / later | **Yes before CI and GitHub issues** |
| Q6 | Public repo vs private | Public portfolio / private | **Public portfolio.** Do not publish `reponse.json`, live samples, cookies, or personal data |
| Q7 | BV rate curve | Keep Santander mirror / collect real quotes | Keep mirror until data exists |
| Q8 | FIPE in product | Skip / licensed API / unofficial scrape local-only | **Skip overlay until access is explicit**; never cloud scrape |
| Q9 | AMI as Phase 3 vs wait for multi-year history | Ship descriptive with n-gate / wait | **Ship Phase 3 descriptive** with sparse-sample states |
| Q10 | EV-impact in UI | Never in Buyer UI / research notebook only | **Notebook only** (Phase 4); BR-13 |
| Q11 | Hybrid processing | Local-only ADP / hybrid Fargate / full cloud | **Hybrid:** local ingest, S3, Fargate downstream (**accepted in this review**) |
| Q12 | Bronze replay | Required / optional later | **Required for DE MVP** (**accepted in this review**) |

---

## Open questions (non-blocking)

- Long-term reliability of unauthenticated search vs PerimeterX.
- Typical workspace JSON size (measure before entity model).
- Whether to sanitize and commit **fixtures** (not live samples) for dbt CI.
- Exact S3 bucket names and whether published Gold is public-read or fronted by the SPA host.
- Measured Bronze object counts per hunt (drives PUT cost).

---

## Next steps (specs → implementation-ready work)

Turn these into GitHub issues **after** git exists (Q5). Do not open issues from this review pass.

1. **Issue pack A — Foundation:** gitignore audit; product README; CI workflow.
2. **Issue pack B — Remote parity:** Lambda defaults; CORS; GET/PUT including `veiculos`.
3. **Issue pack C — Release SPA:** Pages deploy.
4. **Issue pack D — Identity (if Q1 = multi-user).**
5. **Issue pack E — ADR-001/004/007 written and accepted.**
6. **Issue pack F — Bronze to S3:** raw payloads + `_ingest.json`; fixtures.
7. **Issue pack G — Compose:** Airflow DAG, Postgres volume, no credentials in images.
8. **Issue pack H — Fargate + dbt:** task definition, Silver, tests, publish gate.
9. **Issue pack I — Contract:** SPA fetch of `opportunities_latest.json`; freshness banner.
10. **Issue pack J — History marts:** observations; configuration dim; presence states.
11. **Issue pack K — Replay:** `carscope_replay`; idempotent batch replace; CI fixture replay.
12. **Issue pack L — Terraform:** S3, ECR, ECS, IAM, logs, budget; remote state.
13. **Issue pack M — Cost/ops:** Budget alarm; log retention; Operator runbooks; AMI disclaimer.
14. **Issue pack N — AMI.**
15. **Issue pack O — Research (optional).**

First implementation slice after approvals: **Pack A + B + C** (usable hosted product) without waiting for Airflow.

---

## What this review did not do

- Did not modify application source, infra, or configs (except specification files).
- Did not deploy, create GitHub issues, or initialize git.
- Did not implement Market Intelligence, dbt, or source connectors.
- Did not move Webmotors ingest to Fargate.
- Did not claim listed prices are transactions or that EVs caused ICE depreciation.
