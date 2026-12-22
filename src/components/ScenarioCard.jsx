import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/formatters';
import { calcScenarioSummary } from '../utils/calculations';
import { classifyHealth } from '../utils/healthClassifier';
import { Copy, ExternalLink, Trash2 } from 'lucide-react';
import VehicleColorDot from './VehicleColorDot';

export default function ScenarioCard({ scenario, onView, onEdit }) {
  const { budget, expenses, veiculos, removeScenario, duplicateScenario, goals, thresholds } = useApp();

  const summary = calcScenarioSummary(budget, expenses, scenario, goals.metaLazer);
  const health = classifyHealth(summary.pctVeiculoSobreSobra, thresholds);

  const linkedVeiculo = veiculos.find((v) => v.id === scenario.veiculoId);
  const vehicleName = linkedVeiculo
    ? [linkedVeiculo.marca, linkedVeiculo.modelo, linkedVeiculo.ano].filter(Boolean).join(' ')
    : [scenario.nome, scenario.marca, scenario.ano].filter(Boolean).join(' · ');
  const simulationName = linkedVeiculo ? scenario.nome : scenario.modelo;
  const listingUrl = linkedVeiculo?.urlAnuncio || linkedVeiculo?.dadosAnuncio?.listingUrl || '';

  const saldoOk = summary.margemLazer >= 0;

  return (
    <div
      className="card animate-fade-in hover:shadow-md transition-shadow cursor-pointer group"
      onClick={() => onView(scenario.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onView(scenario.id);
        }
      }}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-50 leading-tight truncate flex items-center gap-1.5">
            <VehicleColorDot cor={linkedVeiculo?.cor} size="sm" />
            <span className="truncate">{vehicleName || 'Veículo sem nome'}</span>
          </h3>
          {simulationName && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">{simulationName}</p>
          )}
          {listingUrl && (
            <a
              href={listingUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline mt-1"
            >
              <ExternalLink size={12} />
              Ver anúncio
            </a>
          )}
        </div>
        <span className={`badge shrink-0 ${health.badgeClass}`}>{health.label}</span>
      </div>

      <p className="text-sm text-zinc-600 dark:text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
        <span>
          Parcela{' '}
          <strong className="font-mono text-zinc-900 dark:text-zinc-100">
            {formatCurrency(scenario.parcela)}
          </strong>
        </span>
        <span className="text-zinc-300 dark:text-zinc-600">·</span>
        <span>
          Custo/mês{' '}
          <strong className="font-mono text-zinc-900 dark:text-zinc-100">
            {formatCurrency(summary.custoVeiculo)}
          </strong>
        </span>
        <span className="text-zinc-300 dark:text-zinc-600">·</span>
        <span>
          Saldo livre{' '}
          <strong className={`font-mono ${saldoOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {formatCurrency(summary.margemLazer)}
          </strong>
        </span>
      </p>

      <div
        className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => onEdit(scenario.id)}
          className="btn-ghost text-xs"
        >
          Editar
        </button>
        <button
          onClick={() => duplicateScenario(scenario.id)}
          className="btn-icon"
          title="Duplicar"
        >
          <Copy size={14} />
        </button>
        <button
          onClick={() => removeScenario(scenario.id)}
          className="btn-icon text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
          title="Remover"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
