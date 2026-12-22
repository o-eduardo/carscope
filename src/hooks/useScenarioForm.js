import { useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  calcCustoMensalVeiculo,
  calcIpvaMensalEfetivo,
  calcScenarioSummary,
  calcularEstimativasVeiculo,
  calcularFinanciamento,
  classificarRiscoKm,
  getConfortoParcela,
  getPrazoMaximo,
} from '../utils/calculations';

export function useScenarioForm(scenarioId, veiculoProp) {
  const { scenarios, veiculos, updateScenario, budget, expenses, goals } = useApp();
  const scenario = scenarios.find((s) => s.id === scenarioId) || null;
  const veiculo = veiculoProp || veiculos.find((v) => v.id === scenario?.veiculoId) || null;

  const handleChange = useCallback((field, value) => {
    if (!scenario) return;

    const updates = { [field]: value };

    const triggerFields = [
      'valorVeiculo', 'ano', 'kmAtual', 'entrada', 'banco',
      'numeroParcelas', 'taxaManual', 'itauCorrentista',
    ];

    if (triggerFields.includes(field)) {
      const valorCarro = field === 'valorVeiculo' ? value : scenario.valorVeiculo;
      const anoCarro = field === 'ano' ? value : scenario.ano;
      const kmAtual = field === 'kmAtual' ? value : scenario.kmAtual;
      const valorEntrada = field === 'entrada' ? value : scenario.entrada;
      const banco = field === 'banco' ? value : (scenario.banco || 'santander');
      const numeroParcelas = field === 'numeroParcelas' ? value : (scenario.numeroParcelas || 48);
      const taxaManual = field === 'taxaManual' ? value : scenario.taxaManual;
      const itauCorrentista = field === 'itauCorrentista' ? value : (scenario.itauCorrentista ?? true);

      if (['valorVeiculo', 'ano', 'kmAtual'].includes(field) && valorCarro && anoCarro && !isNaN(valorCarro)) {
        const estimativas = calcularEstimativasVeiculo(valorCarro, anoCarro, kmAtual);
        if (estimativas.ipvaMensal !== '') {
          updates.ipva = estimativas.ipvaMensal;
          updates.seguro = estimativas.seguroMensal;
          updates.manutencao = estimativas.manutencaoMensal;
          updates.riscoKm = estimativas.riscoKm;
        }
      }

      if (Number(valorCarro) > 0 && valorEntrada !== '' && !isNaN(valorCarro) && !isNaN(valorEntrada)) {
        const result = calcularFinanciamento({
          valorCarro,
          valorEntrada,
          anoCarro,
          numeroParcelas,
          banco,
          taxaManual,
          itauCorrentista,
        });
        Object.assign(updates, {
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
    }

    updateScenario(scenarioId, updates);
  }, [scenario, scenarioId, updateScenario]);

  useEffect(() => {
    if (!scenario) return;
    const valor = Number(scenario.valorVeiculo);
    if (!valor || !scenario.ano) return;
    const ipvaVazio = scenario.ipva === '' || scenario.ipva == null || Number(scenario.ipva) === 0;
    if (!ipvaVazio) return;

    const estimativas = calcularEstimativasVeiculo(scenario.valorVeiculo, scenario.ano, scenario.kmAtual);
    if (estimativas.ipvaMensal === '') return;

    updateScenario(scenarioId, {
      ipva: estimativas.ipvaMensal,
      seguro: scenario.seguro || estimativas.seguroMensal,
      manutencao: scenario.manutencao || estimativas.manutencaoMensal,
      riscoKm: scenario.riscoKm || estimativas.riscoKm,
    });
  }, [scenarioId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!scenario) return;
    const budgetEntrada = Number(budget.valorEntradaDisponivel) || 0;
    const currentEntrada = Number(scenario.entrada) || 0;
    if (budgetEntrada === currentEntrada) return;
    handleChange('entrada', budgetEntrada);
  }, [scenarioId]); // eslint-disable-line react-hooks/exhaustive-deps

  const derived = useMemo(() => {
    if (!scenario) return null;

    const entradaValor = Number(budget.valorEntradaDisponivel) || 0;
    const financiamento = calcularFinanciamento({
      valorCarro: scenario.valorVeiculo,
      valorEntrada: scenario.entrada,
      anoCarro: scenario.ano,
      numeroParcelas: scenario.numeroParcelas || 48,
      banco: scenario.banco || 'santander',
      taxaManual: scenario.taxaManual,
      itauCorrentista: scenario.itauCorrentista ?? true,
    });
    const summary = calcScenarioSummary(budget, expenses, scenario, goals.metaLazer);
    const prazoMaximo = scenario.prazoMaximo || getPrazoMaximo(scenario.ano);
    const riscoKm = scenario.riscoKm || classificarRiscoKm(scenario.kmAtual, scenario.ano);

    return {
      entradaValor,
      entradaSemValor: entradaValor === 0,
      custoTotal: calcCustoMensalVeiculo(scenario),
      ipvaEfetivo: calcIpvaMensalEfetivo(scenario),
      financiamento,
      summary,
      confortoParcela: getConfortoParcela(scenario.parcela || financiamento.parcela),
      prazoMaximo,
      prazoIncompativel: Number(scenario.numeroParcelas || 48) > prazoMaximo,
      riscoKm,
      mediaKmAnoFormatada: riscoKm
        ? Math.round(riscoKm.mediaKmAno).toLocaleString('pt-BR')
        : null,
      metaLazer: Number(goals.metaLazer) || 0,
    };
  }, [scenario, budget, expenses, goals.metaLazer]);

  return {
    scenario,
    veiculo,
    handleChange,
    derived,
  };
}
