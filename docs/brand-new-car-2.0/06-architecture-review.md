# Deliverable 6 — Data Engineering Architecture Review

**Product:** CarScope (existing specs: Brand New Car 2.0)  
**Companions:** [01](01-discovery-report.md) · [02](02-prd.md) · [03](03-technical-architecture.md) · [04](04-data-architecture.md) · [05](05-roadmap-and-decisions.md) · [07](07-portfolio-case.md)  
**Review date:** 2026-12-21  
**Scope:** Documentation only. No code, infrastructure, or implementation issues in this pass.

Classification used below:

| Label | Meaning |
|-------|---------|
| **Confirmed** | Observed in the repository or in the 2026-12-21 discovery artifacts |
| **Assumed** | Working assumption for the portfolio architecture; must be re-checked at implementation |
| **Recommended** | Decision this review asks the specs to adopt |
| **Implemented / Planned / Proposed** | Capability status relative to the current tree |

---

## 1. Purpose

CarScope must remain a usable automotive-intelligence product **and** become a credible Data Engineering portfolio case. The portfolio must show the ability to design, build, orchestrate, test, deploy, and operate pipelines — not a list of tools.

This review **does not restart discovery**. It keeps valid product and modeling decisions, and changes only what is required for a hybrid local-ingest / cloud-processing architecture.

Owner decisions locked for this review:

1. **Hybrid later.** MVP Webmotors ingest stays local (Python Hunter + local Airflow/Compose) and writes Bronze **directly to S3**.
2. **Fargate is downstream only:** Python transforms, dbt Core + DuckDB, quality gates, Gold publication.
3. Ingest stays independent of cloud processing through **data contracts** and **batch metadata**.
4. Fargate-based Webmotors ingest is a **future option**, gated on ToS/authorization, auth reliability, IP blocking, credential handling, and operational feasibility.
5. Do not redesign around unofficial API access. Do not assume automatic credential renewal.
6. **Any Bronze batch already stored in S3 must be reprocessable without calling Webmotors again.**

---

## 2. Current architecture assessment

### 2.1 What exists today (Confirmed, Implemented)

From [01-discovery-report.md](01-discovery-report.md):

- React 19 + Vite SPA with tested financial, rating, TCO, health, and decision engines.
- Optional SAM + Lambda + DynamoDB JSON blob for `USER#default`.
- Local Car Hunter (`scripts/webmotors`) against unofficial Webmotors HTTP APIs, with pagination, `delay_ms`, 429 backoff, `run_id`, and listing dedup.
- Dated `results/achados-*.json` reports. These are **triage snapshots**, not a raw Bronze archive.

**Missing in the tree (Confirmed):** git history, CI, Docker/Compose, Airflow, dbt, DuckDB, Parquet lake, S3 data lake, Terraform, ADRs as files.

### 2.2 What the 2.0 specs already got right (Confirmed in docs, Planned)

The existing [03](03-technical-architecture.md) / [04](04-data-architecture.md) design is a sound local data-platform sketch:

- Six lanes: sources → ingest → Bronze → transform → Gold → consume.
- Only Python Hunter writes Bronze. dbt never calls Webmotors. The SPA never opens DuckDB.
- Append-only listing observations; `vehicle_config_id` rather than SKU; listed ask ≠ transaction; absence ≠ sold.
- Publish gate: failed dbt tests keep the previous Gold snapshot.
- Application availability does not depend on the pipeline.

Those decisions stay.

### 2.3 What the 2.0 specs under-serve for a Data Engineering portfolio (Confirmed gap)

