import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generatePenteFino, canGeneratePenteFino } from './generatePenteFino.js';

const sampleRaw = {
  UniqueId: 100001,
  FipePercent: 97,
  GoodDeal: false,
  CreatedDate: '2026-05-15T18:24:16.905Z',
  LongComment: 'Segundo dono\nVeiculo possui Leilão Financeiro\nrevisoes em dia',
  Prices: { Price: 58700 },
  Specification: {
    Title: 'CITROËN C4 LOUNGE',
    Make: { Value: 'CITROËN' },
    Model: { Value: 'C4 LOUNGE' },
    Version: { Value: '1.6 THP FLEX LIVE BVA' },
    YearFabrication: 2019,
    YearModel: 2020,
    Odometer: 95538,
    Transmission: 'Automática',
    NumberPorts: 4,
    BodyType: 'Sedã',
    Auction: true,
    Color: { Primary: 'Preto' },
    VehicleAttributes: [
      { Name: 'Aceita troca' },
      { Name: 'Todas as revisões feitas pela agenda do carro' },
    ],
  },
  Seller: {
    Id: 1,
    City: 'São Paulo',
    State: 'SP',
    AdType: { Value: 'Loja' },
    FantasyName: 'Example Motors',
  },
  Media: {
    Photos: [
      {
        PhotoPath:
          'example/listing-photo.webp',
      },
    ],
  },
};

describe('canGeneratePenteFino', () => {
  it('true com url ou dadosAnuncio ou marca', () => {
    assert.equal(canGeneratePenteFino({ urlAnuncio: 'https://webmotors.com.br/x' }), true);
    assert.equal(canGeneratePenteFino({ dadosAnuncio: { fonte: 'webmotors' } }), true);
    assert.equal(canGeneratePenteFino({ marca: 'Peugeot' }), true);
    assert.equal(canGeneratePenteFino({}), false);
    assert.equal(canGeneratePenteFino(null), false);
  });
});

describe('generatePenteFino', () => {
  it('monta markdown e json a partir do raw Webmotors', () => {
    const veiculo = {
      id: 'v1',
      marca: 'Citroën',
      modelo: 'C4 Lounge',
      ano: '2020',
      kmAtual: '95538',
      valorVeiculo: '58700',
      tipoCambio: 'automatico',
      tipoVendedor: 'loja',
      favorito: true,
      urlAnuncio:
        'https://www.webmotors.com.br/comprar/citroen/c4-lounge/16-thp-flex-live-bva/4-portas/2019-2020/100001',
      sinaisRisco: { leilaoFinanceira: true, leilaoSinistro: false, repasse: false },
      dadosAnuncio: {
        fonte: 'webmotors',
        uniqueId: 100001,
        fipePercent: 97,
        precoAnunciado: 58700,
        createdDate: '2026-05-15T18:24:16.905Z',
        qtdeFotos: 1,
        revisoes: { agendaDoCarro: true, concessionaria: false },
        raw: sampleRaw,
      },
      hunter: {
        status: 'segunda_olhada',
        atencao: ['Leilão financeiro'],
        lanes: ['EXP-MARCAS-CITROEN'],
        motivos: [],
      },
    };

    const report = generatePenteFino(veiculo, {
      generatedAt: '2026-07-21T12:00:00.000Z',
    });

    assert.equal(report.uniqueId, 100001);
    assert.equal(report.filenameMd, 'pente-fino-100001.md');
    assert.equal(report.filenameJson, 'pente-fino-100001.json');
    assert.equal(report.hasRaw, true);
    assert.match(report.markdown, /# Pente fino —/);
    assert.match(report.markdown, /Checklist pente fino/);
    assert.match(report.markdown, /Leilão financeiro/);
    assert.match(report.markdown, /Example Motors/);
    assert.match(report.markdown, /Gerado em 2026-07-21T12:00:00.000Z/);
    assert.equal(report.json.raw.UniqueId, 100001);
    assert.ok(report.checklist.length >= 3);
    assert.ok(report.jsonText.includes('"UniqueId": 100001'));
  });

  it('funciona sem raw (só garagem)', () => {
    const report = generatePenteFino({
      marca: 'Peugeot',
      modelo: '2008',
      ano: '2022',
      kmAtual: '87000',
      valorVeiculo: '57500',
      dadosAnuncio: {
        fonte: 'car_hunter',
        uniqueId: 100002,
        raw: null,
        fipePercent: null,
      },
    });

    assert.equal(report.uniqueId, 100002);
    assert.equal(report.hasRaw, false);
    assert.match(report.markdown, /raw ausente|garagem/i);
    assert.match(report.markdown, /FIPE % atual/);
  });
});
