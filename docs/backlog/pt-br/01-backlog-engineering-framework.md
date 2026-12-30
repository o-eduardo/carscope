# Framework de engenharia de backlog

**Produto:** CarScope  
**Status:** metodologia para a próxima fase de criação do backlog  
**Não faz:** criar GitHub Issues, implementar código ou redesenhar arquitetura

Companheiros:

- [Auditoria da documentação](00-documentation-audit.md)
- [Definition of Ready](02-definition-of-ready.md)
- [Template de especificação de issue](03-issue-specification-template.md)
- [Definition of Done](04-definition-of-done.md)
- [Validação piloto](05-pilot-validation.md)

A autoridade de arquitetura continua em [`docs/brand-new-car-2.0/`](../../brand-new-car-2.0/README.md).

Original em inglês: [`../01-backlog-engineering-framework.md`](../01-backlog-engineering-framework.md). Em divergência, prevalece o original.

---

## 1. Propósito

Este framework governa como o trabalho do CarScope é decomposto, especificado, validado, priorizado e depois executado.

O consumidor é um fluxo assistido por IA:

1. Um agente gerente avalia o backlog.
2. Ele seleciona issues READY elegíveis e respeita dependências.
3. Ele delega uma issue a um agente de código.
4. O agente de código implementa só aquele escopo.
5. Um revisor avalia o resultado contra critérios de aceite e a Definition of Done.

As issues devem ser autocontidas o bastante para o agente de código não inventar decisões de produto ou arquitetura.

Dois gates permanecem separados:

| Gate | Pergunta |
|------|----------|
| Definition of Ready | O desenvolvimento pode começar? |
| Definition of Done | A implementação pode ser aceita? |

---

## 2. Princípios

1. **Specs primeiro.** `02`–`07` em inglês e ADRs assinados vencem notas de trabalho e preferência do agente de código.
2. **Sem decisões silenciosas.** Se uma escolha material falta, a issue não está READY, e um agente em execução para.
3. **Contratos acima de heroísmo.** Trabalho da plataforma de dados é fatiado nas fronteiras Bronze, Silver, dbt/qualidade, publish, replay e consume.
4. **Verificável de forma independente.** Toda issue de implementação tem resultado passa/falha que não exige terminar o próximo épico.
5. **Status honesto.** Docs e issues dizem Implemented, Planned ou Proposed. Trabalho Planned não é descrito como em execução.
6. **Custo e segurança são requisitos.** NFR-COST e NFR-SEC-SECRET amarram issues que tocam cloud ou ingest.
7. **Preservar engines de produto que funcionam.** Regras de rating, financiamento, TCO, saúde e decision-score mudam só com atualização documentada de BR e testes.
8. **Pouca cerimônia.** O template é obrigatório. Labels extras, story points e texto de spec duplicado não são.

---

## 3. Tipos de item de trabalho

| Tipo | Definição | Executável por agente de código? | Representação GitHub depois |
|------|------------|-------------------------------|-----------------------------|
| **Épico** | Resultado de capacidade que atravessa várias features, em geral uma fatia de fase do PRD ou um incremento DE | Não | Issue pai |
| **Feature** | Capacidade visível a usuário ou operador dentro de um épico | Não | Issue pai |
| **Issue de implementação** | Uma mudança coesa e verificável que entrega parte de uma feature | Sim | Issue filha |
| **Tarefa técnica** | Trabalho de engenharia sem comportamento direto de produto: CI, fixtures, módulo IaC, chore | Sim | Issue filha |
| **Bug** | Comportamento observado que viola contrato, BR ou critério de aceite existente | Sim | Issue |
| **Spike** | Pesquisa com time-box que produz nota de decisão, não comportamento de produção | Sim, só como pesquisa | Issue |
| **Decisão de arquitetura** | Escrever ou aceitar um ADR | Sim, só docs; o aceite pode precisar do owner | Issue mais arquivo em `docs/adr/` |

**Subtasks:** não use subtasks do GitHub para implementação. Se um pedaço é verificável de forma independente, ele é a própria issue. Se não é, fica dentro da issue pai de implementação como item de checklist no Escopo.

Pais existem para organizar. Só issues folha ficam READY para execução.

---

## 4. Regras de decomposição

### 4.1 O que significa “tamanho bom”

Uma issue tem o tamanho certo quando:

- Tem um objetivo.
- Seus critérios de aceite podem passar ou falhar sem outra issue de implementação inacabada, exceto predecessores declarados que já estão Done.
- Um agente de código consegue terminá-la sem desenhar um plano vizinho.
- O resultado é revisável em um pull request.

**Não** dimensione issues por horas ou story points. Dimensione por resultado coeso e fronteira de verificação.

### 4.2 Divida uma issue quando

