import { useMemo, useState } from 'react';
import {
  Target,
  Calendar,
  Building2,
  CheckCircle2,
  Lightbulb,
  Info,
  TrendingUp,
  Sparkles,
  Car,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getBancoLabel } from '../constants/bancos';
import { formatCurrency, formatPercent } from '../utils/formatters';
import {
  calcScenarioSummary,
  calcCustoMensalVeiculo,
  calcSaldoRestante,
  calcReceitaTotal,
  calcDespesasFixasTotais,
  calcAporteInvestimento,
} from '../utils/calculations';
import { classifyHealth } from '../utils/healthClassifier';
import { analyzeScenarioViability, projectEntradaTimeline } from '../utils/scenarioViability';
import { isScenarioActive } from '../utils/scenarioHelpers';
import { getCustoMensalBreakdown, shouldShowOperationalInsight } from '../utils/costBreakdown';
import { computeOwnershipProjection } from '../utils/ownershipProjection';
import { buildFinancingComparison } from '../utils/financingComparison';
import { getOperationalInsightBullets } from '../utils/ratingInsights';
import {
  hasVehicleUsageData,
  resolveRiscoKm,
  classifyVehicleUsage,
  assessPreventiveHealth,
  buildPreventiveChecklist,
  getRecommendedSellerQuestions,
  buildExecutiveSummary,
} from '../utils/vehiclePreventiveHealth';
import OperationalCostInsightCard from './OperationalCostInsightCard';
import RatingContextStrip from './RatingContextStrip';
import VehicleRatingModal from './VehicleRatingModal';
import OwnershipCostCard from './analysis/OwnershipCostCard';
import OwnershipProjectionCard from './analysis/OwnershipProjectionCard';
import FinancingComparisonCard from './analysis/FinancingComparisonCard';
import VehicleUsageCard from './analysis/VehicleUsageCard';
import PreventiveHealthCard from './analysis/PreventiveHealthCard';
import ExecutiveSummaryCard from './analysis/ExecutiveSummaryCard';

// ─── Sub-components ────────────────────────────────────────────────────────────

