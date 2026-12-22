import { useEffect, useState } from 'react';
import {
  X,
  FileSearch,
  Copy,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  generatePenteFino,
  resolvePenteFinoSource,
  downloadTextFile,
  copyTextToClipboard,
} from '../utils/penteFino';
import { parseWebmotorsJson } from '../utils/webmotors';

/**
 * @param {{ veiculo: Record<string, unknown>, onClose: () => void }} props
 */
export default function PenteFinoModal({ veiculo, onClose }) {
  const { updateVeiculo } = useApp();
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [report, setReport] = useState(null);
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [showJsonFallback, setShowJsonFallback] = useState(false);
  const [jsonFallback, setJsonFallback] = useState('');
  const [sourceNote, setSourceNote] = useState('');

  const vehicleName = [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') || 'Veículo';

  async function runGenerate({ forceRefresh = false, rawOverride = null } = {}) {
    setStatus('loading');
    setError('');
    setWarning('');
    setCopyStatus('');

    try {
      const resolved = await resolvePenteFinoSource(veiculo, { forceRefresh, rawOverride });

      if (resolved.dadosAnuncioPatch && veiculo.id) {
        updateVeiculo(veiculo.id, {
          dadosAnuncio: resolved.dadosAnuncioPatch,
          urlAnuncio: veiculo.urlAnuncio || resolved.listingUrl || '',
        });
      }

      const veiculoForReport = resolved.dadosAnuncioPatch
        ? {
            ...veiculo,
            dadosAnuncio: resolved.dadosAnuncioPatch,
            urlAnuncio: veiculo.urlAnuncio || resolved.listingUrl || '',
          }
        : veiculo;

      const generated = generatePenteFino(veiculoForReport, {
        raw: resolved.raw,
        sourceNote: resolved.sourceNote,
      });

      setReport(generated);
      setSourceNote(resolved.sourceNote);
      setWarning(resolved.warning || resolved.fetchError || '');
      if (resolved.fetchError && !resolved.raw) {
        setShowJsonFallback(true);
      }
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Erro ao gerar pente fino.');
      setReport(null);
    }
  }

  useEffect(() => {
    runGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- gera uma vez ao abrir o modal para este veículo
  }, [veiculo.id]);

  const handleCopy = async () => {
    if (!report?.markdown) return;
    try {
      await copyTextToClipboard(report.markdown);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus(''), 2000);
    } catch (err) {
      setCopyStatus('error');
      setError(err instanceof Error ? err.message : 'Falha ao copiar.');
    }
  };

  const handleDownloadMd = () => {
    if (!report) return;
    downloadTextFile(report.markdown, report.filenameMd, 'text/markdown;charset=utf-8');
  };

  const handleDownloadJson = () => {
    if (!report) return;
    downloadTextFile(report.jsonText, report.filenameJson, 'application/json');
  };

  const handleJsonFallback = () => {
    setError('');
    try {
      const listingUrl = veiculo.urlAnuncio || veiculo.dadosAnuncio?.listingUrl || undefined;
      const mapped = parseWebmotorsJson(jsonFallback, listingUrl);
      const raw = mapped.dadosAnuncio?.raw;
      if (!raw) throw new Error('JSON sem payload de anúncio.');
      setShowJsonFallback(false);
      runGenerate({ rawOverride: raw });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'JSON inválido.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 shrink-0">
              <FileSearch size={18} className="text-amber-700 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Pente fino</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{vehicleName}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-icon shrink-0" title="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {status === 'loading' && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-zinc-500">
              <RefreshCw size={22} className="animate-spin" />
              <p className="text-sm">Montando relatório…</p>
            </div>
          )}

          {status === 'error' && !report && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-4 flex gap-3">
              <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="text-sm text-rose-800 dark:text-rose-200">{error}</p>
                <button type="button" className="btn-secondary text-xs" onClick={() => runGenerate()}>
                  Tentar de novo
                </button>
              </div>
            </div>
          )}

          {status === 'ready' && report && (
            <>
              {sourceNote && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {sourceNote}
                  {!report.hasRaw && (
                    <span className="block mt-1 text-amber-700 dark:text-amber-300">
                      Sem payload completo — o relatório usa o que há na garagem. Atualize da API ou cole o JSON.
                    </span>
                  )}
                </p>
              )}

              {warning && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 flex gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{warning}</span>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="btn-primary inline-flex items-center gap-1.5 text-xs"
                >
                  {copyStatus === 'copied' ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                  {copyStatus === 'copied' ? 'Copiado' : 'Copiar Markdown'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMd}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                >
                  <Download size={14} />
                  .md
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                >
                  <Download size={14} />
                  .json
                </button>
                <button
                  type="button"
                  onClick={() => runGenerate({ forceRefresh: true })}
                  className="btn-ghost inline-flex items-center gap-1.5 text-xs"
                  title="Buscar detalhe ao vivo na Webmotors"
                >
                  <RefreshCw size={14} />
                  Atualizar da API
                </button>
                {report.listingUrl && (
                  <a
                    href={report.listingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline ml-auto"
                  >
                    <ExternalLink size={12} />
                    Anúncio
                  </a>
                )}
              </div>

              <pre className="text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-words rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/60 p-4 max-h-[48vh] overflow-y-auto text-zinc-800 dark:text-zinc-200">
                {report.markdown}
              </pre>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowJsonFallback((v) => !v)}
                  className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 underline-offset-2 hover:underline"
                >
                  {showJsonFallback ? 'Ocultar fallback JSON' : 'Colar JSON da API (fallback)'}
                </button>
              </div>
            </>
          )}

          {showJsonFallback && (
            <div className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Se a API bloquear (PerimeterX), abra o anúncio no navegador, copie a resposta de{' '}
                <code className="text-[10px]">/api/detail/car/…</code> e cole abaixo.
              </p>
              <textarea
                value={jsonFallback}
                onChange={(e) => setJsonFallback(e.target.value)}
                rows={6}
                className="w-full text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2"
                placeholder='{"UniqueId": …, "Specification": …}'
              />
              <button type="button" className="btn-secondary text-xs" onClick={handleJsonFallback}>
                Usar este JSON
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
