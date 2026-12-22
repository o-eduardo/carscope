# Regras de Negócio — Rating de Veículos Usados/Seminovos

> Documento gerado a partir de análise de mercado e simulações reais (junho/2026, São Paulo).
> Destinado à implementação de MVP para classificação e comparação de veículos.

---

## 0. Filtro de Entrada — Veículos que NÃO entram no MVP

Antes de qualquer cálculo de rating, aplicar este filtro. Se qualquer condição for verdadeira, **rejeitar o cadastro imediatamente** com mensagem explicativa ao usuário.

> ⚠️ **Importante — nem todo "leilão" é igual.** Existem dois tipos de leilão bem diferentes e o modelo trata cada um de forma distinta:
>
> - **Leilão de sinistro/seguradora** (carro com dano estrutural grave — perda total, colisão, enchente, incêndio — arrematado pela seguradora): indica **risco mecânico real**. Continua bloqueando o cadastro (tabela abaixo).
> - **Leilão de financeira** (busca e apreensão por inadimplência do dono anterior — alienação fiduciária): **não indica dano estrutural**. O dono anterior parou de pagar o financiamento, não necessariamente bateu o carro. Esse caso **não bloqueia** o cadastro — é tratado como um sinal de risco documental/histórico, com alerta permanente e um ajuste fixo no score (ver seção 5.1).

| Condição | Como identificar | Motivo da rejeição |
|---|---|---|
| Repasse | Palavra "repasse" no título ou descrição do anúncio | Alto risco de sinistro ou leilão oculto na cadeia do veículo |
| Leilão de sinistro / seguradora | Indicado na descrição ou laudo cautelar | Histórico de dano estrutural grave |
| Sinistro / perda total | Indicado na descrição | Risco estrutural |
| Multas ou restrições | Consulta placa no Detran | Passivo financeiro |
| Cautelar negativa | Indicado na descrição ou laudo | Irregularidade documentação |

**Não bloqueia o cadastro** (ver seção 5.1 para o tratamento):

| Condição | Como identificar | Natureza do risco |
|---|---|---|
| Leilão de financeira (busca e apreensão) | Indicado na descrição do anúncio ou histórico do veículo | Documental/histórico (inadimplência do dono anterior) — não estrutural |

Implementação atual (`src/utils/ratingEngine.js`):

```javascript
export function verificarElegibilidade(veiculo) {
  const sinais = veiculo?.sinaisRisco || {};

  if (sinais.leilaoSinistro) {
    return { elegivel: false, motivo: 'Leilão de sinistro/seguradora — indício de dano estrutural grave. Veículo não elegível para análise de rating.' };
  }
  if (sinais.repasse) {
    return { elegivel: false, motivo: 'Repasse — alto risco de sinistro ou leilão oculto. Veículo não elegível para análise de rating.' };
  }
  return { elegivel: true };
}
```

> ℹ️ O usuário marca esses sinais via checkbox no formulário de cadastro (lendo o anúncio/laudo do Webmotors/iCarros), em vez de o sistema tentar interpretar texto livre. `leilaoSinistro` e `repasse` bloqueiam o cadastro; `leilaoFinanceira` não bloqueia — vai para o cálculo normal com ajuste (seção 5.1).

---

## 1. Visão Geral do Modelo

O rating classifica um veículo de **0 a 100 pontos**, convertido em **selo de letra (A, B, C, D)**.

O objetivo é dar ao usuário uma leitura rápida de custo-benefício e risco do veículo — combinando desgaste físico, risco financeiro (via taxa de mercado) e potencial de revenda.

```
Score 85–100 → A  (Excelente)
Score 70–84  → B  (Bom)
Score 50–69  → C  (Regular — atenção)
Score < 50   → D  (Ruim — evitar)
```

---

## 2. Variáveis e Pesos

