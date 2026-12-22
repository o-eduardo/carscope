# Crítica de PO — Metas de Aporte Mensal e Limites de Saúde Financeira

> Análise de dois problemas encontrados na aplicação: (1) duplicidade do campo "Aporte Mensal" entre as abas **Orçamento** e **Metas**, sem nenhuma relação visível entre eles; (2) a seção **Limites de Saúde Financeira** (aba Metas) é vaga e pouco funcional. Este documento critica o estado atual, explica de onde vêm os números que hoje aparecem na tela, e propõe uma solução.

---

## 1. Problema — Duplicidade do "Aporte Mensal"

Hoje existem **dois campos diferentes** para "aporte mensal", em **duas abas diferentes**, com nomes quase idênticos:

| Campo | Onde fica | Label na tela | O que realmente é |
|---|---|---|---|
| `budget.aporteInvestimento` | Aba **Orçamento** (`src/components/BudgetPanel.jsx:176-196`) | "Aporte de Investimento Mensal" | O valor **real/atual** que o usuário reserva todo mês. Entra de fato nas contas. |
| `goals.metaAporte` | Aba **Metas** (`src/components/GoalSetting.jsx:99-123`) | "Meta de Aporte Mensal (R$)" — com o texto "Mínimo mensal de investimento" | Um **valor-alvo/meta**, teoricamente diferente do primeiro, mas descrito com quase as mesmas palavras. |

**Por que isso é um problema:**

- Os dois campos usam a palavra "aporte mensal" e a mesma unidade (R$/mês). Não há nada na interface que deixe claro que um é "o que eu já faço" e o outro é "o que eu deveria fazer". Um usuário comum vai preencher os dois pensando que são a mesma coisa, ou vai ficar sem saber qual preencher primeiro.
- Eles **nunca são comparados entre si** em lugar nenhum do código. Ou seja, o app pede para o usuário informar uma meta de aporte, mas nunca diz se ele está atingindo essa meta.
- Existe inclusive uma função **morta** (nunca chamada em nenhum lugar da aplicação) que sugere que essa comparação já foi planejada e abandonada:

```51:53:src/utils/healthClassifier.js
export function meetsInvestmentGoal(compromissoAporte) {
  return compromissoAporte === 0;
}
```

  Vale notar que, mesmo se essa função fosse usada, ela estaria comparando a coisa errada: `compromissoAporte` (`src/utils/calculations.js:76-78`) mede quanto da reserva de investimento é "engolido" pelo custo do carro quando a sobra livre não é suficiente — não tem relação com `metaAporte`. Ou seja, o conceito de "meta de aporte atingida" nunca chegou a ser implementado de verdade, apesar de existir um campo de meta pedindo esse valor ao usuário há tempo.
- O único lugar onde `metaAporte` é efetivamente usado é para projetar quanto tempo falta para juntar uma entrada maior (`src/utils/scenarioViability.js:84-95`, função `projectEntradaTimeline`) e num texto no resumo do plano de ação (`src/components/decision-center/ActionPlanSummary.jsx:49`). Em nenhum desses usos o valor real (`aporteInvestimento`) é comparado com a meta — a meta é tratada como se já fosse o valor real, o que é uma inconsistência conceitual.

**Resumo da crítica:** dois campos quase-sinônimos, em telas diferentes, um usado nas contas reais e outro usado apenas numa projeção de prazo — sem nenhum vínculo, comparação ou indicação de progresso entre eles.

---

## 2. De onde vem a informação de "meta atingida"?

Esse foi um ponto de confusão citado explicitamente: não fica claro de onde vem a informação de que uma meta foi "atingida".

Hoje, o único indicador de "meta atingida" que existe na aplicação é sobre a **meta de lazer** (não a de aporte), e aparece no card "Atendem meta de lazer: X de Y cenários" no Dashboard:

```6:29:src/components/decision-center/FinancialSituationSection.jsx
function MetaProgressBar({ atendem, total }) {
  const pct = total > 0 ? (atendem / total) * 100 : 0;

  return (
    <div className="kpi-card">
      ...
      <span className="kpi-label">Atendem meta de lazer</span>
      ...
```

A cadeia de cálculo por trás desse número é:

