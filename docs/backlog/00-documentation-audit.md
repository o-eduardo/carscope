# Documentation audit for backlog engineering

**Date:** 2026-12-29 (America/Sao_Paulo)  
**Scope:** inspect existing CarScope artifacts before defining the backlog framework.  
**Not in scope:** GitHub Issues, application code, architecture redesign.

Discovery remains an inspect-first snapshot dated 2026-12-21. This audit records the repository as it exists on 2026-12-29.

---

## 1. Artifact inventory

### 1.1 Authoritative product and architecture set

| Artifact | Location | Purpose |
|----------|----------|---------|
| Spec index | [`docs/brand-new-car-2.0/README.md`](../brand-new-car-2.0/README.md) | Names the seven deliverables and the CarScope rename |
| Discovery report | [`docs/brand-new-car-2.0/01-discovery-report.md`](../brand-new-car-2.0/01-discovery-report.md) | AS-IS snapshot of 2026-12-21. Facts were not rewritten after later reviews |
| PRD | [`docs/brand-new-car-2.0/02-prd.md`](../brand-new-car-2.0/02-prd.md) | Journeys, FR/NFR/BR, phase scope, capability acceptance |
| Technical architecture | [`docs/brand-new-car-2.0/03-technical-architecture.md`](../brand-new-car-2.0/03-technical-architecture.md) | Target runtime, IAM, cost, CI, security |
| Data architecture | [`docs/brand-new-car-2.0/04-data-architecture.md`](../brand-new-car-2.0/04-data-architecture.md) | Lake layout, contracts, quality, identity, replay |
| Roadmap and decisions | [`docs/brand-new-car-2.0/05-roadmap-and-decisions.md`](../brand-new-car-2.0/05-roadmap-and-decisions.md) | Sequencing, ADR candidates, Q1–Q12, issue packs A–O |
| Architecture review | [`docs/brand-new-car-2.0/06-architecture-review.md`](../brand-new-car-2.0/06-architecture-review.md) | Hybrid ingest/processing decisions that updated 02–05 and 07 |
| Portfolio case | [`docs/brand-new-car-2.0/07-portfolio-case.md`](../brand-new-car-2.0/07-portfolio-case.md) | Interview narrative and demo evidence |
| Portuguese mirrors | [`docs/brand-new-car-2.0/pt-br/`](../brand-new-car-2.0/pt-br/README.md) | Translation. English wins on divergence |

### 1.2 Supporting product and engineering docs

