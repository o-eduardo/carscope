# Deliverable 5 — Roadmap and Decisions

**Product:** CarScope (existing specs: Brand New Car 2.0)  
**Companion:** [01](01-discovery-report.md) · [02](02-prd.md) · [03](03-technical-architecture.md) · [04](04-data-architecture.md) · [06](06-architecture-review.md) · [07](07-portfolio-case.md)

This phase **does not implement** the product. It sequences work and records decisions.

**Review update (2026-12-21):** Data Engineering roadmap now includes S3, on-demand Fargate processing, Terraform, and Bronze replay. Application Phase 1 is unchanged.

---

## Recommended target architecture (summary)

One product, four planes:

1. **Product runtime** — existing React SPA + SAM Lambda + DynamoDB **per-user JSON blob**; Cognito when identity is approved; SPA hosted on a low-cost static host.
2. **Control plane** — local Docker Compose: Airflow + Postgres metadata. Airflow orchestrates local ingest and triggers Fargate.
3. **Ingest** — local Python Hunter writes immutable Bronze + `_ingest.json` to S3. No Fargate scrape in MVP.
4. **Execution + lake** — on-demand Fargate runs Python Silver, dbt Core + DuckDB, quality, and Gold publish to S3. SPA reads last published JSON.

Preserve JS financial engines and Hunter Python. Do not add Spark, Iceberg, Kafka, MinIO, MWAA, NAT Gateway, or cloud ingest for portfolio optics.

---

## Recommended MVP scope (Phase 1)

**In:** Orçamento, Garagem, Cenários, Central de Decisão, Análise, Metas; localStorage; remote API **payload parity**; static hosting; README; CI tests; backup v3.

**Identity:** SaaS **target** is Cognito + `USER#${sub}`. **Shippable fallback** is localStorage-first public demo (current product) if you defer accounts.

**Out:** Airflow/dbt, production Webmotors from the browser, RDS, always-on hunter, Fargate ingest.

---

## Technology decisions and rationale

| Topic | Decision | Rationale |
|-------|----------|-----------|
| SPA | Keep React/Vite | Product already works |
| App DB | DynamoDB blob per user | Matches `loadAll`/`saveAll`; 400 KB watch |
| Local app DB | localStorage, not Postgres | Postgres is unused by the app |
| Airflow metadata | Local Postgres in Compose | Required by Airflow; not a warehouse |
| Auth | Cognito (target) | API Gateway authorizer |
| SPA host | Cloudflare Pages or GitHub Pages | Avoid unnecessary CDN cost |
| App IaC | AWS SAM | Already present |
| Data IaC | Terraform | S3, ECR, ECS, IAM, logs |
| DE orchestrator | Airflow local | Cheap control plane; portable DAGs |
| DE processing | Fargate on-demand | Cloud execution without idle services |
| Lake | S3 `us-east-1` | Durable Bronze and replay |
| Transform | dbt Core + DuckDB in-task + Parquet | Tests, lineage, open format |
| Ingest | Existing `scripts/webmotors` local | Do not rewrite Hunter; do not scrape from AWS in MVP |
| Market API | Published JSON on S3 | App independent of Compose |
| Secrets | `.env` local for Webmotors; IAM roles for Fargate | Processing must not hold ingest cookies |

---

## Data Engineering roadmap

Application Phase 1 can still ship without Airflow. The DE track below is the portfolio-critical path after (or beside) a usable SPA.

```mermaid
flowchart LR
  P1[Phase1UsableApp]
  DE1[DE1BronzeOnS3]
  DE2[DE2LocalAirflow]
  DE3[DE3FargateDbtGold]
  DE4[DE4ReplayAndQuality]
  P3[Phase3AMI]
  P1 --> DE1 --> DE2 --> DE3 --> DE4 --> P3
```

### DE-1 — Bronze on S3 (MVP)

**Depends on:** existing Hunter client; AWS credentials; bucket from Terraform or a documented bootstrap.

| Work | Completion criteria |
|------|---------------------|
| Raw page/listing JSON + `_ingest.json` | Re-running a hunt writes a new `run_id` prefix; previous prefixes remain |
| Secrets redaction | No cookie/token in objects or logs |
| Auth failure metadata | 401/403 writes `ingest_status=failed`; no Gold publish |

### DE-2 — Local orchestration (MVP)

**Depends on:** DE-1.

| Work | Completion criteria |
|------|---------------------|
| Compose: Airflow + Postgres volume | Recreating containers keeps DAG history |
| Hunt DAG | Manual and scheduled runs while the laptop is on |
| `catchup=False` on hunt | A missed day does not enqueue a scrape backlog |
| Structured logs | `run_id`, `http_status`, `auth_state` present |

