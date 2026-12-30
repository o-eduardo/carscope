# Deliverable 3 — Technical architecture

**Produto:** CarScope (specs existentes: Brand New Car 2.0)  
**Companion:** [01-discovery-report.md](01-discovery-report.md) · [02-prd.md](02-prd.md) · [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) · [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md)

Este documento especifica a arquitetura **alvo**. Não é um rewrite dos engines que funcionam. Alternativas e trade-offs são explícitos.

**Review update (2026-12-21):** ingest local híbrido + lake S3 + processamento Fargate on-demand. Status de capacidade marcado como **Implemented**, **Planned** ou **Proposed**.

**Atualização da separação (2026-12-30):** este arquivo permanece a spec da Application Platform. Runtime, integração e custo da ADP estão em [`carscope-data` 03-data-platform.md](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/03-data-platform.md). Onde as seções 3, 4 e 10 abaixo ainda descrevem Airflow, S3 ou Fargate como MVP ativo de dados, valem os ADRs do repo de dados. Cognito e deploy da app continuam adiados.

Versão canônica em inglês: [`../03-technical-architecture.md`](../03-technical-architecture.md). Termos de stack, IDs e paths permanecem em inglês.

---

## 1. Arquitetura alvo e racional

**Um produto, quatro planos** — não quatro microsserviços.

| Plano | Onde roda | Por quê |
|-------|---------------|-----|
| Product application runtime | SPA estático + AWS serverless | User-facing; deve permanecer barato e disponível quando o pipeline estiver parado |
| Orchestration and control | Airflow local + Postgres no Docker Compose | Agendas, retries, parâmetros, trigger ECS, histórico de run |
| Processing and execution | Tasks ECS Fargate on-demand | Containers versionados para transforms Python, dbt-duckdb, qualidade, publish |
| Storage and analytical layers | Amazon S3 `us-east-1` | Bronze/Silver/Gold duráveis; Bronze é a fonte de replay |

O ingest é uma **preocupação de execução local** no alcance do control plane: o Hunter Python roda na máquina do Operator (Compose ou processo local orquestrado pelo Airflow) e grava Bronze no S3. O Fargate **não** chama a Webmotors no MVP.

**Racional vs rewrite**

- Manter o SPA React e os engines JS: eles *são* o produto.
- Manter o padrão de acesso SAM + DynamoDB: load/save do workspace casa com a UI.
- Manter o Hunter Python: já busca, faz triage e emite um contrato.
- Adicionar identity e isolamento **em volta** do blob, não um framework de backend novo.
- Adicionar medallion + dbt **ao lado** do Hunter, não dentro da Lambda.
- Separar ingest não oficial do processamento cloud para que queda ou mudança de ToS da Webmotors não force redesign do Fargate.

**Rejeitado na Phase 1 (aplicação):** EKS/EC2, RDS/Aurora, Kafka, Spark, Iceberg, MinIO, ingest always-on, split do SPA em BFF + muitos serviços.

**Rejeitado no MVP da ADP:** MWAA, NAT Gateway, services Fargate always-on, ingest Webmotors no Fargate, Secrets Manager para jobs de processamento, EventBridge/Step Functions como segundo orquestrador.

```mermaid
flowchart TB
  subgraph users [Users]
    Buyer[BuyerBrowser]
    Op[OperatorLaptop]
  end
  subgraph app [ProductRuntime]
    FE[ViteSPA]
    COG[CognitoUserPool]
    APIGW[APIGateway]
    LMB[Lambda]
    DDB[DynamoDBPerUserBlob]
    FE --> COG
    FE --> APIGW --> LMB --> DDB
  end
  subgraph control [ControlPlane]
    AF[LocalAirflow]
    PG[(PostgresMetadata)]
    AF --> PG
  end
  subgraph ingest [IngestPlane]
    Hunter[PythonHunter]
  end
  subgraph exec [ExecutionPlane]
    FG[FargateTasks]
  end
  subgraph lake [StoragePlane]
    S3[(S3BronzeSilverGold)]
  end
  Buyer --> FE
  Op --> AF
  AF --> Hunter
  Hunter --> S3
  AF -->|"EcsRunTask"| FG
  FG --> S3
  FE --> S3
```

---

## 2. Application Platform

**Status:** SPA e stack SAM opcional **Implemented**. Cognito, hardening de CORS e consumo de Gold publicado **Planned**.