| Area | Current spec | Gap |
|------|----------------|-----|
| Execution | All ADP compute on the laptop | Does not demonstrate cloud job execution, image versioning, or IAM task roles |
| Storage | Local disk, `s3://` “later” | Lake, partitioning, and publication are not first-class |
| Replay | Backfill from local Bronze / dated reports | Not specified as a first-class DAG that can rebuild Silver/Gold from S3 with Webmotors unreachable |
| IaC / CI | SAM for the app; no data-platform IaC | Cannot show deployable pipeline infrastructure |
| Cost | NFR-COST forbids ECS entirely | Blocks a justified on-demand Fargate design |
| Orchestration ops | Local Airflow assumed | Laptop sleep, metadata persistence, and cloud migration path are thin |
| Quality metrics | dbt tests listed | Indicators, layer ownership, and reconciliation are incomplete |

The previous “no ECS / no cloud ingest” stance was a **cost and legal** choice, not a claim that cloud processing has no portfolio value. This review separates those concerns: **ingest stays local**; **processing may run on Fargate**.

---

## 3. Strengths to preserve

1. Product engines and Hunter Python are reusable. Do not rewrite them to justify infrastructure.
2. SPA independence from Airflow and DuckDB.
3. Unofficial Webmotors access is treated as an Operator risk, not as an official API.
4. Observation grain, configuration identity, and AMI honesty rules (BR-10–13).
5. Cost as a product requirement.
6. Local Airflow is acceptable for MVP orchestration if its operational limits are explicit.

---

## 4. Weaknesses and gaps

1. **NFR-COST** currently forbids ECS. That blocks the hybrid execution plane.
2. Bronze is specified as local files. Without S3 as the lake, Fargate jobs have no durable input, and replay is a laptop-disk story.
3. DuckDB is described as a warehouse file. In a Fargate design, a shared `.duckdb` file would be a false warehouse: DuckDB is not a multi-user database.
4. Ingest and transform are not separated by a contract that a replay job can consume without Hunter credentials.
5. Quality checks are listed, but ownership across Python, dbt, and Airflow is not strict enough to avoid duplicated tests.
6. Local Airflow limitations (machine availability, scheduler uptime, Postgres metadata volume) are not operationally specified.
7. EventBridge, Step Functions, Athena, Glue, Iceberg, Spark, Kafka, and Great Expectations are rejected or deferred without a portfolio-oriented classification against the new hybrid target.
8. There is no architecture-review, portfolio-case, or diagram set that a hiring reader can follow end to end.

---

## 5. Recommended target architecture

One product, **four planes** — not four microservices.

```mermaid
flowchart TB
  subgraph control [ControlPlane]
    Op[OperatorLaptop]
    AF[LocalAirflowCompose]
    PG[(PostgresAirflowMetadata)]
    Op --> AF
    AF --> PG
  end
  subgraph ingest [IngestPlaneLocal]
    Hunter[PythonHunter]
    AF --> Hunter
  end
  subgraph lake [StoragePlaneS3]
    Bronze[BronzeJSON]
    Silver[SilverParquet]
    Gold[GoldParquetAndJSON]
  end
  subgraph exec [ExecutionPlaneFargate]
    PyXform[PythonSilverJobs]
    Dbt[dbtDuckDB]
    DQ[QualityAndPublish]
  end
  subgraph app [ProductRuntime]
    SPA[ReactSPA]
    DDB[DynamoDBUserBlob]
  end
  Hunter --> Bronze
  AF -->|"EcsRunTask"| PyXform
  Bronze --> PyXform --> Silver
  AF --> Dbt
  Silver --> Dbt --> Gold
  Dbt --> DQ --> Gold
  SPA --> Gold
  SPA --> DDB
  AF -->|"replay run_id from S3"| PyXform
```

| Plane | Runtime | Responsibility | Status |
|-------|---------|----------------|--------|
| Control | Local Airflow + Postgres in Compose | Schedule, retry, pass parameters, trigger ECS, record run metadata | Planned |
| Ingest | Local Python Hunter | Call Webmotors, write immutable Bronze + `_ingest.json` to S3 | Planned (Hunter exists; Bronze-to-S3 does not) |
| Execution | ECS Fargate on-demand tasks | Python Silver transforms, dbt-duckdb, quality, Gold publish | Proposed |
| Storage | S3 `us-east-1` | Bronze / Silver / Gold | Proposed |
| Product | SPA + optional SAM/DynamoDB | Consume last published Gold; store user workspace | Partially implemented |

