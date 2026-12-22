/** Check-in pós-visita — camada de verdade separada do rating do anúncio. */

export const VISITA_STATUS = {
  FEITA: 'feita',
};

export const CAUTELAR_STATUS = {
  NAO_VI: 'nao_vi',
  LIMPA: 'limpa',
  APONTAMENTOS: 'apontamentos',
};

export const CAUTELAR_SEVERIDADE = {
  ESTETICO: 'estetico',
  LEVE: 'leve',
  CRITICO: 'critico',
};

export const VISITA_PRIORIDADE = {
  NORMAL: 'normal',
  REBAIXADO: 'rebaixado',
  CONGELADO: 'congelado',
};

export const CAUTELAR_OPTIONS = [
  { value: CAUTELAR_STATUS.NAO_VI, label: 'Não vi o laudo' },
  { value: CAUTELAR_STATUS.LIMPA, label: 'Cautelar limpa' },
  { value: CAUTELAR_STATUS.APONTAMENTOS, label: 'Cautelar com apontamentos' },
];

export const SEVERIDADE_OPTIONS = [
  { value: CAUTELAR_SEVERIDADE.ESTETICO, label: 'Só estético', hint: 'Ex.: remendo de cola no farol' },
  { value: CAUTELAR_SEVERIDADE.LEVE, label: 'Leve', hint: 'Ex.: suporte do radiador' },
  { value: CAUTELAR_SEVERIDADE.CRITICO, label: 'Crítico', hint: 'Ex.: suporte dianteiro/traseiro (possível batida)' },
];

export const APONTAMENTO_TAGS = [
  { value: 'remendo_farol', label: 'Remendo / cola no farol' },
  { value: 'suporte_radiador', label: 'Suporte do radiador' },
  { value: 'suporte_dianteiro', label: 'Suporte dianteiro' },
  { value: 'suporte_traseiro', label: 'Suporte traseiro' },
  { value: 'batida_estrutural', label: 'Indício de batida estrutural' },
  { value: 'funilaria', label: 'Funilaria / pintura suspeita' },
  { value: 'outro', label: 'Outro' },
];

export const EMPTY_CHECKIN = {
  cautelar: CAUTELAR_STATUS.NAO_VI,
  severidadeCautelar: null,
  historicoLocadora: false,
  historicoOcultoAnuncio: false,
  nota: '',
  apontamentos: [],
};

export const EMPTY_VISITA = {
  status: null,
  visitadoEm: null,
  checkin: { ...EMPTY_CHECKIN, apontamentos: [] },
  prioridade: VISITA_PRIORIDADE.NORMAL,
};

const VALID_STATUS = new Set(Object.values(VISITA_STATUS));
const VALID_CAUTELAR = new Set(Object.values(CAUTELAR_STATUS));
const VALID_SEVERIDADE = new Set(Object.values(CAUTELAR_SEVERIDADE));
const VALID_PRIORIDADE = new Set(Object.values(VISITA_PRIORIDADE));
const VALID_TAGS = new Set(APONTAMENTO_TAGS.map((t) => t.value));

const PRIORIDADE_RANK = {
  [VISITA_PRIORIDADE.NORMAL]: 0,
  [VISITA_PRIORIDADE.REBAIXADO]: 1,
  [VISITA_PRIORIDADE.CONGELADO]: 2,
};

/**
 * @param {unknown} raw
 * @returns {typeof EMPTY_CHECKIN}
 */
export function normalizeCheckin(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_CHECKIN, apontamentos: [] };
  }
  const source = /** @type {Record<string, unknown>} */ (raw);
  const cautelar =
    typeof source.cautelar === 'string' && VALID_CAUTELAR.has(source.cautelar)
      ? source.cautelar
      : CAUTELAR_STATUS.NAO_VI;
  const severidadeCautelar =
    cautelar === CAUTELAR_STATUS.APONTAMENTOS &&
    typeof source.severidadeCautelar === 'string' &&
    VALID_SEVERIDADE.has(source.severidadeCautelar)
      ? source.severidadeCautelar
      : null;
  const apontamentos = Array.isArray(source.apontamentos)
    ? source.apontamentos.filter((t) => typeof t === 'string' && VALID_TAGS.has(t))
    : [];

  return {
    cautelar,
    severidadeCautelar,
    historicoLocadora: Boolean(source.historicoLocadora),
    historicoOcultoAnuncio: Boolean(source.historicoOcultoAnuncio),
    nota: typeof source.nota === 'string' ? source.nota : '',
    apontamentos,
  };
}

/**
 * @param {unknown} raw
 * @returns {typeof EMPTY_VISITA | null}
 */
export function normalizeVisita(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const source = /** @type {Record<string, unknown>} */ (raw);
  const status =
    typeof source.status === 'string' && VALID_STATUS.has(source.status) ? source.status : null;
  if (!status && !source.checkin && !source.prioridade) return null;

  const checkin = normalizeCheckin(source.checkin);
  const prioridadeStored =
    typeof source.prioridade === 'string' && VALID_PRIORIDADE.has(source.prioridade)
      ? source.prioridade
      : null;
  const prioridade = prioridadeStored || resolveVisitaPrioridade(checkin);
  const ts = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  return {
    status: status || (source.visitadoEm || source.checkin ? VISITA_STATUS.FEITA : null),
    visitadoEm: ts(source.visitadoEm),
    checkin,
    prioridade,
  };
}