### 2.1 Frontend e UX

| Escolha | Decisão | Trade-off |
|--------|----------|-----------|
| Framework | Manter React 19 + Vite 8 + Tailwind 4 + Recharts | Sem migração TypeScript na Phase 1 (dívida de portfólio, não valor de usuário) |
| Navegação | Manter tabs no MVP; tab **Market Intelligence** na Phase 3 (J7); router opcional depois | Sem deep links na Phase 1 |
| Charts | Manter Recharts para séries AMI (já no SPA) | Não adicionar servidor de BI |
| Hosting | **Recommended:** Cloudflare Pages ou GitHub Pages para `dist/` | Hosting estático de baixo custo; API permanece na AWS. **Alt:** S3 + CloudFront na conta |
| Webmotors na UI | Produção: só paste JSON / snapshot publicado | Proxy de dev permanece local |

Não hospedar FastAPI em produção para o SPA.

### 2.2 Authentication and authorization

**SaaS target (default in this spec)**

- Amazon Cognito User Pool + Hosted UI (or managed login).
- SPA obtains JWT; API Gateway **Cognito authorizer**.
- Lambda derives `PK = USER#${sub}` from the token. Never from a client-supplied user id.
- Retire **shared API key as primary auth**. Usage plans may remain as a throttle.

**Deferred identity (allowed MVP)**

- Ship SPA on Pages with `VITE_STORAGE=local`.
- Optional personal remote: keep API key for a single `USER#default` (current SAM). Document as **not multi-user**.

### 2.3 Multi-user isolation

| Layer | Rule |
|-------|------|
| DynamoDB | Item key includes authenticated `sub`. Get/Put only that key |
| API | No list-all-users. No `USER#default` in multi-user mode |
| Client | Do not trust `userId` in body |
| CORS | Restrict to the SPA origin(s), not `*` |

### 2.4 Persistence evaluation: DynamoDB blob vs entities vs Postgres

**Access pattern today:** `loadAll` / `saveAll` of `{ budget, expenses, veiculos, scenarios, goals, thresholds, darkMode }`.

| Option | Fits pattern? | Cost | Effort | Verdict |
|--------|---------------|------|--------|---------|
| **A. Per-user JSON blob** (current table PK/SK) | Yes | On-demand | Align Lambda defaults | **Phase 1 recommended** |
| B. Single-table items per vehicle/scenario | Overkill until queries exist | Similar | Large rewrite | Later if 400 KB or server query needed |
| C. Postgres (local or RDS) | Not used for the app; RDS not justified | RDS is idle cost | Extra runtime | **Do not introduce** for the app |

PostgreSQL **is** used locally as **Airflow metadata only**. That is not an application database.

**Blob limits:** DynamoDB item 400 KB. Mitigation: omit `dadosAnuncio.raw` from remote payload; store raw only in ADP Bronze; warn in UI if payload large.

**Must-fix before remote is trustworthy** ([`infra/lambda/handler.mjs`](../../infra/lambda/handler.mjs)):

- Include `veiculos: []` and `valorEntradaDisponivel` in defaults.
- Thresholds **35 / 50 / 65**, not 50 / 65 / 80.
- Prefer **replace** of `data` with a schema-normalized payload rather than shallow merge that can resurrect stale defaults.

Local: keep `LocalStorageAdapter`. No local Postgres for the application.

### 2.5 Backend API

Phase 1 API remains small:

| Method | Path | Auth | Body |
|--------|------|------|------|
| GET | `/data` | JWT (or API key if deferred) | Full workspace |
| PUT | `/data` | JWT | Full workspace |
| OPTIONS | `/data` | CORS | — |

Business logic stays in the SPA (deterministic, tested). Authorization is the only server-side *must*.

Phase 2 may add **GET `/market/opportunities`** as a thin S3 read, or the SPA may fetch a public JSON object directly (cheaper). Prefer **direct object GET** over Lambda if the snapshot is non-secret.

Phase 3 AMI consume: additional static JSON objects, e.g. `market/ami_series_latest.json`. Same rule: **SPA never queries DuckDB**. Pre-aggregate in dbt; publish files. Payload must include `n`, grain, `price_type=listed_ask`, and `generatedAt`. Do not ship raw observation dumps to the browser (size + PII).

### 2.6 Domain engines (do not relocate without cause)

