# Deliverable 4 — Data architecture

**Produto:** CarScope (specs existentes: Brand New Car 2.0)  
**Companion:** [01-discovery-report.md](01-discovery-report.md) · [03-technical-architecture.md](03-technical-architecture.md) · [06-architecture-review.md](06-architecture-review.md)  
**Escopo:** Automotive Data Platform + como a Application Platform consome dados de **mercado**. Workspaces de usuário **não** são modelados aqui.

**Review update (2026-12-21):** Bronze aterra no S3; Silver/Gold são reconstruídos por jobs Fargate; qualquer lote Bronze completo pode ser reprocessado sem chamar a Webmotors.

Versão canônica em inglês: [`../04-data-architecture.md`](../04-data-architecture.md). Termos de stack, IDs e paths permanecem em inglês.

---

## 1. Princípios

1. Informação específica do usuário (orçamento, garagem, cenários) fica na Application Platform.
2. A saída do pipeline é **dado de mercado público para o app**, não cópia da garagem do usuário.
3. JSON raw do vendor é preservado (Bronze) mesmo quando parsers falham.
4. Formatos abertos: JSON (raw + contrato do app) e Parquet (tabelas analíticas).
5. **S3 é o lake.** Paths locais podem espelhar os mesmos prefixos no desenvolvimento; não são o sistema de registro depois que o S3 existe.
6. O app roda no **último Gold publicado**, não numa sessão DuckDB ao vivo.
7. **Histórico de listing** ≠ **tendências de mercado**. Ambos são produtos Gold com grains diferentes.
8. **Bronze é a fonte de replay.** Silver, Gold, arquivos scratch DuckDB e `*_latest.json` são derivados.
9. Ingest e processamento são independentes: o processamento consome contratos Bronze, não uma sessão viva do Hunter.

---

## 2. Source data assessment

### 2.1 Webmotors search API

- Endpoint used: `GET https://www.webmotors.com.br/api/search/car` ([`search_service.py`](../../scripts/webmotors/search_service.py)).
- Auth: often unauthenticated per [`docs/webmotors-api-filtros.md`](../webmotors-api-filtros.md); cookie/JWT optional; **unofficial**.
- Shape: top-level `SearchResults[]`; nested `Specification`, `Prices` (often **strings**), `Seller`, `Media.Photos`, `UniqueId`, `FipePercent`, `LongComment`, `CreatedDate`.
- Samples (local, gitignored): `scripts/samples/search-*.json`.
- Pagination: `Pagination.PageTotal`; current Hunter loops pages with `delay_ms` and stops on non-200.

**Class:** Reusable source. Schema **heterogeneous** vs showroom/detail. **Implemented** as local Hunter. Bronze-to-S3 **Planned**.

### 2.2 Webmotors showroom

- `GET .../api/extras/showroom`; JWT required; flat `results[]` (`advertise_id`, `price` as float, etc.).
- Not used in the daily hunt. Keep as an **optional** authenticated source, not Bronze-critical for MVP of ADP.

### 2.3 Webmotors detail

- UI: Vite proxy `/api/webmotors` → `/api/detail/car/`.
- Example on disk: repo-root `reponse.json` (typo filename).
- Richer than search (FIPE evaluation, long comment). Needed for Pente Fino / `dadosAnuncio.raw`.

### 2.4 Hunter normalized output (today’s “gold”)

- `results/achados-YYYYMMDD*.json`: `meta`, `summary`, `verdicts[]` with snake_case `vehicle` + `view`.
- **Not** a raw archive. Dated files are **triage snapshots**, useful as a bootstrap for silver tests, insufficient as Bronze.

### 2.5 Application import contract (today’s data product)

