import { formatCurrency, formatPercent } from '../../utils/formatters';
import { BANCO_SELECT_OPTIONS, DEFAULT_BANCO } from '../../constants/bancos';
import CollapsibleSection from './CollapsibleSection';

export default function ScenarioFinancingTab({
  scenario,
  derived,
  onChange,
  onNavigateBudget,
}) {
  const { entradaValor, entradaSemValor, financiamento, prazoMaximo, prazoIncompativel, confortoParcela } = derived;

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {entradaSemValor ? (
          <>
            Nenhuma entrada configurada no Orçamento.{' '}
            <button type="button" onClick={onNavigateBudget} className="underline font-medium hover:opacity-75">
              Configurar entrada
            </button>
          </>
        ) : (
          <>
            Entrada de {formatCurrency(entradaValor)} do Orçamento ·{' '}
            <button type="button" onClick={onNavigateBudget} className="underline font-medium hover:opacity-75">
              alterar
            </button>
          </>
        )}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="input-label">Financeira</label>
          <select
            className="select-field"
            value={scenario.banco || DEFAULT_BANCO}
            onChange={(e) => onChange('banco', e.target.value)}
          >
            {BANCO_SELECT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="input-label">Prazo</label>
          <select
            className="select-field"
            value={scenario.numeroParcelas || 48}
            onChange={(e) => onChange('numeroParcelas', e.target.value)}
          >
            <option value="36">36 meses</option>
            <option value="48">48 meses</option>
            <option value="60">60 meses</option>
          </select>
          {prazoIncompativel && (
            <span className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 block">
              Prazo observado para esse ano: até {prazoMaximo}x
            </span>
          )}
        </div>

        <div>
          <label className="input-label">Taxa manual (%)</label>
          <input
            type="number"
            className="input-field"
            placeholder="Opcional"
            value={scenario.taxaManual || ''}
            onChange={(e) => onChange('taxaManual', e.target.value)}
            min="0"
            step="0.01"
          />
        </div>
      </div>

      <div className="rounded-xl border-2 border-zinc-200 dark:border-zinc-700 p-4 bg-zinc-50/50 dark:bg-zinc-800/30">
        <label className="input-label mb-2">Parcela mensal</label>
        <input
          type="number"
          className="input-field text-lg font-mono font-bold"
          placeholder="0,00"
          value={scenario.parcela || ''}
          onChange={(e) => onChange('parcela', e.target.value)}
          min="0"
          step="0.01"
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
          Taxa {formatPercent(financiamento.taxaMensal * 100)} · CET {formatPercent(financiamento.cetEstimado * 100)} a.m.{financiamento.cetAnual ? ` (${formatPercent(financiamento.cetAnual * 100)} a.a.)` : ''} · Total {formatCurrency(financiamento.totalPago)} · {confortoParcela.label}
        </p>
      </div>

      {scenario.banco === 'itau' && (
        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            className="h-4 w-4 accent-zinc-600"
            checked={scenario.itauCorrentista ?? true}
            onChange={(e) => onChange('itauCorrentista', e.target.checked)}
          />
          Cliente Itaú/correntista (isenção tarifa de cadastro)
        </label>
      )}

      <CollapsibleSection title="Detalhes do financiamento">
        <div className="grid grid-cols-2 gap-4 text-sm pt-3">
          <div>
            <span className="text-xs text-zinc-500 block">Base financiada</span>
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{formatCurrency(financiamento.saldoBase)}</span>
          </div>
          <div>
            <span className="text-xs text-zinc-500 block">Saldo com encargos</span>
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{formatCurrency(financiamento.saldoFinanciado)}</span>
          </div>
          <div>
            <span className="text-xs text-zinc-500 block">Tarifas</span>
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{formatCurrency(financiamento.totalTarifas)}</span>
          </div>
          <div>
            <span className="text-xs text-zinc-500 block">IOF</span>
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{formatCurrency(financiamento.iof)}</span>
          </div>
          <div className="col-span-2">
            <span className="text-xs text-zinc-500 block">Custo financeiro (juros + tarifas)</span>
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{formatCurrency(financiamento.custoFinanceiro)}</span>
          </div>
        </div>
      </CollapsibleSection>

      {!scenario.taxaManual && (
        <p className="text-xs text-amber-700 dark:text-amber-400 rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/20 px-3 py-2">
          Taxa estimada com base de mercado. Informe a taxa real se tiver simulação do banco.
        </p>
      )}
    </div>
  );
}
