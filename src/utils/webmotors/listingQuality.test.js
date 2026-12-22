import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPrecoSuspeito, LIMIAR_FIPE_SUSPEITO, classifyFipe } from './listingQuality.js';
import { computeListingInsights } from './insights.js';

describe('isPrecoSuspeito', () => {
  it('true quando FIPE muito abaixo do limiar', () => {
    assert.equal(isPrecoSuspeito(70), true);
    assert.equal(isPrecoSuspeito(LIMIAR_FIPE_SUSPEITO - 1), true);
  });

  it('false na faixa normal / ausente / inválida', () => {
    assert.equal(isPrecoSuspeito(LIMIAR_FIPE_SUSPEITO), false);
    assert.equal(isPrecoSuspeito(95), false);
    assert.equal(isPrecoSuspeito(null), false);
    assert.equal(isPrecoSuspeito(undefined), false);
    assert.equal(isPrecoSuspeito(0), false);
  });

  it('classifyFipe não regrediu (abaixo/na_fipe/acima/sem_fipe)', () => {
    assert.equal(classifyFipe(70, 50000), 'abaixo');
    assert.equal(classifyFipe(100, 50000), 'na_fipe');
    assert.equal(classifyFipe(110, 50000), 'acima');
    assert.equal(classifyFipe(70, 0), 'sem_fipe');
  });
});

describe('computeListingInsights — flag preço suspeito', () => {
  const base = {
    precoAnunciado: 40000,
    fipe: 57000,
    fipeDeltaReais: -17000,
    qtdeFotos: 8,
    temDescricao: true,
    createdDate: null,
    raw: {},
  };

  it('marca precoSuspeito e adiciona alerta quando FIPE muito baixa', () => {
    const r = computeListingInsights({ ...base, fipePercent: 70 });
    assert.equal(r.precoSuspeito, true);
    assert.ok(
      r.alertas.some((a) => a.toLowerCase().includes('abaixo da fipe') && a.toLowerCase().includes('investigue')),
      'alerta de origem presente'
    );
  });

  it('não marca em preço normal abaixo da FIPE', () => {
    const r = computeListingInsights({ ...base, fipePercent: 90 });
    assert.equal(r.precoSuspeito, false);
    assert.ok(!r.alertas.some((a) => a.toLowerCase().includes('bom demais')));
  });
});