**Recommended changes to adopt in 02–05 and 07**

1. Revise NFR-COST: forbid always-on ingest and idle NAT/MWAA; **allow on-demand ECS Fargate** for downstream processing.
2. Make S3 the lake from the first ADP increment that leaves the laptop disk.
3. Hunter writes Bronze to S3; Fargate tasks never receive Webmotors cookies or JWTs.
4. Add a replay/backfill DAG that rebuilds derived layers from any complete Bronze prefix.
5. Treat DuckDB as an **in-task engine**. Durable tables are Parquet on S3.
6. Keep SAM for the application API. Use Terraform for the data-platform resources.
7. Defer EventBridge and Step Functions until cloud-hosted orchestration is actually needed.
8. Keep Spark, Kafka, Iceberg, MWAA, and NAT Gateway out of the MVP.

---

## 6. Bronze replay (first-class requirement)

**Recommended.** Bronze is the system of record for reprocessing. Silver, Gold, DuckDB files, and published JSON are derived.

| Rule | Spec |
|------|------|
| Input | Any complete Bronze prefix: `_ingest.json` + raw payloads |
| Trigger | Replay/backfill DAG with `run_id` / `batch_id` / `dt` / lane |
| Forbidden | Replay must not invoke Hunter or Webmotors |
| Credentials | Fargate transform tasks do not mount Webmotors secrets |
| Idempotency | Same Bronze prefix + same code version → same derived outputs, keyed by `run_id` + `payload_hash` |
| Observations | Re-running a batch **replaces** that batch’s derived partitions; it does not duplicate facts |
| Publication | Previous Gold stays live until the new quality gate passes |
| Selectivity | One batch, a date range, or “all Bronze since date X” after a parser/model fix |
| Failed ingest | Incomplete batches remain in Bronze with failure metadata and are not treated as successful inputs |

Portfolio evidence to capture later: land Bronze, ignore derived Silver/Gold, replay from S3 with Webmotors egress blocked, republish equivalent Gold.

---

## 7. Technology evaluation

Do not add tools for résumé keywords.

| Technology | Classification | Problem it would solve | Verdict |
|------------|----------------|------------------------|---------|
| Docker / Compose | Recommended for MVP | Reproducible local Airflow + Hunter | Adopt |
| Apache Airflow (local) | Recommended for MVP | DAG control, retries, replay parameters | Adopt |
| PostgreSQL | Recommended for MVP | Airflow metadata only; not the app DB | Adopt |
| Python | Recommended for MVP | Ingest, parse, specialized transforms | Adopt |
| Amazon S3 | Recommended for MVP | Durable lake and replay source | Adopt |
| AWS IAM | Recommended for MVP | Least-privilege ingest vs task vs operator roles | Adopt |
| ECS Fargate | Recommended for MVP | On-demand downstream execution | Adopt |
| Amazon ECR | Recommended for MVP | Versioned job images | Adopt |
| Terraform | Recommended for MVP | Data-platform IaC | Adopt |
| GitHub Actions | Recommended for MVP | CI/CD once git exists | Adopt |
| dbt Core + dbt-duckdb + Parquet | Recommended for MVP | SQL models, tests, lineage | Adopt |
| Pytest / dbt tests | Recommended for MVP | Pipeline and model quality | Adopt |
| CloudWatch Logs | Recommended for MVP | Fargate task logs with short retention | Adopt |
| EventBridge | Later phase | Cloud schedule if Airflow leaves the laptop | Not MVP |
| Step Functions | Later phase | Cloud workflow if Airflow is replaced | Not MVP; would duplicate Airflow now |
| Athena + Glue Catalog | Later phase | Operator SQL over Parquet | Optional after Gold exists |
| Great Expectations | Later phase | Only if dbt + Python contracts prove insufficient | Not MVP |
| Apache Iceberg | Later phase | Concurrent writers, time travel, schema evolution at table-format level | Not justified at current volume |
| AWS Glue ETL | Not justified currently | Spark-style managed ETL | DuckDB/dbt is enough |
| Apache Spark | Not justified currently | Distributed compute | Volume does not require it |
| Kafka | Not justified currently | Streaming / multi-consumer lag | Hunts are batch |
| MWAA | Not justified for MVP | Managed Airflow | Always-on cost; local Airflow is the MVP control plane |
| NAT Gateway | Not justified for MVP | Private-subnet egress | Idle ~$32.85/month; use public-subnet tasks + S3 gateway endpoint |
| Secrets Manager | Not justified for MVP processing | Cloud secret store | Fargate jobs should not need Webmotors secrets; $0.40/secret-month |