Keep in `src/utils/`: `calculations.js`, `ratingEngine.js`, `decisionScore.js`, `ownershipProjection.js`, `healthClassifier.js`, `financingComparison.js`.

O rating Python no `carscope-data` (`scripts/webmotors/rating.py`) deve eventualmente **chamar fixtures compartilhadas ou um contrato documentado** em vez de divergir. Até o Gold publicar o rating, as cópias JS×Python ficam sinalizadas.

---

## 3. Automotive Data Platform

Ver [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) para models e contratos. Decisões de runtime:

| Component | Responsibility | Status | Why this, not more |
|-----------|----------------|--------|--------------------|
| Docker Compose | Airflow + Postgres metadata + local job images | Planned | Reproducible local DE |
| Apache Airflow | DAGs: hunt → Bronze, process, replay, publish | Planned | Existing `runner.py` becomes tasks |
| PostgreSQL | Airflow metadata only | Planned | Required by Airflow; not the warehouse |
| Python Hunter | HTTP ingest, Bronze write to S3 | Hunter **Implemented**; S3 Bronze **Planned** | Already exists |
| ECS Fargate | Downstream Python, dbt, quality, publish | Proposed | On-demand cloud execution |
| Amazon ECR | Job images tagged by git SHA | Proposed | Immutable deploys |
| Amazon S3 | Bronze / Silver / Gold | Proposed | Lake + replay source |
| DuckDB | In-task SQL engine for dbt | Planned | Embedded, Parquet-native; not a server |
| dbt Core | Models, tests, docs, lineage | Planned | Analytics engineering |
| Parquet | Silver/Gold tables | Planned | Portable analytical format |
| JSON | Bronze raw + app-facing Gold | Planned | Human-debuggable contracts |
| Terraform | Data-platform IaC | Proposed | S3, ECR, ECS, IAM, logs |
| AWS SAM | Application API IaC | **Implemented** skeleton | Keep unless a later ADR unifies IaC |

**Not in the MVP stack:** Spark, Iceberg, Kafka, MinIO, MWAA, NAT Gateway, Glue ETL, DuckDB-in-browser.

Airflow may run **manually** or on a schedule **while the laptop is on**. Failed runs do not take down the SPA.

### 3.1 How Airflow communicates with ECS

**Recommended.** Use the Amazon provider `EcsRunTaskOperator` with `wait_for_completion=True` (or the equivalent deferrable waiter).

Airflow does **not** SSH into tasks and does **not** run dbt on the scheduler for the hybrid MVP path. The scheduler:

1. Confirms the Bronze prefix for `run_id` is complete (`_ingest.json` success contract).
2. Calls `ecs:RunTask` with a pinned task definition.
3. Passes container overrides (environment or command args).
4. Waits for STOPPED and reads the exit code.
5. On success, starts the next task (Silver → dbt/quality → publish) or a single combined processing task if the first increment keeps one image.

**Parameters passed to every processing task**

| Parameter | Purpose |
|-----------|---------|
| `CARSCOPE_RUN_ID` | Acquisition or replay identity |
| `CARSCOPE_BATCH_ID` | Same as `run_id` unless a replay groups batches |
| `CARSCOPE_BRONZE_PREFIX` | `s3://…/bronze/webmotors/dt=…/run_id=…/` |
| `CARSCOPE_SILVER_PREFIX` | Derived Silver output |
| `CARSCOPE_GOLD_PREFIX` | Derived Gold output |
| `CARSCOPE_IMAGE_TAG` | Git SHA of the running image |
| `CARSCOPE_LOGICAL_DATE` | Airflow logical date |
| `CARSCOPE_MODE` | `ingest_followup` or `replay` |

Webmotors tokens are **not** in this parameter set.

### 3.2 Container images and versioning

- One processing image (or a small family: `carscope-transform`, `carscope-dbt`) built in CI.
- Tag with git SHA; optionally also `main`. Task definitions pin the SHA or image digest.
- Do not use a floating `latest` tag in a task definition that Airflow runs.
- Local Compose may run the **same** image against S3 or a localstack-free S3 bucket so replay can be demonstrated without Fargate during early development. The hybrid portfolio path still includes at least one Fargate execution.

### 3.3 IAM and temporary credentials

