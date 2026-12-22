/**
 * Motor de Cálculo Financeiro
 * Todas as funções são puras — recebem dados e retornam resultados.
 */

export const META_APORTE_PCT = 0.2;
export const META_LAZER_PCT = 0.3;

/**
 * Ano-base único para cálculos de idade/uso do veículo.
 * Ponto de verdade para evitar divergência entre módulos (rating usava
 * new Date(), enquanto custo/saúde fixavam 2026).
 */
export function anoBase() {
  return new Date().getFullYear();
}

export function calcReceitaTotal(budget) {
  return (Number(budget.salario) || 0) + (Number(budget.outrasReceitas) || 0);
}

/** Renda líquida principal (salário); fallback para receita total se salário vazio. */
export function calcRendaLiquida(budget) {
  const salario = Number(budget?.salario) || 0;
  if (salario > 0) return salario;
  return calcReceitaTotal(budget);
}

/** Metas sugeridas: 20% aporte, 30% lazer sobre a renda líquida. */
export function calcMetasSugeridas(budget) {
  const renda = calcRendaLiquida(budget);
  return {
    metaAporte: Math.round(renda * META_APORTE_PCT),
    metaLazer: Math.round(renda * META_LAZER_PCT),
    rendaLiquida: renda,
  };
}

export function calcDespesasFixasTotais(expenses) {
  return expenses.reduce((sum, e) => sum + (Number(e.valor) || 0), 0);
}

export function calcAporteInvestimento(budget) {
  return Number(budget?.aporteInvestimento) || 0;
}

export function calcSaldoBase(budget, expenses) {
  const receitaTotal = calcReceitaTotal(budget);
  const despesasFixas = calcDespesasFixasTotais(expenses);
  const aporte = calcAporteInvestimento(budget);
  return receitaTotal - despesasFixas - aporte;
}

const CUSTO_VEICULO_FIELDS = [
  'parcela', 'seguro', 'ipva', 'combustivel',
  'manutencao', 'estacionamento', 'pedagios', 'outrosCustos',
];

/** IPVA efetivo no custo mensal — zero se marcado como já pago no ano da compra. */
export function calcIpvaMensalEfetivo(scenario) {
  if (scenario?.ipvaJaPagoNoAno) return 0;
  return Number(scenario?.ipva) || 0;
}

export function calcCustoMensalVeiculo(scenario) {
  const custoOperacional = CUSTO_VEICULO_FIELDS.reduce(
    (sum, f) => {
      if (f === 'ipva') return sum + calcIpvaMensalEfetivo(scenario);
      return sum + (Number(scenario[f]) || 0);
    },
    0
  );
  return custoOperacional;
}

export function calcMargemLazer(budget, expenses, custoVeiculo) {
  return calcSaldoBase(budget, expenses) - custoVeiculo;
}

export function calcPctVeiculoSobreSobra(saldoBase, custoVeiculo) {
  if (saldoBase <= 0) return custoVeiculo > 0 ? 100 : 0;
  return (custoVeiculo / saldoBase) * 100;
}

export function calcCompromissoAporte(saldoBase, custoVeiculo) {
  return Math.max(0, custoVeiculo - Math.max(0, saldoBase));
}

export function calcCompromissoLazer(margemLazer, metaLazer) {
  if (metaLazer == null || metaLazer === '') return 0;
  return Math.max(0, Number(metaLazer) - margemLazer);
}

export function calcSaldoRestante(receitaTotal, despesasFixas, custoVeiculo, aporte = 0) {
  return receitaTotal - despesasFixas - aporte - custoVeiculo;
}

export function calcPctRendaComprometidaTotal(receitaTotal, despesasFixas, custoVeiculo) {
  if (receitaTotal <= 0) return 0;
  return ((despesasFixas + custoVeiculo) / receitaTotal) * 100;
}

export function calcPctRendaComprometidaVeiculo(receitaTotal, custoVeiculo) {
  if (receitaTotal <= 0) return 0;
  return (custoVeiculo / receitaTotal) * 100;
}

export function calcValorFinanciado(scenario) {
  return (Number(scenario.valorVeiculo) || 0) - (Number(scenario.entrada) || 0);
}

export function parseAnoCarro(ano) {
  if (typeof ano === 'number') return ano;
  const matches = String(ano || '').match(/\d{4}/g);
  if (!matches?.length) return 0;
  return Math.max(...matches.map(Number));
}

