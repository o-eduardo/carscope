# Definition of Ready

**Gate:** antes do desenvolvimento começar.  
**Não é este gate:** [Definition of Done](04-definition-of-done.md).  
**Companheiro:** [Template de especificação de issue](03-issue-specification-template.md) · [Framework](01-backlog-engineering-framework.md)

Um agente gerente de IA avalia este checklist. Nota alta nunca compensa critério obrigatório falho.

Títulos e corpos de issue devem estar em pt-BR. IDs de spec, caminhos de arquivo, comandos e tokens de prontidão permanecem inalterados. Corpo de issue em inglês é `NEEDS_REFINEMENT`.

Original em inglês: [`../02-definition-of-ready.md`](../02-definition-of-ready.md). Em divergência, prevalece o original.

---

## 1. Valores de status

| Status | Significado | Pode entrar em desenvolvimento? |
|--------|---------|------------------------|
| `DRAFT` | Template iniciado; campos obrigatórios faltando ou ainda sendo escritos | Não |
| `NEEDS_REFINEMENT` | A intenção está clara, mas um ou mais critérios obrigatórios falham sem bloqueio externo | Não |
| `BLOCKED` | Não pode ficar READY até uma decisão, dependência, acesso ou artefato fora da issue ser resolvido | Não |
| `READY` | Todos os critérios obrigatórios passam; critérios condicionais passam ou estão explicitamente não aplicáveis | Sim, se as dependências estão Done e o gerente a seleciona |

Ordem de avaliação:

1. Se campos obrigatórios do template estão vazios → `DRAFT`
2. Senão, se qualquer bloqueio duro da §3 for verdadeiro → `BLOCKED`
3. Senão, se qualquer critério obrigatório falhar → `NEEDS_REFINEMENT`
4. Senão → `READY`

---

## 2. Dimensões de prontidão

Cada critério é **Obrigatório (M)** ou **Condicional (C)**. Critérios condicionais aplicam só quando a issue toca aquela preocupação.

### D1. Objetivo — M

**Exigido:** uma frase declarando o resultado de negócio ou técnico.

**Suficiente:** nomeia o resultado de usuário, operador ou sistema e o ID de capacidade se existir (`FR-*`, `NFR-*`, `BR-*`). Incrementos ADP L0–L4 pertencem ao `carscope-data`.

**Insuficiente:** “melhorar pipeline”, “trabalhar em dados”, “implementar arquitetura”.

**Checagem da IA:** Objetivo presente, singular, escrito em pt-BR, e não é só repetição do título. Também falha D1 se o título não estiver em pt-BR.

### D2. Contexto e motivação — M

**Exigido:** por que o trabalho existe agora, e o que acontece se for pulado.

**Suficiente:** cita a lacuna atual (Implemented vs Planned) e a capacidade upstream/downstream.

**Insuficiente:** linguagem genérica de portfólio sem fato do estado atual.

**Checagem da IA:** o Contexto nomeia o estado atual do repositório ou uma lacuna de spec. Não descreve trabalho Planned como Implemented.

### D3. Escopo e fronteiras — M

**Exigido:** entregável no escopo e lista explícita de fora de escopo.

**Suficiente:** um leitor consegue dizer quais arquivos, contratos ou plano de runtime podem mudar, e qual trabalho vizinho está excluído.

**Insuficiente:** “implementar a plataforma de dados”, “terminar a Phase 2”, ou Fora de escopo ausente.

**Checagem da IA:** o Escopo é um resultado coeso. Fora de escopo exclui pelo menos o trabalho de épico vizinho que um agente de código poderia começar.

### D4. Requisitos funcionais — C

**Aplica quando:** a issue muda comportamento visível a usuário, operador ou contrato.

**Exigido:** requisitos numerados que a implementação deve satisfazer.

**Suficiente:** cada requisito é observável. Regras de negócio citam IDs de BR ou o engine/docs canônico.

