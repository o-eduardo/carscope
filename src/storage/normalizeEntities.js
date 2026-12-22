import { classificarRiscoKm } from '../utils/calculations.js';
import { generateId } from '../utils/formatters.js';
import { classifyListingQuality } from '../utils/webmotors/listingQuality.js';
import { parseRevisoesFromAttributes, deriveHistoricoDocumentado } from '../utils/webmotors/mapper.js';
import { normalizeContato } from '../utils/vehicleContato.js';
import { normalizeVisita } from '../utils/vehicleVisita.js';
import {
  EMPTY_CENARIO,
  EMPTY_HUNTER,
  EMPTY_VEICULO,
  EMPTY_SINAIS_RISCO,
  VEHICLE_COLOR_OPTIONS,
} from './defaults.js';

const VALID_HISTORICO = new Set(['completo', 'parcial', 'vistoria', 'nenhum']);
const VALID_STATUS_VEICULO = new Set(['ativo', 'vendido', 'indisponivel', 'desistiu']);
const VALID_VEHICLE_COLOR = new Set(VEHICLE_COLOR_OPTIONS.map((option) => option.value));

function normalizeCor(value) {
  return typeof value === 'string' && VALID_VEHICLE_COLOR.has(value) ? value : '';
}

function normalizeSinaisRisco(value) {
  if (!value || typeof value !== 'object') return { ...EMPTY_SINAIS_RISCO };
  return {
    leilaoFinanceira: Boolean(value.leilaoFinanceira),
    leilaoSinistro: Boolean(value.leilaoSinistro),
    repasse: Boolean(value.repasse),
    cautelarApontamentos: Boolean(value.cautelarApontamentos),
    locadora: Boolean(value.locadora),
    historicoOculto: Boolean(value.historicoOculto),
  };
}

function normalizeHistorico(value) {
  if (value === false || value == null || value === '') return 'nenhum';
  if (value === true) return 'completo';
  if (typeof value === 'string' && VALID_HISTORICO.has(value)) return value;
  return 'nenhum';
}

function normalizeStatusVeiculo(value) {
  if (typeof value === 'string' && VALID_STATUS_VEICULO.has(value)) return value;
  return 'ativo';
}

/** Timestamp (epoch ms) ou null — descarta valores inválidos (ex: JSON editado à mão). */
function normalizeTimestamp(value) {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeNumberOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeQualidade(value, raw) {
  const validTempo = new Set(['normal', 'atencao', 'alerta', 'desconhecido']);
  const validFotos = new Set(['ok', 'poucas', 'muito_poucas']);
  const validDescricao = new Set(['presente', 'ausente']);
  const validFipe = new Set(['abaixo', 'na_fipe', 'acima', 'sem_fipe']);

  if (value && typeof value === 'object') {
    return {
      tempoNoAr: validTempo.has(value.tempoNoAr) ? value.tempoNoAr : 'desconhecido',
      fotos: validFotos.has(value.fotos) ? value.fotos : 'poucas',
      descricao: validDescricao.has(value.descricao) ? value.descricao : 'ausente',
      fipe: validFipe.has(value.fipe) ? value.fipe : 'sem_fipe',
    };
  }

  if (raw && typeof raw === 'object') {
    const classified = classifyListingQuality(raw);
    return classified.qualidade;
  }

  return {
    tempoNoAr: 'desconhecido',
    fotos: 'poucas',
    descricao: 'ausente',
    fipe: 'sem_fipe',
  };
}

function normalizeRevisoes(value, raw) {
  if (value && typeof value === 'object') {
    const source = /** @type {Record<string, unknown>} */ (value);
    return {
      agendaDoCarro: Boolean(source.agendaDoCarro),
      concessionaria: Boolean(source.concessionaria),
    };
  }

  const attrs = raw?.Specification?.VehicleAttributes;
  if (attrs) {
    return parseRevisoesFromAttributes(attrs);
  }

  return { agendaDoCarro: false, concessionaria: false };
}

function normalizeStringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item)).filter(Boolean);
}

/** @param {unknown} value */
export function normalizeHunter(value) {
  if (value == null) return null;
  if (typeof value !== 'object') return null;

  const source = /** @type {Record<string, unknown>} */ (value);
  return {
    ...EMPTY_HUNTER,
    status: typeof source.status === 'string' ? source.status : null,
    motivos: normalizeStringList(source.motivos),
    sinaisQuentes: normalizeStringList(source.sinaisQuentes),
    atencao: normalizeStringList(source.atencao),
    lanes: normalizeStringList(source.lanes),
    primaryLane: typeof source.primaryLane === 'string' ? source.primaryLane : null,
    ratingLetra: typeof source.ratingLetra === 'string' ? source.ratingLetra : null,
    ratingScore: normalizeNumberOrNull(source.ratingScore),
    ratingPromoted: Boolean(source.ratingPromoted),
    importadoEm: normalizeTimestamp(source.importadoEm),
    ultimaVarreduraEm: normalizeTimestamp(source.ultimaVarreduraEm),
    runId: typeof source.runId === 'string' ? source.runId : source.runId == null ? null : String(source.runId),
  };
}

