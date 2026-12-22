import { Wrench, HelpCircle, Info } from 'lucide-react';
import { CHECKLIST_FOOTER_MESSAGE } from '../../utils/vehiclePreventiveHealth';

export default function PreventiveHealthCard({
  preventive,
  checklist,
  sellerQuestions,
  hasData,
}) {
  if (!hasData) {
    return (
      <div className="card border border-amber-200 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <Info size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 mb-1">
              Saúde preventiva do veículo
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Informe ano e quilometragem para gerar verificações preventivas e perguntas ao vendedor.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!preventive) return null;

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <Wrench size={18} className="text-amber-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Saúde preventiva do veículo
        </h3>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <span className={`w-3 h-3 rounded-full shrink-0 ${preventive.dotClass}`} />
        <span className={`badge ${preventive.badgeClass}`}>{preventive.label}</span>
        {preventive.factors?.length > 0 && (
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {preventive.factors.join(' · ')}
          </span>
        )}
      </div>

      {checklist?.length > 0 && (
        <div className="mb-5">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
            Verificações recomendadas
          </p>
          <ul className="space-y-2">
            {checklist.map((item) => (
              <li
                key={item.id}
                className="text-sm px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800"
              >
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{item.label}</span>
                <span className="text-zinc-500 dark:text-zinc-400"> — {item.reason}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-3 italic">
            {CHECKLIST_FOOTER_MESSAGE}
          </p>
        </div>
      )}

      {checklist?.length === 0 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
          Com os dados atuais, não há itens preventivos específicos além das revisões de rotina. Confirme o histórico com o vendedor.
        </p>
      )}

      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <HelpCircle size={16} className="text-indigo-500" />
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
            Perguntas recomendadas ao vendedor
          </p>
        </div>
        <ul className="space-y-1.5">
          {sellerQuestions?.map((q) => (
            <li key={q.id} className="text-sm text-zinc-700 dark:text-zinc-300 flex items-start gap-2">
              <span className="text-indigo-400 mt-0.5">?</span>
              <span>{q.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-zinc-400 dark:text-zinc-500 border-t border-zinc-100 dark:border-zinc-800 pt-3">
        Esta análise orienta verificações preventivas e não substitui uma inspeção mecânica profissional.
      </p>
    </div>
  );
}
