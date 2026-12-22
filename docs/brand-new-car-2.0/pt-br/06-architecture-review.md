# Deliverable 6 — Review de arquitetura de Data Engineering

**Produto:** CarScope (specs existentes: Brand New Car 2.0)  
**Companions:** [01](01-discovery-report.md) · [02](02-prd.md) · [03](03-technical-architecture.md) · [04](04-data-architecture.md) · [05](05-roadmap-and-decisions.md) · [07](07-portfolio-case.md)  
**Data da review:** 2026-12-21  
**Escopo:** Somente documentação. Sem código, infraestrutura ou issues de implementação nesta passagem.

| Label | Significado |
|-------|-------------|
| **Confirmed** | Observado no repositório ou nos artefatos de discovery de 2026-12-21 |
| **Assumed** | Premissa de trabalho; revalidar na implementação |
| **Recommended** | Decisão que esta review pede para as specs adotarem |
| **Implemented / Planned / Proposed** | Status da capacidade em relação à árvore atual |

---

## 1. Objetivo

O CarScope deve continuar um produto utilizável de inteligência automotiva **e** tornar-se um case crível de Data Engineering. O portfólio precisa mostrar capacidade de projetar, construir, orquestrar, testar, implantar e operar pipelines — não uma lista de ferramentas.

Esta review **não reinicia a discovery**. Mantém decisões válidas de produto e modelagem e altera só o necessário para a arquitetura híbrida: ingest local + processamento na cloud.

Decisões do owner travadas nesta review:

1. **Hybrid later.** No MVP, o ingest Webmotors permanece local (Python Hunter + Airflow/Compose local) e grava Bronze **direto no S3**.
2. **Fargate só no downstream:** transformações Python, dbt Core + DuckDB, gates de qualidade, publicação Gold.
3. Ingest independente do processamento cloud via **contratos de dados** e **metadados de lote**.
4. Ingest Webmotors no Fargate é **opção futura**, condicionada a ToS/autorização, confiabilidade de auth, bloqueio de IP, credenciais e viabilidade operacional.
5. Não redesenhar em torno do acesso não oficial. Não assumir renovação automática de credencial.
6. **Qualquer lote Bronze já armazenado no S3 deve poder ser reprocessado sem consultar a Webmotors de novo.**

---

## 2. Avaliação da arquitetura atual

### 2.1 O que existe hoje (Confirmed, Implemented)

Conforme [01-discovery-report.md](01-discovery-report.md):

- SPA React 19 + Vite com engines testados de financiamento, rating, TCO, health e decisão.
- SAM + Lambda + blob JSON DynamoDB opcional para `USER#default`.
- Car Hunter local (`scripts/webmotors`) contra APIs HTTP não oficiais da Webmotors, com paginação, `delay_ms`, backoff 429, `run_id` e dedup de listing.
- Relatórios datados `results/achados-*.json`. São **snapshots de triage**, não arquivo Bronze raw.

**Missing na árvore (Confirmed):** histórico git, CI, Docker/Compose, Airflow, dbt, DuckDB, lake Parquet, lake S3, Terraform, ADRs em arquivo.

### 2.2 O que as specs 2.0 já acertaram (Confirmed nos docs, Planned)

O desenho em [03](03-technical-architecture.md) / [04](04-data-architecture.md) é um sketch local sólido:

- Seis lanes: sources → ingest → Bronze → transform → Gold → consume.
- Só o Python Hunter escreve Bronze. dbt nunca chama Webmotors. O SPA nunca abre DuckDB.
- Observations append-only; `vehicle_config_id` em vez de SKU; listed ask ≠ transaction; ausência ≠ sold.
- Gate de publish: falha de teste dbt mantém o Gold anterior.
- Disponibilidade do app não depende do pipeline.

Essas decisões permanecem.

### 2.3 O que as specs 2.0 não cobrem para um portfólio de Data Engineering

| Área | Spec atual | Gap |
|------|------------|-----|
| Execução | Todo compute da ADP no laptop | Não demonstra job cloud, versionamento de imagem ou IAM de task role |
| Storage | Disco local, `s3://` “depois” | Lake, particionamento e publicação não são de primeira classe |
| Replay | Backfill a partir de Bronze local / reports | Não está especificado como DAG que reconstrói Silver/Gold a partir do S3 com a Webmotors inacessível |
| IaC / CI | SAM no app; sem IaC da plataforma de dados | Não mostra infraestrutura implantável de pipeline |
| Custo | NFR-COST proíbe ECS por completo | Bloqueia um desenho Fargate on-demand justificado |
| Ops de orquestração | Airflow local assumido | Sleep do laptop, persistência de metadata e caminho de migração cloud estão rasos |
| Métricas de qualidade | Testes dbt listados | Indicadores, ownership por camada e reconciliação incompletos |

