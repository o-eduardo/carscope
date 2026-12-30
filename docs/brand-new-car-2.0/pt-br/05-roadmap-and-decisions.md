# Deliverable 5 — Roadmap e decisões

**Produto:** CarScope (specs existentes: Brand New Car 2.0)  
**Companion:** [01](01-discovery-report.md) · [02](02-prd.md) · [03](03-technical-architecture.md) · [carscope-data 04](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/04-data-architecture.md) · [carscope-data 06](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/06-architecture-review.md) · [carscope-data 07](https://github.com/o-eduardo/carscope-data/blob/main/docs/brand-new-car-2.0/07-portfolio-case.md)

Esta fase **não implementa** o produto. Ela sequencia o trabalho e registra decisões.

**Review update (2026-12-21):** o roadmap de Data Engineering agora inclui S3, processamento Fargate on-demand, Terraform e replay de Bronze. A Phase 1 da aplicação permanece inalterada.

**Atualização da separação (2026-12-30):** a ADP foi para [`carscope-data`](https://github.com/o-eduardo/carscope-data) e agora é prioridade 1. DE-1…DE-4 são substituídos lá por L0–L4 (local-first, Dagster, Iceberg, Soda). Hosting, Cognito e API remota desta app ficam fora do plano ativo. Iceberg entra no MVP de dados. Spark e Kafka continuam fora.

---

## Arquitetura alvo recomendada (resumo)

Um produto, quatro planos:

1. **Product runtime** — SPA React existente com persistência local. SAM Lambda + DynamoDB congelados continuam opcionais e locais. Hosting, Cognito e API remota ficam fora do plano ativo.
2. **Control plane** — dono: `carscope-data`. Compose local + Dagster. Airflow não é o orquestrador de dados.
3. **Ingest** — Hunter Python local no `carscope-data` grava Bronze em `LAKE_ROOT`. Sem scrape na nuvem no MVP.
4. **Execution + lake** — Silver Python local, Iceberg, dbt Core + DuckDB, qualidade e publish Gold. A SPA depois lê o último JSON publicado por sync local.

Preservar engines financeiros JS. O Hunter Python vive no repo de dados. Não adicionar Spark, Kafka, Snowflake, MWAA ou NAT Gateway. Iceberg entra no MVP de dados.

---

## Escopo recomendado do MVP (Phase 1)

**Dentro:** Orçamento, Garagem, Cenários, Central de Decisão, Análise, Metas; localStorage; README; testes no CI; backup v3; import do Hunter `:8765` até o Gold existir.

**Fora do plano ativo:** static hosting, Cognito, API remota, Webmotors do browser em produção, RDS, hunter always-on.

ADP / L0–L4 é prioridade 1 e vive no `carscope-data`.

---

## Decisões de tecnologia e racional

| Tópico | Decisão | Racional |
|-------|----------|-----------|
| SPA | Manter React/Vite | O produto já funciona |
| App DB | Blob DynamoDB por usuário | Casa com `loadAll`/`saveAll`; vigiar 400 KB |
| App DB local | localStorage, não Postgres | Postgres não é usado pelo app |
| Auth | Cognito adiado | Fora do plano ativo |
| Host do SPA | Hosting adiado | Fora do plano ativo |
| IaC do app | AWS SAM congelado | API pessoal opcional; só local |
| IaC de dados | Terraform depois | Migração AWS vem depois do local-first |
| Orquestrador DE | Dagster no `carscope-data` | Substitui Airflow |
| Processamento DE | Python / dbt / DuckDB locais | Local-first; Fargate não é o primeiro incremento |
| Lake | `LAKE_ROOT` espelhando prefixos S3 | Local agora; S3 depois sem mudar o layout |
| Transform | dbt Core + DuckDB + Iceberg | Iceberg entra no MVP de dados |
| Ingest | Hunter no `carscope-data` | Não reescrever o Hunter; não scrapear da AWS no MVP |
| Market API | JSON Gold publicado | App independente do Compose depois do L3 |
| Secrets | `.env` local para Webmotors | Processamento não deve carregar cookies de ingest |

---

## Roadmap de Data Engineering

A ADP é prioridade 1. DE-1…DE-4 são substituídos por L0–L4 no [`carscope-data`](https://github.com/o-eduardo/carscope-data). Esta app não implementa o lake.

```mermaid
flowchart LR
  L0[L0Foundation]
  L1[L1Bronze]
  L2[L2SilverIceberg]
  L3[L3DbtGold]
  L4[L4ReplayQuality]
  P3[Phase3AMI]
  L0 --> L1 --> L2 --> L3 --> L4 --> P3
```

| Incremento | Dono | Status |
|-----------|-------|--------|
| L0 fundação, `LAKE_ROOT`, Dagster vazio, Compose, fixtures sintéticas | `carscope-data` | Implemented no repo de dados depois do L0 |
| L1 Bronze + `_ingest.json` + Soda | `carscope-data` | Planned |
| L2 Silver Iceberg + catálogo local | `carscope-data` | Planned |
| L3 dbt, SCD2, publish `opportunities_latest.json` | `carscope-data` | Planned |
| L4 replay, Elementary, SLOs, relatório de qualidade | `carscope-data` | Planned |
| Consume da SPA no Gold publicado | esta app | Planned depois do L3; até lá o import continua em `:8765` |

Até o Gold existir, o import da garagem continua pelo bundle do Hunter em `:8765`. Rating JS×Python permanece sinalizado até o Gold publicar o rating.

### Capacidades avançadas de portfólio (depois do MVP de dados)

| Capacidade | Quando se justifica |
|------------|----------------|
| Marts AMI + SPA J7 | Existem vários lotes de observation |
| Preços reais IPCA | Seed público disponível |
| Migração S3 / AWS | O lake local-first deixa de bastar |
| Fontes extras de listing | Webmotors insuficiente ou bloqueada |
| Spark | Volume **medido**, não antecipado |

---

## Fases de produto

### Phase 1 — Aplicação local

**Objetivo:** o comprador completa a jornada principal na máquina do autor. Hosting, Cognito e API remota ficam fora do plano ativo.

Higiene, git/CI, freeze dos engines, persistência local. A ADP já é prioridade 1 no `carscope-data`.

### Phase 2 — Automotive Data Platform

Equivale a L0–L4 no `carscope-data`: lake local, Dagster, Iceberg, dbt/publish Gold, observations, identity de configuration, replay.

**Riscos:** bloqueio/ToS Webmotors; expiração de cookie; drift de rating duplo; overbuilding de orquestração antes do Bronze existir; downtime do scheduler no laptop.

### Phase 3 — Market Intelligence (descriptive)

Séries J7 com n-gate, IPCA opcional, sem claims de transaction ou causais.

### Phase 4 — Research (opcional)

Estudos de associação, fontes extras, FIPE licenciada — não UI causal para Buyer.

---

## Dependências

```mermaid
flowchart TB
  engines[JSEnginesAndTests]
  l0[L0Foundation]
  bronze[L1Bronze]
  silver[L2SilverIceberg]
  gold[L3DbtGold]
  replay[L4Replay]
  spaM[SPAMarketGET]
  ami[AMISeriesJSON]
  engines --> spaM
  l0 --> bronze --> silver --> gold --> replay --> spaM
  replay --> ami
```

- Publish Gold **não** depende de Cognito nem de hosting.
- Replay depende de contratos Bronze, não de um Hunter vivo.
- Processamento local depende de Bronze em `LAKE_ROOT`; não depende da disponibilidade da Webmotors.

---

## Prioridades (ordem pronta para implementação)

1. L0–L4 no `carscope-data` (ADP primeiro).
2. Manter esta app local: README, CI `web`, engines, import `:8765` até o Gold existir.
3. Depois do L3: consume da SPA no JSON Gold publicado.
4. Gold AMI + SPA J7 (Phase 3).
5. Hosting, Cognito e API remota ficam fora do plano ativo.
6. Só então: research opcional e migração AWS.

---

## ADR candidates

São **candidatos** a escrever como `docs/adr/NNNN.md` quando a implementação começar. Não são ADRs aprovados até assinatura. Os ADRs de dados aceitos em 2026-12-30 vivem no [`carscope-data`](https://github.com/o-eduardo/carscope-data/tree/main/docs/adr).

| ID | Título | Recomendação padrão | Alternativas |
|----|--------|------------------------|--------------|
| ADR-001 | Blob JSON DynamoDB por usuário vs entidades single-table | Blob até 400 KB ou necessidade de query | Itens por entidade |
| ADR-002 | Cognito vs API key vs local-only | Cognito para multi-user; local-only é MVP válido | API key; local-only |
| ADR-003 | Hosting do SPA Pages vs S3+CloudFront | Pages | S3+CloudFront |
| ADR-004 | Fonte da verdade do rating JS vs Python | Engines JS canônicos; Python deve bater com os testes | Biblioteca compartilhada |
| ADR-005 | Local do ingest Webmotors não oficial | **Só Hunter local no MVP**; ingest Fargate depois só após gate legal/ops | Scrape no Fargate agora |
| ADR-006 | Consumo de mercado via JSON estático vs Lambda | GET estático/S3 | Proxy Lambda |
| ADR-007 | Sem Postgres no runtime da aplicação | Confirmado; Postgres permitido só para metadata do Airflow | Postgres do app |
| ADR-008 | Airflow local vs orquestrador cloud | Compose local no MVP | MWAA; Airflow no ECS; Step Functions |
| ADR-009 | Extensão do contrato Gold v1 vs API nova | Estender import-bundle | API nova |
| ADR-010 | Secrets Manager vs `.env` local | `.env` para Webmotors; IAM roles no Fargate | Secrets Manager |
| ADR-011 | Store histórico: observations append-only vs linha latest-state | `fct_listing_observation` append-only | Só latest-state |
| ADR-012 | Identity automotiva | `vehicle_config_id`; listingId para anúncios; FIPE referência opcional | SKU; FIPE como PK |
| ADR-013 | Grain de agregação | listing_id distinto por período; última observation no período | Média de todas as observations |
| ADR-014 | Listed ask vs transaction; inferência de sold | Nunca tratar ask como sold; nunca inferir sold por ausência | Inferir sold |
| ADR-015 | Consumo AMI via JSON estático vs query DuckDB no SPA | JSON estático | DuckDB-WASM |
| ADR-016 | Sistema de registro do lake | S3 Bronze/Silver/Gold | Disco do laptop |
| ADR-017 | Runtime de processamento | Fargate on-demand | dbt só local; ECS always-on; Glue/Spark |
| ADR-018 | Deploy do DuckDB | Engine efêmero in-task; Parquet durável | Arquivo DuckDB compartilhado em S3/EFS |
| ADR-019 | Rede do Fargate | Subnet pública + IP público + S3 gateway endpoint; sem NAT | Subnet privada + NAT |
| ADR-020 | Split de IaC | SAM na API do app; Terraform na plataforma de dados | Terraform em tudo agora |
| ADR-021 | EventBridge / Step Functions | Adiar até orquestração cloud | Adicionar no MVP ao lado do Airflow |
| ADR-022 | Bronze como fonte de replay vs re-scrape | Replay de qualquer lote Bronze completo no S3 sem Webmotors | Re-hunt para reconstruir Silver/Gold |
| ADR-023 | Ferramenta de qualidade | Contratos Python + testes dbt | Great Expectations no MVP |

### Esboço ADR-022 (replay)

- **Contexto:** bugs de parser e modelo são inevitáveis. Re-scrapear APIs não oficiais é frágil, limitado por rate e não reproduzível.
- **Decisão:** Bronze no S3 é input imutável. `carscope_replay` reconstrói camadas derivadas.
- **Trade-off:** storage de JSON raw; disciplina de não sobrescrever prefixos.
- **Consequência:** demo de portfólio pode bloquear egress à Webmotors e ainda republicar Gold.

### Esboço ADR-005 (local do ingest)

- **Contexto:** API não oficial, cookies, PerimeterX, ToS incerto.
- **Decisão:** ingest do MVP permanece na máquina do Operator. Processamento cloud começa no Bronze.
- **Trade-off:** SLA do hunt depende do laptop. Isso é aceito e documentado.
- **Futuro:** ingest no Fargate só depois de autorização, confiabilidade de auth, bloqueio de IP, gestão de credencial e viabilidade operacional validados. Sem renovação automática de credencial assumida.

---

## Decisões que exigem aprovação do product-owner

| ID | Pergunta | Opções | Default da spec se não respondido |
|----|----------|---------|----------------------------|
| Q1 | Usuários da Phase 1 | Multi-user público / demo público sem contas / portfólio pessoal | **Cognito como alvo, localStorage como MVP shippable** |
| Q2 | Legalidade Webmotors | Seguir local não oficial com aviso / pausar ADP até API oficial | **Seguir localmente com aviso explícito de não oficial**; sem ingest cloud no MVP |
| Q3 | Host do frontend | Cloudflare Pages / GitHub Pages / S3+CloudFront | **Pages** (CF ou GH) |
| Q4 | Modelo de persistência da Phase 1 | Blob / itens de entidade | **Blob** |
| Q5 | Inicializar git neste workspace | Sim / depois | **Sim antes de CI e issues GitHub** |
| Q6 | Repo público vs privado | Portfólio público / privado | **Portfólio público.** Não publicar `reponse.json`, samples vivos, cookies nem dados pessoais |
| Q7 | Curva de taxa BV | Manter espelho Santander / coletar cotações reais | Manter espelho até existir dado |
| Q8 | FIPE no produto | Pular / API licenciada / scrape não oficial só local | **Pular overlay até access explícito**; nunca scrape cloud |
| Q9 | AMI na Phase 3 vs esperar histórico plurianual | Entregar descriptive com n-gate / esperar | **Entregar Phase 3 descriptive** com estados de sample esparso |
| Q10 | EV-impact na UI | Nunca na UI Buyer / só notebook de research | **Só notebook** (Phase 4); BR-13 |
| Q11 | Processamento híbrido | ADP só local / Fargate híbrido / cloud completa | **Híbrido:** ingest local, S3, Fargate downstream (**aceito nesta review**) |
| Q12 | Replay de Bronze | Obrigatório / opcional depois | **Obrigatório no MVP DE** (**aceito nesta review**) |

---

## Perguntas abertas (não bloqueantes)

- Confiabilidade de longo prazo do search sem auth vs PerimeterX.
- Tamanho típico do JSON de workspace (medir antes de modelo de entidade).
- Se sanitizar e commitar **fixtures** (não samples vivos) para CI dbt.
- Nomes exatos de bucket S3 e se o Gold publicado é public-read ou servido pelo host do SPA.
- Contagem medida de objetos Bronze por hunt (dirige custo de PUT).

---

## Próximos passos (specs → trabalho pronto para implementação)

Transformar isto em issues GitHub **depois** que o git existir (Q5). Não abrir issues nesta passagem de review.

1. **Issue pack A — Foundation:** auditoria de gitignore; README de produto; workflow de CI.
2. **Issue pack B — Remote parity:** defaults da Lambda; CORS; GET/PUT incluindo `veiculos`.
3. **Issue pack C — Release SPA:** deploy Pages.
4. **Issue pack D — Identity (se Q1 = multi-user).**
5. **Issue pack E — ADR-001/004/007 escritos e aceitos.**
6. **Issue pack F — Bronze no S3:** payloads raw + `_ingest.json`; fixtures.
7. **Issue pack G — Compose:** DAG Airflow, volume Postgres, sem credenciais nas imagens.
8. **Issue pack H — Fargate + dbt:** task definition, Silver, testes, gate de publish.
9. **Issue pack I — Contract:** SPA fetch de `opportunities_latest.json`; banner de freshness.
10. **Issue pack J — History marts:** observations; dim de configuration; presence states.
11. **Issue pack K — Replay:** `carscope_replay`; replace idempotente de lote; replay de fixture no CI.
12. **Issue pack L — Terraform:** S3, ECR, ECS, IAM, logs, budget; state remoto.
13. **Issue pack M — Cost/ops:** Budget alarm; retenção de log; runbooks do Operator; disclaimer AMI.
14. **Issue pack N — AMI.**
15. **Issue pack O — Research (opcional).**

Primeiro slice de implementação após aprovações: **Pack A + B + C** (produto hosted utilizável) sem esperar o Airflow.

---

## O que esta review não fez

- Não modificou source da aplicação, infra ou configs (exceto arquivos de especificação).
- Não fez deploy, não criou issues GitHub, não inicializou git.
- Não implementou Market Intelligence, dbt ou connectors de source.
- Não moveu ingest Webmotors para Fargate.
- Não afirmou que listed prices são transactions nem que EVs causaram depreciação de ICE.
