# Simulador de Impacto Financeiro para Compra de Veículo

Aplicação SPA 100% client-side para simular o impacto financeiro da compra de um veículo no orçamento mensal do usuário. Permite criar cenários de compra independentes, comparar resultados visualmente e identificar o cenário financeiramente mais saudável.

## Decisão de Framework

**Framework escolhido: React + Vite + Tailwind CSS**

Justificativa:
- Os documentos de demanda e revisão crítica **já especificam** React + Vite + Tailwind CSS + Recharts
- É uma SPA com alta interatividade (recálculo em tempo real a cada tecla)
- Requer customização visual premium (dark/light mode, gráficos interativos, badges de saúde financeira)
- Não há backend — 100% localStorage

> [!IMPORTANT]
> **Desvio do skill reference**: O skill sugere ECharts, porém os documentos de demanda e revisão crítica especificam **Recharts** explicitamente. Vou seguir a especificação do projeto (Recharts) conforme solicitado pelo usuário. Da mesma forma, a demand-app pede **Lucide React** para ícones (já alinhado com o skill).

## Proposed Changes

### Etapa 1: Scaffolding & Core Infrastructure

#### [NEW] Projeto Vite + React + Tailwind

Inicialização do projeto com `npx create-vite`, instalação de dependências:
- `react`, `react-dom`
- `tailwindcss` (v4 — setup via `@tailwindcss/vite`)
- `recharts`
- `lucide-react`

#### [NEW] `src/hooks/useLocalStorage.js`
Hook customizado para persistência automática no localStorage com sincronização bidirecional.

#### [NEW] `src/context/AppContext.jsx`
Context provider global contendo:
- Estado do orçamento (receitas + despesas fixas)
- Lista de cenários de veículos
- Meta financeira mínima
- Preferência de tema (dark/light)
- Funções de CRUD para despesas e cenários

#### [NEW] `src/index.css`
Design system completo seguindo a paleta Zinc/shadcn:
- Importação de Google Fonts (DM Sans + JetBrains Mono)
- Variáveis CSS para cores light/dark
- Utilitários base (cards, badges, inputs)

---

### Etapa 2: Layout & Navegação

#### [NEW] `src/App.jsx`
Layout principal com:
- Header com título + toggle dark/light mode (Sun/Moon)
- Navegação por tabs (Orçamento | Cenários | Dashboard | Análise)
- Wrapper responsivo `max-w-[1600px] mx-auto`

#### [NEW] `src/components/ThemeToggle.jsx`
Toggle de tema com ícones Lucide (Sun/Moon), classe `dark` no `<html>`.

---

### Etapa 3: Módulo de Cadastro Financeiro

#### [NEW] `src/components/BudgetPanel.jsx`
Painel "Meu Orçamento" com:
- Inputs para Salário Líquido e Outras Receitas
- Resumo de receita total com KPI card
- Lista dinâmica de despesas fixas

#### [NEW] `src/components/ExpenseManager.jsx`
Gerenciador de despesas fixas:
- Formulário inline para adicionar (Nome, Categoria via select, Valor)
- Lista de despesas com botões Editar/Remover
- Categorias pré-definidas: Aluguel, Internet, Alimentação, Academia, Streaming, Cartão de Crédito, Investimentos, Transporte, Outros
- Validação numérica em tempo real
- Total de despesas fixas exibido no rodapé

---

### Etapa 4: Módulo de Cenários de Veículos

#### [NEW] `src/components/ScenarioList.jsx`
Lista de cenários com botão "Novo Cenário":
- Cada cenário renderizado como card independente
- Identificação visual (nome do veículo + marca + ano)
- Botões de Editar/Duplicar/Remover

#### [NEW] `src/components/ScenarioForm.jsx`
Formulário de cenário com seções:
- **Veículo**: Nome, Marca, Modelo, Ano, Valor do Veículo
- **Compra**: Entrada, Valor Financiado (calculado = Valor - Entrada), Parcela Mensal
- **Custos Mensais**: Seguro, IPVA (mensal), Combustível, Manutenção, Estacionamento, Pedágios, Outros

#### [NEW] `src/components/ScenarioCard.jsx`
Card resumo de cada cenário com:
- Custo mensal total do veículo
- Saldo restante calculado
- % renda comprometida (total e apenas veículo)
- Badge de saúde financeira (Excelente/Boa/Atenção/Crítica)
- Indicador de meta atingida ✓/✗

