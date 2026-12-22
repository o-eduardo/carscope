# Deliverable 7 — Definição do case de portfólio

**Produto:** CarScope  
**Companions:** [03](03-technical-architecture.md) · [04](04-data-architecture.md) · [05](05-roadmap-and-decisions.md) · [06](06-architecture-review.md)  
**Público:** entrevistas de Data Engineer / Analytics Engineer  
**Status:** Narrativa alvo. A maior parte das capacidades de plataforma abaixo está **Planned** ou **Proposed**, não implemented. Dizer isso na entrevista.

---

## 1. Case em uma frase

O CarScope transforma extracts não oficiais de anúncios de usados em data products de mercado versionados: o ingest local grava Bronze imutável no S3, jobs Fargate on-demand reconstroem Silver/Gold com dbt e DuckDB, e qualquer lote Bronze armazenado pode ser reprocessado sem chamar a fonte de novo.

---

## 2. Competências técnicas demonstradas

| Competência | Onde aparece | Status honesto hoje |
|-------------|--------------|---------------------|
| Ingestão de API, paginação, rate limit | Hunter `search_service` / `client.fetch_json` | Implemented localmente |
| Preservação de payload raw | Bronze JSON + `_ingest.json` no S3 | Planned |
| Orquestração | DAGs Airflow locais, retries, pools | Planned |
| Execução de job na cloud | ECS Fargate + pin de imagem ECR | Proposed |
| Desenho de lake | Prefixos S3, Parquet, ponteiros de publish | Proposed |
| Analytics engineering | dbt staging/int/marts, testes, docs, facts incrementais | Planned |
| Modelagem dimensional | observations, dim de config, marts AMI | Planned |
| Qualidade de dados | Checks em camadas, arquivos de reject, gate de publish | Planned |
| Reprodutibilidade | DAG de replay Bronze | Planned (obrigatório no MVP DE) |
| IaC e CI/CD | Terraform da plataforma de dados; GitHub Actions; SAM no app | Esqueleto SAM implemented; resto missing |
| Segurança / IAM | Roles separadas de ingest, operator, task e leitura pública | Proposed |
| Controle de custo | Tasks on-demand, sem NAT/MWAA, budget alarm | Proposed |
| Integração com produto | SPA lê o último Gold publicado; pipeline nunca escreve a garagem do usuário | Parcialmente implemented (SPA existe; publish não) |

Não reivindicar escala de produção, APIs oficiais de marketplace ou coverage nacional plurianual.

---

## 3. Problemas de engenharia resolvidos

1. **Fonte não oficial e frágil.** Ingest permanece local; o processamento nunca depende de cookie vivo. Falha de auth é run failed, não sucesso vazio.
2. **Histórico vs snapshot latest.** Observations são append-only entre hunts; Gold de oportunidades é contrato latest publicado.
3. **Identity.** Séries de mercado usam `vehicle_config_id`, não SKU de listing e não só a string bagunçada de trim.
4. **Reprocessamento.** Correção de parser faz replay do Bronze. A fonte não é scrapada de novo para reconstruir Silver/Gold.
5. **Independência do app.** Buyers usam o último snapshot bom quando Airflow ou Fargate estão parados.
6. **Qualidade como gate.** Testes falhos mantêm o Gold anterior.
7. **Custo.** Jobs cloud downstream param ao terminar; NAT/MWAA ociosos são rejeitados no MVP.
8. **Analytics honestos.** Listed ask ≠ preço de venda; desaparecimento ≠ sold; legendas AMI declaram coverage da amostra.

---

## 4. Decisões de arquitetura que vale explicar

Usar os ADR candidates em [05](05-roadmap-and-decisions.md). Na entrevista, priorizar:

| Decisão | Trade-off para dizer em voz alta |
|---------|----------------------------------|
| Ingest local vs scrape no Fargate | Risco legal/ops e reputação de IP vs história 100% cloud |
| Airflow local vs MWAA | Uptime do laptop vs ~US$ 200+/mês de Airflow gerenciado ocioso |
| Fargate vs dbt só local | Execução cloud de portfólio vs caminho mais simples no laptop |
| DuckDB in-task vs servidor de warehouse | Zero conta de warehouse vs sem writers concorrentes |
| Arquivos Parquet vs Iceberg | Simplicidade neste volume vs recursos de table format |
| Bronze no S3 vs re-scrape | Storage e disciplina de contrato vs rebuild irreproduzível |
| Subnet pública + IP público vs NAT | Cobrança pequena de IPv4 por task vs ~US$ 33/mês de NAT ocioso |
| SAM + Terraform vs uma só ferramenta de IaC | Manter stack do app que funciona vs pureza |
| Testes dbt vs Great Expectations | Suficiente no grain atual vs framework extra |
| JSON Gold estático vs engine de query no SPA | App permanece no ar e barato vs SQL ao vivo |

