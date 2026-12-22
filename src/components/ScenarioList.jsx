import { useEffect, useMemo, useState } from 'react';
import { Car, ChevronDown, ChevronRight, ChevronUp, ExternalLink, PlayCircle, Warehouse } from 'lucide-react';
import { useApp } from '../context/AppContext';
import ScenarioCard from './ScenarioCard';
import ScenarioModal from './scenario/ScenarioModal';
import SimulationModal from './SimulationModal';
import ScenarioFiltersBar from './ScenarioFiltersBar';
import RatingBadge, { RatingPendingBadge } from './RatingBadge';
import VehicleColorDot, { getVehicleColorOption } from './VehicleColorDot';
import { isCenarioCompleto, isScenarioActive } from '../utils/scenarioHelpers';
import {
  DEFAULT_SCENARIO_FILTERS,
  countActiveScenarios,
  countVisibleScenarios,
  filterAndSortScenarios,
  filterVehicles,
  hasActiveFilters,
} from '../utils/scenarioFilters';

function formatCurrency(value) {
  const n = Number(value);
  if (!n) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function listingUrlFor(veiculo) {
  return veiculo?.urlAnuncio || veiculo?.dadosAnuncio?.listingUrl || '';
}

function VehicleGroupHeader({ veiculo, scenarioCount, expanded, onToggle, onSimulate }) {
  const title = [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') || 'Veículo';
  const hasScenarios = scenarioCount > 0;
  const listingUrl = listingUrlFor(veiculo);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-sm shadow-blue-500/20 shrink-0"
          style={
            getVehicleColorOption(veiculo.cor)
              ? { boxShadow: `0 0 0 2px ${getVehicleColorOption(veiculo.cor).hex}, 0 1px 2px 0 rgb(0 0 0 / 0.05)` }
              : undefined
          }
        >
          <Car size={18} className="text-white" />
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-50 leading-tight truncate flex items-center gap-1.5">
            <VehicleColorDot cor={veiculo.cor} size="sm" />
            <span className="truncate">{title}</span>
          </h3>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {veiculo.valorVeiculo && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {formatCurrency(veiculo.valorVeiculo)}
              </span>
            )}
            {veiculo.valorVeiculo && (
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
            )}
            {veiculo.rating
              ? <RatingBadge rating={veiculo.rating} />
              : <RatingPendingBadge />
            }
            {hasScenarios && (
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
            )}
            <span className="text-xs text-zinc-400 dark:text-zinc-500">
              {scenarioCount === 0
                ? 'Nenhuma simulação'
                : scenarioCount === 1
                ? '1 simulação'
                : `${scenarioCount} simulações`}
            </span>
            {listingUrl && (
              <>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <a
                  href={listingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline"
                >
                  <ExternalLink size={12} />
                  Ver anúncio
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap">
        {hasScenarios && (
          <button
            type="button"
            onClick={onToggle}
            className="btn-secondary flex items-center gap-1.5 text-sm"
            aria-expanded={expanded}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            <span>{expanded ? 'Ocultar cenários' : `Mostrar cenários (${scenarioCount})`}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onSimulate(veiculo)}
          className="btn-primary flex items-center gap-2"
        >
          <PlayCircle size={15} />
          <span>Simular Financiamento</span>
        </button>
      </div>
    </div>
  );
}

export default function ScenarioList() {
  const { budget, expenses, goals, thresholds, veiculos, scenarios, removeScenario } = useApp();
  const [simulatingVeiculo, setSimulatingVeiculo] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [filters, setFilters] = useState(DEFAULT_SCENARIO_FILTERS);

  const ctx = useMemo(
    () => ({ budget, expenses, goals, thresholds, veiculos }),
    [budget, expenses, goals, thresholds, veiculos]
  );

  const totalActiveCount = useMemo(
    () => countActiveScenarios(scenarios, veiculos),
    [scenarios, veiculos]
  );

  const filteredVeiculos = useMemo(
    () => filterVehicles(veiculos, filters, scenarios, ctx),
    [veiculos, filters, scenarios, ctx]
  );

  const visibleCount = useMemo(
    () => countVisibleScenarios(filteredVeiculos, scenarios, ctx, filters),
    [filteredVeiculos, scenarios, ctx, filters]
  );

  const vehicleScenariosMap = useMemo(() => {
    const map = new Map();
    for (const veiculo of filteredVeiculos) {
      const active = scenarios.filter(
        (s) => s.veiculoId === veiculo.id && isScenarioActive(s, veiculos)
      );
      map.set(veiculo.id, filterAndSortScenarios(active, veiculo, ctx, filters));
    }
    return map;
  }, [filteredVeiculos, scenarios, veiculos, ctx, filters]);

  useEffect(() => {
    if (!hasActiveFilters(filters)) return;

    const idsToExpand = filteredVeiculos
      .filter((v) => (vehicleScenariosMap.get(v.id)?.length ?? 0) > 0)
      .map((v) => v.id);

    if (idsToExpand.length === 0) return;

    setExpandedIds((prev) => {
      const next = new Set(prev);
      idsToExpand.forEach((id) => next.add(id));
      return next;
    });
  }, [filters, filteredVeiculos, vehicleScenariosMap]);

  const toggleExpanded = (veiculoId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(veiculoId)) {
        next.delete(veiculoId);
      } else {
        next.add(veiculoId);
      }
      return next;
    });
  };

  const expandAll = () => {
    const idsWithScenarios = filteredVeiculos
      .filter((v) => (vehicleScenariosMap.get(v.id)?.length ?? 0) > 0)
      .map((v) => v.id);
    setExpandedIds(new Set(idsWithScenarios));
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  const hasAnyScenarios = totalActiveCount > 0;
  const filtersActive = hasActiveFilters(filters);
  const noFilterResults = filtersActive && filteredVeiculos.length === 0 && veiculos.length > 0;

  const handleSimulate = (veiculo) => {
    setSimulatingVeiculo(veiculo);
    setEditingId(null);
  };

  const handleCloseSimulation = (scenarioId) => {
    if (scenarioId) {
      const scenario = scenarios.find((s) => s.id === scenarioId);
      if (scenario && !isCenarioCompleto(scenario)) {
        removeScenario(scenarioId);
      } else if (scenario?.veiculoId) {
        setExpandedIds((prev) => new Set(prev).add(scenario.veiculoId));
      }
    }
    setSimulatingVeiculo(null);
  };

  const handleCloseEdit = () => {
    setEditingId(null);
  };

  const handleCloseView = () => {
    setViewingId(null);
  };

  if (veiculos.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Cenários</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Simulações de financiamento por veículo
          </p>
        </div>

        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4">
            <Warehouse size={32} className="text-zinc-400 dark:text-zinc-500" />
          </div>
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Nenhum veículo cadastrado
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4 max-w-sm">
            Para criar uma simulação, primeiro cadastre o veículo na aba{' '}
            <strong className="text-zinc-700 dark:text-zinc-300">Garagem</strong>.
          </p>
          <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400">
            <ChevronRight size={14} />
            <span>Orçamento → Garagem → Cenários</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Cenários</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Simulações de financiamento por veículo
          </p>
        </div>
        {hasAnyScenarios && filteredVeiculos.length > 1 && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={expandAll} className="btn-ghost text-xs">
              Expandir todos
            </button>
            <button type="button" onClick={collapseAll} className="btn-ghost text-xs">
              Recolher todos
            </button>
          </div>
        )}
      </div>

      {hasAnyScenarios && (
        <ScenarioFiltersBar
          filters={filters}
          onChange={setFilters}
          onClear={setFilters}
          visibleCount={visibleCount}
          totalCount={totalActiveCount}
        />
      )}

      {noFilterResults ? (
        <div className="card flex flex-col items-center justify-center py-12 text-center">
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Nenhum cenário corresponde aos filtros
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4 max-w-sm">
            Tente relaxar os critérios ou limpar os filtros para ver todas as simulações.
          </p>
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_SCENARIO_FILTERS)}
            className="btn-secondary text-sm"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredVeiculos.map((veiculo) => {
            const vehicleScenarios = vehicleScenariosMap.get(veiculo.id) ?? [];
            const expanded = expandedIds.has(veiculo.id);

            return (
              <div key={veiculo.id} className="space-y-3">
                <VehicleGroupHeader
                  veiculo={veiculo}
                  scenarioCount={vehicleScenarios.length}
                  expanded={expanded}
                  onToggle={() => toggleExpanded(veiculo.id)}
                  onSimulate={handleSimulate}
                />

                {vehicleScenarios.length === 0 ? (
                  <div className="ml-4 pl-4 border-l-2 border-dashed border-zinc-200 dark:border-zinc-700">
                    <p className="text-sm text-zinc-400 dark:text-zinc-500 py-2">
                      Nenhuma simulação ainda — clique em{' '}
                      <strong className="text-zinc-500 dark:text-zinc-400">Simular Financiamento</strong> para começar.
                    </p>
                  </div>
                ) : expanded ? (
                  <div className="ml-4 pl-4 border-l-2 border-zinc-200 dark:border-zinc-700 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {vehicleScenarios.map((scenario) => (
                      <ScenarioCard
                        key={scenario.id}
                        scenario={scenario}
                        onView={setViewingId}
                        onEdit={setEditingId}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {simulatingVeiculo && (
        <SimulationModal
          veiculo={simulatingVeiculo}
          onClose={handleCloseSimulation}
        />
      )}

      {editingId && (
        <ScenarioModal
          scenarioId={editingId}
          mode="edit"
          onClose={handleCloseEdit}
        />
      )}

      {viewingId && (
        <ScenarioModal
          scenarioId={viewingId}
          mode="view"
          onClose={handleCloseView}
        />
      )}
    </div>
  );
}