| Artifact | Location | Purpose |
|----------|----------|---------|
| Docs index | [`docs/README.md`](../README.md) | Status language: Implemented / Planned / Proposed |
| Product README | [`README.md`](../../README.md) | Current runtime vs planned platform |
| Setup | [`docs/development/setup.md`](../development/setup.md) | Local app and Hunter commands |
| DE overview | [`docs/data-engineering/overview.md`](../data-engineering/overview.md) | Short target-flow summary |
| Portfolio overview | [`docs/portfolio/README.md`](../portfolio/README.md) | Honest implemented vs planned line |
| ADR conventions | [`docs/adr/README.md`](../adr/README.md) | ADR files are not accepted until written and signed |
| ADR template | [`docs/adr/0000-template.md`](../adr/0000-template.md) | Empty template only |
| Import contract | [`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) | App ↔ Hunter `schemaVersion: 1` |
| Financing rules | [`docs/regras simulador financiamento.md`](../regras%20simulador%20financiamento.md) | BR source for financing |
| Rating rules | [`docs/regras rating veiculos.md`](../regras%20rating%20veiculos.md) | BR source for rating |
| Hunter filters | [`docs/webmotors-api-filtros.md`](../webmotors-api-filtros.md) | Unofficial search behavior |
| Hunter lanes | [`docs/webmotors-car-hunter-lanes.md`](../webmotors-car-hunter-lanes.md) | Lane catalog notes |
| Contributing | [`CONTRIBUTING.md`](../../CONTRIBUTING.md) | Branch, commit, secret, and docs rules |
| CI | [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | `web` lint/test/build and Hunter unit tests |
| Issue templates | [`.github/ISSUE_TEMPLATE/`](../../.github/ISSUE_TEMPLATE/) | Thin human templates; not AI-ready |
| Placeholders | [`orchestration/`](../../orchestration/README.md), [`processing/`](../../processing/README.md), [`analytics/dbt/`](../../analytics/dbt/README.md), [`infra/terraform/`](../../infra/terraform/README.md) | Planned homes; no implementation |

### 1.3 Working notes that are not source of truth

These files remain in `docs/` and can contradict the 2.0 set. Backlog authors must not treat them as current requirements:

- [`docs/implementation_plan.md`](../implementation_plan.md) — early SPA scaffolding plan; discovery already marks it stale
- [`docs/prd-plano-acao.md`](../prd-plano-acao.md), [`docs/prd-rating-veiculos.md`](../prd-rating-veiculos.md)
- [`docs/feature-analise-inteligente-compra-veiculos.md`](../feature-analise-inteligente-compra-veiculos.md)
- [`docs/avaliacao-motor-decisao-2026-07.md`](../avaliacao-motor-decisao-2026-07.md)
- [`docs/criticas-tela-dashboard.md`](../criticas-tela-dashboard.md), [`docs/critica-metas-aporte-limites.md`](../critica-metas-aporte-limites.md)
- [`docs/ideias-novas-graficos.md`](../ideias-novas-graficos.md), [`docs/proposta-reformulacao.md`](../proposta-reformulacao.md)
- [`infra/README.md`](../../infra/README.md) — still describes S3/CloudFront frontend deploy and omits `veiculos` from the DynamoDB payload table

---

## 2. Source-of-truth mapping

| Subject | Authoritative source | Notes |
|---------|----------------------|-------|
| Product intent, journeys, FR/NFR/BR IDs | PRD `02` | Technology choices are constrained by `03`, not by the PRD |
| Application runtime, auth, hosting, IAM, cost, CI | Technical architecture `03` | Cognito is the SaaS target; deferred identity remains an allowed MVP |
| Lake, contracts, quality ownership, identity, replay | Data architecture `04` | SPA never queries DuckDB; only Hunter writes Bronze |
| Sequencing, ADR candidates, owner questions | Roadmap `05` | ADR candidates are **not** accepted ADRs |
| Hybrid execution | Review `06` plus the 2026-12-21 updates in `02`–`05` | Local ingest, S3 lake, on-demand Fargate processing, Bronze replay |
| Portfolio claims | `07` and [`docs/portfolio/README.md`](../portfolio/README.md) | Do not describe planned pieces as running |
| Financing / rating / health / TCO / decision numbers | Existing JS engines and tests, plus `docs/regras *.md` | PRD: do not change BR numbers without a versioned rule update **and** tests |
| Garage import | [`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) | Architecture says extend this contract; do not invent a parallel JSON shape |
| AS-IS code facts | Discovery `01` for 2026-12-21; current tree for later facts | Git, CI, README, and GitHub now exist |
| Language | English specs | `pt-br/README.md` states English originals prevail |
| Accepted architecture decisions | `docs/adr/*.md` with Status Accepted | **None exist yet** |

When two current documents disagree, record the contradiction. Do not let a coding agent pick a winner.

---

## 3. Decisions and constraints that backlog work must respect

### 3.1 Locked or accepted for this phase

- Preserve React SPA, JS engines, local Hunter, and import contract v1 unless a documented rule change is approved.
- Hybrid MVP: local Webmotors ingest, Bronze on S3, local Airflow/Compose, on-demand Fargate for downstream processing.
- Fargate does not call Webmotors and does not receive ingest cookies.
- Any complete Bronze batch must be reprocessable without a new source acquisition (Q12 accepted in the review).
- Hybrid processing was accepted in the review (Q11).
- Replay is required for DE MVP.
- SPA availability does not depend on the pipeline.
- Cost constraints: no NAT Gateway, MWAA, always-on Fargate, RDS/Aurora, Spark, Iceberg, Kafka, MinIO, or Secrets Manager for processing jobs in the MVP.
- Listed prices are asks, not transactions. Absence from a later hunt is not sold.
- Automotive identity is `vehicle_config_id`, not SKU and not listingId as the market grain.
- Q5 (initialize git) and Q6 (public portfolio, no samples/secrets/PII) have been executed in the repository even though `05` still lists them as open questions.

### 3.2 Spec defaults that are not signed ADRs

`05` lists ADR-001 through ADR-023 as **candidates**. `docs/adr/README.md` says they are not accepted until a file is written and signed. No ADR files exist.

Backlog implication: an implementation issue may cite the **spec default** as a constraint. It may not treat the candidate as a signed ADR. If the issue would change a candidate default, it is `BLOCKED` until an ADR issue is accepted.

### 3.3 Owner questions still open