A postura anterior “sem ECS / sem ingest cloud” era escolha de **custo e risco legal**, não uma afirmação de que processamento cloud não tem valor de portfólio. Esta review separa: **ingest permanece local**; **processamento pode rodar no Fargate**.

---

## 3. Forças a preservar

1. Engines de produto e Hunter Python são reutilizáveis. Não reescrever para justificar infraestrutura.
2. Independência do SPA em relação a Airflow e DuckDB.
3. Acesso não oficial à Webmotors tratado como risco do Operator, não como API oficial.
4. Grain de observation, identity de configuration e regras de honestidade AMI (BR-10–13).
5. Custo como requisito de produto.
6. Airflow local é aceitável no MVP se os limites operacionais forem explícitos.

---

## 4. Fraquezas e gaps

1. **NFR-COST** proibia ECS e bloqueava o plano de execução híbrido.
2. Bronze especificado como arquivo local. Sem S3 como lake, jobs Fargate não têm input durável e o replay vira história de disco do laptop.
3. DuckDB descrito como arquivo de warehouse. Num desenho Fargate, um `.duckdb` compartilhado seria um warehouse falso: DuckDB não é banco multi-usuário.
4. Ingest e transform não estavam separados por um contrato que um job de replay consome sem credencial do Hunter.
5. Checks de qualidade listados, mas ownership entre Python, dbt e Airflow não era rígido o bastante para evitar testes duplicados.
6. Limitações do Airflow local (disponibilidade da máquina, uptime do scheduler, volume Postgres) não estavam especificadas operacionalmente.
7. EventBridge, Step Functions, Athena, Glue, Iceberg, Spark, Kafka e Great Expectations rejeitados ou adiados sem classificação orientada ao alvo híbrido.
8. Não havia review, case de portfólio ou conjunto de diagramas que um hiring reader pudesse seguir de ponta a ponta.

---

## 5. Arquitetura alvo recomendada

Um produto, **quatro planos** — não quatro microsserviços.

```mermaid
flowchart TB
  subgraph control [ControlPlane]
    Op[OperatorLaptop]
    AF[LocalAirflowCompose]
    PG[(PostgresAirflowMetadata)]
    Op --> AF
    AF --> PG
  end
  subgraph ingest [IngestPlaneLocal]
    Hunter[PythonHunter]
    AF --> Hunter
  end
  subgraph lake [StoragePlaneS3]
    Bronze[BronzeJSON]
    Silver[SilverParquet]
    Gold[GoldParquetAndJSON]
  end
  subgraph exec [ExecutionPlaneFargate]
    PyXform[PythonSilverJobs]
    Dbt[dbtDuckDB]
    DQ[QualityAndPublish]
  end
  subgraph app [ProductRuntime]
    SPA[ReactSPA]
    DDB[DynamoDBUserBlob]
  end
  Hunter --> Bronze
  AF -->|"EcsRunTask"| PyXform
  Bronze --> PyXform --> Silver
  AF --> Dbt
  Silver --> Dbt --> Gold
  Dbt --> DQ --> Gold
  SPA --> Gold
  SPA --> DDB
  AF -->|"replay run_id from S3"| PyXform
```

| Plano | Runtime | Responsabilidade | Status |
|-------|---------|------------------|--------|
| Control | Airflow local + Postgres no Compose | Agenda, retry, parâmetros, trigger ECS, metadata de run | Planned |
| Ingest | Python Hunter local | Chamar Webmotors, gravar Bronze imutável + `_ingest.json` no S3 | Planned (Hunter existe; Bronze no S3 não) |
| Execution | Tasks ECS Fargate on-demand | Transforms Python Silver, dbt-duckdb, qualidade, publish Gold | Proposed |
| Storage | S3 `us-east-1` | Bronze / Silver / Gold | Proposed |
| Product | SPA + SAM/DynamoDB opcional | Consumir último Gold publicado; guardar workspace do usuário | Parcialmente implemented |

