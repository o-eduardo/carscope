import { Scale, PiggyBank, Clock } from 'lucide-react';
import { formatCurrency, formatPercent } from '../../utils/formatters';

/**
 * À vista × financiado e custo de esperar. Torna explícito o peso do crédito
 * (CET alto) e por que dinheiro rende mais como entrada do que investido.
 */
export default function FinancingComparisonCard({ comparison, aporteMensal }) {
  if (!comparison) return null;
  const { cashVsFinanced: cvf, marginal, waiting } = comparison;

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-1">
        <Scale size={18} className="text-violet-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          À vista × financiado & custo de esperar
        </h3>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Quanto o crédito pesa e o que a paciência economiza
      </p>

      {/* Custo de financiar */}
      <div className="mb-4">
        <p className="text-2xl font-mono font-bold text-zinc-900 dark:text-zinc-50">
          {formatCurrency(cvf.custoFinanciamento)}
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Custo de financiar vs. pagar à vista ({formatPercent(cvf.pctSobreCarro * 100)} do valor do carro)
          {cvf.cetAnual ? ` · CET ${formatPercent(cvf.cetAnual * 100)} a.a.` : ''}
        </p>
      </div>

      {/* Custo de oportunidade da entrada */}
      <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 mb-4">
        <PiggyBank size={16} className="shrink-0 mt-0.5 text-emerald-500" />
        <div className="text-sm text-emerald-800 dark:text-emerald-200">
          <p className="mb-0.5">
            Cada <strong>{formatCurrency(marginal.extra)}</strong> a mais de entrada economiza{' '}
            <strong>{formatCurrency(marginal.jurosEconomizados)}</strong> em juros
            {marginal.quedaParcela > 0 && <> e derruba a parcela em {formatCurrency(marginal.quedaParcela)}</>}.
          </p>
          <p className="text-xs leading-relaxed">
            Ou seja, o dinheiro na entrada "rende" ~<strong>{formatPercent(marginal.retornoEntradaAA * 100)} a.a.</strong> em
            juros evitados — muito acima de ~{formatPercent(marginal.retornoInvestimentoAA * 100)} a.a. de um investimento
            conservador. Priorizar a entrada bate investir.
          </p>
        </div>
      </div>

      {/* Custo de esperar */}
      {waiting.length > 0 ? (
        <div>
          <div className="flex items-center gap-2 mb-2 text-xs text-zinc-500 dark:text-zinc-400">
            <Clock size={12} />
            <span>Esperar acumulando {formatCurrency(aporteMensal)}/mês antes de comprar</span>
          </div>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-zinc-400 dark:text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                  <th className="px-3 py-2 text-left font-semibold">Espera</th>
                  <th className="px-3 py-2 text-right font-semibold">+ Entrada</th>
                  <th className="px-3 py-2 text-right font-semibold">Parcela</th>
                  <th className="px-3 py-2 text-right font-semibold">Juros evitados</th>
                </tr>
              </thead>
              <tbody>
                {waiting.map((w) => (
                  <tr key={w.meses} className="border-b border-zinc-100 dark:border-zinc-800/60">
                    <td className="px-3 py-2 text-left text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      {w.meses} meses{w.quitaAVista ? ' (à vista)' : ''}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      {formatCurrency(w.extra)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      {formatCurrency(w.parcela)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                      {formatCurrency(w.jurosEconomizados)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-xs text-zinc-400 dark:text-zinc-500">
          Defina uma meta de aporte mensal (aba Orçamento) para ver quanto a espera economiza.
        </p>
      )}
    </div>
  );
}