| Principal | May | Must not |
|-----------|-----|----------|
| Operator ingest identity (laptop) | `s3:PutObject` on `bronze/*`; optional list of own prefixes | Write Gold `*_latest`; `ecs:*` beyond what Airflow needs if split |
| Airflow operator identity | `ecs:RunTask`, `ecs:DescribeTasks`, `iam:PassRole` for the task execution/task roles, read task logs metadata | Read Webmotors secrets into Fargate; write user DynamoDB |
| Fargate **task role** | Read `bronze/*`; read/write `silver/*` and `gold/*`; write quality reports | Call Webmotors; read ingest cookies; write DynamoDB user items |
| Fargate **execution role** | Pull from ECR; write CloudWatch Logs | Access lake data |
| SPA / public readers | `s3:GetObject` on published Gold JSON only | List Bronze; read Silver |

Use task roles, not long-lived keys baked into images. Local Airflow uses a named profile or IAM user with the operator policy; rotate keys; never commit them.

### 3.4 Network

**Recommended MVP:** default or dedicated VPC, **public subnets**, `assignPublicIp=ENABLED` for the short-lived task, plus an **S3 gateway endpoint** (no hourly charge).

- Public IPv4 is billed at $0.005/hour **while the task runs**.
- **No NAT Gateway** in MVP: $0.045/hour idle ≈ $32.85/month before traffic.
- Interface endpoints for ECR/Logs are optional later; they add hourly cost and are not required for a portfolio MVP.
- Security groups: egress HTTPS only as needed (ECR, S3, CloudWatch). No inbound ports on tasks.

Fargate processing tasks do not need egress to `webmotors.com.br`. Replay demos should be able to deny that destination.

### 3.5 Retries, timeouts, idempotency, recovery

| Concern | Spec |
|---------|------|
| Ingest 429 | Keep Hunter `delay_ms` and backoff; Airflow retry with a **cap**; do not hammer |
| Auth 401/403 | Fail the ingest task; write Bronze failure metadata; **do not** start publish |
| Fargate timeout | Task timeout aligned to job SLA (start with 15–30 minutes); Airflow `execution_timeout` slightly higher |
| Retry | Transient ECS/S3 errors retry; data-contract failures do not retry blindly |
| Idempotency | Writes keyed by `run_id` + `payload_hash`; derived partitions for a batch are replaced, not appended twice |
| Publish | Atomic latest pointer only after quality success; previous Gold remains on failure |
| Recovery | Re-run the failed task or the replay DAG for that `run_id`; do not re-scrape to “fix” a parser bug |

### 3.6 Backfill e reprocessamento seletivo

Dois DAGs compartilham o contrato downstream:

| DAG | Começa com | Chama Webmotors? |
|-----|-------------|------------------|
| `carscope_hunt` | Hunter → Bronze → processo Fargate → publish | Sim, localmente |
| `carscope_replay` | Validar prefixo Bronze → processo Fargate → publish | **Não** |

Parâmetros de replay: um `run_id`, uma lista de `run_id`s, um intervalo `dt`, ou todo Bronze completo desde uma data. Concorrência: um writer por partição derivada; `max_active_runs=1` no publish; replay de `run_id`s disjuntos pode rodar com teto baixo (começar em 1–2) para DuckDB/Fargate caberem no orçamento.

### 3.7 Concurrency and resource limits

- Hunter remains sequential across lanes with delay; do not fan out Webmotors calls.
- Fargate: start with **1 vCPU / 2 GB** (minimum memory for 1 vCPU). Raise only after measuring.
- DuckDB: one process per task; no concurrent writers to the same output prefix.
- Airflow pools: `webmotors_ingest=1`, `fargate_process=1` or `2`.

### 3.8 Logging and monitoring

| Component | Minimum |
|-----------|---------|
| Hunter / Airflow local | Structured JSON logs: `run_id`, `lane_id`, `http_status`, `auth_state`; never tokens |
| Fargate | `awslogs` driver; retention 7–14 days |
| Pipeline metadata | `_ingest.json`, `_process.json`, `_publish.json` on S3 with counts, hashes, image tag, duration |
| Quality | Rejection rate, duplicate rate, freshness, success/fail of the publish gate |
| Cost | AWS Budget alarm; no promise of $0 |

Airflow UI is the local control-plane history. CloudWatch is the execution-plane history. S3 metadata objects are the durable cross-plane record if the laptop volume is lost.

### 3.9 Local Airflow operational limitations

