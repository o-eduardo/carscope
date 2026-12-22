import { useState, useEffect, useMemo } from 'react';
import { X, Car, Link, Info, Ban, Search, Loader2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EMPTY_VEICULO, EMPTY_SINAIS_RISCO, MARCAS_VEICULO, VEHICLE_COLOR_OPTIONS } from '../storage';
import { getModelosConhecidos } from '../utils/vehicleSuggestions';
import { parseWebmotorsUrl, fetchWebmotorsDetail, parseWebmotorsJson } from '../utils/webmotors';
import { findDuplicateVeiculo, getDuplicateMessage } from '../utils/vehicleDuplicate';
import { buildAutoItauScenario } from '../utils/buildAutoItauScenario';
import { calcularDesvioFipe, formatDesvioFipePct, getDesvioFipeStatus } from '../utils/ratingEngine';
import ComboBoxField from './ComboBoxField';
import ListingInsightsPreview from './ListingInsightsPreview';

const IS_DEV = import.meta.env.DEV;

const CAMBIO_OPTIONS = [
  { value: 'automatico', label: 'Automático' },
  { value: 'manual', label: 'Manual' },
  { value: 'cvt', label: 'CVT' },
];

export const HISTORICO_OPTIONS = [
  { value: 'completo', label: 'Revisões completas com NF / cartão de serviço' },
  { value: 'parcial', label: 'Revisões parciais documentadas' },
  { value: 'vistoria', label: 'Laudo de vistoria apenas (sem revisões)' },
  { value: 'nenhum', label: 'Sem documentação' },
];

const VENDEDOR_OPTIONS = [
  { value: 'loja', label: 'Loja / Concessionária' },
  { value: 'pessoa_fisica', label: 'Pessoa Física' },
];

// Checkboxes de "Sinais no anúncio" — cada risco tem um tooltip explicando por
// que importa e qual o efeito no cadastro/rating. bloqueia=true impede o
// cadastro (leilão de sinistro/seguradora, repasse); bloqueia=false apenas
// gera alerta + ajuste no score (leilão de financeira/busca e apreensão).
const SINAIS_RISCO_OPTIONS = [
  {
    value: 'leilaoFinanceira',
    label: 'Leilão de financeira (busca e apreensão)',
    tooltip:
      'Carro retomado por inadimplência do dono anterior — risco documental/histórico, não indica dano estrutural. Verifique: baixa da alienação no CRLV, débitos/multas do período e possível lacuna de manutenção antes da retomada. Gera alerta e um pequeno desconto no score.',
    bloqueia: false,
  },
  {
    value: 'leilaoSinistro',
    label: 'Leilão de sinistro / seguradora',
    tooltip:
      'Carro leiloado após sinistro/perda total pela seguradora — indício de dano estrutural grave (chassi, solda, eletrônica). Veículo não entra na análise de rating.',
    bloqueia: true,
  },
  {
    value: 'repasse',
    label: 'Repasse',
    tooltip: 'Anúncio de repasse — alto risco de sinistro ou leilão oculto na cadeia do veículo. Veículo não entra na análise de rating.',
    bloqueia: true,
  },
  {
    value: 'cautelarApontamentos',
    label: 'Cautelar com apontamentos',
    tooltip:
      'Laudo cautelar com apontamentos (estéticos, leves ou críticos). Preferível registrar pelo check-in pós-visita na garagem — isso também rebaixa a prioridade na fila.',
    bloqueia: false,
  },
  {
    value: 'locadora',
    label: 'Histórico de locadora / frota',
    tooltip:
      'Veículo veio de locadora ou frota. Preferível registrar no check-in pós-visita (rebaixa na garagem).',
    bloqueia: false,
  },
  {
    value: 'historicoOculto',
    label: 'Anúncio omitiu histórico / cautelar',
    tooltip: 'Vendedor ocultou cautelar com apontamentos ou histórico relevante no anúncio.',
    bloqueia: false,
  },
];

function RiskCheckbox({ option, checked, onChange }) {
  return (
    <label className="flex items-start gap-2 py-1.5 cursor-pointer group">
      <input
        type="checkbox"
        className="mt-0.5 accent-rose-600"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="flex items-center gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">
        {option.label}
        <span className="relative inline-flex group/tooltip" tabIndex={0}>
          <Info size={13} className="text-zinc-400 dark:text-zinc-500 cursor-help" />
          <span className="pointer-events-none absolute left-1/2 bottom-full z-10 mb-2 w-64 -translate-x-1/2 rounded-lg bg-zinc-900 dark:bg-zinc-700 px-3 py-2 text-xs leading-relaxed text-zinc-100 opacity-0 shadow-xl transition-opacity group-hover/tooltip:opacity-100 group-focus/tooltip:opacity-100">
            {option.tooltip}
          </span>
        </span>
      </span>
    </label>
  );
}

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

