import { formatCurrency } from '../../utils/formatters';
import CollapsibleSection from './CollapsibleSection';

const ESSENTIAL_COSTS = [
  { key: 'seguro', label: 'Seguro mensal (R$)' },
  { key: 'combustivel', label: 'Combustível (R$)' },
  { key: 'manutencao', label: 'Manutenção preventiva (R$)' },
];

const OPTIONAL_COSTS = [
  { key: 'estacionamento', label: 'Estacionamento (R$)' },
  { key: 'pedagios', label: 'Pedágios (R$)' },
  { key: 'outrosCustos', label: 'Outros custos (R$)' },
];

export default function ScenarioCostsTab({ scenario, derived, onChange }) {
  const { custoTotal, ipvaEfetivo, riscoKm, mediaKmAnoFormatada } = derived;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {ESSENTIAL_COSTS.map(({ key, label }) => (
          <div key={key}>
            <label className="input-label">{label}</label>
            <input
              type="number"
              className="input-field"
              placeholder="0,00"
              value={scenario[key] ?? ''}
              onChange={(e) => onChange(key, e.target.value)}
              min="0"
              step="0.01"
            />
            {key === 'manutencao' && riscoKm && (
              <span className="text-[10px] text-zinc-400 mt-1 block">
                {mediaKmAnoFormatada} km/ano · fator {riscoKm.multiplicadorManutencao.toFixed(1)}x
              </span>
            )}
          </div>
        ))}

        <div className="sm:col-span-2">
          <label className="input-label">IPVA mensal (R$)</label>
          <input
            type="number"
            className={`input-field ${scenario.ipvaJaPagoNoAno ? 'opacity-60' : ''}`}
            placeholder="0,00"
            value={scenario.ipva ?? ''}
            onChange={(e) => onChange('ipva', e.target.value)}
            min="0"
            step="0.01"
          />
          <label className="mt-2 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-zinc-600"
              checked={Boolean(scenario.ipvaJaPagoNoAno)}
              onChange={(e) => onChange('ipvaJaPagoNoAno', e.target.checked)}
            />
            IPVA já pago neste ano
            {scenario.ipvaJaPagoNoAno && Number(scenario.ipva) > 0 && (
              <span className="text-xs text-zinc-400">
                (efetivo: {formatCurrency(ipvaEfetivo)})
              </span>
            )}
          </label>
        </div>
      </div>

      <CollapsibleSection title="Custos opcionais">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
          {OPTIONAL_COSTS.map(({ key, label }) => (
            <div key={key}>
              <label className="input-label">{label}</label>
              <input
                type="number"
                className="input-field"
                placeholder="0,00"
                value={scenario[key] ?? ''}
                onChange={(e) => onChange(key, e.target.value)}
                min="0"
                step="0.01"
              />
            </div>
          ))}
        </div>
      </CollapsibleSection>

      <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
        <span className="text-sm text-zinc-600 dark:text-zinc-400">Custo mensal total</span>
        <span className="font-mono font-bold text-zinc-900 dark:text-zinc-50">
          {formatCurrency(custoTotal)}
        </span>
      </div>
    </div>
  );
}
