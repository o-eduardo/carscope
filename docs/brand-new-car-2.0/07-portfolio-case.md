# Deliverable 7 — Portfolio Case Definition

**Product:** CarScope  
**Companions:** [03](03-technical-architecture.md) · [04](04-data-architecture.md) · [05](05-roadmap-and-decisions.md) · [06](06-architecture-review.md)  
**Audience:** Data Engineer / Analytics Engineer interviews  
**Status:** Target narrative. Most platform capabilities below are **Planned** or **Proposed**, not implemented. Say so in interviews.

---

## 1. One-sentence case

CarScope turns unofficial used-car listing extracts into versioned market data products: local ingest writes immutable Bronze to S3, on-demand Fargate jobs rebuild Silver/Gold with dbt and DuckDB, and any stored Bronze batch can be reprocessed without calling the source again.

---

## 2. Technical competencies demonstrated

| Competency | Where it shows up | Honest status today |
|------------|-------------------|---------------------|
| API ingestion, pagination, rate limits | Hunter `search_service` / `client.fetch_json` | Implemented locally |
| Raw payload preservation | Bronze JSON + `_ingest.json` on S3 | Planned |
| Orchestration | Local Airflow DAGs, retries, pools | Planned |
| Cloud job execution | ECS Fargate + ECR image pins | Proposed |
| Lake design | S3 prefixes, Parquet, publish pointers | Proposed |
| Analytics engineering | dbt staging/int/marts, tests, docs, incremental facts | Planned |
| Dimensional modeling | observations, config dim, AMI marts | Planned |
| Data quality | Layered checks, reject files, publish gate | Planned |
| Reproducibility | Bronze replay DAG | Planned (required for DE MVP) |
| IaC and CI/CD | Terraform data platform; GitHub Actions; SAM for app | SAM skeleton implemented; rest missing |
| Security / IAM | Separate ingest, operator, task, and public-read roles | Proposed |
| Cost control | On-demand tasks, no NAT/MWAA, budget alarm | Proposed |
| Product integration | SPA reads last published Gold; pipeline never writes user garage | Partially implemented (SPA exists; publish path does not) |

Do not claim production scale, official marketplace APIs, or multi-year national coverage.

---

## 3. Engineering problems solved

1. **Unofficial, fragile source.** Ingest stays local; processing never depends on a live cookie. Auth failure is a failed run, not an empty success.
2. **History vs latest snapshot.** Observations are append-only across hunts; Gold opportunities are a published latest contract.
3. **Identity.** Market series use `vehicle_config_id`, not listing SKU and not a messy trim string alone.
4. **Reprocessing.** Parser fixes replay Bronze. The source is not scraped again to rebuild Silver/Gold.
5. **App independence.** Buyers use the last good published snapshot when Airflow or Fargate is down.
6. **Quality as a gate.** Failed tests keep previous Gold.
7. **Cost.** Downstream cloud jobs stop when finished; idle NAT/MWAA are rejected for MVP.
8. **Honest analytics.** Listed ask ≠ sale price; disappearance ≠ sold; AMI captions sample coverage.

---

## 4. Architecture decisions worth explaining

Use the ADR candidates in [05](05-roadmap-and-decisions.md). In an interview, prioritize:

| Decision | Trade-off to say out loud |
|----------|---------------------------|
| Local ingest vs Fargate scrape | Legal/ops risk and IP reputation vs a fully cloud story |
| Local Airflow vs MWAA | Laptop uptime vs ~$200+/month idle managed Airflow |
| Fargate vs local-only dbt | Portfolio cloud execution vs simpler laptop path |
| DuckDB in-task vs warehouse server | Zero warehouse bill vs no concurrent writers |
| Parquet files vs Iceberg | Simplicity at this volume vs table-format features |
| S3 Bronze vs re-scrape | Storage and contract discipline vs irreproducible rebuilds |
| Public subnet + public IP vs NAT | Small per-task IPv4 charge vs ~$33/month idle NAT |
| SAM + Terraform vs one IaC tool | Keep working app stack vs purity |
| dbt tests vs Great Expectations | Enough for current grain vs extra framework |
| Static JSON Gold vs query engine for SPA | App stays up and cheap vs live SQL |

---

## 5. Suggested demonstrations

Capture evidence; do not rely on slides alone.

### Demo A — Hunt to published Gold

1. Trigger `carscope_hunt`.
2. Show S3 Bronze prefix with `_ingest.json` (`run_id`, `payload_hash`, `auth_state`, no secrets).
3. Show Airflow triggering Fargate; CloudWatch logs with the same `run_id`.
4. Show dbt tests and `opportunities_latest.json` with `generatedAt`.
5. Import the snapshot in the SPA.

### Demo B — Bronze replay (required portfolio proof)

1. Pick a complete Bronze `run_id` already on S3.
2. Remove or ignore derived Silver/Gold for that batch in a non-prod prefix.
3. Run `carscope_replay` with Webmotors egress blocked (or credentials absent from the task).
4. Show Silver/Gold rebuilt, observation counts unchanged vs the previous successful publish of that batch + code version.
5. Show that a deliberate dbt failure does **not** replace `*_latest`.

### Demo C — Failure handling

1. Expire or omit the Webmotors cookie.
2. Show ingest task failed, `_ingest.json` `auth_state=failed`, publish skipped, SPA still serving previous Gold.

### Demo D — Incremental history

1. Hunt the same listing on two days.
2. Show two observation rows, one listing, presence state not “sold” if the ad is missing on day 3.

### Demo E — Cost and IAM

1. Show task stopped after the job.
2. Show task role cannot read ingest secrets and cannot write DynamoDB user items.
3. Show budget alarm and log retention settings.

---

## 6. Evidence to keep in the repository (when implementation starts)

| Evidence | Why a hiring reader cares |
|----------|---------------------------|
| Architecture diagrams in 03/04/06 | Planes and data lifecycle |
| ADR files | Decisions and rejected alternatives |
| `_ingest.json` / `_process.json` / `_publish.json` samples (sanitized) | Contracts and metadata |
| dbt docs / lineage screenshot | Analytics engineering |
| CI log of fixture replay without Webmotors | Reproducibility |
| Quality report JSON | Measurable indicators |
| Terraform plan | Deployable infrastructure |
| Cost note with actual bill | Honest operations |

Sanitize listing PII before any public commit. Do not publish `reponse.json` or live cookies.

---

## 7. What not to say

- “We scrape Webmotors officially.”
- “DuckDB is our production multi-user warehouse.”
- “The pipeline is always on in AWS.”
- “Disappeared listings were sold.”
- “This is a national price index.”
- “The architecture is zero cost.”
- “Fargate ingest is already the design.” It is a gated future option.

---

## 8. Repository practices the case should eventually show

These are **Planned**, not current:

- Modular Python (`scripts/webmotors` already exists; Bronze writer and S3 client should stay separate from triage).
- Config vs business logic (lanes, delays, bucket prefixes, image tags).
- Unit tests (Hunter + engines), integration tests (S3 contract), CI fixture replay.
- `.env.example`; no secrets in images.
- Troubleshooting runbook: Airflow → metadata objects → CloudWatch → Bronze prefix.

The current tree still has **no git, CI, Compose, Airflow, dbt, or Terraform** ([01](01-discovery-report.md)). The portfolio case is the target, not a description of today’s runtime.