export default function VehicleForm({ veiculo, onClose }) {
  const { veiculos, addVeiculo, updateVeiculo, addScenario, budget } = useApp();
  const isEditing = Boolean(veiculo?.id);

  const [form, setForm] = useState(() => ({
    ...EMPTY_VEICULO,
    ...(veiculo || {}),
    sinaisRisco: { ...EMPTY_SINAIS_RISCO, ...(veiculo?.sinaisRisco || {}) },
  }));

  const [importUrl, setImportUrl] = useState(() => veiculo?.urlAnuncio || '');
  const [importStatus, setImportStatus] = useState('idle');
  const [importError, setImportError] = useState('');
  const [showJsonFallback, setShowJsonFallback] = useState(false);
  const [jsonFallback, setJsonFallback] = useState('');
  const [duplicateError, setDuplicateError] = useState('');

  // Modelos já cadastrados na garagem (excluindo o próprio veículo em edição),
  // filtrados pela marca escolhida, para reaproveitar como sugestão no campo Modelo.
  const modelosSugeridos = useMemo(() => {
    const outrosVeiculos = veiculos.filter((v) => v.id !== veiculo?.id);
    return getModelosConhecidos(outrosVeiculos, form.marca);
  }, [veiculos, veiculo?.id, form.marca]);

  const historicoImportHint = useMemo(() => {
    const da = form.dadosAnuncio;
    if (!da?.revisoes) return null;

    const parts = [];
    if (da.revisoes.concessionaria) parts.push('concessionária');
    if (da.revisoes.agendaDoCarro) parts.push('agenda do carro');

    if (parts.length === 0) return 'Importado da Webmotors: nenhuma badge de revisão detectada.';

    const nivel = HISTORICO_OPTIONS.find((o) => o.value === da.historicoDerivado)?.label
      || da.historicoDerivado;
    return `Derivado do anúncio (${parts.join(' + ')}): ${nivel}. Você pode ajustar manualmente.`;
  }, [form.dadosAnuncio]);

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const DUPLICATE_FIELDS = new Set(['marca', 'modelo', 'ano', 'kmAtual', 'urlAnuncio', 'dadosAnuncio']);

  const set = (field, value) => {
    if (DUPLICATE_FIELDS.has(field)) setDuplicateError('');
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const setSinalRisco = (field, value) =>
    setForm((prev) => ({ ...prev, sinaisRisco: { ...prev.sinaisRisco, [field]: value } }));

  const bloqueado = SINAIS_RISCO_OPTIONS.some((o) => o.bloqueia && form.sinaisRisco?.[o.value]);

  const checkDuplicate = (candidate) => {
    const match = findDuplicateVeiculo(veiculos, candidate, { excludeId: veiculo?.id });
    if (!match) return true;
    setDuplicateError(getDuplicateMessage(match));
    return false;
  };

  const applyImportedData = (mapped) => {
    if (!checkDuplicate(mapped)) {
      setImportStatus('error');
      return;
    }

    setDuplicateError('');
    setForm((prev) => ({
      ...prev,
      ...mapped,
      sinaisRisco: { ...EMPTY_SINAIS_RISCO, ...prev.sinaisRisco, ...mapped.sinaisRisco },
    }));
    if (mapped.urlAnuncio) setImportUrl(mapped.urlAnuncio);
    setImportStatus('success');
    setImportError('');
  };

  const handleImportFromUrl = async () => {
    setImportError('');
    const parsed = parseWebmotorsUrl(importUrl);
    if (!parsed.ok) {
      setImportStatus('error');
      setImportError(parsed.error);
      return;
    }

    if (!IS_DEV) {
      setImportStatus('error');
      setImportError('Importação por link disponível apenas no modo dev (npm run dev). Use o fallback JSON abaixo.');
      return;
    }

    setImportStatus('loading');
    try {
      const data = await fetchWebmotorsDetail(parsed.slug);
      applyImportedData(parseWebmotorsJson(data, parsed.listingUrl));
    } catch (err) {
      setImportStatus('error');
      setImportError(err instanceof Error ? err.message : 'Erro ao importar anúncio.');
    }
  };

  const handleImportFromJson = () => {
    setImportError('');
    try {
      const listingUrl = importUrl.trim() || form.urlAnuncio || undefined;
      applyImportedData(parseWebmotorsJson(jsonFallback, listingUrl));
      setShowJsonFallback(false);
    } catch (err) {
      setImportStatus('error');
      setImportError(err instanceof Error ? err.message : 'Erro ao importar JSON.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!checkDuplicate(form)) return;

    if (isEditing) {
      updateVeiculo(veiculo.id, form);
    } else {
      const id = addVeiculo(form);
      // Cadastro via importação (link/JSON) → cenário Itaú completo na hora.
      // Snapshot do form evita race: o veículo ainda não está em `veiculos`.
      if (form.dadosAnuncio) {
        addScenario(id, buildAutoItauScenario(form, budget));
      }
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40">
              <Car size={18} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">
                {isEditing ? 'Editar Veículo' : 'Cadastrar Veículo'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isEditing ? 'Atualize as informações do veículo' : 'Preencha as informações do veículo'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {duplicateError && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-300">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{duplicateError}</span>
            </div>
          )}

          {/* Importação Webmotors (opcional) */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-800/50 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-3">
            <div>
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Importar da Webmotors</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Cole o link do anúncio para preencher os dados automaticamente (opcional)
              </p>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                <input
                  type="url"
                  className="input-field pl-8 text-sm"
                  placeholder="https://www.webmotors.com.br/comprar/..."
                  value={importUrl}
                  onChange={(e) => {
                    setImportUrl(e.target.value);
                    setImportStatus('idle');
                    setImportError('');
                    setDuplicateError('');
                  }}
                />
              </div>
              <button
                type="button"
                onClick={handleImportFromUrl}
                disabled={importStatus === 'loading' || !importUrl.trim()}
                className="btn-primary shrink-0 flex items-center gap-1.5 px-3"
              >
                {importStatus === 'loading' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Search size={14} />
                )}
                Buscar
              </button>
            </div>

            {!IS_DEV && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Importação por link funciona com <code className="text-[11px]">npm run dev</code>. Em produção, use o JSON abaixo.
              </p>
            )}

            {importError && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-300">
                <AlertCircle size={13} className="shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowJsonFallback((v) => !v)}
              className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              {showJsonFallback ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              Colar JSON da API (fallback)
            </button>

            {showJsonFallback && (
              <div className="space-y-2">
                <textarea
                  className="input-field text-xs font-mono min-h-[100px] resize-y"
                  placeholder='Cole aqui o JSON de /api/detail/car/...'
                  value={jsonFallback}
                  onChange={(e) => setJsonFallback(e.target.value)}
                />
                <button
                  type="button"
                  onClick={handleImportFromJson}
                  disabled={!jsonFallback.trim()}
                  className="btn-secondary text-xs"
                >
                  Importar JSON
                </button>
              </div>
            )}

            {(form.dadosAnuncio && (importStatus === 'success' || isEditing)) && (
              <div className="pt-2 border-t border-blue-200/60 dark:border-blue-800/40">
                {importStatus === 'success' && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-2">
                    Dados importados — revise antes de salvar
                  </p>
                )}
                <ListingInsightsPreview dadosAnuncio={form.dadosAnuncio} mode="expanded" />
              </div>
            )}
          </div>

          {/* Marca + Modelo */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Marca">
              <select
                className="select-field"
                value={form.marca}
                onChange={(e) => set('marca', e.target.value)}
                required
              >
                <option value="">Selecione...</option>
                {MARCAS_VEICULO.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </Field>

            <Field label="Modelo">
              <ComboBoxField
                value={form.modelo}
                onChange={(v) => set('modelo', v)}
                options={modelosSugeridos}
                placeholder="Ex: Corolla, HB20..."
                required
              />
            </Field>
          </div>

          {/* Cor */}
          <Field
            label="Cor do Veículo"
            hint="Ajuda a diferenciar veículos com a mesma marca e modelo na garagem e nos cenários"
          >
            <div className="flex flex-wrap gap-2">
              {VEHICLE_COLOR_OPTIONS.map((option) => {
                const isSelected = form.cor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    title={option.label}
                    aria-label={option.label}
                    aria-pressed={isSelected}
                    onClick={() => set('cor', isSelected ? '' : option.value)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                      isSelected
                        ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-zinc-900 scale-110'
                        : 'ring-1 ring-inset ring-zinc-300 dark:ring-zinc-600 hover:scale-105'
                    }`}
                    style={{ backgroundColor: option.hex }}
                  >
                    {isSelected && (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: option.swatchBorder ? '#1A1A1A' : '#FFFFFF' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            {form.cor && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Selecionado: {VEHICLE_COLOR_OPTIONS.find((o) => o.value === form.cor)?.label}
              </p>
            )}
          </Field>

          {/* Ano + KM */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Ano">
              <input
                type="number"
                className="input-field"
                placeholder="Ex: 2022"
                min="1990"
                max={new Date().getFullYear() + 1}
                value={form.ano}
                onChange={(e) => set('ano', e.target.value)}
                required
              />
            </Field>

            <Field label="Quilometragem (KM)">
              <input
                type="number"
                className="input-field"
                placeholder="Ex: 35000"
                min="0"
                value={form.kmAtual}
                onChange={(e) => set('kmAtual', e.target.value)}
              />
            </Field>
          </div>

          {/* Preço anunciado + referência FIPE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Preço Anunciado (R$)" hint="Preço anunciado pelo vendedor">
              <input
                type="number"
                className="input-field"
                placeholder="Ex: 95000"
                min="0"
                step="100"
                value={form.valorVeiculo}
                onChange={(e) => set('valorVeiculo', e.target.value)}
                required
              />
            </Field>

            <Field
              label="Valor FIPE / Preço médio WebMotors (R$)"
              hint="Usado para comparar com o preço anunciado e detectar sobrepreço ou subpreço suspeito"
            >
              <input
                type="number"
                className="input-field"
                placeholder="Ex: 88000"
                min="0"
                step="100"
                value={form.valorFipe ?? ''}
                onChange={(e) => set('valorFipe', e.target.value)}
              />
            </Field>
          </div>

          {(() => {
            const desvio = calcularDesvioFipe(form.valorVeiculo, form.valorFipe);
            if (desvio == null) return null;
            const pct = formatDesvioFipePct(desvio);
            const status = getDesvioFipeStatus(desvio);
            const cls =
              status === 'acima' || status === 'abaixo'
                ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/40'
                : 'text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700';
            const label =
              status === 'acima'
                ? `${pct} acima da FIPE`
                : status === 'abaixo'
                  ? `${pct} abaixo da FIPE`
                  : `${pct} em relação à FIPE`;
            return (
              <p className={`text-xs px-3 py-2 rounded-lg border ${cls}`}>
                {label}
              </p>
            );
          })()}

          {/* Câmbio + Vendedor */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tipo de Câmbio">
              <select
                className="select-field"
                value={form.tipoCambio}
                onChange={(e) => set('tipoCambio', e.target.value)}
              >
                {CAMBIO_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>

            <Field label="Tipo de Vendedor">
              <select
                className="select-field"
                value={form.tipoVendedor}
                onChange={(e) => set('tipoVendedor', e.target.value)}
              >
                {VENDEDOR_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* Link do anúncio */}
          <Field label="Link do Anúncio" hint="Salvo no cadastro para voltar ao anúncio facilmente">
            <div className="relative">
              <Link size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              <input
                type="url"
                className="input-field pl-8"
                placeholder="https://www.webmotors.com.br/..."
                value={form.urlAnuncio}
                onChange={(e) => set('urlAnuncio', e.target.value)}
              />
            </div>
          </Field>

          {/* Histórico documentado */}
          <Field
            label="Histórico de Manutenção"
            hint={historicoImportHint || 'Documentação disponível para o veículo'}
          >
            <select
              className="select-field"
              value={form.historicoDocumentado}
              onChange={(e) => set('historicoDocumentado', e.target.value)}
            >
              {HISTORICO_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>

          {/* Sinais de risco declarados no anúncio */}
          <Field label="Sinais no Anúncio" hint="Marque o que estiver descrito no anúncio ou laudo — passe o mouse no ícone para entender o risco">
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 divide-y divide-zinc-100 dark:divide-zinc-800 px-3">
              {SINAIS_RISCO_OPTIONS.map((option) => (
                <RiskCheckbox
                  key={option.value}
                  option={option}
                  checked={Boolean(form.sinaisRisco?.[option.value])}
                  onChange={(checked) => setSinalRisco(option.value, checked)}
                />
              ))}
            </div>
          </Field>

          {bloqueado && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-300">
              <Ban size={14} className="shrink-0 mt-0.5" />
              <span>
                Este veículo não será elegível para cálculo de rating — leilão de sinistro/seguradora
                ou repasse indicam alto risco estrutural ou documental.
              </span>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
          <button onClick={handleSubmit} className="btn-primary">
            {isEditing ? 'Salvar Alterações' : 'Cadastrar Veículo'}
          </button>
        </div>
      </div>
    </div>
  );
}
