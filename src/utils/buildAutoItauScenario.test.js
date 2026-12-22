import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildAutoItauScenario } from './buildAutoItauScenario.js';
import { isCenarioCompleto } from './scenarioHelpers.js';
import { getTaxaMensal } from './calculations.js';

describe('buildAutoItauScenario', () => {
  const veiculo = {
    valorVeiculo: 80000,
    ano: 2023,
    kmAtual: 30000,
  };

  it('fixa banco Itaú, correntista e nome', () => {
    const scenario = buildAutoItauScenario(veiculo, { valorEntradaDisponivel: 20000 });
    assert.equal(scenario.banco, 'itau');
    assert.equal(scenario.itauCorrentista, true);
    assert.equal(scenario.nome, 'Itaú');
    assert.equal(scenario.numeroParcelas, 48);
  });

  it('injeta entrada do orçamento e denormaliza veículo', () => {
    const scenario = buildAutoItauScenario(veiculo, { valorEntradaDisponivel: 15000 });
    assert.equal(scenario.entrada, 15000);
    assert.equal(scenario.valorVeiculo, 80000);
    assert.equal(scenario.ano, 2023);
    assert.equal(scenario.kmAtual, 30000);
  });

  it('nasce completo com parcela e CET (correntista sem tarifa de cadastro)', () => {
    const scenario = buildAutoItauScenario(veiculo, { valorEntradaDisponivel: 20000 });
    assert.equal(isCenarioCompleto(scenario), true);
    assert.ok(Number(scenario.parcela) > 0);
    assert.equal(scenario.tarifaCadastro, 0);
    assert.equal(scenario.tarifaAvaliacao, 748);
    assert.equal(scenario.taxaMensal, getTaxaMensal(2023, 'itau'));
    assert.ok(Number(scenario.cetEstimado) > Number(scenario.taxaMensal));
  });

  it('preenche estimativas de seguro/IPVA/manutenção', () => {
    const scenario = buildAutoItauScenario(veiculo, { valorEntradaDisponivel: 20000 });
    assert.ok(Number(scenario.seguro) > 0);
    assert.ok(Number(scenario.ipva) > 0);
    assert.ok(Number(scenario.manutencao) > 0);
    assert.ok(scenario.riscoKm);
  });

  it('com import incompleto (sem preço) cria rascunho Itaú sem parcela', () => {
    const scenario = buildAutoItauScenario(
      { ano: 2023, kmAtual: 10000 },
      { valorEntradaDisponivel: 10000 }
    );
    assert.equal(scenario.banco, 'itau');
    assert.equal(scenario.itauCorrentista, true);
    assert.equal(isCenarioCompleto(scenario), false);
    assert.equal(scenario.parcela, '');
  });

  it('entrada 0 ainda calcula financiamento quando há valor', () => {
    const scenario = buildAutoItauScenario(veiculo, {});
    assert.equal(scenario.entrada, 0);
    assert.equal(isCenarioCompleto(scenario), true);
    assert.ok(Number(scenario.parcela) > 0);
  });
});
