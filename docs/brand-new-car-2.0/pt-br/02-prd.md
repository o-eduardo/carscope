# Deliverable 2 — PRD

**Produto:** CarScope (specs Brand New Car 2.0)  
**Companion:** [01-discovery-report.md](01-discovery-report.md) · [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md)  
**Status:** Especificação. Requisitos são intenção de produto; a tecnologia está restrita em [03](03-technical-architecture.md).  
**Review update (2026-12-21):** a ADP pode usar Fargate on-demand para processamento downstream; o ingest Webmotors permanece local; qualquer lote Bronze já armazenado deve poder ser reprocessado sem nova chamada à Webmotors.

**Atualização da separação (2026-12-30):** a ADP vive em [`carscope-data`](https://github.com/o-eduardo/carscope-data) e é prioridade 1. Esta app permanece local. Hospedagem, Cognito e API remota saem do plano ativo. “Produto público utilizável” deixa de ser o primeiro objetivo de entrega.

Legenda: **FR** functional · **NFR** non-functional · **BR** business rule.  
**AP** = Application Platform · **ADP** = Automotive Data Platform.

---

## 1. Visão e objetivos

Brand New Car é um produto de **inteligência de aquisição de veículos e planejamento financeiro**.

Ajuda uma pessoa no Brasil a:

1. Decidir se comprar um veículo é **financeiramente viável**.
2. **Descobrir e comparar** veículos usados.
3. Entender o **custo total de propriedade (TCO)**.
4. **Simular financiamento**.
5. Julgar **atratividade** (rating, FIPE, qualidade do anúncio, lanes do hunter).
6. Escolher com um **trade-off** explícito (qualidade vs custo vs viabilidade).
7. Entender **como listed prices de uma configuration e de um segment evoluíram** (Market Intelligence) — sem tratar ask como transaction.

**Objetivos simultâneos**

| Objetivo | Sucesso parece com |
|------|--------------------|
| App local utilizável | O comprador completa a jornada central na máquina do autor; hosting fica adiado |
| Portfólio | A evidência de Data Engineering vive no `carscope-data`; este repo guarda o produto de decisão |

**Eficiência de custo é requisito de produto**, não é afterthought de infra (NFR-COST).

---

## 2. Usuários-alvo e personas

| Persona | Trabalho | Frequência | Notas |
|---------|-----|-----------|--------|
| **Buyer** | Planejar a compra de um usado contra um orçamento real | Burst (semanas de search) | Usuário primário da AP |
| **Operator** | Rodar aquisição local e publicar market snapshots | Diário/semanal enquanto o hunt roda | Usuário primário da ADP; pode ser a mesma pessoa que o Buyer no v1 |
| **Owner / Buyer (AMI)** | Entender evolução de listed price da configuration que possui ou considera | Ocasional | A mesma pessoa que o Buyer; usa Market Intelligence, não scoring da garagem |
| **Hiring reader** | Avaliar arquitetura e qualidade de código | Uma vez | Não entra no app |

**Modelo de usuário da Phase 1 (aberto — ver [05](05-roadmap-and-decisions.md)):** o padrão neste PRD é **o Buyer usa o app por completo com dados locais**; **contas na nuvem (Cognito) são o alvo SaaS**. Um demo público sem contas continua um MVP válido se identity for deferred.

Fora de escopo como personas: concessionárias, bancos, gestores de frota, agregadores multi-marketplace.

---

## 3. Jornadas principais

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

### J1 — Baseline financeiro (AP)

O Buyer registra renda líquida, outras receitas, despesas fixas, aporte, entrada disponível e overrides opcionais de threshold de saúde.

**Aceite:** Sobra livre, metas sugeridas (20% / 30%) e classificação de saúde de qualquer cenário usam os mesmos números em Orçamento, Central de Decisão e Análise.

### J2 — Cadastrar veículos (AP)

O Buyer adiciona veículos manualmente ou a partir de JSON/URL Webmotors (proxy de dev ou colar). A Garagem guarda campos do anúncio, flags de risco, rating, visita/contato.

**Aceite:** Identity duplicada (listingId / URL / fingerprint) atualiza em vez de duplicar. `leilaoSinistro` e `repasse` não podem ser salvos como compras elegíveis (elegibilidade existente).

### J3 — Importar oportunidades (AP + integration)

O Buyer importa um bundle de oportunidades **publicado** ou **local** para a garagem. O import **nunca** apaga a garagem.

**Aceite:** regras de merge `schemaVersion: 1` (ou sucessor) em [car-hunter-import-contract.md](../car-hunter-import-contract.md). O app permanece usável se o bundle estiver missing ou stale (import vazio, caminho manual ainda funciona).

### J4 — Simular financiamento e TCO (AP)

O Buyer cria um ou mais cenários (banco, prazo, entrada, custos operacionais). O sistema calcula parcela Price, tarifas, IOF, CET, faixa de conforto, TCO, equity negativo.

**Aceite:** Números batem com [docs/regras simulador financiamento.md](../regras%20simulador%20financiamento.md) e testes existentes, salvo mudança de regra documentada e aprovada.

### J5 — Decidir (AP)

O Buyer abre a Central de Decisão, opcionalmente muda o preset de pesos, vê vencedor/vice, tabela de comparação e plano de ação.

**Aceite:** O ranking usa qualidade / custo / viabilidade como implementado; mudar o preset reordena sem perda de dados.

### J6 — Operar aquisição (ADP, Operator)

O Operator dispara um hunt (manual ou agendado com a máquina ligada). O pipeline registra `run_id`, persiste payloads raw, faz triage, roda testes dbt, publica um snapshot. Falha de auth é visível e recuperável sem mudar código.

**Aceite:** A disponibilidade da aplicação não depende do sucesso deste job.

### J7 — Market Intelligence (AP consume + ADP history)

Buyer/Owner seleciona uma **vehicle configuration** (make, model, model year, trim, engine, transmission, powertrain) e um período. O app mostra evolução de listed price, distribution, n de observations, region opcional, nominal vs IPCA-real, e comparison opcional com outra configuration ou segment.

**Aceite:** Copy deixa listed ≠ transaction. n por período visível. Períodos vazios/esparsos mostram “observations insuficientes”, não uma linha fabricada. TCO da garagem **não** é labelled como market value. Listings desaparecidos **não** são labelled sold.

**Fora de J7 (research futuro):** claims causais de EV penetration vs preços ICE.

---

## 4. Domínios funcionais

### 4.1 Application Platform

| Domínio | Intenção | Fonte hoje |
|--------|--------|----------------|
| Identity | Quem é dono do workspace | Missing |
| Financial profile | Budget, expenses, goals, thresholds | Orçamento / Metas |
| Vehicle management | CRUD da Garagem, status, visita, contato | Garagem |
| Scoring | Rating + decision score | ratingEngine, decisionScore |
| Financing | Bancos, Price, CET, tarifas | calculations, Cenários |
| TCO and risk | Posse, equity, saúde, risco de KM | ownershipProjection, healthClassifier |
| Comparison | Lado a lado e ranking | Dashboard |
| Backup | Export/import JSON | DataBackup |
| Market consume | Importar oportunidades publicadas | Cliente Hunter (só local) |

### 4.2 Automotive Data Platform

| Domínio | Intenção | Fonte hoje |
|--------|--------|----------------|
| Acquisition | Search/detail da Webmotors | [Hunter no `carscope-data`](https://github.com/o-eduardo/carscope-data) |
| Orchestration | Schedule, retry, metadados da run | Dagster no `carscope-data` (L0 vazio; assets Planned) |
| Medallion storage | Bronze raw, silver normalized, gold products | Planned no `carscope-data` |
| Quality | Testes, dedup, health da search | Testes do Hunter Implemented; Soda/dbt Planned |
| History | Snapshots de listing vs agregados de mercado | Só reports datados |
| Vehicle configuration identity | Trims comparáveis sem SKU | Missing (`versao` string + listingId) |
| Market Intelligence products | Séries de preço/volume para o SPA | Missing |
| Publish | Contrato para o app | import-bundle em :8765 até o Gold existir |

### 4.3 Automotive Market Intelligence (AMI)

Domínio novo. Consumido pelo SPA; calculado no gold da ADP. Distinto do scoring da garagem e do history de um único listing.

| O produto **pode** responder (descriptive) | O produto **não** responde (ainda) |
|--------------------------------------------|-------------------------------------|
| Como listed prices da config X se moveram na janela observada? | Por quanto este VIN vendeu? |
| O median listed deste **segment** subiu ou caiu vs o período anterior? | Este carro vai valorizar? |
| Como a distribution listed da config A compara com a B? | EVs *causaram* queda de ICE? |
| Como medians listed combustion / hybrid / BEV diferem **neste sample**? | Índice oficial nacional de mercado |

---

## 5. Requisitos funcionais

### Application Platform

| ID | Requisito | Prioridade | Phase |
|----|-------------|----------|-------|
| FR-AP-01 | Buyer completa J1–J5 sem o Car Hunter rodando | Must | 1 |
| FR-AP-02 | Preservar abas e engines existentes salvo mudança de BR aprovada | Must | 1 |
| FR-AP-03 | Persistir workspace localmente (padrão) | Must | 1 |
| FR-AP-04 | Optional remote persistence do mesmo shape de workspace | Must | 1 |
| FR-AP-05 | Se contas estiverem no escopo: sign-up/sign-in; dados isolados por usuário | Must* | 1 |
| FR-AP-06 | Export/import JSON backup (v3 existente) | Must | 1 |
| FR-AP-07 | Rating persistido no save; flags inelegíveis bloqueiam | Must | 1 |
| FR-AP-08 | Simulação de financiamento com curvas de banco documentadas e CET | Must | 1 |
| FR-AP-09 | TCO, equity negativo, saúde vs thresholds configuráveis | Must | 1 |
| FR-AP-10 | Ranking de decisão com presets | Must | 1 |
| FR-AP-11 | Importar bundle de oportunidades sem apagar a garagem | Must | 1 |
| FR-AP-12 | Consumir o **published snapshot mais recente** de mercado em produção (sem :8765) | Must | 2 |
| FR-AP-13 | Mostrar freshness do snapshot (`generatedAt`, `runId`) | Should | 2 |
| FR-AP-14 | Deep links / router | Could | 3 |
| FR-AP-15 | Recálculo de scores no servidor | Could | 3 |
| FR-AMI-01 | Seção Market Intelligence no SPA (filters + charts + n) | Must | 3 |
| FR-AMI-02 | Selecionar vehicle configuration (não SKU; listingId não é a identity primária) | Must | 3 |
| FR-AMI-03 | Controle de período (weekly / monthly) e filter de region | Must | 3 |
| FR-AMI-04 | Median, mean, P25, P75 de listed price; observation count | Must | 3 |
| FR-AMI-05 | Séries nominal e IPCA-adjusted quando existir gold de IPCA | Should | 3 |
| FR-AMI-06 | Comparar duas configurations ou configuration vs segment | Should | 3 |
| FR-AMI-07 | Caption: listed ≠ transacted; market trend ≠ valor deste veículo | Must | 3 |
| FR-AMI-08 | Consumir AMI JSON publicado (SPA não query DuckDB) | Must | 3 |
| FR-AMI-09 | Distribution de mileage e listing volume no mesmo grain | Should | 3 |
| FR-AMI-10 | Trend indicator (up / down / flat) com gate de sample size | Could | 3 |
| FR-AMI-11 | Overlay FIPE quando existir série licenciada/permitida | Could | 3+ |
| FR-AMI-12 | UI de EV-impact / causal analysis | Won’t | até research ADR |

\*FR-AP-05 é Must para o **alvo SaaS**; se identity for deferred, a Phase 1 entrega só FR-AP-01–04 e 06–11.

### Automotive Data Platform

| ID | Requisito | Prioridade | Phase |
|----|-------------|----------|-------|
| FR-ADP-01 | Reusar search, lanes, triage e builder do import-contract | Must | 2 |
| FR-ADP-02 | Persistir **JSON raw** por run e listing (Bronze no S3) | Must | 2 |
| FR-ADP-03 | Orchestration com Airflow localmente (Compose) | Must | 2 |
| FR-ADP-04 | Transformar com dbt Core no DuckDB; Parquet no S3 | Must | 2 |
| FR-ADP-05 | Dedup por listingId + fingerprint | Must | 2 |
| FR-ADP-06 | Registrar metadados de ingest: run_id, lane, timestamps, HTTP status, payload hash | Must | 2 |
| FR-ADP-07 | Estado explícito de falha de auth; sem sucesso vazio silencioso | Must | 2 |
| FR-ADP-08 | Publicar contrato gold de oportunidades + tabelas de snapshot de listing | Must | 2 |
| FR-ADP-09 | History no grain do listing como **observations append-only** | Must | 2 |
| FR-ADP-10 | Agregados de mercado (configuration e segment) | Must | 3 |
| FR-ADP-11 | Auto credential refresh | Won’t | até API oficial |
| FR-ADP-12 | Ingest always-on na cloud | Won’t | custo |
| FR-ADP-21 | Persistir payloads Bronze raw e `_ingest.json` no S3 | Must | 2 |
| FR-ADP-22 | Rodar Python/dbt/qualidade/publish downstream como jobs on-demand (Fargate no alvo híbrido) | Must | 2 |
| FR-ADP-23 | Reprocessar qualquer lote Bronze completo armazenado no S3 sem chamar a Webmotors | Must | 2 |
| FR-ADP-24 | Manter credenciais de ingest fora dos jobs de processamento | Must | 2 |
| FR-ADP-13 | Persistir `fct_listing_observation` (listing_id, config, ts, price, km, location, source, status, batch_id) | Must | 2 |
| FR-ADP-14 | `dim_vehicle_configuration`; SKU nunca como identity automotiva primária | Must | 2 |
| FR-ADP-15 | Extrair fuel/powertrain e motorization para silver (hoje Missing) | Must | 2 |
| FR-ADP-16 | Estados: historically observed / in latest batch / recently verified / no longer observed — **não inferir sold** | Must | 2 |
| FR-ADP-17 | Incremental append + backfill explícito de bronze / reports (`quality` flag) | Must | 2 |
| FR-ADP-18 | Gold weekly/monthly de price, volume, mileage, regional, segment | Must | 3 |
| FR-ADP-19 | Join IPCA para preços reais | Should | 3 |
| FR-ADP-20 | Seeds opcionais FIPE / ANFAVEA-ABVE quando o access for permitido | Could | 3+ |

---

## 6. Requisitos não funcionais

| ID | Requisito |
|----|-------------|
| NFR-COST | Custo mensal de cloud baixo; sem ingest always-on; sem RDS/Aurora; sem NAT Gateway ou MWAA no MVP; ECS Fargate on-demand permitido só para processamento downstream |
| NFR-AVAIL-APP | Aplicação usável com a ADP parada; consome o último snapshot ou nenhum |
| NFR-ISO | Workspaces de usuário não podem ser lidos por outros (quando houver contas) |
| NFR-SEC-SECRET | Tokens/cookies nunca em git, payloads S3 de listing, dados DynamoDB do app ou logs |
| NFR-PORT | Dados analíticos em formatos abertos (JSON + Parquet) no lake S3 |
| NFR-TEST | Engines de domínio continuam com unit tests; CI roda testes JS + Python |
| NFR-PERF | Load/save do workspace inteiro aceitável para dezenas de veículos; vigiar 400 KB do DynamoDB |
| NFR-OBS | Cloud: erros estruturados da Lambda/Fargate, retenção de log, budget alarm. Local: histórico de run do Airflow. Lake: `_ingest.json` / `_process.json` / `_publish.json` |
| NFR-LEGAL | Não reivindicar parceria oficial Webmotors; o Operator aceita o risco da API não oficial |
| NFR-AMI-SAMPLE | Não plotar trend line quando n estiver abaixo do mínimo documentado daquele grain |
| NFR-AMI-SCOPE | Gold AMI é coverage das hunter lanes, não census do mercado de usados no Brasil |

---

## 7. Regras de negócio (preservar salvo mudança explícita)

| ID | Regra | Autoridade |
|----|------|-----------|
| BR-01 | Saúde usa **% da sobra livre**, defaults 35 / 50 / 65 | healthClassifier.js |
| BR-02 | Metas sugeridas 20% aporte, 30% lazer | calculations.js |
| BR-03 | Pesos de rating e elegibilidade como regras rating | ratingEngine.js |
| BR-04 | IOF 3.12%; tarifas e tabelas de taxa documentadas | calculations.js |
| BR-05 | Heurística de depreciação 13/10/7/5% por faixa de idade | ownershipProjection.js |
| BR-06 | Decisão padrão 0.40 / 0.35 / 0.25 | decisionScore.js |
| BR-07 | Status de import e janela de merge de 14 dias | import contract v1 |
| BR-08 | Merge da garagem não substitui o backup do usuário | DataBackup / AppContext |
| BR-09 | Taxas BV atualmente espelham Santander (limitação documentada) | calculations.js |
| BR-10 | Market Intelligence usa **listed (ask) prices**, nunca reivindicados como transacted | este PRD |
| BR-11 | Ausência num hunt posterior ≠ sold | este PRD / [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) |
| BR-12 | Comparable set default é `vehicle_config_id`; grain mais frouxo exige UI explícita | este PRD |
| BR-13 | AMI descriptive não afirma causalidade (EV vs ICE) | este PRD |

Mudanças de regra exigem atualização versionada do `docs/regras *.md` correspondente **e** testes. Não “corrigir” números em silêncio.

---

## 8. Escopo do MVP e exclusões explícitas

### Phase 1 — Aplicação local (ativa)

**Dentro**

- Jornadas existentes J1, J2, J4, J5 com persistência local.
- README de produto, testes automatizados no CI, backup/restore.
- Import da garagem pelo operador Hunter em `:8765` até o Gold existir.

**Fora do plano ativo**

- Static hosting do SPA na nuvem.
- API remota de workspace e Cognito.
- Chamadas do browser em produção para a Webmotors.
- Parceria oficial de dados de mercado.
- Apps mobile, i18n além da UI PT-BR atual.
- Postgres como banco da aplicação, Spark, Kafka, MinIO.
- Hunt em tempo real a partir de um clique do usuário em produção.

A ADP é prioridade 1 e vive em [`carscope-data`](https://github.com/o-eduardo/carscope-data), não como fase posterior a uma URL pública.

### Phase 2 — Automotive Data Platform

Dona: `carscope-data`. A sequência é L0–L4: lake local-first, Dagster, Iceberg, dbt/publish Gold, replay e qualidade. Esta app consome o JSON publicado depois do L3.

**Fora:** orquestração hosted na cloud no primeiro incremento; ingest no Fargate; auto token refresh; multi-fonte (OLX, iCarros) salvo fase posterior; charts AMI no SPA (precisa gold series antes); MWAA; NAT Gateway.

### Phase 3 — Market Intelligence (descriptive)

**Dentro:** J7 no SPA; AMI JSON publicado; distributions weekly/monthly; n por período; IPCA-real se existir gold IPCA; comparison configuration vs segment; copy BR-10–13.

**Fora:** Produto causal de EV-impact; “seu carro vale X”; Spark/Iceberg; reivindicar coverage nacional a partir de hunter lanes.

### Phase 4 — Research (não é MVP de produto)

**Avaliar depois:** estudos de associação entre mix eletrificado e listed prices de ICE; regression / causal inference **só** com confounders e coverage documentados ([carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) §16). Spark continua fora, salvo se o volume justificar. Iceberg entra no MVP de dados.

---

## 9. Critérios de aceite das capacidades principais

### Perfil financeiro

- Dado salário 5000, despesas 2000, aporte 500, a sobra livre é calculada como em `calcSaldoBase`.
- Saúde de um cenário que custa 30% da sobra livre é **excellent** nos thresholds padrão.

### Veículo e rating

- Salvar um veículo recomputa o rating; limites de letra A/B/C/D batem com ratingEngine.
- `leilaoSinistro` / `repasse` permanecem inelegíveis.

### Financiamento e TCO

- `calculations.test.js` e `ownershipProjection.test.js` existentes continuam o contrato.
- CET é baseado em IRR, não em markup fictício (rework pós-2026-07).

### Comparação

- Dois cenários com TCO diferente produzem ranking cuja dimensão custo é inversa ao TCO/mês.
- O preset “Priorizar qualidade” muda o vencedor quando os ratings diferem o suficiente.

### Consumo de mercado

- Snapshot missing → o app carrega, garagem vazia ou só local, sem erro fatal.
- Snapshot stale → import permitido; a UI pode mostrar `generatedAt` (Phase 2).
- Import é append/update por listingId.

### Data platform (Phase 2)

- Rodar o hunt de novo escreve um prefixo bronze novo; arquivos raw anteriores permanecem.
- Testes dbt falham o passo de publish se a unicidade de listingId no silver for violada.
- Auth 401/403 → run failed, sem overwrite gold com “sucesso” vazio.
- Segundo hunt do mesmo UniqueId **insere** observation nova; não overwrite da primeira.
- Listing ausente na run N+1 fica `no_longer_observed`, não `sold`.
- Dado um prefixo Bronze completo no S3, uma run de replay reconstrói Silver/Gold sem nenhuma chamada HTTP à Webmotors.
- Reprocessar o mesmo `run_id` não duplica linhas de `fct_listing_observation` daquele `batch_id`.
- Falha no gate de qualidade mantém o `opportunities_latest.json` anterior.

### Market Intelligence (Phase 3)

- Peugeot 2008 Allure 1.6 AT 2019 com n≥ mínimo documentado mostra median listed por mês; abaixo → estado de sample insuficiente.
- Toggle nominal vs IPCA-real não muda n.
- Card de TCO da garagem e chart AMI são superfícies separadas (sem um único “valor do seu carro” a partir de listings).

---

## 10. Oportunidades futuras de produto (não MVP)

- Depreciação por modelo / API FIPE ao vivo (licenciada).
- **Penetration** EV/hybrid vs listed prices ICE como research notebook, não claim do Buyer.
- Atualização de taxas bancárias a partir de simulações reais (substituir placeholder BV).
- Checklist de visita e painel de negociação como produto de primeira classe (já existe artefato HTML).
- Multi-marketplace.
- Workspace compartilhado de família.
- Router, PWA, mobile.

Isso não deve atrasar a Phase 1.
