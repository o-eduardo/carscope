import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapOpportunityToVeiculo, mergeHunterMeta } from './mapOpportunityToVeiculo.js';
import { importOpportunities } from './importOpportunities.js';

const sampleOpportunity = {
  listingId: 100003,
  listingUrl:
    'https://www.webmotors.com.br/comprar/citroen/c4-cactus/1-6/4-portas/2020/100003',
  status: 'lead_quente',
  motivos: ['FIPE < 95%'],
  sinaisQuentes: ['FIPE < 95%'],
  atencao: [],
  lanes: ['HOT-PARADO', 'NET-SEM-REVISAO'],
  primaryLane: 'HOT-PARADO',
  vehicle: {
    marca: 'CITROËN',
    modelo: 'C4 CACTUS',
    versao: '1.6',
    anoFabricacao: 2019,
    anoModelo: 2020,
    km: 62000,
    preco: 55900,
    cambio: 'Automática',
    cor: 'Branco',
    vendedorTipo: 'PF',
    fipePercent: 82,
    revisaoAgenda: false,
    revisaoConcessionaria: false,
    atributos: [],
    descricao: 'Lindo',
    qtdFotos: 5,
    fotoPrincipal: null,
  },
};

describe('mapOpportunityToVeiculo', () => {
  it('mapeia campos do contrato para o veículo da garagem', () => {
    const mapped = mapOpportunityToVeiculo(sampleOpportunity, { runId: 'run-1' });
    assert.equal(mapped.ano, '2020');
    assert.equal(mapped.kmAtual, '62000');
    assert.equal(mapped.valorVeiculo, '55900');
    assert.equal(mapped.tipoCambio, 'automatico');
    assert.equal(mapped.tipoVendedor, 'pessoa_fisica');
    assert.equal(mapped.dadosAnuncio.fonte, 'car_hunter');
    assert.equal(mapped.dadosAnuncio.uniqueId, 100003);
    assert.equal(mapped.hunter.status, 'lead_quente');
    assert.deepEqual(mapped.hunter.lanes, ['HOT-PARADO', 'NET-SEM-REVISAO']);
    assert.equal(mapped.hunter.runId, 'run-1');
    assert.ok(Number(mapped.valorFipe) > 0);
  });

  it('propaga createdDate/diasNoAr/tempoNoAr e goodDeal (F6)', () => {
    const now = new Date('2026-07-19T00:00:00Z').getTime();
    const opp = {
      ...sampleOpportunity,
      vehicle: { ...sampleOpportunity.vehicle, createdDate: '2026-01-10T10:00:00', goodDeal: true },
    };
    // congela "now" via campo diasNoAr calculado no mapper (usa Date.now); valida shape.
    const mapped = mapOpportunityToVeiculo(opp);
    assert.equal(mapped.dadosAnuncio.createdDate, '2026-01-10T10:00:00');
    assert.ok(mapped.dadosAnuncio.diasNoAr > 0, 'diasNoAr calculado');
    assert.notEqual(mapped.dadosAnuncio.qualidade.tempoNoAr, 'desconhecido');
    assert.equal(mapped.dadosAnuncio.goodDeal, true);
    void now;
  });

  it('sem createdDate mantém tempoNoAr desconhecido', () => {
    const mapped = mapOpportunityToVeiculo(sampleOpportunity);
    assert.equal(mapped.dadosAnuncio.createdDate, null);
    assert.equal(mapped.dadosAnuncio.diasNoAr, null);
    assert.equal(mapped.dadosAnuncio.qualidade.tempoNoAr, 'desconhecido');
  });
});

describe('mergeHunterMeta', () => {
  it('une lanes e preserva timestamps', () => {
    const merged = mergeHunterMeta(
      {
        status: 'achado',
        lanes: ['ACH-2020'],
        motivos: ['preço'],
        sinaisQuentes: [],
        atencao: [],
        importadoEm: 1000,
        runId: 'old',
      },
      {
        status: 'lead_quente',
        lanes: ['HOT-PARADO'],
        motivos: ['FIPE'],
        sinaisQuentes: ['FIPE'],
        atencao: [],
        ultimaVarreduraEm: 2000,
        runId: 'new',
      }
    );
    assert.equal(merged.status, 'lead_quente');
    assert.deepEqual(merged.lanes.sort(), ['ACH-2020', 'HOT-PARADO'].sort());
    assert.equal(merged.importadoEm, 1000);
    assert.equal(merged.ultimaVarreduraEm, 2000);
    assert.equal(merged.runId, 'new');
  });
});