- [`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) `schemaVersion: 1`.
- Merge 14 days of dated reports; filter statuses; identity `listingId` = `UniqueId`.

### 2.6 What is missing

| Need | Today |
|------|--------|
| Immutable raw payload per listing per run on S3 | Missing |
| Ingest metadata table / `_ingest.json` | Partial (`run_id` on aggregate only) |
| Parquet / DuckDB / dbt | Missing |
| Listing price time series | Missing (only new dated reports) |
| Market aggregates | Missing |
| Published snapshot independent of FastAPI | Missing |
| `vehicle_config_id` / fuel / motorization | Missing |
| IPCA / FIPE / EV-penetration tables | Missing |
| Observation states (not sold inference) | Missing |
| Replay DAG from S3 Bronze | Missing |

---

## 3. Architecture map — who writes, who transforms, who consumes

The medallion picture is not “dbt somewhere in the middle”. It is six lanes. **Only Python Hunter writes Bronze.** dbt never calls Webmotors. The SPA never opens DuckDB. Fargate never receives Webmotors credentials.

The previous local diagram [`assets/adp-data-flow.png`](assets/adp-data-flow.png) remains a useful lane picture; the durable store is now S3, and transform runs on Fargate.

| Lane | Actor | Does | Does not |
|------|--------|------|----------|
| **1. Sources** | Webmotors HTTP (unofficial); optional IBGE IPCA seed; FIPE/ABVE only if Q8 | Produce payloads / public series | Persist anything |
| **2. Ingest** | **Operator** starts Compose. **Airflow** orders tasks. **Python** `scripts/webmotors` | **The only process that writes Bronze** (S3) | Parse business rules; publish Gold |
| **3. Bronze (RAW)** | S3 JSON | Immutable JSON per listing/page + `_ingest.json` | Overwrite; DuckDB table |
| **4. Transform** | **Fargate:** Python Silver + **dbt Core on DuckDB** | Staging, **dedup**, `vehicle_config_id`, observations, aggs, tests | HTTP ingest; SPA serving |
| **5. Gold** | dbt materializations + publish task | `opportunities_latest.json`, Parquet facts, `ami_series_latest.json` | User garage |
| **6. Consume** | **React SPA** GET static JSON. **DynamoDB** is a *different* runtime | Import opportunities; AMI charts (Phase 3) | Query DuckDB; scrape Webmotors in prod |

**Replay lane:** Airflow `carscope_replay` starts at lane 4 using an existing Bronze prefix. Lane 2 is skipped.

**dbt jobs (after Silver exists)**

| Model group | Job | Output |
|-------------|-----|--------|
| `stg_*` | Cast types, explode search pages | Typed listings |
| `int_listing_deduped` | **Dedup** within `run_id` (`listing_id` + fingerprint **without** price/km in config key) | One row per listing per run |
| `int_vehicle_config` | Hash make/model/year/trim/engine/trans/powertrain | `vehicle_config_id` (not SKU) |
| `int_listing_observation` | Insert-only history for new batches; replace-on-replay for the same `batch_id` | Observation grain |
| `int_listing_presence` | Latest batch vs last seen | States; **not sold** |
| `fct_*` / `dim_*` | Facts and dimensions | Analytical tables |
| `agg_market_price_*` | Weekly/monthly median, P25, P75, n | AMI series |
| tests | Unique/not-null/accepted_values | **Publish gate** — fail ⇒ keep previous Gold |

**Where analytics are consumed**

| Product | Consumer | How |
|---------|----------|-----|
| `opportunities_latest.json` | SPA Garagem import (J3) | HTTP GET of a file |
| `ami_series_latest.json` | SPA Market Intelligence (J7, Phase 3) | HTTP GET of a file |
| Parquet facts | Operator / dbt docs / later Athena | S3; Athena optional later |
| DynamoDB `USER#…` | SPA workspace | **Not** market analytics; pipeline must not write it |

```mermaid
flowchart LR
  SRC[WebmotorsHTTP]
  B[S3BronzeJSON]
  S[S3SilverParquet]
  G1[GoldOpportunitiesJSON]
  G2[GoldListingObservations]
  G3[GoldMarketWeeklyMonthly]
  G4[GoldAMISeriesJSON]
  SRC --> B --> S
  S --> G1
  S --> G2
  S --> G3
  G3 --> G4
  B -.->|"replay no Webmotors"| S
```

S3 layout (`us-east-1`):

```
s3://carscope-lake/
  bronze/webmotors/
    dt=YYYY-MM-DD/run_id=<uuid>/lane=<id>/
      _ingest.json
      listings/<listingId>.json
      pages/<page>.json
      rejects/<listingId>.json      # optional rejected raw
  silver/
    listings/dt=YYYY-MM-DD/run_id=<uuid>/part.parquet
    rejects/dt=YYYY-MM-DD/run_id=<uuid>/
  gold/
    opportunities_latest.json
    opportunities/dt=.../run_id=.../opportunities.json
    fct_listing_observation/dt=.../
    dim_vehicle_configuration/
    market_weekly/
    market_monthly/
    ami_series_latest.json
    _publish.json
  quality/
    dt=.../run_id=.../report.json
```

Local `data/` may mirror this layout for offline parser work. Once S3 is the lake, Fargate reads and writes the bucket prefixes above.

### 3.1 Bronze

**Definition:** Exact bytes (parsed as JSON object) returned by the vendor, plus ingest metadata. No business filtering.

`_ingest.json` (contract between ingest and processing):

| Field | Purpose |
|-------|---------|
| `run_id` | UUID from search aggregation; also `batch_id` |
| `lane_id` | Hunter lane |
| `source` | `webmotors.search` / `webmotors.detail` |
| `requested_url` | Redacted of secrets |
| `http_status` | Including 401/403/429 |
| `fetched_at` | ISO-8601 UTC |
| `payload_hash` | SHA-256 of raw body |
| `schema_hint` | `search_results` / `showroom` / `detail` / `unknown` |
| `auth_state` | `none` / `cookie` / `jwt` / `failed` |
| `page_count` / `listing_count` | Completeness vs later Silver counts |
| `ingest_status` | `complete` / `partial` / `failed` |
| `contract_version` | Bronze contract integer |

**Rules**

- Write Bronze **before** triage. Empty or error responses still get metadata (`http_status`, `auth_state=failed`).
- Do not store `Authorization` or `Cookie` values in `_ingest.json`.
- Heterogeneous payloads: do not fail Bronze write on unknown keys.
- Prefixes are **immutable**. A retry of the same hunt uses a new `run_id` unless the Operator explicitly reuses a failed incomplete prefix under a documented recovery rule. Prefer a new `run_id`.
- Processing and replay **refuse** `ingest_status != complete` unless the Operator passes an explicit override that is recorded in `_process.json`.

**Reuse:** `client.fetch_json`, `extract_vehicle_list`, `listing_id()` already tolerate `UniqueId` / `advertise_id` / `guid` / `id`.

**Source-specific extraction**

| Source | Bronze grain | Notes |
|--------|--------------|-------|
| Search | One object per page + optional per listing | Primary MVP source |
| Detail | One object per listing | Optional enrichment; same `listing_id` |
| Showroom | Page/flat results | Optional authenticated; not MVP-critical |

Rate control stays in ingest: `delay_ms`, 429 backoff, Airflow retry cap. Processing never retries Webmotors because it never calls it.

### 3.2 Silver

**Definition:** One row per `(run_id, listing_id)` of **normalized** listing attributes, typed, from [`normalize.py`](../../scripts/webmotors/normalize.py).

Python on Fargate may perform the first parse from Bronze JSON to typed Silver Parquet (including fuel/engine extraction). dbt then owns dedup, identity, observations, and marts. Either split is acceptable if the contract is: Silver Parquet is the dbt source, and replay regenerates Silver from Bronze.

Core columns (illustrative, map from existing `VehicleListing`):

- Identity: `listing_id`, `listing_url`, `source`
- Vehicle: `marca`, `modelo`, `versao`, `ano_fabricacao`, `ano_modelo`, `km`, `cambio`, `cor`, **`combustivel` / `powertrain` / `motorization` (add; Missing today)**
- Configuration: `vehicle_config_id` (surrogate; see §14)
- Commercial: `preco`, `fipe_percent`, `seller_type`, `city`, `state`
- Flags: `auction`, `good_deal`, `created_date`
- Lineage: `run_id`, `lane_id`, `fetched_at`, `payload_hash`, `bronze_path`

Triage fields (`status`, `motivos`, `rating_*`) may live in silver **run-scoped** (`listing_run`) or a separate `silver_triage` table. Prefer **separate**: physical listing vs hunter opinion.

**Dedup within a run:** UniqueId primary; fingerprint (marca, modelo, ano, preço, km, versão, fipe) as in [`triage.py`](../../scripts/webmotors/triage.py).

**Rejected records:** listings that fail required-field parse go to `silver/rejects/...` with `reject_reason`, `payload_hash`, `bronze_path`. They are counted, not silently dropped.

### 3.3 Gold

| Product | Grain | Consumer |
|---------|-------|----------|
| **opportunities** | Current hunt opinion, one row per `listing_id` (14-day merge rules) | SPA import (Phase 2) |
| **fct_listing_observation** | One row per `(listing_id, observed_at, batch_id)` | History of an ad (Phase 2) |
| **dim_vehicle_configuration** | One row per canonical configuration | Identity (Phase 2) |
| **market_weekly / market_monthly** | One row per `(period, vehicle_config_id or segment, region)` | AMI (Phase 3) |
| **ami_series_latest** | JSON slices for SPA charts | AMI UI (Phase 3) |

Observation facts are **insert-only across successful new batches**. Replay of `batch_id=X` **replaces** observations for `X`; it does not insert a second copy.

### 3.4 Partitioning, file size, Parquet

| Layer | Partition | Format | Notes |
|-------|-----------|--------|-------|
| Bronze | `dt` / `run_id` / `lane` | JSON | Preserve raw; many small objects are acceptable at this volume but page-level objects reduce PUT cost vs one object per listing if listing files explode |
| Silver | `dt` / `run_id` | Parquet Snappy or ZSTD | One or few files per batch; avoid thousands of tiny Parquet files |
| Gold facts | observation `dt` or `batch_id` | Parquet | dbt external/COPY to S3 |
| Gold app | none (`*_latest`) + immutable run copy | JSON | SPA contract |

Parquet optimization at this volume: columnar + compression is enough. Do not add Iceberg until concurrent writers or time-travel are real requirements.

### 3.5 Dataset versioning and publication

1. Write derived outputs under `.../run_id=.../` (immutable run copy).
2. Run quality gates.
3. On success, write `_publish.json` and replace `*_latest.json` (and update latest Parquet pointers if used).
4. On failure, leave previous `*_latest` untouched.

`_publish.json` records `run_id`, `image_tag`, `dbt_invocation_id`, row counts, `generatedAt`, and whether the run was `replay`.

---

## 4. Schema evolution

| Layer | Strategy |
|-------|----------|
| Bronze | Schema-on-read. New keys appear in JSON automatically |
| Silver | Explicit columns in dbt/Python; unknown leftover in `extra` JSON/VARIANT |
| Gold app contract | `schemaVersion` integer; SPA ignores unknown fields; breaking changes bump version |
| Types | Prices often strings in search — Silver casts with tests |

Do not make Airflow fail solely because a new `Specification` key appeared.

When Webmotors changes envelopes, update `extract_vehicle_list`, add a fixture from a captured Bronze file, and **replay** historical Bronze through the new parser. Do not re-scrape to apply a parser fix.

---

## 5. Data contracts

### 5.1 App consume — opportunities (extends existing)

Keep `schemaVersion: 1` until a breaking field is required.

**Recommended non-breaking additions (still v1 if optional):**

- `source.runIds[]`, `reportsMerged` (already in v1)
- `opportunities[].provenance.bronzePath` or `payloadHash`
- `opportunities[].vehicle.detailRef` (relative path or hash) instead of embedding raw in the SPA

**Breaking (v2) only if needed:** requiring `raw` on every opportunity. Prefer **not** shipping full detail JSON through the SPA remote blob (400 KB DynamoDB).

SPA merge rules remain: append/update by `listingId`; do not wipe garage.

### 5.2 Ingest → processing contract

Processing may start only when:

- `_ingest.json` exists and `contract_version` is supported
- `ingest_status=complete` (or explicit override)
- `payload_hash` matches stored objects (spot-check or full verify)
- Bronze prefix is readable by the Fargate task role

This contract is what makes ingest and Fargate independent.

### 5.3 Pipeline internal

- Silver uniqueness: `(run_id, listing_id)` unique.
- Gold opportunities uniqueness: `listing_id` unique in `opportunities_latest.json`.
- `generatedAt` and `runId` always present on publish.
- Observation uniqueness: `(listing_id, observed_at, batch_id)`.

### 5.4 User vs market

| | User workspace | Market Gold |
|--|----------------|-------------|
| Contains | Budget, personal garage, scenarios | Listings operator chose to publish |
| PII | Income, expenses | Avoid seller PII in Gold |
| Freshness | On every save | Last successful DAG |
| Failure mode | localStorage still works | App imports nothing |

---

## 6. Qualidade de dados

Place each check in **one** primary layer. Repeat only when the second check is a different question (for example ingest counted 100 listings and Silver has 97).

| Check | Primary layer | Why there |
|-------|---------------|-----------|
| HTTP status, auth failure, payload hash, envelope present | Python ingest | Only ingest sees the live response |
| Required Bronze contract fields | Python ingest + Airflow pre-check | Processing must refuse incomplete batches |
| JSON parse / required listing fields / reject file | Python Silver job | Typed conversion boundary |
| `unique` `(run_id, listing_id)` | dbt | Set-level model invariant |
| `unique` observation grain | dbt | History invariant |
| `not_null` listing_id, preco, run_id | dbt | Model invariant |
| `vehicle_config_id` present or `unresolved` | dbt | Identity invariant |
| `accepted_values` observation_state / triage status | dbt | Domain enum |
| `preco > 0` | dbt | Business rule on typed Silver |
| relationships Gold listing_id ⊆ Silver | dbt | Publish integrity |
| received vs processed vs rejected reconciliation | Airflow after Silver, using `_ingest.json` vs `_process.json` | Cross-layer count; not a dbt uniqueness test |
| Freshness of `*_latest.generatedAt` | Airflow / publish task | Operational SLA |
| Statistical anomaly (median jump, volume collapse) | dbt singular test or quality job, **warn then fail** after baseline exists | Needs history; do not fail MVP on day-one noise |
| Pipeline success rate, duration | Airflow metadata + `_publish.json` | Orchestration layer |

Reuse existing Python: import-contract tests, triage leilão, search health (`_build_search_health`), rating soft tests.

**Do not** add Great Expectations in the MVP. dbt tests + Python contracts cover the current grain.

**Publish gate:** dbt/quality failure **blocks** overwrite of `opportunities_latest.json`. Previous Gold remains.

**Auth failure:** `http_status` 401/403 → Airflow task failed; no Gold write.

### 6.1 Measurable indicators

| Indicator | Definition |
|-----------|------------|
| Records received | Listings (or pages) written to Bronze for the batch |
| Records processed | Silver rows accepted |
| Rejection rate | rejected / received |
| Duplicate rate | duplicates removed / received within `run_id` |
| Dataset freshness | now − `generatedAt` of published Gold |
| Pipeline success rate | successful publish runs / started runs over a window |
| Processing duration | Fargate + dbt wall clock per `run_id` |
| Replay equivalence | Gold counts/hashes vs previous successful publish of the same Bronze + code version |

Quality report JSON lives under `quality/dt=/run_id=/`.

---

## 7. Ingestão incremental, snapshots, replay e backfill

| Mode | Behavior |
|------|----------|
| Hunt run | Full lane search (current behavior), new `run_id` = **acquisition batch** |
| Bronze | Always append new prefix; never update in place |
| Silver listings | Write/replace partition for that `run_id` |
| `fct_listing_observation` | New batch: **insert**. Replay of same `batch_id`: **replace that batch’s rows** |
| `dim_vehicle_configuration` | Upsert by `vehicle_config_id`; never delete |
| Listing current flags | Rebuilt from observations (see §10.3) |
| Opportunities Gold | **Replace** latest file after gate (14-day merge) |
| AMI Gold JSON | Replace `*_latest.json`; keep immutable `dt=/run_id=` copies |

There is no CDC from Webmotors. “Incremental” means **incremental history of full extracts**, not vendor deltas.

**Replay (Must)**

Qualquer lote Bronze completo no S3 pode ser reprocessado **sem chamar a Webmotors**.

| Step | Behavior |
|------|----------|
| Select | `run_id`, list, `dt` range, or all complete Bronze since date X |
| Validate | `_ingest.json` contract; refuse failed/partial unless overridden |
| Rebuild | Fargate Silver + dbt + quality from that Bronze only |
| Publish | Same gate as a hunt follow-up; previous Gold stays until success |
| Network | Transform tasks have no Webmotors credentials and do not need that egress |

**Backfill sources**

| Source | How | `observation_quality` |
|--------|-----|------------------------|
| Bronze prefixes already on S3 | Replay (idempotent on `run_id` + `payload_hash`) | `raw` |
| Dated `results/achados-*` | Map triage JSON → observation; `batch_id` from filename date | `bootstrapped` |
| Vendor “history API” | **Does not exist** in this repo | — |

Backfill must not invent prices for months with no file. Hunter lanes are not a probability sample; `coverage_note` stays on AMI Gold.

Parser or dbt fixes are applied by replay, not by a new hunt.

---

## 8. dbt project structure (target)

```
analytics/
  dbt_project.yml
  profiles.yml          # duckdb in-task; S3 via httpfs
  models/
    staging/
      stg_webmotors_listings.sql
      stg_acquisition_batch.sql
      stg_ipca.sql
      stg_fipe_reference.sql    # optional, licensed
      stg_ev_penetration.sql    # optional ANFAVEA/ABVE seed
    intermediate/
      int_listing_deduped.sql
      int_triage.sql
      int_vehicle_config.sql
      int_listing_observation.sql
      int_listing_presence.sql
    marts/
      dim_vehicle_configuration.sql
      dim_date.sql
      dim_geography.sql
      fct_acquisition_batch.sql
      fct_listing_observation.sql
      fct_listing_current.sql
      opportunities.sql
      agg_market_price_weekly.sql
      agg_market_price_monthly.sql
      agg_price_distribution.sql
      agg_listing_volume.sql
      agg_mileage.sql
      agg_regional.sql
      agg_segment.sql
  snapshots/
    snap_vehicle_configuration.sql   # only if config attributes change over time
  tests/
  seeds/
    ipca_monthly.csv
    powertrain_map.csv
```

**Incremental models:** `fct_listing_observation` incremental on new `batch_id`; replay uses a delete+insert (or replace partition) for the selected `batch_id`.

**Snapshots:** use a dbt snapshot for `dim_vehicle_configuration` only if descriptive attributes of a config can change and AMI needs history of that change. Do not snapshot every listing observation — observations are already an append-only fact.

**Sources:** Bronze is **not** a dbt source if Python already wrote Silver Parquet. If dbt reads Bronze JSON directly, declare `source('bronze_webmotors', ...)`. Pick one path and keep it; recommended MVP is Python Silver Parquet → dbt sources.

Lineage: `dbt docs generate` as a portfolio artifact. No extra catalog tool in the first ADP increment. Athena/Glue Catalog is optional later.

DuckDB database file: ephemeral path inside the Fargate task (`/tmp/warehouse.duckdb`). Durable outputs are Parquet/JSON on S3.

---

## 9. Uso de DuckDB e Parquet

| Use | Engine |
|-----|--------|
| dbt models and tests | DuckDB **inside the task** |
| Long-term tables | Parquet on S3 Silver and Gold |
| App | **Does not** query DuckDB. Reads JSON Gold |
| Operator ad-hoc | DuckDB CLI locally against S3 Parquet, or Athena later |

**Limitações (não maquiar)**

- DuckDB **não** é banco multi-usuário. Duas tasks Fargate não devem escrever o mesmo arquivo `.duckdb`.
- Processamento local **não** escala horizontalmente sozinho. Scale-out significa mais tasks sobre partições `run_id` **disjuntas**, com teto de concorrência.
- Memória é limitada pelo tamanho da task Fargate. Se o rebuild de todo o histórico não couber, particionar o rebuild; não pular para Spark até medir.
- Arquivo DuckDB no S3 é um warehouse compartilhado ruim. Parquet é o store analítico durável.
- O SPA nunca deve abrir DuckDB.

Do not introduce a second warehouse in the MVP.

---

## 10. Historical data modeling

Entities (logical). **SKU is not used.**

| Entity | Grain | Notes |
|--------|-------|-------|
| **Vehicle configuration** | `vehicle_config_id` | Make, model, model year, trim, engine, transmission, powertrain |
| **Vehicle listing** | `listing_id` | One ad; maps to one config (may be `unresolved` if trim/engine missing) |
| **Listing observation** | `(listing_id, observed_at, batch_id)` | Listed price, km, location, source, status if any |
| **Acquisition batch** | `batch_id` / `run_id` | Lane, timestamps, HTTP health, auth_state |
| **Market price aggregation** | `(period, grain, region)` | Distinct listing counts; listed ask only |

```mermaid
flowchart LR
  cfg[VehicleConfiguration]
  lst[VehicleListing]
  obs[ListingObservation]
  bat[AcquisitionBatch]
  agg[MarketAggregation]
  cfg --> lst
  lst --> obs
  bat --> obs
  obs --> agg
  cfg --> agg
```

### 10.1 Individual listing history

**Question:** How did *this* UniqueId change?

Facts on observation: `listed_price`, `km`, `location`, `source`, `listing_status`, `batch_id`, `vehicle_config_id`, `payload_hash`, `observation_quality`.

Derived on listing: `first_seen_at`, `last_seen_at`. A listing missing from a later run is **not sold**.

### 10.2 Market-level trends (configuration / segment)

**Question:** How have listed prices for Peugeot 2008 Allure 1.6 AT 2019 evolved in this sample?

Grain: `period` (week or month) + `vehicle_config_id` **or** explicit looser grain (`marca, modelo, ano_modelo, powertrain`) + optional `uf`.

Facts: `n_listings` (distinct `listing_id`), `n_observations`, `mean_listed_price`, `median_listed_price`, `p25`, `p75`, `median_km`, `median_fipe_percent` if present, `mean_listed_price_real` (IPCA).

Do **not** average a listing’s many observations in-month without deciding a rule: **recommended** last observation in period per `listing_id` (avoids overweighting ads seen every hunt). Document in dbt.

Phase 2 builds observation + dim even if SPA does not chart. Phase 3 publishes AMI JSON.

### 10.3 Observation states (not a sales funnel)

| State | Meaning |
|-------|---------|
| `historically_observed` | ≥1 observation in Bronze/fct |
| `present_in_latest_acquisition` | Seen in the latest successful batch for that lane |
| `recently_verified` | Last seen within Operator-configured N days (default 14) |
| `no_longer_observed` | Previously seen; absent from latest batch |

Never map `no_longer_observed` → sold. Pagination, lane filters, 429, and geo all drop ads. Optional later: `delisted_confirmed` only with an explicit vendor status.

### 10.4 Slowly Changing Dimensions

`dim_vehicle_configuration` is Type 1 (upsert) unless a snapshot is justified. Listing observations already carry the price/km history. Do not SCD2 every listing attribute.

---

## 11. Data product definitions

| Name | Format | SLA | Owner |
|------|--------|-----|-------|
| `opportunities_latest` | JSON contract | Last successful DAG | ADP |
| `fct_listing_observation` | Parquet | Same | ADP |
| `dim_vehicle_configuration` | Parquet | Same | ADP |
| `market_weekly` / `market_monthly` | Parquet | Same | ADP |
| `ami_series_latest` | JSON | Last successful AMI publish | ADP |
| Bronze batch | JSON + `_ingest.json` | Immutable after complete write | ADP ingest |
| `workspace` | DynamoDB / localStorage | On user save | AP |

Versioning: filename `opportunities_latest.json` plus immutable `opportunities/dt=.../run_id=.../opportunities.json` for provenance.

---

## 12. Application consumption strategy

```mermaid
flowchart TD
  subgraph phase1 [Phase1]
    SPA1[SPA]
    LS[localStorage]
    SPA1 --> LS
    SPA1 -.->|dev| CH[FastAPIImportBundle]
  end
  subgraph phase2 [Phase2]
    SPA2[SPA]
    PUB[S3OpportunitiesLatest]
    SPA2 -->|GET static or S3| PUB
    SPA2 --> DDB[UserBlob]
  end
```

| Phase | How SPA gets market data |
|-------|--------------------------|
| 1 | Optional local FastAPI (current); otherwise manual vehicles only |
| 2 | GET published JSON (Pages `/data/` or S3 public-read or CloudFront) |
| 3 | GET `ami_series_latest.json` (and optional config index) in addition to opportunities |
| Never | SPA → Webmotors in production; SPA → DuckDB |

If both local FastAPI and published file exist, prefer **explicit source** in UI (dev: hunter; prod: snapshot). Do not mix silently.

Freshness UI: show `generatedAt`; if older than N days (Operator-configurable, default 7), warn — still allow import (NFR-AVAIL-APP).

---

## 13. Migration from today’s `results/`

1. Keep writing `achados-*.json` during transition (Operator familiarity).
2. Add Bronze writer beside `search_service`, targeting S3 (local mirror allowed in Scenario 1).
3. Point `build_import_bundle_from_reports` at Silver/Gold instead of only `results/`.
4. Stop treating `results/` as the system of record once Gold publish is reliable.

Dated `results/` files are a **bootstrap fixture source** (sanitized) for dbt seeds/tests — not production Bronze. They may be replayed as `observation_quality=bootstrapped` (see §7).

---

## 14. Canonical vehicle configuration (identity resolution)

**Do not use SKU** as the automotive identity. Listings are ads; FIPE codes are a *reference* key when licensed, not the product primary key.

### 14.1 Attributes

| Attribute | Source today | Normalization |
|-----------|--------------|---------------|
| Make / brand | `marca` | Upper, strip, alias map (Citroën/CITROEN) |
| Model | `modelo` | Upper, strip family (2008 vs 2008 Allure if model already includes trim — split) |
| Model year | `ano_modelo` | int |
| Version / trim | `versao` | Tokenize; drop noise (flex, 4p); keep Allure / GT / Griffe |
| Engine / motorization | **Missing** on `VehicleListing` | Parse from `versao` / Specification (`1.6`, `THP`, `kWh`) into `engine_norm` |
| Transmission | `cambio` | AT / MT / CVT / DCT buckets already hinted in triage |
| Fuel / powertrain | **Missing** | `combustion` / `hybrid` / `bev` / `unknown` from spec + `powertrain_map` seed |
| Vehicle configuration | — | `vehicle_config_id = hash(make, model, model_year, trim_norm, engine_norm, trans_bucket, powertrain)` |

Unresolved configs (`powertrain=unknown` or empty trim) still get an id but `comparability=weak`. SPA default filter **excludes** weak unless the user opts in.

### 14.2 Comparable sets

| Mode | Grain | Use |
|------|-------|-----|
| Strict (default) | `vehicle_config_id` | “Allure 1.6 AT 2019” vs peers |
| Loose | make + model + model_year + powertrain | Segment view; **must be labelled** |
| Segment | body-ish (SUV-C) + powertrain + year band | Requires a documented segment map; Phase 3 Could |

Mixing Allure 1.6 AT with GT 1.6 THP in the default series is a **defect** (R13).

### 14.3 Listing vs configuration vs garage vehicle

Garage `veiculos[]` remain user entities (may attach `listingId` and later `vehicle_config_id` for “view market”). AMI never writes the user blob.

---

## 15. Additional sources (ADP)

Complement to §2. Feasibility only; **no partnership claimed**.

| Source | Role | Update | Historical coverage | Access / license | Phase |
|--------|------|--------|---------------------|------------------|-------|
| Webmotors listings | Observation fact | Per hunt | Forward from Bronze-on; bootstrap dated reports | Unofficial; **local ingest only** in MVP | 2 |
| IBGE IPCA | Deflator | Monthly | Long official | Public SIDRA/API | 3 Should |
| FIPE | Reference overlay | Monthly | Multi-year **if** access | Often restricted to redistribute; unofficial scrapers exist — **do not assume official API** | 3+ Could, Q8 |
| ANFAVEA / Fenabrave | Sales/production context | Monthly/annual | Macro, lagged | Public PDFs | 4 research |
| ABVE / electrified mix | EV/hybrid **penetration** (units or %), not prices | Monthly-ish | Short vs ICE history | Public reports | 4 research |
| Other macro (Selic, FX) | Confounders | Public BCB | Long | Public | 4 research |
| Transaction / sold prices | Ground truth | — | — | **Not available** here | Out |

IPCA join: `listed_price_real = listed_price * (IPCA_base / IPCA_period)` with `IPCA_base` documented (e.g. last month in series). Do not mix FIPE and listing medians in one line without dual axes and captions.

Do not scrape extra sources from Fargate in the MVP.

---

## 16. Advanced analytics — market impact (hypotheses, not product)

**Out of Phase 1–3 product.** Notebooks / later ADR only.

Example **hypotheses** (not conclusions):

- Combustion SUV listed medians fell relative to hybrid/BEV SUVs in this sample.
- Electrified share (ABVE/ANFAVEA) is **associated** with ICE listed-price changes after inflation.
- Competing segments diverge.

### 16.1 Data requirements

- `agg_segment` with powertrain classified (not `unknown`) for the body class.
- Monthly grain, **multi-year** preferred; hunter-forward history is likely **too short** at first.
- External electrified mix aligned by month.
- IPCA-real prices.
- Region control (UF) because mix is not spatially uniform.

### 16.2 Confounders (non-exhaustive)

Macro (Selic, income, FX, IPCA already), tax/incentives (IPI, ICMS, import), model-cycle refreshes, diesel/flex shocks, sample bias (hunter lanes, Webmotors mix), km/age mix shift, listing-vs-transaction gap, COVID and used-car spike 2020–22, supply of new cars.

### 16.3 Statistical limitations

- n per cell often small → no national claim (NFR-AMI-SCOPE).
- Correlation of two monthly series ≠ causal effect of EVs.
- Descriptive charts in the SPA **must not** use causal language (BR-13).
- Regression / DiD / synthetic control: only after coverage and a written identification plan. Minimum: 24+ months overlapping classified segments **and** an explicit comparison group — still not proof.

**Verdict:** existing architecture **can host** the tables; it **cannot** currently support a trustworthy causal product. Do not schedule Phase 4 as a Buyer feature.