| Limitation | Consequence | Mitigation |
|------------|-------------|------------|
| Laptop sleep / shutdown | Scheduler stops; scheduled hunts miss | Document SLA as “last successful run while Operator machine is on”; SPA stays on last Gold |
| Compose without volumes | Postgres metadata lost | Named volume for Postgres; backup optional |
| Catchup | A week offline could enqueue many hunts | `catchup=False` for hunt DAG; replay does not scrape |
| Single Operator | No HA control plane | Acceptable for MVP; cloud orchestration is later |
| Local clock / timezone | `dt=` partitions | Use UTC in contracts; document Operator timezone separately |

### 3.10 Migração futura para orquestração hosted na cloud (não é MVP)

Keep DAGs, image contracts, and Bronze prefixes portable.

Possible later control planes, in increasing idle cost:

1. EventBridge Scheduler → `ecs:RunTask` for **replay/process only** (still no cloud scrape).
2. Step Functions to sequence Fargate tasks if Airflow is retired.
3. Airflow on ECS/Fargate with a small always-on footprint.
4. MWAA — last, because micro is ~$0.29/hour (~$212/month) even when idle.

Do not introduce EventBridge or Step Functions in the MVP: they would duplicate Airflow without an operational need.

Fargate **ingest** remains a future option only after ToS/authorization, auth reliability, IP blocking, credential management, and operational feasibility are validated. Automatic credential renewal is not assumed.

---

## 4. Integration architecture

```mermaid
sequenceDiagram
  participant AF as Airflow
  participant H as Hunter
  participant BR as S3Bronze
  participant FG as Fargate
  participant PUB as S3GoldLatest
  participant SPA as SPA
  participant DDB as DynamoDB
  AF->>H: start hunt
  H->>BR: raw JSON plus _ingest.json
  AF->>FG: EcsRunTask run_id
  FG->>BR: read Bronze
  FG->>PUB: Silver Gold quality publish
  SPA->>PUB: GET snapshot optional
  SPA->>DDB: user garage budget scenarios
  Note over SPA,DDB: User data never written by the pipeline
  AF->>FG: replay run_id
  FG->>BR: read same Bronze
  Note over H,BR: Replay does not call Hunter
```

**Separation**

| Data | Owner | Store |
|------|-------|-------|
| Budget, garage, scenarios | User | localStorage / DynamoDB |
| Market listings, opportunities, history, AMI aggregates | Operator pipeline | S3 Parquet/JSON publish |
| Ingest secrets | Operator laptop | `.env`; never Bronze, never Fargate |
| Pipeline metadata | ADP | S3 `_ingest.json` / `_process.json` / `_publish.json` |

**Freshness SLA:** “as of last successful run”, exposed as `generatedAt` + `runId`. No promise of intra-day cloud refresh. Local Airflow uptime is part of that SLA.

**Independence:** SPA treats snapshot fetch failure as empty catalog.

Contract evolution: extend [car-hunter-import-contract.md](../car-hunter-import-contract.md) (`schemaVersion: 2` when `raw` or `detailRef` is added). Do not invent a parallel JSON shape.

---

## 5. Local development architecture

```mermaid
flowchart LR
  VITE[npmRunDev]
  LS[localStorage]
  CH[FastAPIHunterOptional]
  COMPOSE[ComposeAirflow]
  S3[(S3OrLocalMirror)]
  VITE --> LS
  VITE -.-> CH
  COMPOSE --> S3
  VITE -.-> S3
```

| Command (illustrative) | Mode |
|------------------------|------|
| `npm run dev` | SPA, localStorage, no pipeline |
| FastAPI hunter | Existing `car_hunter_app.py` until Airflow replaces the launcher |
| `docker compose up` | Airflow + Postgres metadata |
| Local processing image | Transform/dbt against S3 for development |
| `sam local start-api` | Optional API test |
| `VITE_STORAGE=remote` | Talk to deployed or SAM local API |

PostgreSQL in Compose is Airflow metadata. DuckDB files are **ephemeral task scratch**, not a shared warehouse volume that Fargate would mount.

Scenario 1 in §10 is local compute + S3 storage: useful before ECS exists, and still valid for parser work.

---

## 6. Cloud deployment architecture

