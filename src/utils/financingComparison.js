/**
 * Comparação à vista × financiado e "custo de esperar".
 *
 * Responde às perguntas que o app não respondia:
 *  - Quanto financiar custa a mais que pagar à vista? (juros + tarifas + IOF)
 *  - Quanto cada R$ de entrada economiza em juros? (custo de oportunidade da entrada)
 *  - Vale esperar acumulando aporte antes de comprar? (juros evitados por mês de espera)
 *
 * Como o CET do financiamento (~30–42% a.a., ver F1) supera muito qualquer
 * investimento conservador, dinheiro rende mais como entrada do que investido —
 * este módulo torna isso explícito.
 */

import { calcularFinanciamento } from './calculations.js';

/** Taxa de referência de um investimento conservador (CDI aproximado) para comparar. */
export const TAXA_INVESTIMENTO_REF_AA = 0.12;

/** Mapeia um cenário do app para o input de calcularFinanciamento. */
export function scenarioToFinInput(scenario, overrides = {}) {
  return {
    valorCarro: Number(scenario.valorVeiculo) || 0,
    valorEntrada: Number(scenario.entrada) || 0,
    anoCarro: scenario.ano,
    numeroParcelas: Number(scenario.numeroParcelas) || 48,
    banco: scenario.banco || 'santander',
    taxaManual: scenario.taxaManual || null,
    itauCorrentista: scenario.itauCorrentista !== false,
    ...overrides,
  };
}

/** Custo de financiar vs. pagar à vista. */
export function compareCashVsFinanced(scenario) {
  const input = scenarioToFinInput(scenario);
  const r = calcularFinanciamento(input);
  const valorCarro = input.valorCarro;
  return {
    valorCarro,
    totalPago: r.totalPago,
    custoFinanciamento: r.custoFinanceiro, // juros + tarifas + IOF
    pctSobreCarro: valorCarro > 0 ? r.custoFinanceiro / valorCarro : 0,
    cetAnual: r.cetAnual,
    parcela: r.parcela,
  };
}

/**
 * Benefício marginal de adicionar `extra` à entrada: juros economizados e
 * queda da parcela. Também expressa o "retorno" da entrada como o CET evitado.
 */
export function marginalEntradaBenefit(scenario, extra = 1000) {
  const base = calcularFinanciamento(scenarioToFinInput(scenario));
  const bump = calcularFinanciamento(
    scenarioToFinInput(scenario, { valorEntrada: (Number(scenario.entrada) || 0) + extra })
  );
  return {
    extra,
    jurosEconomizados: Math.max(base.custoFinanceiro - bump.custoFinanceiro, 0),
    parcelaAntes: base.parcela,
    parcelaDepois: bump.parcela,
    quedaParcela: Math.max(base.parcela - bump.parcela, 0),
    // O dinheiro na entrada "rende" o CET evitado — comparável a um investimento.
    retornoEntradaAA: base.cetAnual,
    retornoInvestimentoAA: TAXA_INVESTIMENTO_REF_AA,
  };
}

/**
 * Custo de esperar: para cada horizonte (meses), acumula `aporteMensal` na
 * entrada e recomeça o financiamento, mostrando juros evitados e parcela menor.
 * @returns {Array<{ meses, entradaAcumulada, extra, parcela, custoFinanceiro, jurosEconomizados }>}
 */
export function costOfWaiting(scenario, aporteMensal, horizontes = [3, 6, 12]) {
  const aporte = Number(aporteMensal) || 0;
  if (aporte <= 0) return [];

  const input = scenarioToFinInput(scenario);
  const base = calcularFinanciamento(input);
  const entradaBase = input.valorEntrada;
  const valorCarro = input.valorCarro;

  return horizontes.map((meses) => {
    const extra = aporte * meses;
    // A entrada não passa do valor do carro (nesse ponto seria compra à vista).
    const novaEntrada = Math.min(entradaBase + extra, valorCarro);
    const r = calcularFinanciamento(scenarioToFinInput(scenario, { valorEntrada: novaEntrada }));
    return {
      meses,
      entradaAcumulada: novaEntrada,
      extra: novaEntrada - entradaBase,
      parcela: r.parcela,
      custoFinanceiro: r.custoFinanceiro,
      jurosEconomizados: Math.max(base.custoFinanceiro - r.custoFinanceiro, 0),
      quitaAVista: novaEntrada >= valorCarro,
    };
  });
}

/**
 * Pacote completo para a UI: comparação à vista, benefício marginal e custo de esperar.
 */
export function buildFinancingComparison(scenario, aporteMensal, { extra = 1000, horizontes } = {}) {
  const valorCarro = Number(scenario?.valorVeiculo) || 0;
  const saldoFinanciado = valorCarro - (Number(scenario?.entrada) || 0);
  if (!scenario || valorCarro <= 0 || saldoFinanciado <= 0) return null;

  return {
    cashVsFinanced: compareCashVsFinanced(scenario),
    marginal: marginalEntradaBenefit(scenario, extra),
    waiting: costOfWaiting(scenario, aporteMensal, horizontes),
  };
}
