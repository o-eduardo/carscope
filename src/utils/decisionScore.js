/**
 * Score de decisão único e configurável.
 *
 * Reconcilia os dois "melhores" concorrentes que o app tinha (melhor rating vs.
 * melhor custo-benefício) numa única nota composta, ponderando três dimensões
 * normalizadas 0–100, e aponta UM vencedor com nível de confiança e o trade-off
 * explícito contra o vice.
 *
 *   1. Qualidade   — rating do veículo (0–100)
 *   2. Custo       — custo real de posse (TCO/mês), normalizado no conjunto
 *   3. Viabilidade — saúde financeira do cenário (comprometimento da sobra)
 *
 * Os pesos são configuráveis (presets ou objeto custom).
 */

import { computeOwnershipProjection } from './ownershipProjection.js';

export const DEFAULT_DECISION_WEIGHTS = { qualidade: 0.4, custo: 0.35, viabilidade: 0.25 };

export const DECISION_WEIGHT_PRESETS = {
  equilibrio: { label: 'Equilíbrio', weights: { qualidade: 0.4, custo: 0.35, viabilidade: 0.25 } },
  qualidade: { label: 'Priorizar qualidade', weights: { qualidade: 0.6, custo: 0.2, viabilidade: 0.2 } },
  custo: { label: 'Priorizar custo', weights: { qualidade: 0.25, custo: 0.55, viabilidade: 0.2 } },
  viabilidade: { label: 'Priorizar viabilidade', weights: { qualidade: 0.3, custo: 0.25, viabilidade: 0.45 } },
};

const HEALTH_SCORE = { excellent: 100, good: 75, warning: 50, critical: 25 };

/** Normaliza pesos para somarem 1 (defensivo contra input inconsistente). */
function normalizeWeights(weights) {
  const w = { ...DEFAULT_DECISION_WEIGHTS, ...(weights || {}) };
  const total = w.qualidade + w.custo + w.viabilidade;
  if (total <= 0) return { ...DEFAULT_DECISION_WEIGHTS };
  return { qualidade: w.qualidade / total, custo: w.custo / total, viabilidade: w.viabilidade / total };
}

function viabilidadeScore(item) {
  const level = item.health?.level;
  if (level && HEALTH_SCORE[level] != null) return HEALTH_SCORE[level];
  // Fallback pelo comprometimento da sobra livre.
  const pct = Number(item.pctVeiculoSobreSobra);
  if (!Number.isFinite(pct)) return 50;
  if (pct <= 35) return 100;
  if (pct <= 50) return 75;
  if (pct <= 65) return 50;
  return 25;
}

/**
 * Calcula o ranking de decisão. Cada item recebe `decisionScore` (0–100) e `dims`.
 * @returns {{ ranked: Array, winner: object|null, runnerUp: object|null,
 *   delta: number|null, confianca: string|null, weights: object }}
 */
export function computeDecisionRanking(enriched, { weights } = {}) {
  const w = normalizeWeights(weights);
  if (!Array.isArray(enriched) || enriched.length === 0) {
    return { ranked: [], winner: null, runnerUp: null, delta: null, confianca: null, weights: w };
  }

  // Custo real de posse (TCO/mês) por item; fallback para o custo mensal simples.
  const base = enriched.map((item) => {
    const proj = computeOwnershipProjection({ scenario: item, veiculo: item.veiculo });
    const custoMensalReal = proj?.custoMensalReal ?? (Number(item.custoVeiculo) || 0);
    return { item, proj, custoMensalReal };
  });

  const custos = base.map((b) => b.custoMensalReal).filter((c) => c > 0);
  const minCusto = custos.length ? Math.min(...custos) : 0;

  const scored = base.map(({ item, proj, custoMensalReal }) => {
    const hasRating = Number(item.rating?.score) > 0;
    const qualidade = hasRating ? Number(item.rating.score) : 0;
    // Normalização por razão ao mais barato: o mais econômico = 100, um que custa
    // o dobro = 50. Proporcional e estável (não vira 0/100 binário com 2 itens).
    const custo =
      custoMensalReal > 0 && minCusto > 0
        ? Math.min(100, (100 * minCusto) / custoMensalReal)
        : 100;
    const viabilidade = viabilidadeScore(item);

    const decisionScore =
      w.qualidade * qualidade + w.custo * custo + w.viabilidade * viabilidade;

    return {
      ...item,
      decisionScore: Math.round(decisionScore * 10) / 10,
      dims: {
        qualidade: Math.round(qualidade),
        custo: Math.round(custo),
        viabilidade: Math.round(viabilidade),
      },
      custoMensalReal,
      tco: proj?.tco ?? null,
      equity: proj?.equity ?? null,
      incompleteRating: !hasRating,
    };
  });

  scored.sort((a, b) => {
    if (b.decisionScore !== a.decisionScore) return b.decisionScore - a.decisionScore;
    if (b.dims.qualidade !== a.dims.qualidade) return b.dims.qualidade - a.dims.qualidade;
    return a.custoMensalReal - b.custoMensalReal;
  });

  const ranked = scored.map((item, index) => ({ ...item, rank: index + 1 }));
  const winner = ranked[0] || null;
  const runnerUp = ranked[1] || null;
  const delta =
    winner && runnerUp ? Math.round((winner.decisionScore - runnerUp.decisionScore) * 10) / 10 : null;

  let confianca = null;
  if (winner) {
    if (!runnerUp) confianca = 'unica';
    else if (winner.incompleteRating) confianca = 'baixa';
    else if (delta >= 12) confianca = 'alta';
    else if (delta >= 5) confianca = 'media';
    else confianca = 'baixa';
  }

  return { ranked, winner, runnerUp, delta, confianca, weights: w };
}

