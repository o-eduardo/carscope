import { Compass } from 'lucide-react';

export default function DecisionCenterEmptyState({ hasDrafts }) {
  return (
    <div className="card flex flex-col items-center justify-center py-16 text-center animate-fade-in">
      <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4">
        <Compass size={32} className="text-zinc-400 dark:text-zinc-500" />
      </div>
      <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
        {hasDrafts ? 'Nenhuma simulação concluída ainda' : 'Nenhum cenário para comparar'}
      </h3>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
        {hasDrafts
          ? 'Abra os cenários criados na aba "Cenários" e calcule a parcela para ver sua Central de Decisão.'
          : 'Crie cenários de veículos na aba "Cenários" para gerar recomendações de compra.'}
      </p>
    </div>
  );
}
