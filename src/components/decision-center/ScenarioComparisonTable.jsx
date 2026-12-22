import { Table2 } from 'lucide-react';
import { formatCurrency, formatPercent } from '../../utils/formatters';
import { computeComparisonBests } from '../../utils/decisionScore';

/** Igualdade tolerante a float para destacar a melhor célula da coluna. */
function isBest(value, best) {
  if (value == null || best == null || !Number.isFinite(value)) return false;
  return Math.abs(value - best) < 0.5;
}

function Cell({ children, best, align = 'right' }) {
  return (
    <td
      className={`px-3 py-2 whitespace-nowrap text-${align} ${
        best
          ? 'font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/20'
          : 'text-zinc-700 dark:text-zinc-300'
      }`}
    >
      {children}
    </td>
  );
}

export default function ScenarioComparisonTable({ ranked, winnerId }) {
  if (!ranked || ranked.length < 2) return null;
  const bests = computeComparisonBests(ranked);

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-1">
        <Table2 size={18} className="text-blue-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Comparativo lado a lado
        </h3>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Melhor valor de cada coluna em <span className="text-emerald-600 dark:text-emerald-400 font-semibold">verde</span>
      </p>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-zinc-400 dark:text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
              <th className="px-3 py-2 text-left font-semibold">Cenário</th>
              <th className="px-3 py-2 text-right font-semibold">Nota</th>
              <th className="px-3 py-2 text-right font-semibold">Rating</th>
              <th className="px-3 py-2 text-right font-semibold">Parcela</th>
              <th className="px-3 py-2 text-right font-semibold">Custo real/mês</th>
              <th className="px-3 py-2 text-right font-semibold">TCO</th>
              <th className="px-3 py-2 text-right font-semibold">CET a.a.</th>
              <th className="px-3 py-2 text-right font-semibold">Saldo livre</th>
              <th className="px-3 py-2 text-right font-semibold">Equity</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((item) => {
              const isWinner = item.id === winnerId;
              const ratingScore = Number(item.rating?.score) || null;
              const cet = Number(item.cetAnual) || null;
              return (
                <tr
                  key={item.id}
                  className={`border-b border-zinc-100 dark:border-zinc-800/60 ${
                    isWinner ? 'bg-emerald-50/40 dark:bg-emerald-950/10' : ''
                  }`}
                >
                  <td className="px-3 py-2 text-left font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                    {isWinner && <span className="text-emerald-500 mr-1">★</span>}
                    {item.displayName}
                  </td>
                  <Cell best={isBest(Number(item.decisionScore), bests.decisionScore)}>
                    {item.decisionScore}
                  </Cell>
                  <Cell best={isBest(ratingScore, bests.ratingScore)}>
                    {item.rating?.letra ? `${item.rating.letra} · ${ratingScore}` : '—'}
                  </Cell>
                  <Cell best={isBest(Number(item.parcela) || null, bests.parcela)}>
                    {item.parcela ? formatCurrency(item.parcela) : '—'}
                  </Cell>
                  <Cell best={isBest(Number(item.custoMensalReal) || null, bests.custoMensalReal)}>
                    {item.custoMensalReal ? formatCurrency(item.custoMensalReal) : '—'}
                  </Cell>
                  <Cell best={isBest(Number(item.tco) || null, bests.tco)}>
                    {item.tco ? formatCurrency(item.tco) : '—'}
                  </Cell>
                  <Cell best={isBest(cet, bests.cetAnual)}>
                    {cet ? formatPercent(cet * 100) : '—'}
                  </Cell>
                  <Cell best={isBest(Number(item.margemLazer), bests.margemLazer)}>
                    {formatCurrency(item.margemLazer)}
                  </Cell>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {item.equity?.underwater ? (
                      <span className="text-amber-600 dark:text-amber-400" title={`Equity negativo por ${item.equity.mesesUnderwater} meses`}>
                        ⚠ {item.equity.mesesUnderwater}m
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">✓</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