```mermaid
flowchart TB
  Pages[StaticSPAHost]
  COG[Cognito]
  APIGW[APIGateway]
  LMB[Lambda]
  DDB[DynamoDB]
  AF[LocalAirflow]
  ECR[ECR]
  ECS[ECSFargate]
  S3L[S3Lake]
  CW[CloudWatchLogs]
  BUD[AWSBudget]
  Pages --> COG
  Pages --> APIGW --> LMB --> DDB
  AF -->|"RunTask"| ECS
  ECR --> ECS
  ECS --> S3L
  ECS --> CW
  Pages -.-> S3L
  BUD --> CW
```

**Region:** `us-east-1` (N. Virginia).

**IaC**

- Application API: keep **AWS SAM** ([`infra/template.yaml`](../../infra/template.yaml)).
- Data platform: **Terraform** for S3 buckets, ECR, ECS cluster/task definitions, IAM roles, log groups, budget. Remote state: S3 backend + lock (DynamoDB or S3 native lock). Do not store state only on the laptop.
- Frontend hosting may stay outside both if using Pages.

**Do not** put Car Hunter on Lambda or Fargate in the MVP: unofficial API, cookies, IP reputation, and ToS risk.

**Do not** run the SPA against live DuckDB.

GitHub Actions (once git exists): lint/test on PR; build/push image on main; `terraform apply` for data platform on a protected path; `sam deploy` if app infra changed.

---

## 7. Security

| Topic | Spec |
|-------|------|
| Secrets | `.env` gitignored; never commit `WEBMOTORS_*`; never persist tokens in Bronze metadata, Gold, DynamoDB, or logs |
| Hunter | Local credentials only |
| Fargate | Task role; no Webmotors secrets in the task definition |
| AWS | Least privilege as in §3.3 |
| Cognito | Email auth sufficient; MFA optional |
| API | JWT required in multi-user mode; usage plan throttle |
| CORS | Explicit SPA origins |
| Listing PII | Seller phones/names stay in Bronze; Gold for the app should not need seller PII |
| Root `reponse.json` | Do not publish seller-identifying samples in a public repo |
| Images | No credentials in Docker layers |

Webmotors access is **unofficial**. Architecture assumes Operator legal risk; the app must not present listings as an official Webmotors product. Do not redesign the platform around that unofficial access.

---

## 8. CI/CD and testing

**Missing today.** Target:

| Stage | Action |
|-------|--------|
| PR | `npm run lint`, `npm test`, Python tests, dbt parse/test on fixtures |
| Main | Build SPA; build/push processing image; deploy Pages |
| Data platform | `terraform plan` on PR; apply on protected main |
| Replay fixture | CI job that rebuilds Silver/Gold from sanitized Bronze fixtures **without** network to Webmotors |

Keep domain tests as the regression gate for BR changes. Add Playwright later for J1–J5 smoke.

Environment management: `.env` locally; GitHub Actions secrets for AWS deploy roles (OIDC preferred over long-lived keys). Separate `dev` prefixes or buckets from published Gold if both exist.

---

## 9. Observability

| Runtime | Minimum |
|---------|---------|
| Lambda | JSON errors, no token logging, CloudWatch retention 7–14 days |
| API Gateway | 4xx/5xx metrics; usage plan |
| SPA | User-visible save/load errors |
| Airflow | Task logs, `run_id`, `auth_failure` flag |
| Fargate | CloudWatch Logs; exit code surfaced to Airflow |
| Lake | `_process.json` counts: received, processed, rejected, duplicates |
| Cost | AWS Budget + alarm |

No Datadog/X-Ray required for MVP.

Troubleshooting path: Airflow task → `_ingest.json` / `_process.json` → CloudWatch stream for the Fargate task id → Bronze prefix listing. Replay is the recovery tool after a code fix.

---

## 10. Avaliação de custo

**Mechanisms**

- On-demand Fargate; tasks stop when the job ends.
- S3 Standard for the lake; lifecycle rules later if Bronze grows.
- No NAT, no MWAA, no always-on ECS service, no RDS.
- Short CloudWatch retention.
- Pipeline ingest local; processing on-demand.
- Budget alarm. Document actual bills after first deploy.

**Do not assume Free Tier eligibility. Do not promise zero cost.**

### 10.1 Price classes (us-east-1, list prices checked 2026-12)

