import { useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calcDespesasFixasTotais,
  calcAporteInvestimento,
} from '../utils/calculations';
import {
  buildScenarioEnrichedList,
  buildRecommendationReasons,
  buildAttentionPoints,
  buildScatterData,
  buildFinancialSummary,
  buildActionPlanItems,
} from '../utils/decisionCenter';
import {
  computeDecisionRanking,
  buildDecisionTradeoff,
  DECISION_WEIGHT_PRESETS,
} from '../utils/decisionScore';
import DecisionRecommendationCard from './decision-center/DecisionRecommendationCard';
import ScenarioRankingList from './decision-center/ScenarioRankingList';
import ScenarioComparisonTable from './decision-center/ScenarioComparisonTable';
import FinancialSituationSection from './decision-center/FinancialSituationSection';
import ActionPlanSummary from './decision-center/ActionPlanSummary';
import AttentionPointsCard from './decision-center/AttentionPointsCard';
import DecisionCenterEmptyState from './decision-center/DecisionCenterEmptyState';

const PIE_COLORS = {
  despesas: '#ef4444',
  aporte: '#8b5cf6',
  veiculo: '#f59e0b',
  lazer: '#10b981',
};

export default function Dashboard() {
  const { budget, expenses, scenarios, goals, thresholds, veiculos, setActiveTab } = useApp();
  const [decisionPreset, setDecisionPreset] = useState('equilibrio');

  const despesasFixas = calcDespesasFixasTotais(expenses);
  const aporteInvestimento = calcAporteInvestimento(budget);
  const metaLazer = goals.metaLazer;

  const enriched = useMemo(
    () => buildScenarioEnrichedList(budget, expenses, scenarios, veiculos, goals, thresholds),
    [budget, expenses, scenarios, veiculos, goals, thresholds]
  );

  const decision = useMemo(
    () => computeDecisionRanking(enriched, { weights: DECISION_WEIGHT_PRESETS[decisionPreset].weights }),
    [enriched, decisionPreset]
  );
  const selected = decision.winner;
  const ranked = decision.ranked;
  const tradeoff = useMemo(
    () => buildDecisionTradeoff(decision.winner, decision.runnerUp),
    [decision.winner, decision.runnerUp]
  );
  const reasons = useMemo(
    () => buildRecommendationReasons(selected, enriched, 'rating'),
    [selected, enriched]
  );
  const attention = useMemo(() => buildAttentionPoints(enriched), [enriched]);
  const financial = useMemo(
    () => buildFinancialSummary(enriched, metaLazer),
    [enriched, metaLazer]
  );
  const scatterData = useMemo(
    () => buildScatterData(enriched, selected?.id),
    [enriched, selected?.id]
  );
  const actionItems = useMemo(
    () => buildActionPlanItems(enriched, goals),
    [enriched, goals]
  );

  const pieData = useMemo(() => {
    if (!selected) return [];
    return [
      { name: 'Despesas Fixas', value: Math.max(despesasFixas, 0), color: PIE_COLORS.despesas },
      { name: 'Aporte', value: Math.max(aporteInvestimento, 0), color: PIE_COLORS.aporte },
      { name: 'Custo Veículo', value: Math.max(selected.custoVeiculo, 0), color: PIE_COLORS.veiculo },
      { name: 'Margem de Lazer', value: Math.max(selected.margemLazer, 0), color: PIE_COLORS.lazer },
    ].filter((d) => d.value > 0);
  }, [selected, despesasFixas, aporteInvestimento]);

  if (enriched.length === 0) {
    return <DecisionCenterEmptyState hasDrafts={scenarios.length > 0} />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
            <Compass size={20} className="text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Central de Decisão
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Qual carro comprar, por quê, e o que fazer a seguir
            </p>
          </div>
        </div>
      </header>

      <DecisionRecommendationCard
        ranking={decision}
        reasons={reasons}
        tradeoff={tradeoff}
        presets={DECISION_WEIGHT_PRESETS}
        activePreset={decisionPreset}
        onPresetChange={setDecisionPreset}
      />
      <ScenarioRankingList ranked={ranked} />
      <ScenarioComparisonTable ranked={ranked} winnerId={selected?.id} />
      <FinancialSituationSection
        financial={financial}
        scatterData={scatterData}
        pieData={pieData}
        bestScenarioName={selected?.displayName}
        exampleScenario={selected}
        metaLazer={metaLazer}
      />
      <ActionPlanSummary
        items={actionItems}
        metaAporte={goals.metaAporte}
        onViewFullPlan={() => setActiveTab('analysis')}
      />
      <AttentionPointsCard attention={attention} />
    </div>
  );
}
