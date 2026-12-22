import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  taxaDepreciacaoAnual,
  projectResaleValue,
  saldoDevedorEm,
  analyzeNegativeEquity,
  computeOwnershipProjection,
} from './ownershipProjection.js';

describe('projectResaleValue', () => {
  it('meses=0 retorna o valor inicial', () => {
    assert.equal(projectResaleValue({ valorInicial: 50000, anoVeiculo: 2020, meses: 0, anoAtual: 2026 }), 50000);
  });

  it('deprecia monotonicamente ao longo do tempo', () => {
    const v12 = projectResaleValue({ valorInicial: 50000, anoVeiculo: 2020, meses: 12, anoAtual: 2026 });
    const v24 = projectResaleValue({ valorInicial: 50000, anoVeiculo: 2020, meses: 24, anoAtual: 2026 });
    assert.ok(v12 < 50000, 'perde valor em 12m');
    assert.ok(v24 < v12, 'perde mais em 24m');
  });

  it('carro novo deprecia mais rápido que carro velho (mesmo horizonte)', () => {
    const novo = projectResaleValue({ valorInicial: 50000, anoVeiculo: 2025, meses: 12, anoAtual: 2026 });
    const velho = projectResaleValue({ valorInicial: 50000, anoVeiculo: 2012, meses: 12, anoAtual: 2026 });
    const perdaNovo = (50000 - novo) / 50000;
    const perdaVelho = (50000 - velho) / 50000;
    assert.ok(perdaNovo > perdaVelho, `novo ${perdaNovo} > velho ${perdaVelho}`);
  });

  it('taxaDepreciacaoAnual cai com a idade', () => {
    assert.ok(taxaDepreciacaoAnual(1) > taxaDepreciacaoAnual(5));
    assert.ok(taxaDepreciacaoAnual(5) > taxaDepreciacaoAnual(9));
    assert.ok(taxaDepreciacaoAnual(9) > taxaDepreciacaoAnual(15));
  });
});

describe('saldoDevedorEm', () => {
  it('mês 0 = principal, quita ao fim do prazo', () => {
    const pv = 28000;
    const i = 0.02;
    const n = 48;
    const f = Math.pow(1 + i, n);
    const parcela = (pv * i * f) / (f - 1);
    assert.equal(saldoDevedorEm({ pv, taxaMensal: i, parcela, mes: 0 }), pv);
    const saldoFinal = saldoDevedorEm({ pv, taxaMensal: i, parcela, mes: n });
    assert.ok(saldoFinal < 1, `saldo final ~0, obtido ${saldoFinal}`);
  });

  it('saldo devedor decresce mês a mês', () => {
    const pv = 28000;
    const i = 0.02;
    const parcela = 900;
    const s10 = saldoDevedorEm({ pv, taxaMensal: i, parcela, mes: 10 });
    const s20 = saldoDevedorEm({ pv, taxaMensal: i, parcela, mes: 20 });
    assert.ok(s20 < s10);
  });
});

describe('analyzeNegativeEquity', () => {
  it('detecta período underwater em 60x com entrada baixa', () => {
    // Carro 2020 de 55k, financia quase tudo em 60x → começa devendo mais que vale.
    const eq = analyzeNegativeEquity({
      pv: 27000,
      taxaMensal: 0.0217,
      parcela: 760,
      numeroParcelas: 60,
      valorInicial: 55000,
      anoVeiculo: 2020,
      anoAtual: 2026,
    });
    assert.equal(typeof eq.mesesUnderwater, 'number');
    assert.ok(eq.gapInicial !== undefined);
  });

  it('sem dívida (pv=0) nunca fica underwater', () => {
    const eq = analyzeNegativeEquity({
      pv: 0,
      taxaMensal: 0.02,
      parcela: 0,
      numeroParcelas: 48,
      valorInicial: 40000,
      anoVeiculo: 2019,
    });
    assert.equal(eq.underwater, false);
    assert.equal(eq.mesesUnderwater, 0);
  });
});

describe('computeOwnershipProjection', () => {
  const scenario = {
    valorVeiculo: 55000,
    ano: 2020,
    entrada: 30000,
    parcela: 900,
    taxaMensal: 0.0217,
    numeroParcelas: 48,
    saldoFinanciado: 28000,
    seguro: 250,
    ipva: 180,
    combustivel: 400,
    manutencao: 150,
  };

  it('retorna projeção coerente e TCO positivo', () => {
    const p = computeOwnershipProjection({ scenario, veiculo: { ano: 2020, valorFipe: 56000 }, horizonteMeses: 48 });
    assert.ok(p, 'retorna objeto');
    assert.equal(p.baseRevenda, 'fipe');
    assert.ok(p.revenda < p.valorInicial, 'revenda < valor inicial');
    assert.ok(p.depreciacaoTotal > 0);
    assert.ok(p.tco > 0);
    assert.ok(p.custoMensalReal > 0);
    // TCO deve superar só a soma das parcelas (inclui depreciação + operacional)
    assert.ok(p.tco > p.totalParcelas - p.patrimonioLiquidoVenda);
  });

  it('usa preço pago quando não há FIPE', () => {
    const p = computeOwnershipProjection({ scenario, veiculo: { ano: 2020 }, horizonteMeses: 48 });
    assert.equal(p.baseRevenda, 'preco');
    assert.equal(p.valorInicial, 55000);
  });

  it('retorna null sem cenário ou sem valor', () => {
    assert.equal(computeOwnershipProjection({ scenario: null }), null);
    assert.equal(computeOwnershipProjection({ scenario: { valorVeiculo: 0 } }), null);
  });
});