**Insuficiente:** “funciona corretamente”, “trata erros”, ou seção colada do PRD sem comportamento específico da issue.

**Checagem da IA:** todo requisito funcional mapeia para pelo menos um critério de aceite. Chores só técnicos podem marcar `N/A` com motivo.

### D5. Requisitos técnicos e restrições — M

**Exigido:** runtime, linguagem/lar de módulo, contratos, segurança e restrições de custo que amarram esta issue.

**Suficiente:** cita o plano de arquitetura e as restrições que o agente de código não deve violar. Nomeia o ambiente de execução quando relevante: app local, API SAM congelada, ou consume do Gold publicado.

**Insuficiente:** “usar boas práticas”, ou silêncio sobre segredos, caminhos do lake ou tecnologias proibidas quando a issue toca ADP ou infra.

**Checagem da IA:** as restrições incluem as regras travadas relevantes da auditoria (sem ingest no Fargate, sem DuckDB na SPA, sem segredos no git, e assim por diante).

### D6. Referências de arquitetura e documentação — M

**Exigido:** links para as seções de spec, contratos, ADRs ou arquivos de código que governam o trabalho.

**Suficiente:** 2–8 referências precisas. Caminhos das specs em inglês. Números de seção onde existirem.

**Insuficiente:** “ver docs de arquitetura”, link de pasta sem seção, ou referências que contradizem o corpo da issue.

**Checagem da IA:** todo caminho citado existe. Se um ADR citado for só candidato em `05`, a issue diz “default da spec, ADR não assinado”.

### D7. Critérios de aceite — M

**Exigido:** critérios numerados e objetivamente verificáveis.

**Suficiente:** Dado/Quando/Então ou equivalente. Inclui comportamento de falha quando a spec o define. Usa fixtures ou comandos que um revisor pode reexecutar.

**Insuficiente:** “código limpo”, “funciona como esperado”, “a demo parece boa”, ou critérios que exigem API não oficial ao vivo quando uma fixture comprovaria o contrato.

**Checagem da IA:** cada critério tem passa/falha observável. Nenhum critério depende de número não documentado ou host sem nome.

### D8. Estratégia de teste e validação — M

**Exigido:** como o agente de código e o revisor vão provar os critérios de aceite.

**Suficiente:** nomeia o tipo de teste (unitário, contrato, replay de fixture, lint/build), comandos, e o que explicitamente não é exigido (por exemplo, sem chamada Webmotors ao vivo).

**Insuficiente:** “adicionar testes” sem comando, ou estratégia que não roda no CI ou localmente sem credenciais não declaradas.

**Checagem da IA:** a estratégia bate com o tipo da issue. Bugs incluem teste de regressão. Spikes incluem o artefato de decisão que devem produzir.

### D9. Dependências e pré-requisitos — M

**Exigido:** issues predecessoras, artefatos exigidos, e `nenhuma` se for de fato independente.

**Suficiente:** cada dependência é um ID de issue, um documento, um ambiente ou um ID de decisão. Sequencial vs paralelo está claro.

**Insuficiente:** Dependências em branco, “depois do backend”, ou dependência escondida de Bronze/Terraform/fixtures inacabados.

**Checagem da IA:** todo predecessor listado existe ou está marcado como pré-requisito de decisão/acesso. Predecessores não resolvidos mantêm a issue fora de execução mesmo que o texto esteja READY.

### D10. Segurança e custo — C

**Aplica quando:** a issue toca segredos, IAM, dados públicos, PII, rede, recursos cloud ou dependências que podem criar custo ocioso.

**Exigido:** tratamento de segredo, classificação de dado e guardrails de custo.

**Suficiente:** declara o que nunca deve ser commitado ou logado, qual principal IAM pode agir, e quais recursos de custo ocioso continuam proibidos.

**Insuficiente:** “ser seguro”, ou issue ADP que nunca menciona credenciais de ingest vs task roles.

**Checagem da IA:** se a issue pode expor PII de vendedor, cookies ou chaves AWS, o critério está presente e específico. Issues de docs só de copy-edit podem marcar `N/A`.

