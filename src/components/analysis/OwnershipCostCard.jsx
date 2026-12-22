import {
  Shield, Receipt, Wrench, Fuel, Banknote, ParkingCircle, AlertTriangle,
} from 'lucide-react';
import { formatCurrency, formatPercent } from '../../utils/formatters';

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

const HIGHLIGHT_KEYS = new Set(['seguro', 'ipva', 'manutencao', 'combustivel']);

export default function OwnershipCostCard({ breakdown }) {
  if (!breakdown || breakdown.total <= 0) return null;

  const operationalItems = breakdown.items.filter((i) => i.key !== 'parcela');

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider mb-1">
        Custo estimado de propriedade
      </h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Custos recorrentes mensais deste cenário
      </p>

      <p className="text-2xl font-mono font-bold text-zinc-900 dark:text-zinc-50 mb-4">
        {formatCurrency(breakdown.total)}
        <span className="text-sm font-normal text-zinc-400 ml-1">/mês</span>
      </p>

      <div className="space-y-2">
        {breakdown.parcela > 0 && (
          <CostRow
            icon={ICONS.parcela}
            label="Parcela"
            value={breakdown.parcela}
            pct={breakdown.parcelaPct}
            highlight
          />
        )}
        {operationalItems.map((item) => (
          <CostRow
            key={item.key}
            icon={ICONS[item.key] || Receipt}
            label={item.key === 'manutencao' ? 'Reserva manutenção preventiva' : item.label}
            value={item.value}
            pct={item.pct}
            highlight={HIGHLIGHT_KEYS.has(item.key)}
          />
        ))}
      </div>
    </div>
  );
}

function CostRow({ icon: Icon, label, value, pct, highlight }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg ${
      highlight ? 'bg-amber-50/60 dark:bg-amber-950/20' : 'bg-zinc-50 dark:bg-zinc-800/40'
    }`}>
      <div className="flex items-center gap-2 min-w-0">
        <Icon size={14} className="text-zinc-400 shrink-0" />
        <span className="text-sm text-zinc-700 dark:text-zinc-300 truncate">{label}</span>
      </div>
      <div className="text-right shrink-0">
        <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          {formatCurrency(value)}
        </span>
        <span className="text-xs text-zinc-400 ml-1.5">{formatPercent(pct)}</span>
      </div>
    </div>
  );
}