/**
 * Trade-off explícito do vencedor contra o vice (uma frase factual).
 * @returns {{ resumo: string, itens: string[] } | null}
 */
export function buildDecisionTradeoff(winner, runnerUp) {
  if (!winner || !runnerUp) return null;

  const itens = [];
  const dq = winner.dims.qualidade - runnerUp.dims.qualidade;
  const dCustoMes = winner.custoMensalReal - runnerUp.custoMensalReal;
  const dv = winner.dims.viabilidade - runnerUp.dims.viabilidade;

  if (dq !== 0) {
    itens.push(`${dq > 0 ? '+' : ''}${dq} de qualidade (rating)`);
  }
  if (Math.abs(dCustoMes) >= 1) {
    const sinal = dCustoMes > 0 ? '+' : '−';
    itens.push(`${sinal}${Math.round(Math.abs(dCustoMes))}/mês de custo real`);
  }
  if (dv !== 0) {
    itens.push(`${dv > 0 ? '+' : ''}${dv} de viabilidade`);
  }

  const resumo = `Vence ${runnerUp.displayName} por ${Math.abs(
    Math.round((winner.decisionScore - runnerUp.decisionScore) * 10) / 10
  )} pts`;

  return { resumo, itens };
}

/**
 * Métricas da tabela comparativa (lado a lado). `dir` indica se o melhor é o
 * maior ou o menor valor; `get` extrai o valor do item enriquecido/ranqueado.
 */
export const COMPARISON_METRICS = [
  { key: 'decisionScore', label: 'Nota', dir: 'max', get: (i) => Number(i.decisionScore) },
  { key: 'ratingScore', label: 'Rating', dir: 'max', get: (i) => Number(i.rating?.score) || null },
  { key: 'parcela', label: 'Parcela', dir: 'min', get: (i) => Number(i.parcela) || null },
  { key: 'custoMensalReal', label: 'Custo real/mês', dir: 'min', get: (i) => Number(i.custoMensalReal) || null },
  { key: 'tco', label: 'TCO', dir: 'min', get: (i) => Number(i.tco) || null },
  { key: 'cetAnual', label: 'CET a.a.', dir: 'min', get: (i) => Number(i.cetAnual) || null },
  { key: 'margemLazer', label: 'Saldo livre', dir: 'max', get: (i) => Number(i.margemLazer) },
];

/**
 * Melhor valor por métrica no conjunto — para destacar a "melhor célula" de cada
 * coluna na tabela comparativa. Retorna { [key]: valor | null }.
 */
export function computeComparisonBests(ranked) {
  const bests = {};
  for (const m of COMPARISON_METRICS) {
    const vals = (ranked || [])
      .map((i) => m.get(i))
      .filter((v) => v != null && Number.isFinite(v));
    if (!vals.length) {
      bests[m.key] = null;
      continue;
    }
    bests[m.key] = m.dir === 'max' ? Math.max(...vals) : Math.min(...vals);
  }
  return bests;
}

export const CONFIANCA_LABEL = {
  alta: 'Confiança alta',
  media: 'Confiança média',
  baixa: 'Confiança baixa — empate técnico',
  unica: 'Única opção',
};
