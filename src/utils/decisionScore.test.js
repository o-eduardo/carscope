import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDecisionRanking,
  buildDecisionTradeoff,
  computeComparisonBests,
  DECISION_WEIGHT_PRESETS,
} from './decisionScore.js';

function mkItem(over = {}) {
  return {
    id: over.id || 'x',
    displayName: over.displayName || 'Carro',
    valorVeiculo: 55000,
    ano: 2020,
    entrada: 30000,
    parcela: 900,
    taxaMensal: 0.0201,
    numeroParcelas: 48,
    saldoFinanciado: 28000,
    seguro: 250,
    ipva: 180,
    combustivel: 400,
    manutencao: 150,
    custoVeiculo: 1880,
    pctVeiculoSobreSobra: 30,
    margemLazer: 4000,
    health: { level: 'excellent', label: 'Excelente' },
    rating: { letra: 'A', score: 88 },
    veiculo: { ano: 2020, valorFipe: 56000 },
    ...over,
  };
}

describe('computeDecisionRanking', () => {
  it('vazio retorna estrutura nula', () => {
    const r = computeDecisionRanking([]);
    assert.equal(r.winner, null);
    assert.equal(r.confianca, null);
  });

  it('um único item → confiança "unica"', () => {
    const r = computeDecisionRanking([mkItem()]);
    assert.equal(r.winner.rank, 1);
    assert.equal(r.confianca, 'unica');
    assert.ok(r.winner.decisionScore > 0);
    assert.ok(r.winner.dims.qualidade === 88);
  });

  it('carro melhor em qualidade E custo vence com confiança alta', () => {
    const bom = mkItem({ id: 'a', displayName: 'Bom', rating: { letra: 'A', score: 92 }, parcela: 800, saldoFinanciado: 25000 });
    const ruim = mkItem({ id: 'b', displayName: 'Ruim', rating: { letra: 'C', score: 55 }, parcela: 1100, saldoFinanciado: 40000, health: { level: 'warning', label: 'Atenção' }, pctVeiculoSobreSobra: 55 });
    const r = computeDecisionRanking([ruim, bom]);
    assert.equal(r.winner.id, 'a');
    assert.equal(r.winner.rank, 1);
    assert.ok(r.delta > 0);
    assert.equal(r.confianca, 'alta');
  });

  it('presets deslocam o vencedor conforme a prioridade', () => {
    // A: rating alto, custo alto. B: rating menor, custo baixo.
    const carroQualidade = mkItem({ id: 'a', displayName: 'CaroBom', rating: { letra: 'A', score: 95 }, parcela: 1200, saldoFinanciado: 45000 });
    const carroBarato = mkItem({ id: 'b', displayName: 'BaratoOk', rating: { letra: 'B', score: 74 }, parcela: 650, saldoFinanciado: 18000 });
    const porQualidade = computeDecisionRanking([carroQualidade, carroBarato], { weights: DECISION_WEIGHT_PRESETS.qualidade.weights });
    const porCusto = computeDecisionRanking([carroQualidade, carroBarato], { weights: DECISION_WEIGHT_PRESETS.custo.weights });
    assert.equal(porQualidade.winner.id, 'a', 'priorizando qualidade vence o de rating alto');
    assert.equal(porCusto.winner.id, 'b', 'priorizando custo vence o mais barato');
  });

  it('item sem rating fica com confiança baixa quando vence', () => {
    const semRating = mkItem({ id: 'a', displayName: 'SemRating', rating: null, parcela: 600, saldoFinanciado: 15000 });
    const comRating = mkItem({ id: 'b', displayName: 'ComRating', rating: { letra: 'D', score: 45 }, parcela: 1200, saldoFinanciado: 45000, health: { level: 'warning' }, pctVeiculoSobreSobra: 60 });
    const r = computeDecisionRanking([semRating, comRating]);
    if (r.winner.id === 'a') {
      assert.equal(r.confianca, 'baixa');
      assert.equal(r.winner.incompleteRating, true);
    }
  });
});

describe('computeComparisonBests', () => {
  it('acha o melhor por métrica (max para nota/rating/saldo, min para parcela/custo/cet)', () => {
    const ranked = [
      { decisionScore: 90, rating: { score: 88 }, parcela: 900, custoMensalReal: 1600, tco: 90000, cetAnual: 0.36, margemLazer: 6000 },
      { decisionScore: 80, rating: { score: 74 }, parcela: 750, custoMensalReal: 1500, tco: 85000, cetAnual: 0.42, margemLazer: 6500 },
    ];
    const bests = computeComparisonBests(ranked);
    assert.equal(bests.decisionScore, 90);
    assert.equal(bests.ratingScore, 88);
    assert.equal(bests.parcela, 750);
    assert.equal(bests.custoMensalReal, 1500);
    assert.equal(bests.tco, 85000);
    assert.equal(bests.cetAnual, 0.36);
    assert.equal(bests.margemLazer, 6500);
  });

  it('ignora valores ausentes', () => {
    const bests = computeComparisonBests([
      { decisionScore: 70, rating: null, parcela: 800, margemLazer: 3000 },
    ]);
    assert.equal(bests.ratingScore, null);
    assert.equal(bests.decisionScore, 70);
  });
});

describe('buildDecisionTradeoff', () => {
  it('null sem vice', () => {
    assert.equal(buildDecisionTradeoff(mkItem(), null), null);
  });

  it('descreve diferença de qualidade e custo', () => {
    const r = computeDecisionRanking([
      mkItem({ id: 'a', displayName: 'A', rating: { letra: 'A', score: 90 }, parcela: 950 }),
      mkItem({ id: 'b', displayName: 'B', rating: { letra: 'B', score: 74 }, parcela: 780 }),
    ]);
    const t = buildDecisionTradeoff(r.winner, r.runnerUp);
    assert.ok(t.resumo.includes('Vence'));
    assert.ok(Array.isArray(t.itens) && t.itens.length > 0);
  });
});
