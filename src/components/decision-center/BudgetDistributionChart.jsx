import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { formatCurrency } from '../../utils/formatters';

function PieTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-3 shadow-lg text-sm">
      <p style={{ color: item.payload.color }} className="font-semibold">{item.name}</p>
      <p className="font-mono text-zinc-700 dark:text-zinc-300">{formatCurrency(item.value)}</p>
    </div>
  );
}

export default function BudgetDistributionChart({ pieData, scenarioName }) {
  if (!pieData?.length) return null;

  return (
    <div className="card h-full">
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 mb-1 uppercase tracking-wider">
        Distribuição do Orçamento
      </h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Cenário: {scenarioName}
      </p>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={pieData}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={85}
            paddingAngle={3}
            dataKey="value"
            stroke="none"
          >
            {pieData.map((entry, index) => (
              <Cell key={index} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<PieTooltip />} />
          <Legend
            verticalAlign="bottom"
            height={36}
            formatter={(value) => (
              <span className="text-xs text-zinc-600 dark:text-zinc-400">{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