### D11. Evidência esperada de implementação — M

**Exigido:** o pacote de evidência que o agente de código deve devolver. Ver DoD.

**Suficiente:** arquivos, comandos, amostras de contrato e notas de limitação conhecida que um revisor pode inspecionar sem entrevistar o autor.

**Insuficiente:** “abrir um PR”.

**Checagem da IA:** Evidência esperada está presente e consistente com a Estratégia de teste.

### D12. Decisões não resolvidas — M

**Exigido:** Perguntas em aberto é `nenhuma`, ou toda pergunta restante está classificada como detalhe de implementação do agente de código.

**Suficiente:** perguntas de produto, arquitetura, jurídico, custo, identidade, grão e contrato estão fechadas ou a issue está bloqueada.

**Insuficiente:** “TBD”, “o agente pode decidir hosting”, “escolher Cognito ou local”, “escolher mínimo de n”.

**Checagem da IA:** qualquer pergunta material em aberto → não READY.

### D13. Acesso e ambiente — C

**Aplica quando:** a validação precisa de AWS, Docker, credenciais Webmotors ou host deployado.

**Exigido:** qual acesso é necessário, e se existe caminho de fixture se o acesso ao vivo estiver ausente.

**Suficiente:** issues seguras para CI declaram que rodam sem segredos. Issues de cloud ao vivo declaram a conta/role necessária e ficam `BLOCKED` se esse acesso estiver indisponível.

**Insuficiente:** “rodar contra produção” sem plano de credencial.

**Checagem da IA:** se o acesso exigido está indisponível e nenhum substituto de fixture permitido está especificado → `BLOCKED`.

### D14. Tamanho e independência — M

**Exigido:** a issue é uma unidade verificável.

**Suficiente:** um agente de código consegue terminá-la sem desenhar um plano vizinho. As regras de split do framework são respeitadas.

**Insuficiente:** trabalho de lake ADP + consume da SPA misturados; decisão + implementação misturadas; “implementar L3”.

**Checagem da IA:** se dois grupos de aceite puderem ir a produção de forma independente, a issue é ampla demais.

---

## 3. Bloqueios duros

Marque `BLOCKED` se qualquer um destes for verdadeiro, mesmo quando a prosa parecer completa:

1. Uma decisão arquitetural ou de produto não resolvida é exigida (Q1, host Q3 sem nome, mínimo de n de AMI, mudança não assinada em candidato a ADR, mapeamento `vehicle_config_id` não especificado).
2. Uma issue predecessora de implementação não está Done.
3. Credenciais, infraestrutura ou acesso exigidos estão indisponíveis e nenhum substituto de fixture permitido está especificado.
4. Um contrato ou fixture exigido ainda não existe.
5. A issue pede ao agente de código para redesenhar a arquitetura.

Marque `NEEDS_REFINEMENT` se o bloqueio for só redação incompleta: fora de escopo faltando, critérios de aceite vagos, referências ausentes, ou linguagem de DoR/DoD misturada.

---

## 4. Decisões vs detalhes do agente de código

**Devem ser resolvidas antes de READY**

- Regras de produto e números de BR
- Modelo de identidade, alvo de hosting, modelo de persistência
- Grão, chaves de identidade, estados de observação, semântica de ask/venda
- Versões de contrato e mudanças breaking de campo
- Plano de runtime: esta app vs trabalho ADP no `carscope-data`
- Caminho de consume Gold público vs privado
- Política de publicação de fixture
- Qualquer serviço cloud novo ou recurso de custo ocioso
- Mínimos de tamanho de amostra de AMI
- Postura jurídica diante de APIs não oficiais

**Podem ficar com o agente de código**

- Nomes internos de função e arquivo dentro do lar de módulo declarado
- Organização de casos de teste, desde que comandos e contratos exigidos passem
- Redação de mensagem de log, se campos exigidos e redação de segredo estiverem especificados
- Chamadas equivalentes de biblioteca que não mudam contratos, classe de custo ou postura de segurança
- Nomes de variável local, posicionamento de pasta já declarado pela issue

