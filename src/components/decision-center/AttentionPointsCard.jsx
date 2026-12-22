import { Car, AlertCircle } from 'lucide-react';

export default function AttentionPointsCard({ attention }) {
  if (!attention?.vehicles?.length) return null;

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-2">
        <Car size={18} className="text-amber-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Pontos de atenção
        </h3>
      </div>

      <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
        {attention.count === 1
          ? '1 veículo precisa de atenção — confira com o vendedor antes de fechar'
          : `${attention.count} veículos precisam de atenção — confira com o vendedor antes de fechar`}
      </p>

      <div className="space-y-4">
        {attention.vehicles.map((v) => (
          <div key={v.vehicle}>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2 flex items-center gap-1.5">
              <AlertCircle size={14} className="text-amber-500" />
              {v.vehicle}
            </p>
            <ul className="space-y-1.5 pl-5">
              {v.bullets.map((b) => (
                <li key={b.text} className="text-sm text-zinc-600 dark:text-zinc-400 list-disc">
                  {b.text}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
