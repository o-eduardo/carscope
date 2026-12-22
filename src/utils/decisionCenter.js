import { calcScenarioSummary, classificarRiscoKm, getConfortoParcela } from './calculations';
import { classifyHealth, meetsLeisureGoal, getLeisureHealthFeedback } from './healthClassifier';
import { isScenarioActive } from './scenarioHelpers';
import { isVeiculoAtivo } from './garageSort';
import { getCustoMensalBreakdown } from './costBreakdown';
import { getCostRelatedWeakPilares, getOperationalInsightBullets } from './ratingInsights';
import { analyzeScenarioViability, projectEntradaTimeline } from './scenarioViability';

function buildDisplayName(s, veiculo) {
  const veiculoTitle = [veiculo?.marca, veiculo?.modelo, veiculo?.ano].filter(Boolean).join(' ');
  return s.nome || veiculoTitle || 'Sem nome';
}

export function buildScenarioEnrichedList(budget, expenses, scenarios, veiculos, goals, thresholds) {
  const metaLazer = goals.metaLazer;

  // Veículos vendidos/indisponíveis/desistidos ficam de fora das recomendações —
  // continuam na Garagem/Cenários como histórico, mas não devem ser sugeridos
  // como "o que comprar" na Central de Decisão.
  return scenarios
    .filter((s) => isScenarioActive(s, veiculos))
    .filter((s) => isVeiculoAtivo(veiculos.find((v) => v.id === s.veiculoId)))
    .map((s) => {
      const summary = calcScenarioSummary(budget, expenses, s, metaLazer);
      const health = classifyHealth(summary.pctVeiculoSobreSobra, thresholds);
      const leisureGoalMet = meetsLeisureGoal(summary.margemLazer, metaLazer);
      const leisureFeedback = getLeisureHealthFeedback(summary.margemLazer, metaLazer);
      const veiculo = veiculos.find((v) => v.id === s.veiculoId) || null;
      const breakdown = getCustoMensalBreakdown(s);
      const riscoKm = s.riscoKm || classificarRiscoKm(s.kmAtual, s.ano);
      const confortoParcela = getConfortoParcela(s.parcela);

      return {
        ...s,
        ...summary,
        health,
        leisureGoalMet,
        leisureFeedback,
        veiculo,
        rating: veiculo?.rating || null,
        breakdown,
        riscoKm,
        confortoParcela,
        displayName: buildDisplayName(s, veiculo),
      };
    });
}

export function pickFurthestFromGoal(enriched, metaLazer) {
  const meta = Number(metaLazer);
  if (!meta || meta <= 0) return null;

  let worst = null;
  let maxDeficit = 0;

  for (const item of enriched) {
    const deficit = Math.max(0, meta - item.margemLazer);
    if (deficit > maxDeficit) {
      maxDeficit = deficit;
      worst = { ...item, deficit };
    }
  }

  return maxDeficit > 0 ? worst : null;
}

function buildRatingReasons(best, allEnriched) {
  const reasons = [];
  const avgSeguro =
    allEnriched.reduce((sum, s) => sum + (s.breakdown?.seguro || 0), 0) / (allEnriched.length || 1);
  const minCusto = Math.min(...allEnriched.map((s) => s.custoVeiculo));

  if (best.leisureGoalMet) {
    reasons.push('Mantém sua meta de lazer');
  }

  if (best.rating?.letra) {
    const label = best.rating.letra === 'A' ? 'Rating A' : `Rating ${best.rating.letra}`;
    reasons.push(label);
  }

  if (best.breakdown?.seguro > 0 && best.breakdown.seguro < avgSeguro) {
    reasons.push('Seguro abaixo da média');
  }

  if (best.custoVeiculo <= minCusto) {
    reasons.push('Menor custo total de propriedade');
  }

  if (best.health?.level === 'excellent' || best.health?.level === 'good') {
    reasons.push(`Saúde financeira ${best.health.label.toLowerCase()}`);
  }

  if (best.confortoParcela?.level === 'comfortable' || best.confortoParcela?.level === 'viable') {
    reasons.push('Parcela sustentável');
  }

  return reasons;
}

