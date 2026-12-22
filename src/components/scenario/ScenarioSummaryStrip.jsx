import { formatCurrency } from '../../utils/formatters';

export default function ScenarioSummaryStrip({ parcela, custoMensal, saldoLivre, metaLazer = 0 }) {
  const saldoPositivo = saldoLivre >= 0;
  const saldoOk = metaLazer > 0 ? saldoLivre >= metaLazer : saldoPositivo;

  return (
    <div className="grid grid-cols-3 gap-px bg-zinc-200 dark:bg-zinc-700 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700">
      <div className="bg-white dark:bg-zinc-925 px-4 py-3 text-center">
        <p className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-0.5">Parcela</p>
        <p className="font-mono font-bold text-sm text-zinc-900 dark:text-zinc-50">
          {parcela > 0 ? formatCurrency(parcela) : '—'}
        </p>
      </div>
      <div className="bg-white dark:bg-zinc-925 px-4 py-3 text-center">
        <p className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-0.5">Custo mensal</p>
        <p className="font-mono font-bold text-sm text-zinc-900 dark:text-zinc-50">
          {custoMensal > 0 ? formatCurrency(custoMensal) : '—'}
        </p>
      </div>
      <div className="bg-white dark:bg-zinc-925 px-4 py-3 text-center">
        <p className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-0.5">Saldo livre</p>
        <p className={`font-mono font-bold text-sm ${
          saldoOk
            ? 'text-emerald-600 dark:text-emerald-400'
            : saldoPositivo
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-rose-600 dark:text-rose-400'
        }`}>
          {formatCurrency(saldoLivre)}
        </p>
      </div>
    </div>
  );
}
