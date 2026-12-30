# Auditoria da documentação para engenharia de backlog

**Data:** 2026-12-29 (America/Sao_Paulo)  
**Escopo:** inspecionar os artefatos existentes do CarScope antes de definir o framework de backlog.  
**Fora de escopo:** GitHub Issues, código de aplicação, redesenho de arquitetura.

A discovery continua um snapshot inspect-first datado de 2026-12-21. Esta auditoria registra o repositório como existe em 2026-12-29.

Original em inglês: [`../00-documentation-audit.md`](../00-documentation-audit.md). Em divergência, prevalece o original.

---

## 1. Inventário de artefatos

### 1.1 Conjunto autoritativo de produto e arquitetura

| Artefato | Local | Propósito |
|----------|----------|---------|
| Índice das specs | [`docs/brand-new-car-2.0/README.md`](../../brand-new-car-2.0/README.md) | Nomeia os sete entregáveis e o rename para CarScope |
| Discovery report | [`docs/brand-new-car-2.0/01-discovery-report.md`](../../brand-new-car-2.0/01-discovery-report.md) | Snapshot AS-IS de 2026-12-21. Os fatos não foram reescritos depois das reviews |
| PRD | [`docs/brand-new-car-2.0/02-prd.md`](../../brand-new-car-2.0/02-prd.md) | Jornadas, FR/NFR/BR, escopo de fase, aceite de capacidade |
| Arquitetura técnica | [`docs/brand-new-car-2.0/03-technical-architecture.md`](../../brand-new-car-2.0/03-technical-architecture.md) | Runtime alvo, IAM, custo, CI, segurança |
| Arquitetura de dados | [`docs/brand-new-car-2.0/04-data-architecture.md`](../../brand-new-car-2.0/04-data-architecture.md) | Layout do lake, contratos, qualidade, identidade, replay |
| Roadmap e decisões | [`docs/brand-new-car-2.0/05-roadmap-and-decisions.md`](../../brand-new-car-2.0/05-roadmap-and-decisions.md) | Sequência, candidatos a ADR, Q1–Q12, packs de issue A–O |
| Review de arquitetura | [`docs/brand-new-car-2.0/06-architecture-review.md`](../../brand-new-car-2.0/06-architecture-review.md) | Decisões híbridas de ingest/processamento que atualizaram 02–05 e 07 |
| Case de portfólio | [`docs/brand-new-car-2.0/07-portfolio-case.md`](../../brand-new-car-2.0/07-portfolio-case.md) | Narrativa de entrevista e evidência de demo |
| Espelhos em português | [`docs/brand-new-car-2.0/pt-br/`](../../brand-new-car-2.0/pt-br/README.md) | Tradução. O inglês vence em divergência |

### 1.2 Documentos de apoio de produto e engenharia

| Artefato | Local | Propósito |
|----------|----------|---------|
| Índice de docs | [`docs/README.md`](../../README.md) | Linguagem de status: Implemented / Planned / Proposed |
| README do produto | [`README.md`](../../../README.md) | Runtime atual vs plataforma planejada |
| Setup | [`docs/development/setup.md`](../../development/setup.md) | Comandos locais do app e do Hunter |
| Overview de DE | [`docs/data-engineering/overview.md`](../../data-engineering/overview.md) | Resumo curto do fluxo alvo |
| Overview de portfólio | [`docs/portfolio/README.md`](../../portfolio/README.md) | Linha honesta de implementado vs planejado |
| Convenções de ADR | [`docs/adr/README.md`](../../adr/README.md) | Arquivos de ADR não são aceitos até serem escritos e assinados |
| Template de ADR | [`docs/adr/0000-template.md`](../../adr/0000-template.md) | Só o template vazio |
| Contrato de import | [`docs/car-hunter-import-contract.md`](../../car-hunter-import-contract.md) | App ↔ Hunter `schemaVersion: 1` |
| Regras de financiamento | [`docs/regras simulador financiamento.md`](../../regras%20simulador%20financiamento.md) | Fonte de BR de financiamento |
| Regras de rating | [`docs/regras rating veiculos.md`](../../regras%20rating%20veiculos.md) | Fonte de BR de rating |
| Filtros do Hunter | [`docs/webmotors-api-filtros.md`](../../webmotors-api-filtros.md) | Comportamento da busca não oficial |
| Lanes do Hunter | [`docs/webmotors-car-hunter-lanes.md`](../../webmotors-car-hunter-lanes.md) | Notas do catálogo de lanes |
| Contributing | [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) | Regras de branch, commit, segredo e docs |
| CI | [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) | lint/test/build `web` e testes unitários do Hunter |
| Templates de issue | [`.github/ISSUE_TEMPLATE/`](../../../.github/ISSUE_TEMPLATE/) | Templates humanos rasos; não prontos para IA |
| Placeholders | [`orchestration/`](../../../orchestration/README.md), [`processing/`](../../../processing/README.md), [`analytics/dbt/`](../../../analytics/dbt/README.md), [`infra/terraform/`](../../../infra/terraform/README.md) | Lares planejados; sem implementação |