function MetricChip({ label, value, highlight, color = 'zinc' }) {
  return (
    <div className="flex flex-col gap-0.5 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl px-4 py-3 min-w-[140px]">
      <span className="text-xs text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className={`font-mono font-bold text-base ${highlight ? `text-${color}-600 dark:text-${color}-400` : 'text-zinc-900 dark:text-zinc-100'}`}>
        {value}
      </span>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────

const MIN_RATING_OPTIONS = [
  { value: 'B', label: 'B ou superior', description: 'Rating A e B' },
  { value: 'A', label: 'Apenas A',      description: 'Somente Rating A' },
];

// Returns true when a letra meets the selected minimum
function meetsMinRating(letra, minRating) {
  const order = { A: 4, B: 3, C: 2, D: 1 };
  return (order[letra] ?? 0) >= (order[minRating] ?? 0);
}

export default function ActionPlanPanel() {
  const { budget, expenses, scenarios, veiculos, goals, thresholds } = useApp();

  // Minimum rating filter (persisted only in component state)
  const [minRating, setMinRating] = useState('B');
  const [showRaioX, setShowRaioX] = useState(false);

  // Filter to scenarios that have been fully simulated
  const activeScenarios = useMemo(
    () => scenarios.filter((s) => isScenarioActive(s, veiculos)),
    [scenarios, veiculos]
  );

  // Vehicles that have at least one active scenario AND meet the minimum rating
  const activeVeiculos = useMemo(() => {
    const ids = new Set(activeScenarios.map((s) => s.veiculoId));
    return veiculos.filter(
      (v) => ids.has(v.id) && v.rating?.letra && meetsMinRating(v.rating.letra, minRating)
    );
  }, [veiculos, activeScenarios, minRating]);

  const [selectedVeiculoId, setSelectedVeiculoId] = useState(() => activeVeiculos[0]?.id || '');

  const scenariosForVeiculo = useMemo(
    () => activeScenarios.filter((s) => s.veiculoId === selectedVeiculoId),
    [activeScenarios, selectedVeiculoId]
  );

  const [selectedScenarioId, setSelectedScenarioId] = useState(() => scenariosForVeiculo[0]?.id || '');

  const handleVeiculoChange = (veiculoId) => {
    setSelectedVeiculoId(veiculoId);
    const first = activeScenarios.find((s) => s.veiculoId === veiculoId);
    setSelectedScenarioId(first?.id || '');
  };

  const scenario = useMemo(
    () => activeScenarios.find((s) => s.id === selectedScenarioId) || null,
    [activeScenarios, selectedScenarioId]
  );

  const veiculo = useMemo(
    () => veiculos.find((v) => v.id === selectedVeiculoId) || null,
    [veiculos, selectedVeiculoId]
  );

  // ── Core financial summary (same engine as Cenários tab) ───────────────────
  const summary = useMemo(() => {
    if (!scenario) return null;
    return calcScenarioSummary(budget, expenses, scenario, goals.metaLazer);
  }, [scenario, budget, expenses, goals.metaLazer]);

  // Health classification (diagnostic only — threshold-based)
  const health = useMemo(() => {
    if (!summary) return null;
    return classifyHealth(summary.pctVeiculoSobreSobra, thresholds);
  }, [summary, thresholds]);

  const analysis = useMemo(
    () => (scenario && summary ? analyzeScenarioViability(scenario, summary, goals) : null),
    [scenario, summary, goals]
  );

  const timeline = useMemo(
    () => projectEntradaTimeline(analysis, goals.metaAporte),
    [analysis, goals.metaAporte]
  );

  // ── Parcela Máxima Saudável (diagnostic chip — metaLazer-based) ───────────
  const parcelaMaxSaudavel = useMemo(() => {
    if (!scenario) return null;
    const receitaTotal   = calcReceitaTotal(budget);
    const despesasFixas  = calcDespesasFixasTotais(expenses);
    const aporte         = calcAporteInvestimento(budget);
    const custoSemParcela = calcCustoMensalVeiculo({ ...scenario, parcela: 0 });
    const margemSemParcela = calcSaldoRestante(receitaTotal, despesasFixas, custoSemParcela, aporte);
    const metaLazer = Number(goals.metaLazer) || 0;
    const max = margemSemParcela - metaLazer;
    return max > 0 ? max : 0;
  }, [scenario, budget, expenses, goals.metaLazer]);

  const breakdown = useMemo(() => {
    if (!scenario) return null;
    return getCustoMensalBreakdown(scenario);
  }, [scenario]);

  const ownershipProjection = useMemo(() => {
    if (!scenario) return null;
    return computeOwnershipProjection({ scenario, veiculo });
  }, [scenario, veiculo]);

  const financingComparison = useMemo(() => {
    if (!scenario) return null;
    return buildFinancingComparison(scenario, goals?.metaAporte);
  }, [scenario, goals?.metaAporte]);

  const showOperationalInsight = useMemo(() => {
    if (!breakdown || !analysis) return false;
    return shouldShowOperationalInsight(breakdown, {
      custosFixosInsuficientes: analysis.custosFixosInsuficientes,
      isViavel: analysis.isViavel,
    });
  }, [breakdown, analysis]);

  const showHistoricoTipInRaioX = useMemo(() => {
    if (!showOperationalInsight || !veiculo?.rating) return true;
    const bullets = getOperationalInsightBullets(veiculo.rating, breakdown);
    return !bullets.some((b) => b.includes('histórico'));
  }, [showOperationalInsight, veiculo, breakdown]);

  const custoMaxSaudavel = useMemo(() => {
    if (parcelaMaxSaudavel == null || !breakdown) return null;
    return parcelaMaxSaudavel + breakdown.operacional;
  }, [parcelaMaxSaudavel, breakdown]);

  // ── Vehicle display name ───────────────────────────────────────────────────
  const vehicleDisplayName = useMemo(() => {
    if (!veiculo) return '';
    return [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ');
  }, [veiculo]);

  const hasUsageData = useMemo(
    () => hasVehicleUsageData(veiculo, scenario),
    [veiculo, scenario]
  );

  const riscoKm = useMemo(
    () => resolveRiscoKm(veiculo, scenario),
    [veiculo, scenario]
  );

  const vehicleUsage = useMemo(
    () => (riscoKm ? classifyVehicleUsage(riscoKm) : null),
    [riscoKm]
  );

  const preventiveHealth = useMemo(
    () => (riscoKm ? assessPreventiveHealth(veiculo, riscoKm, scenario) : null),
    [veiculo, riscoKm, scenario]
  );

  const preventiveChecklist = useMemo(
    () => (riscoKm ? buildPreventiveChecklist(veiculo, riscoKm, scenario) : []),
    [veiculo, riscoKm, scenario]
  );

  const sellerQuestions = useMemo(
    () => getRecommendedSellerQuestions(veiculo, preventiveChecklist),
    [veiculo, preventiveChecklist]
  );

  const executiveSummary = useMemo(() => {
    if (!scenario || !summary) return null;
    return buildExecutiveSummary({
      analysis,
      summary,
      usage: vehicleUsage,
      preventive: preventiveHealth,
      checklist: preventiveChecklist,
      veiculo,
    });
  }, [scenario, summary, analysis, vehicleUsage, preventiveHealth, preventiveChecklist, veiculo]);

  // ── Empty state ────────────────────────────────────────────────────────────
  if (activeVeiculos.length === 0) {
    const currentOption = MIN_RATING_OPTIONS.find((o) => o.value === minRating);
    return (
      <div className="space-y-4 animate-fade-in">
        {/* Keep the filter selector visible even in empty state */}
        <div className="card">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Critério de qualidade</span>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">— filtra veículos pelo rating mínimo</span>
            </div>
            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg p-1">
              {MIN_RATING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setMinRating(opt.value)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    minRating === opt.value
                      ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4">
            <Lightbulb size={32} className="text-zinc-400 dark:text-zinc-500" />
          </div>
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Nenhum veículo com {currentOption?.description ?? 'rating suficiente'}
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
            O critério atual exige <strong>{currentOption?.description}</strong>. Simule cenários na aba Cenários, acompanhe o rating na Garagem, ou reduza o critério acima para ver mais veículos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">

      {/* ── Header + selectors ──────────────────────────────────────────────── */}
      <div className="card">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
            <Lightbulb size={20} className="text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Análise Inteligente de Compra
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Este carro faz sentido para a sua realidade? Viabilidade, qualidade e verificações preventivas.
            </p>
          </div>
        </div>

        {/* Rating quality filter */}
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Critério de qualidade</span>
            <span className="ml-2 text-xs text-zinc-400 dark:text-zinc-500">— rating mínimo para análise</span>
          </div>
          <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg p-1">
            {MIN_RATING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => {
                  setMinRating(opt.value);
                  // reset vehicle selection when filter changes
                  setSelectedVeiculoId('');
                  setSelectedScenarioId('');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  minRating === opt.value
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="input-label">Veículo</label>
            <select
              className="select-field"
              value={selectedVeiculoId}
              onChange={(e) => handleVeiculoChange(e.target.value)}
            >
              {activeVeiculos.map((v) => (
                <option key={v.id} value={v.id}>
                  {[v.marca, v.modelo, v.ano].filter(Boolean).join(' ') || 'Veículo sem nome'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="input-label">Cenário</label>
            <select
              className="select-field"
              value={selectedScenarioId}
              onChange={(e) => setSelectedScenarioId(e.target.value)}
              disabled={scenariosForVeiculo.length === 0}
            >
              {scenariosForVeiculo.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome || `${getBancoLabel(s.banco)} · ${s.numeroParcelas || 48}x`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Diagnostic section ──────────────────────────────────────────────── */}
      {scenario && summary && health && (
        <>
          {/* ── 1. Viabilidade financeira ───────────────────────────────────── */}
          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Viabilidade financeira</span>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">— consigo pagar este carro?</span>
            </div>

            {/* Vehicle + health badge */}
            <div className="flex items-center gap-3 mb-5">
              <div className={`p-2 rounded-lg bg-${health.color}-100 dark:bg-${health.color}-900/30`}>
                <Car size={16} className={`text-${health.color}-600 dark:text-${health.color}-400`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">{vehicleDisplayName || 'Veículo'}</p>
                {scenario.nome && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{scenario.nome}</p>
                )}
              </div>
              <span className={`badge ${health.badgeClass} shrink-0`}>{health.label}</span>
            </div>

            {/* Metric chips */}
            <div className="flex flex-wrap gap-3">
              <MetricChip
                label="Meta de Lazer"
                value={Number(goals.metaLazer) > 0 ? formatCurrency(goals.metaLazer) : '—'}
                highlight={false}
              />
              <MetricChip
                label="Margem de Lazer"
                value={formatCurrency(summary.margemLazer)}
                highlight={summary.margemLazer < Number(goals.metaLazer || 0)}
                color={summary.margemLazer >= 0 ? 'emerald' : 'rose'}
              />
              <MetricChip
                label="Custo Mensal"
                value={formatCurrency(summary.custoVeiculo)}
                highlight={custoMaxSaudavel != null && summary.custoVeiculo > custoMaxSaudavel}
                color="amber"
              />
              <MetricChip
                label="Parcela Atual"
                value={formatCurrency(scenario.parcela)}
                highlight={parcelaMaxSaudavel !== null && Number(scenario.parcela) > parcelaMaxSaudavel}
                color="rose"
              />
              <MetricChip
                label="Parcela Máxima"
                value={parcelaMaxSaudavel !== null ? formatCurrency(parcelaMaxSaudavel) : '—'}
                highlight={false}
                color="emerald"
              />
            </div>

            {/* Comprometimento bar */}
            <div id="comprometimento-sobra-livre" className="mt-4">
              <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                <span>Comprometimento da sobra livre</span>
                <span className="font-mono font-medium">{formatPercent(summary.pctVeiculoSobreSobra)}</span>
              </div>
              <div className="relative w-full h-3 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    health.level === 'excellent' ? 'bg-emerald-500' :
                    health.level === 'good'      ? 'bg-blue-500' :
                    health.level === 'warning'   ? 'bg-amber-500' :
                    'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(summary.pctVeiculoSobreSobra, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                <span>Confortável ≤ {thresholds.excellent}%</span>
                <span>Atenção {thresholds.good}%</span>
                <span>Crítico {thresholds.warning}%+</span>
              </div>
            </div>

            {showOperationalInsight && breakdown && (
              <div className="mt-4">
                <OperationalCostInsightCard
                  breakdown={breakdown}
                  rating={veiculo?.rating}
                  custosFixosInsuficientes={analysis?.custosFixosInsuficientes}
                />
              </div>
            )}
          </div>

          {/* ── No meta configured ──────────────────────────────────────────── */}
          {analysis?.semMeta && (
            <div className="card border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/40 shrink-0">
                  <Info size={20} className="text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-amber-800 dark:text-amber-300 mb-1">
                    Meta de Lazer não configurada
                  </h3>
                  <p className="text-sm text-amber-700 dark:text-amber-400 leading-relaxed">
                    A análise de viabilidade é baseada na sua meta mensal de lazer. Configure esse valor na aba <strong>Metas</strong> para ativar o diagnóstico completo e o plano de ação.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Viable ──────────────────────────────────────────────────────── */}
          {analysis && !analysis.semMeta && analysis.isViavel && (
            <div className="card border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-900/10">
              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 shrink-0">
                  <CheckCircle2 size={22} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-emerald-800 dark:text-emerald-300 mb-2">
                    Este cenário já atende sua meta mensal de lazer
                  </h3>
                  <p className="text-sm text-emerald-700 dark:text-emerald-400 leading-relaxed">
                    Seu custo mensal de <strong>{formatCurrency(summary.custoVeiculo)}</strong> deixa margem de{' '}
                    <strong>{formatCurrency(analysis.margemLazer)}</strong> para lazer — suficiente para manter o orçamento planejado.
                    Você pode avançar para a compra sem comprometer seu estilo de vida.
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 font-medium">
                    <ArrowRight size={14} />
                    <span>
                      Sobra além da meta: {formatCurrency(analysis.margemLazer - analysis.metaLazer)}
                    </span>
                  </div>
                </div>
              </div>
              {veiculo?.rating && (veiculo.rating.letra === 'A' || veiculo.rating.letra === 'B') && (
                <div className="mt-4 pt-4 border-t border-emerald-200 dark:border-emerald-800/40 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                  <Sparkles size={15} />
                  <span>
                    Rating {veiculo.rating.letra} — excelente relação custo-benefício. Uma escolha inteligente.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ── Not viable ──────────────────────────────────────────────────── */}
          {analysis && !analysis.semMeta && !analysis.isViavel && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-zinc-400" />
                <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  Plano de ação
                </span>
                <span className="text-xs text-zinc-400 dark:text-zinc-500">— o que é necessário para viabilizar a compra</span>
              </div>

              {/* Deficit summary card */}
              <div className="card border border-rose-200 dark:border-rose-800/40 bg-rose-50 dark:bg-rose-900/10">
                <div className="flex items-start gap-3 mb-4">
                  <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/40 shrink-0">
                    <AlertTriangle size={20} className="text-rose-600 dark:text-rose-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-rose-800 dark:text-rose-300">
                      O cenário atual não atende à sua meta mensal de lazer
                    </h3>
                    <p className="text-sm text-rose-700 dark:text-rose-400 mt-1">
                      Déficit mensal: <strong>{formatCurrency(analysis.deficit)}</strong> abaixo da meta de {formatCurrency(analysis.metaLazer)}.
                    </p>
                  </div>
                </div>

                {/* Numbers table */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/60 dark:bg-zinc-900/40 rounded-lg px-3 py-2.5">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Meta de lazer</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{formatCurrency(analysis.metaLazer)}</span>
                  </div>
                  <div className="bg-white/60 dark:bg-zinc-900/40 rounded-lg px-3 py-2.5">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Margem atual</span>
                    <span className={`font-mono font-bold ${analysis.margemLazer < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                      {formatCurrency(analysis.margemLazer)}
                    </span>
                  </div>
                  <div className="bg-white/60 dark:bg-zinc-900/40 rounded-lg px-3 py-2.5">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Custo mensal atual</span>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-300">{formatCurrency(summary.custoVeiculo)}</span>
                  </div>
                  <div className="bg-white/60 dark:bg-zinc-900/40 rounded-lg px-3 py-2.5">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Déficit mensal</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{formatCurrency(analysis.deficit)}</span>
                  </div>
                  <div className="bg-white/60 dark:bg-zinc-900/40 rounded-lg px-3 py-2.5 col-span-2 sm:col-span-1">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Parcela atual</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{formatCurrency(analysis.parcelaAtual)}</span>
                  </div>
                </div>
              </div>

              {/* Impossible path: fixed costs exceed budget — insight shown in Diagnóstico */}
              {analysis.custosFixosInsuficientes && !showOperationalInsight && (
                <div className="card">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/30 shrink-0">
                      <AlertTriangle size={20} className="text-rose-600 dark:text-rose-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900 dark:text-zinc-50 mb-1">Custos operacionais acima do orçamento</h3>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        Os custos fixos deste veículo (seguro, IPVA, combustível, manutenção) já comprometem a meta de lazer antes mesmo de considerar a parcela. O ajuste de entrada não resolve — avalie um veículo com menor custo operacional.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Card A — Plano de entrada (parcela ideal + entrada necessária) */}
              {!analysis.custosFixosInsuficientes && (
                analysis.calcViavel ? (
                  <div className="card">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-900/30 shrink-0">
                        <Target size={20} className="text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Plano de Entrada</h3>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Cálculo com os mesmos parâmetros de financiamento do cenário
                        </p>
                      </div>
                    </div>

                    {/* Prescription text — matches spec example format */}
                    <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <p>
                        Para atingir sua meta de <strong>{formatCurrency(analysis.metaLazer)}</strong>, sua parcela deveria ser aproximadamente{' '}
                        <strong className="text-blue-700 dark:text-blue-300">{formatCurrency(analysis.parcelaIdeal)}</strong>.
                      </p>
                      <p>
                        Mantendo as mesmas condições de financiamento, seria necessário aumentar a entrada para{' '}
                        <strong className="text-blue-700 dark:text-blue-300">{formatCurrency(analysis.entradaNecessaria)}</strong>.
                      </p>
                      {analysis.aporteSugerido > 0 && (
                        <p>
                          Considere aportar aproximadamente{' '}
                          <strong className="text-indigo-700 dark:text-indigo-300">{formatCurrency(analysis.aporteSugerido)}</strong> adicionais na entrada antes da compra.
                        </p>
                      )}
                    </div>

                    {/* Numbers table */}
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="bg-zinc-50 dark:bg-zinc-800/60 rounded-lg px-3 py-2.5">
                        <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Parcela atual</span>
                        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{formatCurrency(analysis.parcelaAtual)}</span>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg px-3 py-2.5">
                        <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Parcela ideal</span>
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">{formatCurrency(analysis.parcelaIdeal)}</span>
                      </div>
                      <div className="bg-zinc-50 dark:bg-zinc-800/60 rounded-lg px-3 py-2.5">
                        <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Entrada atual</span>
                        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{formatCurrency(analysis.entradaAtual)}</span>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg px-3 py-2.5">
                        <span className="text-xs text-zinc-500 dark:text-zinc-400 block">Entrada necessária</span>
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">{formatCurrency(analysis.entradaNecessaria)}</span>
                      </div>
                      {analysis.aporteSugerido > 0 && (
                        <div className="col-span-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg px-3 py-2.5 flex items-center justify-between">
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">Aporte adicional necessário</span>
                          <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">{formatCurrency(analysis.aporteSugerido)}</span>
                        </div>
                      )}
                    </div>

                    <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500">
                      Cálculo via inverso da fórmula Price com taxa {formatPercent((analysis.taxaMensalResolvida || 0) * 100)}%/mês · {scenario.numeroParcelas || 48}x · {getBancoLabel(scenario.banco)}.
                    </p>
                  </div>
                ) : (
                  <div className="card">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/30 shrink-0">
                        <AlertTriangle size={20} className="text-rose-600 dark:text-rose-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-zinc-900 dark:text-zinc-50 mb-1">Entrada insuficiente mesmo com pagamento total</h3>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          Mesmo zerando o financiamento (entrada = valor total do veículo), os custos operacionais mensais não permitem atingir a meta de lazer. Avalie um veículo de menor custo ou reveja as despesas fixas mensais.
                        </p>
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Card B — Projeção de Linha do Tempo */}
              {timeline && (
                <div className="card">
                  <div className="flex items-start gap-3 mb-4">
                    <div className="p-2.5 rounded-xl bg-violet-100 dark:bg-violet-900/30 shrink-0">
                      <Calendar size={20} className="text-violet-600 dark:text-violet-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Projeção de Linha do Tempo</h3>
                    </div>
                  </div>
                  {timeline.semMeta ? (
                    <div className="text-sm text-zinc-600 dark:text-zinc-400 space-y-2">
                      <p>Você ainda não configurou uma meta de aporte mensal.</p>
                      <p>Defina uma meta de investimento mensal na aba <strong>Metas</strong> para calcular em quantos meses você atingirá o valor necessário de entrada.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <p>
                        Mantendo o ritmo de aporte atual de <strong>{formatCurrency(goals.metaAporte)}/mês</strong>, você acumulará o valor necessário em aproximadamente{' '}
                        <strong>{timeline.meses} {timeline.meses === 1 ? 'mês' : 'meses'}</strong>.
                      </p>
                      <p>
                        Data estimada:{' '}
                        <strong className="text-violet-700 dark:text-violet-300">{timeline.dataAlvo}</strong>.
                      </p>
                      <p className="text-zinc-500 dark:text-zinc-400 text-xs">
                        Aumentar o aporte mensal encurta esse prazo proporcionalmente.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Card C — Portabilidade (rating A/B only) */}
              {veiculo?.rating &&
                (veiculo.rating.letra === 'A' || veiculo.rating.letra === 'B') &&
                analysis.taxaMensalResolvida > 0 && (
                  <div className="card">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 shrink-0">
                        <Building2 size={20} className="text-amber-600 dark:text-amber-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Recomendação de Portabilidade</h3>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Rating {veiculo.rating.letra} — boa oportunidade de compra. Mas a taxa atual pode ser negociada.
                        </p>
                      </div>
                    </div>
                    <ul className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
                      <li className="flex items-start gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0" />
                        <span>
                          Taxa atual: <strong className="font-mono">{formatPercent((analysis.taxaMensalResolvida || 0) * 100)}%/mês</strong>. Consulte outras financeiras para tentar reduzir essa taxa — cada décimo de ponto percentual impacta diretamente a parcela.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0" />
                        <span>Verifique as taxas médias no Banco Central (bacen.gov.br) antes de fechar o financiamento.</span>
                      </li>
                    </ul>
                  </div>
                )}

              {/* Footer note */}
              <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 text-sm text-zinc-600 dark:text-zinc-400">
                <Info size={16} className="shrink-0 mt-0.5 text-zinc-400" />
                <span>
                  Todos os valores acima são calculados com os mesmos parâmetros financeiros da aba Cenários. Nenhuma regra financeira foi simplificada ou duplicada.
                </span>
              </div>
            </div>
          )}

          {/* ── 2. Qualidade da oportunidade ─────────────────────────────────── */}
          {veiculo && breakdown && (
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-emerald-500" />
                <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Qualidade da oportunidade</span>
                <span className="text-xs text-zinc-400 dark:text-zinc-500">— rating e justificativa</span>
              </div>
              <RatingContextStrip
                veiculo={veiculo}
                breakdown={breakdown}
                onOpenRaioX={() => setShowRaioX(true)}
                showHistoricoTip={showHistoricoTipInRaioX}
              />
            </div>
          )}

          {/* ── 3. Custo estimado de propriedade ─────────────────────────────── */}
          {breakdown && <OwnershipCostCard breakdown={breakdown} />}

          {/* ── 3b. Projeção de posse, revenda e equity ──────────────────────── */}
          {ownershipProjection && <OwnershipProjectionCard projection={ownershipProjection} />}

          {/* ── 3c. À vista × financiado & custo de esperar ──────────────────── */}
          {financingComparison && (
            <FinancingComparisonCard
              comparison={financingComparison}
              aporteMensal={goals?.metaAporte}
            />
          )}

          {/* ── 4. Uso do veículo ───────────────────────────────────────────── */}
          <VehicleUsageCard usage={vehicleUsage} hasData={hasUsageData} />

          {/* ── 5. Saúde preventiva do veículo ──────────────────────────────── */}
          <PreventiveHealthCard
            preventive={preventiveHealth}
            checklist={preventiveChecklist}
            sellerQuestions={sellerQuestions}
            hasData={hasUsageData}
          />

          {/* ── 6. Resumo executivo ─────────────────────────────────────────── */}
          <ExecutiveSummaryCard summary={executiveSummary} />
        </>
      )}

      {showRaioX && veiculo && (
        <VehicleRatingModal
          veiculo={veiculo}
          onClose={() => setShowRaioX(false)}
        />
      )}
    </div>
  );
}