| Class | Meaning | Examples |
|-------|---------|----------|
| Always-free allowances | Do not expire with the 12-month window | Some Lambda/DynamoDB allotments; Cognito MAU class; Step Functions 4,000 Standard transitions/month |
| Time-limited free offers | Often 12-month | Historical S3/API Gateway style offers — verify; do not design as if they last forever |
| Usage-based | Bill follows consumption | S3 $0.023/GB-month; PUT $0.005/1k; GET $0.0004/1k; Fargate $0.04048/vCPU-hour + $0.004445/GB-hour; public IPv4 $0.005/hour while attached; ECR $0.10/GB-month; CloudWatch Logs $0.50/GB ingest |
| Idle charges | Bill even when nothing runs | NAT Gateway $0.045/hour (~$32.85/month); MWAA micro $0.29/hour (~$212/month); always-on Fargate; leftover Elastic IPs; Secrets Manager $0.40/secret-month |

Athena, if added later: $5.00/TB scanned, 10 MB minimum per query.

### 10.2 Three scenarios

**Scenario 1 — Local development with AWS storage**

- Compute: laptop (Hunter, optional local dbt).
- AWS: S3 lake + IAM user/role.
- Cost drivers: S3 storage and **request count** (many tiny Bronze JSON objects). Compact page files where practical.
- Complexity: lowest cloud surface. Does not yet demonstrate Fargate.
- Relative monthly: typically cents to a few dollars at portfolio volume, dominated by requests and retained Bronze, not by compute.

**Scenario 2 — Hybrid MVP: local Airflow + Fargate processing**

- Compute: local ingest; on-demand Fargate for transform/dbt/publish.
- Extra drivers: Fargate task-seconds, public IPv4 while the task runs, ECR image storage, CloudWatch ingest.
- Worked illustration: one 1 vCPU / 2 GB task, 15 minutes/day. Fargate ≈ 0.25 × (0.04048 + 2×0.004445) ≈ $0.012/day ≈ $0.37/month, plus ~$0.04 IPv4, plus logs/ECR. Image pull time is billed.
- Complexity: medium. This is the target portfolio architecture.
- Idle: near zero if tasks stop, log retention is capped, and no NAT/MWAA exists.

**Scenario 3 — Fully cloud-hosted orchestration and processing**

- Adds always-on orchestration (MWAA or Airflow on ECS).
- MWAA micro ≈ $212/month before workers; small ≈ $358/month. This is the first design with a large idle bill.
- Complexity: highest. Justified only when the laptop control plane is no longer acceptable.
- Ingest on Fargate is still a separate legal/ops decision, not implied by moving the scheduler.

### 10.3 Fixed costs to avoid in MVP

NAT Gateway, MWAA, always-on Fargate services, Secrets Manager, unretained “never expire” log groups, idle public IPs, CloudFront if Pages works.

Personal/portfolio scale should stay low in Scenario 2 if jobs stop. Record the real bill; do not advertise $0.

---

## 11. Technology evaluation summary

| Decision | Choose | Do not choose | Why |
|----------|--------|---------------|-----|
| App compute | Lambda | EC2/ECS service | Cost, scale-to-zero |
| App data | DynamoDB blob | RDS, app Postgres | Access pattern + cost |
| Auth | Cognito (target) | Rolling JWT in Lambda | MAU allowance, IAM integration |
| SPA host | Pages | Amplify default | Cost control |
| DE orchestrator | Airflow local | MWAA in MVP | Cost; portable DAGs later |
| Processing | Fargate on-demand | Always-on ECS service | Pay per run |
| Ingest | Local Hunter | Fargate scrape in MVP | ToS, cookies, IP reputation |
| Lake | S3 | Laptop disk as system of record | Replay and Fargate input |
| Warehouse engine | DuckDB in-task | Redshift; shared DuckDB server | Volume + no multi-user need |
| Transform | dbt Core | notebooks only | Tests and lineage |
| AMI serve | Static JSON Gold | DuckDB-in-browser, Lambda SQL | Cost + app independence |
| App IaC | SAM | Rewrite now | Already present |
| Data IaC | Terraform | Click-ops | Portfolio + repeatability |
| Queue/stream | none | Kafka | No lag/consumer requirement |
| Table format | Parquet files | Iceberg in MVP | Volume does not justify |
| Cloud workflow | none in MVP | EventBridge + Step Functions now | Airflow already orchestrates |

---

## 12. Open technical items

See [05](05-roadmap-and-decisions.md) for product-owner approvals and ADR candidates. See [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md) for the review that produced this revision.