| ID | Question | Spec default if unanswered | Backlog effect |
|----|----------|----------------------------|----------------|
| Q1 | Phase 1 user model | Cognito target; localStorage shippable MVP | Identity issues stay blocked until Q1 is answered. SPA hosting can proceed on localStorage |
| Q2 | Webmotors legality | Proceed locally with unofficial warning | ADP ingest issues must carry NFR-LEGAL; they must not claim official access |
| Q3 | Frontend host | Pages (Cloudflare **or** GitHub) | A hosting issue must name one host, or stay blocked |
| Q4 | Persistence model | Per-user JSON blob | Entity-model work is out of MVP unless 400 KB is measured |
| Q7 | BV rate curve | Keep Santander mirror | Do not “fix” BV rates in implementation issues |
| Q8 | FIPE overlay | Skip until access is explicit | FR-AMI-11 stays out of MVP issues |
| Q9 | AMI timing | Ship descriptive Phase 3 with n-gate | AMI issues still need a documented n minimum |
| Q10 | EV-impact UI | Notebook only | Do not create Buyer UI issues for causal claims |

Q11 and Q12 are accepted. They are not open.

---

## 4. Documentation gaps

These gaps are missing decisions or missing measurable contracts. They are not invitations to invent answers in an issue.

| Gap | Why it matters for backlog |
|-----|----------------------------|
| No accepted ADR files | Coding agents cannot treat ADR-001–023 as signed |
| Q1 unanswered | FR-AP-05 and Pack D cannot become READY |
| Q3 names two hosts | Pack C cannot become READY until one host is chosen |
| AMI n minimum is “documented” but never numbered | FR-AMI-04 / NFR-AMI-SAMPLE issues cannot be READY |
| Fuel/engine extraction rules are “Missing today” with only illustrative normalization | `vehicle_config_id` implementation needs a written mapping or a spike |
| Powertrain map seed is named, not specified | Same identity risk (R13) |
| Segment map for AMI “Could” comparison is undocumented | FR-AMI-06 segment mode needs a decision or stays out of the first AMI slice |
| Silver ownership: Python parse vs dbt is “either split is acceptable” | First processing issue must record the chosen split |
| First Fargate increment: combined image vs Silver → dbt → publish tasks is optional | Orchestration issues must record the chosen increment |
| Exact S3 bucket names undecided | Issues must use parameters, not invent production names as requirements |
| Published Gold public-read vs SPA-host fronting undecided | SPA consume issues need one consume path |
| Whether sanitized fixtures may be committed is an open non-blocking question in `05` | CI replay and parser tests need a fixture policy before those issues are READY |
| `_process.json` is required by architecture, but `04` §3 S3 layout lists `_ingest.json` and `_publish.json` and quality reports, not `_process.json` | Processing issues must still emit `_process.json` per `03` §3.8 and `04` §6 |
| Combined processing vs split tasks, and local Scenario 1 vs Fargate Scenario 2 | Early parser work may run locally; portfolio path still requires at least one Fargate execution. Issues must say which runtime they prove |
| Existing GitHub issue templates are too thin for AI execution | Future issues must use the backlog template, not the current YAML forms alone |
| Pack A in `05` is partly done (git, README, CI) | Backlog creation must not reopen completed foundation work as if it were missing |

---

## 5. Contradictions and ambiguities

| Topic | Conflict | Backlog handling |
|-------|----------|------------------|
| Git / CI / README | Discovery `01` and portfolio `07` still say the tree has no git or CI. The repo now has both | Treat `01` as a dated snapshot. Current README and CI are Implemented |
| Capability status | `03`/`06`/`07` mark S3, Fargate, ECR, Terraform as **Proposed**. `docs/data-engineering/overview.md` and placeholders mark the platform **Planned**. `05` treats hybrid Fargate as the accepted DE path | For backlog, hybrid Fargate is the implementation assumption. Status language in new docs should say Planned until code exists. Do not reopen Q11 |
| Health thresholds | Frontend `35/50/65`. Lambda defaults `50/65/80`. `infra/README.md` omits `veiculos` | Remote-parity issues must use PRD/BR-01 and `03` §2.4, not Lambda defaults |
| Lambda merge | `03` requires replace of normalized payload. Handler still shallow-merges `{ ...DEFAULT_DATA, ...payload }` | Same Pack B defect |
| Frontend hosting | `03` recommends Pages. `infra/README.md` still describes S3 + CloudFront | Hosting issues follow `03` after Q3 names the host |
| Discovery rating year table | Discovery notes `pontuarAno` vs older docs | Rating issues follow current `ratingEngine.js` and tests unless a BR change is approved |
| Dual rating implementations | JS canonical per ADR-004 candidate; Python mirror exists | Do not let a Hunter issue silently change JS rating |
| Import source | Current app imports FastAPI `:8765`. Target Phase 2 is published Gold JSON | Phase 1 issues keep the local contract. Phase 2 issues must not require production `:8765` |
| `04` Silver columns are “illustrative” | Fuel/powertrain/motorization are required by FR-ADP-15 but extraction is unspecified | Identity issues need a spike or a written mapping first |
| Observation uniqueness | `04` §5.3 says `(listing_id, observed_at, batch_id)`; replay text also keys work by `run_id` + `payload_hash` | Issues must state both grains explicitly |
| Roadmap next steps | `05` still says do not open issues until git exists, and lists Pack A as future work | Git exists. Pack A remainder should be audited against the current tree before new issues |

