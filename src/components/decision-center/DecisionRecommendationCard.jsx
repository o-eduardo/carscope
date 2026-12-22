import { Trophy, Sliders } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { CONFIANCA_LABEL } from '../../utils/decisionScore';
import RatingBadge from '../RatingBadge';

const CONFIANCA_CLASS = {
  alta: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  media: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  baixa: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  unica: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
};

const DIMS = [
  { key: 'qualidade', label: 'Qualidade', color: 'bg-indigo-500' },
  { key: 'custo', label: 'Custo-benefício', color: 'bg-emerald-500' },
  { key: 'viabilidade', label: 'Viabilidade', color: 'bg-blue-500' },
];

export default function DecisionRecommendationCard({
  ranking,
  reasons = [],
  tradeoff,
  presets,
  activePreset,
  onPresetChange,
}) {
  const winner = ranking?.winner;
  if (!winner) return null;

  const confianca = ranking.confianca || 'unica';

  return (
    <div className="decision-hero card border-emerald-200 dark:border-emerald-800/50 bg-gradient-to-br from-emerald-50/80 to-white dark:from-emerald-950/20 dark:to-zinc-925">
      <div className="flex items-start gap-4 flex-wrap">
        <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 shrink-0">
          <Trophy size={28} className="text-emerald-600 dark:text-emerald-400" />
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Recomendação
            </p>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CONFIANCA_CLASS[confianca]}`}>
              {CONFIANCA_LABEL[confianca]}
            </span>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 truncate">
              {winner.displayName}
            </h3>
            {winner.rating && <RatingBadge rating={winner.rating} size="sm" />}
            <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">
              {winner.decisionScore} pts
            </span>
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Custo real de posse{' '}
            <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              {formatCurrency(winner.custoMensalReal)}/mês
            </span>
            {winner.equity?.underwater && (
              <span className="text-amber-600 dark:text-amber-400"> · ⚠ equity negativo por {winner.equity.mesesUnderwater} meses</span>
            )}
          </p>

          {/* Dimensões */}
          <div className="space-y-1.5">
            {DIMS.map(({ key, label, color }) => (
              <div key={key} className="flex items-center gap-2">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 w-28 shrink-0">{label}</span>
                <div className="flex-1 h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div className={`h-full ${color} rounded-full`} style={{ width: `${winner.dims[key]}%` }} />
                </div>
                <span className="font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300 w-8 text-right">
                  {winner.dims[key]}
                </span>
              </div>
            ))}
          </div>

          {/* Trade-off vs vice */}
          {tradeoff && (
            <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                <span className="font-semibold">{tradeoff.resumo}</span>
                {tradeoff.itens.length > 0 && <>: {tradeoff.itens.join(' · ')}</>}
              </p>
            </div>
          )}

          {/* Motivos */}
          {reasons.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {reasons.map((r, i) => (
                <span
                  key={i}
                  className="text-xs px-2 py-0.5 rounded-full bg-white/70 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 border border-emerald-100 dark:border-emerald-900/40"
                >
                  {r}
                </span>
              ))}
            </div>
          )}

          {/* Pesos configuráveis */}
          {presets && onPresetChange && (
            <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40">
              <div className="flex items-center gap-1.5 mb-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <Sliders size={12} />
                <span>Prioridade da decisão</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(presets).map(([key, { label }]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onPresetChange(key)}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                      activePreset === key
                        ? 'border-emerald-400 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-white/60 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