export function classificarRiscoKm(kmAtual, anoVeiculo) {
  const km = Number(kmAtual) || 0;
  const ano = parseAnoCarro(anoVeiculo);
  if (km <= 0 || !ano) return null;

  const idade = Math.max(anoBase() - ano, 1);
  const mediaKmAno = km / idade;

  if (mediaKmAno < 8000) {
    return {
      level: 'low',
      label: 'Pouco Rodado',
      badgeClass: 'badge-excellent',
      mediaKmAno,
      multiplicadorManutencao: 1,
    };
  }

  if (mediaKmAno <= 16000) {
    return {
      level: 'normal',
      label: 'Uso Normal',
      badgeClass: 'badge-good',
      mediaKmAno,
      multiplicadorManutencao: 1,
    };
  }

  if (mediaKmAno <= 28000) {
    return {
      level: 'intense',
      label: 'Uso Intenso (Atenção)',
      badgeClass: 'badge-warning',
      mediaKmAno,
      multiplicadorManutencao: 1.4,
    };
  }

  return {
    level: 'very-high',
    label: 'Altíssima Rodagem (Alerta Uber/Frota)',
    badgeClass: 'badge-critical',
    mediaKmAno,
    multiplicadorManutencao: 2,
  };
}

/**
 * Calcula todos os indicadores de um cenário de uma vez.
 */
export function calcScenarioSummary(budget, expenses, scenario, metaLazer = '') {
  const receitaTotal = calcReceitaTotal(budget);
  const despesasFixas = calcDespesasFixasTotais(expenses);
  const aporteInvestimento = calcAporteInvestimento(budget);
  const custoVeiculo = calcCustoMensalVeiculo(scenario);
  const saldoBase = calcSaldoBase(budget, expenses);
  const margemLazer = saldoBase - custoVeiculo;
  const pctVeiculoSobreSobra = calcPctVeiculoSobreSobra(saldoBase, custoVeiculo);
  const compromissoAporte = calcCompromissoAporte(saldoBase, custoVeiculo);
  const compromissoLazer = calcCompromissoLazer(margemLazer, metaLazer);
  const valorFinanciado = calcValorFinanciado(scenario);

  // Legacy aliases kept for gradual migration
  const saldoRestante = margemLazer;
  const pctTotal = calcPctRendaComprometidaTotal(receitaTotal, despesasFixas, custoVeiculo);
  const pctVeiculo = calcPctRendaComprometidaVeiculo(receitaTotal, custoVeiculo);

  return {
    receitaTotal,
    despesasFixas,
    aporteInvestimento,
    saldoBase,
    custoVeiculo,
    margemLazer,
    pctVeiculoSobreSobra,
    compromissoAporte,
    compromissoLazer,
    saldoRestante,
    pctTotal,
    pctVeiculo,
    valorFinanciado,
  };
}

/**
 * Estima IPVA e Seguro Mensal com base no valor e ano do veículo.
 */
export function calcularEstimativasVeiculo(valor, ano, kmAtual = '') {
  const v = Number(valor) || 0;
  const a = parseAnoCarro(ano);
  if (v <= 0 || a <= 0) return { ipvaMensal: '', seguroMensal: '', manutencaoMensal: '', riscoKm: null };

  const anoAtual = anoBase();
  const idade = anoAtual - a;
  const riscoKm = classificarRiscoKm(kmAtual, a);
  
  let ipva = 0;
  if (idade < 20) {
    ipva = (v * 0.04) / 12;
  }

  let seguro = 0;
  if (idade <= 5) {
    seguro = (v * 0.05) / 12;
  } else if (idade <= 15) {
    seguro = (v * 0.07) / 12;
  } else {
    seguro = (v * 0.09) / 12;
  }

  const taxaManutencaoAnual = idade <= 5 ? 0.018 : idade <= 10 ? 0.024 : 0.032;
  const manutencao = ((v * taxaManutencaoAnual) / 12) * (riscoKm?.multiplicadorManutencao || 1);

  return {
    ipvaMensal: ipva.toFixed(2),
    seguroMensal: seguro.toFixed(2),
    manutencaoMensal: manutencao.toFixed(2),
    riscoKm
  };
}

/**
 * Retorna a taxa mensal baseada no ano e banco
 */
export function getTaxaMensal(anoCarro, banco = 'santander') {
  const ano = parseAnoCarro(anoCarro);
  if (!ano) return 0.0201; // default
  
  if (banco === 'itau') {
    if (ano >= 2022) return 0.0195;
    if (ano >= 2020) return 0.0217;
    if (ano >= 2018) return 0.0246;
    return 0.0275;
  }
  // santander e bv (bv ainda não tem curva própria modelada — espelha
  // a curva da Santander até termos dados suficientes de simulações reais)
  if (ano >= 2022) return 0.0201;
  if (ano >= 2020) return 0.0217;
  if (ano >= 2018) return 0.0243;
  if (ano >= 2016) return 0.0260;
  return 0.0275;
}

