# Validação piloto — lote Bronze até saídas analíticas validadas

**Status:** exercício hipotético. Sem GitHub Issues. Sem código.  
**Idioma das issues:** os títulos e corpos de exemplo abaixo estão em pt-BR, conforme a regra de revisão.  
**Capacidade:** processar um lote Bronze completo já existente no S3 até saídas analíticas Silver/Gold validadas, sem chamar a Webmotors.  
**Propósito:** testar se o framework é específico o bastante para um agente de código de IA.

Este piloto usa a arquitetura híbrida como especificada. Não a redesenha.

Original em inglês: [`../05-pilot-validation.md`](../05-pilot-validation.md). Em divergência, prevalece o original.

---

## 1. Decomposição da capacidade

**Épico:** processamento ADP de um lote Bronze armazenado  
**Domínio:** ADP  
**Depende de fundações que não existem na árvore hoje:** contrato Bronze, fixture sanitizada ou prefixo completo real, acesso ao lake, lar do módulo de processamento.

Divisão de features recomendada:

| Feature | Resultado | Verificável de forma independente por |
|---------|---------|-----------------------------|
| F1 Contrato de entrada Bronze | Um prefixo completo pode ser validado sem o Hunter | Fixture `_ingest.json` + hashes de objeto |
| F2 Parse Silver | JSON Bronze vira Parquet Silver tipado + rejects | Contagens de linha, motivos de reject, sem Webmotors |
| F3 Modelos e testes dbt | Dedup, identidade, observações, gates de unicidade | `dbt test` no Silver de fixture |
| F4 Qualidade e publish | Testes falhos mantêm o Gold anterior; sucesso grava `_publish.json` | Comportamento do gate num teste forçado a falhar |
| F5 Replay | O mesmo `run_id` reconstrói saídas derivadas sem observações duplicadas | Contagens da segunda execução inalteradas |

**Não** abra com “processar Bronze no Fargate e mostrar gráficos de AMI”. AMI é Phase 3 e precisa de histórico mais um mínimo de n.

**Não** coloque ingest, processamento e consume da SPA numa única issue.

Runtime do primeiro incremento: a arquitetura permite uma imagem local de processamento contra S3 ou um espelho local antes do Fargate existir, e permite uma imagem combinada de processamento no início. A issue piloto abaixo **registra** essas escolhas como restrições da issue para o agente de código não escolher o runtime de portfólio.

---

## 2. Issue hipotética, primeiro rascunho — não READY

O rascunho a seguir é incompleto de propósito. É o aspecto de uma issue fraca.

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

### Avaliação DoR do rascunho fraco

| Critério | Resultado |
|-----------|--------|
| D1–D3 | Falha: objetivo e escopo são um plano inteiro |
| D6 | Falha: sem referências de seção |
| D7–D8 | Falha: não verificável |
| D9 | Falha: dependências em branco |
| D12 | Falha: perguntas materiais deixadas ao agente |
| Bloqueios duros | Bronze/fixtures/Terraform ausentes no repo real; política da Webmotors contradita |

**Status se isto fosse avaliado com honestidade:** `BLOCKED` e `NEEDS_REFINEMENT`. O `READY` alegado é inválido.

O que bloquearia mesmo uma issue de processamento bem escrita **hoje**:

- Não existem prefixos Bronze no S3
- Não há política de fixture sanitizada
- `processing/` e `analytics/dbt/` são placeholders
- Não há lake Terraform nem task role
- A divisão Silver Python vs dbt não está registrada
- Imagem de processamento combinada vs split não está registrada

---

## 3. Issue hipotética, refinada — ainda bloqueada nas fundações, senão especificada

Esta é a issue que um agente de código deve receber **depois** que a política de fixture, uma fixture Bronze completa sanitizada e um esqueleto de processing/dbt existirem. Até esses predecessores estarem Done, o gerente a mantém `BLOCKED`.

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

### Avaliação DoR da issue refinada

| Critério | Resultado |
|-----------|--------|
| D1–D8, D10–D12, D14 | Passa |
| D9 | Passa como escrito; predecessores estão explícitos |
| D13 | Passa para execução com fixture; falharia se a issue exigisse AWS ao vivo sem acesso |
| Bloqueios duros no `main` atual | Sim: fixture e esqueleto de processing não existem |

**Status hoje:** `BLOCKED`  
**Status depois dos predecessores Done:** `READY`

