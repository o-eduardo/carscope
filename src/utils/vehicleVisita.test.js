import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAUTELAR_SEVERIDADE,
  CAUTELAR_STATUS,
  VISITA_PRIORIDADE,
  buildVisitaUpdate,
  getVisitaBadge,
  mergeSinaisRiscoFromCheckin,
  resolveVisitaPrioridade,
} from './vehicleVisita.js';

describe('vehicleVisita prioridade', () => {
  it('cautelar limpa mantém normal', () => {
    assert.equal(
      resolveVisitaPrioridade({ cautelar: CAUTELAR_STATUS.LIMPA }),
      VISITA_PRIORIDADE.NORMAL
    );
  });

  it('só estético mantém normal', () => {
    assert.equal(
      resolveVisitaPrioridade({
        cautelar: CAUTELAR_STATUS.APONTAMENTOS,
        severidadeCautelar: CAUTELAR_SEVERIDADE.ESTETICO,
      }),
      VISITA_PRIORIDADE.NORMAL
    );
  });

  it('leve rebaixa', () => {
    assert.equal(
      resolveVisitaPrioridade({
        cautelar: CAUTELAR_STATUS.APONTAMENTOS,
        severidadeCautelar: CAUTELAR_SEVERIDADE.LEVE,
      }),
      VISITA_PRIORIDADE.REBAIXADO
    );
  });

  it('crítico congela', () => {
    assert.equal(
      resolveVisitaPrioridade({
        cautelar: CAUTELAR_STATUS.APONTAMENTOS,
        severidadeCautelar: CAUTELAR_SEVERIDADE.CRITICO,
      }),
      VISITA_PRIORIDADE.CONGELADO
    );
  });

  it('locadora rebaixa mesmo sem apontamentos', () => {
    assert.equal(
      resolveVisitaPrioridade({
        cautelar: CAUTELAR_STATUS.LIMPA,
        historicoLocadora: true,
      }),
      VISITA_PRIORIDADE.REBAIXADO
    );
  });

  it('caso real: crítico + locadora + omitido → congelado', () => {
    const prioridade = resolveVisitaPrioridade({
      cautelar: CAUTELAR_STATUS.APONTAMENTOS,
      severidadeCautelar: CAUTELAR_SEVERIDADE.CRITICO,
      historicoLocadora: true,
      historicoOcultoAnuncio: true,
      apontamentos: ['suporte_dianteiro', 'suporte_traseiro', 'remendo_farol'],
    });
    assert.equal(prioridade, VISITA_PRIORIDADE.CONGELADO);
  });
});

describe('vehicleVisita update + sinais', () => {
  it('buildVisitaUpdate grava status feita e prioridade', () => {
    const visita = buildVisitaUpdate(null, {
      cautelar: CAUTELAR_STATUS.APONTAMENTOS,
      severidadeCautelar: CAUTELAR_SEVERIDADE.LEVE,
      historicoLocadora: true,
      nota: 'suporte radiador',
    });
    assert.equal(visita.status, 'feita');
    assert.equal(visita.prioridade, VISITA_PRIORIDADE.REBAIXADO);
    assert.ok(visita.visitadoEm > 0);
    assert.equal(visita.checkin.historicoLocadora, true);
  });

  it('mergeSinaisRiscoFromCheckin espelha sem apagar leilão', () => {
    const merged = mergeSinaisRiscoFromCheckin(
      { leilaoFinanceira: true, leilaoSinistro: false, repasse: false },
      {
        cautelar: CAUTELAR_STATUS.APONTAMENTOS,
        severidadeCautelar: CAUTELAR_SEVERIDADE.CRITICO,
        historicoLocadora: true,
        historicoOcultoAnuncio: true,
      }
    );
    assert.equal(merged.leilaoFinanceira, true);
    assert.equal(merged.cautelarApontamentos, true);
    assert.equal(merged.locadora, true);
    assert.equal(merged.historicoOculto, true);
  });

  it('badge resume achados', () => {
    const badge = getVisitaBadge({
      visita: buildVisitaUpdate(null, {
        cautelar: CAUTELAR_STATUS.APONTAMENTOS,
        severidadeCautelar: CAUTELAR_SEVERIDADE.CRITICO,
        historicoLocadora: true,
        historicoOcultoAnuncio: true,
      }),
    });
    assert.match(badge.label, /cautelar crítica/);
    assert.match(badge.label, /locadora/);
    assert.match(badge.label, /omitiu/);
    assert.equal(badge.prioridade, VISITA_PRIORIDADE.CONGELADO);
  });
});
