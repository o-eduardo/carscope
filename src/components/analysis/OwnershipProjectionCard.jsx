import { TrendingDown, AlertTriangle, ShieldCheck, Wallet } from 'lucide-react';
import { formatCurrency, formatPercent } from '../../utils/formatters';

/**
 * Projeção de posse: valor de revenda, depreciação, custo total de propriedade (TCO)
 * e alerta de equity negativo. Mostra o custo hoje invisível de um usado.
 */
export default function OwnershipProjectionCard({ projection }) {
  if (!projection || projection.tco <= 0) return null;

  const {
    horizonteMeses,
    revenda,
    depreciacaoTotal,
    depreciacaoPct,
    baseRevenda,
    entrada,
    totalParcelas,
    operacionalAcumulado,
    saldoDevedorFinal,
    desembolsoTotal,
    tco,
    custoMensalReal,
    equity,
  } = projection;

  const baseLabel = baseRevenda === 'fipe' ? 'base FIPE' : 'base preço pago';

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-1">
        <TrendingDown size={18} className="text-rose-500" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          Projeção de posse e revenda
        </h3>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Custo real de ter o carro por {horizonteMeses} meses (prazo do financiamento)
      </p>

      {/* Hero: custo real de propriedade */}
      <div className="mb-4">
        <p className="text-2xl font-mono font-bold text-zinc-900 dark:text-zinc-50">
          {formatCurrency(tco)}
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Custo total de propriedade · {formatCurrency(custoMensalReal)}/mês real
        </p>
        <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
          = desembolso ({formatCurrency(desembolsoTotal)}) − o que você recupera vendendo no fim
        </p>
      </div>

      {/* Linhas */}
      <div className="space-y-2">
        <Row
          icon={TrendingDown}
          label={`Revenda projetada (${baseLabel})`}
          value={formatCurrency(revenda)}
          hint={`−${formatCurrency(depreciacaoTotal)} · −${formatPercent(depreciacaoPct * 100)}`}
          hintClass="text-rose-500"
        />
        <Row
          icon={Wallet}
          label="Desembolso no período"
          value={formatCurrency(desembolsoTotal)}
          hint={`entrada ${formatCurrency(entrada)} + parcelas ${formatCurrency(totalParcelas)} + custos ${formatCurrency(operacionalAcumulado)}`}
        />
        {saldoDevedorFinal > 0 && (
          <Row
            icon={AlertTriangle}
            label="Saldo a quitar ao vender"
            value={formatCurrency(saldoDevedorFinal)}
            hint="horizonte menor que o prazo — ainda há dívida"
          />
        )}
      </div>

      {/* Alerta de equity */}
      {equity?.underwater ? (
        <div className="mt-4 flex items-start gap-3 px-3 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-500" />
          <div className="text-sm text-amber-800 dark:text-amber-200">
            <p className="font-semibold mb-0.5">Equity negativo por {equity.mesesUnderwater} meses</p>
            <p className="text-xs leading-relaxed">
              Você deve mais que o carro vale
              {equity.primeiroMesPositivo
                ? ` até o mês ${equity.primeiroMesPositivo}`
                : ' durante todo o contrato'}
              . Pico: dever <strong>{formatCurrency(equity.gapMaximo)}</strong> a mais que o valor de revenda (mês {equity.gapMaximoMes}). Em perda total ou venda antecipada, o seguro/venda não cobre a dívida — considere aumentar a entrada ou encurtar o prazo.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-start gap-3 px-3 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
          <ShieldCheck size={16} className="shrink-0 mt-0.5 text-emerald-500" />
          <p className="text-sm text-emerald-800 dark:text-emerald-200">
            <strong>Sem equity negativo.</strong> Sua entrada mantém o saldo devedor sempre abaixo do valor de revenda — se precisar vender ou em caso de perda total, o carro cobre a dívida.
          </p>
        </div>
      )}
    </div>
  );
}

function Row({ icon: Icon, label, value, hint, hintClass }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/40">
      <div className="flex items-center gap-2 min-w-0">
        <Icon size={14} className="text-zinc-400 shrink-0" />
        <span className="text-sm text-zinc-700 dark:text-zinc-300 truncate">{label}</span>
      </div>
      <div className="text-right shrink-0">
        <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          {value}
        </span>
        {hint && (
          <span className={`block text-xs ${hintClass || 'text-zinc-400'}`}>{hint}</span>
        )}
      </div>
    </div>
  );
}
