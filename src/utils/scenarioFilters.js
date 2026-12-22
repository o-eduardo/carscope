import { calcScenarioSummary } from './calculations';
import { classifyHealth, meetsLeisureGoal } from './healthClassifier';
import { isScenarioActive } from './scenarioHelpers';
import { isVeiculoAtivo } from './garageSort';
import { getBancoLabel, DEFAULT_BANCO } from '../constants/bancos';

export const DEFAULT_SCENARIO_FILTERS = {
  minRating: 'all',
  healthLevel: 'all',
  leisureGoal: 'all',
  banco: 'all',
  search: '',
  sortBy: 'parcela',
};

const RATING_ORDER = { A: 4, B: 3, C: 2, D: 1 };

export function meetsMinRating(letra, minRating) {
  if (minRating === 'all') return true;
  return (RATING_ORDER[letra] ?? 0) >= (RATING_ORDER[minRating] ?? 0);
}

export function matchesSearch(veiculo, scenario, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;

  const vehicleText = [veiculo?.marca, veiculo?.modelo, veiculo?.ano]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const scenarioText = String(scenario?.nome || '').toLowerCase();
  const banco = scenario?.banco || DEFAULT_BANCO;
  const bancoText = banco === 'itau'
    ? 'itaú itau'
    : `${getBancoLabel(banco).toLowerCase()} ${banco}`;

  return vehicleText.includes(q) || scenarioText.includes(q) || bancoText.includes(q);
}

export function evaluateScenario(scenario, ctx) {
  const { budget, expenses, goals, thresholds } = ctx;
  const summary = calcScenarioSummary(budget, expenses, scenario, goals.metaLazer);
  const health = classifyHealth(summary.pctVeiculoSobreSobra, thresholds);
  const leisureGoalMet = meetsLeisureGoal(summary.margemLazer, goals.metaLazer);

  return { health, summary, leisureGoalMet };
}

function passesHealthFilter(healthLevel, health) {
  if (healthLevel === 'all') return true;
  if (healthLevel === 'viable') return health.level === 'excellent' || health.level === 'good';
  if (healthLevel === 'warning') return health.level === 'warning';
  if (healthLevel === 'critical') return health.level === 'critical';
  return true;
}

function passesLeisureFilter(leisureGoal, leisureGoalMet) {
  if (leisureGoal === 'all') return true;
  if (leisureGoalMet === null) return false;
  if (leisureGoal === 'met') return leisureGoalMet;
  if (leisureGoal === 'missed') return !leisureGoalMet;
  return true;
}

function passesBancoFilter(bancoFilter, scenario) {
  if (bancoFilter === 'all') return true;
  return (scenario.banco || DEFAULT_BANCO) === bancoFilter;
}

function passesScenarioFilters(scenario, veiculo, ctx, filters) {
  if (!matchesSearch(veiculo, scenario, filters.search)) return false;

  const evaluated = evaluateScenario(scenario, ctx);
  if (!passesHealthFilter(filters.healthLevel, evaluated.health)) return false;
  if (!passesLeisureFilter(filters.leisureGoal, evaluated.leisureGoalMet)) return false;
  if (!passesBancoFilter(filters.banco, scenario)) return false;

  return true;
}

function sortScenarios(scenarios, ctx, sortBy) {
  const withEval = scenarios.map((s) => ({ scenario: s, ...evaluateScenario(s, ctx) }));

  withEval.sort((a, b) => {
    if (sortBy === 'custo') {
      return a.summary.custoVeiculo - b.summary.custoVeiculo;
    }
    if (sortBy === 'margem') {
      return b.summary.margemLazer - a.summary.margemLazer;
    }
    return (Number(a.scenario.parcela) || 0) - (Number(b.scenario.parcela) || 0);
  });

  return withEval.map(({ scenario }) => scenario);
}

export function filterAndSortScenarios(scenarios, veiculo, ctx, filters) {
  const filtered = scenarios.filter((s) => passesScenarioFilters(s, veiculo, ctx, filters));
  return sortScenarios(filtered, ctx, filters.sortBy);
}

export function countActiveScenarios(scenarios, veiculos) {
  return scenarios.filter((s) => {
    if (!isScenarioActive(s, veiculos)) return false;
    const veiculo = veiculos.find((v) => v.id === s.veiculoId);
    return isVeiculoAtivo(veiculo);
  }).length;
}

export function countVisibleScenarios(veiculos, scenarios, ctx, filters) {
  let total = 0;
  for (const veiculo of veiculos) {
    const active = scenarios.filter(
      (s) => s.veiculoId === veiculo.id && isScenarioActive(s, ctx.veiculos)
    );
    total += filterAndSortScenarios(active, veiculo, ctx, filters).length;
  }
  return total;
}

export function filterVehicles(veiculos, filters, scenarios, ctx) {
  return veiculos.filter((veiculo) => {
    // Vendidos/indisponíveis/desistidos ficam de fora — preservados na Garagem como histórico.
    if (!isVeiculoAtivo(veiculo)) return false;

    if (filters.minRating !== 'all') {
      if (!veiculo.rating?.letra || !meetsMinRating(veiculo.rating.letra, filters.minRating)) {
        return false;
      }
    }

    const activeForVehicle = scenarios.filter(
      (s) => s.veiculoId === veiculo.id && isScenarioActive(s, ctx.veiculos)
    );

    if (activeForVehicle.length === 0) {
      if (filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        const vehicleText = [veiculo.marca, veiculo.modelo, veiculo.ano]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return vehicleText.includes(q);
      }
      const hasScenarioOnlyFilters =
        filters.healthLevel !== 'all' ||
        filters.leisureGoal !== 'all' ||
        filters.banco !== 'all';
      return !hasScenarioOnlyFilters;
    }

    return filterAndSortScenarios(activeForVehicle, veiculo, ctx, filters).length > 0;
  });
}

export function hasActiveFilters(filters) {
  return (
    filters.minRating !== 'all' ||
    filters.healthLevel !== 'all' ||
    filters.leisureGoal !== 'all' ||
    filters.banco !== 'all' ||
    String(filters.search || '').trim() !== ''
  );
}