/**
 * Resolve prioridade a partir do check-in.
 * Crítico → congelado; leve/locadora/omitido → rebaixado; só estético/limpo → normal.
 *
 * @param {ReturnType<typeof normalizeCheckin>} checkin
 * @returns {string}
 */
export function resolveVisitaPrioridade(checkin) {
  const c = normalizeCheckin(checkin);

  if (
    c.cautelar === CAUTELAR_STATUS.APONTAMENTOS &&
    c.severidadeCautelar === CAUTELAR_SEVERIDADE.CRITICO
  ) {
    return VISITA_PRIORIDADE.CONGELADO;
  }

  // Só estético (sem locadora/omitido) mantém posição; leve/crítico/locadora/omitido rebaixam.
  const soEstetico =
    c.cautelar === CAUTELAR_STATUS.APONTAMENTOS &&
    c.severidadeCautelar === CAUTELAR_SEVERIDADE.ESTETICO &&
    !c.historicoLocadora &&
    !c.historicoOcultoAnuncio;
  if (soEstetico) return VISITA_PRIORIDADE.NORMAL;

  const rebaixa =
    c.cautelar === CAUTELAR_STATUS.APONTAMENTOS ||
    c.historicoLocadora ||
    c.historicoOcultoAnuncio;

  if (rebaixa) return VISITA_PRIORIDADE.REBAIXADO;
  return VISITA_PRIORIDADE.NORMAL;
}

/**
 * Espelha achados da visita em sinaisRisco (sem apagar leilão/repasse).
 *
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {ReturnType<typeof normalizeCheckin>} checkin
 */
export function mergeSinaisRiscoFromCheckin(existing, checkin) {
  const prev = existing && typeof existing === 'object' ? existing : {};
  const c = normalizeCheckin(checkin);
  return {
    ...prev,
    leilaoFinanceira: Boolean(prev.leilaoFinanceira),
    leilaoSinistro: Boolean(prev.leilaoSinistro),
    repasse: Boolean(prev.repasse),
    cautelarApontamentos: c.cautelar === CAUTELAR_STATUS.APONTAMENTOS,
    locadora: Boolean(c.historicoLocadora),
    historicoOculto: Boolean(c.historicoOcultoAnuncio),
  };
}

/**
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {Partial<typeof EMPTY_CHECKIN> & { visitadoEm?: number|null }} payload
 */
export function buildVisitaUpdate(existing, payload = {}) {
  const prev = normalizeVisita(existing) || { ...EMPTY_VISITA, checkin: { ...EMPTY_CHECKIN, apontamentos: [] } };
  const checkin = normalizeCheckin({
    ...prev.checkin,
    ...payload,
    apontamentos: payload.apontamentos !== undefined ? payload.apontamentos : prev.checkin.apontamentos,
  });
  const now = Date.now();
  const visitadoEm =
    payload.visitadoEm !== undefined
      ? Number(payload.visitadoEm) || now
      : prev.visitadoEm || now;

  return {
    status: VISITA_STATUS.FEITA,
    visitadoEm,
    checkin,
    prioridade: resolveVisitaPrioridade(checkin),
  };
}

/** @param {unknown} veiculo */
export function getVisitaPrioridade(veiculo) {
  const visita = normalizeVisita(veiculo?.visita);
  if (!visita) return VISITA_PRIORIDADE.NORMAL;
  return VALID_PRIORIDADE.has(visita.prioridade) ? visita.prioridade : VISITA_PRIORIDADE.NORMAL;
}

/** @param {unknown} veiculo */
export function isVisitaDemotada(veiculo) {
  const p = getVisitaPrioridade(veiculo);
  return p === VISITA_PRIORIDADE.REBAIXADO || p === VISITA_PRIORIDADE.CONGELADO;
}

/** Rank numérico para sort (maior = mais para o fim). */
export function getVisitaPrioridadeRank(veiculo) {
  return PRIORIDADE_RANK[getVisitaPrioridade(veiculo)] ?? 0;
}

export function getVisitaBadge(veiculo) {
  const visita = normalizeVisita(veiculo?.visita);
  if (!visita?.status) return null;

  const { checkin, prioridade } = visita;
  const parts = ['Visitado'];

  if (checkin.cautelar === CAUTELAR_STATUS.LIMPA) parts.push('cautelar ok');
  else if (checkin.cautelar === CAUTELAR_STATUS.APONTAMENTOS) {
    if (checkin.severidadeCautelar === CAUTELAR_SEVERIDADE.CRITICO) parts.push('cautelar crítica');
    else if (checkin.severidadeCautelar === CAUTELAR_SEVERIDADE.LEVE) parts.push('cautelar leve');
    else if (checkin.severidadeCautelar === CAUTELAR_SEVERIDADE.ESTETICO) parts.push('cautelar estética');
    else parts.push('cautelar');
  }

  if (checkin.historicoLocadora) parts.push('locadora');
  if (checkin.historicoOcultoAnuncio) parts.push('anúncio omitiu');

  if (prioridade === VISITA_PRIORIDADE.CONGELADO) parts.push('congelado');
  else if (prioridade === VISITA_PRIORIDADE.REBAIXADO) parts.push('rebaixado');

  return {
    label: parts.join(' · '),
    prioridade,
    short:
      prioridade === VISITA_PRIORIDADE.CONGELADO
        ? 'Visita · congelado'
        : prioridade === VISITA_PRIORIDADE.REBAIXADO
          ? 'Visita · rebaixado'
          : 'Visitado',
  };
}
