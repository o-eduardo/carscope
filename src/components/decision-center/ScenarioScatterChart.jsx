import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ZAxis, Cell,
} from 'recharts';
import { formatCurrency } from '../../utils/formatters';

const LETTER_COLORS = { A: '#10b981', B: '#3b82f6', C: '#f59e0b', D: '#f43f5e' };

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-3 shadow-lg text-sm">
      <p className="font-semibold text-zinc-900 dark:text-zinc-50 mb-1">{d.name}</p>
      <p className="text-zinc-600 dark:text-zinc-400">
        Rating {d.letra} · <span className="font-mono">{d.y} pts</span>
      </p>
      <p className="text-zinc-600 dark:text-zinc-400">
        Custo mensal: <span className="font-mono">{formatCurrency(d.x)}</span>
      </p>
    </div>
  );
}

export default function ScenarioScatterChart({ data }) {
  if (!data?.length) return null;

  return (
    <div className="card h-full">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 mb-1 uppercase tracking-wider">
        Rating × Custo Mensal
      </h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Cada ponto é um cenário — cenário selecionado destacado
      </p>
      <ResponsiveContainer width="100%" height={220}>
        <ScatterChart margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" strokeOpacity={0.5} />
          <XAxis
            type="number"
            dataKey="x"
            name="Custo mensal"
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={{ stroke: '#e4e4e7' }}
            tickLine={false}
            tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`}
            label={{ value: 'Custo mensal', position: 'insideBottom', offset: -2, fontSize: 10, fill: '#71717a' }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Rating"
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={false}
            tickLine={false}
            domain={[0, 100]}
            label={{ value: 'Rating (pts)', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#71717a' }}
          />
          <ZAxis type="number" dataKey="isBest" range={[60, 200]} />
          <Tooltip content={<ScatterTooltip />} />
          <Scatter data={data} fill="#3b82f6">
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={entry.isBest ? '#10b981' : (LETTER_COLORS[entry.letra] || '#71717a')}
                stroke={entry.isBest ? '#059669' : 'none'}
                strokeWidth={entry.isBest ? 2 : 0}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