describe('importOpportunities', () => {
  it('adiciona veículo novo e cria cenário', () => {
    const added = [];
    const scenarios = [];
    const result = importOpportunities(
      { opportunities: [sampleOpportunity], source: { runId: 'r1' }, summary: { imported: 1 } },
      {
        veiculos: [],
        addVeiculo: (fields) => {
          added.push(fields);
          return fields.id;
        },
        updateVeiculo: () => {},
        addScenario: (veiculoId, overrides) => {
          scenarios.push({ veiculoId, overrides });
        },
        budget: { valorEntradaDisponivel: 20000 },
      }
    );
    assert.equal(result.added, 1);
    assert.equal(result.updated, 0);
    assert.equal(result.addedIds.length, 1);
    assert.equal(result.novos.length, 1);
    assert.equal(added.length, 1);
    assert.equal(added[0].id, result.addedIds[0]);
    assert.equal(scenarios.length, 1);
    assert.equal(scenarios[0].veiculoId, result.addedIds[0]);
  });

  it('applyHunterBatch aplica tudo de uma vez', () => {
    const batches = [];
    const result = importOpportunities(
      { opportunities: [sampleOpportunity], source: { runId: 'r-batch' }, summary: { imported: 1 } },
      {
        veiculos: [],
        applyHunterBatch: (batch) => {
          batches.push(batch);
        },
        budget: {},
      }
    );
    assert.equal(result.added, 1);
    assert.equal(batches.length, 1);
    assert.equal(batches[0].adds.length, 1);
    assert.equal(batches[0].updates.length, 0);
    assert.equal(batches[0].adds[0].veiculo.dadosAnuncio.uniqueId, 100003);
  });

  it('atualiza duplicata por uniqueId sem criar de novo', () => {
    const existing = {
      id: 'existing',
      marca: 'CITROËN',
      modelo: 'C4 CACTUS',
      ano: '2020',
      kmAtual: '62000',
      urlAnuncio: sampleOpportunity.listingUrl,
      dadosAnuncio: { fonte: 'webmotors', uniqueId: 100003, listingUrl: sampleOpportunity.listingUrl },
      hunter: { status: 'achado', lanes: ['ACH-2020'], motivos: [], sinaisQuentes: [], atencao: [] },
    };
    const updates = [];
    let addCalls = 0;
    const result = importOpportunities(
      {
        opportunities: [sampleOpportunity],
        source: { runId: 'r2' },
        summary: { imported: 1 },
      },
      {
        veiculos: [existing],
        addVeiculo: () => {
          addCalls += 1;
          return 'new';
        },
        updateVeiculo: (id, patch) => {
          updates.push({ id, patch });
        },
        addScenario: () => {},
        budget: {},
      }
    );
    assert.equal(result.added, 0);
    assert.equal(result.updated, 1);
    assert.deepEqual(result.updatedIds, ['existing']);
    assert.equal(addCalls, 0);
    assert.equal(updates[0].id, 'existing');
    assert.ok(updates[0].patch.hunter.lanes.includes('HOT-PARADO'));
    assert.ok(updates[0].patch.hunter.lanes.includes('ACH-2020'));
    // Contato existente não deve ser tocado no patch
    assert.equal(updates[0].patch.contato, undefined);
  });

  it('não reimporta veículo com dislike (desistiu)', () => {
    const existing = {
      id: 'disliked',
      status: 'desistiu',
      motivoInativacao: 'Não gostei do carro',
      marca: 'CITROËN',
      modelo: 'C4 CACTUS',
      ano: '2020',
      kmAtual: '62000',
      urlAnuncio: sampleOpportunity.listingUrl,
      dadosAnuncio: { fonte: 'car_hunter', uniqueId: 100003, listingUrl: sampleOpportunity.listingUrl },
    };
    let addCalls = 0;
    let updateCalls = 0;
    const result = importOpportunities(
      {
        opportunities: [sampleOpportunity],
        source: { runId: 'r3' },
        summary: { imported: 1 },
      },
      {
        veiculos: [existing],
        addVeiculo: () => {
          addCalls += 1;
          return 'new';
        },
        updateVeiculo: () => {
          updateCalls += 1;
        },
        addScenario: () => {},
        budget: {},
      }
    );
    assert.equal(result.added, 0);
    assert.equal(result.updated, 0);
    assert.equal(result.skippedInactive, 1);
    assert.equal(result.skipped, 1);
    assert.equal(addCalls, 0);
    assert.equal(updateCalls, 0);
    assert.equal(result.novos.length, 0);
  });

  it('preserva visita/contato/status no reimport de veículo ativo', () => {
    const existing = {
      id: 'visited',
      status: 'ativo',
      marca: 'CITROËN',
      modelo: 'C4 CACTUS',
      ano: '2020',
      kmAtual: '62000',
      urlAnuncio: sampleOpportunity.listingUrl,
      dadosAnuncio: { fonte: 'car_hunter', uniqueId: 100003, listingUrl: sampleOpportunity.listingUrl },
      visita: {
        status: 'feita',
        visitadoEm: 1720000000000,
        prioridade: 'congelado',
        checkin: {
          cautelar: 'apontamentos',
          severidadeCautelar: 'critico',
          historicoLocadora: true,
          historicoOcultoAnuncio: false,
          nota: 'Desisti após visita — batida estrutural',
          apontamentos: ['suporte_dianteiro'],
        },
      },
      contato: { status: 'contatei', contatadoEm: 1710000000000, atualizadoEm: 1710000000000, nota: 'WhatsApp' },
      sinaisRisco: {
        leilaoFinanceira: false,
        leilaoSinistro: false,
        repasse: false,
        cautelarApontamentos: true,
        locadora: true,
        historicoOculto: false,
      },
    };
    const updates = [];
    const result = importOpportunities(
      {
        opportunities: [sampleOpportunity],
        source: { runId: 'r4' },
        summary: { imported: 1 },
      },
      {
        veiculos: [existing],
        addVeiculo: () => 'new',
        updateVeiculo: (id, patch) => {
          updates.push({ id, patch });
        },
        addScenario: () => {},
        budget: {},
      }
    );
    assert.equal(result.updated, 1);
    assert.equal(updates[0].patch.visita, undefined);
    assert.equal(updates[0].patch.contato, undefined);
    assert.equal(updates[0].patch.status, undefined);
    assert.equal(updates[0].patch.motivoInativacao, undefined);
    assert.equal(updates[0].patch.sinaisRisco.cautelarApontamentos, true);
    assert.equal(updates[0].patch.sinaisRisco.locadora, true);
  });

  it('dislike NÃO bloqueia outro anúncio com mesma marca/modelo/ano/km (só uniqueId/url)', () => {
    const disliked = {
      id: 'disliked-208',
      status: 'desistiu',
      motivoInativacao: 'Não gostei do carro',
      marca: 'PEUGEOT',
      modelo: '208',
      ano: '2020',
      kmAtual: '40000',
      urlAnuncio: 'https://www.webmotors.com.br/comprar/peugeot/208/x/4-portas/2020/111',
      dadosAnuncio: { fonte: 'car_hunter', uniqueId: 111 },
    };
    const otherListing = {
      ...sampleOpportunity,
      listingId: 222,
      listingUrl: 'https://www.webmotors.com.br/comprar/peugeot/208/x/4-portas/2020/222',
      vehicle: {
        ...sampleOpportunity.vehicle,
        marca: 'PEUGEOT',
        modelo: '208',
        anoModelo: 2020,
        km: 40000,
        preco: 51000,
      },
    };
    const added = [];
    const result = importOpportunities(
      {
        opportunities: [otherListing],
        source: { runId: 'r-fp' },
        summary: { imported: 1 },
      },
      {
        veiculos: [disliked],
        addVeiculo: (fields) => {
          const id = 'new-222';
          added.push({ id, ...fields });
          return id;
        },
        updateVeiculo: () => {},
        addScenario: () => {},
        budget: {},
      }
    );
    assert.equal(result.added, 1);
    assert.equal(result.skippedInactive, 0);
    assert.equal(added[0].dadosAnuncio.uniqueId, 222);
  });

  it('se existe clone inativo com visita, não recria o anúncio', () => {
    const withVisita = {
      id: 'old-inactive',
      status: 'desistiu',
      motivoInativacao: 'Não gostei do carro',
      marca: 'CITROËN',
      modelo: 'C4 CACTUS',
      ano: '2020',
      kmAtual: '62000',
      urlAnuncio: sampleOpportunity.listingUrl,
      dadosAnuncio: { fonte: 'car_hunter', uniqueId: 100003 },
      visita: {
        status: 'feita',
        prioridade: 'rebaixado',
        checkin: { nota: 'Pós-visita: não vale', cautelar: 'limpa' },
      },
    };
    const activeClone = {
      id: 'active-clone',
      status: 'ativo',
      marca: 'CITROËN',
      modelo: 'C4 CACTUS',
      ano: '2020',
      kmAtual: '62000',
      urlAnuncio: sampleOpportunity.listingUrl,
      dadosAnuncio: { fonte: 'car_hunter', uniqueId: 100003 },
    };
    let addCalls = 0;
    let updateCalls = 0;
    const result = importOpportunities(
      {
        opportunities: [sampleOpportunity],
        source: { runId: 'r5' },
        summary: { imported: 1 },
      },
      {
        veiculos: [activeClone, withVisita],
        addVeiculo: () => {
          addCalls += 1;
          return 'new';
        },
        updateVeiculo: () => {
          updateCalls += 1;
        },
        addScenario: () => {},
        budget: {},
      }
    );
    assert.equal(result.skippedInactive, 1);
    assert.equal(result.added, 0);
    assert.equal(result.updated, 0);
    assert.equal(addCalls, 0);
    assert.equal(updateCalls, 0);
  });
});
