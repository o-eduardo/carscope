import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createBackupPayload, parseBackupPayload } from './StorageAdapter.js';
import { normalizeDadosAnuncio, normalizeHunter, normalizeVeiculo } from './normalizeEntities.js';

describe('normalizeHunter', () => {
  it('persiste ratingLetra/ratingScore/ratingPromoted', () => {
    const normalized = normalizeHunter({
      status: 'lead_quente',
      motivos: ['FIPE < 95%'],
      ratingLetra: 'A',
      ratingScore: 82.5,
      ratingPromoted: true,
      runId: 'run-1',
    });

    assert.equal(normalized.ratingLetra, 'A');
    assert.equal(normalized.ratingScore, 82.5);
    assert.equal(normalized.ratingPromoted, true);
    assert.equal(normalized.status, 'lead_quente');
    assert.equal(normalized.runId, 'run-1');
  });
});

describe('normalizeDadosAnuncio', () => {
  it('persiste goodDeal', () => {
    const normalized = normalizeDadosAnuncio({
      fonte: 'car_hunter',
      uniqueId: 1,
      goodDeal: true,
      precoAnunciado: 50000,
    });

    assert.equal(normalized.goodDeal, true);
  });

  it('deriva goodDeal do raw WebMotors quando ausente', () => {
    const normalized = normalizeDadosAnuncio({
      fonte: 'webmotors',
      uniqueId: 2,
      raw: { GoodDeal: true, UniqueId: 2 },
    });

    assert.equal(normalized.goodDeal, true);
  });
});

describe('backup visita / desistência', () => {
  it('roundtrip preserva check-in pós-visita e motivoInativacao', () => {
    const veiculo = normalizeVeiculo({
      id: 'v-visita',
      marca: 'PEUGEOT',
      modelo: '2008',
      status: 'desistiu',
      motivoInativacao: 'Não gostei do carro',
      visita: {
        status: 'feita',
        visitadoEm: 1720000000000,
        prioridade: 'congelado',
        checkin: {
          cautelar: 'apontamentos',
          severidadeCautelar: 'critico',
          historicoLocadora: true,
          historicoOcultoAnuncio: true,
          nota: 'Desisti após visita — suporte dianteiro crítico',
          apontamentos: ['suporte_dianteiro', 'batida_estrutural'],
        },
      },
      hunter: { status: 'lead_quente', ratingLetra: 'B', ratingScore: 70, ratingPromoted: false },
      dadosAnuncio: { fonte: 'car_hunter', uniqueId: 99, goodDeal: true },
    });

    const backup = createBackupPayload({
      budget: {},
      expenses: [],
      scenarios: [],
      veiculos: [veiculo],
      goals: {},
      thresholds: {},
      darkMode: false,
    });
    const restored = parseBackupPayload(backup);
    const out = restored.veiculos[0];

    assert.equal(out.status, 'desistiu');
    assert.equal(out.motivoInativacao, 'Não gostei do carro');
    assert.equal(out.visita.status, 'feita');
    assert.equal(out.visita.prioridade, 'congelado');
    assert.equal(out.visita.checkin.nota, 'Desisti após visita — suporte dianteiro crítico');
    assert.deepEqual(out.visita.checkin.apontamentos, ['suporte_dianteiro', 'batida_estrutural']);
    assert.equal(out.hunter.ratingLetra, 'B');
    assert.equal(out.dadosAnuncio.goodDeal, true);
  });
});
