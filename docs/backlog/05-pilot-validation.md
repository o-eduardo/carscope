# Pilot validation — Bronze batch to validated analytical outputs

**Status:** hypothetical exercise. No GitHub Issues. No code.  
**Issue language:** the example titles and bodies below are in pt-BR, matching the review rule.  
**Capability:** process an existing complete S3 Bronze batch into validated Silver/Gold analytical outputs, without calling Webmotors.  
**Purpose:** test whether the framework is specific enough for an AI coding agent.

This pilot uses the hybrid architecture as specified. It does not redesign it.

---

## 1. Capability decomposition

**Epic:** ADP processing of a stored Bronze batch  
**Domain:** ADP  
**Depends on foundations that do not exist in the tree today:** Bronze contract, sanitized fixture or real complete prefix, lake access, processing module home.

Recommended feature split:

| Feature | Outcome | Independently verifiable by |
|---------|---------|-----------------------------|
| F1 Bronze input contract | A complete prefix can be validated without Hunter | Fixture `_ingest.json` + object hashes |
| F2 Silver parse | Bronze JSON becomes typed Silver Parquet + rejects | Row counts, reject reasons, no Webmotors |
| F3 dbt models and tests | Dedup, identity, observations, uniqueness gates | `dbt test` on fixture Silver |
| F4 Quality and publish | Failed tests keep previous Gold; success writes `_publish.json` | Gate behavior on a forced failing test |
| F5 Replay | Same `run_id` rebuilds derived outputs without duplicate observations | Second run counts unchanged |

Do **not** open with “process Bronze on Fargate and show AMI charts”. AMI is Phase 3 and needs history plus an n minimum.

Do **not** put ingest, processing, and SPA consume in one issue.

First increment runtime: architecture allows a local processing image against S3 or a local mirror before Fargate exists, and allows one combined processing image at first. The pilot issue below **records** those choices as issue constraints so the coding agent does not choose the portfolio runtime.

---

## 2. Hypothetical issue, first draft — not READY

The following draft is intentionally incomplete. It is what a weak issue looks like.

```markdown
# Processar lote Bronze

## 1. Tipo da issue
Implementação

## 2. Épico / Domínio
ADP

## 3. Objetivo
Processar dados Bronze em Gold.

## 4. Contexto de negócio ou técnico
A arquitetura diz que precisamos de uma plataforma de dados.

## 5. Escopo
Implementar o processamento.

## 6. Fora de escopo

## 7. Referências
Ver docs de arquitetura.

## 8. Requisitos funcionais
O pipeline deve funcionar.

## 9. Requisitos técnicos
Usar Python, dbt, DuckDB e Fargate.

## 10. Orientação de implementação
Usar boas práticas.

## 11. Critérios de aceite
O Gold parece correto.

## 12. Estratégia de teste
Testar o pipeline.

## 13. Dependências

## 14. Restrições

## 15. Evidência esperada
PR

## 16. Definition of Done
Done quando implementado.

## 17. Perguntas em aberto
O agente pode escolher a divisão do Silver e se chama a Webmotors se o Bronze estiver incompleto.

## 18. Status de prontidão
READY
```

### DoR evaluation of the weak draft

| Criterion | Result |
|-----------|--------|
| D1–D3 | Fail: objective and scope are a whole plane |
| D6 | Fail: no section references |
| D7–D8 | Fail: not verifiable |
| D9 | Fail: dependencies blank |
| D12 | Fail: material questions left to the agent |
| Hard blockers | Bronze/fixtures/Terraform missing in the real repo; Webmotors policy contradicted |

**Status if this were evaluated honestly:** `BLOCKED` and `NEEDS_REFINEMENT`. The claimed `READY` is invalid.

What would block even a well-written processing issue **today**:

- No S3 Bronze prefixes exist
- No sanitized fixture policy
- `processing/` and `analytics/dbt/` are placeholders
- No Terraform lake or task role
- Silver Python vs dbt split not recorded
- Combined vs split processing image not recorded

---

## 3. Hypothetical issue, refined — still blocked on foundations, otherwise specified

This is the issue a coding agent should receive **after** fixture policy, a sanitized complete Bronze fixture, and a processing/dbt skeleton exist. Until those predecessors are Done, the manager keeps it `BLOCKED`.

