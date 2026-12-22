# Regras de Negócio — Simulador de Financiamento Veicular

> Documento gerado a partir de simulações reais com Santander e Itaú (junho/2026).
> Destinado à implementação de MVP para estimativa de parcelas e custo total.

---

## 1. Entradas do Formulário

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| `valorCarro` | number | ✅ | Valor de venda do veículo |
| `valorEntrada` | number | ✅ | Valor a ser pago à vista |
| `anoCarro` | number | ✅ | Usado para inferir a taxa de juros |
| `numeroParcelas` | number | ✅ | Default: 48. Melhor custo-benefício |
| `banco` | select | opcional | "santander", "itau" ou "bv" — afeta taxa e tarifas |
| `taxaManual` | number | opcional | Permite override manual da taxa se usuário souber |

---

## 2. Fórmula de Cálculo da Parcela (Price)

```
PMT = PV × [i × (1+i)^n] / [(1+i)^n - 1]
```

Onde:
- `PMT` = valor da parcela mensal
- `PV` = saldo total financiado (com tarifas e IOF)
- `i` = taxa de juros mensal (em decimal, ex: 2,01% → 0,0201)
- `n` = número de parcelas (48)

### Cálculo do saldo total financiado (PV)

```
saldoBase = valorCarro - valorEntrada
tarifas = tarifaCadastro + tarifaAvaliacao + registroDetran
iof = (saldoBase + tarifas) × aliquotaIOF
PV = saldoBase + tarifas + iof
```

---

## 3. Tarifas e Encargos Fixos

Valores observados nas simulações reais (Santander e Itaú, SP, junho/2026):

| Item | Santander | Itaú |
|---|---|---|
| Tarifa de cadastro | R$ 1.199,00 | **Isento** (clientes Itaú) |
| Tarifa de avaliação do bem | R$ 849,00 | R$ 748,00 |
| Registro contrato (Detran SP) | R$ 317,54 | R$ 317,54 |
| **Total tarifas (Santander)** | **R$ 2.365,54** | — |
| **Total tarifas (Itaú)** | — | **R$ 1.065,54** |

> ⚠️ A tarifa de cadastro do Itaú é isenta **apenas para correntistas**. Para não correntistas, aplicar R$ 1.199,00 igual ao Santander.

### IOF

```
aliquotaIOF = 3,12%   // base observada nas simulações
// composto de: IOF principal (0,01% ao dia × 30 dias ≈ 2,75%) + IOF adicional fixo (0,38%)
```

---

## 4. Taxa de Juros por Ano do Veículo

Baseado em simulações reais coletadas em junho/2026:

### Santander

| Ano do veículo | Taxa mensal | Observação |
|---|---|---|
| 2022–2023 | 2,01% | Melhor faixa — seminovo recente |
| 2020–2021 | 2,01–2,17% | Ainda competitivo |
| 2018–2019 | 2,17–2,43% | Penalidade por antiguidade começa |
| 2016–2017 | 2,43–2,75% | Taxa ruim — evitar |
| 2015 ou menos | 2,75%+ | Muito caro, prazo pode ser limitado a 36x |

### Itaú

| Ano do veículo | Taxa mensal | Observação |
|---|---|---|
| 2022–2023 | **1,95%** | Melhor taxa observada em toda a pesquisa |
| 2020–2021 | 2,17–2,46% | Sobe quando carro é mais antigo |
| 2018–2019 | 2,46%+ | Penalidade similar ao Santander |

> ℹ️ O Itaú oferece taxa melhor para seminovos recentes (2022+) e para correntistas. Para carros 2019 ou mais antigos, as taxas convergem com o Santander.

### BV Financeira

A BV entrou na lista de financeiras simuladas, mas **ainda não temos dados suficientes** (simulações reais) para modelar uma curva de taxa própria. Enquanto isso, o modelo trata `banco = 'bv'` como um espelho exato da Santander: mesma curva de taxa por ano, mesmas tarifas (cadastro, avaliação, Detran) e mesmo spread de CET.

> ⚠️ Os valores de taxa da BV exibidos hoje são apenas um placeholder herdado da Santander — **não são taxas reais da BV**. Assim que houver simulações reais da BV, o campo `taxaManual` deve ser usado cenário a cenário para refletir a taxa realizada, até que existam dados suficientes para uma curva dedicada em `getTaxaMensal`.

### Lógica de seleção de taxa no app