---

## 8. Cost posture (us-east-1)

List prices checked 2026-12. **Not a $0 promise.** Do not assume Free Tier eligibility. Re-verify at implementation.

| Class | Examples | Idle when unused? |
|-------|----------|-------------------|
| Always-free allowances | Some Lambda/DynamoDB/Cognito allotments; Step Functions 4,000 Standard transitions/month | No charge within the allowance |
| Time-limited free offers | Historical 12-month S3/API Gateway style offers | After expiry, usage billing |
| Usage-based | S3 storage/requests, Fargate task-seconds, ECR storage, CloudWatch ingest, public IPv4 while a task runs | Charges follow use |
| Idle charges | NAT Gateway, MWAA, always-on Fargate services, leftover public IPs, Secrets Manager | **Yes — avoid in MVP** |

Reference rates used by [03](03-technical-architecture.md):

- Fargate Linux x86: $0.04048/vCPU-hour, $0.004445/GB-hour, 1-minute minimum
- Public IPv4: $0.005/hour while attached
- S3 Standard: $0.023/GB-month; PUT/LIST $0.005/1,000; GET $0.0004/1,000
- NAT Gateway: $0.045/hour + $0.045/GB
- MWAA micro: $0.29/hour (~$212/month)
- ECR: $0.10/GB-month
- CloudWatch Logs: $0.50/GB ingest, $0.03/GB-month storage
- Secrets Manager: $0.40/secret-month

Three scenarios are specified in [03](03-technical-architecture.md) §10.

---

## 9. Local Airflow limitations (Confirmed operational risk)

- If the laptop sleeps, the scheduler stops. Missed hunts are an Operator event, not an application outage.
- Airflow metadata must live on a Compose volume (Postgres). Recreating containers without the volume loses run history.
- Catchup policy must be explicit: a missed day should not silently scrape a backlog against Webmotors.
- Local Airflow is the MVP control plane. Cloud-hosted orchestration is a later migration that keeps the same container and Bronze contracts.

---

## 10. What this review changes in the spec set

| Artifact | Change |
|----------|--------|
| [02 PRD](02-prd.md) | NFR-COST allows on-demand Fargate; add Bronze replay Must; keep no always-on cloud ingest |
| [03 Technical architecture](03-technical-architecture.md) | Four planes, Airflow→ECS, IAM, images, replay, cost scenarios, diagrams |
| [04 Data architecture](04-data-architecture.md) | S3 Bronze, contracts, DuckDB limits, quality ownership, replay |
| [05 Roadmap](05-roadmap-and-decisions.md) | DE phases, completion criteria, new ADR candidates |
| [07 Portfolio case](07-portfolio-case.md) | Interview narrative and evidence |
| [01 Discovery](01-discovery-report.md) | Unchanged AS-IS snapshot; this review is the follow-on |

Discovery remains the inspect-first record of the tree as of 2026-12-21. It is not rewritten.

---

## 11. Out of scope for this pass

- Implementing Compose, DAGs, Terraform, CI, or jobs
- Opening GitHub issues
- Rewriting financial engines or Hunter business rules
- Claiming official Webmotors or FIPE access
- Moving ingest to Fargate