### 1.3 Notas de trabalho que não são fonte da verdade

Estes arquivos continuam em `docs/` e podem contradizer o conjunto 2.0. Autores de backlog não devem tratá-los como requisitos atuais:

- [`docs/implementation_plan.md`](../../implementation_plan.md) — plano inicial de scaffolding da SPA; a discovery já o marca como obsoleto
- [`docs/prd-plano-acao.md`](../../prd-plano-acao.md), [`docs/prd-rating-veiculos.md`](../../prd-rating-veiculos.md)
- [`docs/feature-analise-inteligente-compra-veiculos.md`](../../feature-analise-inteligente-compra-veiculos.md)
- [`docs/avaliacao-motor-decisao-2026-07.md`](../../avaliacao-motor-decisao-2026-07.md)
- [`docs/criticas-tela-dashboard.md`](../../criticas-tela-dashboard.md), [`docs/critica-metas-aporte-limites.md`](../../critica-metas-aporte-limites.md)
- [`docs/ideias-novas-graficos.md`](../../ideias-novas-graficos.md), [`docs/proposta-reformulacao.md`](../../proposta-reformulacao.md)
- [`infra/README.md`](../../../infra/README.md) — ainda descreve deploy de frontend S3/CloudFront e omite `veiculos` da tabela de payload do DynamoDB

---

## 2. Mapa de fonte da verdade

| Assunto | Fonte autoritativa | Notas |
|---------|----------------------|-------|
| Intenção de produto, jornadas, IDs FR/NFR/BR | PRD `02` | Escolhas de tecnologia são restringidas por `03`, não pelo PRD |
| Runtime da aplicação, auth, hosting, IAM, custo, CI | Arquitetura técnica `03` | Cognito é o alvo SaaS; identidade adiada continua um MVP permitido |
| Lake, contratos, dono da qualidade, identidade, replay | Arquitetura de dados `04` | A SPA nunca consulta DuckDB; só o Hunter grava Bronze |
| Sequência, candidatos a ADR, perguntas do owner | Roadmap `05` | Candidatos a ADR **não** são ADRs aceitos |
| Execução híbrida | Review `06` mais as atualizações de 2026-12-21 em `02`–`05` | Ingest local, lake S3, processamento Fargate on-demand, replay de Bronze |
| Afirmações de portfólio | `07` e [`docs/portfolio/README.md`](../../portfolio/README.md) | Não descrever peças planejadas como em execução |
| Números de financiamento / rating / saúde / TCO / decisão | Engines JS e testes existentes, mais `docs/regras *.md` | PRD: não mudar números de BR sem atualização versionada da regra **e** testes |
| Import da garagem | [`docs/car-hunter-import-contract.md`](../../car-hunter-import-contract.md) | A arquitetura manda estender este contrato; não inventar um JSON paralelo |
| Fatos AS-IS de código | Discovery `01` para 2026-12-21; árvore atual para fatos posteriores | Git, CI, README e GitHub agora existem |
| Idioma | Specs em inglês | `pt-br/README.md` diz que os originais em inglês prevalecem |
| Decisões de arquitetura aceitas | `docs/adr/*.md` com Status Accepted | **Ainda não existe nenhum** |