```markdown
# Gerar Parquet Silver a partir de uma fixture Bronze completa

## 1. Tipo da issue
Implementação

## 2. Épico / Domínio
Épico: Processamento de lote Bronze ADP · Domínio: ADP

## 3. Objetivo
Dado um lote Bronze completo e sanitizado, produzir Parquet Silver tipado de anúncios e arquivos de rejeição, sem chamar a Webmotors.

## 4. Contexto de negócio ou técnico
O Hunter hoje grava reports datados de triagem em `results/`, que está no gitignore. Esses arquivos não são Bronze. A arquitetura alvo guarda JSON Bronze imutável mais `_ingest.json` no S3. O processamento downstream deve reconstruir o Silver a partir desse contrato Bronze. Esta issue implementa só o primeiro passo de parse.

## 5. Escopo
- Adicionar um job Python Silver em `processing/` que leia um prefixo Bronze declarado ou um espelho local da fixture.
- Validar `_ingest.json` conforme a arquitetura de dados §3.1 e §5.2.
- Gravar Parquet Silver para anúncios aceitos e arquivos de rejeição para falhas de parse.
- Gravar `_process.json` com contagens de recebidos / processados / rejeitados, `run_id` e checagens de `payload_hash`.
- Adicionar testes unitários/de contrato usando a fixture sanitizada.

## 6. Fora de escopo
- Chamadas ao vivo à Webmotors, cookies ou mudanças no Hunter
- Modelos dbt, publish Gold, DAGs Airflow, Terraform, task definitions Fargate
- Hash de `vehicle_config_id`, fatos de observação, marts de AMI
- Consumo pela SPA
- Mudança de regras de rating

## 7. Referências
- `docs/brand-new-car-2.0/04-data-architecture.md` §3.1 Bronze, §3.2 Silver, §5.2 contrato ingestão→processamento, §6 dono da qualidade
- `docs/brand-new-car-2.0/03-technical-architecture.md` §3 planos de runtime; o processamento não deve receber credenciais Webmotors
- `docs/brand-new-car-2.0/02-prd.md` FR-ADP-02, FR-ADP-23, FR-ADP-24, NFR-SEC-SECRET
- `scripts/webmotors/normalize.py` como fonte atual de normalização
- Default da spec: Python pode gravar Parquet Silver; o dbt fica com dedup/identidade depois. ADR não assinado.

## 8. Requisitos funcionais
- RF-L-1: Recusar o processamento quando `_ingest.json` estiver ausente, `contract_version` não for suportada ou `ingest_status != complete`, salvo override explícito registrado em `_process.json`.
- RF-L-2: Emitir uma linha Silver por `(run_id, listing_id)` parseado com sucesso.
- RF-L-3: Parses que falharem campo obrigatório vão para rejects com `reject_reason`, `payload_hash` e `bronze_path`. São contados, não descartados em silêncio.
- RF-L-4: Telefone/nome de vendedor não são exigidos nas saídas Silver usadas depois pelo Gold; esta issue não deve copiar segredos dos metadados Bronze.

## 9. Requisitos técnicos
- Runtime desta issue: processamento local contra o espelho da fixture sanitizada. Execução em Fargate fica para issue posterior.
- Entrada: fixture Bronze completa com `_ingest.json`, JSON de página e JSON de anúncio.
- Saída: Parquet Silver + rejects + `_process.json`.
- Reutilizar `normalize.py` em vez de inventar um segundo parser de anúncio.
- Extração de combustível/motor pode repassar campos de texto já disponíveis; o mapeamento canônico de `powertrain` fica fora de escopo até o spike de mapeamento.
- Nenhuma chamada de rede a `webmotors.com.br`.
- Nenhuma credencial em código, fixtures ou logs.

## 10. Orientação de implementação
- Manter o job em `processing/`.
- Tratar Bronze como somente leitura.
- Preferir uma CLI pequena que receba prefixos de entrada e saída.
- Não criar modelos dbt nesta issue.

## 11. Critérios de aceite
- CA-1: Dado um lote fixture completo, o job sai com código 0 e grava Parquet Silver mais `_process.json`.
- CA-2: A contagem de recebidos em `_process.json` iguala as entradas de anúncio/página da fixture, conforme o README da fixture; processados + rejeitados iguala recebidos.
- CA-3: Um anúncio sem identidade obrigatória aparece em rejects e não aparece no Silver aceito.
- CA-4: Dado `ingest_status=failed`, o job sai com código diferente de zero e não grava saídas Silver de sucesso.
- CA-5: Os testes rodam com rede para a Webmotors desabilitada e sem variáveis `WEBMOTORS_*`.
- CA-6: Reexecutar o job na mesma fixture substitui as saídas Silver daquele lote e não acrescenta uma segunda cópia.

## 12. Estratégia de teste
- Testes unitários de validação de contrato e roteamento de reject.
- Um teste de integração baseado na fixture, gravando em diretório temporário.
- Comandos documentados no PR: invocação dos testes Python e da CLI.
- `npm test` e os testes unitários do Hunter devem continuar verdes.
- O CI não deve precisar de segredos AWS ou Webmotors nesta issue.

## 13. Dependências
- Sequencial: política de fixture Bronze sanitizada e a fixture entram no git ou em artefatos de CI.
- Sequencial: o esqueleto de `processing/` existe.
- Paralelo seguro com: issue do lake Terraform, desde que esta issue use o espelho local da fixture.
- Decisão registrada aqui: o primeiro incremento usa Parquet Silver em Python como fonte posterior do dbt.

## 14. Restrições
- Só o Hunter grava Bronze.
- O processamento nunca chama a Webmotors e nunca lê cookies de ingestão.
- `results/achados-*` datados não são entrada Bronze válida nesta issue.
- Não commitar samples ao vivo, `reponse.json` ou dados de contato de vendedor.
- Não introduzir Spark, Glue, Great Expectations ou arquivo DuckDB compartilhado como warehouse.

## 15. Evidência esperada
- Arquivos criados/modificados
- Comandos de teste e resultados
- Amostra de `_process.json` sem segredos
- Matriz de aceite CA-1…CA-6
- Declaração de que nenhuma chamada à Webmotors ocorreu
- Limitações conhecidas: identidade de configuração ainda não construída

## 16. Definition of Done
Seguir `docs/backlog/04-definition-of-done.md`.
Específico da issue: o replay da fixture deste job Silver está documentado; dbt/Gold permanecem Planned.

## 17. Perguntas em aberto
nenhuma

## 18. Status de prontidão
BLOCKED — predecessores ausentes no `main` atual: fixture sanitizada, esqueleto de processing. A especificação em si está suficiente.
```

