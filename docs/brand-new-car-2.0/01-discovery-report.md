# Deliverable 1 — Discovery Report

**Product:** Brand New Car (repository: Simulador Financeiro)  
**Scope:** Inspect-first assessment. No implementation in this document.  
**Evidence date:** 2026-12-21  
**Classification key:** **Reusable** · **Needs improvement** · **Missing** · **Unclear**

Facts below are confirmed from the workspace. Recommendations are labelled as such.

**Follow-on (2026-12-21):** this discovery remains the AS-IS snapshot. The Data Engineering architecture review is in [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md). Target architecture, data contracts, and the DE roadmap were updated in [03](03-technical-architecture.md), [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md), and [05](05-roadmap-and-decisions.md). Discovery facts were not rewritten.

**Split (2026-12-30):** Hunter code and documents 04/06/07 now live in [`carscope-data`](https://github.com/o-eduardo/carscope-data). Paths below that mention `scripts/webmotors/` are historical.

---

## 1. Executive summary

The repository is a **personal used-vehicle acquisition simulator**, not yet a multi-user SaaS or a data platform.

- The **application** is a React 19 + Vite 8 SPA with rich, tested financial and ranking engines.
- Persistence is **localStorage** by default; an optional **AWS SAM** stack stores one DynamoDB JSON blob for a hard-coded `USER#default`.
- **Car Hunter** is a separate local Python/FastAPI acquisition tool against **unofficial Webmotors HTTP APIs**.
- There is **no** Airflow, dbt, DuckDB, Parquet, bronze/silver/gold layout, Docker Compose, CI, or git history in this tree.

**Implication:** 2.0 should **preserve the JS domain engines and the Hunter import contract**, then add identity, isolation, cloud hosting, and a **local** data platform. It should not rewrite the product to justify new infrastructure.

**Market Intelligence (extension):** dated hunt reports are **not** a historical observation store. The current architecture can *grow into* listing-price time series if bronze is append-only and vehicle identity is a **configuration**, not a SKU. It cannot answer “how has this trim’s market moved since 2019” until observations accumulate (or a licensed historical source exists). Listed prices are **not** transaction prices.

---

## 2. AS-IS architecture

```mermaid
flowchart LR
  subgraph spa [Application]
    UI[React tabs]
    CTX[AppContext]
    ENG[Pure JS engines]
    ST[Storage adapters]
    UI --> CTX --> ENG
    CTX --> ST
  end
  ST --> LS[localStorage]
  ST -.->|VITE_STORAGE=remote| APIGW[API Gateway plus API key]
  APIGW --> LMB[Lambda nodejs20]
  LMB --> DDB["DynamoDB PK USER#default"]
  UI -.->|dev proxy /api/car-hunter| CH[FastAPI :8765]
  CH --> WM[Webmotors search and detail]
  UI -.->|dev proxy /api/webmotors| WM
```

### 2.1 Runtime components

| Component | Technology | Role | Class |
|-----------|------------|------|--------|
| SPA | React 19.2, Vite 8.1, Tailwind 4.3, Recharts 3.9 | All UX and almost all business logic | Reusable |
| State | `AppContext` + `useStorage` | Load/save workspace; 500 ms debounce on remote | Reusable |
| Local persistence | `LocalStorageAdapter`, keys `sim_*` | Default | Reusable |
| Remote persistence | SAM + Lambda + DynamoDB on-demand | GET/PUT `/data`, API key | Needs improvement |
| Car Hunter | Python FastAPI, `127.0.0.1:8765` | Search, triage, import-bundle | Reusable (local) |
| Webmotors detail in UI | Vite proxy + optional cookie | Autofill from listing URL (dev only) | Needs improvement |

### 2.2 What is not present

| Concern | Status |
|---------|--------|
| Git repository | **Missing** (`git rev-parse` fails) |
| CI/CD | **Missing** (no `.github/`) |
| Docker / Compose | **Missing** |
| Authentication (Cognito, JWT, sessions) | **Missing** |
| Multi-user isolation | **Missing** (`USER#default`) |
| Router / deep links | **Missing** (tabs + `sessionStorage`) |
| Airflow, dbt, DuckDB, Parquet, medallion | **Missing** |
| Append-only listing observations | **Missing** (dated `results/` overwrite conceptually each hunt) |
| Canonical vehicle configuration identity | **Missing** (listing `UniqueId` + loose marca/modelo/ano) |
| Fuel / powertrain on `VehicleListing` | **Missing** in [`normalize.py`](../../scripts/webmotors/normalize.py) (`cambio` exists; combustível/motorization not first-class) |
| FIPE / IPCA / EV-penetration ingest | **Missing** |
| RDS / Postgres | **Missing** (and not used locally) |
| Product README | **Missing** (root README is Vite template) |
| ADRs | **Missing** |

---

## 3. Repository structure

```
branding-new-car/
  src/                  React app (components, storage, utils)
  infra/                SAM template + Lambda handler
  scripts/              Car Hunter + webmotors Python package
  docs/                 Business rules, PRDs, hunter contract
  results/              Hunt reports (gitignored)
  scripts/samples/      Captured API JSON (gitignored)
  .env.example          Storage + Webmotors secrets template
```

| Path | Role | Class |
|------|------|--------|
| [`src/App.jsx`](../../src/App.jsx) | Tabs: Orçamento, Garagem, Cenários, Central de Decisão, Análise, Metas | Reusable |
| [`src/utils/calculations.js`](../../src/utils/calculations.js) | Financing, budget, KM risk | Reusable |
| [`src/utils/ratingEngine.js`](../../src/utils/ratingEngine.js) | Vehicle rating | Reusable |
| [`src/utils/decisionScore.js`](../../src/utils/decisionScore.js) | Composite ranking | Reusable |
| [`src/utils/ownershipProjection.js`](../../src/utils/ownershipProjection.js) | TCO / equity | Reusable |
| [`src/utils/healthClassifier.js`](../../src/utils/healthClassifier.js) | Financial health bands | Reusable |
| [`src/storage/`](../../src/storage/) | Adapters, defaults, normalize, migrate | Reusable |
| [`infra/template.yaml`](../../infra/template.yaml) | SAM stack | Needs improvement |
| [`scripts/webmotors/`](../../scripts/webmotors/) | Ingest, normalize, triage, rating mirror, import contract | Reusable |
| [`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) | App ↔ Hunter contract v1 | Reusable |

---

## 4. Current product capabilities

Tabs in [`src/App.jsx`](../../src/App.jsx):

| Tab | Capability | Class |
|-----|------------|--------|
| Orçamento | Income, other revenue, investment contribution, down-payment available, fixed expenses | Reusable |
| Garagem | Vehicle CRUD, rating badge/modal, visit/contact, hunter import, sort/filter, Webmotors URL/JSON import | Reusable |
| Cenários | Financing and ownership costs per vehicle, bank tables, CET | Reusable |
| Central de Decisão | Ranking, scatter, comparison, budget distribution | Reusable |
| Análise | Action plan, sensitivity, cash vs financed, TCO / usage / health cards | Reusable |
| Metas | Suggested 20% aporte / 30% lazer; JSON backup import/export | Reusable |

**Auth UI:** Missing.  
**Public market catalog in production:** Missing (depends on local Hunter in dev).  
**Production Webmotors “buscar por link”:** Dev-only proxy; production fallback is paste JSON ([`.env.example`](../../.env.example)).

---

## 5. Business logic worth preserving

These engines are **pure functions**, documented, and covered by Node tests. Treat them as the product’s core IP.

### 5.1 Financing ([`calculations.js`](../../src/utils/calculations.js), [`docs/regras simulador financiamento.md`](../regras%20simulador%20financiamento.md))

| Rule | Confirmed value |
|------|-----------------|
| Price installment | `PV * (i*(1+i)^n) / ((1+i)^n - 1)` |
| IOF | `(saldoBase + totalTarifas) * 0.0312` |
| Cadastro fee | Itaú correntista `0`, else `1199` |
| Avaliação | Itaú `748`, else `849` |
| Detran | `317.54` |
| Itaú rate (excerpt) | 2022+ → `1.95%/mês` |
| Santander/BV (excerpt) | 2022+ → `2.01%/mês`; BV **mirrors Santander** by comment |
| Max term | 2020+ 60 months; 2017–2019 48; else 36 |
| CET | Bisection IRR on cash flows |
| Parcel comfort | ≤800 / ≤950 / ≤1100 bands |
| Goals | 20% aporte, 30% lazer of liquid income |
| KM maintenance multiplier | 16–28k km/yr ×1.4; >28k ×2 |

**Needs improvement:** BV rate curve is a placeholder. Fee amounts are time-sensitive market assumptions, not live bank APIs.

### 5.2 Vehicle rating ([`ratingEngine.js`](../../src/utils/ratingEngine.js), [`docs/regras rating veiculos.md`](../regras%20rating%20veiculos.md))

Weights: ano 0.25, kmAnual 0.20, kmAbsoluto 0.15, taxa 0.15, marca 0.10, cambio 0.07, historico 0.05, vendedor 0.03.

- Letter: A ≥ 85, B ≥ 70, C ≥ 50, else D.
- FIPE alerts: +10% / −15% vs FIPE (not in weighted sum).
- Leilão financeira: −8 outside the weighted sum.
- Eligibility **blocks:** `leilaoSinistro`, `repasse`.

Python mirror: [`scripts/webmotors/rating.py`](../../scripts/webmotors/rating.py) — **drift risk** (two sources of truth).

**Needs improvement:** `pontuarAno` uses `>= 2023 → 100` while some docs still describe older year tables. Rating still uses `new Date().getFullYear()` in km/year; other modules use `anoBase()`.

### 5.3 Financial health ([`healthClassifier.js`](../../src/utils/healthClassifier.js))

Vehicle total monthly cost as **% of sobra livre** (not of gross income):

- excellent ≤ 35%, good ≤ 50%, warning ≤ 65%, else critical.

User-configurable via `thresholds` in app data. Documented conversion from ~10/15/20% of net income given a 30% “sobra livre” share.

**Needs improvement:** Lambda `DEFAULT_DATA.thresholds` is **50 / 65 / 80**, which contradicts the frontend. Early [`docs/implementation_plan.md`](../implementation_plan.md) still cites 60/70/80 of **income** — stale.

### 5.4 TCO ([`ownershipProjection.js`](../../src/utils/ownershipProjection.js))

Declining-balance depreciation by age: ≤3y 13%, ≤6y 10%, ≤10y 7%, else 5%.  
TCO over horizon: `entrada + parcelas + operacional − patrimônio líquido na venda`. Negative-equity scan vs Price remaining balance.

**Needs improvement:** Heuristic, not model-specific FIPE curves (called out in code comments).

### 5.5 Decision score ([`decisionScore.js`](../../src/utils/decisionScore.js))

Default weights: qualidade 0.40, custo 0.35, viabilidade 0.25. Presets: equilíbrio / qualidade / custo / viabilidade. Custo dimension: `100 * minCusto / custoMensalReal`. Winner + runner-up + confidence.

### 5.6 Car Hunter → Garagem contract

[`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) `schemaVersion: 1`. Merge last 14 days of dated `results/achados-YYYYMMDD*.json`. Statuses imported: `lead_quente`, `achado`, `obvio`, `segunda_olhada`. Identity: Webmotors `UniqueId` as `listingId`.

**Needs improvement:** [`mapOpportunityToVeiculo.js`](../../src/utils/carHunter/mapOpportunityToVeiculo.js) sets `dadosAnuncio.raw: null`, so Pente Fino / listing depth is weaker on hunter-imported cars than on manual JSON import.

---

## 6. Data models (application)

Defined in [`src/storage/defaults.js`](../../src/storage/defaults.js) and [`normalizeEntities.js`](../../src/storage/normalizeEntities.js). Backup `version: 3`.

| Entity | Location | Notes | Class |
|--------|----------|-------|--------|
| User | — | Implicit single user | Missing |
| Budget | `budget` | salario, outrasReceitas, aporteInvestimento, valorEntradaDisponivel | Reusable |
| Expenses | `expenses[]` | Fixed costs | Reusable |
| Vehicles | `veiculos[]` | Listing + rating + hunter + visita + sinaisRisco | Reusable |
| Scenarios | `scenarios[]` | Linked by `veiculoId`; financing + operating costs | Reusable |
| Goals | `goals` | metaAporte, metaLazer | Reusable |
| Thresholds | `thresholds` | Health bands | Reusable |

Remote Lambda defaults **omit `veiculos`** and omit `valorEntradaDisponivel` on budget. Shallow merge `{ ...DEFAULT_DATA, ...payload }` can still persist a full payload if the client sends it, but GET-empty / merge semantics are inconsistent.

DynamoDB item: `PK=USER#default`, `SK=APP_DATA`, attribute `data` = whole JSON. **400 KB item limit** is not checked in code (**Unclear** how large real garages get; typical tens of vehicles should fit).

---

## 7. Car Hunter and external data

| Topic | Fact | Class |
|-------|------|--------|
| Search | `GET https://www.webmotors.com.br/api/search/car` | Reusable |
| Auth search | Documented as often working **without** JWT; optional token + cookie | Unclear long-term |
| Showroom | Authenticated favorites; JWT ~8h from DevTools | Needs improvement |
| Secrets | `.env` gitignored; `.env.example` runbook | Reusable pattern |
| Rate limit | `delay_ms=500`; HTTP 429 → sleep 3s | Needs improvement |
| Run metadata | `run_id` UUID on aggregated search | Reusable |
| Dedup | UniqueId + content fingerprint | Reusable |
| Raw bronze archive | Hunt reports store **normalized** listings, not full search JSON | Missing |
| Legal / ToS | No partnership or ToS analysis in repo | Missing / Unclear |
| Official API | Not documented | Unclear |

Payload shapes confirmed from samples: search (`SearchResults[]` + nested `Specification`/`Prices`), showroom (`results[]` flat), detail (single object, also `reponse.json` at repo root).

---

## 8. Tests

| Suite | Result at discovery | Quality |
|-------|---------------------|---------|
| `npm test` (`node --test src/`) | 79 tests / 28 suites passing (exploration) | Strong on money/rating/import; **no** component/E2E tests |
| Python `unittest` under `scripts/webmotors/test_*.py` | 27 tests with `.venv` + `PYTHONPATH=scripts` | Hunter contract/triage/health |
| Coverage tooling | Missing | — |
| CI that runs tests | Missing | — |

---

## 9. Technical debt and architectural limitations

1. **Single-tenant blob + API key** is not SaaS identity. CORS `*`.
2. **All scoring in the browser** — acceptable for a personal tool; a public product can still keep engines client-side if they are deterministic and data is the user’s. Server-side enforcement is only required if you distrust the client for authorization (isolation), not for math.
3. **Hunter coupled to the developer laptop** — production SPA cannot hunt; that is acceptable if market snapshots are published separately.
4. **Dual rating implementations** (JS + Python).
5. **Stale docs:** `implementation_plan.md`, Lambda README data shape, possible leftover items in `avaliacao-motor-decisao-2026-07.md`.
6. **No git / CI / product README.**
7. **`reponse.json`** at repo root contains a real listing (seller fields) if the tree is published.
8. **Webmotors session material** is operationally fragile (PerimeterX, 8h JWT).
9. **Health threshold mismatch** between Lambda and app.
10. **No observability** beyond `console.error` in Lambda.

---

## 10. Main risks and unresolved questions

| ID | Risk / question | Type |
|----|-----------------|------|
| R1 | Phase 1 user model: public multi-user vs demo vs personal | **Decision required** |
| R2 | Webmotors ToS / legality of unofficial APIs | **Unclear** — do not claim official access |
| R3 | Token/cookie expiry; no automatic renewal | Confirmed operational constraint |
| R4 | DynamoDB 400 KB item size if garage + raw listings grow | Risk |
| R5 | Free-tier AWS expiry (12-month vs always-free) | Cost risk |
| R6 | Rating JS/Python drift | Engineering risk |
| R7 | Remote merge dropping or mis-defaulting `veiculos` / thresholds | Defect |
| R8 | Whether search remains usable without cookies | Unclear |
| R9 | Initialize git / GitHub for portfolio | Decision |
| R10 | Frontend host (Pages vs S3+CloudFront) | Decision |
| R11 | Historical coverage: only future hunts + thin bootstrap from dated reports | Constraint |
| R12 | Treating listing *ask* as sold price or inferring sold from disappearance | Product/analytics risk |
| R13 | Mixing trims (e.g. 2008 Allure 1.6 AT vs GT) into one “model” series | Identity risk |
| R14 | FIPE / IBGE / ANFAVEA licensing and scrape-vs-official access | Unclear / legal |

---

## 11. Classification matrix (platform)

| Area | Reusable | Needs improvement | Missing | Unclear |
|------|----------|-------------------|---------|---------|
| UX / financial engines | Core SPA + utils | Dual rating; fee staleness | Auth, routing | — |
| Persistence | Adapter pattern, migrations v3 | Lambda defaults, blob size | Per-user PK | Typical payload size |
| Cloud | SAM skeleton | CORS, API key as auth | Cognito, frontend IaC, alarms | Whether stack was ever deployed |
| Data platform | Hunter Python, import contract, dated reports | Raw archive, retries, secrets for publish | Airflow, dbt, DuckDB, Compose | Legal entitlement |
| Quality | Unit tests on engines | No E2E/CI | Coverage, git | — |
| Market Intelligence | Recharts already in SPA | Dated reports as weak bootstrap | Observation grain, config identity, AMI UI, IPCA join | Historical depth, FIPE license |

**Do not rewrite** the rating, financing, TCO, health, or decision-score modules without a documented rule change. Wrap, test, and host them.

---

## 12. Discovery extension — Automotive Market Intelligence

Inspect-first against the **existing** Hunter + SPA. No new runtime is required for *descriptive* market series if Phase 2 bronze/dbt lands. Causal EV-impact work is **not** supported by current data.

### 12.1 Can the architecture support historical intelligence?

| Capability | Verdict |
|------------|---------|
| Time series of **this listing** (UniqueId) | **Yes**, once `(listing_id, observation_ts)` is append-only. Today: Missing. |
| Time series of a **configuration** (Peugeot 2008 Allure 1.6 AT 2019) | **Yes if** `vehicle_config_id` is defined and fuel/engine/trim are extracted. Today: trim is a messy `versao` string; fuel **Missing**. |
| Segment (combustion vs hybrid vs EV SUV) | **Not until** powertrain is classified. Do not infer EV from model name alone without a documented map. |
| “Prices since I bought in 2019” | **No** from Webmotors going forward-only. Bootstrap from `results/achados-*` is sparse, biased to hunter lanes, and not a market census. |
| Inflation-adjusted (real) prices | **Yes** after joining public IPCA (IBGE). Independent of Webmotors. |
| FIPE reference overlay | **Maybe** — not in-repo; treat as optional licensed/reference source, not bronze of listings. |
| Causal “EVs caused ICE depreciation” | **No** with listing observations alone. Confounders dominate (see [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) §16). |

### 12.2 Vehicle identity (do not use SKU)

Webmotors identity today is **listing-level** (`UniqueId`). App garage identity is `listingId` / URL / fingerprint. That is correct for ads. It is **wrong** as the grain for “how did my car’s *market* move”.

Canonical layers:

| Layer | Grain | Example |
|-------|-------|---------|
| Brand / make | `marca` | Peugeot |
| Model | `modelo` | 2008 |
| Model year | `ano_modelo` | 2019 |
| Version / trim | normalized `versao` | Allure |
| Engine / motorization | **not first-class today** | 1.6 |
| Transmission | `cambio` | AT |
| Fuel / powertrain | **not first-class today** | Flex / hybrid / BEV |
| **Vehicle configuration** | surrogate `vehicle_config_id` | hash of the above after normalization |
| Listing | `listing_id` | one ad |
| Observation | `(listing_id, observed_at, batch_id)` | one seen price/km |

Fingerprint in [`triage.py`](../../scripts/webmotors/triage.py) (marca, modelo, ano, preço, km, versão, fipe) is a **dedup helper**, not a configuration key (price and km must not enter `vehicle_config_id`).

Comparable sets in product: default **strict** (same `vehicle_config_id`). Optional **loose** (make + model + model year + powertrain) must be labelled in UI so Allure 1.6 AT is not averaged with a GT.

### 12.3 Source assessment (feasibility, not partnership claims)

| Source | What it offers | Access | History | License / reliability | Fit |
|--------|----------------|--------|---------|----------------------|-----|
| Webmotors search/detail | Listing *ask* prices, km, location, status when present | Unofficial HTTP; fragile | **Only what we store** | ToS Unclear; not an official API | **Primary observation source** (local ADP) |
| Dated `results/` | Hunter-triaged subset | Local files | Sparse, lane-biased | Internal | Bootstrap observations with `quality=bootstrapped` |
| FIPE tables | Monthly reference for a configuration | Public sites / unofficial clients common; **official API not in repo** | Multi-year if licensed | Redistribution often restricted | Optional **reference**, never a substitute for listing observations |
| IBGE IPCA | Inflation index | Public SIDRA / API | Long official series | Public | Nominal vs real prices |
| ANFAVEA / Fenabrave / ABVE | Production, sales, electrified mix | PDFs / spreadsheets; not a listing API | Monthly/annual, lagged | Cite as public stats | EV **penetration context**, not prices |
| SENATRAN / Denatran stock | Fleet counts | Public extracts, messy | Partial | Public | Possible confounder, high effort |
| Transaction registries | Actual sold prices | Not available here | — | — | **Out of scope** until a legal dataset exists |

Do not assume a free official Webmotors or FIPE API. Do not scrape extra sources in AWS (same ADR-005 constraint as hunt).

### 12.4 Example use case (discovery)

Example configuration: a compact SUV such as Peugeot 2008 Allure 1.6 AT, MY 2019. This is a product example, not a personal acquisition record.

Honest product answer **after** observation history exists: distribution of **listed** prices for the same `vehicle_config_id` (and optionally same UF), with n per period, median/P25/P75, nominal and IPCA-real, vs looser SUV-C segment. Explicit caption: not the sale price of *this* VIN; not proof of appreciation of *this* car.

Cannot claim: “your car is worth X” or “EVs caused this drop”.
