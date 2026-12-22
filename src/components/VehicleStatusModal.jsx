import { useState } from 'react';
import { X, Tag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STATUS_VEICULO_OPTIONS } from '../storage';

function Field({ label, children, hint }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 uppercase tracking-wide">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-400 dark:text-zinc-500">{hint}</p>}
    </div>
  );
}

function toDateInputValue(timestamp) {
  const date = timestamp ? new Date(timestamp) : new Date();
  return date.toISOString().slice(0, 10);
}

// Status inativos disponíveis para seleção manual (exclui "ativo", que é o estado padrão).
const INATIVO_OPTIONS = STATUS_VEICULO_OPTIONS.filter((o) => o.value !== 'ativo');

export default function VehicleStatusModal({ veiculo, onClose }) {
  const { setVeiculoStatus } = useApp();

  const [status, setStatus] = useState(
    veiculo.status && veiculo.status !== 'ativo' ? veiculo.status : INATIVO_OPTIONS[0].value
  );
  const [data, setData] = useState(toDateInputValue(veiculo.statusAlteradoEm));
  const [precoObservadoFinal, setPrecoObservadoFinal] = useState(veiculo.precoObservadoFinal || '');
  const [motivoInativacao, setMotivoInativacao] = useState(veiculo.motivoInativacao || '');

  const veiculoTitle = [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') || 'Veículo';

  const handleSubmit = (e) => {
    e.preventDefault();
    const statusAlteradoEm = new Date(`${data}T12:00:00`).getTime();
    setVeiculoStatus(veiculo.id, status, {
      statusAlteradoEm: Number.isFinite(statusAlteradoEm) ? statusAlteradoEm : Date.now(),
      precoObservadoFinal,
      motivoInativacao,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40">
              <Tag size={18} className="text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">
                Marcar status do veículo
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{veiculoTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <Field label="Status" hint="O veículo continua na garagem como histórico — nada é excluído.">
            <select
              className="select-field"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {INATIVO_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>

          <Field label="Data" hint="Quando o anúncio saiu do ar ou você desistiu da compra">
            <input
              type="date"
              className="input-field"
              value={data}
              onChange={(e) => setData(e.target.value)}
              max={toDateInputValue(Date.now())}
              required
            />
          </Field>

          <Field label="Preço final observado (R$)" hint="Opcional — último preço visto no anúncio antes de sair do ar">
            <input
              type="number"
              className="input-field"
              placeholder="Ex: 92000"
              min="0"
              step="100"
              value={precoObservadoFinal}
              onChange={(e) => setPrecoObservadoFinal(e.target.value)}
            />
          </Field>

          <Field label="Observação" hint="Opcional — qualquer contexto útil para revisar depois">
            <textarea
              className="input-field resize-none"
              rows={3}
              placeholder="Ex: vendedor confirmou venda por telefone"
              value={motivoInativacao}
              onChange={(e) => setMotivoInativacao(e.target.value)}
            />
          </Field>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
          <button onClick={handleSubmit} className="btn-primary">
            Salvar status
          </button>
        </div>
      </div>
    </div>
  );
}