| # | Variável | Peso | Tipo de input |
|---|---|---|---|
| 1 | Ano do veículo | 25% | number |
| 2 | KM/Ano — uso médio | 20% | calculado |
| 3 | Quilometragem absoluta | 15% | number |
| 4 | Taxa de juros do mercado | 15% | number (%) |
| 5 | Confiabilidade da marca | 10% | select |
| 6 | Tipo de câmbio | 7% | select |
| 7 | Histórico documentado | 5% | select |
| 8 | Tipo de vendedor | 3% | select |
| | **Total** | **100%** | |

---

## 3. Tabelas de Pontuação por Variável

### 3.1 Ano do veículo (peso 25%)

| Ano | Pontos |
|---|---|
| 2023 | 100 |
| 2022 | 95 |
| 2021 | 88 |
| 2020 | 80 |
| 2019 | 65 |
| 2018 | 50 |
| 2017 | 35 |
| 2016 ou menos | 20 |

```javascript
function pontuarAno(ano) {
  const tabela = { 2023: 100, 2022: 95, 2021: 88, 2020: 80, 2019: 65, 2018: 50, 2017: 35 }
  return tabela[ano] ?? 20
}
```

---

### 3.2 KM/Ano — uso médio (peso 20%)

> Calculado automaticamente: `kmAnual = kmTotal / (anoAtual - anoCarro)`
> Média nacional saudável: 12–14k km/ano.

| KM/Ano | Pontos | Interpretação |
|---|---|---|
| ≤ 10.000 | 100 | Uso muito conservador |
| ≤ 14.000 | 85 | Uso normal |
| ≤ 20.000 | 65 | Uso acima da média |
| ≤ 30.000 | 40 | Uso intenso — possível aplicativo |
| > 30.000 | 10 | 🚨 Uso muito intenso — alerta vermelho |

```javascript
function pontuarKmAnual(kmTotal, anoCarro) {
  const anoAtual = new Date().getFullYear()
  const anos = anoAtual - anoCarro || 1
  const kmAnual = kmTotal / anos
  if (kmAnual <= 10000) return 100
  if (kmAnual <= 14000) return 85
  if (kmAnual <= 20000) return 65
  if (kmAnual <= 30000) return 40
  return 10
}
```

---

### 3.3 Quilometragem absoluta (peso 15%)

| KM Total | Pontos |
|---|---|
| ≤ 40.000 | 100 |
| ≤ 70.000 | 80 |
| ≤ 100.000 | 55 |
| ≤ 130.000 | 30 |
| > 130.000 | 10 |

```javascript
function pontuarKmAbsoluto(km) {
  if (km <= 40000) return 100
  if (km <= 70000) return 80
  if (km <= 100000) return 55
  if (km <= 130000) return 30
  return 10
}
```

---

### 3.4 Taxa de juros do mercado (peso 15%)

> A taxa que o banco oferece é um **proxy de risco do veículo** — quanto mais alta, maior o risco que o mercado enxerga naquele carro. Usar a taxa mensal da simulação ou o default inferido pelo ano.

| Taxa mensal | Pontos | Interpretação |
|---|---|---|
| ≤ 1,95% | 100 | Excelente — seminovo recente, banco confia |
| ≤ 2,01% | 90 | Muito bom |
| ≤ 2,17% | 75 | Bom |
| ≤ 2,43% | 55 | Regular — carro mais antigo |
| ≤ 2,75% | 35 | Ruim |
| > 2,75% | 15 | Muito ruim — alto risco |

```javascript
function pontuarTaxa(taxaMensal) {
  if (taxaMensal <= 0.0195) return 100
  if (taxaMensal <= 0.0201) return 90
  if (taxaMensal <= 0.0217) return 75
  if (taxaMensal <= 0.0243) return 55
  if (taxaMensal <= 0.0275) return 35
  return 15
}
```

---

### 3.5 Confiabilidade da marca (peso 10%)

> Classificação baseada em histórico de confiabilidade, custo de manutenção e disponibilidade de peças no Brasil.