Quando dois documentos atuais discordam, registre a contradição. Não deixe um agente de código escolher o vencedor.

---

## 3. Decisões e restrições que o backlog deve respeitar

### 3.1 Travadas ou aceitas nesta fase

- Preservar a SPA React, engines JS, Hunter local e contrato de import v1, salvo mudança de regra documentada e aprovada.
- MVP híbrido: ingest Webmotors local, Bronze no S3, Airflow/Compose local, Fargate on-demand para processamento downstream.
- Fargate não chama a Webmotors e não recebe cookies de ingest.
- Qualquer lote Bronze completo deve ser reprocessável sem nova aquisição da fonte (Q12 aceito na review).
- Processamento híbrido foi aceito na review (Q11).
- Replay é obrigatório no MVP de DE.
- A disponibilidade da SPA não depende do pipeline.
- Restrições de custo: sem NAT Gateway, MWAA, Fargate always-on, RDS/Aurora, Spark, Iceberg, Kafka, MinIO ou Secrets Manager para jobs de processamento no MVP.
- Preços listados são asks, não transações. Ausência numa hunt posterior não é venda.
- Identidade automotiva é `vehicle_config_id`, não SKU e não listingId como grão de mercado.
- Q5 (inicializar git) e Q6 (portfólio público, sem samples/segredos/PII) já foram executados no repositório, embora `05` ainda os liste como perguntas abertas.

### 3.2 Defaults da spec que não são ADRs assinados

`05` lista ADR-001 a ADR-023 como **candidatos**. `docs/adr/README.md` diz que eles não são aceitos até um arquivo ser escrito e assinado. Não existem arquivos de ADR.

Implicação para o backlog: uma issue de implementação pode citar o **default da spec** como restrição. Não pode tratar o candidato como ADR assinado. Se a issue mudaria um default candidato, ela fica `BLOCKED` até uma issue de ADR ser aceita.

### 3.3 Perguntas do owner ainda abertas

| ID | Pergunta | Default da spec se não respondida | Efeito no backlog |
|----|----------|----------------------------|----------------|
| Q1 | Modelo de usuário da Phase 1 | Alvo Cognito; MVP shippable em localStorage | Issues de identidade ficam bloqueadas até Q1 ser respondida. Hosting da SPA pode seguir em localStorage |
| Q2 | Legalidade Webmotors | Seguir localmente com aviso de não oficial | Issues de ingest ADP devem carregar NFR-LEGAL; não podem afirmar acesso oficial |
| Q3 | Host do frontend | Pages (Cloudflare **ou** GitHub) | Uma issue de hosting deve nomear um host, ou ficar bloqueada |
| Q4 | Modelo de persistência | Blob JSON por usuário | Trabalho de modelo de entidade fica fora do MVP, salvo medição de 400 KB |
| Q7 | Curva de taxa BV | Manter espelho Santander | Não “corrigir” taxas BV em issues de implementação |
| Q8 | Overlay FIPE | Pular até o acesso ser explícito | FR-AMI-11 fica fora das issues de MVP |
| Q9 | Timing de AMI | Entregar Phase 3 descritiva com n-gate | Issues de AMI ainda precisam de um mínimo de n documentado |
| Q10 | UI de impacto EV | Só notebook | Não criar issues de UI Buyer para claims causais |

Q11 e Q12 estão aceitas. Não estão abertas.

---

## 4. Lacunas de documentação

Estas lacunas são decisões faltando ou contratos mensuráveis faltando. Não são convite para inventar respostas numa issue.