1. Para cada cenário, calcula-se `margemLazer` = renda total − despesas fixas − aporte de investimento − custo mensal do carro (`src/utils/calculations.js:67-69`).
2. Compara-se `margemLazer` com `goals.metaLazer` através de `meetsLeisureGoal` (`src/utils/healthClassifier.js:46-49`).
3. Isso é feito cenário a cenário dentro de `buildScenarioEnrichedList` (`src/utils/decisionCenter.js:40-73`), que alimenta o card do Dashboard.

**O problema:** nada disso é visível para o usuário na tela. Ele só vê o resultado final ("4 de 7 cenários"), sem ver a fórmula, os valores usados, ou de onde veio o número. Além disso, esse mecanismo de "meta atingida" existe **apenas para a meta de lazer** — não existe equivalente para a meta de aporte, reforçando o problema do item 1: o usuário informa uma meta de aporte, mas o app nunca diz se ele está cumprindo essa meta.

---

## 3. Proposta — Unificar o Aporte Mensal na aba Orçamento

**Direção da solução:** em vez de manter os dois campos separados em abas diferentes, unificar a experiência em um único card, na aba **Orçamento** — que é o lugar natural onde o usuário já lança valores reais de entrada e saída de dinheiro.

### 3.1 Novo card único: "Aporte de Investimento Mensal"

Local: `src/components/BudgetPanel.jsx`, substituindo o bloco atual (linhas 176-196).

O card passa a ter **dois campos lado a lado**:

- **Valor atual** — o campo que já existe hoje (`budget.aporteInvestimento`), continua sendo o valor usado nos cálculos reais (`calcSaldoBase`, gráfico de pizza do Dashboard, `parcelaMaxSaudavel` do `ActionPlanPanel`).
- **Meta mensal** — novo campo editável ali mesmo, pré-preenchido com a sugestão automática de 20% da renda líquida (reaproveitando `calcMetasSugeridas`, já existente em `src/utils/calculations.js:21-28`), mapeado para o mesmo dado `goals.metaAporte` que já existe hoje.

Entre os dois campos, um indicador de status simples e visual:

- ✅ **"Meta atingida"** — quando o valor atual ≥ meta.
- ⚠️ **"Faltam R$ X/mês para a meta"** — quando o valor atual < meta, mostrando a diferença exata.

Essa comparação passa a ser feita por uma nova função, no lugar da função morta atual:

```js
// src/utils/healthClassifier.js — substitui meetsInvestmentGoal (nunca usada)
export function meetsAporteGoal(aporteAtual, metaAporte) {
  if (metaAporte == null || metaAporte === '') return null;
  return Number(aporteAtual) >= Number(metaAporte);
}
```

### 3.2 O que muda na aba Metas

A aba **Metas** deixa de ter um input duplicado para aporte. No lugar do formulário duplicado (`GoalSetting.jsx:99-123`), ela passa a exibir esse valor apenas como **referência de leitura** (o valor já configurado na aba Orçamento, com link "Editar na aba Orçamento"), mantendo o foco da aba Metas na meta de lazer e nos limites de saúde financeira — que são, de fato, específicos dela.

O dado `goals.metaAporte` continua existindo na mesma estrutura (usado por `projectEntradaTimeline`), apenas a **edição principal** passa a acontecer no card do Orçamento — eliminando a duplicidade de UI sem quebrar os cálculos existentes.

### 3.3 Rastreabilidade da "meta atingida"

Tanto no novo indicador de aporte (Orçamento) quanto no card "Atendem meta de lazer" (Dashboard), adicionar um pequeno ícone/expansor "Como isso é calculado?" que mostra a conta com os números reais do usuário, por exemplo:

```
Renda total:            R$ 5.000
(–) Despesas fixas:     R$ 2.000
(–) Aporte investido:   R$   500
(–) Custo do carro:     R$   800
──────────────────────────────
Sobra livre:            R$ 1.700   ✅ ≥ Meta de lazer (R$ 1.500)
```

Isso resolve diretamente o ponto levantado de "não ficou claro de onde vem a informação de que atingiu a meta" — a fórmula passa a estar visível e ligada aos números reais do próprio usuário, não escondida em código.

---

## 4. Problema — "Limites de Saúde Financeira" vago e pouco funcional

Seção atual, na aba Metas:

```168:224:src/components/GoalSetting.jsx
<div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl">
  <div>
    <label className="input-label">
      <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1.5" />
      Excelente (até %)
    </label>
    <input type="number" ... />
  </div>
  ...
```