function buildCostBenefitReasons(best, allEnriched) {
  const reasons = [];
  const avgCusto =
    allEnriched.reduce((sum, s) => sum + s.custoVeiculo, 0) / (allEnriched.length || 1);
  const eligible = allEnriched.filter((s) => s.rating?.score > 0 && s.custoVeiculo > 0);
  const maxRatio = Math.max(
    ...eligible.map((s) => s.rating.score / s.custoVeiculo),
    0
  );
  const bestRatio = best.rating?.score > 0 && best.custoVeiculo > 0
    ? best.rating.score / best.custoVeiculo
    : 0;

  if (bestRatio > 0 && bestRatio >= maxRatio) {
    reasons.push('Melhor relação pontos por real gasto');
  }

  if (best.custoVeiculo < avgCusto) {
    reasons.push('Custo mensal abaixo da média dos cenários');
  }

  if (best.rating?.letra) {
    const label = best.rating.letra === 'A' ? 'Rating A' : `Rating ${best.rating.letra}`;
    reasons.push(`${label} com custo competitivo`);
  }

  if (best.leisureGoalMet) {
    reasons.push('Mantém sua meta de lazer');
  }

  if (best.health?.level === 'excellent' || best.health?.level === 'good') {
    reasons.push(`Saúde financeira ${best.health.label.toLowerCase()}`);
  }

  if (best.confortoParcela?.level === 'comfortable' || best.confortoParcela?.level === 'viable') {
    reasons.push('Parcela sustentável');
  }

  return reasons;
}

export function buildRecommendationReasons(best, allEnriched, mode = 'rating') {
  if (!best) return [];

  const reasons = mode === 'costBenefit'
    ? buildCostBenefitReasons(best, allEnriched)
    : buildRatingReasons(best, allEnriched);

  return reasons.slice(0, 5);
}

const HIGH_KM_LEVELS = new Set(['intense', 'very-high']);

export function buildAttentionPoints(enriched) {
  const vehicleMap = new Map();

  for (const item of enriched) {
    if (!item.veiculo) continue;
    const id = item.veiculo.id;
    if (vehicleMap.has(id)) continue;

    const bullets = [];
    const name = item.displayName;

    if (item.riscoKm && HIGH_KM_LEVELS.has(item.riscoKm.level)) {
      bullets.push({
        vehicle: name,
        text: 'Vale confirmar revisões preventivas com o vendedor — uso intenso pode exigir atenção nos próximos km',
      });
    }

    if (item.rating) {
      const weakPilares = getCostRelatedWeakPilares(item.rating, 2);
      if (weakPilares.some((p) => p.chave === 'historico')) {
        bullets.push({
          vehicle: name,
          text: 'Solicite histórico de revisões documentadas antes de fechar',
        });
      }
      if (weakPilares.some((p) => p.chave === 'kmAbsoluto' || p.chave === 'kmAnual')) {
        bullets.push({
          vehicle: name,
          text: 'Confira a quilometragem e o histórico de uso com o vendedor',
        });
      }

      const operational = getOperationalInsightBullets(item.rating, item.breakdown);
      for (const tip of operational) {
        if (!bullets.some((b) => b.text === tip)) {
          bullets.push({ vehicle: name, text: tip });
        }
      }
    }

    if (bullets.length > 0) {
      vehicleMap.set(id, { vehicle: name, bullets: bullets.slice(0, 3) });
    }
  }

  const vehicles = [...vehicleMap.values()];
  return {
    count: vehicles.length,
    vehicles,
  };
}

export function buildScatterData(enriched, bestId) {
  return enriched
    .filter((s) => s.rating?.score != null)
    .map((s) => ({
      name: s.displayName,
      x: Number(s.custoVeiculo.toFixed(2)),
      y: Number(s.rating.score),
      letra: s.rating.letra,
      isBest: s.id === bestId,
    }));
}

export function buildFinancialSummary(enriched, metaLazer) {
  const metaDefinida = metaLazer != null && metaLazer !== '';
  const meta = Number(metaLazer) || 0;
  const atendemMeta = enriched.filter((s) => s.leisureGoalMet).length;
  const avgSaldoLivre =
    enriched.length > 0
      ? enriched.reduce((sum, s) => sum + s.margemLazer, 0) / enriched.length
      : 0;
  const furthest = pickFurthestFromGoal(enriched, metaLazer);

  return {
    metaDefinida,
    meta,
    atendemMeta,
    total: enriched.length,
    avgSaldoLivre,
    furthest,
  };
}

export function buildActionPlanItems(enriched, goals) {
  const metaLazer = Number(goals?.metaLazer) || 0;
  if (metaLazer <= 0) return [];

  return enriched
    .filter((s) => !s.leisureGoalMet)
    .map((s) => {
      const analysis = analyzeScenarioViability(s, s, goals);
      const timeline = projectEntradaTimeline(analysis, goals.metaAporte);
      return {
        scenario: s,
        analysis,
        timeline,
      };
    })
    .filter((item) => item.analysis && !item.analysis.semMeta && !item.analysis.isViavel);
}
