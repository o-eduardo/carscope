import { ClipboardCheck } from 'lucide-react';

const SECTIONS = [
  { key: 'financial', title: 'Situação financeira' },
  { key: 'usage', title: 'Uso do veículo' },
  { key: 'verifications', title: 'Próximas verificações' },
  { key: 'conclusion', title: 'Conclusão' },
];

export default function ExecutiveSummaryCard({ summary }) {
  if (!summary) return null;

  return (
    <div className="card border-indigo-200 dark:border-indigo-800/50 bg-gradient-to-br from-indigo-50/50 to-white dark:from-indigo-950/20 dark:to-zinc-925">
      <div className="flex items-center gap-2 mb-4">
        <ClipboardCheck size={18} className="text-indigo-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Resumo executivo
        </h3>
      </div>

      <div className="space-y-4">
        {SECTIONS.map(({ key, title }) => (
          <div key={key}>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1">
              {title}
            </p>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {summary[key]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
