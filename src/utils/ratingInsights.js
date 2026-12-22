import { getRatingLetra } from './ratingEngine';
import { isSeguroManutencaoOfensor } from './costBreakdown';

const COST_RELATED_PILAR_KEYS = ['ano', 'kmAnual', 'kmAbsoluto', 'historico', 'marca'];

const PILAR_SHORT_LABELS = {
  ano: 'Ano',
  kmAnual: 'KM/ano',
  kmAbsoluto: 'Quilometragem',
  historico: 'Histórico',
  marca: 'Marca',
};

export function computeDicaHistorico(rating, veiculo) {
  if (!rating || rating.elegivel === false) return null;

  const historicoNaoCompleto =
    veiculo.historicoDocumentado !== 'completo' && veiculo.historicoDocumentado !== true;
  if (!historicoNaoCompleto) return null;

  const pilarHistorico = rating.pilares.find((p) => p.chave === 'historico');
  const pontosHistoricoAtual = pilarHistorico?.pontos ?? 20;
  const ganhoHistorico = (100 - pontosHistoricoAtual) * 0.05;
  if (ganhoHistorico <= 0) return null;

  const scoreComHistorico = Math.round(rating.score + ganhoHistorico);
  const thresholds = { D: 50, C: 70, B: 85 };
  const proximoLimite = thresholds[rating.letra];
  if (proximoLimite == null || scoreComHistorico < proximoLimite) return null;

  return {
    scoreComHistorico,
    letraAlvo: getRatingLetra(scoreComHistorico),
  };
}

export function getCostRelatedWeakPilares(rating, limit = 2) {
  if (!rating?.pilares) return [];

  return rating.pilares
    .filter((p) => COST_RELATED_PILAR_KEYS.includes(p.chave) && p.status === 'fraco')
    .slice(0, limit)
    .map((p) => ({
      chave: p.chave,
      label: PILAR_SHORT_LABELS[p.chave] || p.label,
      interpretacao: p.interpretacao,
    }));
}

export function buildRatingCostBridge(rating, breakdown) {
  if (!rating || !breakdown) return null;

  const weakPilares = getCostRelatedWeakPilares(rating, 2);
  if (weakPilares.length === 0) return null;

  const operacionalAlto = isSeguroManutencaoOfensor(breakdown);
  if (!operacionalAlto) return null;

  const pilarAno = weakPilares.find((p) => p.chave === 'ano');
  const pilarHistorico = weakPilares.find((p) => p.chave === 'historico');

  if (pilarAno) {
    return 'O custo operacional elevado combina com um veículo mais antigo no Raio-X — vale comparar opções mais novas na Garagem.';
  }
  if (pilarHistorico) {
    return 'Custos de manutenção altos e histórico incompleto no Raio-X — negociar revisões documentadas pode reduzir risco e melhorar o rating.';
  }

  const primeiro = weakPilares[0];
  return `Os custos operacionais deste cenário se alinham com o pilar "${primeiro.label}" fraco no Raio-X do veículo.`;
}

export function getOperationalInsightBullets(rating, breakdown) {
  const bullets = ['Revise cotações de seguro (perfil, franquia, uso)'];

  if (!rating) return bullets.slice(0, 3);

  const weakKeys = new Set(getCostRelatedWeakPilares(rating, 3).map((p) => p.chave));

  if (weakKeys.has('historico')) {
    bullets.push('Negocie histórico de revisões com o vendedor');
  }
  if (weakKeys.has('ano')) {
    bullets.push('Compare com um veículo mais novo na Garagem');
  }

  return bullets.slice(0, 3);
}