**Mudanças recomendadas a adotar em 02–05 e 07**

1. Revisar NFR-COST: proibir ingest always-on e NAT/MWAA ociosos; **permitir ECS Fargate on-demand** para processamento downstream.
2. Tornar S3 o lake desde o primeiro incremento da ADP que sai do disco do laptop.
3. Hunter grava Bronze no S3; tasks Fargate nunca recebem cookies ou JWT da Webmotors.
4. Adicionar DAG de replay/backfill que reconstrói camadas derivadas a partir de qualquer prefixo Bronze completo.
5. Tratar DuckDB como **engine in-task**. Tabelas duráveis são Parquet no S3.
6. Manter SAM na API da aplicação. Usar Terraform nos recursos da plataforma de dados.
7. Adiar EventBridge e Step Functions até a orquestração hosted na cloud ser realmente necessária.
8. Manter Spark, Kafka, Iceberg, MWAA e NAT Gateway fora do MVP.

---

## 6. Replay de Bronze (requisito de primeira classe)

**Recommended.** Bronze é o sistema de registro do reprocessamento. Silver, Gold, arquivos DuckDB e JSON publicado são derivados.

| Regra | Spec |
|-------|------|
| Input | Qualquer prefixo Bronze completo: `_ingest.json` + payloads raw |
| Trigger | DAG de replay/backfill com `run_id` / `batch_id` / `dt` / lane |
| Proibido | Replay não pode invocar Hunter nem Webmotors |
| Credenciais | Tasks Fargate de transform não montam secrets da Webmotors |
| Idempotência | Mesmo prefixo Bronze + mesma versão de código → mesmos outputs derivados, chave `run_id` + `payload_hash` |
| Observations | Reexecutar um lote **substitui** as partições derivadas daquele lote; não duplica fatos |
| Publicação | Gold anterior permanece no ar até o novo gate de qualidade passar |
| Seletividade | Um lote, um intervalo de datas, ou “todo Bronze desde a data X” após correção de parser/modelo |
| Ingest falho | Lotes incompletos permanecem no Bronze com metadata de falha e não são tratados como input de sucesso |

Evidência de portfólio a capturar depois: gravar Bronze, ignorar Silver/Gold derivados, replay a partir do S3 com egress à Webmotors bloqueado, republicar Gold equivalente.

---

## 7. Avaliação de tecnologias

Não adicionar ferramenta por keyword de currículo.

| Tecnologia | Classificação | Problema que resolveria | Veredito |
|------------|---------------|-------------------------|----------|
| Docker / Compose | Recommended for MVP | Airflow + Hunter locais reproduzíveis | Adotar |
| Apache Airflow (local) | Recommended for MVP | Controle de DAG, retries, parâmetros de replay | Adotar |
| PostgreSQL | Recommended for MVP | Só metadata do Airflow; não é o DB do app | Adotar |
| Python | Recommended for MVP | Ingest, parse, transforms especializados | Adotar |
| Amazon S3 | Recommended for MVP | Lake durável e fonte de replay | Adotar |
| AWS IAM | Recommended for MVP | Roles least-privilege de ingest vs task vs operator | Adotar |
| ECS Fargate | Recommended for MVP | Execução downstream on-demand | Adotar |
| Amazon ECR | Recommended for MVP | Imagens de job versionadas | Adotar |
| Terraform | Recommended for MVP | IaC da plataforma de dados | Adotar |
| GitHub Actions | Recommended for MVP | CI/CD quando existir git | Adotar |
| dbt Core + dbt-duckdb + Parquet | Recommended for MVP | Models SQL, testes, lineage | Adotar |
| Pytest / dbt tests | Recommended for MVP | Qualidade de pipeline e models | Adotar |
| CloudWatch Logs | Recommended for MVP | Logs de task Fargate com retenção curta | Adotar |
| EventBridge | Later phase | Agenda cloud se o Airflow sair do laptop | Não no MVP |
| Step Functions | Later phase | Workflow cloud se o Airflow for substituído | Não no MVP; duplicaria o Airflow agora |
| Athena + Glue Catalog | Later phase | SQL do Operator sobre Parquet | Opcional depois do Gold |
| Great Expectations | Later phase | Só se contratos dbt + Python se mostrarem insuficientes | Não no MVP |
| Apache Iceberg | Later phase | Writers concorrentes, time travel, evolução de schema no table format | Não justificado no volume atual |
| AWS Glue ETL | Not justified currently | ETL gerenciado estilo Spark | DuckDB/dbt bastam |
| Apache Spark | Not justified currently | Compute distribuído | Volume não exige |
| Kafka | Not justified currently | Streaming / lag multi-consumer | Hunts são batch |
| MWAA | Not justified for MVP | Airflow gerenciado | Custo always-on; Airflow local é o control plane do MVP |
| NAT Gateway | Not justified for MVP | Egress de subnet privada | ~US$ 32,85/mês ocioso; usar tasks em subnet pública + S3 gateway endpoint |
| Secrets Manager | Not justified for MVP processing | Store de secret na cloud | Jobs Fargate não devem precisar de secrets Webmotors; US$ 0,40/secret-mês |