| Classe | Marcas | Pontos |
|---|---|---|
| A | Toyota, Honda | 100 |
| B | Hyundai, Kia, Volkswagen, Chevrolet | 75 |
| C | Fiat, Nissan, Renault | 60 |
| D | Peugeot, Citroën | 45 |
| E | CAOA Chery, JAC, outras chinesas | 35 |
| F | Ford (saiu do Brasil) | 20 |

```javascript
const confiabilidadeMarca = {
  toyota: 100, honda: 100,
  hyundai: 75, kia: 75, volkswagen: 75, chevrolet: 75,
  fiat: 60, nissan: 60, renault: 60,
  peugeot: 45, citroen: 45,
  chery: 35, jac: 35,
  ford: 20
}
```

> ℹ️ Peugeot e Citroën têm boa mecânica mas peças mais caras e rede de assistência menor — por isso classe D e não F.

---

### 3.6 Tipo de câmbio (peso 7%)

| Câmbio | Pontos | Observação |
|---|---|---|
| Automático convencional (AT) | 100 | Maior demanda, melhor revenda |
| CVT (marcas consolidadas: Nissan, Honda) | 90 | Confiável se km controlado |
| CVT (outras marcas) | 65 | Histórico menor no Brasil |
| Automatizado (AMT) | 50 | Desconforto no trânsito, baixa demanda |
| Manual | 60 | Menor demanda em SP, mas mais simples de manter |

```javascript
const pontuacaoCambio = {
  automatico_at: 100,
  cvt_consolidado: 90,
  cvt_outros: 65,
  amt: 50,
  manual: 60
}
```

---

### 3.7 Histórico documentado (peso 5%)

| Situação | Pontos |
|---|---|
| Revisões completas com NF/cartão de serviço | 100 |
| Revisões parciais documentadas | 60 |
| Laudo de vistoria apenas (sem revisões) | 40 |
| Sem documentação | 20 |

---

### 3.8 Tipo de vendedor (peso 3%)

> Veículos de repasse, leilão ou sinistro são filtrados na **etapa 0** e nunca chegam aqui. As únicas opções válidas no MVP são as duas abaixo, identificáveis diretamente no anúncio do Webmotors/iCarros.

| Tipo | Pontos | Observação |
|---|---|---|
| Loja / Concessionária | 80 | CNPJ, garantia de 90 dias por lei |
| Pessoa Física | 70 | Geralmente preço menor, sem garantia formal |

```javascript
const pontuacaoVendedor = {
  loja: 80,
  pessoa_fisica: 70
}
```

---

## 4. Cálculo do Score Final

```javascript
function calcularRating(veiculo) {
  const {
    ano, kmTotal, taxaMensal, marca,
    tipoCambio, historicoDocumentado, tipoVendedor
  } = veiculo

  const score =
    pontuarAno(ano)                        * 0.25 +
    pontuarKmAnual(kmTotal, ano)           * 0.20 +
    pontuarKmAbsoluto(kmTotal)             * 0.15 +
    pontuarTaxa(taxaMensal)                * 0.15 +
    confiabilidadeMarca[marca]             * 0.10 +
    pontuacaoCambio[tipoCambio]            * 0.07 +
    pontuarHistorico(historicoDocumentado) * 0.05 +
    pontuarVendedor(tipoVendedor)          * 0.03

  return {
    score: Math.round(score),
    rating: getRatingLetra(score),
    alertas: getAlertas(veiculo)
  }
}

function getRatingLetra(score) {
  if (score >= 85) return 'A'
  if (score >= 70) return 'B'
  if (score >= 50) return 'C'
  return 'D'
}
```

---

## 5. Alertas Automáticos (independente do rating)

Alguns sinais são tão críticos que devem gerar **alerta vermelho** independentemente do score calculado:

```javascript
function getAlertas(veiculo) {
  const alertas = []
  const { kmTotal, ano, marca, tipoVendedor } = veiculo
  const anoAtual = new Date().getFullYear()
  const kmAnual = kmTotal / (anoAtual - ano || 1)

  if (kmAnual > 25000)
    alertas.push('🚨 KM/ano muito alto — possível uso como aplicativo ou frota')

  if (kmTotal > 150000)
    alertas.push('🚨 Quilometragem elevada — risco alto de manutenção próxima')

  if (ano <= 2016)
    alertas.push('⚠️ Veículo com mais de 8 anos — peças envelhecidas pelo tempo')

  if (marca === 'ford')
    alertas.push('⚠️ Ford saiu do Brasil — peças e assistência podem ser limitadas')

  return alertas
}
```

---

## 5.1 Ajustes por Sinais de Risco Declarados

Diferente dos 8 pilares (seção 2), que avaliam atributos **mecânicos e financeiros** do veículo, o leilão de financeira é um sinal sobre a **origem/documentação** do carro — por isso não entra como pilar ponderado. Ele gera dois efeitos independentes, aplicados sempre que o checkbox "Leilão de financeira" estiver marcado no cadastro:

1. **Alerta permanente** (independente do score) — soma-se aos alertas automáticos da seção 5:

   > "Passagem por leilão de financeira (busca e apreensão) — verifique a baixa da alienação fiduciária no CRLV, débitos/multas do período de inadimplência e possível lacuna de manutenção antes da retomada."

2. **Ajuste fixo no score final** — aplicado *depois* do somatório ponderado dos 8 pilares, não substitui nem redistribui os pesos:

| Sinal | Ajuste no score | Motivo |
|---|---|---|
| Leilão de financeira | **−8 pontos** | Risco de documentação irregular (alienação não baixada, débitos), possível lacuna de manutenção no período de inadimplência, e deságio de revenda — mesmo sem indício de dano estrutural |

```javascript
const AJUSTE_LEILAO_FINANCEIRA = -8

function calcularScoreFinal(scoreRaw, veiculo) {
  const ajuste = veiculo.sinaisRisco?.leilaoFinanceira ? AJUSTE_LEILAO_FINANCEIRA : 0
  return Math.max(0, Math.min(100, Math.round(scoreRaw) + ajuste))
}
```

> Exemplo do caso que motivou esta seção: um veículo com revisões documentadas ("Todas as revisões feitas pela agenda do carro" = Sim) e marca Citroën (classe D, 45 pts) pontuou 81 (B) pelos 8 pilares. Com o ajuste de leilão de financeira, o score cai para **73 (ainda B)** — o carro continua elegível e competitivo, mas o usuário é alertado a investigar a baixa de alienação e o histórico de manutenção no período de inadimplência antes de negociar.

No Raio-X (`VehicleRatingModal`), esse ajuste aparece como uma linha adicional fora da lista de pilares ponderados, rotulada "Ajuste — Leilão de financeira", para deixar claro que não é um atributo mecânico do carro.

---

## 5.2 Alertas — Desvio do valor FIPE/WebMotors

O preço anunciado (`valorVeiculo`) e o valor de referência de mercado (`valorFipe`, informado manualmente a partir da FIPE ou do preço médio WebMotors) são campos separados. Quando ambos estão preenchidos, o sistema calcula o desvio percentual e gera alertas automáticos — **sem alterar o score ponderado dos 8 pilares** (por ora).

**Fórmula:**

```
desvio = (valorVeiculo - valorFipe) / valorFipe
```

| Faixa de desvio | Alerta | Motivo |
|---|---|---|
| `> +10%` | Anunciado X% acima da FIPE/WebMotors | Pouca margem de negociação; preço acima do mercado sem justificativa clara é risco |
| Entre -15% e +10% | Nenhum | Faixa normal de negociação |
| `< -15%` | Anunciado X% abaixo da FIPE/WebMotors | Preço muito abaixo do mercado sem explicação — investigar defeito oculto, sinistro não declarado ou documentação irregular |
| `valorFipe` ausente | Nenhum | Campo opcional; cadastros antigos continuam funcionando |

