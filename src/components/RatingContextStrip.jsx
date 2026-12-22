import RatingBadge from './RatingBadge';
import { buildRatingCostBridge, computeDicaHistorico, getCostRelatedWeakPilares } from '../utils/ratingInsights';
import { HistoricoTipCard } from './OperationalCostInsightCard';

export default function RatingContextStrip({ veiculo, breakdown, onOpenRaioX, showHistoricoTip = true }) {
  const rating = veiculo?.rating;
  if (!rating) return null;

  if (rating.elegivel === false) {
    return (
      <div className="mb-5 rounded-xl border border-rose-200 dark:border-rose-800/50 bg-rose-50 dark:bg-rose-900/10 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <RatingBadge rating={rating} />
          <span className="text-xs text-rose-700 dark:text-rose-300 truncate">{rating.motivo}</span>
        </div>
        <button
          type="button"
          onClick={onOpenRaioX}
          className="btn-ghost text-xs shrink-0 self-start sm:self-auto"
        >
          Detalhes →
        </button>
      </div>
    );
  }

  const weakPilares = getCostRelatedWeakPilares(rating, 2);
  const bridgeText = buildRatingCostBridge(rating, breakdown);
  const dicaHistorico = showHistoricoTip ? computeDicaHistorico(rating, veiculo) : null;

  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <RatingBadge rating={rating} />
          <span className="text-xs font-mono font-semibold text-zinc-600 dark:text-zinc-400">
            {rating.score} pts
          </span>
          {weakPilares.map((p) => (
            <span
              key={p.chave}
              className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-800/50 bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300"
            >
              {p.label} · Fraco
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenRaioX}
          className="btn-ghost text-xs shrink-0 self-start sm:self-auto"
        >
          Ver Raio-X completo →
        </button>
      </div>

      {bridgeText && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed px-1">
          {bridgeText}
        </p>
      )}

      {dicaHistorico && <HistoricoTipCard dicaHistorico={dicaHistorico} />}
    </div>
  );
}