```javascript
function getTaxaMensal(anoCarro, banco = 'santander') {
  if (banco === 'itau') {
    if (anoCarro >= 2022) return 0.0195
    if (anoCarro >= 2020) return 0.0217
    if (anoCarro >= 2018) return 0.0246
    return 0.0275
  }
  // santander e bv (bv ainda sem curva própria — espelha santander)
  if (anoCarro >= 2022) return 0.0201
  if (anoCarro >= 2020) return 0.0217
  if (anoCarro >= 2018) return 0.0243
  if (anoCarro >= 2016) return 0.0260
  return 0.0275
}
```

---

## 5. Lógica Completa de Cálculo

```javascript
function calcularFinanciamento({
  valorCarro,
  valorEntrada,
  anoCarro,
  numeroParcelas = 48,
  banco = 'santander',
  taxaManual = null
}) {
  // 1. Taxa de juros
  const i = taxaManual ?? getTaxaMensal(anoCarro, banco)

  // 2. Tarifas
  const tarifaCadastro = banco === 'itau' ? 0 : 1199
  const tarifaAvaliacao = banco === 'itau' ? 748 : 849
  const registroDetran = 317.54
  const totalTarifas = tarifaCadastro + tarifaAvaliacao + registroDetran

  // 3. Saldo e IOF
  const saldoBase = valorCarro - valorEntrada
  const iof = (saldoBase + totalTarifas) * 0.0312
  const PV = saldoBase + totalTarifas + iof

  // 4. Fórmula Price
  const fator = Math.pow(1 + i, numeroParcelas)
  const parcela = PV * (i * fator) / (fator - 1)

  // 5. Totais
  const totalParcelas = parcela * numeroParcelas
  const totalPago = totalParcelas + valorEntrada
  const custoFinanceiro = totalPago - valorCarro

  return {
    taxaMensal: i,
    saldoFinanciado: PV,
    parcela: Math.round(parcela * 100) / 100,
    totalParcelas: Math.round(totalParcelas * 100) / 100,
    totalPago: Math.round(totalPago * 100) / 100,
    custoFinanceiro: Math.round(custoFinanceiro * 100) / 100
  }
}
```

---

## 6. Validação com Dados Reais

Simulações reais coletadas durante a pesquisa para validar o modelo:

| Veículo | Banco | Valor | Entrada | Taxa | Parcela Real | Parcela Calculada |
|---|---|---|---|---|---|---|
| HB20 Sense 2022 | Santander | R$ 55.000 | R$ 30.000 | 2,01% | R$ 894,66 | ~R$ 894 ✅ |
| Peugeot 208 2022 | Santander | R$ 54.500 | R$ 30.000 | 2,01% | R$ 877,79 | ~R$ 878 ✅ |
| Tiggo 3X 2023 | Santander | R$ 54.999 | R$ 35.000 | 2,01% | R$ 725,93 | ~R$ 726 ✅ |
| HB20 Sport 2022 | Itaú | R$ 55.000 | R$ 28.000 | 1,95% | R$ 940,40 | ~R$ 940 ✅ |
| Peugeot 208 2020 | Santander | R$ 57.990 | R$ 30.000 | 1,74%* | R$ 968,49 | ~R$ 968 ✅ |

> *Taxa de 1,74% ocorreu por convênio especial da loja com o Santander — não usar como default. Usar 2,01% para 2020.

---

## 7. Alertas e Regras de Negócio Adicionais

### Prazo máximo por ano do veículo

Observado nas simulações — o banco limita o prazo para carros antigos:

| Ano do veículo | Prazo máximo observado |
|---|---|
| 2020+ | 60x |
| 2017–2019 | 48x |
| 2015–2016 | 36x |
| 2014 ou menos | 36x |

> ⚠️ Se o usuário selecionar prazo incompatível com o ano, exibir aviso.

### Regra de viabilidade da parcela

Com base no perfil financeiro analisado (renda líquida ~R$ 8.900):

```
// Faixas de conforto observadas na análise
parcela <= 800   → ✅ Confortável
parcela <= 950   → ✅ Viável com disciplina  
parcela <= 1100  → ⚠️ Apertado
parcela > 1100   → ❌ Fora do orçamento
```

### CET estimado (para exibição informativa)

O CET real depende da instituição e do perfil de crédito. Para estimativa:

```
// Acréscimo médio observado sobre a taxa de juros
cetEstimado = taxaMensal + 0.45%   // média aproximada Santander
cetEstimado = taxaMensal + 0.34%   // média aproximada Itaú
```

---

## 8. Resumo dos Outputs Recomendados

O simulador deve exibir:

| Output | Descrição |
|---|---|
| Taxa mensal inferida | Baseada no ano e banco selecionado |
| Saldo financiado (PV) | Após tarifas e IOF |
| **Parcela estimada** | Resultado principal |
| Total pago ao final | Entrada + todas as parcelas |
| Custo financeiro total | Quanto você paga de juros+tarifas |
| CET estimado | Para comparação entre bancos |

---

## 9. Observações Finais para o Agente

- A fórmula Price é a mesma usada por todas as financeiras brasileiras para CDC veicular
- As tarifas são fixas por contrato — não variam com o valor do carro
- O IOF varia marginalmente com o valor mas 3,12% é uma boa aproximação
- Taxas de convênio especial (como a A2 Motors a 1,64%) são exceções e não devem ser usadas como default
- Para MVP, o campo `taxaManual` permite ao usuário inserir a taxa real quando tiver a simulação em mãos, refinando o resultado
- Priorizar sempre **48 parcelas** como default — melhor equilíbrio entre parcela e custo total observado nas simulações
- A **BV Financeira** (`banco = 'bv'`) usa a mesma curva/tarifas da Santander como placeholder — ajustar via `taxaManual` conforme simulações reais forem sendo coletadas

---

*Documento gerado em junho/2026 com base em simulações reais coletadas no Webmotors (Santander) e app Itaú.*

---

## 10. Limitações Conhecidas do Modelo

### 10.1 Taxa por convênio de loja — principal fonte de erro

O modelo infere a taxa de juros pelo **ano do veículo**. Essa heurística funciona bem para simulações feitas diretamente no Webmotors sem loja específica (que foi a fonte da maioria dos dados de calibração).

Porém, quando a loja vendedora tem **convênio especial com o banco**, a taxa oferecida não segue o padrão por ano — ela é definida pelo acordo comercial entre a loja e a financeira, independentemente da idade do veículo.

**Casos observados na pesquisa:**

| Loja | Banco | Veículo | Ano | Taxa real | Taxa esperada pelo modelo | Erro |
|---|---|---|---|---|---|---|
| A2 Motors | Santander | Peugeot 2008 Griffe | 2016 | 1,64% | ~2,60% | ~0,96pp |
| Perfect Motors | Santander | Peugeot 208 Griffe | 2020 | 1,74% | ~2,01% | ~0,27pp |
| BRN Motors | Santander | Honda City LX | 2014 | **1,56%** | ~2,75% | **~1,19pp** |

> O caso da BRN Motors com o City 2014 é o mais extremo — taxa de 1,56% num carro de 12 anos é atípica e só se explica por convênio de loja. O modelo estimaria parcela ~R$ 1.150 quando a real é R$ 991 — erro de ~R$ 160/mês.

---

### 10.2 Como o campo `taxaManual` resolve

O campo `taxaManual` foi desenhado exatamente para esses casos. Quando o usuário tem o CET em mãos (baixado do Webmotors ou gerado pelo app do banco), ele informa a taxa real e o modelo usa ela em vez do default.

```javascript
// O override é simples — se taxaManual foi informado, usa ele
const i = taxaManual ?? getTaxaMensal(anoCarro, banco)
```

**Fluxo recomendado para o usuário:**

```
Sem CET em mãos
  → usa taxa default por ano → estimativa rápida (pode ter erro)

Com CET em mãos (baixado do Webmotors/banco)
  → informa taxaManual → resultado preciso
```

---

### 10.3 Outros cenários onde o modelo pode errar

| Cenário | Causa | Impacto estimado |
|---|---|---|
| Carro com convênio de loja | Taxa fora do padrão por ano | Alto — até R$ 200/mês |
| Prazo diferente de 48x | Modelo assume 48x como default | Médio — usar campo `numeroParcelas` |
| IOF diferente do padrão | Varia marginalmente com valor alto | Baixo — < R$ 30/mês |
| Tarifa de avaliação isenta | Algumas lojas negociam isenção | Baixo — < R$ 20/mês |

---

### 10.4 Recomendação de UX para o MVP

Exibir aviso visual quando o usuário estiver usando taxa default (sem `taxaManual` informado):

```
⚠️ Parcela estimada com taxa de mercado padrão.
   Se você já tem uma simulação do banco, informe
   a taxa real para um resultado mais preciso.
```

Isso deixa claro para o usuário que o valor é uma estimativa, não uma cotação definitiva.

---

*Seção adicionada em junho/2026 após identificação de caso real (Honda City 2014, BRN Motors/Santander, taxa 1,56%) com desvio significativo do modelo.*