```javascript
const DESVIO_FIPE_ACIMA_THRESHOLD = 0.10
const DESVIO_FIPE_ABAIXO_THRESHOLD = -0.15

function calcularDesvioFipe(valorVeiculo, valorFipe) {
  const preco = Number(valorVeiculo)
  const fipe = Number(valorFipe)
  if (!preco || !fipe || fipe <= 0) return null
  return (preco - fipe) / fipe
}

// Em getAlertas(veiculo) — soma-se aos alertas automáticos da seção 5:
const desvio = calcularDesvioFipe(veiculo.valorVeiculo, veiculo.valorFipe)
if (desvio != null && desvio > DESVIO_FIPE_ACIMA_THRESHOLD) { /* alerta acima */ }
if (desvio != null && desvio < DESVIO_FIPE_ABAIXO_THRESHOLD) { /* alerta abaixo */ }
```

> ℹ️ O desvio aparece também no formulário de cadastro (feedback inline) e no card da Garagem (badge "+X% FIPE"). No Raio-X, os alertas entram na seção "Alertas" existente.

---

## 6. Referência de Ratings dos Veículos Pesquisados

Aplicando o modelo nos principais carros avaliados durante a pesquisa:

| Veículo | Ano | KM | Rating Estimado | Principal fator |
|---|---|---|---|---|
| HB20 Sense 2022 | 2022 | a verificar | **A** | Ano + marca + taxa |
| Peugeot 208 2022 | 2022 | 70.000 | **A/B** | KM no limite do filtro |
| Tiggo 3X 2023 | 2023 | 107.000 | **C** | 🚨 35k km/ano |
| Peugeot 208 2020 | 2020 | 76.250 | **B** | Bom ano, KM ok |
| HB20 1.6 2019 | 2019 | 117.500 | **C** | KM alto + geração antiga |
| Honda City 2014 | 2014 | 110.000 | **D** | Ano + km + taxa |
| Nissan Versa 2020 | 2020 | 190.000 | **D** | 🚨 38k km/ano |
| Peugeot 2008 2016 | 2016 | 101.000 | **C/D** | Ano + km + marca D |

---

## 7. Inputs do Formulário de Rating

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| `ano` | number | ✅ | Ano/modelo do veículo |
| `kmTotal` | number | ✅ | Quilometragem atual |
| `valorVeiculo` | number | ✅ | Preço anunciado pelo vendedor |
| `valorFipe` | number | opcional | Valor FIPE ou preço médio WebMotors — gera alertas de desvio (seção 5.2) |
| `taxaMensal` | number | opcional | Se não informado, inferir pelo ano |
| `marca` | select | ✅ | Chave do dicionário de confiabilidade |
| `tipoCambio` | select | ✅ | at / cvt_consolidado / cvt_outros / amt / manual |
| `historicoDocumentado` | select | ✅ | completo / parcial / vistoria / nenhum |
| `tipoVendedor` | select | ✅ | loja / pessoa_fisica |
| `sinaisRisco.leilaoFinanceira` | checkbox | opcional | Não bloqueia — gera alerta + ajuste de −8 pts (seção 5.1) |
| `sinaisRisco.leilaoSinistro` | checkbox | opcional | Bloqueia o cadastro (seção 0) |
| `sinaisRisco.repasse` | checkbox | opcional | Bloqueia o cadastro (seção 0) |

---

## 8. Integração com o Simulador de Financiamento

O rating pode ser exibido junto com a simulação de parcela, criando uma **ficha completa do veículo**:

```
┌─────────────────────────────────────┐
│  HB20 Sense 1.0 Turbo 2022          │
│  Rating: A (score 91)               │
├─────────────────────────────────────┤
│  Valor: R$ 55.000                   │
│  Entrada: R$ 30.000                 │
│  Parcela estimada: R$ 894/mês       │
│  Total pago: R$ 72.912              │
│  Custo financeiro: R$ 17.912        │
└─────────────────────────────────────┘
```

---

*Documento gerado em junho/2026 com base em análise de mercado e simulações reais no Webmotors (Santander) e app Itaú.*