---

### Etapa 5: Motor de Cálculo & Indicadores

#### [NEW] `src/utils/calculations.js`
Funções puras de cálculo:
```
receitaTotal = salario + outrasReceitas
despesasFixasTotais = soma(despesas)
custoMensalVeiculo = parcela + seguro + ipva + combustivel + manutencao + estacionamento + pedagios + outros
saldoRestante = receitaTotal - despesasFixasTotais - custoMensalVeiculo
pctRendaComprometidaTotal = ((despesasFixasTotais + custoMensalVeiculo) / receitaTotal) * 100
pctRendaComprometidaVeiculo = (custoMensalVeiculo / receitaTotal) * 100
```

#### [NEW] `src/utils/healthClassifier.js`
Classificação de saúde financeira baseada no % de renda comprometida:
- **Excelente**: ≤ 60% — `emerald`
- **Boa**: 61-70% — `blue`
- **Atenção**: 71-80% — `amber`
- **Crítica**: > 80% — `rose`

Os limites serão configuráveis pelo usuário.

---

### Etapa 6: Dashboard Comparativo & Gráficos

#### [NEW] `src/components/Dashboard.jsx`
Tela principal de comparação com:
- **KPI Cards**: Resumo consolidado (melhor cenário, pior cenário, média de saldo)
- **Tabela comparativa**: Todos os cenários lado a lado
- **Gráficos Recharts**:
  1. Gráfico de pizza — Distribuição do orçamento (despesas fixas vs custos veículo vs saldo) para o cenário selecionado
  2. Gráfico de barras agrupado — Comparação entre cenários (saldo restante, custo veículo, % comprometimento)
- Indicadores visuais de meta atingida por cenário

---

### Etapa 7: Metas & Análise de Sensibilidade

#### [NEW] `src/components/GoalSetting.jsx`
Campo para definir meta mínima de saldo mensal (ex: R$ 1.500). Exibição de quais cenários atendem a meta.

#### [NEW] `src/components/SensitivityAnalysis.jsx`
Análise interativa:
- Seletor de cenário base
- Slider para variar o valor da parcela (range dinâmico)
- Gráfico de linha (Recharts) mostrando como o saldo mensal varia conforme a parcela muda
- Linha de referência visual na meta definida
- Identificação do valor máximo de parcela aceitável

---

## Estrutura Final do Projeto

```
branding-new-car/
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── index.css
│   ├── context/
│   │   └── AppContext.jsx
│   ├── hooks/
│   │   └── useLocalStorage.js
│   ├── utils/
│   │   ├── calculations.js
│   │   └── healthClassifier.js
│   └── components/
│       ├── ThemeToggle.jsx
│       ├── BudgetPanel.jsx
│       ├── ExpenseManager.jsx
│       ├── ScenarioList.jsx
│       ├── ScenarioForm.jsx
│       ├── ScenarioCard.jsx
│       ├── Dashboard.jsx
│       ├── GoalSetting.jsx
│       └── SensitivityAnalysis.jsx
├── demand-app.md
├── funcional-context.md
└── critical-review.md
```

## Acceptance Criteria (do skill)

- [ ] CSS hover transitions são suaves
- [ ] Valores financeiros formatados com `R$` e separadores corretos
- [ ] Dark mode toggle funciona corretamente e estilos são consistentes
- [ ] Inputs possuem estados de loading/disabled quando aplicável
- [ ] Layout responsivo que se adapta a diferentes telas
- [ ] Gráficos Recharts renderizam corretamente e são interativos
- [ ] Persistência localStorage funcional (dados sobrevivem reload)
- [ ] Cálculos em tempo real a cada alteração de input
- [ ] Dashboard visualmente atrativo e premium

## Verification Plan

### Automated Tests
- `npm run build` — Verificar que a aplicação compila sem erros

### Visual Verification
- Abrir a aplicação no browser via `browser_subagent` para verificar:
  - Renderização correta dos componentes
  - Toggle dark/light mode
  - Criação de cenários e cálculos em tempo real
  - Gráficos no dashboard
  - Responsividade

## Open Questions

> [!NOTE]
> **Chat com Gemini**: O skill sugere oferecer uma interface de chat com Gemini Data Analytics. Como esta aplicação é 100% client-side sem backend e sem dados em BigQuery, essa funcionalidade não se aplica. Se futuramente desejar adicionar, precisaríamos de um backend proxy.
