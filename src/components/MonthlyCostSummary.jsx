import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Shield,
  Wrench,
  Fuel,
  Receipt,
  Banknote,
  ParkingCircle,
  AlertTriangle,
} from 'lucide-react';
import { formatCurrency, formatPercent } from '../utils/formatters';

const ICONS = {
  parcela: Banknote,
  seguro: Shield,
  ipva: Receipt,
  combustivel: Fuel,
  manutencao: Wrench,
  estacionamento: ParkingCircle,
  pedagios: AlertTriangle,
  outrosCustos: Receipt,
};

export default function MonthlyCostSummary({ breakdown }) {
  const [expanded, setExpanded] = useState(false);

  if (!breakdown || breakdown.total <= 0) return null;

  const topKeys = new Set(breakdown.items.slice(0, 2).map((i) => i.key));

  return (
    <div className="mb-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 p-4">
      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-0.5">
        Custo mensal do carro
      </p>
      <p className="text-2xl font-mono font-bold text-zinc-900 dark:text-zinc-50 mb-0.5">
        {formatCurrency(breakdown.total)}
        <span className="text-sm font-normal text-zinc-400 ml-1">/mês</span>
      </p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
        Base da sua margem de lazer
      </p>

      <div className="w-full h-3 rounded-full overflow-hidden flex bg-zinc-200 dark:bg-zinc-700 mb-2">
        {breakdown.parcela > 0 && (
          <div
            className="h-full bg-blue-500 transition-all duration-500"
            style={{ width: `${breakdown.parcelaPct}%` }}
            title={`Parcela ${formatPercent(breakdown.parcelaPct)}`}
          />
        )}
        {breakdown.operacional > 0 && (
          <div
            className="h-full bg-amber-500 transition-all duration-500"
            style={{ width: `${breakdown.operacionalPct}%` }}
            title={`Operacional ${formatPercent(breakdown.operacionalPct)}`}
          />
        )}
      </div>

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
          Parcela {formatCurrency(breakdown.parcela)} ({formatPercent(breakdown.parcelaPct)})
        </span>
        <span className="mx-2 text-zinc-300 dark:text-zinc-600">·</span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
          Operacional {formatCurrency(breakdown.operacional)} ({formatPercent(breakdown.operacionalPct)})
        </span>
      </p>

      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="mt-3 w-full flex items-center justify-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors"
      >
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        {expanded ? 'Ocultar composição' : 'Ver composição'}
      </button>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-700 grid grid-cols-2 gap-2 text-sm animate-fade-in">
          {breakdown.items.map((item) => {
            const Icon = ICONS[item.key] || Receipt;
            const isTop = topKeys.has(item.key);
            return (
              <div
                key={item.key}
                className={`flex items-center gap-2 text-zinc-600 dark:text-zinc-400 ${isTop ? 'font-medium text-zinc-800 dark:text-zinc-200' : ''}`}
              >
                <Icon size={14} className="shrink-0" />
                <span className="truncate">
                  {item.label}: {formatCurrency(item.value)}
                  <span className="text-zinc-400 dark:text-zinc-500 font-normal ml-1">
                    ({formatPercent(item.pct)})
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