---

## 5. Demonstrações sugeridas

Capturar evidência; não depender só de slides.

### Demo A — Hunt até Gold publicado

1. Disparar `carscope_hunt`.
2. Mostrar prefixo Bronze no S3 com `_ingest.json` (`run_id`, `payload_hash`, `auth_state`, sem secrets).
3. Mostrar Airflow disparando Fargate; logs CloudWatch com o mesmo `run_id`.
4. Mostrar testes dbt e `opportunities_latest.json` com `generatedAt`.
5. Importar o snapshot no SPA.

### Demo B — Replay de Bronze (prova obrigatória de portfólio)

1. Escolher um `run_id` Bronze completo já no S3.
2. Remover ou ignorar Silver/Gold derivados daquele lote num prefixo non-prod.
3. Rodar `carscope_replay` com egress à Webmotors bloqueado (ou sem credencial na task).
4. Mostrar Silver/Gold reconstruídos, contagens de observation iguais às do publish bem-sucedido anterior daquele lote + versão de código.
5. Mostrar que uma falha dbt deliberada **não** substitui `*_latest`.

### Demo C — Tratamento de falha

1. Expirar ou omitir o cookie Webmotors.
2. Mostrar task de ingest failed, `_ingest.json` `auth_state=failed`, publish pulado, SPA ainda servindo o Gold anterior.

### Demo D — Histórico incremental

1. Hunt do mesmo listing em dois dias.
2. Mostrar duas linhas de observation, um listing, estado de presence que não é “sold” se o anúncio faltar no dia 3.

### Demo E — Custo e IAM

1. Mostrar task parada depois do job.
2. Mostrar que a task role não lê secrets de ingest e não escreve itens DynamoDB de usuário.
3. Mostrar budget alarm e retenção de log.

---

## 6. Evidências a guardar no repositório (quando a implementação começar)

| Evidência | Por que importa para o hiring reader |
|-----------|--------------------------------------|
| Diagramas de arquitetura em 03/04/06 | Planos e ciclo de vida dos dados |
| Arquivos ADR | Decisões e alternativas rejeitadas |
| Amostras sanitizadas de `_ingest.json` / `_process.json` / `_publish.json` | Contratos e metadata |
| dbt docs / screenshot de lineage | Analytics engineering |
| Log de CI do replay de fixture sem Webmotors | Reprodutibilidade |
| JSON de quality report | Indicadores mensuráveis |
| Terraform plan | Infraestrutura implantável |
| Nota de custo com conta real | Operação honesta |

Sanitizar PII de listing antes de qualquer commit público. Não publicar `reponse.json` nem cookies vivos.

---

## 7. O que não dizer

- “Fazemos scrape oficial da Webmotors.”
- “DuckDB é nosso warehouse multi-usuário de produção.”
- “O pipeline está always-on na AWS.”
- “Anúncios que desapareceram foram vendidos.”
- “Isto é um índice nacional de preços.”
- “A arquitetura custa zero.”
- “Ingest no Fargate já é o desenho.” É opção futura com gate.

---

## 8. Práticas de repositório que o case deve mostrar depois

Isto está **Planned**, não é o estado atual:

- Python modular (`scripts/webmotors` já existe; writer Bronze e client S3 devem ficar separados da triage).
- Config vs lógica de negócio (lanes, delays, prefixos de bucket, tags de imagem).
- Unit tests (Hunter + engines), integration tests (contrato S3), replay de fixture no CI.
- `.env.example`; sem secrets em imagens.
- Runbook de troubleshooting: Airflow → objetos de metadata → CloudWatch → prefixo Bronze.

A árvore atual ainda **não tem git, CI, Compose, Airflow, dbt ou Terraform** ([01](01-discovery-report.md)). O case de portfólio é o alvo, não a descrição do runtime de hoje.
