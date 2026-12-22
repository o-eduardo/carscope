import {
  calcEntradaParaParcelaAlvo,
  normalizarTaxaMensal,
  getTaxaMensal,
} from './calculations';

/** Returns a formatted month+year string for a date N months from now. */
export function formatTargetDate(meses) {
  const d = new Date();
  d.setMonth(d.getMonth() + meses);
  return d.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
}

/**
 * Goal-based viability analysis for a single scenario.
 * Same logic as ActionPlanPanel — extracted for reuse in Central de Decisão.
 */
export function analyzeScenarioViability(scenario, summary, goals) {
  if (!scenario || !summary) return null;

  const metaLazer = Number(goals?.metaLazer) || 0;
  const margemLazer = summary.margemLazer;

  if (metaLazer <= 0) return { semMeta: true };

  const deficit = Math.max(0, metaLazer - margemLazer);
  const isViavel = margemLazer >= metaLazer;
  const parcelaAtual = Number(scenario.parcela) || 0;

  if (isViavel) {
    return { semMeta: false, isViavel: true, margemLazer, metaLazer };
  }

  const parcelaIdeal = Math.max(0, parcelaAtual - deficit);

  if (parcelaIdeal <= 0) {
    return {
      semMeta: false,
      isViavel: false,
      deficit,
      margemLazer,
      metaLazer,
      custosFixosInsuficientes: true,
    };
  }

  const taxaMensalResolvida =
    Number(scenario.taxaMensal) ||
    normalizarTaxaMensal(scenario.taxaManual) ||
    getTaxaMensal(scenario.ano, scenario.banco || 'santander');

  const { entradaNecessaria, viavel: calcViavel } = calcEntradaParaParcelaAlvo({
    parcelaAlvo: parcelaIdeal,
    valorCarro: scenario.valorVeiculo,
    taxaMensal: taxaMensalResolvida,
    numeroParcelas: Number(scenario.numeroParcelas) || 48,
    banco: scenario.banco || 'santander',
    itauCorrentista: scenario.itauCorrentista !== false,
  });

  const entradaAtual = Number(scenario.entrada) || 0;
  const aporteSugerido = Math.max(0, entradaNecessaria - entradaAtual);

  return {
    semMeta: false,
    isViavel: false,
    deficit,
    margemLazer,
    metaLazer,
    parcelaAtual,
    parcelaIdeal,
    entradaAtual,
    entradaNecessaria,
    aporteSugerido,
    calcViavel,
    taxaMensalResolvida,
    custosFixosInsuficientes: false,
  };
}

/**
 * Projects when the user will reach the required down payment increase.
 */
export function projectEntradaTimeline(analysis, metaAporte) {
  if (!analysis || analysis.isViavel || analysis.semMeta || analysis.custosFixosInsuficientes) {
    return null;
  }
  if (!analysis.calcViavel || analysis.aporteSugerido <= 0) return null;

  const aporte = Number(metaAporte) || 0;
  if (aporte <= 0) return { semMeta: true };

  const meses = Math.ceil(analysis.aporteSugerido / aporte);
  return { semMeta: false, meses, dataAlvo: formatTargetDate(meses) };
}
