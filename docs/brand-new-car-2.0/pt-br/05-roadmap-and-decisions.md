# Deliverable 5 — Roadmap e decisões

**Produto:** CarScope (specs existentes: Brand New Car 2.0)  
**Companion:** [01](01-discovery-report.md) · [02](02-prd.md) · [03](03-technical-architecture.md) · [04](04-data-architecture.md) · [06](06-architecture-review.md) · [07](07-portfolio-case.md)

Esta fase **não implementa** o produto. Ela sequencia o trabalho e registra decisões.

**Review update (2026-12-21):** o roadmap de Data Engineering agora inclui S3, processamento Fargate on-demand, Terraform e replay de Bronze. A Phase 1 da aplicação permanece inalterada.

---

## Arquitetura alvo recomendada (resumo)

Um produto, quatro planos:

1. **Product runtime** — SPA React existente + SAM Lambda + blob JSON DynamoDB **por usuário**; Cognito quando identity for aprovada; SPA em host estático de baixo custo.
2. **Control plane** — Docker Compose local: Airflow + metadata Postgres. O Airflow orquestra o ingest local e dispara o Fargate.
3. **Ingest** — Hunter Python local grava Bronze imutável + `_ingest.json` no S3. Sem scrape no Fargate no MVP.
4. **Execution + lake** — Fargate on-demand roda Silver Python, dbt Core + DuckDB, qualidade e publish Gold no S3. O SPA lê o último JSON publicado.

Preservar engines financeiros JS e Hunter Python. Não adicionar Spark, Iceberg, Kafka, MinIO, MWAA, NAT Gateway ou ingest na nuvem por portfolio optics.

---

## Escopo recomendado do MVP (Phase 1)

**Dentro:** Orçamento, Garagem, Cenários, Central de Decisão, Análise, Metas; localStorage; API remota com **payload parity**; static hosting; README; testes no CI; backup v3.

**Identity:** o **alvo** SaaS é Cognito + `USER#${sub}`. O **fallback shippable** é demo público localStorage-first (produto atual) se as contas forem adiadas.

**Fora:** Airflow/dbt, Webmotors do browser em produção, RDS, hunter always-on, ingest no Fargate.

---

## Decisões de tecnologia e racional

| Tópico | Decisão | Racional |
|-------|----------|-----------|
| SPA | Manter React/Vite | O produto já funciona |
| App DB | Blob DynamoDB por usuário | Casa com `loadAll`/`saveAll`; vigiar 400 KB |
| App DB local | localStorage, não Postgres | Postgres não é usado pelo app |
| Metadata Airflow | Postgres local no Compose | Exigido pelo Airflow; não é warehouse |
| Auth | Cognito (alvo) | Authorizer do API Gateway |
| Host do SPA | Cloudflare Pages ou GitHub Pages | Evitar custo desnecessário de CDN |
| IaC do app | AWS SAM | Já presente |
| IaC de dados | Terraform | S3, ECR, ECS, IAM, logs |
| Orquestrador DE | Airflow local | Control plane barato; DAGs portáveis |
| Processamento DE | Fargate on-demand | Execução cloud sem services ociosos |
| Lake | S3 `us-east-1` | Bronze durável e replay |
| Transform | dbt Core + DuckDB in-task + Parquet | Testes, lineage, formato aberto |
| Ingest | `scripts/webmotors` local existente | Não reescrever o Hunter; não scrapear da AWS no MVP |
| Market API | JSON publicado no S3 | App independente do Compose |
| Secrets | `.env` local para Webmotors; IAM roles no Fargate | Processamento não deve carregar cookies de ingest |

---

## Roadmap de Data Engineering

A Phase 1 da aplicação ainda pode ir ao ar sem Airflow. A trilha DE abaixo é o caminho crítico de portfólio depois (ou ao lado) de um SPA utilizável.

```mermaid
flowchart LR
  P1[Phase1UsableApp]
  DE1[DE1BronzeOnS3]
  DE2[DE2LocalAirflow]
  DE3[DE3FargateDbtGold]
  DE4[DE4ReplayAndQuality]
  P3[Phase3AMI]
  P1 --> DE1 --> DE2 --> DE3 --> DE4 --> P3
```

### DE-1 — Bronze no S3 (MVP)

**Depende de:** client Hunter existente; credenciais AWS; bucket via Terraform ou bootstrap documentado.

| Trabalho | Critério de conclusão |
|------|---------------------|
| JSON raw de page/listing + `_ingest.json` | Rodar o hunt de novo escreve prefixo `run_id` novo; prefixos anteriores permanecem |
| Redação de secrets | Sem cookie/token em objetos ou logs |
| Metadata de falha de auth | 401/403 grava `ingest_status=failed`; sem publish Gold |

### DE-2 — Orquestração local (MVP)

**Depende de:** DE-1.

| Trabalho | Critério de conclusão |
|------|---------------------|
| Compose: Airflow + volume Postgres | Recriar containers mantém histórico de DAG |
| DAG de hunt | Runs manuais e agendadas enquanto o laptop está ligado |
| `catchup=False` no hunt | Um dia perdido não enfileira backlog de scrape |
| Logs estruturados | `run_id`, `http_status`, `auth_state` presentes |