---

## 8. Postura de custo (us-east-1)

Preços de lista conferidos em 2026-12. **Não é promessa de US$ 0.** Não assumir elegibilidade a Free Tier. Revalidar na implementação.

| Classe | Exemplos | Cobra ocioso? |
|--------|----------|---------------|
| Always-free allowances | Algumas cotas Lambda/DynamoDB/Cognito; 4.000 transições Standard de Step Functions/mês | Sem cobrança dentro da cota |
| Time-limited free offers | Ofertas históricas de 12 meses estilo S3/API Gateway | Depois do prazo, billing por uso |
| Usage-based | Storage/requests S3, task-seconds Fargate, storage ECR, ingest CloudWatch, IPv4 público enquanto a task roda | Cobrança segue o uso |
| Idle charges | NAT Gateway, MWAA, services Fargate always-on, IPs públicos esquecidos, Secrets Manager | **Sim — evitar no MVP** |

Taxas de referência usadas em [03](03-technical-architecture.md):

- Fargate Linux x86: US$ 0,04048/vCPU-hora, US$ 0,004445/GB-hora, mínimo de 1 minuto
- IPv4 público: US$ 0,005/hora enquanto anexado
- S3 Standard: US$ 0,023/GB-mês; PUT/LIST US$ 0,005/1.000; GET US$ 0,0004/1.000
- NAT Gateway: US$ 0,045/hora + US$ 0,045/GB
- MWAA micro: US$ 0,29/hora (~US$ 212/mês)
- ECR: US$ 0,10/GB-mês
- CloudWatch Logs: US$ 0,50/GB ingest, US$ 0,03/GB-mês storage
- Secrets Manager: US$ 0,40/secret-mês

Os três cenários estão em [03](03-technical-architecture.md) §10.

---

## 9. Limitações do Airflow local (risco operacional Confirmed)

- Se o laptop dormir, o scheduler para. Hunt perdido é evento do Operator, não queda do app.
- Metadata do Airflow deve viver em volume Compose (Postgres). Recriar containers sem o volume perde histórico de run.
- Política de catchup deve ser explícita: um dia perdido não deve scrapear um backlog contra a Webmotors em silêncio.
- Airflow local é o control plane do MVP. Orquestração hosted na cloud é migração posterior que mantém os mesmos contratos de container e Bronze.

---

## 10. O que esta review altera no conjunto de specs

| Artefato | Mudança |
|----------|---------|
| [02 PRD](02-prd.md) | NFR-COST permite Fargate on-demand; adiciona Must de replay Bronze; mantém sem ingest cloud always-on |
| [03 Technical architecture](03-technical-architecture.md) | Quatro planos, Airflow→ECS, IAM, imagens, replay, cenários de custo, diagramas |
| [04 Data architecture](04-data-architecture.md) | Bronze no S3, contratos, limites do DuckDB, ownership de qualidade, replay |
| [05 Roadmap](05-roadmap-and-decisions.md) | Fases DE, critérios de conclusão, novos ADR candidates |
| [07 Portfolio case](07-portfolio-case.md) | Narrativa de entrevista e evidências |
| [01 Discovery](01-discovery-report.md) | Snapshot AS-IS inalterado; esta review é o follow-on |

A discovery permanece o registro inspect-first da árvore em 2026-12-21. Não foi reescrita.

---

## 11. Fora de escopo desta passagem

- Implementar Compose, DAGs, Terraform, CI ou jobs
- Abrir issues no GitHub
- Reescrever engines financeiros ou regras de negócio do Hunter
- Reivindicar acesso oficial Webmotors ou FIPE
- Mover ingest para Fargate