| Lacuna | Por que importa para o backlog |
|-----|----------------------------|
| Sem arquivos de ADR aceitos | Agentes de código não podem tratar ADR-001–023 como assinados |
| Q1 sem resposta | FR-AP-05 e Pack D não podem ficar READY |
| Q3 nomeia dois hosts | Pack C não pode ficar READY até um host ser escolhido |
| Mínimo de n de AMI está “documentado” mas nunca numerado | Issues FR-AMI-04 / NFR-AMI-SAMPLE não podem ficar READY |
| Regras de extração de combustível/motor estão “Missing today”, só com normalização ilustrativa | Implementar `vehicle_config_id` precisa de mapeamento escrito ou de um spike |
| Seed do mapa de powertrain é nomeado, não especificado | Mesmo risco de identidade (R13) |
| Mapa de segmento para comparação AMI “Could” não está documentado | Modo segmento de FR-AMI-06 precisa de decisão ou fica fora da primeira fatia AMI |
| Dono do Silver: parse Python vs dbt é “either split is acceptable” | A primeira issue de processamento deve registrar a divisão escolhida |
| Primeiro incremento Fargate: imagem combinada vs tarefas Silver → dbt → publish é opcional | Issues de orquestração devem registrar o incremento escolhido |
| Nomes exatos de bucket S3 indefinidos | Issues devem usar parâmetros, não inventar nomes de produção como requisito |
| Gold publicado public-read vs frente pelo host da SPA indefinido | Issues de consumo da SPA precisam de um caminho de consumo |
| Se fixtures sanitizadas podem ser commitadas é pergunta aberta não bloqueante em `05` | Replay no CI e testes de parser precisam de política de fixture antes dessas issues ficarem READY |
| `_process.json` é exigido pela arquitetura, mas o layout S3 de `04` §3 lista `_ingest.json`, `_publish.json` e reports de qualidade, não `_process.json` | Issues de processamento ainda devem emitir `_process.json` conforme `03` §3.8 e `04` §6 |
| Processamento combinado vs tarefas split, e Scenario 1 local vs Scenario 2 Fargate | Trabalho inicial de parser pode rodar local; o caminho de portfólio ainda exige pelo menos uma execução Fargate. Issues devem dizer qual runtime comprovam |
| Templates atuais de issue no GitHub são rasos demais para execução por IA | Issues futuras devem usar o template de backlog, não só os YAML atuais |
| Pack A em `05` está parcialmente feito (git, README, CI) | A criação do backlog não deve reabrir trabalho de fundação já concluído como se faltasse |

---

## 5. Contradições e ambiguidades

| Tópico | Conflito | Tratamento no backlog |
|-------|----------|------------------|
| Git / CI / README | Discovery `01` e portfólio `07` ainda dizem que a árvore não tem git nem CI. O repo agora tem os dois | Tratar `01` como snapshot datado. README e CI atuais são Implemented |
| Status de capacidade | `03`/`06`/`07` marcam S3, Fargate, ECR, Terraform como **Proposed**. `docs/data-engineering/overview.md` e placeholders marcam a plataforma como **Planned**. `05` trata Fargate híbrido como o caminho DE aceito | Para o backlog, Fargate híbrido é a premissa de implementação. Linguagem de status em docs novos deve dizer Planned até o código existir. Não reabrir Q11 |
| Thresholds de saúde | Frontend `35/50/65`. Defaults da Lambda `50/65/80`. `infra/README.md` omite `veiculos` | Issues de paridade remota devem usar PRD/BR-01 e `03` §2.4, não os defaults da Lambda |
| Merge da Lambda | `03` exige replace do payload normalizado. O handler ainda faz shallow-merge `{ ...DEFAULT_DATA, ...payload }` | Mesmo defeito do Pack B |
| Hosting do frontend | `03` recomenda Pages. `infra/README.md` ainda descreve S3 + CloudFront | Issues de hosting seguem `03` depois que Q3 nomear o host |
| Tabela de ano do rating na discovery | A discovery nota `pontuarAno` vs docs mais antigos | Issues de rating seguem `ratingEngine.js` e testes atuais, salvo mudança de BR aprovada |
| Duas implementações de rating | JS canônico pelo candidato ADR-004; existe espelho Python | Não deixar uma issue do Hunter mudar o rating JS em silêncio |
| Fonte de import | O app atual importa FastAPI `:8765`. O alvo da Phase 2 é JSON Gold publicado | Issues da Phase 1 mantêm o contrato local. Issues da Phase 2 não devem exigir `:8765` em produção |
| Colunas Silver de `04` são “illustrative” | Combustível/powertrain/motorização são exigidos por FR-ADP-15, mas a extração não está especificada | Issues de identidade precisam de spike ou mapeamento escrito primeiro |
| Unicidade de observação | `04` §5.3 diz `(listing_id, observed_at, batch_id)`; o texto de replay também chaveia trabalho por `run_id` + `payload_hash` | Issues devem declarar os dois grãos explicitamente |
| Próximos passos do roadmap | `05` ainda diz para não abrir issues até o git existir, e lista Pack A como trabalho futuro | O git existe. O restante do Pack A deve ser auditado contra a árvore atual antes de novas issues |