### DE-3 — Processamento Fargate, dbt, Gold (MVP)

**Depende de:** contrato Bronze de DE-1; imagem ECR; task role IAM.

| Trabalho | Critério de conclusão |
|------|---------------------|
| Airflow `EcsRunTaskOperator` | Task de processamento recebe `run_id` e prefixo Bronze; exit code falha o DAG |
| Silver Python + rejects | Received vs processed vs rejected registrados em `_process.json` |
| dbt staging/int/marts + testes | Falha de unicidade bloqueia publish |
| Gold `opportunities_latest.json` | SPA consegue GET do último snapshot bem-sucedido |
| Fact de observation + dim de config | Segundo hunt insere observation nova; config id não é SKU |

### DE-4 — Replay, indicadores de qualidade, CI (gate de portfólio do MVP)

**Depende de:** DE-3.

| Trabalho | Critério de conclusão |
|------|---------------------|
| DAG `carscope_replay` | Reconstrói Silver/Gold a partir de um `run_id` Bronze armazenado **sem chamada à Webmotors** |
| Replay idempotente | O mesmo lote não duplica linhas de observation |
| Quality report | Rejection rate, duplicate rate, freshness, duration, success/fail |
| Replay de fixture no CI | Fixture Bronze sanitizada reconstrói Gold no CI sem rede para a Webmotors |
| Terraform + pin de imagem | Task definition usa git SHA; lake/IAM/ECR declarados como código |

**O MVP DE está pronto** quando os critérios DE-1–DE-4 passam, inclusive uma demonstração documentada de replay.

### Capacidades avançadas de portfólio (depois do MVP)

| Capacidade | Quando se justifica |
|------------|----------------|
| Marts AMI + SPA J7 | Existem vários lotes de observation |
| Preços reais IPCA | Seed público disponível |
| Athena + Glue Catalog | Operator precisa de SQL sobre Parquet sem CLI DuckDB |
| Great Expectations | Contratos dbt + Python deixam um gap real |
| Iceberg | Writers concorrentes ou time-travel tornam-se reais |
| Orquestração hosted na cloud | Control plane do laptop deixa de ser aceitável |
| Ingest no Fargate | ToS, auth, bloqueio de IP, credenciais e ops validados |
| Fontes extras de listing | Webmotors insuficiente ou bloqueada |
| Spark | Volume **medido**, não antecipado |

---

## Fases de produto (intenção inalterada)

### Phase 1 — MVP de produto utilizável

**Objetivo:** um estranho consegue planejar uma compra numa URL pública sem o processo Hunter.

Higiene, git/CI, freeze dos engines, parity da Lambda, hosting, Cognito opcional. A plataforma de dados **não** é exigida nesta fase.

### Phase 2 — Automotive Data Platform

Equivale a DE-1 até DE-4: snapshot publicado, hunt local, Bronze no S3, Gold Fargate/dbt, observations, identity de configuration, replay.

**Riscos:** bloqueio/ToS Webmotors; expiração de cookie; drift de rating duplo; overbuilding Airflow antes do Bronze existir; custo de request S3 por objetos minúsculos; downtime do scheduler no laptop.

### Phase 3 — Market Intelligence (descriptive)

Séries J7 com n-gate, IPCA opcional, sem claims de transaction ou causais.

### Phase 4 — Research (opcional)

Estudos de associação, fontes extras, FIPE licenciada — não UI causal para Buyer.

---

## Dependências

```mermaid
flowchart TB
  engines[JSEnginesAndTests]
  host[StaticHosting]
  bronze[BronzeOnS3]
  airflow[LocalAirflow]
  fargate[FargateDbtGold]
  replay[BronzeReplay]
  spaM[SPAMarketGET]
  ami[AMISeriesJSON]
  engines --> host
  bronze --> airflow --> fargate --> replay --> spaM
  replay --> ami
  host --> spaM
```

- Publish da Phase 2 **não** depende de Cognito.
- Cognito **não** depende de Airflow.
- Replay depende de contratos Bronze, não de um Hunter vivo.
- Processamento Fargate depende de Bronze no S3; não depende da disponibilidade da Webmotors.

---

## Prioridades (ordem pronta para implementação)

1. Git + README de produto + CI nos testes existentes.
2. Corrigir defaults da Lambda / remote parity (defeito).
3. Deploy do SPA (localStorage) — **primeiro produto público utilizável**.
4. Isolamento Cognito **ou** adiar explicitamente (aprovação Q1).
5. Writer Bronze para S3 (ainda sem Airflow).
6. Compose + DAG de hunt no Airflow.
7. Publish Gold Fargate/dbt + GET no SPA.
8. `fct_listing_observation` + `dim_vehicle_configuration`.
9. DAG de replay + quality report + replay de fixture no CI.
10. Gold AMI + SPA J7 (Phase 3).
11. Só então: research opcional e orquestração hosted na cloud.

---

## ADR candidates

São **candidatos** a escrever como `docs/adr/NNNN.md` quando a implementação começar. Não são ADRs aprovados até assinatura.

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
