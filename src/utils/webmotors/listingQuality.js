/**
 * Classificação de qualidade do anúncio (distinto do rating do veículo).
 */

/** @param {string|undefined|null} createdDate */
export function calcDiasNoAr(createdDate, now = Date.now()) {
  if (!createdDate) return null;
  const start = new Date(createdDate).getTime();
  if (!Number.isFinite(start)) return null;
  return Math.max(0, Math.floor((now - start) / (1000 * 60 * 60 * 24)));
}

/**
 * Resume dias no ar em meses/anos abreviados (ex: "3m", "1a3m").
 * @param {number|null|undefined} dias
 * @returns {string|null}
 */
export function formatTempoNoAr(dias) {
  if (dias == null || !Number.isFinite(Number(dias))) return null;
  const d = Math.max(0, Math.floor(Number(dias)));
  if (d < 30) return '<1m';

  const totalMeses = Math.floor(d / 30);
  const anos = Math.floor(totalMeses / 12);
  const meses = totalMeses % 12;

  if (anos === 0) return `${meses}m`;
  if (meses === 0) return `${anos}a`;
  return `${anos}a${meses}m`;
}

/** @param {number|null|undefined} dias */
export function classifyTempoNoAr(dias) {
  if (dias == null) return 'desconhecido';
  if (dias < 30) return 'normal';
  if (dias < 90) return 'atencao';
  return 'alerta';
}

/** @param {number|null|undefined} fipePercent */
export function classifyFipe(fipePercent, fipe) {
  if (!fipe || fipePercent == null) return 'sem_fipe';
  if (fipePercent < 98) return 'abaixo';
  if (fipePercent <= 102) return 'na_fipe';
  return 'acima';
}

/**
 * Limiar de "preço bom demais": FIPE % abaixo do qual o desconto é grande o
 * bastante para exigir investigação de origem (sinistro, leilão, débitos,
 * documentação). Abaixo disso, o "ótimo negócio" vira sinal de atenção.
 */
export const LIMIAR_FIPE_SUSPEITO = 80;

/** @param {number|null|undefined} fipePercent */
export function isPrecoSuspeito(fipePercent) {
  const p = Number(fipePercent);
  return fipePercent != null && Number.isFinite(p) && p > 0 && p < LIMIAR_FIPE_SUSPEITO;
}

/** @param {number} qtdeFotos */
export function classifyFotos(qtdeFotos) {
  if (qtdeFotos >= 8) return 'ok';
  if (qtdeFotos >= 4) return 'poucas';
  return 'muito_poucas';
}

/** @param {boolean} temDescricao */
export function classifyDescricao(temDescricao) {
  return temDescricao ? 'presente' : 'ausente';
}

export const TEMPO_NO_AR_LABELS = {
  normal: 'Normal',
  atencao: 'Atenção',
  alerta: 'Alerta',
  desconhecido: '—',
};

export const FIPE_LABELS = {
  abaixo: 'Abaixo da FIPE',
  na_fipe: 'Na FIPE',
  acima: 'Acima da FIPE',
  sem_fipe: 'Sem FIPE',
};

export const FOTOS_LABELS = {
  ok: 'Ok',
  poucas: 'Poucas',
  muito_poucas: 'Muito poucas',
};

export const DESCRICAO_LABELS = {
  presente: 'Com descrição',
  ausente: 'Sem descrição',
};

/**
 * @param {Record<string, unknown>} apiResponse
 * @param {number} [now]
 */
export function classifyListingQuality(apiResponse, now = Date.now()) {
  const precoAnunciado = Number(apiResponse?.Prices?.Price) || 0;
  const fipe = Number(apiResponse?.Specification?.Evaluation?.FIPE) || 0;
  const fipePercent = apiResponse?.FipePercent != null ? Number(apiResponse.FipePercent) : null;
  const createdDate = typeof apiResponse?.CreatedDate === 'string' ? apiResponse.CreatedDate : null;
  const longComment = typeof apiResponse?.LongComment === 'string' ? apiResponse.LongComment : '';
  const photos = Array.isArray(apiResponse?.Media?.Photos) ? apiResponse.Media.Photos : [];

  const diasNoAr = calcDiasNoAr(createdDate, now);
  const temDescricao = Boolean(longComment.trim());
  const qtdeFotos = photos.length;

  return {
    precoAnunciado,
    fipe: fipe || null,
    fipePercent,
    fipeDeltaReais: fipe && precoAnunciado ? precoAnunciado - fipe : null,
    createdDate,
    diasNoAr,
    qtdeFotos,
    temDescricao,
    descricaoLength: longComment.length,
    qualidade: {
      tempoNoAr: classifyTempoNoAr(diasNoAr),
      fotos: classifyFotos(qtdeFotos),
      descricao: classifyDescricao(temDescricao),
      fipe: classifyFipe(fipePercent, fipe),
    },
  };
}
