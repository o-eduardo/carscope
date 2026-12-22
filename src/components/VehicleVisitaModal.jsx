import { useMemo, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  APONTAMENTO_TAGS,
  CAUTELAR_OPTIONS,
  CAUTELAR_STATUS,
  SEVERIDADE_OPTIONS,
  VISITA_PRIORIDADE,
  normalizeCheckin,
  normalizeVisita,
  resolveVisitaPrioridade,
} from '../utils/vehicleVisita';

function Field({ label, children, hint }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 uppercase tracking-wide">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-400 dark:text-zinc-500">{hint}</p>}
    </div>
  );
}

const PRIORIDADE_HINT = {
  [VISITA_PRIORIDADE.NORMAL]: 'Mantém a posição na garagem.',
  [VISITA_PRIORIDADE.REBAIXADO]: 'Vai para o fim da fila entre os ativos.',
  [VISITA_PRIORIDADE.CONGELADO]: 'Fim absoluto da fila + alerta forte (risco estrutural).',
};

export default function VehicleVisitaModal({ veiculo, onClose }) {
  const { setVeiculoVisita } = useApp();
  const existing = normalizeVisita(veiculo.visita);
  const initial = normalizeCheckin(existing?.checkin);

  const [cautelar, setCautelar] = useState(initial.cautelar);
  const [severidadeCautelar, setSeveridadeCautelar] = useState(initial.severidadeCautelar);
  const [historicoLocadora, setHistoricoLocadora] = useState(initial.historicoLocadora);
  const [historicoOcultoAnuncio, setHistoricoOcultoAnuncio] = useState(initial.historicoOcultoAnuncio);
  const [apontamentos, setApontamentos] = useState(initial.apontamentos);
  const [nota, setNota] = useState(initial.nota);

  const veiculoTitle =
    [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') || 'Veículo';

  const previewPrioridade = useMemo(
    () =>
      resolveVisitaPrioridade({
        cautelar,
        severidadeCautelar:
          cautelar === CAUTELAR_STATUS.APONTAMENTOS ? severidadeCautelar : null,
        historicoLocadora,
        historicoOcultoAnuncio,
        apontamentos,
        nota,
      }),
    [cautelar, severidadeCautelar, historicoLocadora, historicoOcultoAnuncio, apontamentos, nota]
  );

  const needsSeveridade = cautelar === CAUTELAR_STATUS.APONTAMENTOS;
  const canSubmit = !needsSeveridade || Boolean(severidadeCautelar);

  const toggleTag = (tag) => {
    setApontamentos((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setVeiculoVisita(veiculo.id, {
      cautelar,
      severidadeCautelar: needsSeveridade ? severidadeCautelar : null,
      historicoLocadora,
      historicoOcultoAnuncio,
      apontamentos: needsSeveridade ? apontamentos : [],
      nota,
    });
    onClose();
  };

  const handleClear = () => {
    setVeiculoVisita(veiculo.id, null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40">
              <MapPin size={18} className="text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">
                Check-in pós-visita
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{veiculoTitle}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-icon">
            <X size={18} />
          </button>
        </div>

        <form id="visita-checkin-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Registre o que a visita revelou. Achados graves empurram o carro para o fim da garagem
            sem precisar marcar desistiu.
          </p>

          <Field label="Laudo cautelar">
            <div className="flex flex-col gap-1.5">
              {CAUTELAR_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="cautelar"
                    className="accent-orange-600"
                    checked={cautelar === opt.value}
                    onChange={() => {
                      setCautelar(opt.value);
                      if (opt.value !== CAUTELAR_STATUS.APONTAMENTOS) {
                        setSeveridadeCautelar(null);
                        setApontamentos([]);
                      }
                    }}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </Field>

          {needsSeveridade && (
            <>
              <Field label="Severidade dos apontamentos" hint="Crítico = possível batida estrutural.">
                <div className="flex flex-col gap-2">
                  {SEVERIDADE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex flex-col gap-0.5 rounded-lg border px-3 py-2 cursor-pointer ${
                        severidadeCautelar === opt.value
                          ? 'border-orange-400 bg-orange-50/80 dark:bg-orange-950/30'
                          : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm text-zinc-800 dark:text-zinc-200">
                        <input
                          type="radio"
                          name="severidade"
                          className="accent-orange-600"
                          checked={severidadeCautelar === opt.value}
                          onChange={() => setSeveridadeCautelar(opt.value)}
                        />
                        {opt.label}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400 pl-6">{opt.hint}</span>
                    </label>
                  ))}
                </div>
              </Field>

              <Field label="Apontamentos (opcional)">
                <div className="flex flex-wrap gap-1.5">
                  {APONTAMENTO_TAGS.map((tag) => {
                    const on = apontamentos.includes(tag.value);
                    return (
                      <button
                        key={tag.value}
                        type="button"
                        onClick={() => toggleTag(tag.value)}
                        className={`text-[11px] font-medium rounded-lg px-2 py-1 border transition-colors ${
                          on
                            ? 'border-orange-400 text-orange-800 dark:text-orange-200 bg-orange-50 dark:bg-orange-950/40'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              </Field>
            </>
          )}

          <Field label="Histórico">
            <label className="flex items-start gap-2 py-1 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 accent-orange-600"
                checked={historicoLocadora}
                onChange={(e) => setHistoricoLocadora(e.target.checked)}
              />
              <span className="text-sm text-zinc-700 dark:text-zinc-300">
                Foi de locadora / frota
              </span>
            </label>
            <label className="flex items-start gap-2 py-1 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 accent-orange-600"
                checked={historicoOcultoAnuncio}
                onChange={(e) => setHistoricoOcultoAnuncio(e.target.checked)}
              />
              <span className="text-sm text-zinc-700 dark:text-zinc-300">
                Anúncio omitia cautelar / histórico
              </span>
            </label>
          </Field>

          <Field label="Nota" hint="Opcional">
            <textarea
              className="input-field resize-none"
              rows={3}
              placeholder="Ex.: suporte dianteiro e traseiro no laudo; cola no farol"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </Field>

          <div
            className={`rounded-xl border px-3 py-2.5 text-xs ${
              previewPrioridade === VISITA_PRIORIDADE.CONGELADO
                ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
                : previewPrioridade === VISITA_PRIORIDADE.REBAIXADO
                  ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                  : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            <span className="font-semibold uppercase tracking-wide">
              {previewPrioridade === VISITA_PRIORIDADE.CONGELADO
                ? 'Congelado'
                : previewPrioridade === VISITA_PRIORIDADE.REBAIXADO
                  ? 'Rebaixado'
                  : 'Prioridade normal'}
            </span>
            <span className="mx-1.5">·</span>
            {PRIORIDADE_HINT[previewPrioridade]}
          </div>
        </form>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          {existing?.status ? (
            <button type="button" onClick={handleClear} className="btn-ghost text-sm text-zinc-500">
              Limpar visita
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="visita-checkin-form"
              disabled={!canSubmit}
              className="btn-primary disabled:opacity-50"
            >
              Salvar check-in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
