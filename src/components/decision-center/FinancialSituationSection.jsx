import { useState } from 'react';
import { Target, TrendingUp, AlertTriangle, ChevronDown } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import ScenarioScatterChart from './ScenarioScatterChart';
import BudgetDistributionChart from './BudgetDistributionChart';

function MetaProgressBar({ atendem, total, example, metaLazer }) {
  const pct = total > 0 ? (atendem / total) * 100 : 0;
  const [showCalc, setShowCalc] = useState(false);

  return (
    <div className="kpi-card">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-1.5 rounded-lg bg-violet-100 dark:bg-violet-900/30">
          <Target size={16} className="text-violet-600 dark:text-violet-400" />
        </div>
        <span className="kpi-label">Atendem meta de lazer</span>
      </div>
      <p className="text-lg font-bold text-violet-600 dark:text-violet-400 mb-2">
        {atendem} <span className="text-zinc-400 font-normal text-sm">de</span> {total}{' '}
        <span className="text-zinc-500 dark:text-zinc-400 font-normal text-sm">cenários</span>
      </p>
      <div className="h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-violet-500 rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      {example && (
        <>
          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            className="mt-2.5 flex items-center gap-1 text-xs text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
          >
            <ChevronDown size={12} className={`transition-transform ${showCalc ? 'rotate-180' : ''}`} />
            Como isso é calculado?
          </button>
          {showCalc && (
            <div className="mt-2 p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono leading-relaxed">
              <p className="mb-1 text-zinc-400 dark:text-zinc-500 not-italic">
                Exemplo com "{example.displayName}":
              </p>
              <div className="flex justify-between"><span>Renda total</span><span>{formatCurrency(example.receitaTotal)}</span></div>
              <div className="flex justify-between"><span>(–) Despesas fixas</span><span>{formatCurrency(example.despesasFixas)}</span></div>
              <div className="flex justify-between"><span>(–) Aporte investido</span><span>{formatCurrency(example.aporteInvestimento)}</span></div>
              <div className="flex justify-between"><span>(–) Custo do carro</span><span>{formatCurrency(example.custoVeiculo)}</span></div>
              <div className="border-t border-zinc-200 dark:border-zinc-700 mt-1 pt-1 flex justify-between font-semibold">
                <span>Sobra livre</span><span>{formatCurrency(example.margemLazer)}</span>
              </div>
              <p className="mt-1.5 not-italic text-zinc-500 dark:text-zinc-400">
                {example.leisureGoalMet ? '✓' : '✗'} {example.leisureGoalMet ? 'Atinge' : 'Não atinge'} a meta de lazer de {formatCurrency(metaLazer)}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function FinancialSituationSection({
  financial,
  scatterData,
  pieData,
  bestScenarioName,
  exampleScenario,
  metaLazer,
}) {
  const { metaDefinida, atendemMeta, total, avgSaldoLivre, furthest } = financial;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Target size={18} className="text-violet-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Situação financeira
        </h3>
      </div>

      <div className={`grid grid-cols-1 gap-4 ${metaDefinida ? 'md:grid-cols-3' : 'md:grid-cols-1'}`}>
        {metaDefinida && (
          <MetaProgressBar atendem={atendemMeta} total={total} example={exampleScenario} metaLazer={metaLazer} />
        )}

        <div className="kpi-card">
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <TrendingUp size={16} className="text-blue-600 dark:text-blue-400" />
            </div>
            <span className="kpi-label">Saldo livre médio</span>
          </div>
          <span className={`kpi-value text-lg ${
            avgSaldoLivre >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'
          }`}>
            {formatCurrency(avgSaldoLivre)}
          </span>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Dinheiro livre após todos os custos
          </p>
        </div>

        {metaDefinida && furthest && (
          <div className="kpi-card border-amber-200 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20">
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />
              </div>
              <span className="kpi-label">Mais distante da meta</span>
            </div>
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 truncate mb-1">
              {furthest.displayName}
            </p>
            <p className="text-sm text-amber-800 dark:text-amber-300">
              Faltam{' '}
              <strong className="font-mono">{formatCurrency(furthest.deficit)}</strong>/mês
              para atingir sua meta de lazer
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ScenarioScatterChart data={scatterData} />
        <BudgetDistributionChart pieData={pieData} scenarioName={bestScenarioName} />
      </div>
    </div>
  );
}