Este é o comportamento pretendido. Uma especificação completa não vence fundações ausentes.

---

## 4. O que o agente de código receberia

Depois que a issue estiver READY, o handoff do gerente é:

- O corpo da issue refinada
- SHA de `main`
- Caminhos: `processing/`, diretório da fixture, `scripts/webmotors/normalize.py`
- Comandos da estratégia de teste
- Regra de parada: não inventar mapeamento de `powertrain`, não começar dbt/Gold, não chamar a Webmotors
- Lista de evidência da DoD

O agente pode escolher nomes de flags da CLI e o layout dos arquivos de teste. Não pode escolher ler `results/achados-*` como Bronze, pular arquivos de reject ou adicionar Fargate nesta issue.

---

## 5. Validação de conclusão contra a DoD

O revisor exigiria:

| Checagem | Evidência |
|-------|----------|
| CA-1…CA-6 | Saída de teste e transcript da CLI |
| Sem Webmotors | Testes rodam sem credenciais; busca no código não mostra fetch à fonte |
| Contagens de `_process.json` | Arquivo de amostra |
| Replace idempotente | Teste da segunda execução |
| Segredos/PII | Scan do diff |
| Fora de escopo respeitado | Sem projeto dbt, sem DAG, sem mudança na SPA |
| Docs | `processing/README.md` atualizado do stub vazio Planned para o novo comando local, ainda honesto quanto ao Fargate permanecer Planned |

Se `_process.json` estiver ausente, DONE falha mesmo que o Parquet exista, porque a observabilidade da arquitetura exige esse objeto.

Se o agente também “ajudasse” publicando `opportunities_latest.json`, a review falha por expansão de escopo.

---

## 6. Issues hipotéticas seguintes, não especificadas por completo

Depois que o Silver existir:

1. dbt staging/int/marts + testes de unicidade no Silver de fixture
2. Gate de publish que recusa substituir `*_latest` em falha de teste
3. Replay do mesmo `run_id` de fixture com semântica de replace de observação
4. Task definition Fargate que roda a mesma imagem
5. Consume da SPA do JSON de oportunidades publicado

Cada uma precisa da própria avaliação READY. A issue 1 não pode começar a UI de AMI. A issue 4 não pode começar antes de existirem imagem e task role.

---

## 7. Fraquezas do framework expostas pelo piloto

| Fraqueza encontrada | Revisão feita neste framework |
|----------------|----------------------------------|
| Uma issue de processamento pode parecer “arquitetural” enquanto Bronze/fixtures não existem | Bloqueio duro da DoR para contratos/fixtures ausentes; READY vs BLOCKED distinguido da qualidade da especificação |
| A arquitetura permite mais de uma divisão Silver/dbt e mais de uma forma da primeira imagem | Issues devem registrar o incremento escolhido; o agente de código não pode escolher |
| `_process.json` é exigido pelo texto de qualidade de `03`/`04`, mas é fácil omiti-lo do esboço de layout S3 | A DoD de ADP e a issue piloto exigem `_process.json` |
| Combustível/powertrain é exigido depois, mas não está especificado | O piloto Silver mantém o mapeamento canônico de powertrain fora de escopo e aponta para um spike |
| Scenario 1 local vs Scenario 2 Fargate podem ser misturados por acidente | Requisitos técnicos devem nomear o runtime que esta issue comprova |
| Os templates atuais de issue no GitHub teriam aceitado o rascunho fraco | O framework exige o template longo; a substituição do YAML é tarefa posterior |
| Docs de discovery/portfólio ainda dizem que git/CI faltam | A auditoria manda autores de backlog usarem o `main` atual, não o snapshot de 2026-12-21 |

---

## 8. Veredito do piloto

O framework é suficiente para um agente de código de IA **quando**:

- a issue folha registra runtime, contratos, predecessores e tentações de fora de escopo
- fundações ausentes mantêm a issue `BLOCKED`
- o agente está proibido de resolver perguntas de mapeamento, hosting, identidade e n-gate

O framework não é suficiente se os autores colarem packs do roadmap ou seções de arquitetura no GitHub e as marcarem READY.

Os bloqueios restantes são lacunas de produto/arquitetura listadas na auditoria. Devem virar issues de spike ou decisão na fase posterior de criação do backlog. Não devem ser preenchidas por um agente de código.