---

## 6. Requirements not yet translated into implementation work

The current tree implements the personal SPA, local Hunter, import contract, optional personal SAM API, unit tests, git, CI, and product docs.

Still unimplemented relative to the specs:

**Application Platform**

- Lambda payload parity (`veiculos`, `valorEntradaDisponivel`, thresholds 35/50/65, safer write semantics)
- CORS hardening
- Static hosting of the SPA
- Optional Cognito isolation (Q1)
- Consume last published market snapshot (Phase 2)
- Market Intelligence UI (Phase 3)
- Router / deep links (Could)

**Automotive Data Platform**

- Bronze writer to S3 + `_ingest.json`
- Sanitized fixtures
- Docker Compose + local Airflow
- Terraform for lake, ECR, ECS, IAM, logs, budget
- Python Silver, dbt Core, DuckDB, quality gates, Gold publish
- `fct_listing_observation`, `dim_vehicle_configuration`, observation states
- Replay DAG and CI fixture replay
- SPA GET of `opportunities_latest.json`

**Cross-cutting**

- Accepted ADR files
- Operator runbooks
- Budget alarm and log retention

Roadmap packs A–O are a sequencing sketch, not implementation-ready issues. Pack A is partially complete. Packs must be rewritten to the issue template before execution.

---

## 7. Dependencies between capabilities and foundations

```mermaid
flowchart TB
  git[Git CI README]
  parity[Lambda remote parity]
  host[SPA static hosting]
  ident[Cognito if Q1]
  bronze[Bronze on S3]
  fixtures[Sanitized fixtures]
  compose[Compose Airflow]
  tf[Terraform lake IAM ECR]
  silver[Silver plus dbt Gold]
  hist[Observations and config dim]
  replay[Bronze replay]
  consume[SPA Gold consume]
  ami[AMI Gold and UI]
  git --> parity
  git --> host
  host --> ident
  bronze --> compose
  fixtures --> silver
  tf --> silver
  bronze --> silver
  compose --> silver
  silver --> hist
  hist --> replay
  replay --> consume
  replay --> ami
```

Practical dependency rules:

- Phase 1 hosting does not wait for Airflow.
- Cognito does not wait for Airflow.
- Fargate processing depends on a Bronze contract and readable storage. It does not depend on a live Hunter.
- Replay depends on complete Bronze prefixes, not on Webmotors.
- SPA Gold consume depends on a published contract, not on Cognito.
- AMI depends on observation history and configuration identity.
- CI fixture replay depends on a fixture policy and a parser/Silver path.

Shared foundations that many issues will need: repository conventions, secret handling, `_ingest.json` contract, S3 prefix layout, image/runtime choice, and quality-gate behavior.

---

## 8. Implications for backlog creation

1. Write issues against English `02`–`07`, current code, and accepted ADRs. Do not write issues from stale notes or from discovery facts that the repo has already superseded. Issue titles and bodies themselves are written in pt-BR for human review.
2. Do not mark an issue READY if it depends on Q1, an unnamed Pages host, an unnumbered AMI n-gate, unspecified fuel/engine mapping, or an unsigned change to an ADR candidate.
3. Record spec defaults as constraints when the issue adopts them. Do not pretend those defaults are signed ADRs.
4. Split hybrid data-platform work by contract: Bronze, Silver, dbt/quality, publish, replay, consume. Keep each slice independently verifiable with fixtures.
5. Keep ingest credentials, Webmotors calls, and Fargate processing in different issues unless the issue is an explicit end-to-end Operator demo after the contracts exist.
6. Existing GitHub issue YAML templates are insufficient for AI execution. The next phase should adopt the backlog template. This phase does not change those templates.
7. Do not create GitHub Issues until this framework is accepted.
