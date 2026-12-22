/** Pipeline de contato com vendedor — separado do status do anúncio. */

export const CONTATO_STATUS = {
  CONTATEI: 'contatei',
  SEM_RESPOSTA: 'sem_resposta',
  EM_CONVERSA: 'em_conversa',
  FECHADO: 'fechado_contato',
};

export const CONTATO_STATUS_OPTIONS = [
  { value: CONTATO_STATUS.CONTATEI, label: 'Contatei', short: 'Contatado' },
  { value: CONTATO_STATUS.SEM_RESPOSTA, label: 'Sem resposta', short: 'Sem resposta' },
  { value: CONTATO_STATUS.EM_CONVERSA, label: 'Em conversa', short: 'Em conversa' },
  { value: CONTATO_STATUS.FECHADO, label: 'Fechei este contato', short: 'Contato fechado' },
];

export const EMPTY_CONTATO = {
  status: null,
  contatadoEm: null,
  atualizadoEm: null,
  nota: '',
};

const VALID = new Set(Object.values(CONTATO_STATUS));

/**
 * @param {unknown} raw
 * @returns {{ status: string|null, contatadoEm: number|null, atualizadoEm: number|null, nota: string }}
 */
export function normalizeContato(raw) {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_CONTATO };
  const source = /** @type {Record<string, unknown>} */ (raw);
  const status =
    typeof source.status === 'string' && VALID.has(source.status) ? source.status : null;
  const ts = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return {
    status,
    contatadoEm: ts(source.contatadoEm),
    atualizadoEm: ts(source.atualizadoEm),
    nota: typeof source.nota === 'string' ? source.nota : '',
  };
}

/**
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {string} status
 * @param {{ nota?: string }} [extra]
 */
export function buildContatoUpdate(existing, status, extra = {}) {
  const prev = normalizeContato(existing);
  const now = Date.now();
  const nextStatus = VALID.has(status) ? status : null;
  return {
    status: nextStatus,
    contatadoEm:
      nextStatus === CONTATO_STATUS.CONTATEI || nextStatus === CONTATO_STATUS.EM_CONVERSA
        ? prev.contatadoEm || now
        : prev.contatadoEm,
    atualizadoEm: nextStatus ? now : null,
    nota: extra.nota !== undefined ? String(extra.nota) : prev.nota,
  };
}

export function getContatoLabel(status) {
  return CONTATO_STATUS_OPTIONS.find((o) => o.value === status)?.short || null;
}

/** Dias desde contatadoEm / atualizadoEm (para badge). */
export function diasDesdeContato(contato) {
  const c = normalizeContato(contato);
  const ref = c.atualizadoEm || c.contatadoEm;
  if (!ref) return null;
  return Math.max(0, Math.floor((Date.now() - ref) / (24 * 60 * 60 * 1000)));
}

/** Sugere marcar sem_resposta se contatei há ≥ 3 dias. */
export function sugereSemResposta(contato, dias = 3) {
  const c = normalizeContato(contato);
  if (c.status !== CONTATO_STATUS.CONTATEI) return false;
  const d = diasDesdeContato(c);
  return d != null && d >= dias;
}

export function isContatoAcionavel(contato) {
  const c = normalizeContato(contato);
  return c.status !== CONTATO_STATUS.SEM_RESPOSTA && c.status !== CONTATO_STATUS.FECHADO;
}

export function isSemRespostaOuFechado(contato) {
  return !isContatoAcionavel(contato) && Boolean(normalizeContato(contato).status);
}
