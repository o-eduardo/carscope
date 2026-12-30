# Definition of Done

**Gate:** depois da implementação, antes da issue ser considerada completa.  
**Não é este gate:** [Definition of Ready](02-definition-of-ready.md).  
**Companheiro:** [Template de especificação de issue](03-issue-specification-template.md) · [Framework](01-backlog-engineering-framework.md)

READY significa que a issue pode começar. DONE significa que o resultado bate com a issue, as specs e este checklist.

Original em inglês: [`../04-definition-of-done.md`](../04-definition-of-done.md). Em divergência, prevalece o original.

---

## 1. Critérios universais de Done

Uma issue só está Done quando todos os itens aplicáveis passam.

| ID | Critério | Condição de passe |
|----|-----------|----------------|
| DONE-1 | Escopo | Todo requisito no escopo está implementado. Nenhum trabalho fora de escopo entrou, salvo registro como issue de follow-up |
| DONE-2 | Aceite | Todo critério de aceite está Pass, com evidência |
| DONE-3 | Testes | A estratégia de teste da issue rodou. As suítes exigidas estão verdes. Comportamento novo tem cobertura automatizada, salvo spike documentado |
| DONE-4 | Arquitetura | As restrições travadas continuam valendo. Nenhuma decisão silenciosa de produto ou arquitetura |
| DONE-5 | Segurança | Sem segredos, cookies, JWTs, dumps brutos de anúncio ou dados de contato de vendedor em git, logs, fixtures ou evidência |
| DONE-6 | Docs | Docs voltados a usuário ou operador mudaram quando comportamento, setup ou status de capacidade mudou. Labels de status continuam honestos |
| DONE-7 | Evidência | O agente de código devolveu o pacote de evidência da §3 |
| DONE-8 | Review | Um revisor ou agente de validação conferiu o resultado contra a issue original, não contra uma issue reescrita |
| DONE-9 | Follow-ups | Trabalho restante está listado como issues novas ou limitações explícitas. Não está escondido no PR |

Se qualquer item DONE falhar, a issue não está Done. Não há crédito parcial.

---

## 2. Critérios de Done por tipo

### Feature / issue de implementação

- O código vive no diretório de módulo declarado.
- Contratos permanecem compatíveis para trás, salvo se a issue autorizou bump de versão.
- Testes de domínio existentes continuam passando quando a issue toca engines da Application Platform.

### Tarefa técnica

- O resultado operacional existe: workflow, IaC, fixture ou resultado de chore.
- Sem mudança de comportamento de produto, salvo se a issue disse isso.

### Bug

- A falha reportada não reproduz mais.
- Um teste de regressão falha no comportamento antigo e passa no fix, salvo se a issue documentar por que a automação é impossível.

### Pesquisa / spike

- O spike **não** entrega comportamento de produção, salvo se a issue permitiu explicitamente um protótipo descartável.
- O entregável é uma nota de decisão: opções, recomendação, riscos não resolvidos, e se um ADR ou issue de follow-up é necessário.
- O time-box ou scope-box da issue foi respeitado.

### Decisão de arquitetura

- `docs/adr/NNNN-short-title.md` existe e segue [`docs/adr/README.md`](../../adr/README.md).
- Status é `Proposed` ou `Accepted`, conforme a issue exigiu.
- As consequências nomeiam as issues que ficam desbloqueadas ou recém-restringidas.

### Pai Épico / Feature

Pais só estão Done quando as issues filhas de implementação estão Done. Um pai nunca é atribuído a um agente de código.

---

## 3. Pacote de evidência que o agente de código deve devolver

O PR ou comentário de conclusão deve incluir o seguinte, escrito em pt-BR quando for prosa para revisão humana:

1. **Arquivos criados ou modificados** — só caminhos, agrupados por propósito.
2. **Testes executados e resultados** — comandos exatos e contagens de passa/falha.
3. **Matriz de aceite** — cada critério da issue marcado Pass/Fail com ponteiro para a evidência.
4. **Decisões técnicas tomadas** — só detalhes de agente de código permitidos pela DoR. Decisões materiais devem ser listadas como “nenhuma” ou como evento de parar-e-perguntar.
5. **Resultados de validação** — amostras de contrato, saídas de fixture, capturas ou transcripts de comando sem segredos.
6. **Atualizações de documentação** — caminhos, ou `nenhuma` com motivo.
7. **Limitações conhecidas** — o que ainda não funciona.
8. **Trabalho restante** — issues de follow-up ou `nenhuma`.
9. **Confirmação de segurança** — declaração de que a evidência não contém segredos nem PII de anúncio.

Evidência faltando é falha de Done, mesmo que o código pareça funcionar.

---

## 4. Regras de Done por domínio

### Application Platform

- Números de BR permanecem os dos engines canônicos e de `docs/regras *.md`, salvo se a issue autorizou mudança de regra.
- `npm test` existente continua verde.
- Mudanças de UI mantêm honesta a linguagem Implemented vs Planned.

### Automotive Data Platform

- Issues de ingest nunca gravam Gold `*_latest`.
- Issues de processamento nunca chamam a Webmotors e nunca recebem cookies de ingest.
- Issues de replay comprovam rebuild derivado só a partir de Bronze.
- Gates de qualidade falhos deixam o `*_latest` anterior intacto.
- Replay de observação substitui o lote; não duplica fatos.
- `no_longer_observed` nunca é rotulado como vendido.
- PII de vendedor fica fora do Gold destinado à SPA.

### Infraestrutura

- Sem recursos de custo ocioso proibidos no MVP: NAT Gateway, MWAA, Fargate always-on, Secrets Manager para jobs de processamento.
- Task definitions não usam tags `latest` flutuantes.
- IAM bate com o plano: ingest, operador Airflow, task Fargate, leitura pública de Gold.

---

## 5. Avaliação do revisor

O revisor compara o resultado com a **issue READY original**.

| Achado | Ação |
|---------|--------|
| Todos os itens DONE passam | Marcar Done |
| Falha de aceite, corrigível dentro do escopo | Voltar para In Progress |
| Agente mudou contrato ou BR sem autorização | Rejeitar; reabrir refinamento |
| Agente parou numa ambiguidade material | Não punir. Mover a issue para `BLOCKED` ou `NEEDS_REFINEMENT` |
| Evidência faltando | Não está Done |
| Trabalho extra fora de escopo | Pedir split ou revert; não aceitar scope creep em silêncio |

O revisor não inventa critérios de aceite novos depois do fato. Se a issue estava subespecificada, o defeito está na prontidão, e a issue volta ao refinamento.

---

## 6. O que Done não exige

- Future-proofing perfeito
- Implementar o próximo épico
- Chamadas Webmotors ao vivo quando fixtures comprovam o contrato
- Deploy em cloud, salvo se os critérios de aceite da issue exigirem
- Reescrever documentos de arquitetura para bater com uma implementação não autorizada
