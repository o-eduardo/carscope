# Deliverable 2 — Product Requirements Document

**Product:** CarScope (Brand New Car 2.0 specs)  
**Companion:** [01-discovery-report.md](01-discovery-report.md) · [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md)  
**Status:** Specification. Requirements are product intent; technology is constrained in [03](03-technical-architecture.md).  
**Review update (2026-12-21):** ADP may use on-demand Fargate for downstream processing; Webmotors ingest stays local; any stored Bronze batch must be reprocessable without a new Webmotors call.

**Split update (2026-12-30):** ADP lives in [`carscope-data`](https://github.com/o-eduardo/carscope-data) and is priority 1. This app stays local. Hosting, Cognito, and remote API are out of the active plan. “Usable public product” is no longer the first delivery goal.

Legend: **FR** functional · **NFR** non-functional · **BR** business rule.  
**AP** = Application Platform · **ADP** = Automotive Data Platform.

---

## 1. Vision and objectives

Brand New Car is a **vehicle acquisition intelligence and financial planning** product.

It helps a person in Brazil:

1. Decide whether buying a vehicle is **financially viable**.
2. **Discover and compare** used vehicles.
3. Understand **total cost of ownership**.
4. **Simulate financing**.
5. Judge **attractiveness** (rating, FIPE, listing quality, hunter lanes).
6. Choose with an explicit **trade-off** (quality vs cost vs viability).
7. Understand **how listed prices for a configuration and segment have evolved** (Market Intelligence) — without treating ask prices as transactions.

**Simultaneous goals**

| Goal | Success looks like |
|------|--------------------|
| Local usable app | The buyer completes the core journey on the author’s machine; hosting is deferred |
| Portfolio | Data Engineering evidence lives in `carscope-data`; this repo keeps the decision product |

**Cost efficiency is a product requirement**, not an infra afterthought (NFR-COST).

---

## 2. Target users and personas

| Persona | Job | Frequency | Notes |
|---------|-----|-----------|--------|
| **Buyer** | Plan a used-car purchase against a real budget | Burst (weeks of search) | Primary user of AP |
| **Operator** | Run local acquisition and publish market snapshots | Daily/weekly while hunting | Primary user of ADP; may be the same person as Buyer in v1 |
| **Owner / Buyer (AMI)** | Understand listed-price evolution of a configuration they own or consider | Occasional | Same human as Buyer; uses Market Intelligence, not garage scoring |
| **Hiring reader** | Evaluate architecture and code quality | One-time | Does not log into the app |

**Phase 1 user-model (open — see [05](05-roadmap-and-decisions.md)):** default in this PRD is **Buyer can use the app fully with local data**; **cloud accounts (Cognito) are the SaaS target**. A public demo without accounts remains a valid MVP if identity is deferred.

Out of scope as personas: dealers, banks, fleet managers, multi-marketplace aggregators.

---

## 3. Main user journeys

```mermaid
flowchart TD
  A[Enter budget and expenses] --> B[Set goals and health thresholds]
  B --> C{Vehicles}
  C -->|Manual or JSON URL| D[Garage]
  C -->|Published snapshot or local Hunter| D
  D --> E[Create financing scenario]
  E --> F[Review TCO health rating]
  F --> G[Central de Decisao ranking]
  G --> H[Action plan]
```

### J1 — Financial baseline (AP)

Buyer records net income, other revenue, fixed expenses, investment contribution, available down payment, and optional health threshold overrides.

**Acceptance:** Sobra livre, suggested metas (20% / 30%), and health classification of any scenario use the same numbers across Orçamento, Central de Decisão, and Análise.

### J2 — Register vehicles (AP)

Buyer adds vehicles manually or from Webmotors JSON/URL (dev proxy or paste). Garage stores listing fields, risk flags, rating, visit/contact.

**Acceptance:** Duplicate identity (listingId / URL / fingerprint) updates rather than duplicating. `leilaoSinistro` and `repasse` cannot be saved as eligible purchases (existing eligibility).

### J3 — Import opportunities (AP + integration)

Buyer imports a **published** or **local** opportunity bundle into the garage. Import **never** wipes the garage.

**Acceptance:** schemaVersion 1 (or successor) merge rules in [car-hunter-import-contract.md](../car-hunter-import-contract.md). App remains usable if the bundle is missing or stale (empty import, manual path still works).

### J4 — Simulate financing and TCO (AP)

Buyer creates one or more scenarios (bank, term, down payment, operating costs). System computes Price installment, fees, IOF, CET, comfort band, TCO, negative equity.

**Acceptance:** Numbers match [docs/regras simulador financiamento.md](../regras%20simulador%20financiamento.md) and existing tests unless a documented rule change is approved.

### J5 — Decide (AP)

Buyer opens Central de Decisão, optionally changes weight preset, sees winner/runner-up, comparison table, and action plan.

**Acceptance:** Ranking uses qualidade / custo / viabilidade as implemented; changing preset re-ranks without data loss.

### J6 — Operate acquisition (ADP, Operator)

Operator triggers a hunt (manual or scheduled while the machine is on). Pipeline records run_id, stores raw payloads, triages, runs dbt tests, publishes a snapshot. Auth failure is visible and recoverable without code changes.

**Acceptance:** Application availability does not depend on this job succeeding.

### J7 — Market Intelligence (AP consume + ADP history)

Buyer/Owner selects a **vehicle configuration** (make, model, model year, trim, engine, transmission, powertrain) and a period. The app shows listed-price evolution, distribution, observation counts, optional region, nominal vs IPCA-real, and optional comparison with another configuration or segment.

**Acceptance:** UI copy states listed prices ≠ transaction prices. n per period is visible. Empty/sparse periods show “insufficient observations”, not a fabricated line. Individual garage vehicle TCO is **not** labelled as market value. Disappeared listings are **not** labelled sold.

**Not in J7 (future research):** causal claims about EV penetration vs ICE prices.

---

## 4. Functional domains

### 4.1 Application Platform

| Domain | Intent | Source today |
|--------|--------|----------------|
| Identity | Who owns the workspace | Missing |
| Financial profile | Budget, expenses, goals, thresholds | Orçamento / Metas |
| Vehicle management | Garage CRUD, status, visit, contact | Garagem |
| Scoring | Rating + decision score | ratingEngine, decisionScore |
| Financing | Banks, Price, CET, fees | calculations, Cenários |
| TCO and risk | Ownership, equity, health, KM risk | ownershipProjection, healthClassifier |
| Comparison | Side-by-side and ranking | Dashboard |
| Backup | JSON export/import | DataBackup |
| Market consume | Import published opportunities | Hunter client (local only) |

### 4.2 Automotive Data Platform

| Domain | Intent | Source today |
|--------|--------|----------------|
| Acquisition | Search/detail from Webmotors | [`carscope-data` Hunter](https://github.com/o-eduardo/carscope-data) |
| Orchestration | Schedule, retry, run metadata | Dagster in `carscope-data` (L0 empty; assets Planned) |
| Medallion storage | Bronze raw, silver normalized, gold products | Planned in `carscope-data` |
| Quality | Tests, dedup, health of search | Hunter tests Implemented; Soda/dbt Planned |
| History | Listing snapshots vs market aggregates | Dated reports only |
| Vehicle configuration identity | Comparable trims without SKU | Missing (`versao` string + listingId) |
| Market Intelligence products | Price/volume series for SPA | Missing |
| Publish | Contract for the app | import-bundle on :8765 until Gold exists |

### 4.3 Automotive Market Intelligence (AMI)

New functional domain. Consumed by the SPA; computed on ADP gold. Distinct from garage scoring and from a single listing’s history.

| Question the product may answer (descriptive) | Question it must not answer (yet) |
|-----------------------------------------------|-----------------------------------|
| How have **listed** prices for config X moved over the observed window? | What did this VIN sell for? |
| Is this **segment’s listed** median up or down vs last period? | Will this car appreciate? |
| How does config A’s listed distribution compare with config B? | Did EVs *cause* ICE prices to fall? |
| How do combustion / hybrid / BEV listed medians differ **in this sample**? | National official market index |

---

## 5. Functional requirements

### Application Platform

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| FR-AP-01 | Buyer can complete J1–J5 without Car Hunter running | Must | 1 |
| FR-AP-02 | Preserve existing tabs and engines unless a BR change is approved | Must | 1 |
| FR-AP-03 | Persist workspace locally (default) | Must | 1 |
| FR-AP-04 | Optional remote persist of the same workspace shape | Must | 1 |
| FR-AP-05 | If accounts are in scope: sign-up/sign-in; data isolated per user | Must* | 1 |
| FR-AP-06 | Export/import JSON backup (existing v3) | Must | 1 |
| FR-AP-07 | Vehicle rating persisted on save; ineligible flags block | Must | 1 |
| FR-AP-08 | Financing simulation with documented bank curves and CET | Must | 1 |
| FR-AP-09 | TCO, negative equity, health vs configurable thresholds | Must | 1 |
| FR-AP-10 | Decision ranking with presets | Must | 1 |
| FR-AP-11 | Import opportunity bundle without deleting garage | Must | 1 |
| FR-AP-12 | Consume **last published** market snapshot in production (no :8765) | Must | 2 |
| FR-AP-13 | Show snapshot freshness (`generatedAt`, `runId`) | Should | 2 |
| FR-AP-14 | Deep links / router | Could | 3 |
| FR-AP-15 | Server-side recomputation of scores | Could | 3 |
| FR-AMI-01 | Market Intelligence section in the SPA (filters + charts + n) | Must | 3 |
| FR-AMI-02 | Select a vehicle configuration (not a SKU; not listingId as primary) | Must | 3 |
| FR-AMI-03 | Period control (weekly / monthly) and region filter | Must | 3 |
| FR-AMI-04 | Show median, mean, P25, P75 of **listed** price; show observation count | Must | 3 |
| FR-AMI-05 | Nominal and IPCA-adjusted series when IPCA gold exists | Should | 3 |
| FR-AMI-06 | Compare two configurations or a configuration vs a segment | Should | 3 |
| FR-AMI-07 | Caption: listed ≠ transacted; market trend ≠ this vehicle’s value | Must | 3 |
| FR-AMI-08 | Consume published AMI JSON (SPA does not query DuckDB) | Must | 3 |
| FR-AMI-09 | Mileage distribution and listing volume for the same grain | Should | 3 |
| FR-AMI-10 | Trend indicator (up / down / flat) with sample-size gate | Could | 3 |
| FR-AMI-11 | Overlay FIPE reference when a licensed/allowed series exists | Could | 3+ |
| FR-AMI-12 | EV-impact / causal analysis UI | Won’t | until research ADR |

\*FR-AP-05 is Must for the **SaaS target**; if identity is deferred, Phase 1 ships FR-AP-01–04 and 06–11 only.

### Automotive Data Platform

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| FR-ADP-01 | Reuse existing search, lanes, triage, import-contract builder | Must | 2 |
| FR-ADP-02 | Persist **raw JSON** per run and listing (Bronze on S3) | Must | 2 |
| FR-ADP-03 | Orchestrate with Airflow locally (Compose) | Must | 2 |
| FR-ADP-04 | Transform with dbt Core on DuckDB; Parquet on S3 | Must | 2 |
| FR-ADP-05 | Dedup by listingId + fingerprint | Must | 2 |
| FR-ADP-06 | Record ingest metadata: run_id, lane, timestamps, HTTP status, payload hash | Must | 2 |
| FR-ADP-07 | Explicit auth-failure state; no silent empty success | Must | 2 |
| FR-ADP-08 | Publish gold opportunity contract + listing snapshot tables | Must | 2 |
| FR-ADP-09 | Listing-level history (price/status over runs) as **append-only observations** | Must | 2 |
| FR-ADP-10 | Market-level aggregates (configuration and segment) | Must | 3 |
| FR-ADP-11 | Automatic credential renewal | Won’t | until official API |
| FR-ADP-12 | Always-on cloud ingest | Won’t | cost |
| FR-ADP-21 | Persist Bronze raw payloads and `_ingest.json` on S3 | Must | 2 |
| FR-ADP-22 | Run downstream Python/dbt/quality/publish as on-demand jobs (Fargate in the hybrid target) | Must | 2 |
| FR-ADP-23 | Reprocess any complete Bronze batch stored in S3 without calling Webmotors | Must | 2 |
| FR-ADP-24 | Keep ingest credentials off processing jobs | Must | 2 |
| FR-ADP-13 | Persist `fct_listing_observation` (listing_id, config, ts, price, km, location, source, status, batch_id) | Must | 2 |
| FR-ADP-14 | `dim_vehicle_configuration`; never SKU as primary automotive identity | Must | 2 |
| FR-ADP-15 | Extract fuel/powertrain and motorization into silver (today Missing) | Must | 2 |
| FR-ADP-16 | Observation states: historically observed / in latest batch / recently verified / no longer observed — **do not infer sold** | Must | 2 |
| FR-ADP-17 | Incremental append + explicit backfill from bronze / dated reports (`quality` flag) | Must | 2 |
| FR-ADP-18 | Gold weekly/monthly price, volume, mileage, regional, segment marts | Must | 3 |
| FR-ADP-19 | Join IPCA for real prices | Should | 3 |
| FR-ADP-20 | Optional FIPE / ANFAVEA-ABVE seeds when access is permitted | Could | 3+ |

---

## 6. Non-functional requirements

| ID | Requirement |
|----|-------------|
| NFR-COST | Low monthly cloud cost; no always-on ingest; no RDS/Aurora; no NAT Gateway or MWAA in MVP; on-demand ECS Fargate allowed for downstream processing only |
| NFR-AVAIL-APP | Application usable when ADP is stopped; consume last snapshot or none |
| NFR-ISO | User workspaces must not be readable by other users (when accounts exist) |
| NFR-SEC-SECRET | Tokens/cookies never in git, S3 listing payloads, DynamoDB app data, or logs |
| NFR-PORT | Analytical data in open formats (JSON + Parquet) on the S3 lake |
| NFR-TEST | Domain engines remain unit-tested; CI runs JS + Python tests |
| NFR-PERF | Full workspace load/save acceptable for tens of vehicles; watch DynamoDB 400 KB |
| NFR-OBS | Cloud: structured Lambda/Fargate errors, log retention, budget alarm. Local: Airflow run history. Lake: `_ingest.json` / `_process.json` / `_publish.json` |
| NFR-LEGAL | Do not claim official Webmotors partnership; Operator must accept unofficial-API risk |
| NFR-AMI-SAMPLE | Do not plot a trend line when n is below the documented minimum for that grain |
| NFR-AMI-SCOPE | AMI gold is hunter-lane coverage, not a census of the Brazilian used-car market |

---

## 7. Business rules (preserve unless explicitly changed)

| ID | Rule | Authority |
|----|------|-----------|
| BR-01 | Health uses **% of sobra livre**, defaults 35 / 50 / 65 | healthClassifier.js |
| BR-02 | Metas sugeridas 20% aporte, 30% lazer | calculations.js |
| BR-03 | Rating weights and eligibility as regras rating | ratingEngine.js |
| BR-04 | IOF 3.12%; documented tariffs and rate tables | calculations.js |
| BR-05 | Depreciation heuristic 13/10/7/5% by age band | ownershipProjection.js |
| BR-06 | Decision default 0.40 / 0.35 / 0.25 | decisionScore.js |
| BR-07 | Import statuses and 14-day merge window | import contract v1 |
| BR-08 | Garage merge does not replace user backup | DataBackup / AppContext |
| BR-09 | BV rates currently mirror Santander (documented limitation) | calculations.js |
| BR-10 | Market Intelligence uses **listed (ask) prices**, never claimed as transacted | this PRD |
| BR-11 | Absence from a later hunt ≠ sold | this PRD / [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) |
| BR-12 | Default comparable set is `vehicle_config_id`; looser grain requires explicit UI | this PRD |
| BR-13 | Descriptive AMI must not state causality (EV vs ICE) | this PRD |

Rule changes require a versioned update to the corresponding `docs/regras *.md` **and** tests. Do not “fix” numbers silently.

---

## 8. MVP scope and explicit exclusions

### Phase 1 — Local application (active)

**In**

- Existing product journeys J1, J2, J4, J5 with local persistence.
- Product README, automated tests in CI, backup/restore.
- Garage import from the Hunter operator on `:8765` until Gold exists.

**Out of the active plan**

- Cloud static hosting of the SPA.
- Remote workspace API and Cognito.
- Production browser calls to Webmotors.
- Official market data partnership.
- Mobile apps, i18n beyond current PT-BR UI.
- Postgres as an application database, Spark, Kafka, MinIO.
- Real-time hunt from a user click in production.

ADP is priority 1 and is implemented in [`carscope-data`](https://github.com/o-eduardo/carscope-data), not as a later phase after a public URL.

### Phase 2 — Automotive Data Platform

Owned by `carscope-data`. Sequence is L0–L4: local-first lake, Dagster, Iceberg, dbt/Gold publish, replay and quality. See the data-repo roadmap. This app consumes published JSON after L3.

**Out:** Cloud-hosted orchestration in the first increment; Fargate ingest; auto token refresh; multi-source (OLX, iCarros) except as later phase; AMI charts in the SPA (needs gold series first); MWAA; NAT Gateway.

### Phase 3 — Market Intelligence (descriptive)

**In:** J7 SPA section; published AMI JSON; weekly/monthly distributions; n per period; IPCA-real if IPCA gold exists; configuration vs segment comparison; copy for BR-10–13.

**Out:** Causal EV-impact product; “your car is worth X”; Spark/Iceberg; claiming national coverage from hunter lanes.

### Phase 4 — Research (not product MVP)

**Evaluate later:** association studies between electrified mix and ICE listed prices; regression / causal inference **only** with documented confounders and coverage (see [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) §16). Spark remains out unless volume justifies it. Iceberg is in the data MVP.

---

## 9. Acceptance criteria for major capabilities

### Financial profile

- Given salary 5000, expenses 2000, aporte 500, sobra livre is computed as in `calcSaldoBase`.
- Health of a scenario costing 30% of sobra livre is **excellent** at default thresholds.

### Vehicle and rating

- Saving a vehicle recomputes rating; letter boundaries A/B/C/D match ratingEngine.
- `leilaoSinistro` / `repasse` remain ineligible.

### Financing and TCO

- Existing `calculations.test.js` and `ownershipProjection.test.js` remain the contract.
- CET is IRR-based, not a fictitious markup (post-2026-07 rework).

### Comparison

- Two scenarios with different TCO produce a ranking whose custo dimension is inverse to TCO/mês.
- Preset “Priorizar qualidade” changes the winner when ratings differ enough.

### Market consume

- Missing snapshot → app loads, garage empty or local-only, no fatal error.
- Stale snapshot → import allowed; UI can show `generatedAt` (Phase 2).
- Import is append/update by listingId.

### Data platform (Phase 2)

- Re-running a hunt writes a new bronze prefix; previous raw files remain.
- dbt tests fail the publish step if uniqueness of listingId in silver is violated.
- Auth 401/403 → run failed, no gold overwrite with empty “success”.
- Second hunt of the same UniqueId **inserts** a new observation; it does not overwrite the first.
- A listing missing in run N+1 is `no_longer_observed`, not `sold`.
- Given a complete Bronze prefix on S3, a replay run rebuilds Silver/Gold without any Webmotors HTTP call.
- Replaying the same `run_id` does not duplicate `fct_listing_observation` rows for that `batch_id`.
- A failed quality gate leaves the previous `opportunities_latest.json` in place.

### Market Intelligence (Phase 3)

- Peugeot 2008 Allure 1.6 AT 2019 with n≥ a documented minimum shows median listed price by month; below minimum → insufficient-sample state.
- Toggle nominal vs IPCA-real does not change n.
- Garage TCO card and AMI chart are separate surfaces (no single “value of your car” number from listings).

---

## 10. Future product opportunities (not MVP)

- Model-specific depreciation / live FIPE API (licensed).
- EV / hybrid **penetration vs ICE listed prices** as a research notebook, not a Buyer claim.
- Bank rate refresh from real simulations (replace BV placeholder).
- Visit checklist and negotiation panel as first-class product (HTML artifact exists).
- Multi-marketplace.
- Shared household workspace.
- Router, PWA, mobile.

These must not delay Phase 1.