### DE-3 — Fargate processing, dbt, Gold (MVP)

**Depends on:** DE-1 Bronze contract; ECR image; IAM task role.

| Work | Completion criteria |
|------|---------------------|
| Airflow `EcsRunTaskOperator` | Processing task receives `run_id` and Bronze prefix; exit code fails the DAG |
| Python Silver + rejects | Received vs processed vs rejected recorded in `_process.json` |
| dbt staging/int/marts + tests | Uniqueness failure blocks publish |
| Gold `opportunities_latest.json` | SPA can GET last successful snapshot |
| Observation fact + config dim | Second hunt inserts a new observation; config id is not a SKU |

### DE-4 — Replay, quality indicators, CI (MVP portfolio gate)

**Depends on:** DE-3.

| Work | Completion criteria |
|------|---------------------|
| `carscope_replay` DAG | Rebuilds Silver/Gold from a stored Bronze `run_id` with **no Webmotors call** |
| Idempotent replay | Same batch does not duplicate observation rows |
| Quality report | Rejection rate, duplicate rate, freshness, duration, success/fail |
| CI fixture replay | Sanitized Bronze fixture rebuilds Gold in CI without network to Webmotors |
| Terraform + image pin | Task definition uses git SHA; lake/IAM/ECR declared as code |

**MVP DE is done** when DE-1–DE-4 criteria pass, including one documented replay demonstration.

### Advanced portfolio capabilities (after MVP)

| Capability | When justified |
|------------|----------------|
| AMI marts + SPA J7 | Multiple observation batches exist |
| IPCA real prices | Public seed available |
| Athena + Glue Catalog | Operator needs SQL over Parquet without DuckDB CLI |
| Great Expectations | dbt + Python contracts leave a real gap |
| Iceberg | Concurrent writers or time-travel become real |
| Cloud-hosted orchestration | Laptop control plane is no longer acceptable |
| Fargate ingest | ToS, auth, IP blocking, credentials, and ops validated |
| Extra listing sources | Webmotors insufficient or blocked |
| Spark | Volume **measured**, not anticipated |

---

## Product phases (unchanged intent)

### Phase 1 — Usable product MVP

**Goal:** A stranger can plan a purchase on a public URL without your Hunter process.

Hygiene, git/CI, engine freeze, Lambda parity, hosting, optional Cognito. Data platform is **not** required for this phase.

### Phase 2 — Automotive Data Platform

Equals DE-1 through DE-4: published snapshot, local hunt, S3 Bronze, Fargate/dbt Gold, observations, configuration identity, replay.

**Risks:** Webmotors block/ToS; cookie expiry; dual rating drift; overbuilding Airflow before Bronze exists; S3 request cost from tiny objects; laptop scheduler downtime.

### Phase 3 — Market Intelligence (descriptive)

J7 series with n-gate, optional IPCA, no transaction or causal claims.

### Phase 4 — Research (optional)

Association studies, extra sources, licensed FIPE — not Buyer causal UI.

---

## Dependencies

```mermaid
flowchart TB
  engines[JSEnginesAndTests]
  host[StaticHosting]
  bronze[BronzeOnS3]
  airflow[LocalAirflow]
  fargate[FargateDbtGold]
  replay[BronzeReplay]
  spaM[SPAMarketGET]
  ami[AMISeriesJSON]
  engines --> host
  bronze --> airflow --> fargate --> replay --> spaM
  replay --> ami
  host --> spaM
```

- Phase 2 publish does **not** depend on Cognito.
- Cognito does **not** depend on Airflow.
- Replay depends on Bronze contracts, not on a live Hunter.
- Fargate processing depends on S3 Bronze; it does not depend on Webmotors availability.

---

## Priorities (implementation-ready order)

1. Git + product README + CI on existing tests.
2. Fix Lambda defaults / remote parity (defect).
3. Deploy SPA (localStorage) — **first public usable product**.
4. Cognito isolation **or** explicitly defer (approval Q1).
5. Bronze writer to S3 (no Airflow yet).
6. Compose + Airflow hunt DAG.
7. Fargate/dbt Gold publish + SPA GET.
8. `fct_listing_observation` + `dim_vehicle_configuration`.
9. Replay DAG + quality report + CI fixture replay.
10. AMI Gold + SPA J7 (Phase 3).
11. Only then: optional research and cloud-hosted orchestration.

---

## ADR candidates

These are **candidates** to write as `docs/adr/NNNN.md` when implementation starts. Not approved ADRs until signed.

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
