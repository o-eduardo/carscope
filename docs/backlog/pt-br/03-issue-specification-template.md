# Template de especificação de issue

Use este corpo nas futuras GitHub Issues. Não crie essas issues nesta fase.

**Idioma obrigatório:** título e todo o conteúdo da issue em **pt-BR**, para revisão humana. IDs de spec (`FR-*`, `NFR-*`, `BR-*`, `Q*`), caminhos de arquivo, comandos, nomes de contrato e tokens de status (`DRAFT`, `NEEDS_REFINEMENT`, `BLOCKED`, `READY`) permanecem como estão.

**Otimizado para:** um agente de código que deve implementar sem tomar decisões de produto ou arquitetura.  
**DoR:** [02-definition-of-ready.md](02-definition-of-ready.md)  
**DoD:** [04-definition-of-done.md](04-definition-of-done.md)

Copie de **Título** até **Status de prontidão**. Mantenha os títulos das seções estáveis para o agente gerente conseguir ler a issue.

As specs de arquitetura em inglês continuam autoritativas. A issue pode citá-las; em divergência, o original em inglês vence. A redação da issue, porém, é em pt-BR.

Original em inglês: [`../03-issue-specification-template.md`](../03-issue-specification-template.md).

---

## Template

```markdown
# Título
<!-- Obrigatório. Imperativo, específico, um único resultado. Exemplo: Gravar _ingest.json de Bronze para uma hunt local concluída. -->

## 1. Tipo da issue
<!-- Obrigatório. Um de: Épico | Feature | Implementação | Tarefa técnica | Bug | Spike | Decisão de arquitetura -->

## 2. Épico / Domínio
<!-- Obrigatório. Nome do épico e domínio: AP | ADP | AMI | Plataforma | Docs -->

## 3. Objetivo
<!-- Obrigatório. Uma ou duas frases. Resultado, não atividade. -->

## 4. Contexto de negócio ou técnico
<!-- Obrigatório. Estado atual, por que agora, o que falha se for pulado. Marque Implemented vs Planned com honestidade. -->

## 5. Escopo
<!-- Obrigatório. Entregáveis no escopo. Nomeie os diretórios quando souber: src/, infra/lambda/, infra/template.yaml. Trabalho ADP vive no carscope-data. -->

## 6. Fora de escopo
<!-- Obrigatório. Trabalho vizinho que o agente não deve começar. -->

## 7. Referências
<!-- Obrigatório. Links precisos: arquivo da spec + seção, contrato, ADR ou "default da spec, ADR não assinado", caminho de código. Prefira os originais em inglês em docs/brand-new-car-2.0/. -->

## 8. Requisitos funcionais
<!-- Condicional. Obrigatório quando comportamento ou contrato muda. Numerados RF-local-1... Use N/A só em chore puro, com motivo. -->

## 9. Requisitos técnicos
<!-- Obrigatório. Runtime, contratos, caminhos, IAM/segredos, custo, tecnologias proibidas. -->

## 10. Orientação de implementação
<!-- Condicional. Dicas permitidas e diretórios declarados. Não prescreva cada linha. Não esconda uma decisão. -->

## 11. Critérios de aceite
<!-- Obrigatório. Numerados, objetivos, passa/falha. Inclua comportamento de falha quando a spec definir. -->

## 12. Estratégia de teste
<!-- Obrigatório. Comandos, fixtures, o que não chamar, CI vs local. -->

## 13. Dependências
<!-- Obrigatório. IDs de issue, decisões, artefatos, acesso. Use `nenhuma` se for independente. Marque sequencial vs paralelo. -->

## 14. Restrições
<!-- Obrigatório. Arquitetura travada, BR, jurídico, segurança, custo. Repita só o que esta issue pode violar. -->

## 15. Evidência esperada
<!-- Obrigatório. O que o agente de código deve devolver. Alinhe com a DoD §3. -->

## 16. Definition of Done
<!-- Obrigatório. Aponte para docs/backlog/04-definition-of-done.md e acrescente checagens específicas da issue. Não copie a DoD inteira. -->

## 17. Perguntas em aberto
<!-- Obrigatório. `nenhuma`, ou itens classificados. Pergunta material impede READY. -->

## 18. Status de prontidão
<!-- Obrigatório. DRAFT | NEEDS_REFINEMENT | BLOCKED | READY. Se não estiver READY, liste os IDs da DoR que falharam. -->
```

---

## Guia de campos

### Título — Obrigatório

**Propósito:** identificar a unidade de trabalho em listas e na seleção do agente.

**Escreva:** verbo + objeto + restrição distintiva, em pt-BR.  
**Falha:** “Plataforma de dados”, “Corrigir coisas”, “Fase 2”, títulos que escondem dois resultados.

### 1. Tipo da issue — Obrigatório

**Propósito:** escolher a variante de DoR/DoD e se um agente de código pode receber o item.

**Escreva:** exatamente um tipo do framework.  
**Falha:** usar Feature para pai e para issue de implementação ao mesmo tempo; chamar spike de feature.

### 2. Épico / Domínio — Obrigatório

**Propósito:** colocar a issue em AP, ADP, AMI, Plataforma ou Docs, e sob um épico.

**Escreva:** `Épico: Ingestão Bronze · Domínio: ADP`  
**Falha:** sem domínio; dois domínios sem dono primário declarado.

### 3. Objetivo — Obrigatório

**Propósito:** declarar o resultado.

**Escreva:** resultado observável.  
**Falha:** repetir o título; misturar objetivos.

