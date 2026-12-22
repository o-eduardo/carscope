import { BarChart3 } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import RatingBadge, { RatingPendingBadge } from '../RatingBadge';

function isBottomRank(rank, total) {
  if (total <= 2) return rank === total;
  return rank >= total - 1;
}

export default function ScenarioRankingList({ ranked }) {
  if (!ranked?.length) return null;

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 size={18} className="text-blue-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Ranking dos cenários
        </h3>
      </div>

      <ul className="space-y-2">
        {ranked.map((item) => {
          const isFirst = item.rank === 1;
          const isBottom = isBottomRank(item.rank, ranked.length);

          return (
            <li
              key={item.id}
              className={`rank-row flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
                isFirst
                  ? 'rank-row-highlight border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/60 dark:bg-emerald-950/20'
                  : 'border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30'
              }`}
            >
              <span className={`font-mono font-bold text-sm w-7 shrink-0 ${
                isFirst
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : isBottom
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-zinc-400'
              }`}>
                #{item.rank}
              </span>

              <div className="flex-1 min-w-0">
                <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                  {item.displayName}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Saldo livre{' '}
                  <span className={`font-mono font-semibold ${
                    item.margemLazer >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}>
                    {formatCurrency(item.margemLazer)}
                  </span>
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {item.decisionScore != null && (
                  <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400" title="Nota de decisão">
                    {item.decisionScore}
                  </span>
                )}
                {item.rating ? <RatingBadge rating={item.rating} /> : <RatingPendingBadge />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