### DoR evaluation of the refined issue

| Criterion | Result |
|-----------|--------|
| D1–D8, D10–D12, D14 | Pass |
| D9 | Pass as written; predecessors are explicit |
| D13 | Pass for fixture execution; would fail if the issue required live AWS without access |
| Hard blockers on current `main` | Yes: fixture and processing skeleton do not exist |

**Today’s status:** `BLOCKED`  
**Status after predecessors Done:** `READY`

This is the intended behavior. A complete specification does not override missing foundations.

---

## 4. What the coding agent would receive

After the issue is READY, the manager handoff is:

- The refined issue body
- `main` SHA
- Paths: `processing/`, fixture directory, `scripts/webmotors/normalize.py`
- Commands from the test strategy
- Stop rule: do not invent `powertrain` mapping, do not start dbt/Gold, do not call Webmotors
- DoD evidence list

The agent may choose CLI flag names and test file layout. It may not choose to read `results/achados-*` as Bronze, skip reject files, or add Fargate in this issue.

---

## 5. Completion validation against DoD

The reviewer would require:

| Check | Evidence |
|-------|----------|
| AC-1…AC-6 | Test output and CLI transcript |
| No Webmotors | Tests run without credentials; code search shows no fetch to the source |
| `_process.json` counts | Sample file |
| Idempotent replace | Second-run test |
| Secrets/PII | Diff scan |
| Out of Scope held | No dbt project, no DAG, no SPA change |
| Docs | `processing/README.md` updated from empty Planned stub to the new local command, still honest about Fargate being Planned |

If `_process.json` is missing, DONE fails even if Parquet exists, because architecture observability requires that object.

If the agent also “helpfully” published `opportunities_latest.json`, review fails for scope creep.

---

## 6. Follow-on hypothetical issues, not specified in full

After Silver exists:

1. dbt staging/int/marts + uniqueness tests on fixture Silver
2. Publish gate that refuses to replace `*_latest` on test failure
3. Replay of the same fixture `run_id` with observation replace semantics
4. Fargate task definition that runs the same image
5. SPA consume of published opportunities JSON

Each needs its own READY evaluation. Issue 1 cannot start AMI UI. Issue 4 cannot start before an image and task role exist.

---

## 7. Framework weaknesses exposed by the pilot

| Weakness found | Revision made in this framework |
|----------------|----------------------------------|
| A processing issue can look “architectural” while Bronze/fixtures do not exist | DoR hard blocker for missing contracts/fixtures; READY vs BLOCKED distinguished from specification quality |
| Architecture allows more than one Silver/dbt split and more than one first-image shape | Issues must record the chosen increment; coding agent may not choose |
| `_process.json` is required by `03`/`04` quality text but easy to omit from the S3 layout sketch | ADP DoD and the pilot issue require `_process.json` |
| Fuel/powertrain is required later but unspecified | Silver pilot keeps canonical powertrain mapping out of scope and points to a spike |
| Local Scenario 1 vs Fargate Scenario 2 can be mixed accidentally | Technical Requirements must name the runtime this issue proves |
| Existing GitHub issue templates would have accepted the weak draft | Framework requires the long-form template; YAML replacement is a later task |
| Discovery/portfolio docs still say git/CI are missing | Audit tells backlog authors to use current `main`, not the 2026-12-21 snapshot |

---

## 8. Pilot verdict

The framework is sufficient for an AI coding agent **when**:

- the leaf issue records runtime, contracts, predecessors, and out-of-scope temptations
- missing foundations keep the issue `BLOCKED`
- the agent is forbidden to resolve mapping, hosting, identity, and n-gate questions

The framework is not sufficient if authors paste roadmap packs or architecture sections into GitHub and mark them READY.

Remaining blockers are product/architecture gaps listed in the audit. They should become spike or decision issues in the later backlog-creation phase. They should not be filled in by a coding agent.
