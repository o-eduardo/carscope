import { Sparkles, Ban } from 'lucide-react';

const RATING_CONFIG = {
  A: {
    label: 'Excelente',
    bg: 'bg-emerald-500',
    border: 'border-emerald-600',
    text: 'text-white',
    ring: 'ring-emerald-500/30',
    badgeBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    badgeBorder: 'border-emerald-200 dark:border-emerald-800',
    badgeText: 'text-emerald-700 dark:text-emerald-400',
  },
  B: {
    label: 'Bom',
    bg: 'bg-blue-500',
    border: 'border-blue-600',
    text: 'text-white',
    ring: 'ring-blue-500/30',
    badgeBg: 'bg-blue-50 dark:bg-blue-950/40',
    badgeBorder: 'border-blue-200 dark:border-blue-800',
    badgeText: 'text-blue-700 dark:text-blue-400',
  },
  C: {
    label: 'Regular',
    bg: 'bg-amber-500',
    border: 'border-amber-600',
    text: 'text-white',
    ring: 'ring-amber-500/30',
    badgeBg: 'bg-amber-50 dark:bg-amber-950/40',
    badgeBorder: 'border-amber-200 dark:border-amber-800',
    badgeText: 'text-amber-700 dark:text-amber-400',
  },
  D: {
    label: 'Ruim',
    bg: 'bg-rose-500',
    border: 'border-rose-600',
    text: 'text-white',
    ring: 'ring-rose-500/30',
    badgeBg: 'bg-rose-50 dark:bg-rose-950/40',
    badgeBorder: 'border-rose-200 dark:border-rose-800',
    badgeText: 'text-rose-700 dark:text-rose-400',
  },
};

/**
 * Badge compacto para os cards da Garagem.
 * size: 'sm' (padrão nos cards) | 'lg' (para o modal Raio-X)
 */
export default function RatingBadge({ rating, size = 'sm' }) {
  if (!rating) return null;

  if (rating.elegivel === false) {
    if (size === 'lg') {
      return (
        <div className="flex flex-col items-center gap-1">
          <div className="bg-zinc-800 dark:bg-zinc-700 text-white rounded-2xl w-20 h-20 flex flex-col items-center justify-center shadow-lg ring-4 ring-zinc-500/30">
            <Ban size={28} />
          </div>
          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Não elegível</span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold rounded-full px-2.5 py-1 border bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400">
        <Ban size={12} />
        Não elegível
      </span>
    );
  }

  const cfg = RATING_CONFIG[rating.letra] ?? RATING_CONFIG.D;

  if (size === 'lg') {
    return (
      <div className="flex flex-col items-center gap-1">
        <div className={`${cfg.bg} ${cfg.text} rounded-2xl w-20 h-20 flex flex-col items-center justify-center shadow-lg ring-4 ${cfg.ring}`}>
          <span className="text-4xl font-black leading-none">{rating.letra}</span>
        </div>
        <span className={`text-xs font-semibold ${cfg.badgeText}`}>{cfg.label}</span>
        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">{rating.score} pts</span>
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold rounded-full px-2.5 py-1 border ${cfg.badgeBg} ${cfg.badgeBorder} ${cfg.badgeText}`}>
      <span className={`${cfg.bg} ${cfg.text} rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-black shrink-0`}>
        {rating.letra}
      </span>
      {rating.score} pts · {cfg.label}
    </span>
  );
}

/**
 * Indicador sutil para quando não há rating calculado.
 */
export function RatingPendingBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 dark:text-zinc-500 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-full px-2.5 py-1">
      <Sparkles size={11} />
      Simule para gerar a nota
    </span>
  );
}
