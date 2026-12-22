/**
 * Projeção de posse: depreciação, valor de revenda, custo total de propriedade (TCO)
 * e alerta de equity negativo (dever mais que o carro vale).
 *
 * Estes são os custos que dominam a compra de um usado e que o app não expunha:
 * a depreciação costuma superar os juros, e em prazos longos (60x) o saldo devedor
 * fica acima do valor de revenda por boa parte do contrato.
 *
 * Todas as funções são puras. As taxas de depreciação são heurísticas de mercado
 * (declínio por saldo, mais rápido em carros novos) — uma curva por modelo seria
 * um refinamento futuro (F8 na avaliação).
 */

import { parseAnoCarro, anoBase, calcCustoMensalVeiculo } from './calculations.js';

/**
 * Taxa de depreciação anual (declining balance) por idade do veículo no momento.
 * Carro mais novo perde valor mais rápido; a curva desacelera com a idade.
 * @param {number} idade — idade do veículo em anos
 * @returns {number} taxa anual (decimal)
 */
export function taxaDepreciacaoAnual(idade) {
  if (idade <= 3) return 0.13;
  if (idade <= 6) return 0.1;
  if (idade <= 10) return 0.07;
  return 0.05;
}

/**
 * Projeta o valor de revenda após `meses`, depreciando mês a mês com taxa
 * dependente da idade corrente (a taxa cai conforme o carro envelhece).
 * @returns {number} valor estimado de revenda
 */
export function projectResaleValue({ valorInicial, anoVeiculo, meses, anoAtual = anoBase() }) {
  const v0 = Number(valorInicial) || 0;
  const n = Math.max(0, Math.floor(Number(meses) || 0));
  if (v0 <= 0) return 0;
  if (n === 0) return v0;

  const ano = parseAnoCarro(anoVeiculo) || anoAtual;
  const idadeInicial = Math.max(anoAtual - ano, 0);

  let valor = v0;
  for (let m = 0; m < n; m += 1) {
    const idadeCorrente = idadeInicial + m / 12;
    const rateAnual = taxaDepreciacaoAnual(idadeCorrente);
    valor *= Math.pow(1 - rateAnual, 1 / 12);
  }
  return valor;
}

/**
 * Saldo devedor de um financiamento Price no fim do mês `mes`.
 * saldo_t = PV·(1+i)^t − parcela·((1+i)^t − 1)/i
 * @returns {number} saldo devedor (nunca negativo)
 */
export function saldoDevedorEm({ pv, taxaMensal, parcela, mes }) {
  const principal = Number(pv) || 0;
  const i = Number(taxaMensal) || 0;
  const pmt = Number(parcela) || 0;
  const t = Math.max(0, Math.floor(Number(mes) || 0));
  if (principal <= 0) return 0;
  if (t === 0) return principal;
  if (i <= 0) return Math.max(principal - pmt * t, 0);
  const f = Math.pow(1 + i, t);
  return Math.max(principal * f - (pmt * (f - 1)) / i, 0);
}

/**
 * Analisa equity negativo mês a mês ao longo do contrato: compara saldo devedor
 * com o valor de revenda projetado. Underwater = saldo devedor > revenda (se
 * vender/perda total, ainda se deve dinheiro ao banco).
 */
export function analyzeNegativeEquity({
  pv,
  taxaMensal,
  parcela,
  numeroParcelas,
  valorInicial,
  anoVeiculo,
  anoAtual = anoBase(),
}) {
  const n = Math.max(0, Math.floor(Number(numeroParcelas) || 0));
  const principal = Number(pv) || 0;
  const vazio = {
    underwater: false,
    mesesUnderwater: 0,
    primeiroMesPositivo: null,
    gapMaximo: 0,
    gapMaximoMes: 0,
    gapInicial: 0,
  };
  if (principal <= 0 || n === 0 || (Number(parcela) || 0) <= 0) return vazio;

  let mesesUnderwater = 0;
  let primeiroMesPositivo = null;
  let gapMaximo = 0;
  let gapMaximoMes = 0;

  const gapInicial =
    principal -
    projectResaleValue({ valorInicial, anoVeiculo, meses: 0, anoAtual });

  for (let m = 1; m <= n; m += 1) {
    const saldo = saldoDevedorEm({ pv: principal, taxaMensal, parcela, mes: m });
    const revenda = projectResaleValue({ valorInicial, anoVeiculo, meses: m, anoAtual });
    const gap = saldo - revenda; // > 0 = underwater
    if (gap > 0) {
      mesesUnderwater += 1;
      if (gap > gapMaximo) {
        gapMaximo = gap;
        gapMaximoMes = m;
      }
    } else if (primeiroMesPositivo === null) {
      primeiroMesPositivo = m;
    }
  }

  return {
    underwater: mesesUnderwater > 0,
    mesesUnderwater,
    primeiroMesPositivo,
    gapMaximo,
    gapMaximoMes,
    gapInicial,
  };
}