/** @param {unknown} value */
export function normalizeDadosAnuncio(value) {
  if (value == null) return null;
  if (typeof value !== 'object') return null;

  const source = /** @type {Record<string, unknown>} */ (value);
  const raw = source.raw && typeof source.raw === 'object' ? source.raw : null;

  const precoAnunciado = normalizeNumberOrNull(source.precoAnunciado);
  const fipe = normalizeNumberOrNull(source.fipe);
  const fipePercent = normalizeNumberOrNull(source.fipePercent);
  const fipeDeltaReais =
    source.fipeDeltaReais != null
      ? normalizeNumberOrNull(source.fipeDeltaReais)
      : fipe != null && precoAnunciado != null
        ? precoAnunciado - fipe
        : null;

  const createdDate = typeof source.createdDate === 'string' ? source.createdDate : null;
  const qtdeFotos = normalizeNumberOrNull(source.qtdeFotos) ?? (raw?.Media?.Photos?.length ?? 0);
  const temDescricao =
    source.temDescricao != null
      ? Boolean(source.temDescricao)
      : Boolean(String(raw?.LongComment || '').trim());
  const descricaoLength =
    normalizeNumberOrNull(source.descricaoLength) ??
    (typeof raw?.LongComment === 'string' ? raw.LongComment.length : 0);

  return {
    fonte: typeof source.fonte === 'string' ? source.fonte : 'webmotors',
    uniqueId: normalizeNumberOrNull(source.uniqueId) ?? normalizeNumberOrNull(raw?.UniqueId),
    importadoEm: normalizeTimestamp(source.importadoEm) ?? Date.now(),
    listingUrl: typeof source.listingUrl === 'string' ? source.listingUrl : null,
    raw,
    precoAnunciado,
    fipe,
    fipePercent,
    fipeDeltaReais,
    createdDate,
    diasNoAr: normalizeNumberOrNull(source.diasNoAr),
    goodDeal: Boolean(source.goodDeal ?? raw?.GoodDeal),
    qtdeFotos: qtdeFotos ?? 0,
    temDescricao,
    descricaoLength: descricaoLength ?? 0,
    qualidade: normalizeQualidade(source.qualidade, raw),
    revisoes: normalizeRevisoes(source.revisoes, raw),
    historicoDerivado:
      typeof source.historicoDerivado === 'string' &&
      ['completo', 'parcial', 'vistoria', 'nenhum'].includes(source.historicoDerivado)
        ? source.historicoDerivado
        : deriveHistoricoDocumentado(normalizeRevisoes(source.revisoes, raw)),
  };
}

/**
 * @param {unknown} raw
 * @returns {Record<string, unknown>}
 */
export function normalizeVeiculo(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_VEICULO, id: generateId() };
  }

  const source = /** @type {Record<string, unknown>} */ (raw);

  return {
    ...EMPTY_VEICULO,
    ...source,
    id: typeof source.id === 'string' && source.id ? source.id : generateId(),
    tipoCambio: source.tipoCambio || EMPTY_VEICULO.tipoCambio,
    tipoVendedor: source.tipoVendedor || EMPTY_VEICULO.tipoVendedor,
    historicoDocumentado: normalizeHistorico(source.historicoDocumentado),
    sinaisRisco: normalizeSinaisRisco(source.sinaisRisco),
    rating: source.rating ?? null,
    status: normalizeStatusVeiculo(source.status),
    criadoEm: normalizeTimestamp(source.criadoEm),
    statusAlteradoEm: normalizeTimestamp(source.statusAlteradoEm),
    precoObservadoFinal: source.precoObservadoFinal ?? '',
    motivoInativacao: typeof source.motivoInativacao === 'string' ? source.motivoInativacao : '',
    cor: normalizeCor(source.cor),
    dadosAnuncio: normalizeDadosAnuncio(source.dadosAnuncio),
    hunter: normalizeHunter(source.hunter),
    contato: source.contato ? normalizeContato(source.contato) : null,
    visita: normalizeVisita(source.visita),
    favorito: Boolean(source.favorito),
    favoritadoEm: source.favorito ? normalizeTimestamp(source.favoritadoEm) : null,
  };
}

/**
 * @param {unknown} raw
 * @param {Set<string>} veiculoIds
 * @returns {Record<string, unknown>}
 */
export function normalizeScenario(raw, veiculoIds) {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_CENARIO, id: generateId() };
  }

  const source = /** @type {Record<string, unknown>} */ (raw);
  const veiculoId = typeof source.veiculoId === 'string' ? source.veiculoId : '';
  const kmAtual = source.kmAtual ?? '';
  const ano = source.ano ?? '';

  const normalized = {
    ...EMPTY_CENARIO,
    ...source,
    id: typeof source.id === 'string' && source.id ? source.id : generateId(),
    veiculoId,
    ipvaJaPagoNoAno: Boolean(source.ipvaJaPagoNoAno),
    itauCorrentista: source.itauCorrentista !== false,
    numeroParcelas: Number(source.numeroParcelas) || EMPTY_CENARIO.numeroParcelas,
  };

  if (!normalized.riscoKm && kmAtual && ano) {
    const riscoKm = classificarRiscoKm(kmAtual, ano);
    if (riscoKm) normalized.riscoKm = riscoKm;
  }

  if (veiculoId && veiculoIds.size > 0 && !veiculoIds.has(veiculoId)) {
    normalized.veiculoId = '';
  }

  return normalized;
}

/**
 * @param {unknown} raw
 * @returns {Record<string, unknown>}
 */
export function normalizeExpense(raw) {
  if (!raw || typeof raw !== 'object') {
    return { id: generateId(), nome: '', categoria: 'Outros', valor: '' };
  }

  const source = /** @type {Record<string, unknown>} */ (raw);

  return {
    id: typeof source.id === 'string' && source.id ? source.id : generateId(),
    nome: typeof source.nome === 'string' ? source.nome : '',
    categoria: typeof source.categoria === 'string' ? source.categoria : 'Outros',
    valor: source.valor ?? '',
  };
}