- Ela cruza dois planos donos de escrita (Bronze do Hunter vs Silver no Fargate vs consume da SPA).
- Ela mistura decisão/spike com implementação de produção.
- Ela contém dois grupos de aceite que podem ir a produção de forma independente.
- Ela exige hunt Webmotors ao vivo e prova de parser só com fixture.
- Ela muda um BR e também constrói UI não relacionada.
- Fora de escopo não pode ser escrito sem listar metade do roadmap.
- A validação precisa de infraestrutura que outra issue deve criar primeiro.

### 4.3 Não divida quando

- Testes e o código que eles comprovam são a mesma unidade.
- Uma atualização obrigatória de label de status em docs pertence à mesma mudança.
- Uma fixture é exigida só para validar este contrato.
- O trabalho restante é rename ou campo de log dentro do mesmo módulo.

Evite micro-issues como “adicionar um teste dbt `not_null`”, salvo se esse teste for o defeito inteiro.

### 4.4 Ownership

Cada issue de implementação nomeia um plano dono primário:

| Domínio | Lares típicos de módulo hoje / planejado |
|--------|--------------------------------------|
| AP | `src/`, `infra/lambda/`, `infra/template.yaml` |
| ADP ingest | `scripts/webmotors/` |
| ADP orquestração | `orchestration/` |
| ADP processamento | `processing/` |
| ADP analytics | `analytics/dbt/` |
| ADP/plataforma infra | `infra/terraform/` |
| Docs / ADR | `docs/` |

Issues cross-domain só são permitidas para um handoff fino de contrato, por exemplo “SPA lê `opportunities_latest.json`”. Elas ainda nomeiam um dono primário.

### 4.5 Fatias verticais

Fatias verticais são adequadas quando um usuário ou operador consegue observar um caminho ponta a ponta fino **depois** que os contratos existem.

Elas não são adequadas como as primeiras issues de ADP. “Hunt até gráfico AMI” é um épico, não uma issue.

Para a Automotive Data Platform, preserve esta ordem de fatias verificáveis de forma independente:

1. **Contrato Bronze** — JSON bruto + `_ingest.json` a partir de ingest local ou writer de fixture sanitizada.
2. **Parse Silver** — Parquet tipado + rejects só a partir de Bronze.
3. **Identidade e fatos dbt** — dedup, `vehicle_config_id`, observações, testes.
4. **Qualidade e publish** — gate, `_publish.json`, regras de ponteiro `*_latest`.
5. **Replay** — reconstruir camadas derivadas a partir de Bronze armazenado, sem chamada Webmotors.
6. **Consume** — GET da SPA no JSON publicado.
7. **AMI** — só depois que observações, identidade de configuração e um mínimo de n documentado existirem.

Cada fatia pode usar fixtures. Uma issue de demo posterior pode costurar um happy path. A issue de costura não deve ser a primeira implementação dos contratos.

Fatias da Application Platform ficam mais perto das jornadas J1–J5, porque esses engines já existem. Prefira fatias de defeito e hosting a reescrever abas.

### 4.6 Dependências

| Tipo | Como representar |
|------|------------------|
| Sequencial | `Depende de: #12 (precisa estar Done)` |
| Paralelo | `Paralelo com: #13` mais um predecessor compartilhado se houver |
| Fundação compartilhada | Uma tarefa técnica da qual outras dependem, por exemplo fixtures Bronze sanitizadas |
| Cross-domain | Issue consumidora depende da issue do contrato publicado, não do refactor interno do produtor |
| Deve preceder uma feature | Issue de fundação listada no pai Feature e em cada filha que precisar dela |
| Discovery não resolvida | Issue de Spike ou Decisão de arquitetura; a implementação fica `BLOCKED` |

O agente gerente nunca inicia uma filha cujo predecessor não esteja Done.

---

## 5. Regras de especificação

Toda issue futura usa [o template](03-issue-specification-template.md).

Princípios de especificação:

- Escreva para um agente que tem o repositório e as specs ligadas, não para um agente que participou da discovery.
- Referencie seções da spec. Não as duplique.
- Coloque regras de negócio em Requisitos funcionais e Critérios de aceite, com IDs de BR.
- Coloque runtime e movimentos proibidos em Requisitos técnicos e Restrições.
- Mantenha a Orientação de implementação mais curta que os requisitos.
- Classifique toda pergunta em aberto.
- Registre defaults da spec como restrições quando a issue os adotar, e note que o ADR não está assinado.
- Escreva títulos e corpos de issue em **pt-BR**. Mantenha IDs de spec, caminhos de arquivo, comandos, nomes de campo de contrato e tokens de prontidão inalterados.

