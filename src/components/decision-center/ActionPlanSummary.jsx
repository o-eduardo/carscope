import { Wrench, ArrowRight, Calendar, Target } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export default function ActionPlanSummary({ items, metaAporte, onViewFullPlan }) {
  if (!items?.length) return null;

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <Wrench size={18} className="text-indigo-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Plano de ação
        </h3>
      </div>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
        O que fazer para viabilizar os cenários que ainda não atendem sua meta
      </p>

      <div className="space-y-3">
        {items.map(({ scenario, analysis, timeline }) => (
          <div
            key={scenario.id}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 p-4"
          >
            <p className="font-medium text-zinc-900 dark:text-zinc-100 mb-2">
              {scenario.displayName}
            </p>

            {analysis.custosFixosInsuficientes ? (
              <p className="text-sm text-rose-700 dark:text-rose-300">
                Mesmo sem parcela, os custos fixos excedem seu orçamento. Revise despesas ou meta de lazer.
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
                {analysis.aporteSugerido > 0 && (
                  <li className="flex items-start gap-2">
                    <Target size={14} className="text-indigo-500 shrink-0 mt-0.5" />
                    <span>
                      Faltam{' '}
                      <strong className="font-mono">{formatCurrency(analysis.aporteSugerido)}</strong>{' '}
                      na entrada para viabilizar
                    </span>
                  </li>
                )}
                {timeline?.semMeta === false && (
                  <li className="flex items-start gap-2">
                    <Calendar size={14} className="text-indigo-500 shrink-0 mt-0.5" />
                    <span>
                      Guardando {formatCurrency(metaAporte)}/mês, você chega em{' '}
                      <strong>{timeline.dataAlvo}</strong>
                    </span>
                  </li>
                )}
                {timeline?.semMeta === true && analysis.aporteSugerido > 0 && (
                  <li className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
                    <Calendar size={14} className="shrink-0 mt-0.5" />
                    <span>Defina uma meta de aporte no Orçamento para calcular o prazo</span>
                  </li>
                )}
              </ul>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onViewFullPlan}
        className="mt-4 flex items-center gap-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
      >
        Ver plano completo
        <ArrowRight size={14} />
      </button>
    </div>
  );
}
