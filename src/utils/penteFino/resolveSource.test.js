import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePenteFinoSource } from './resolveSource.js';

describe('resolvePenteFinoSource', () => {
  it('usa raw já salvo sem fetch', async () => {
    const raw = { UniqueId: 1, Specification: {} };
    const result = await resolvePenteFinoSource(
      {
        dadosAnuncio: { fonte: 'webmotors', raw },
        urlAnuncio: 'https://www.webmotors.com.br/comprar/x/y/1',
      },
      {
        fetchDetail: async () => {
          throw new Error('não deveria buscar');
        },
      }
    );

    assert.equal(result.raw, raw);
    assert.equal(result.fetched, false);
    assert.equal(result.dadosAnuncioPatch, null);
  });

  it('busca detalhe quando raw está ausente', async () => {
    const fetched = {
      UniqueId: 100002,
      Prices: { Price: 57500 },
      Specification: {
        Make: { Value: 'PEUGEOT' },
        Model: { Value: '2008' },
        VehicleAttributes: [],
      },
      Seller: {},
    };

    const result = await resolvePenteFinoSource(
      {
        urlAnuncio:
          'https://www.webmotors.com.br/comprar/peugeot/2008/16-16v-flex-allure-pack-4p-automatico/4-portas/2022/100002',
        dadosAnuncio: { fonte: 'car_hunter', uniqueId: 100002, raw: null },
      },
      {
        fetchDetail: async (slug) => {
          assert.match(slug, /100002$/);
          return fetched;
        },
      }
    );

    assert.equal(result.fetched, true);
    assert.equal(result.raw.UniqueId, 100002);
    assert.ok(result.dadosAnuncioPatch?.raw);
    assert.equal(result.dadosAnuncioPatch.uniqueId, 100002);
  });

  it('aceita rawOverride (JSON colado)', async () => {
    const raw = { UniqueId: 99, Specification: { VehicleAttributes: [] }, Seller: {}, Prices: {} };
    const result = await resolvePenteFinoSource(
      { marca: 'X' },
      { rawOverride: raw, fetchDetail: async () => assert.fail('no fetch') }
    );

    assert.equal(result.raw.UniqueId, 99);
    assert.equal(result.fetched, false);
    assert.match(result.sourceNote, /JSON colado/);
  });
});
