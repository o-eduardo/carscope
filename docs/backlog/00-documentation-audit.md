# Documentation audit for backlog engineering

**Date:** 2026-12-30 (America/Sao_Paulo)  
**Scope:** inventory of the `carscope` application repository after the data-repo split.  
**Not in scope:** GitHub Issues, application code, architecture redesign.

This audit replaces the 2026-12-29 monorepo snapshot. Hunter, lake docs, and ADP module homes live in [`carscope-data`](https://github.com/o-eduardo/carscope-data).

Discovery remains an inspect-first snapshot dated 2026-12-21.

---

## 1. Artifact inventory

### 1.1 Authoritative product and architecture set in this repo

| Artifact | Location | Purpose |
|----------|----------|---------|
| Spec index | [`docs/brand-new-car-2.0/README.md`](../brand-new-car-2.0/README.md) | Application specs after the split |
| Discovery report | [`docs/brand-new-car-2.0/01-discovery-report.md`](../brand-new-car-2.0/01-discovery-report.md) | AS-IS snapshot of 2026-12-21 |
| PRD | [`docs/brand-new-car-2.0/02-prd.md`](../brand-new-car-2.0/02-prd.md) | Journeys, FR/NFR/BR, phase scope |
| Technical architecture | [`docs/brand-new-car-2.0/03-technical-architecture.md`](../brand-new-car-2.0/03-technical-architecture.md) | Application Platform runtime |
| Roadmap and decisions | [`docs/brand-new-car-2.0/05-roadmap-and-decisions.md`](../brand-new-car-2.0/05-roadmap-and-decisions.md) | Sequencing; ADP now L0–L4 in the data repo |
| Portuguese mirrors | [`docs/brand-new-car-2.0/pt-br/`](../brand-new-car-2.0/pt-br/README.md) | Translation. English wins on divergence |

Documents 04, 06, and 07 moved to `carscope-data`.

### 1.2 Supporting product and engineering docs

| Artifact | Location | Purpose |
|----------|----------|---------|
| Docs index | [`docs/README.md`](../README.md) | Status language: Implemented / Planned / Proposed |
| Product README | [`README.md`](../../README.md) | Current runtime vs planned consume |
| Setup | [`docs/development/setup.md`](../development/setup.md) | Local app commands; Hunter operator lives in `carscope-data` |
| ADR conventions | [`docs/adr/README.md`](../adr/README.md) | Application ADR files |
| Import contract pointer | [`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) | Link to `schemaVersion: 1` in the data repo |
| Financing rules | [`docs/regras simulador financiamento.md`](../regras%20simulador%20financiamento.md) | BR source for financing |
| Rating rules | [`docs/regras rating veiculos.md`](../regras%20rating%20veiculos.md) | BR source for rating |
| Contributing | [`CONTRIBUTING.md`](../../CONTRIBUTING.md) | Branch, commit, secret, and docs rules |
| CI | [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | `web` lint/test/build |
| Issue templates | [`.github/ISSUE_TEMPLATE/`](../../.github/ISSUE_TEMPLATE/) | Thin human templates; not AI-ready |

### 1.3 Data-repo authorities

Lake, contract, Hunter, ADRs, and ADP backlog: [`carscope-data`](https://github.com/o-eduardo/carscope-data).

### 1.4 Working notes that are not source of truth

These files remain in `docs/` and can contradict the 2.0 set. Backlog authors must not treat them as current requirements:

- [`docs/implementation_plan.md`](../implementation_plan.md)
- [`docs/prd-plano-acao.md`](../prd-plano-acao.md), [`docs/prd-rating-veiculos.md`](../prd-rating-veiculos.md)
- [`docs/feature-analise-inteligente-compra-veiculos.md`](../feature-analise-inteligente-compra-veiculos.md)
- [`docs/avaliacao-motor-decisao-2026-07.md`](../avaliacao-motor-decisao-2026-07.md)
- [`docs/criticas-tela-dashboard.md`](../criticas-tela-dashboard.md), [`docs/critica-metas-aporte-limites.md`](../critica-metas-aporte-limites.md)
- [`docs/ideias-novas-graficos.md`](../ideias-novas-graficos.md), [`docs/proposta-reformulacao.md`](../proposta-reformulacao.md)
- [`infra/README.md`](../../infra/README.md)

---

## 2. Source-of-truth mapping

| Subject | Authoritative source | Notes |
|---------|----------------------|-------|
| Product intent, journeys, FR/NFR/BR IDs | PRD `02` | Technology choices are constrained by `03` |
| Application runtime, deferred auth/hosting, CI | Technical architecture `03` | Hosting, Cognito, and remote API are out of the active plan |
| Lake, contracts, quality, identity, replay | `carscope-data` `04` + data ADRs | SPA never queries DuckDB |
| Sequencing | Roadmap `05` plus L0–L4 in the data repo | ADP is priority 1 |
| Financing / rating / health / TCO / decision numbers | Existing JS engines and tests, plus `docs/regras *.md` | Do not change BR numbers without a versioned rule update **and** tests |
| Garage import | Contract in `carscope-data`; this repo keeps a pointer | Until Gold exists, import stays `:8765` |
| Language | English specs in this repo | `pt-br/` mirrors; English wins |
| Data ADRs | `carscope-data/docs/adr/` | Six accepted data ADRs on 2026-12-30 |

When two current documents disagree, record the contradiction. Product divergence: this repo wins. Lake/contract divergence: the data repo wins.

---

## 3. Decisions and constraints that backlog work must respect

### 3.1 Locked or accepted for this phase

- Preserve React SPA, JS engines, and import contract v1 unless a documented rule change is approved.
- Hunter and ADP live in `carscope-data`. This repo does not scrape Webmotors as the target architecture.
- Until Gold exists, garage import continues through `:8765`.
- Rating JS×Python is flagged until Gold publishes rating.
- `src/utils/webmotors/*` and `/api/webmotors` remain flagged and should be retired when Gold exists.
- Hosting, Cognito, and remote API are out of the active plan.
- Listed prices are asks, not transactions. Absence from a later hunt is not sold.
- Automotive identity is `vehicle_config_id`, not SKU and not listingId as the market grain.
- Synthetic fixtures may be committed in the data repo. Never cookies, tokens, live dumps, or seller data.

### 3.2 Owner questions

| ID | Question | Current handling |
|----|----------|------------------|
| Q1 | User model | Cognito out of the active plan; localStorage remains |
| Q2 | Webmotors legality | Unofficial local warning stays; ingest lives in the data repo |
| Q3 | Frontend host | Hosting out of the active plan |
| Q4 | Persistence model | Per-user JSON blob / localStorage |
| Q7 | BV rate curve | Keep Santander mirror |
| Q8 | FIPE overlay | Skip until access is explicit |
| Q9 | AMI timing | Phase 3 with n-gate |
| Q10 | EV-impact UI | Notebook only |

---

## 4. Documentation gaps that still bind app issues

| Gap | Why it matters |
|-----|----------------|
| AMI n minimum is unnumbered | FR-AMI-04 / NFR-AMI-SAMPLE issues cannot be READY |
| Fuel/engine extraction rules unspecified | `vehicle_config_id` needs a written mapping or a spike in the data repo |
| Existing GitHub issue templates are too thin | Future issues must use the backlog template |

---

## 5. Contradictions and ambiguities

| Topic | Conflict | Backlog handling |
|-------|----------|------------------|
| Discovery snapshot | `01` still describes the 2026-12-21 monorepo | Treat `01` as dated. Current README is Implemented |
| Dual rating | JS engine here; Python mirror in `carscope-data` | Flagged until Gold. Do not silently change JS rating |
| Import source | Current app imports `:8765`. Target is published Gold JSON | Keep `:8765` until L3. Consume issues must not invent a parallel JSON shape |
| Webmotors helpers in the SPA | Target says the app never calls Webmotors | Flagged; retire when Gold exists |
| Health thresholds | Frontend `35/50/65`. Lambda defaults `50/65/80` | Remote-parity work is frozen with the personal API |

---

## 6. Requirements not yet translated into implementation work

The current tree implements the local SPA, import helpers, optional frozen SAM API, unit tests, git, CI `web`, and product docs.

Still unimplemented in this repo:

- Consume last published Gold snapshot (after L3)
- Market Intelligence UI (Phase 3)
- Router / deep links (Could)

ADP L1–L4 live in `carscope-data` and remain Planned there.

---

## 7. Dependencies

```mermaid
flowchart TB
  engines[JS engines and tests]
  hunter[Hunter :8765]
  gold[Published Gold JSON]
  consume[SPA Gold consume]
  ami[AMI UI]
  engines --> hunter
  hunter --> gold
  gold --> consume
  gold --> ami
```

- SPA Gold consume depends on a published contract, not on Cognito.
- AMI depends on observation history and configuration identity in the data repo.
- Hosting does not gate ADP work.

---

## 8. Implications for backlog creation

1. Write issues against English `01`/`02`/`03`/`05`, current code, and links to data-repo specs. Issue titles and bodies are pt-BR.
2. Primary domain in this repo is `ap`. Gold consume issues are cross-domain with owner `ap`.
3. Module homes: `src/`, `infra/lambda/`, `infra/template.yaml`.
4. CI cited: `web`.
5. Do not create GitHub Issues until this framework is accepted.
6. ADP Bronze→Gold pilot lives in `carscope-data`, not here.