### 4. Contexto de negócio ou técnico — Obrigatório

**Propósito:** dar ao agente os fatos do estado atual que ele não pode inferir com segurança.

**Escreva:** o que existe hoje, qual lacuna da spec isto fecha, qual usuário ou operador é afetado.  
**Falha:** descrever Gold consume, hosting ou Cognito como já em execução; omitir o defeito que motivou um bug.

### 5. Escopo — Obrigatório

**Propósito:** limitar a mudança.

**Escreva:** entregáveis e diretórios permitidos.  
**Falha:** “conforme necessário”; planos inteiros; refactors silenciosos.

### 6. Fora de escopo — Obrigatório

**Propósito:** impedir implementação além do pedido.

**Escreva:** a próxima fatia, planos vizinhos e tentações conhecidas (Cognito, scrape ao vivo, UI de AMI, NAT, reescrita de rating).  
**Falha:** vazio; “qualquer outra coisa”.

### 7. Referências — Obrigatório

**Propósito:** apontar a autoridade sem colar specs inteiras.

**Escreva:** spec local (`02`/`03`/`05`) ou link para `carscope-data` `04`; caminhos de código; status do ADR.  
**Falha:** link só para pasta; citar `docs/implementation_plan.md` obsoleto como autoridade. A prosa da referência pode estar em pt-BR; o caminho do arquivo permanece o original.

### 8. Requisitos funcionais — Condicional

**Propósito:** listar o comportamento que o sistema deve exibir.

**Escreva:** afirmações numeradas e testáveis. Cite IDs de BR no trabalho sensível a regra.  
**Falha:** ensaio de design; requisitos que contradizem Fora de escopo.

### 9. Requisitos técnicos — Obrigatório

**Propósito:** amarrar runtime e contratos.

**Escreva:** ambiente, entradas/saídas, idempotência, arquivos de metadado, IAM, regras de segredo.  
**Falha:** “usar AWS”; omitir “não deve chamar a Webmotors” numa issue de processamento.

### 10. Orientação de implementação — Condicional

**Propósito:** reduzir retrabalho sem tirar o julgamento de engenharia.

**Escreva:** diretório do módulo, funções existentes a reutilizar, local da fixture, divisão já decidida pela issue.  
**Falha:** dump de código completo; “escolha Fargate ou local”; orientação que contradiz Requisitos técnicos.

### 11. Critérios de aceite — Obrigatório

**Propósito:** tornar o Done decidível.

**Escreva:** CA-1… com Dado/Quando/Então. Inclua casos negativos: falha de auth, falha do gate de qualidade, snapshot ausente.  
**Falha:** critério subjetivo; critério que depende de constante não documentada.

### 12. Estratégia de teste — Obrigatório

**Propósito:** dizer ao agente como provar os critérios de aceite.

**Escreva:** comandos de [`docs/development/setup.md`](../../development/setup.md) mais testes específicos da issue. Diga se o CI deve executá-los.  
**Falha:** “só checagem manual” em trabalho de contrato; exigir cookie ao vivo no CI.

### 13. Dependências — Obrigatório

**Propósito:** impedir que o gerente delegue cedo demais.

**Escreva:** IDs predecessores e IDs de decisão. Diga `paralelo com #N` quando for seguro.  
**Falha:** em branco; “depende do épico”.

### 14. Restrições — Obrigatório

**Propósito:** listar as poucas regras travadas que esta issue pode quebrar.

**Escreva:** 3–8 restrições.  
**Falha:** colar a arquitetura inteira; omitir NFR-SEC-SECRET na ingestão.

### 15. Evidência esperada — Obrigatório

**Propósito:** tornar a revisão possível.

**Escreva:** arquivos, comandos, amostras, capturas, notas de limitação.  
**Falha:** “PR aberto”.

### 16. Definition of Done — Obrigatório

**Propósito:** manter o gate de conclusão visível sem misturá-lo com a DoR.

**Escreva:** link para a DoD standalone mais 2–5 checagens específicas da issue.  
**Falha:** copiar critérios de prontidão para o Done; “código completo”.

### 17. Perguntas em aberto — Obrigatório

**Propósito:** forçar classificação.

**Escreva:** `nenhuma`, ou cada pergunta marcada como `detalhe-de-código` ou `bloqueio`.  
**Falha:** TBD escondido; perguntas em que o agente é mandado a “usar julgamento”.

### 18. Status de prontidão — Obrigatório

**Propósito:** seleção pelo gerente.

**Escreva:** um status e, se não estiver READY, os IDs da DoR que falharam.  
**Falha:** READY com bloqueio aberto; usar “open” do GitHub como prontidão.

---

## Regras de redação

- Escreva título, seções e prosa da issue em **pt-BR**.
- Cite IDs (`FR-ADP-23`, `BR-11`, `Q3`) em vez de parafraseá-los de forma frouxa.
- Não cole seções inteiras de arquitetura.
- Não inclua segredos, payloads reais de anúncio ou PII de vendedor.
- Uma issue, um pull request, salvo se a issue for um pai.
- Pais (Épico, Feature) usam os mesmos títulos de seção, mas a Orientação de implementação diz `não executável`.
- Specs de arquitetura em inglês continuam a autoridade. Não reescreva a issue a partir da tradução `pt-br/` se o original divergir.

---

## Exemplo mínimo preenchido

Veja a issue hipotética de Silver a partir de Bronze em [05-pilot-validation.md](05-pilot-validation.md). Esse exemplo é ilustrativo. Não é uma GitHub Issue autorizada.
