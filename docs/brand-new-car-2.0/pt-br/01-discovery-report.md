# Deliverable 1 — Discovery report

**Produto:** Brand New Car (repositório: Simulador Financeiro)  
**Escopo:** Review inspect-first. Sem implementação neste documento.  
**Data da evidência:** 2026-12-21  
**Chave de classificação:** **Reusable** · **Needs improvement** · **Missing** · **Unclear**

Os fatos abaixo foram confirmados no workspace. Recomendações estão identificadas como tal.

**Follow-on (2026-12-21):** esta discovery permanece o snapshot AS-IS. A review de arquitetura de Data Engineering está em [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md). Arquitetura alvo, contratos de dados e roadmap DE foram atualizados em [03](03-technical-architecture.md), [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) e [05](05-roadmap-and-decisions.md). Os fatos da discovery não foram reescritos.

**Separação (2026-12-30):** o código do Hunter e os documentos 04/06/07 agora vivem no [`carscope-data`](https://github.com/o-eduardo/carscope-data). Paths abaixo que citam `scripts/webmotors/` são históricos.

---

## 1. Sumário executivo

O repositório é um **simulador pessoal de aquisição de veículo usado**, ainda não é um SaaS multi-usuário nem uma data platform.

- A **aplicação** é um SPA React 19 + Vite 8 com engines financeiros e de ranking ricos e testados.
- Persistência: **localStorage** por padrão; um stack **AWS SAM** opcional grava um blob JSON no DynamoDB sob `USER#default` fixo.
- O **Car Hunter** é uma ferramenta local Python/FastAPI de aquisição contra **APIs HTTP não oficiais da Webmotors**.
- **Não há** Airflow, dbt, DuckDB, Parquet, layout bronze/silver/gold, Docker Compose, CI nem histórico git nesta árvore.

**Implicação:** o 2.0 deve **preservar os engines JS de domínio e o import contract do Hunter**, e então adicionar identity, isolamento, hosting na cloud e uma data platform **local**. Não deve fazer rewrite do produto para justificar infraestrutura nova.

**Market Intelligence (extension):** reports datados **não** são um observation store histórico. A architecture atual *pode* virar time series de listed price se bronze for append-only e a identity for **vehicle configuration**, não SKU. Não responde “como esse trim moveu desde 2019” até acumular observations (ou existir source histórica licenciada). Listed prices **não** são transaction prices.

---

## 2. Arquitetura AS-IS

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

### 2.1 Componentes de runtime

| Componente | Tecnologia | Papel | Classe |
|-----------|------------|------|--------|
| SPA | React 19.2, Vite 8.1, Tailwind 4.3, Recharts 3.9 | Toda a UX e quase toda a lógica de negócio | Reusable |
| State | `AppContext` + `useStorage` | Load/save do workspace; debounce de 500 ms no remoto | Reusable |
| Local persistence | `LocalStorageAdapter`, chaves `sim_*` | Padrão | Reusable |
| Remote persistence | SAM + Lambda + DynamoDB on-demand | GET/PUT `/data`, API key | Needs improvement |
| Car Hunter | Python FastAPI, `127.0.0.1:8765` | Search, triage, import-bundle | Reusable (local) |
| Detalhe Webmotors na UI | Proxy Vite + cookie opcional | Autopreenchimento pela URL (só em dev) | Needs improvement |

### 2.2 O que não está presente

| Tema | Status |
|---------|--------|
| Repositório Git | **Missing** (`git rev-parse` falha) |
| CI/CD | **Missing** (sem `.github/`) |
| Docker / Compose | **Missing** |
| Autenticação (Cognito, JWT, sessões) | **Missing** |
| Isolamento multi-usuário | **Missing** (`USER#default`) |
| Router / deep links | **Missing** (abas + `sessionStorage`) |
| Airflow, dbt, DuckDB, Parquet, medallion | **Missing** |
| Listing observations append-only | **Missing** (`results/` datados, conceitualmente um recorte por hunt) |
| Canonical vehicle configuration identity | **Missing** (`UniqueId` de listing + marca/modelo/ano frouxo) |
| Fuel / powertrain em `VehicleListing` | **Missing** em [`normalize.py`](../../scripts/webmotors/normalize.py) (`cambio` existe; combustível/motorization não são first-class) |
| Ingest FIPE / IPCA / EV-penetration | **Missing** |
| RDS / Postgres | **Missing** (e não usado localmente) |
| README de produto | **Missing** (README raiz é template Vite) |
| ADRs | **Missing** |

---

## 3. Estrutura do repositório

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

| Path | Papel | Classe |
|------|------|--------|
| [`src/App.jsx`](../../src/App.jsx) | Abas: Orçamento, Garagem, Cenários, Central de Decisão, Análise, Metas | Reusable |
| [`src/utils/calculations.js`](../../src/utils/calculations.js) | Financiamento, orçamento, risco de KM | Reusable |
| [`src/utils/ratingEngine.js`](../../src/utils/ratingEngine.js) | Rating do veículo | Reusable |
| [`src/utils/decisionScore.js`](../../src/utils/decisionScore.js) | Ranking composto | Reusable |
| [`src/utils/ownershipProjection.js`](../../src/utils/ownershipProjection.js) | TCO / equity | Reusable |
| [`src/utils/healthClassifier.js`](../../src/utils/healthClassifier.js) | Faixas de saúde financeira | Reusable |
| [`src/storage/`](../../src/storage/) | Adapters, defaults, normalize, migrate | Reusable |
| [`infra/template.yaml`](../../infra/template.yaml) | Stack SAM | Needs improvement |
| [`scripts/webmotors/`](../../scripts/webmotors/) | Ingest, normalize, triage, espelho de rating, import contract | Reusable |
| [`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) | Import contract app ↔ Hunter v1 | Reusable |

---

## 4. Capacidades atuais do produto

Abas em [`src/App.jsx`](../../src/App.jsx):

| Aba | Capacidade | Classe |
|-----|------------|--------|
| Orçamento | Renda, outras receitas, aporte, entrada disponível, despesas fixas | Reusable |
| Garagem | CRUD de veículos, badge/modal de rating, visita/contato, import Hunter, sort/filter, import URL/JSON Webmotors | Reusable |
| Cenários | Financiamento e custos de posse por veículo, tabelas de bancos, CET | Reusable |
| Central de Decisão | Ranking, scatter, comparação, distribuição de orçamento | Reusable |
| Análise | Plano de ação, sensibilidade, à vista vs financiado, cards de TCO / uso / saúde | Reusable |
| Metas | Sugestão 20% aporte / 30% lazer; backup JSON import/export | Reusable |

**UI de autenticação:** Missing.  
**Catálogo público de mercado em produção:** Missing (depende do Hunter local em dev).  
**“Buscar por link” Webmotors em produção:** Proxy só em dev; fallback em produção é colar JSON ([`.env.example`](../../.env.example)).

---

## 5. Lógica de negócio a preservar

Esses engines são **pure functions**, documentadas e cobertas por testes Node. Trate-os como IP central do produto.

### 5.1 Financiamento ([`calculations.js`](../../src/utils/calculations.js), [`docs/regras simulador financiamento.md`](../regras%20simulador%20financiamento.md))

| Regra | Valor confirmado |
|------|-----------------|
| Parcela Price | `PV * (i*(1+i)^n) / ((1+i)^n - 1)` |
| IOF | `(saldoBase + totalTarifas) * 0.0312` |
| Taxa de cadastro | Itaú correntista `0`, senão `1199` |
| Avaliação | Itaú `748`, senão `849` |
| Detran | `317.54` |
| Taxa Itaú (trecho) | 2022+ → `1.95%/mês` |
| Santander/BV (trecho) | 2022+ → `2.01%/mês`; BV **espelha Santander** por comentário |
| Prazo máximo | 2020+ 60 meses; 2017–2019 48; senão 36 |
| CET | IRR por bisseção nos fluxos |
| Conforto da parcela | faixas ≤800 / ≤950 / ≤1100 |
| Metas | 20% aporte, 30% lazer da renda líquida |
| Multiplicador de manutenção por KM | 16–28k km/ano ×1.4; >28k ×2 |

**Needs improvement:** curva BV é placeholder. Tarifas são premissas de mercado no tempo, não APIs bancárias ao vivo.

### 5.2 Rating do veículo ([`ratingEngine.js`](../../src/utils/ratingEngine.js), [`docs/regras rating veiculos.md`](../regras%20rating%20veiculos.md))

Pesos: ano 0.25, kmAnual 0.20, kmAbsoluto 0.15, taxa 0.15, marca 0.10, cambio 0.07, historico 0.05, vendedor 0.03.

- Letra: A ≥ 85, B ≥ 70, C ≥ 50, senão D.
- Alertas FIPE: +10% / −15% vs FIPE (fora da soma ponderada).
- Leilão financeira: −8 fora da soma ponderada.
- **Bloqueios** de elegibilidade: `leilaoSinistro`, `repasse`.

Espelho Python: [`scripts/webmotors/rating.py`](../../scripts/webmotors/rating.py) — **risco de drift** (duas fontes de verdade).

**Needs improvement:** `pontuarAno` usa `>= 2023 → 100` enquanto alguns docs descrevem tabelas de ano mais antigas. O rating ainda usa `new Date().getFullYear()` em km/ano; outros módulos usam `anoBase()`.

### 5.3 Saúde financeira ([`healthClassifier.js`](../../src/utils/healthClassifier.js))

Custo mensal total do veículo como **% da sobra livre** (não da renda bruta):

- excellent ≤ 35%, good ≤ 50%, warning ≤ 65%, senão critical.

Configurável pelo usuário via `thresholds` nos dados do app. Conversão documentada de ~10/15/20% da renda líquida, dada uma fatia de 30% de “sobra livre”.

**Needs improvement:** Lambda `DEFAULT_DATA.thresholds` é **50 / 65 / 80**, o que contradiz o frontend. O [`docs/implementation_plan.md`](../implementation_plan.md) antigo ainda cita 60/70/80 da **renda** — desatualizado.

### 5.4 TCO ([`ownershipProjection.js`](../../src/utils/ownershipProjection.js))

Depreciação declining-balance por idade: ≤3a 13%, ≤6a 10%, ≤10a 7%, senão 5%.  
TCO no horizonte: `entrada + parcelas + operacional − patrimônio líquido na venda`. Varredura de equity negativo vs saldo devedor Price.

**Needs improvement:** heurística, não curvas FIPE por modelo (o código já avisa isso).

### 5.5 Score de decisão ([`decisionScore.js`](../../src/utils/decisionScore.js))

Pesos padrão: qualidade 0.40, custo 0.35, viabilidade 0.25. Presets: equilíbrio / qualidade / custo / viabilidade. Dimensão custo: `100 * minCusto / custoMensalReal`. Vencedor + vice + confiança.

### 5.6 Contrato Car Hunter → Garagem

[`docs/car-hunter-import-contract.md`](../car-hunter-import-contract.md) `schemaVersion: 1`. Une os últimos 14 dias de `results/achados-YYYYMMDD*.json` datados. Status importados: `lead_quente`, `achado`, `obvio`, `segunda_olhada`. Identity: Webmotors `UniqueId` como `listingId`.

**Needs improvement:** [`mapOpportunityToVeiculo.js`](../../src/utils/carHunter/mapOpportunityToVeiculo.js) define `dadosAnuncio.raw: null`, então Pente Fino / profundidade do anúncio fica mais fraca nos carros importados pelo Hunter do que no JSON manual.

---

## 6. Modelos de dados (aplicação)

Definidos em [`src/storage/defaults.js`](../../src/storage/defaults.js) e [`normalizeEntities.js`](../../src/storage/normalizeEntities.js). Backup `version: 3`.

| Entidade | Local | Notas | Classe |
|--------|----------|-------|--------|
| User | — | Usuário único implícito | Missing |
| Budget | `budget` | salario, outrasReceitas, aporteInvestimento, valorEntradaDisponivel | Reusable |
| Expenses | `expenses[]` | Custos fixos | Reusable |
| Vehicles | `veiculos[]` | Anúncio + rating + hunter + visita + sinaisRisco | Reusable |
| Scenarios | `scenarios[]` | Ligados por `veiculoId`; financiamento + custos operacionais | Reusable |
| Goals | `goals` | metaAporte, metaLazer | Reusable |
| Thresholds | `thresholds` | Faixas de saúde | Reusable |

Defaults da Lambda remota **omitem `veiculos`** e omitem `valorEntradaDisponivel` no budget. Merge raso `{ ...DEFAULT_DATA, ...payload }` ainda pode persistir o payload completo se o cliente enviar, mas a semântica GET-vazio / merge é inconsistente.

Item DynamoDB: `PK=USER#default`, `SK=APP_DATA`, atributo `data` = JSON inteiro. **Limite de 400 KB** do item não é checado no código (**Unclear** o tamanho típico das garagens; dezenas de veículos devem caber).

---

## 7. Car Hunter e dados externos

| Tema | Fato | Classe |
|-------|------|--------|
| Search | `GET https://www.webmotors.com.br/api/search/car` | Reusable |
| Auth na search | Documentado como frequentemente funcionar **sem** JWT; token + cookie opcionais | Unclear no longo prazo |
| Showroom | Favoritos autenticados; JWT ~8h via DevTools | Needs improvement |
| Segredos | `.env` no gitignore; runbook em `.env.example` | Padrão reutilizável |
| Rate limit | `delay_ms=500`; HTTP 429 → sleep 3s | Needs improvement |
| Metadados da run | `run_id` UUID na busca agregada | Reusable |
| Dedup | UniqueId + fingerprint de conteúdo | Reusable |
| Bronze layer (raw) | Reports do hunt armazenam listings **normalizados**, não o JSON raw da search | Missing |
| Legal / ToS | Sem parceria ou análise de ToS no repo | Missing / Unclear |
| API oficial | Não documentada | Unclear |

Formatos de payload confirmados em samples: search (`SearchResults[]` + `Specification`/`Prices` aninhados), showroom (`results[]` plano), detail (objeto único, também `reponse.json` na raiz do repo).

---

## 8. Testes

| Suite | Resultado na descoberta | Qualidade |
|-------|---------------------|---------|
| `npm test` (`node --test src/`) | 79 testes / 28 suites passando (exploração) | Forte em dinheiro/rating/import; **sem** testes de componente/E2E |
| Python `unittest` em `scripts/webmotors/test_*.py` | 27 testes com `.venv` + `PYTHONPATH=scripts` | Contrato/triage/health do Hunter |
| Ferramenta de coverage | Missing | — |
| CI que rode testes | Missing | — |

---

## 9. Dívida técnica e limites arquiteturais

1. **Blob single-tenant + API key** não é identity SaaS. CORS `*`.
2. **Todo o scoring no browser** — aceitável para ferramenta pessoal; um produto público ainda pode manter engines no cliente se forem determinísticos e os dados forem do usuário. Enforcement no servidor só é obrigatório se você não confia no cliente para autorização (isolamento), não para a matemática.
3. **Hunter acoplado ao laptop do desenvolvedor** — o SPA de produção não caça; isso é aceitável se snapshots de mercado forem publicados à parte.
4. **Duas implementações de rating** (JS + Python).
5. **Docs desatualizados:** `implementation_plan.md`, shape de dados no README da Lambda, possíveis itens residuais em `avaliacao-motor-decisao-2026-07.md`.
6. **Sem git / CI / README de produto.**
7. **`reponse.json`** na raiz contém um anúncio real (campos de vendedor) se a árvore for publicada.
8. **Material de sessão Webmotors** é operacionalmente frágil (PerimeterX, JWT de 8h).
9. **Divergência de health thresholds** entre Lambda e app.
10. **Sem observabilidade** além de `console.error` na Lambda.

---

## 10. Principais riscos e questões em aberto

| ID | Risco / questão | Tipo |
|----|-----------------|------|
| R1 | Modelo de usuário da Phase 1: multi-usuário público vs demo vs pessoal | **Decisão necessária** |
| R2 | ToS / legalidade das APIs não oficiais da Webmotors | **Unclear** — não reivindicar acesso oficial |
| R3 | Expiração de token/cookie; sem renovação automática | Restrição operacional confirmada |
| R4 | Limite de 400 KB do item DynamoDB se garagem + listings raw crescerem | Risco |
| R5 | Expiração do free-tier AWS (12 meses vs always-free) | Risco de custo |
| R6 | Drift de rating JS/Python | Risco de engenharia |
| R7 | Merge remoto dropando ou defaultando mal `veiculos` / thresholds | Defeito |
| R8 | Se a search continua usável sem cookies | Unclear |
| R9 | Init de git / GitHub para portfólio | Decisão |
| R10 | Host do frontend (Pages vs S3+CloudFront) | Decisão |
| R11 | Coverage histórica: só hunts futuros + bootstrap fino dos reports datados | Constraint |
| R12 | Tratar *ask* do listing como sold price ou inferir sold por desaparecimento | Risco de produto/analytics |
| R13 | Misturar trims (ex. 2008 Allure 1.6 AT vs GT) numa série de “modelo” | Risco de identity |
| R14 | Licensing FIPE / IBGE / ANFAVEA e scrape vs acesso oficial | Unclear / legal |

---

## 11. Matriz de classificação (plataforma)

| Área | Reusable | Needs improvement | Missing | Unclear |
|------|----------|-------------------|---------|---------|
| UX / engines financeiros | SPA + utils centrais | Rating duplo; tarifas envelhecidas | Auth, routing | — |
| Persistence | Adapter, migrations v3 | Defaults da Lambda, tamanho do blob | PK per user | Tamanho típico do payload |
| Cloud | Esqueleto SAM | CORS, API key como auth | Cognito, IaC do frontend, alarms | Se o stack já foi deployado |
| Data platform | Hunter Python, import contract, reports datados | Arquivo raw, retries, secrets para publish | Airflow, dbt, DuckDB, Compose | Direito legal de acesso |
| Qualidade | Unit tests nos engines | Sem E2E/CI | Coverage, git | — |
| Market Intelligence | Recharts já no SPA | Reports datados como bootstrap fraco | Observation grain, config identity, AMI UI, join IPCA | Profundidade histórica, license FIPE |

**Não fazer rewrite** os módulos de rating, financiamento, TCO, saúde ou decision-score sem mudança de regra documentada. Encapsular, testar e host.

---

## 12. Discovery extension — Automotive Market Intelligence

Inspect-first contra Hunter + SPA **existentes**. Descriptive market series não exige runtime novo se Phase 2 bronze/dbt existir. Trabalho causal de impacto EV **não** é suportado pelos dados atuais.

### 12.1 A architecture aguenta historical intelligence?

| Capability | Veredito |
|------------|----------|
| Time series **deste listing** (UniqueId) | **Sim**, quando `(listing_id, observation_ts)` for append-only. Hoje: Missing. |
| Time series de uma **configuration** (Peugeot 2008 Allure 1.6 AT 2019) | **Sim se** existir `vehicle_config_id` e fuel/engine/trim extraídos. Hoje: trim é `versao` bagunçada; fuel **Missing**. |
| Segment (combustion vs hybrid vs EV SUV) | **Não até** classificar powertrain. Não inferir EV só pelo nome do model sem map documentado. |
| “Preços desde que comprei em 2019” | **Não** só com Webmotors forward-only. Bootstrap de `results/achados-*` é esparso, viesado às hunter lanes, não é census de mercado. |
| Preços reais (IPCA) | **Sim** depois de join com IPCA público (IBGE). Independente da Webmotors. |
| Overlay FIPE | **Talvez** — não está no repo; source de **reference** opcional/licenciada, não bronze de listings. |
| Causal “EVs causaram depreciação de ICE” | **Não** só com listing observations. Confounders dominam (ver [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) §16). |

### 12.2 Vehicle identity (não usar SKU)

Identity Webmotors hoje é **listing-level** (`UniqueId`). Garagem: `listingId` / URL / fingerprint. Correto para ads. **Errado** como grain de “como o *mercado* do meu carro moveu”.

| Layer | Grain | Exemplo |
|-------|-------|---------|
| Brand / make | `marca` | Peugeot |
| Model | `modelo` | 2008 |
| Model year | `ano_modelo` | 2019 |
| Version / trim | `versao` normalizada | Allure |
| Engine / motorization | **não first-class hoje** | 1.6 |
| Transmission | `cambio` | AT |
| Fuel / powertrain | **não first-class hoje** | Flex / hybrid / BEV |
| **Vehicle configuration** | surrogate `vehicle_config_id` | hash após normalize |
| Listing | `listing_id` | um ad |
| Observation | `(listing_id, observed_at, batch_id)` | um preço/km visto |

Fingerprint em [`triage.py`](../../scripts/webmotors/triage.py) (marca, modelo, ano, preço, km, versão, fipe) é helper de **dedup**, não configuration key (preço e km **não** entram em `vehicle_config_id`).

Comparables no produto: default **strict** (mesmo `vehicle_config_id`). **Loose** (make + model + model year + powertrain) tem de ser explícito na UI para não misturar Allure 1.6 AT com GT.

### 12.3 Source assessment

| Source | O que oferece | Access | History | License / reliability | Fit |
|--------|---------------|--------|---------|----------------------|-----|
| Webmotors search/detail | Listed *ask*, km, location, status se houver | HTTP não oficial; frágil | **Só o que persistirmos** | ToS Unclear; não é API oficial | **Observation source primária** (ADP local) |
| `results/` datados | Subset triado pelo Hunter | Arquivos locais | Esparso, viesado por lane | Interno | Bootstrap `quality=bootstrapped` |
| Tabelas FIPE | Reference mensal da configuration | Sites públicos / clients não oficiais; **API oficial não está no repo** | Multi-ano se licenciada | Redistribuição costuma ser restrita | Overlay opcional, **não** substitui observations |
| IBGE IPCA | Índice de inflação | SIDRA / API pública | Série oficial longa | Público | Nominal vs real |
| ANFAVEA / Fenabrave / ABVE | Produção, emplacamentos, mix eletrificado | PDFs / spreadsheets; não é listing API | Mensal/anual, defasado | Stats públicas | **Penetration** EV, não preços |
| SENATRAN | Estoque de frota | Extracts públicos, bagunçados | Parcial | Público | Confounder possível, alto esforço |
| Transaction registries | Preços efetivamente vendidos | Não disponível aqui | — | — | **Fora** até existir dataset legal |

Não assumir API oficial gratuita Webmotors ou FIPE. Não scrape extra na AWS (mesmo constraint ADR-005 do hunt).

### 12.4 Use case (discovery)

Configuration de exemplo: um SUV compacto como Peugeot 2008 Allure 1.6 AT, MY 2019. Isto é um exemplo de produto, não um registro pessoal de aquisição.

Resposta honesta **depois** de history de observations: distribuição de listed prices do mesmo `vehicle_config_id` (e UF opcional), n por período, median/P25/P75, nominal e IPCA-real, vs segment SUV-C mais frouxo. Caption: não é o sale price deste VIN; não prova valorização **deste** carro.

Não reivindicar: “seu carro vale X” nem “EVs causaram essa queda”.