export function normalizarTaxaMensal(taxaManual) {
  const taxa = Number(taxaManual);
  if (!Number.isFinite(taxa) || taxa <= 0) return null;
  return taxa > 0.2 ? taxa / 100 : taxa;
}

export function getPrazoMaximo(anoCarro) {
  const ano = parseAnoCarro(anoCarro);
  if (!ano) return 60;
  if (ano >= 2020) return 60;
  if (ano >= 2017) return 48;
  return 36;
}

export function getConfortoParcela(parcela) {
  const valor = Number(parcela) || 0;
  if (valor <= 0) return { level: 'empty', label: 'Sem parcela', badgeClass: 'badge-good' };
  if (valor <= 800) return { level: 'comfortable', label: 'Confortável', badgeClass: 'badge-excellent' };
  if (valor <= 950) return { level: 'viable', label: 'Viável com disciplina', badgeClass: 'badge-good' };
  if (valor <= 1100) return { level: 'tight', label: 'Apertado', badgeClass: 'badge-warning' };
  return { level: 'over', label: 'Fora do orçamento', badgeClass: 'badge-critical' };
}

/**
 * CET real (Custo Efetivo Total) via TIR do fluxo de caixa do crédito.
 *
 * O tomador recebe o crédito líquido para o carro (`valorLiberado` = saldo
 * financiado sem tarifas/IOF, i.e. valorCarro − entrada) e paga `numeroParcelas`
 * parcelas iguais. A TIR mensal que zera o fluxo é o CET a.m. — sempre ≥ taxa
 * nominal, porque as parcelas também amortizam tarifas + IOF embutidos na dívida.
 *
 * Substitui a estimativa fictícia antiga (taxa + spread fixo), que não refletia
 * tarifas nem IOF e por isso subestimava o custo e enganava a comparação de bancos.
 *
 * @param {{ valorLiberado: number, parcela: number, numeroParcelas: number }} p
 * @returns {{ cetMensal: number, cetAnual: number }}
 */
export function calcularCET({ valorLiberado, parcela, numeroParcelas }) {
  const pv = Number(valorLiberado) || 0;
  const pmt = Number(parcela) || 0;
  const n = Number(numeroParcelas) || 0;
  if (pv <= 0 || pmt <= 0 || n <= 0) return { cetMensal: 0, cetAnual: 0 };

  // NPV(r) = Σ_{t=1..n} pmt/(1+r)^t − pv. Decrescente em r → bisseção.
  const npv = (r) => {
    let acc = 0;
    for (let t = 1; t <= n; t += 1) acc += pmt / Math.pow(1 + r, t);
    return acc - pv;
  };

  let lo = 0; // NPV(0) = n·pmt − pv > 0 (há custo)
  let hi = 1; // 100% a.m. — teto folgado
  if (npv(hi) > 0) {
    // Parcela desproporcional ao crédito: satura no teto em vez de estourar.
    return { cetMensal: hi, cetAnual: Math.pow(1 + hi, 12) - 1 };
  }
  for (let k = 0; k < 100; k += 1) {
    const mid = (lo + hi) / 2;
    const v = npv(mid);
    if (Math.abs(v) < 1e-7) return { cetMensal: mid, cetAnual: Math.pow(1 + mid, 12) - 1 };
    if (v > 0) lo = mid;
    else hi = mid;
  }
  const r = (lo + hi) / 2;
  return { cetMensal: r, cetAnual: Math.pow(1 + r, 12) - 1 };
}

/**
 * Calcula os detalhes completos do financiamento (Price, Tarifas, IOF).
 */
