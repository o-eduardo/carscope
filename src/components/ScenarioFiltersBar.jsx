import { Search, SlidersHorizontal, X } from 'lucide-react';
import { DEFAULT_SCENARIO_FILTERS, hasActiveFilters } from '../utils/scenarioFilters';
import { BANCO_FILTER_OPTIONS } from '../constants/bancos';

const RATING_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'B', label: 'B ou superior' },
  { value: 'A', label: 'Apenas A' },
];

const HEALTH_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'viable', label: 'Viável' },
  { value: 'warning', label: 'Atenção' },
  { value: 'critical', label: 'Crítica' },
];

const LEISURE_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'met', label: 'Atinge meta' },
  { value: 'missed', label: 'Abaixo da meta' },
];

const SORT_OPTIONS = [
  { value: 'parcela', label: 'Menor parcela' },
  { value: 'custo', label: 'Menor custo mensal' },
  { value: 'margem', label: 'Melhor margem' },
];

function FilterPills({ label, options, value, onChange }) {
  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</span>
      <div className="flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg p-1">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              value === opt.value
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-sm'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ScenarioFiltersBar({
  filters,
  onChange,
  onClear,
  visibleCount,
  totalCount,
}) {
  const active = hasActiveFilters(filters);

  const update = (key, val) => onChange({ ...filters, [key]: val });

  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800">
          <SlidersHorizontal size={16} className="text-zinc-500 dark:text-zinc-400" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Filtros</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {visibleCount} de {totalCount} {totalCount === 1 ? 'cenário' : 'cenários'}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          className="input-field pl-9"
          placeholder="Buscar veículo ou simulação..."
          value={filters.search}
          onChange={(e) => update('search', e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <FilterPills
          label="Rating mínimo"
          options={RATING_OPTIONS}
          value={filters.minRating}
          onChange={(v) => update('minRating', v)}
        />
        <FilterPills
          label="Saúde financeira"
          options={HEALTH_OPTIONS}
          value={filters.healthLevel}
          onChange={(v) => update('healthLevel', v)}
        />
        <FilterPills
          label="Meta de lazer"
          options={LEISURE_OPTIONS}
          value={filters.leisureGoal}
          onChange={(v) => update('leisureGoal', v)}
        />
        <FilterPills
          label="Financeira"
          options={BANCO_FILTER_OPTIONS}
          value={filters.banco}
          onChange={(v) => update('banco', v)}
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-t border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
            Ordenar por
          </label>
          <select
            className="select-field text-sm py-1.5 max-w-[220px]"
            value={filters.sortBy}
            onChange={(e) => update('sortBy', e.target.value)}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {active && (
          <button
            type="button"
            onClick={() => onClear(DEFAULT_SCENARIO_FILTERS)}
            className="btn-ghost text-xs flex items-center gap-1.5 self-start sm:self-auto"
          >
            <X size={14} />
            Limpar filtros
          </button>
        )}
      </div>
    </div>
  );
}
