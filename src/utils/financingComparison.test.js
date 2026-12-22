import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareCashVsFinanced,
  marginalEntradaBenefit,
  costOfWaiting,
  buildFinancingComparison,
} from './financingComparison.js';

const scenario = {
  valorVeiculo: 55000,
  entrada: 30000,
  ano: 2020,
  numeroParcelas: 48,
  banco: 'santander',
  taxaManual: '',
  itauCorrentista: false,
};

describe('compareCashVsFinanced', () => {
  it('financiar custa mais que à vista (juros+tarifas+IOF > 0)', () => {
    const r = compareCashVsFinanced(scenario);
    assert.ok(r.custoFinanciamento > 0);
    assert.ok(r.totalPago > r.valorCarro);
    assert.ok(r.pctSobreCarro > 0 && r.pctSobreCarro < 1);
    assert.ok(r.cetAnual > 0);
  });
});

describe('marginalEntradaBenefit', () => {
  it('mais entrada reduz juros e parcela', () => {
    const r = marginalEntradaBenefit(scenario, 5000);
    assert.equal(r.extra, 5000);
    assert.ok(r.jurosEconomizados > 0, 'economiza juros');
    assert.ok(r.quedaParcela > 0, 'parcela cai');
    assert.ok(r.parcelaDepois < r.parcelaAntes);
    // O "retorno" da entrada é o CET evitado, acima da referência de investimento.
    assert.ok(r.retornoEntradaAA > r.retornoInvestimentoAA);
  });
});

describe('costOfWaiting', () => {
  it('esperar acumulando aporte reduz juros progressivamente', () => {
    const rows = costOfWaiting(scenario, 1500, [3, 6, 12]);
    assert.equal(rows.length, 3);
    assert.ok(rows[0].jurosEconomizados >= 0);
    assert.ok(rows[2].jurosEconomizados > rows[0].jurosEconomizados, 'esperar mais economiza mais');
    assert.ok(rows[2].parcela < rows[0].parcela, 'parcela menor esperando mais');
  });

  it('aporte zero retorna vazio', () => {
    assert.deepEqual(costOfWaiting(scenario, 0), []);
  });

  it('entrada não ultrapassa o valor do carro (vira à vista)', () => {
    const rows = costOfWaiting({ ...scenario, entrada: 50000 }, 5000, [12]);
    assert.ok(rows[0].entradaAcumulada <= scenario.valorVeiculo);
    assert.equal(rows[0].quitaAVista, true);
  });
});

describe('buildFinancingComparison', () => {
  it('agrega as três análises', () => {
    const r = buildFinancingComparison(scenario, 1500);
    assert.ok(r.cashVsFinanced && r.marginal && Array.isArray(r.waiting));
  });

  it('retorna null sem saldo a financiar', () => {
    assert.equal(buildFinancingComparison({ valorVeiculo: 40000, entrada: 40000 }, 1000), null);
    assert.equal(buildFinancingComparison(null, 1000), null);
  });
});