export function calcularFinanciamento({
  valorCarro,
  valorEntrada,
  anoCarro,
  numeroParcelas = 48,
  banco = 'santander',
  taxaManual = null,
  itauCorrentista = true
}) {
  const vCarro = Number(valorCarro) || 0;
  const vEntrada = Number(valorEntrada) || 0;
  const nParcelas = Number(numeroParcelas) || 48;
  const aCarro = parseAnoCarro(anoCarro) || new Date().getFullYear();
  
  // 1. Taxa de juros
  const taxaNormalizada = normalizarTaxaMensal(taxaManual);
  const i = taxaNormalizada ?? getTaxaMensal(aCarro, banco);

  // 2. Tarifas (santander e bv usam os mesmos valores — bv ainda sem tarifário próprio)
  const tarifaCadastro = banco === 'itau' && itauCorrentista ? 0 : 1199;
  const tarifaAvaliacao = banco === 'itau' ? 748 : 849;
  const registroDetran = 317.54;
  const totalTarifas = tarifaCadastro + tarifaAvaliacao + registroDetran;
  const prazoMaximo = getPrazoMaximo(aCarro);

  // 3. Saldo e IOF
  const saldoBaseFin = vCarro - vEntrada;
  if (saldoBaseFin <= 0) {
    return {
      taxaMensal: i,
      saldoFinanciado: 0,
      parcela: 0,
      totalParcelas: 0,
      totalPago: vEntrada,
      custoFinanceiro: 0,
      cetEstimado: 0,
      cetAnual: 0,
      tarifaCadastro,
      tarifaAvaliacao,
      registroDetran,
      totalTarifas,
      iof: 0,
      saldoBase: 0,
      prazoMaximo,
      prazoIncompativel: nParcelas > prazoMaximo,
      confortoParcela: getConfortoParcela(0)
    };
  }

  const iof = (saldoBaseFin + totalTarifas) * 0.0312;
  const PV = saldoBaseFin + totalTarifas + iof;

  // 4. Fórmula Price
  let parcela = 0;
  if (i > 0) {
    const fator = Math.pow(1 + i, nParcelas);
    parcela = PV * (i * fator) / (fator - 1);
  } else {
    parcela = PV / nParcelas;
  }

  // 5. Totais
  const totalParcelas = parcela * nParcelas;
  const totalPago = totalParcelas + vEntrada;
  const custoFinanceiro = totalPago - vCarro;

  // CET real: TIR do fluxo (crédito líquido para o carro × parcelas).
  // `cetEstimado` mantém o nome do campo por compatibilidade, mas agora é o CET a.m. real.
  const { cetMensal, cetAnual } = calcularCET({
    valorLiberado: saldoBaseFin,
    parcela,
    numeroParcelas: nParcelas,
  });

  return {
    taxaMensal: i,
    saldoFinanciado: PV,
    parcela: Math.round(parcela * 100) / 100,
    totalParcelas: Math.round(totalParcelas * 100) / 100,
    totalPago: Math.round(totalPago * 100) / 100,
    custoFinanceiro: Math.round(custoFinanceiro * 100) / 100,
    cetEstimado: cetMensal,
    cetAnual,
    tarifaCadastro,
    tarifaAvaliacao,
    registroDetran,
    totalTarifas: Math.round(totalTarifas * 100) / 100,
    iof: Math.round(iof * 100) / 100,
    saldoBase: Math.round(saldoBaseFin * 100) / 100,
    prazoMaximo,
    prazoIncompativel: nParcelas > prazoMaximo,
    confortoParcela: getConfortoParcela(parcela)
  };
}

/**
 * Inverso exato de calcularFinanciamento.
 * Dado uma parcela alvo, retorna a entrada necessária para atingi-la,
 * usando a mesma taxa, prazo, tarifas e IOF do cenário original.
 * Não faz aproximações — resolve algebricamente a fórmula Price.
 *
 * @returns {{ entradaNecessaria: number, viavel: boolean }}
 */
export function calcEntradaParaParcelaAlvo({
  parcelaAlvo,
  valorCarro,
  taxaMensal,
  numeroParcelas,
  banco,
  itauCorrentista,
}) {
  const vCarro = Number(valorCarro) || 0;
  const i      = Number(taxaMensal) || 0;
  const n      = Number(numeroParcelas) || 48;
  const p      = Number(parcelaAlvo) || 0;

  if (vCarro <= 0 || p <= 0) return { entradaNecessaria: 0, viavel: false };

  // Mesmas tarifas de calcularFinanciamento (santander e bv compartilham valores)
  const tarifaCadastro  = banco === 'itau' && itauCorrentista ? 0 : 1199;
  const tarifaAvaliacao = banco === 'itau' ? 748 : 849;
  const totalTarifas    = tarifaCadastro + tarifaAvaliacao + 317.54;

  // Passo 1 — inverso da fórmula Price: parcela → PV
  const fator = i > 0 ? Math.pow(1 + i, n) : 1;
  const PV    = i > 0
    ? p * (fator - 1) / (i * fator)
    : p * n;

  // Passo 2 — inverso do IOF: PV = (saldoBaseFin + totalTarifas) × 1.0312
  const saldoBaseFin = PV / 1.0312 - totalTarifas;

  // Passo 3 — inverso do financiamento: valorEntrada = valorCarro - saldoBaseFin
  const entradaNecessaria = vCarro - saldoBaseFin;

  return {
    entradaNecessaria: Math.max(0, Math.ceil(entradaNecessaria)),
    viavel: saldoBaseFin > 0 && entradaNecessaria < vCarro,
  };
}
