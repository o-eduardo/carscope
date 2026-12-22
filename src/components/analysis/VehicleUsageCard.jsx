import { Gauge, Info } from 'lucide-react';

export default function VehicleUsageCard({ usage, hasData }) {
  if (!hasData) {
    return (
      <div className="card border border-amber-200 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <Info size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 mb-1">
              Uso do veículo
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Complete o ano e a quilometragem na Garagem ou no Cenário para classificar o padrão de uso.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!usage) return null;

  const kmAno = Math.round(usage.mediaKmAno).toLocaleString('pt-BR');

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <Gauge size={18} className="text-blue-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Uso do veículo
        </h3>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <span className={`badge ${
          usage.band === 'below_average' ? 'badge-excellent' :
          usage.band === 'average' ? 'badge-good' : 'badge-warning'
        }`}>
          {usage.label}
        </span>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">
          Média de <strong className="font-mono text-zinc-700 dark:text-zinc-300">{kmAno} km/ano</strong>
        </span>
      </div>

      <ul className="space-y-2">
        {usage.recommendations.map((rec) => (
          <li key={rec} className="text-sm text-zinc-600 dark:text-zinc-400 flex items-start gap-2">
            <span className="text-blue-400 mt-1">•</span>
            <span>{rec}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
