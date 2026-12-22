import { EMPTY_CENARIO } from '../storage/defaults.js';
import { getBancoLabel } from '../constants/bancos.js';
import { calcularEstimativasVeiculo, calcularFinanciamento } from './calculations.js';

/**
 * Monta um cenário Itaú a partir de um snapshot de veículo + orçamento.
 * Não depende do state React — seguro para chamar no mesmo tick de addVeiculo.
 *
 * Quando preço/ano estão presentes, já calcula financiamento e estimativas
 * (cenário completo com `parcela`). Caso contrário, devolve rascunho Itaú.
 *
 * @param {object} veiculoSnapshot — campos do veículo (form ou entidade)
 * @param {object} [budget] — orçamento com valorEntradaDisponivel
 * @returns {object} campos de cenário (sem id / veiculoId)
 */
export function buildAutoItauScenario(veiculoSnapshot = {}, budget = {}) {
  const valorVeiculo = veiculoSnapshot?.valorVeiculo ?? '';
  const ano = veiculoSnapshot?.ano ?? '';
  const kmAtual = veiculoSnapshot?.kmAtual ?? '';
  const entrada = Number(budget?.valorEntradaDisponivel) || 0;

  const scenario = {
    ...EMPTY_CENARIO,
    nome: getBancoLabel('itau'),
    valorVeiculo,
    ano,
    kmAtual,
    entrada,
    banco: 'itau',
    itauCorrentista: true,
    numeroParcelas: EMPTY_CENARIO.numeroParcelas,
  };

  const valorNum = Number(valorVeiculo);
  const temValorEAno = valorNum > 0 && Boolean(ano) && !Number.isNaN(valorNum);

  if (temValorEAno) {
    const estimativas = calcularEstimativasVeiculo(valorVeiculo, ano, kmAtual);
    if (estimativas.ipvaMensal !== '') {
      scenario.ipva = estimativas.ipvaMensal;
      scenario.seguro = estimativas.seguroMensal;
      scenario.manutencao = estimativas.manutencaoMensal;
      scenario.riscoKm = estimativas.riscoKm;
    }
  }

  // Espelha useScenarioForm: calcula quando há valor válido e entrada numérica.
  if (valorNum > 0 && !Number.isNaN(valorNum) && !Number.isNaN(entrada)) {
    const result = calcularFinanciamento({
      valorCarro: valorVeiculo,
      valorEntrada: entrada,
      anoCarro: ano,
      numeroParcelas: scenario.numeroParcelas,
      banco: 'itau',
      taxaManual: null,
      itauCorrentista: true,
    });
    Object.assign(scenario, {
      parcela: result.parcela,
      taxaMensal: result.taxaMensal,
      saldoFinanciado: result.saldoFinanciado,
      totalParcelas: result.totalParcelas,
      totalPago: result.totalPago,
      custoFinanceiro: result.custoFinanceiro,
      cetEstimado: result.cetEstimado,
      cetAnual: result.cetAnual,
      tarifaCadastro: result.tarifaCadastro,
      tarifaAvaliacao: result.tarifaAvaliacao,
      registroDetran: result.registroDetran,
      totalTarifas: result.totalTarifas,
      iof: result.iof,
      saldoBase: result.saldoBase,
      prazoMaximo: result.prazoMaximo,
      prazoIncompativel: result.prazoIncompativel,
      confortoParcela: result.confortoParcela,
    });
  }

  return scenario;
}