---

## 6. Requisitos ainda não traduzidos em trabalho de implementação

A árvore atual implementa a SPA pessoal, Hunter local, contrato de import, API SAM pessoal opcional, testes unitários, git, CI e docs de produto.

Ainda não implementado em relação às specs:

**Application Platform**

- Paridade de payload da Lambda (`veiculos`, `valorEntradaDisponivel`, thresholds 35/50/65, semântica de escrita mais segura)
- Endurecimento de CORS
- Hosting estático da SPA
- Isolamento Cognito opcional (Q1)
- Consumir o último snapshot de mercado publicado (Phase 2)
- UI de Market Intelligence (Phase 3)
- Router / deep links (Could)

**Automotive Data Platform**

- Writer Bronze para S3 + `_ingest.json`
- Fixtures sanitizadas
- Docker Compose + Airflow local
- Terraform para lake, ECR, ECS, IAM, logs, budget
- Python Silver, dbt Core, DuckDB, gates de qualidade, publish Gold
- `fct_listing_observation`, `dim_vehicle_configuration`, estados de observação
- DAG de replay e replay de fixture no CI
- GET da SPA em `opportunities_latest.json`

**Transversal**

- Arquivos de ADR aceitos
- Runbooks do Operator
- Alarme de budget e retenção de log

Os packs A–O do roadmap são um esboço de sequência, não issues prontas para implementação. O Pack A está parcialmente completo. Os packs devem ser reescritos no template de issue antes da execução.

---

## 7. Dependências entre capacidades e fundações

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

Regras práticas de dependência:

- Hosting da Phase 1 não espera Airflow.
- Cognito não espera Airflow.
- Processamento Fargate depende de um contrato Bronze e de storage legível. Não depende de um Hunter ao vivo.
- Replay depende de prefixos Bronze completos, não da Webmotors.
- Consumo Gold da SPA depende de um contrato publicado, não de Cognito.
- AMI depende de histórico de observações e identidade de configuração.
- Replay de fixture no CI depende de política de fixture e de um caminho parser/Silver.

Fundações compartilhadas de que muitas issues vão precisar: convenções do repositório, tratamento de segredo, contrato `_ingest.json`, layout de prefixo S3, escolha de imagem/runtime e comportamento do gate de qualidade.

---

## 8. Implicações para a criação do backlog

1. Escreva issues contra `02`–`07` em inglês, código atual e ADRs aceitos. Não escreva issues a partir de notas obsoletas nem de fatos da discovery que o repo já superou. Títulos e corpos das issues em si são escritos em pt-BR para revisão humana.
2. Não marque uma issue READY se ela depende de Q1, de um host Pages sem nome, de um n-gate de AMI sem número, de mapeamento combustível/motor não especificado, ou de mudança não assinada em candidato a ADR.
3. Registre defaults da spec como restrições quando a issue os adotar. Não finja que esses defaults são ADRs assinados.
4. Fatie o trabalho híbrido da plataforma de dados por contrato: Bronze, Silver, dbt/qualidade, publish, replay, consume. Mantenha cada fatia verificável de forma independente com fixtures.
5. Mantenha credenciais de ingest, chamadas Webmotors e processamento Fargate em issues diferentes, salvo se a issue for uma demo ponta a ponta explícita do Operator depois que os contratos existirem.
6. Os templates YAML atuais de issue no GitHub são insuficientes para execução por IA. A próxima fase deve adotar o template de backlog. Esta fase não altera esses templates.
7. Não crie GitHub Issues até este framework ser aceito.
