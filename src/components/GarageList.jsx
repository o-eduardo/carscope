import { useMemo, useState } from 'react';
import {
  Plus, X, Warehouse, Pencil, Trash2, Car, Building2, User, ExternalLink, FileText, Tag,
  RotateCcw, Radar, FileDown, Heart, ThumbsDown, Sparkles, MessageCircle, MessageCircleOff, MessagesSquare,
  FileSearch, MapPin,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import VehicleForm from './VehicleForm';
import { HISTORICO_OPTIONS } from './VehicleForm';
import RatingBadge, { RatingPendingBadge } from './RatingBadge';
import VehicleRatingModal from './VehicleRatingModal';
import VehicleStatusModal from './VehicleStatusModal';
import VehicleVisitaModal from './VehicleVisitaModal';
import PenteFinoModal from './PenteFinoModal';
import GarageSortBar from './GarageSortBar';
import VehicleColorDot, { getVehicleColorOption } from './VehicleColorDot';
import ListingInsightsPreview from './ListingInsightsPreview';
import { canGeneratePenteFino } from '../utils/penteFino';
import {
  DEFAULT_GARAGE_SORT,
  countSemRespostaOuFechado,
  countVeiculosComRating,
  countVeiculosFavoritos,
  countVeiculosInativos,
  countVeiculosLoja,
  countVeiculosVisitaDemotados,
  filterAcionaveisContato,
  filterByIds,
  filterFavoritos,
  filterLoja,
  filterSemVisitaDemotada,
  sortVeiculos,
} from '../utils/garageSort';
import { calcularDesvioFipe, formatDesvioFipePct, getDesvioFipeStatus } from '../utils/ratingEngine';
import { STATUS_VEICULO_OPTIONS } from '../storage';
import {
  CONTATO_STATUS,
  diasDesdeContato,
  getContatoLabel,
  sugereSemResposta,
} from '../utils/vehicleContato';
import { VISITA_PRIORIDADE, getVisitaBadge } from '../utils/vehicleVisita';

function formatKm(km) {
  const n = Number(km);
  if (!n) return '—';
  return n.toLocaleString('pt-BR') + ' km';
}

function formatCurrency(value) {
  const n = Number(String(value).replace(/\./g, '').replace(',', '.'));
  if (!n) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const CAMBIO_LABEL = { automatico: 'Automático', manual: 'Manual', cvt: 'CVT' };
const VENDEDOR_LABEL = { loja: 'Loja / Concessionária', pessoa_fisica: 'Pessoa Física' };
const STATUS_LABEL = Object.fromEntries(STATUS_VEICULO_OPTIONS.map((o) => [o.value, o.label]));
const STATUS_BADGE_CLASS = {
  vendido: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
  indisponivel: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  desistiu: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
};

function StatusBadge({ status }) {
  if (!status || status === 'ativo') return null;
  const cls = STATUS_BADGE_CLASS[status] ?? STATUS_BADGE_CLASS.desistiu;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border ${cls}`}>
      <Tag size={12} />
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

const CONTATO_BADGE_CLASS = {
  contatei: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
  sem_resposta: 'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  em_conversa: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
  fechado_contato: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
};

const VISITA_BADGE_CLASS = {
  [VISITA_PRIORIDADE.NORMAL]:
    'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800',
  [VISITA_PRIORIDADE.REBAIXADO]:
    'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  [VISITA_PRIORIDADE.CONGELADO]:
    'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
};

function VehicleCard({
  veiculo,
  rank,
  isNovoHunter = false,
  onEdit,
  onDelete,
  onViewRating,
  onMarkStatus,
  onReactivate,
  onToggleFavorito,
  onDislike,
  onSetContato,
  onVisita,
  onPenteFino,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isInativo = Boolean(veiculo.status && veiculo.status !== 'ativo');
  const isFavorito = Boolean(veiculo.favorito);
  const contatoStatus = veiculo.contato?.status || null;
  const contatoDias = diasDesdeContato(veiculo.contato);
  const contatoLabel = getContatoLabel(contatoStatus);
  const hintSemResposta = sugereSemResposta(veiculo.contato);
  const visitaBadge = getVisitaBadge(veiculo);

  return (
    <div
      className={`card flex flex-col gap-4 hover:border-blue-300 dark:hover:border-blue-700 transition-colors cursor-pointer relative ${
        isInativo ? 'opacity-70' : ''
      } ${isFavorito ? 'border-rose-200 dark:border-rose-900/50' : ''}`}
      onClick={() => onViewRating(veiculo)}
    >
      {rank != null && rank <= 3 && (
        <span className="absolute top-3 left-3 text-[10px] font-bold font-mono px-1.5 py-0.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 z-10">
          #{rank}
        </span>
      )}
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div
            className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 relative"
            style={
              getVehicleColorOption(veiculo.cor)
                ? { boxShadow: `inset 0 0 0 2px ${getVehicleColorOption(veiculo.cor).hex}` }
                : undefined
            }
          >
            <Car size={20} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h3 className="font-semibold text-zinc-900 dark:text-zinc-50 leading-tight flex items-center gap-1.5">
              <VehicleColorDot cor={veiculo.cor} size="sm" />
              {[veiculo.marca, veiculo.modelo].filter(Boolean).join(' ') || veiculo.nome || 'Veículo'}
            </h3>
            {veiculo.ano && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{veiculo.ano}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onToggleFavorito(veiculo.id)}
            className={`btn-icon ${
              isFavorito
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-zinc-400 hover:text-rose-500 dark:hover:text-rose-400'
            }`}
            title={isFavorito ? 'Remover dos favoritos' : 'Favoritar'}
            aria-pressed={isFavorito}
          >
            <Heart size={15} className={isFavorito ? 'fill-current' : ''} />
          </button>
          {!isInativo && (
            <button
              type="button"
              onClick={() => onDislike(veiculo.id)}
              className="btn-icon text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              title="Não gostei — desistir da compra"
            >
              <ThumbsDown size={15} />
            </button>
          )}
          <button
            onClick={() => onEdit(veiculo)}
            className="btn-icon"
            title="Editar veículo"
          >
            <Pencil size={15} />
          </button>
          {isInativo ? (
            <button
              onClick={() => onReactivate(veiculo.id)}
              className="btn-icon text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400"
              title="Reativar veículo"
            >
              <RotateCcw size={15} />
            </button>
          ) : (
            <button
              onClick={() => onMarkStatus(veiculo)}
              className="btn-icon text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400"
              title="Marcar como vendido/indisponível"
            >
              <Tag size={15} />
            </button>
          )}
          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onDelete(veiculo.id)}
                className="btn-icon text-red-500 hover:text-red-600"
                title="Confirmar exclusão"
              >
                <Trash2 size={15} />
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="btn-icon"
                title="Cancelar"
              >
                <X size={15} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="btn-icon text-zinc-400 hover:text-red-500 dark:hover:text-red-400"
              title="Remover veículo"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Rating + status badges */}
      <div className="flex items-center gap-2 flex-wrap" onClick={(e) => e.stopPropagation()}>
        {isNovoHunter && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide rounded-full px-2 py-0.5 border text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800">
            <Sparkles size={10} />
            Novo
          </span>
        )}
        {veiculo.rating
          ? <RatingBadge rating={veiculo.rating} />
          : <RatingPendingBadge />
        }
        <StatusBadge status={veiculo.status} />
        {contatoLabel && (
          <span className={`inline-flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-1 border ${CONTATO_BADGE_CLASS[contatoStatus] || ''}`}>
            {contatoStatus === CONTATO_STATUS.SEM_RESPOSTA ? (
              <MessageCircleOff size={12} />
            ) : (
              <MessageCircle size={12} />
            )}
            {contatoLabel}
            {contatoDias != null && contatoStatus === CONTATO_STATUS.CONTATEI
              ? ` · ${contatoDias}d`
              : ''}
          </span>
        )}
        {visitaBadge && (
          <span
            className={`inline-flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-1 border ${VISITA_BADGE_CLASS[visitaBadge.prioridade] || VISITA_BADGE_CLASS.normal}`}
            title={visitaBadge.label}
          >
            <MapPin size={12} />
            {visitaBadge.label}
          </span>
        )}
      </div>

      {/* Qualidade do anúncio (Webmotors) */}
      {veiculo.dadosAnuncio && (
        <div onClick={(e) => e.stopPropagation()}>
          <ListingInsightsPreview dadosAnuncio={veiculo.dadosAnuncio} mode="compact" />
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-lg px-3 py-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-0.5">Preço Anunciado</p>
          <p className="font-semibold text-zinc-800 dark:text-zinc-100">{formatCurrency(veiculo.valorVeiculo)}</p>
          {(() => {
            const desvio = calcularDesvioFipe(veiculo.valorVeiculo, veiculo.valorFipe);
            if (desvio == null) return null;
            const pct = formatDesvioFipePct(desvio);
            const status = getDesvioFipeStatus(desvio);
            const cls =
              status === 'normal'
                ? 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700'
                : 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/40';
            return (
              <span className={`inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${cls}`}>
                {pct} FIPE
              </span>
            );
          })()}
        </div>
        <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-lg px-3 py-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-0.5">Quilometragem</p>
          <p className="font-semibold text-zinc-800 dark:text-zinc-100">{formatKm(veiculo.kmAtual)}</p>
        </div>
        <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-lg px-3 py-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-0.5">Câmbio</p>
          <p className="font-semibold text-zinc-800 dark:text-zinc-100">
            {CAMBIO_LABEL[veiculo.tipoCambio] || '—'}
          </p>
        </div>
        <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-lg px-3 py-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-0.5">Vendedor</p>
          <div className="flex items-center gap-1">
            {veiculo.tipoVendedor === 'loja' ? (
              <Building2 size={12} className="text-zinc-500" />
            ) : (
              <User size={12} className="text-zinc-500" />
            )}
            <p className="font-semibold text-zinc-800 dark:text-zinc-100 text-xs leading-tight">
              {VENDEDOR_LABEL[veiculo.tipoVendedor] || '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Link do anúncio + pente fino */}
      {(veiculo.urlAnuncio || canGeneratePenteFino(veiculo)) && (
        <div
          className="flex flex-wrap items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {veiculo.urlAnuncio && (
            <a
              href={veiculo.urlAnuncio}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline transition-colors"
            >
              <ExternalLink size={12} />
              Ver anúncio
            </a>
          )}
          {canGeneratePenteFino(veiculo) && (
            <button
              type="button"
              onClick={() => onPenteFino?.(veiculo)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 hover:underline transition-colors"
              title="Gerar relatório pente fino do anúncio"
            >
              <FileSearch size={12} />
              Pente fino
            </button>
          )}
        </div>
      )}

      {/* Histórico documentado badge */}
      <div className="flex items-center gap-2 flex-wrap">
        {(() => {
          const val = veiculo.historicoDocumentado;
          // backward-compat: legacy boolean values
          const normalizado = val === true ? 'completo' : val === false ? 'nenhum' : (val || 'nenhum');
          const option = HISTORICO_OPTIONS.find((o) => o.value === normalizado);
          const label = option?.label ?? 'Sem documentação';
          const isOk = normalizado === 'completo' || normalizado === 'parcial';
          return (
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border ${
              isOk
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                : normalizado === 'vistoria'
                  ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                  : 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700'
            }`}>
              <FileText size={12} />
              {label}
            </span>
          );
        })()}
        {veiculo.hunter?.status && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800">
            <Radar size={12} />
            {veiculo.hunter.status.replace('_', ' ')}
            {veiculo.hunter.lanes?.length > 1 ? ` · ${veiculo.hunter.lanes.length} lanes` : ''}
          </span>
        )}
        {veiculo.hunter?.ratingLetra && (
          <span
            className={`inline-flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-1 border ${
              veiculo.hunter.ratingPromoted
                ? 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800'
                : 'text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700'
            }`}
          >
            Rating {veiculo.hunter.ratingLetra}
            {veiculo.hunter.ratingScore != null ? ` · ${veiculo.hunter.ratingScore}` : ''}
            {veiculo.hunter.ratingPromoted ? ' · promovido' : ''}
          </span>
        )}
      </div>

      {/* Contato com vendedor */}
      {!isInativo && (
        <div
          className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-100 dark:border-zinc-800"
          onClick={(e) => e.stopPropagation()}
        >
          {contatoStatus !== CONTATO_STATUS.CONTATEI && contatoStatus !== CONTATO_STATUS.EM_CONVERSA && (
            <button
              type="button"
              onClick={() => onSetContato?.(veiculo.id, CONTATO_STATUS.CONTATEI)}
              className="inline-flex items-center gap-1 text-[11px] font-medium rounded-lg px-2 py-1 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-sky-300 hover:text-sky-700 dark:hover:text-sky-300"
            >
              <MessageCircle size={11} />
              Contatei
            </button>
          )}
          {(contatoStatus === CONTATO_STATUS.CONTATEI || hintSemResposta) && (
            <button
              type="button"
              onClick={() => onSetContato?.(veiculo.id, CONTATO_STATUS.SEM_RESPOSTA)}
              className={`inline-flex items-center gap-1 text-[11px] font-medium rounded-lg px-2 py-1 border ${
                hintSemResposta
                  ? 'border-amber-300 text-amber-800 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-950/30'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
              } hover:border-amber-400`}
            >
              <MessageCircleOff size={11} />
              Sem resposta
            </button>
          )}
          {contatoStatus !== CONTATO_STATUS.EM_CONVERSA && contatoStatus && (
            <button
              type="button"
              onClick={() => onSetContato?.(veiculo.id, CONTATO_STATUS.EM_CONVERSA)}
              className="inline-flex items-center gap-1 text-[11px] font-medium rounded-lg px-2 py-1 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-emerald-300 hover:text-emerald-700"
            >
              <MessagesSquare size={11} />
              Respondeu
            </button>
          )}
          {contatoStatus && contatoStatus !== CONTATO_STATUS.FECHADO && (
            <button
              type="button"
              onClick={() => onSetContato?.(veiculo.id, CONTATO_STATUS.FECHADO)}
              className="inline-flex items-center gap-1 text-[11px] font-medium rounded-lg px-2 py-1 border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:border-zinc-400"
            >
              Fechar contato
            </button>
          )}
          {contatoStatus === CONTATO_STATUS.FECHADO && (
            <button
              type="button"
              onClick={() => onSetContato?.(veiculo.id, null)}
              className="inline-flex items-center gap-1 text-[11px] font-medium rounded-lg px-2 py-1 border border-zinc-200 dark:border-zinc-700 text-zinc-500"
            >
              Reabrir
            </button>
          )}
          <button
            type="button"
            onClick={() => onVisita?.(veiculo)}
            className={`inline-flex items-center gap-1 text-[11px] font-medium rounded-lg px-2 py-1 border ${
              visitaBadge
                ? VISITA_BADGE_CLASS[visitaBadge.prioridade] || VISITA_BADGE_CLASS.normal
                : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-orange-300 hover:text-orange-700 dark:hover:text-orange-300'
            }`}
            title="Registrar check-in pós-visita"
          >
            <MapPin size={11} />
            {visitaBadge ? 'Editar visita' : 'Visitei'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function GarageList() {
  const {
    veiculos,
    removeVeiculo,
    setVeiculoStatus,
    toggleFavorito,
    dislikeVeiculo,
    openHunter,
    lastHunterImport,
    showOnlyNovosHunter,
    setShowOnlyNovosHunter,
    hideSemResposta,
    setHideSemResposta,
    setVeiculoContato,
  } = useApp();
  const [editingVeiculo, setEditingVeiculo] = useState(null);
  const [isAdding, setIsAdding] = useState(false);
  const [ratingVeiculo, setRatingVeiculo] = useState(null);
  const [statusVeiculo, setStatusVeiculo] = useState(null);
  const [visitaVeiculo, setVisitaVeiculo] = useState(null);
  const [penteFinoVeiculo, setPenteFinoVeiculo] = useState(null);
  const [sortBy, setSortBy] = useState(DEFAULT_GARAGE_SORT);
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
  const [showOnlyLoja, setShowOnlyLoja] = useState(false);
  const [hideVisitaDemotados, setHideVisitaDemotados] = useState(false);

  const novosIds = lastHunterImport?.novosIds || [];
  const novosIdSet = useMemo(() => new Set(novosIds), [novosIds]);

  const favoritosCount = useMemo(() => countVeiculosFavoritos(veiculos), [veiculos]);
  const lojaCount = useMemo(() => countVeiculosLoja(veiculos), [veiculos]);
  const novosCount = useMemo(
    () => veiculos.filter((v) => novosIdSet.has(v.id)).length,
    [veiculos, novosIdSet]
  );
  const fantasmaCount = useMemo(() => countSemRespostaOuFechado(veiculos), [veiculos]);
  const visitaDemotadosCount = useMemo(() => countVeiculosVisitaDemotados(veiculos), [veiculos]);

  const sortedVeiculos = useMemo(() => {
    let base = veiculos;
    if (showOnlyNovosHunter) base = filterByIds(base, novosIds);
    if (showOnlyLoja) base = filterLoja(base);
    if (hideSemResposta) base = filterAcionaveisContato(base);
    if (hideVisitaDemotados) base = filterSemVisitaDemotada(base);
    if (showOnlyFavorites) base = filterFavoritos(base);
    return sortVeiculos(base, sortBy);
  }, [
    veiculos,
    sortBy,
    showOnlyFavorites,
    showOnlyLoja,
    showOnlyNovosHunter,
    hideSemResposta,
    hideVisitaDemotados,
    novosIds,
  ]);

  const ratedCount = useMemo(() => countVeiculosComRating(veiculos), [veiculos]);
  const inativosCount = useMemo(() => countVeiculosInativos(veiculos), [veiculos]);

  const handleEdit = (veiculo) => {
    setEditingVeiculo(veiculo);
    setIsAdding(false);
  };

  const handleAdd = () => {
    setEditingVeiculo(null);
    setIsAdding(true);
  };

  const handleClose = () => {
    setEditingVeiculo(null);
    setIsAdding(false);
  };

  const handleViewRating = (veiculo) => {
    setRatingVeiculo(veiculo);
  };

  const handleMarkStatus = (veiculo) => {
    setStatusVeiculo(veiculo);
  };

  const handleReactivate = (id) => {
    setVeiculoStatus(id, 'ativo', { precoObservadoFinal: '', motivoInativacao: '' });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Minha Garagem
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Descubra oportunidades com o Car Hunter ou cadastre manualmente
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openHunter('hunt')}
            className="btn-primary flex items-center gap-1.5"
          >
            <Radar size={16} />
            <span>Buscar oportunidades</span>
          </button>
          <button
            type="button"
            onClick={() => openHunter('import')}
            className="btn-secondary flex items-center gap-1.5"
            title="Sincroniza anúncios dos reports do Car Hunter com a garagem (não é import do estado do app — isso fica em Metas)"
          >
            <FileDown size={16} />
            <span>Sincronizar Car Hunter</span>
          </button>
          <button onClick={handleAdd} className="btn-ghost flex items-center gap-1.5">
            <Plus size={16} />
            <span>Adicionar Veículo</span>
          </button>
        </div>
      </div>

      {veiculos.length > 0 && (
        <GarageSortBar
          sortBy={sortBy}
          onChange={setSortBy}
          totalCount={veiculos.length}
          ratedCount={ratedCount}
          inativosCount={inativosCount}
          favoritosCount={favoritosCount}
          lojaCount={lojaCount}
          novosCount={novosCount}
          fantasmaCount={fantasmaCount}
          visitaDemotadosCount={visitaDemotadosCount}
          showOnlyFavorites={showOnlyFavorites}
          onToggleFavoritesFilter={() => setShowOnlyFavorites((prev) => !prev)}
          showOnlyLoja={showOnlyLoja}
          onToggleLojaFilter={() => setShowOnlyLoja((prev) => !prev)}
          showOnlyNovos={showOnlyNovosHunter}
          onToggleNovosFilter={() => setShowOnlyNovosHunter((prev) => !prev)}
          hideSemResposta={hideSemResposta}
          onToggleHideSemResposta={() => setHideSemResposta((prev) => !prev)}
          hideVisitaDemotados={hideVisitaDemotados}
          onToggleHideVisitaDemotados={() => setHideVisitaDemotados((prev) => !prev)}
        />
      )}

      {/* Vehicle grid */}
      {veiculos.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4">
            <Warehouse size={32} className="text-zinc-400 dark:text-zinc-500" />
          </div>
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Garagem vazia
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4 max-w-sm">
            Busque oportunidades no Car Hunter ou cadastre um veículo. Depois, vá para{' '}
            <strong>Cenários</strong> para simular o financiamento.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => openHunter('hunt')}
              className="btn-primary flex items-center gap-1.5"
            >
              <Radar size={16} />
              <span>Buscar oportunidades</span>
            </button>
            <button onClick={handleAdd} className="btn-secondary flex items-center gap-1.5">
              <Plus size={16} />
              <span>Cadastrar manualmente</span>
            </button>
          </div>
        </div>
      ) : showOnlyNovosHunter && sortedVeiculos.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-12 text-center">
          <Sparkles size={28} className="text-zinc-300 dark:text-zinc-600 mb-3" />
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Nenhum novo nesta varredura
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4 max-w-sm">
            Os carros desta run já estavam na garagem ou a lista foi limpa.
          </p>
          <button
            type="button"
            onClick={() => setShowOnlyNovosHunter(false)}
            className="btn-secondary text-sm"
          >
            Ver todos
          </button>
        </div>
      ) : showOnlyLoja && sortedVeiculos.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-12 text-center">
          <Building2 size={28} className="text-zinc-300 dark:text-zinc-600 mb-3" />
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Nenhum carro de loja
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4 max-w-sm">
            Rode o Car Hunter no escopo <strong>loja</strong> para trazer anúncios PJ.
          </p>
          <button
            type="button"
            onClick={() => setShowOnlyLoja(false)}
            className="btn-secondary text-sm"
          >
            Ver todos
          </button>
        </div>
      ) : showOnlyFavorites && sortedVeiculos.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-12 text-center">
          <Heart size={28} className="text-zinc-300 dark:text-zinc-600 mb-3" />
          <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Nenhum favorito
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4 max-w-sm">
            Marque o coração nos cards para montar sua shortlist.
          </p>
          <button
            type="button"
            onClick={() => setShowOnlyFavorites(false)}
            className="btn-secondary text-sm"
          >
            Ver todos
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedVeiculos.map((veiculo, index) => {
            const showRank = sortBy === 'rating' && veiculo.rating?.letra;
            const rank = showRank
              ? sortedVeiculos.slice(0, index + 1).filter((v) => v.rating?.letra).length
              : null;

            return (
              <VehicleCard
                key={veiculo.id}
                veiculo={veiculo}
                rank={rank != null && rank <= 3 ? rank : null}
                isNovoHunter={novosIdSet.has(veiculo.id)}
                onEdit={handleEdit}
                onDelete={removeVeiculo}
                onViewRating={handleViewRating}
                onMarkStatus={handleMarkStatus}
                onReactivate={handleReactivate}
                onToggleFavorito={toggleFavorito}
                onDislike={dislikeVeiculo}
                onSetContato={setVeiculoContato}
                onVisita={setVisitaVeiculo}
                onPenteFino={setPenteFinoVeiculo}
              />
            );
          })}
        </div>
      )}

      {/* Vehicle form modal */}
      {(isAdding || editingVeiculo) && (
        <VehicleForm
          veiculo={editingVeiculo}
          onClose={handleClose}
        />
      )}

      {/* Rating Raio-X modal */}
      {ratingVeiculo && (
        <VehicleRatingModal
          veiculo={veiculos.find((v) => v.id === ratingVeiculo.id) ?? ratingVeiculo}
          onClose={() => setRatingVeiculo(null)}
        />
      )}

      {/* Modal de status (vendido/indisponível/desistiu) */}
      {statusVeiculo && (
        <VehicleStatusModal
          veiculo={veiculos.find((v) => v.id === statusVeiculo.id) ?? statusVeiculo}
          onClose={() => setStatusVeiculo(null)}
        />
      )}

      {/* Check-in pós-visita */}
      {visitaVeiculo && (
        <VehicleVisitaModal
          veiculo={veiculos.find((v) => v.id === visitaVeiculo.id) ?? visitaVeiculo}
          onClose={() => setVisitaVeiculo(null)}
        />
      )}

      {/* Pente fino — relatório estruturado do anúncio */}
      {penteFinoVeiculo && (
        <PenteFinoModal
          veiculo={veiculos.find((v) => v.id === penteFinoVeiculo.id) ?? penteFinoVeiculo}
          onClose={() => setPenteFinoVeiculo(null)}
        />
      )}

    </div>
  );
}
