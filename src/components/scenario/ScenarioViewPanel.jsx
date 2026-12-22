import { formatCurrency, formatPercent } from '../../utils/formatters';
import { calcIpvaMensalEfetivo } from '../../utils/calculations';
import { getBancoLabel } from '../../constants/bancos';

function DetailRow({ label, value }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex justify-between text-sm py-1.5 border-b border-zinc-100 dark:border-zinc-800 last:border-0">
      <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className="font-mono text-zinc-800 dark:text-zinc-200">{value}</span>
    </div>
  );
}

export default function ScenarioViewPanel({ scenario, derived, veiculo }) {
  const { financiamento, riscoKm, mediaKmAnoFormatada } = derived;
  const ipvaEfetivo = calcIpvaMensalEfetivo(scenario);

  const costItems = [
    { label: 'Seguro', value: scenario.seguro },
    { label: 'Combustível', value: scenario.combustivel },
    { label: 'Manutenção', value: scenario.manutencao },
    {
      label: scenario.ipvaJaPagoNoAno ? 'IPVA (já pago)' : 'IPVA',
      value: scenario.ipvaJaPagoNoAno ? ipvaEfetivo : scenario.ipva,
    },
    { label: 'Estacionamento', value: scenario.estacionamento },
    { label: 'Pedágios', value: scenario.pedagios },
    { label: 'Outros', value: scenario.outrosCustos },
  ].filter((item) => item.value !== '' && item.value != null && Number(item.value) > 0);

  return (
    <div className="space-y-6">
      <section>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
          Financiamento
        </h4>
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
          <DetailRow label="Financeira" value={getBancoLabel(scenario.banco)} />
          <DetailRow label="Prazo" value={scenario.numeroParcelas ? `${scenario.numeroParcelas}x` : null} />
          <DetailRow label="Entrada" value={scenario.entrada !== '' ? formatCurrency(scenario.entrada) : null} />
          <DetailRow label="Parcela" value={scenario.parcela ? formatCurrency(scenario.parcela) : null} />
          <DetailRow label="Taxa mensal" value={financiamento.taxaMensal ? formatPercent(financiamento.taxaMensal * 100) : null} />
          <DetailRow label="CET" value={financiamento.cetEstimado ? `${formatPercent(financiamento.cetEstimado * 100)} a.m.${financiamento.cetAnual ? ` · ${formatPercent(financiamento.cetAnual * 100)} a.a.` : ''}` : null} />
          <DetailRow label="Total pago" value={financiamento.totalPago ? formatCurrency(financiamento.totalPago) : null} />
          <DetailRow label="Custo financeiro" value={financiamento.custoFinanceiro ? formatCurrency(financiamento.custoFinanceiro) : null} />
        </div>
      </section>

      {costItems.length > 0 && (
        <section>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
            Custos mensais
          </h4>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
            {costItems.map((item) => (
              <DetailRow key={item.label} label={item.label} value={formatCurrency(item.value)} />
            ))}
          </div>
        </section>
      )}

      {riscoKm && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Rodagem estimada: {mediaKmAnoFormatada} km/ano · {riscoKm.label}
        </p>
      )}

      {veiculo?.valorVeiculo && (
        <p className="text-xs text-zinc-400 dark:text-zinc-500">
          Veículo: {formatCurrency(veiculo.valorVeiculo)}
        </p>
      )}
    </div>
  );
}