Se um “detalhe” mudaria contrato, BR, IAM, classe de custo ou comportamento visível ao usuário, não é detalhe.

---

## 5. Pontuação

Uma nota de cobertura é opcional e só diagnóstica.

| Nota | Significado |
|-------|---------|
| 0 | Ausente |
| 1 | Presente, mas insuficiente |
| 2 | Suficiente |

Regras:

- READY exige todo critério aplicável em 2.
- Qualquer critério obrigatório em 0 ou 1 → não READY.
- Qualquer bloqueio duro → `BLOCKED`, independente do total.
- Um total de 24/28 não compensa critérios de aceite faltando, Q1 não resolvida ou validação ausente.

Não publique a nota numérica como status de prontidão. Publique `DRAFT` / `NEEDS_REFINEMENT` / `BLOCKED` / `READY`.

---

## 6. Checklist que o agente gerente preenche

```text
Issue:
D1 Objetivo                          M   PASS/FAIL
D2 Contexto                          M   PASS/FAIL
D3 Escopo / Fora de escopo           M   PASS/FAIL
D4 Requisitos funcionais             C   PASS/FAIL/NA
D5 Requisitos técnicos               M   PASS/FAIL
D6 Referências                       M   PASS/FAIL
D7 Critérios de aceite               M   PASS/FAIL
D8 Estratégia de teste               M   PASS/FAIL
D9 Dependências                      M   PASS/FAIL
D10 Segurança e custo                C   PASS/FAIL/NA
D11 Evidência esperada               M   PASS/FAIL
D12 Perguntas em aberto classificadas M  PASS/FAIL
D13 Acesso / ambiente                C   PASS/FAIL/NA/BLOCKED
D14 Tamanho e independência          M   PASS/FAIL
Bloqueios duros                      nenhum / listados
Prontidão                            DRAFT | NEEDS_REFINEMENT | BLOCKED | READY
```

---

## 7. Exemplos de passe e falha

Títulos e corpos de issue nestes exemplos seguem a regra pt-BR. IDs de spec e caminhos permanecem inalterados.

### Passa — “Alinhar defaults de saúde da Lambda ao BR-01”

A issue diz: alterar defaults de `infra/lambda/handler.mjs` para thresholds 35/50/65, incluir `veiculos: []` e `valorEntradaDisponivel`, manter `USER#default`, não adicionar Cognito. O aceite cita BR-01 e `03` §2.4. Os testes cobrem defaults vazios no GET e round-trip de `veiculos` no PUT. Fora de escopo: CORS, hosting, identidade. Referências: PRD FR-AP-04, arquitetura `03` §2.4, handler atual. Perguntas em aberto: nenhuma.

Resultado: `READY` quando o corpo da issue estiver completo. Q1 não bloqueia esta correção.

### Falha — “Implementar Market Intelligence”

O objetivo é uma fase inteira. Sem mínimo de n. Sem contrato Gold. Mistura marts dbt e gráficos da SPA. O n-gate de AMI não está documentado.

Resultado: `BLOCKED` pelo mínimo de n ausente e pelo contrato Gold de AMI ausente; também amplo demais.

### Falha — “Processar Bronze no Fargate”

Sem contrato Bronze, sem fixture, sem escolha de imagem/runtime, sem dizer que a Webmotors não deve ser chamada, sem comportamento do gate de qualidade.

Resultado: `NEEDS_REFINEMENT` se esses campos só não foram escritos e os predecessores existem; `BLOCKED` se Bronze/fixtures/Terraform ainda não existem.

### Falha — nota alta, critério duro ausente

Todos os campos de prosa estão preenchidos. Os critérios de aceite dizem “o Silver parece correto”.

Resultado: `NEEDS_REFINEMENT`. A nota não salva D7.
