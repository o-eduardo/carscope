import { useState, useMemo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/formatters';
import {
  calcReceitaTotal,
  calcDespesasFixasTotais,
  calcAporteInvestimento,
  calcCustoMensalVeiculo,
  calcSaldoRestante,
} from '../utils/calculations';
import {
  Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Area, ComposedChart
} from 'recharts';

export default function SensitivityAnalysis() {
  const { budget, expenses, scenarios, goals } = useApp();
  const [selectedId, setSelectedId] = useState(scenarios[0]?.id || '');

  const scenario = scenarios.find((s) => s.id === selectedId);
  const receitaTotal = calcReceitaTotal(budget);
  const despesasFixas = calcDespesasFixasTotais(expenses);
  const aporte = calcAporteInvestimento(budget);
  const metaLazer = Number(goals.metaLazer) || 0;

  // Generate sensitivity data: vary parcela from 0 to 2x current (or at least 5000)
  const chartData = useMemo(() => {
    if (!scenario) return [];

    const currentParcela = Number(scenario.parcela) || 0;
    const maxParcela = Math.max(currentParcela * 2.5, 5000);
    const step = Math.max(Math.round(maxParcela / 50), 50);
    const data = [];

    for (let p = 0; p <= maxParcela; p += step) {
      const modifiedScenario = { ...scenario, parcela: p };
      const custoVeiculo = calcCustoMensalVeiculo(modifiedScenario);
      const margemLazer = calcSaldoRestante(receitaTotal, despesasFixas, custoVeiculo, aporte);
      data.push({
        parcela: p,
        margemLazer: Number(margemLazer.toFixed(2)),
      });
    }

    return data;
  }, [scenario, receitaTotal, despesasFixas, aporte]);

  // Find max acceptable parcela (where margem >= metaLazer)
  const maxAcceptable = useMemo(() => {
    if (!scenario) return null;
    const custoSemParcela = calcCustoMensalVeiculo({ ...scenario, parcela: 0 });
    const margemSemParcela = calcSaldoRestante(receitaTotal, despesasFixas, custoSemParcela, aporte);
    const maxP = margemSemParcela - metaLazer;
    return maxP > 0 ? maxP : 0;
  }, [scenario, receitaTotal, despesasFixas, aporte, metaLazer]);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-3 shadow-lg text-sm">
          <p className="text-zinc-500 dark:text-zinc-400 mb-1">
            Parcela: <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">{formatCurrency(label)}</span>
          </p>
          <p className={`font-mono font-semibold ${payload[0].value >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            Margem de Lazer: {formatCurrency(payload[0].value)}
          </p>
        </div>
      );
    }
    return null;
  };

  if (scenarios.length === 0) {
    return (
      <div className="card flex flex-col items-center justify-center py-16 text-center animate-fade-in">
        <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4">
          <SlidersHorizontal size={32} className="text-zinc-400 dark:text-zinc-500" />
        </div>
        <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
          Análise de Sensibilidade
        </h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
          Crie cenários de veículos para analisar como o valor da parcela impacta sua margem de lazer.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-cyan-100 dark:bg-cyan-900/30">
            <SlidersHorizontal size={20} className="text-cyan-600 dark:text-cyan-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Análise de Sensibilidade da Parcela
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Veja como a margem de lazer varia conforme o valor da parcela
            </p>
          </div>
        </div>

        {/* Scenario selector */}
        <div className="mb-6 max-w-sm">
          <label className="input-label">Cenário Base</label>
          <select
            className="select-field"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome || s.marca || 'Sem nome'}
              </option>
            ))}
          </select>
        </div>

        {/* Max acceptable indicator */}
        {maxAcceptable !== null && (
          <div className="mb-4 p-3 bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800/30 rounded-lg text-sm">
            <p className="text-cyan-800 dark:text-cyan-300">
              <strong>Parcela máxima aceitável:</strong>{' '}
              <span className="font-mono font-bold">{formatCurrency(maxAcceptable)}</span>
              {metaLazer > 0 && (
                <span className="text-cyan-600 dark:text-cyan-400">
                  {' '}(mantendo margem de lazer ≥ {formatCurrency(metaLazer)})
                </span>
              )}
            </p>
          </div>
        )}

        {/* Chart */}
        <ResponsiveContainer width="100%" height={350}>
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" strokeOpacity={0.5} />
            <XAxis
              dataKey="parcela"
              tick={{ fontSize: 11, fill: '#71717a' }}
              axisLine={{ stroke: '#e4e4e7' }}
              tickLine={false}
              tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`}
              label={{ value: 'Valor da Parcela', position: 'insideBottom', offset: -5, fontSize: 11, fill: '#71717a' }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#71717a' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`}
              label={{ value: 'Margem de Lazer', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#71717a' }}
            />
            <Tooltip content={<CustomTooltip />} />

            {/* Zero line */}
            <ReferenceLine y={0} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="4 4" />

            {/* Goal line */}
            {metaLazer > 0 && (
              <ReferenceLine
                y={metaLazer}
                stroke="#8b5cf6"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                label={{ value: `Meta Lazer: ${formatCurrency(metaLazer)}`, position: 'right', fontSize: 10, fill: '#8b5cf6' }}
              />
            )}

            {/* Current parcela marker */}
            {scenario && Number(scenario.parcela) > 0 && (
              <ReferenceLine
                x={Number(scenario.parcela)}
                stroke="#3b82f6"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                label={{ value: `Atual: ${formatCurrency(scenario.parcela)}`, position: 'top', fontSize: 10, fill: '#3b82f6' }}
              />
            )}

            <Area type="monotone" dataKey="margemLazer" fill="#10b981" fillOpacity={0.1} stroke="none" />
            <Line
              type="monotone"
              dataKey="margemLazer"
              stroke="#10b981"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