Os arquivos `.github/ISSUE_TEMPLATE/*.yml` atuais são rasos demais para este fluxo. Substituí-los é tarefa posterior do repositório, não desta fase de metodologia.

---

## 6. Ciclo de prontidão

```mermaid
flowchart LR
  draft[DRAFT]
  refine[NEEDS_REFINEMENT]
  blocked[BLOCKED]
  ready[READY]
  progress[IN_PROGRESS]
  review[IN_REVIEW]
  done[DONE]
  cancelled[CANCELLED]
  draft --> refine
  refine --> blocked
  refine --> ready
  blocked --> refine
  ready --> progress
  progress --> review
  review --> done
  review --> progress
  draft --> cancelled
  refine --> cancelled
  blocked --> cancelled
```

| Status | Quem define | Significado |
|--------|-------------|-------------|
| `DRAFT` | Autor | Template incompleto |
| `NEEDS_REFINEMENT` | Autor ou gerente | Ainda há lacunas de redação |
| `BLOCKED` | Gerente | Falta decisão, dependência, artefato ou acesso externo |
| `READY` | Gerente depois da DoR | Elegível para seleção |
| `IN_PROGRESS` | Gerente na delegação | Agente de código está implementando |
| `IN_REVIEW` | Agente de código no handoff | Pacote de evidência enviado |
| `DONE` | Revisor | DoD passou |
| `CANCELLED` | Owner / gerente | Trabalho descartado de propósito |

READY é status de prontidão, não estado open/closed do GitHub. Uma issue pode estar open e `BLOCKED`.

Se a implementação descobrir uma ambiguidade material, o status volta para `BLOCKED` ou `NEEDS_REFINEMENT`. O agente de código não segue.

---

## 7. Definition of Ready e Definition of Done

Use os checklists standalone:

- DoR: [02-definition-of-ready.md](02-definition-of-ready.md)
- DoD: [04-definition-of-done.md](04-definition-of-done.md)

Regras do framework:

- A DoR nunca pergunta se os testes já passaram. Isso é incognoscível antes do desenvolvimento.
- A DoD nunca pergunta se a issue foi bem escrita. Se não foi, a review falha e a issue volta ao refinamento.
- Critérios obrigatórios da DoR vencem qualquer nota opcional de cobertura.
- Uma seção de DoD específica da issue pode acrescentar checagens. Não pode enfraquecer a DoD universal.

---

## 8. Fluxo de execução por IA

### 8.1 Seleção do gerente

Antes da delegação, o agente gerente avalia:

1. A prontidão é `READY`.
2. Todas as dependências sequenciais estão `DONE`.
3. Nenhum bloqueio duro da DoR §3 é verdadeiro.
4. O contexto de repositório exigido está nomeado: base `main`, lares de módulo, fixtures.
5. Critérios de aceite e comandos de teste estão presentes.
6. Restrições de arquitetura que esta issue pode violar estão listadas.
7. Aprovação humana ou ADR ainda não é exigida.
8. Prioridade e milestone permitem a issue rodar agora.
9. Nenhuma outra issue `IN_PROGRESS` grava o mesmo contrato ou partição derivada.

Se duas issues READY forem seguras em paralelo, o gerente pode delegar as duas. Se elas gravam o mesmo ponteiro Gold, partição de observação ou handler Lambda, são sequenciais.

### 8.2 Handoff: gerente → agente de código

O agente de código recebe:

- O corpo completo da issue
- Prontidão = READY
- Links para DoR, DoD e specs citadas
- SHA atual de `main`
- Lares de módulo permitidos
- Comandos de teste
- Regras explícitas de parada

O agente de código não deve:

- Mudar números de BR, grãos ou contratos, salvo se a issue disser isso
- Adicionar serviços proibidos no MVP
- Chamar a Webmotors a partir de processamento ou CI
- Commitar segredos ou PII de anúncio
- Expandir para trabalho Fora de escopo
- Marcar a si mesmo como Done

### 8.3 Regra de parar e perguntar

Se o agente de código encontrar uma ambiguidade material, ele para, deixa a árvore sem commit ou numa branch de rascunho, e reporta:

- A pergunta
- Por que ela muda comportamento, contrato, custo ou segurança
- As seções de spec consultadas
- As opções que ele se recusou a escolher

Material significa: regra de produto, plano de arquitetura, identidade/grão, IAM, exposição pública, classe de custo ou significado de aceite.

Não material significa: naming local, estrutura equivalente de helper, organização de teste.

### 8.4 Handoff: agente de código → revisor

O agente de código devolve o pacote de evidência da DoD e abre um pull request que cita a issue.

### 8.5 Avaliação do revisor

O revisor confere:

- Diff vs Escopo / Fora de escopo
- Matriz de aceite
- Comandos de teste e CI
- Violações de restrição
- Scan de segredo/PII no diff e na evidência
- Linguagem de status nos docs
- Se alguma decisão material foi tomada em silêncio

Passa → `DONE`. Falha dentro do escopo → `IN_PROGRESS`. Lacuna de spec → `NEEDS_REFINEMENT` ou `BLOCKED`.

### 8.6 Pontos de aprovação humana

Aprovação humana ou do owner é exigida antes de READY quando:

- O caminho de identidade Q1 é escolhido
- O host Q3 é escolhido
- Um ADR é aceito
- Um número de BR muda
- A exposição pública de Gold é escolhida
- Uma fixture com dados derivados de anúncio é proposta para o git
- Apply AWS ao vivo é pedido

O agente gerente pode recomendar. Não pode assinar essas decisões.

---

## 9. Organização do backlog e metadados

Não crie labels, projects ou milestones nesta fase. O modelo abaixo é a recomendação para o setup GitHub posterior.

### 9.1 Metadados

Mantenha um valor por eixo.

| Eixo | Valores | Por quê |
|------|--------|-----|
| Tipo | `epic`, `feature`, `implementation`, `task`, `bug`, `spike`, `adr` | Execução vs pai |
| Domínio | `ap`, `adp`, `ami`, `platform`, `docs` | Ownership |
| Prontidão / ciclo | `draft`, `needs-refinement`, `blocked`, `ready`, `in-progress`, `in-review`, `done` | Seleção do gerente |
| Prioridade | `p0`, `p1`, `p2`, `p3` | Ordem entre issues READY |
| Milestone | `phase-1-app`, `phase-2-adp`, `phase-3-ami`, `phase-4-research` | Alinhamento ao roadmap |
| Portfólio | `portfolio-demo` só quando a issue produz evidência de entrevista | Opcional |

**Não** acrescente também labels sobrepostos como `enhancement`, `chore`, `data`, `backend`, `frontend`, `ready-for-dev`. Domínio mais tipo basta.

Dependências vivem no corpo da issue e, depois, em links de issue do GitHub. Não viram labels.

Área técnica, quando necessária, é o lar de módulo no Escopo, não uma segunda taxonomia.

### 9.2 Prioridade

| Prioridade | Significado |
|----------|---------|
| `p0` | Defeito ou fundação que bloqueia um app público usável ou um contrato DE |
| `p1` | Requisito Must do milestone atual |
| `p2` | Requisito Should do milestone atual |
| `p3` | Could / depois |

A ordem do roadmap em `05` continua o default: SPA hospedada usável antes de Airflow; Bronze antes de Fargate; replay antes de AMI.

### 9.3 Forma sugerida do primeiro backlog, não issues

Quando a criação de issues for autorizada, reescreva os packs A–O do roadmap em épicos e issues folha. Não cole os packs sem alteração.

Audite o `main` atual primeiro: git/README/CI do Pack A estão em grande parte feitos.

Candidatos da Phase 1 depois dessa auditoria: paridade da Lambda, hosting da SPA depois de Q3, identidade opcional depois de Q1.

Candidatos da Phase 2: política de fixture, contrato Bronze, lake Terraform, Compose/Airflow, Silver/dbt/publish, marts de histórico, replay, consume da SPA.

### 9.4 Consulta de seleção automática

O gerente seleciona issues em que:

```text
type in {implementation, task, bug, spike, adr}
AND readiness = ready
AND lifecycle not in {in-progress, in-review, done, cancelled}
AND all sequential dependencies are done
AND milestone is the active milestone
ORDER BY priority, then roadmap sequence
```

Pais nunca são selecionados.

---

## 10. Relação com a prática atual do repositório

- Branch a partir de `main`. Este framework não substitui [`CONTRIBUTING.md`](../../../CONTRIBUTING.md).
- Uma issue de implementação mapeia para um pull request.
- CI em `web` e `hunter` continua o gate atual de merge. Issues futuras de ADP devem estender o CI em tarefas técnicas próprias quando o replay de fixture existir.
- Status de capacidade nos docs permanece Implemented / Planned / Proposed.

---

## 11. O que este framework deixa aberto de propósito

Estas continuam decisões do owner ou de fase posterior. O framework as registra; não as responde:

- Q1, Q3, Q8
- Mínimo de n de AMI
- Mapeamento combustível/motor/powertrain
- Divisão Silver Python vs dbt no primeiro incremento
- Tarefas Fargate combinadas vs split no primeiro incremento
- Nomes de bucket e Gold public-read vs frente pelo host da SPA
- Se fixtures sanitizadas podem ser commitadas

Até essas decisões, issues dependentes ficam `BLOCKED` ou adotam um default documentado da spec onde `05` já fornece um.