**Crítica:**

- São 3 caixas de número isoladas ("Excelente", "Boa", "Atenção"), cada uma só com um "%" solto — sem nenhuma explicação de **percentual de quê**, até o usuário ler a frase estática no rodapé da seção.
- O percentual representa "custo mensal do veículo ÷ sobra livre" (`calcPctVeiculoSobreSobra`, `src/utils/calculations.js:71-74`), mas essa definição nunca aparece de forma clara perto dos campos.
- É um número **completamente abstrato**: o usuário digita "80%" sem noção do que isso significa em reais para a vida dele. Ninguém pensa em termos de "66% da minha sobra livre" — pensa em "posso gastar até R$ 900 por mês com o carro".
- Essa configuração só é usada de fato na barra "Comprometimento da sobra livre", dentro da aba Análise Inteligente de Compra (`src/components/ActionPlanPanel.jsx:410-432`) — mas essa conexão não é visível para quem está configurando os limites na aba Metas. O usuário configura um limite "no escuro", sem ver o efeito prático.

### 4.1 Proposta — explicação em R$ + slider visual único

Substituir a seção atual por uma versão mais concreta e visual:

**a) Texto explicativo reforçado no topo**, deixando explícito o que está sendo configurado:

> "Estes limites definem quanto do custo mensal do carro (parcela + seguro + IPVA + manutenção + combustível) pode consumir da sua Sobra Livre (R$ [valor real do usuário, calculado na aba Orçamento]) antes de virar um alerta."

**b) Exemplo em R$ ao lado de cada zona**, calculado dinamicamente a partir da sobra livre real do usuário (via `calcSaldoBase`, já existente), por exemplo:

> Excelente → custo do carro até **R$ 850/mês**
> Boa → até **R$ 1.105/mês**
> Atenção → até **R$ 1.360/mês**
> Crítica → acima de **R$ 1.360/mês**

Isso transforma o abstrato "80%" em algo que o usuário reconhece instantaneamente.

**c) Trocar os 3 inputs numéricos isolados por um único slider de múltiplas faixas** (um range com 3 alças arrastáveis), com zonas coloridas correspondentes aos badges já usados no resto do app (verde = excelente, azul = boa, âmbar = atenção, vermelho = crítica). Arrastar cada alça atualiza em tempo real tanto o "%" quanto o valor em R$ equivalente, calculado a partir da sobra livre do usuário.

**d) Link de contexto** apontando para onde esse limite é usado na prática — um ícone/texto "Ver isso em ação na Análise Inteligente de Compra" perto da seção, redirecionando para a barra de comprometimento no `ActionPlanPanel`, fechando o ciclo entre "onde eu configuro" e "onde isso é aplicado".

---

## 5. Resumo de impacto por tela

| Tela | Mudança |
|---|---|
| **Orçamento** (`BudgetPanel.jsx`) | Card "Aporte de Investimento Mensal" passa a ter dois campos (Valor atual + Meta) lado a lado, com badge de status "Meta atingida" / "Faltam R$ X/mês". |
| **Metas** (`GoalSetting.jsx`) | Remove o input duplicado de meta de aporte (passa a ser só referência de leitura, com link para Orçamento). Seção "Limites de Saúde Financeira" reformulada: texto explicativo + valores em R$ + slider único de 3 faixas + link de contexto. |
| **Dashboard** (`FinancialSituationSection.jsx`) | Card "Atendem meta de lazer" ganha expansor "Como isso é calculado?" mostrando a fórmula com números reais. |
| **Análise Inteligente de Compra** (`ActionPlanPanel.jsx`) | Nenhuma mudança estrutural — passa a ser o destino do link de contexto vindo da aba Metas. |
| `src/utils/healthClassifier.js` | Função morta `meetsInvestmentGoal` é substituída por `meetsAporteGoal(aporteAtual, metaAporte)`, efetivamente usada na UI. |

Este documento cobre apenas a crítica e a proposta. A implementação de código (ajustes em `BudgetPanel.jsx`, `GoalSetting.jsx`, `healthClassifier.js`, `FinancialSituationSection.jsx` e `ActionPlanPanel.jsx`) é um passo seguinte, a ser feito após validação desta proposta.