/**
 * Custo operacional mensal (sem a parcela do financiamento).
 */
export function calcCustoOperacionalMensal(scenario) {
  const total = calcCustoMensalVeiculo(scenario);
  return Math.max(total - (Number(scenario?.parcela) || 0), 0);
}

/**
 * Projeção completa de posse para um cenário + veículo, num horizonte em meses
 * (default = prazo do financiamento). Retorna null se não houver dados mínimos.
 */
export function computeOwnershipProjection({ scenario, veiculo, horizonteMeses } = {}) {
  if (!scenario) return null;

  const valorVeiculo = Number(scenario.valorVeiculo) || Number(veiculo?.valorVeiculo) || 0;
  if (valorVeiculo <= 0) return null;

  const anoVeiculo = parseAnoCarro(scenario.ano ?? veiculo?.ano);
  const numeroParcelas = Number(scenario.numeroParcelas) || 0;
  const horizonte = Math.max(1, Math.floor(Number(horizonteMeses) || numeroParcelas || 48));

  const entrada = Number(scenario.entrada) || 0;
  const parcela = Number(scenario.parcela) || 0;
  const taxaMensal = Number(scenario.taxaMensal) || 0;
  const pv = Number(scenario.saldoFinanciado) || Math.max(valorVeiculo - entrada, 0);

  // Base de mercado para revenda: FIPE quando disponível, senão o preço pago.
  const valorFipe = Number(veiculo?.valorFipe) || 0;
  const valorInicial = valorFipe > 0 ? valorFipe : valorVeiculo;
  const baseRevenda = valorFipe > 0 ? 'fipe' : 'preco';

  const parcelasPagas = Math.min(horizonte, numeroParcelas || horizonte);
  const totalParcelas = parcela * parcelasPagas;
  const operacionalMensal = calcCustoOperacionalMensal(scenario);
  const operacionalAcumulado = operacionalMensal * horizonte;

  const revenda = projectResaleValue({ valorInicial, anoVeiculo, meses: horizonte });
  const depreciacaoTotal = Math.max(valorInicial - revenda, 0);

  const saldoDevedorFinal =
    horizonte < numeroParcelas
      ? saldoDevedorEm({ pv, taxaMensal, parcela, mes: horizonte })
      : 0;

  // Patrimônio líquido ao vender no fim do horizonte (revenda menos saldo a quitar).
  const patrimonioLiquidoVenda = revenda - saldoDevedorFinal;

  const desembolsoTotal = entrada + totalParcelas + operacionalAcumulado;
  const tco = desembolsoTotal - patrimonioLiquidoVenda;
  const custoMensalReal = tco / horizonte;

  const equity = analyzeNegativeEquity({
    pv,
    taxaMensal,
    parcela,
    numeroParcelas,
    valorInicial,
    anoVeiculo,
  });

  return {
    horizonteMeses: horizonte,
    valorInicial,
    baseRevenda,
    revenda,
    depreciacaoTotal,
    depreciacaoPct: valorInicial > 0 ? depreciacaoTotal / valorInicial : 0,
    entrada,
    totalParcelas,
    parcelasPagas,
    operacionalMensal,
    operacionalAcumulado,
    saldoDevedorFinal,
    patrimonioLiquidoVenda,
    desembolsoTotal,
    tco,
    custoMensalReal,
    equity,
  };
}
