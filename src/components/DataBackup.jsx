import { useRef, useState } from 'react';
import { Download, Upload, Database, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

/**
 * Única porta de import/export do estado do app no MVP.
 * Simula o que um banco/API faria depois: snapshot completo e restore.
 * Car Hunter na Garagem NÃO é import de dados — só alimenta oportunidades.
 */
export default function DataBackup() {
  const { exportData, importData, storageMode, saveError } = useApp();
  const fileInputRef = useRef(null);
  const [status, setStatus] = useState(null);

  const handleExport = () => {
    try {
      const payload = exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `simulador-estado-${date}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus({ type: 'success', message: 'Estado do app exportado.' });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'Erro ao exportar estado.',
      });
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    const confirmed = window.confirm(
      'Importar este arquivo substitui o estado atual do app ' +
        '(orçamento, garagem com visita/contato/dislike, cenários e metas) — ' +
        'como um restore de banco.\n\nDeseja continuar?'
    );

    if (!confirmed) return;

    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      await importData(payload);
      setStatus({ type: 'success', message: 'Estado do app restaurado.' });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'Erro ao importar estado.',
      });
    }
  };

  const storageLabel =
    storageMode === 'remote' ? 'API (quando existir)' : 'localStorage (MVP — no lugar do banco)';

  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
          <Database size={20} className="text-emerald-600 dark:text-emerald-400" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Estado do app
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Única fonte de import/export dos seus dados. No MVP isso simula o banco: tudo o que
            você configurou e decidiu na garagem fica aqui.
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/40 px-3 py-2.5 text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5">
        <p>
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Este painel:</span>{' '}
          snapshot / restore do produto (orçamento, garagem, cenários, metas).
        </p>
        <p>
          <span className="font-medium text-zinc-700 dark:text-zinc-300">Car Hunter (Garagem):</span>{' '}
          não é import de dados — só descobre anúncios e alimenta a garagem. Suas decisões
          (visita, dislike, contato) vivem no estado do app.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
          <Database size={14} />
          {storageLabel}
        </span>
      </div>

      {(status || saveError) && (
        <div
          className={`mb-4 flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${
            status?.type === 'error' || saveError
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          {status?.type === 'error' || saveError ? (
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          )}
          <span>{saveError ?? status?.message}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={handleExport} className="btn-primary inline-flex items-center gap-2">
          <Download size={16} />
          Exportar estado
        </button>
        <button
          type="button"
          onClick={handleImportClick}
          className="btn-secondary inline-flex items-center gap-2"
        >
          <Upload size={16} />
          Importar estado
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
        Enquanto não houver API/banco, exporte com frequência — limpar o navegador apaga o
        localStorage.
      </p>
    </div>
  );
}
