import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCET, calcularFinanciamento } from './calculations.js';

describe('calcularCET (TIR do fluxo)', () => {
  it('recupera a taxa quando não há tarifas/IOF (crédito puro)', () => {
    // Price puro: PV=10000, i=2%/mês, 12x → parcela; a TIR deve voltar ~2%.
    const i = 0.02;
    const n = 12;
    const pv = 10000;
    const fator = Math.pow(1 + i, n);
    const parcela = (pv * i * fator) / (fator - 1);
    const { cetMensal, cetAnual } = calcularCET({ valorLiberado: pv, parcela, numeroParcelas: n });
    assert.ok(Math.abs(cetMensal - i) < 1e-4, `cetMensal ${cetMensal} ≈ ${i}`);
    assert.ok(Math.abs(cetAnual - (Math.pow(1 + i, 12) - 1)) < 1e-3);
  });

  it('CET > taxa nominal quando há tarifas e IOF embutidos', () => {
    const r = calcularFinanciamento({
      valorCarro: 55000,
      valorEntrada: 30000,
      anoCarro: 2022,
      numeroParcelas: 48,
      banco: 'santander',
    });
    // taxa nominal 2,01% a.m.; CET real deve superá-la (paga juros sobre tarifas+IOF).
    assert.ok(r.cetEstimado > r.taxaMensal, `CET ${r.cetEstimado} > taxa ${r.taxaMensal}`);
    assert.ok(r.cetAnual > r.cetEstimado, 'CET anual > CET mensal');
    // sanidade de faixa: entre a taxa nominal e o dobro dela
    assert.ok(r.cetEstimado < r.taxaMensal * 2, 'CET não explode');
  });

  it('retorna zero para entradas inválidas', () => {
    assert.deepEqual(calcularCET({ valorLiberado: 0, parcela: 100, numeroParcelas: 12 }), {
      cetMensal: 0,
      cetAnual: 0,
    });
    assert.deepEqual(calcularCET({ valorLiberado: 10000, parcela: 0, numeroParcelas: 12 }), {
      cetMensal: 0,
      cetAnual: 0,
    });
  });

  it('Itaú (isento de tarifa cadastro) tem CET menor que Santander na mesma taxa/entrada', () => {
    const base = { valorCarro: 55000, valorEntrada: 30000, anoCarro: 2019, numeroParcelas: 48 };
    // ano 2019: Santander 2,43% vs Itaú 2,46% — mas comparo com taxa manual igual p/ isolar tarifas
    const santander = calcularFinanciamento({ ...base, banco: 'santander', taxaManual: 2.2 });
    const itau = calcularFinanciamento({ ...base, banco: 'itau', taxaManual: 2.2, itauCorrentista: true });
    assert.ok(
      itau.cetEstimado < santander.cetEstimado,
      `Itaú CET ${itau.cetEstimado} < Santander CET ${santander.cetEstimado} (isenção de tarifa)`
    );
  });
});
