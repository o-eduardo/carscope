import { useEffect, useRef, useState } from 'react';
import { Radar, FileDown, X, Loader2, CheckCircle2, AlertCircle, ExternalLink, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  fetchImportBundle,
  fetchSchedules,
  getStatus,
  startRun,
  subscribeEvents,
} from '../utils/carHunter/client';
import { importOpportunities } from '../utils/carHunter/importOpportunities';

const PHASE_LABEL = {
  search: 'Buscando',
  search_done: 'Lane concluída',
  triage: 'Triagem',
  report: 'Gerando relatório',
  error: 'Erro',
};

const FALLBACK_SCHEDULES = {
  daily: { label: 'daily — todas as lanes', n: 0, lanes: [] },
  quick: { label: 'quick — lanes core', n: 0, lanes: [] },
  loja: { label: 'loja — só loja/concessionária', n: 7, lanes: [] },
  oferta: {
    label: 'oferta — 2008 faixa financiamento (~15 dias)',
    n: 1,
    lanes: ['HOT-2008-OFERTA'],
  },
};

function formatPreviewPrice(value) {
  const n = Number(value);
  if (!n) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

/**
 * @param {{ open: boolean, mode: 'hunt'|'import'|null, onClose: () => void }} props
 */
export default function HunterHuntPanel({ open, mode, onClose }) {
  const {
    veiculos,
    applyHunterBatch,
    setLastHunterImport,
    viewNovosNaGaragem,
  } = useApp();
  const [schedule, setSchedule] = useState('loja');
  const [schedules, setSchedules] = useState(FALLBACK_SCHEDULES);
  const [phase, setPhase] = useState('idle'); // idle | running | done | error
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const unsubRef = useRef(null);
  const veiculosRef = useRef(veiculos);
  const importStartedRef = useRef(false);
  const finishingRef = useRef(false);

  veiculosRef.current = veiculos;

  const cleanup = () => {
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }
  };

  const runImport = async () => {
    const bundle = await fetchImportBundle();
    const summary = importOpportunities(bundle, {
      veiculos: veiculosRef.current,
      applyHunterBatch,
    });
    setLastHunterImport({
      runId: summary.runId,
      em: Date.now(),
      novosIds: summary.addedIds,
      atualizadosIds: summary.updatedIds,
      novos: summary.novos,
    });
    // Não troca tab aqui — openHunter já está na garagem; trocar/remontar
    // no meio do modal causa o "pisca/reset" e some com o resultado.
    return {
      ...summary,
      opportunities: bundle.summary?.imported ?? 0,
      byStatus: bundle.summary?.byStatus ?? {},
      reportsMerged: bundle.source?.reportsMerged ?? 1,
    };
  };

  useEffect(() => {
    if (!open || mode !== 'hunt') return undefined;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchSchedules();
        if (cancelled || !data || typeof data !== 'object') return;
        setSchedules(data);
        if (data.loja) setSchedule('loja');
        else if (!data[schedule]) {
          const first = Object.keys(data)[0];
          if (first) setSchedule(first);
        }
      } catch {
        // fallback estático — Car Hunter pode estar offline até o start
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  useEffect(() => {
    if (!open) {
      cleanup();
      finishingRef.current = false;
      setPhase('idle');
      setProgress(null);
      setError(null);
      setResult(null);
      setSchedule('loja');
      importStartedRef.current = false;
      return undefined;
    }

    if (mode !== 'import' || importStartedRef.current) return undefined;
    importStartedRef.current = true;

    let cancelled = false;
    (async () => {
      setPhase('running');
      setError(null);
      setResult(null);
      try {
        const summary = await runImport();
        if (!cancelled) {
          setResult(summary);
          setPhase('done');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || String(err));
          setPhase('error');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  useEffect(() => () => cleanup(), []);

  const handleStartHunt = async () => {
    setPhase('running');
    setError(null);
    setResult(null);
    setProgress(null);
    finishingRef.current = false;

    let sawRunning = false;

    try {
      await getStatus();

      unsubRef.current = subscribeEvents((event) => {
        if (event.type === 'progress' && event.payload) {
          setProgress(event.payload);
          if (event.payload.phase !== 'error') sawRunning = true;
        }
        if (event.type === 'status') {
          if (event.running) {
            sawRunning = true;
            return;
          }
          // Ignora o snapshot inicial running:false — só importa após a varredura.
          if (!sawRunning || finishingRef.current) return;
          finishingRef.current = true;
          (async () => {
            try {
              const status = await getStatus();
              if (status.last_error) {
                setError(status.last_error);
                setPhase('error');
                return;
              }
              const summaryPayload = status.last_summary;
              if (summaryPayload && summaryPayload.ok === false) {
                setError(
                  summaryPayload.error ||
                    'Busca falhou — nenhuma lane retornou veículos (rede/proxy/cookie).'
                );
                setPhase('error');
                return;
              }
              const health = summaryPayload?.health || summaryPayload?.meta?.health;
              if (health?.status === 'suspicious') {
                setError(
                  `Busca suspeita: ${(health.reasons || []).join('; ') || 'poucos/nenhum resultado'}`
                );
                setPhase('error');
                return;
              }
              const summary = await runImport();
              setResult(summary);
              setPhase('done');
            } catch (err) {
              setError(err?.message || String(err));
              setPhase('error');
            } finally {
              cleanup();
            }
          })();
        }
      });

      await startRun({ schedule });
      sawRunning = true;
    } catch (err) {
      setError(err?.message || String(err));
      setPhase('error');
      cleanup();
    }
  };

  if (!open || !mode) return null;

  const title = mode === 'import' ? 'Sincronizar Car Hunter' : 'Buscar oportunidades';
  const running = phase === 'running';

  const novos = Array.isArray(result?.novos) ? result.novos : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40">
              {mode === 'import' ? (
                <FileDown size={18} className="text-blue-600 dark:text-blue-400" />
              ) : (
                <Radar size={18} className="text-blue-600 dark:text-blue-400" />
              )}
            </div>
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {mode === 'import'
                  ? 'Feed de anúncios → garagem (não altera o estado exportável em Metas)'
                  : 'Varredura nova → depois sincroniza a garagem'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={running}
            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          {mode === 'hunt' && phase === 'idle' && (
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 uppercase tracking-wide">
                Escopo
              </label>
              <select
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="input"
              >
                {Object.entries(schedules).map(([name, info]) => (
                  <option key={name} value={name}>
                    {info.label || name}
                    {info.n ? ` (${info.n})` : ''}
                  </option>
                ))}
              </select>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">
                Use <span className="font-medium text-zinc-500 dark:text-zinc-400">loja</span> para
                as 7 lanes LOJ-* (só PJ). Importa lead quente, achado, óbvio e{' '}
                <span className="font-medium text-zinc-500 dark:text-zinc-400">segunda olhada (B+)</span>.
              </p>
            </div>
          )}

          {running && (
            <div className="flex items-start gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
              <Loader2 size={18} className="text-blue-600 dark:text-blue-400 animate-spin shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
                  {mode === 'import' ? 'Sincronizando anúncios com a garagem…' : 'Varredura em andamento…'}
                </p>
                {progress?.message && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                    {PHASE_LABEL[progress.phase] || progress.phase}: {progress.message}
                  </p>
                )}
                {progress?.i != null && progress?.n != null && (
                  <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                    {progress.i}/{progress.n} lanes
                  </p>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
              <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-800 dark:text-rose-200">Falha</p>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 whitespace-pre-wrap">
                  {error}
                </p>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                    Garagem sincronizada
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                    {result.added} novos · {result.updated} atualizados
                    {result.skippedInactive
                      ? ` · ${result.skippedInactive} já descartados (dislike/inativos)`
                      : result.skipped
                        ? ` · ${result.skipped} ignorados`
                        : ''}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Só alimenta anúncios. Suas decisões (visita, contato, dislike) ficam no
                    estado do app — exportável em Metas.
                  </p>
                  {result.opportunities != null && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      {result.opportunities} oportunidades
                      {result.reportsMerged != null && result.reportsMerged > 1
                        ? ` · união de ${result.reportsMerged} reports`
                        : ''}
                      {result.byStatus?.lead_quente != null && (
                        <> · {result.byStatus.lead_quente} leads quentes</>
                      )}
                    </p>
                  )}
                </div>
              </div>

              {novos.length > 0 && (
                <div className="rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/60 dark:bg-violet-950/30 p-3 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                    <Sparkles size={12} />
                    Novos desta varredura ({novos.length})
                  </p>
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                    {novos.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-2 text-xs text-zinc-700 dark:text-zinc-200"
                      >
                        <span className="min-w-0">
                          <span className="font-medium">
                            {[item.marca, item.modelo, item.ano].filter(Boolean).join(' ') || 'Veículo'}
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {' · '}
                            {formatPreviewPrice(item.valorVeiculo)}
                            {item.tipoVendedor === 'loja' ? ' · loja' : ''}
                            {item.hunterStatus ? ` · ${String(item.hunterStatus).replace('_', ' ')}` : ''}
                          </span>
                        </span>
                        {item.urlAnuncio && (
                          <a
                            href={item.urlAnuncio}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 text-violet-600 dark:text-violet-400 hover:underline inline-flex items-center gap-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 shrink-0 flex-wrap">
          {mode === 'hunt' && phase === 'idle' && (
            <button type="button" className="btn-primary" onClick={handleStartHunt}>
              Iniciar varredura
            </button>
          )}
          {phase === 'done' && novos.length > 0 && (
            <button type="button" className="btn-primary" onClick={viewNovosNaGaragem}>
              Ver novos na garagem
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose} disabled={running}>
            {phase === 'done' || phase === 'error' ? 'Fechar' : 'Cancelar'}
          </button>
        </div>
      </div>
    </div>
  );
}
