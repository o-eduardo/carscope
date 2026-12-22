import {
  deriveHistoricoDocumentado,
  mapCambio,
  mapCor,
  mapVendedor,
  normalizeMarca,
} from '../webmotors/mapper.js';
import { calcDiasNoAr, classifyTempoNoAr } from '../webmotors/listingQuality.js';

/**
 * @param {string[]} atencao
 */
function mapSinaisRisco(atencao) {
  const text = (Array.isArray(atencao) ? atencao : []).join(' ').toLowerCase();
  return {
    leilaoFinanceira: /leil[aã]o.*finance|financeira|aliena/.test(text),
    leilaoSinistro: /leil[aã]o.*sinistro|sinistro|perda total|seguradora/.test(text),
    repasse: /repasse|limpa p[aá]tio/.test(text),
  };
}

/**
 * @param {string} vendedorTipo
 */
function mapVendedorTipo(vendedorTipo) {
  const t = String(vendedorTipo || '').toUpperCase();
  if (t === 'PF' || t.includes('PESSOA')) return 'pessoa_fisica';
  if (t === 'PJ' || t.includes('LOJA') || t.includes('CONCESS')) return 'loja';
  return mapVendedor(vendedorTipo);
}

/**
 * @param {number|null|undefined} preco
 * @param {number|null|undefined} fipePercent
 * @returns {string}
 */
function estimateValorFipe(preco, fipePercent) {
  const p = Number(preco);
  const pct = Number(fipePercent);
  if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(pct) || pct <= 0) return '';
  return String(Math.round(p / (pct / 100)));
}

/**
 * @param {Record<string, unknown>} opportunity
 * @param {{ runId?: string|null, generatedAt?: string|null }} [meta]
 */
export function mapOpportunityToVeiculo(opportunity, meta = {}) {
  const vehicle = opportunity?.vehicle || {};
  const revisoes = {
    agendaDoCarro: Boolean(vehicle.revisaoAgenda),
    concessionaria: Boolean(vehicle.revisaoConcessionaria),
  };
  const historico = deriveHistoricoDocumentado(revisoes);
  const preco = vehicle.preco;
  const fipePercent = vehicle.fipePercent;
  const listingId = opportunity.listingId;
  const now = Date.now();

  const qualidadeFipe =
    fipePercent == null
      ? 'sem_fipe'
      : fipePercent < 98
        ? 'abaixo'
        : fipePercent <= 102
          ? 'na_fipe'
          : 'acima';

  const descricao = String(vehicle.descricao || '');
  const qtdFotos = Number(vehicle.qtdFotos) || 0;
  const createdDate = vehicle.createdDate ? String(vehicle.createdDate) : null;
  const diasNoAr = calcDiasNoAr(createdDate, now);

  return {
    marca: normalizeMarca(vehicle.marca),
    modelo: String(vehicle.modelo || '').trim(),
    ano: String(vehicle.anoModelo || vehicle.anoFabricacao || ''),
    kmAtual: vehicle.km != null ? String(vehicle.km) : '',
    valorVeiculo: preco != null ? String(preco) : '',
    valorFipe: estimateValorFipe(preco, fipePercent),
    tipoCambio: mapCambio(vehicle.cambio),
    tipoVendedor: mapVendedorTipo(vehicle.vendedorTipo),
    cor: mapCor(vehicle.cor),
    urlAnuncio: String(opportunity.listingUrl || ''),
    historicoDocumentado: historico,
    sinaisRisco: mapSinaisRisco(opportunity.atencao),
    dadosAnuncio: {
      fonte: 'car_hunter',
      uniqueId: listingId ?? null,
      importadoEm: now,
      listingUrl: opportunity.listingUrl || null,
      raw: null,
      precoAnunciado: preco != null ? Number(preco) : null,
      fipe: (() => {
        const estimated = estimateValorFipe(preco, fipePercent);
        return estimated ? Number(estimated) : null;
      })(),
      fipePercent: fipePercent != null ? Number(fipePercent) : null,
      fipeDeltaReais: null,
      createdDate,
      diasNoAr,
      goodDeal: Boolean(vehicle.goodDeal),
      qtdeFotos: qtdFotos,
      temDescricao: Boolean(descricao.trim()),
      descricaoLength: descricao.length,
      qualidade: {
        tempoNoAr: classifyTempoNoAr(diasNoAr),
        fotos: qtdFotos >= 8 ? 'ok' : qtdFotos >= 4 ? 'poucas' : 'muito_poucas',
        descricao: descricao.trim() ? 'presente' : 'ausente',
        fipe: qualidadeFipe,
      },
      revisoes,
      historicoDerivado: historico,
    },
    hunter: {
      status: opportunity.status || null,
      motivos: Array.isArray(opportunity.motivos) ? [...opportunity.motivos] : [],
      sinaisQuentes: Array.isArray(opportunity.sinaisQuentes)
        ? [...opportunity.sinaisQuentes]
        : [],
      atencao: Array.isArray(opportunity.atencao) ? [...opportunity.atencao] : [],
      lanes: Array.isArray(opportunity.lanes) ? [...opportunity.lanes] : [],
      primaryLane: opportunity.primaryLane || null,
      ratingLetra: opportunity.ratingLetra || null,
      ratingScore: opportunity.ratingScore != null ? Number(opportunity.ratingScore) : null,
      ratingPromoted: Boolean(opportunity.ratingPromoted),
      importadoEm: now,
      ultimaVarreduraEm: now,
      runId: meta.runId ?? null,
    },
  };
}

/**
 * Une metadados hunter ao atualizar um veículo já na garagem.
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {Record<string, unknown>} incoming
 */
export function mergeHunterMeta(existing, incoming) {
  const prev = existing && typeof existing === 'object' ? existing : {};
  const next = incoming && typeof incoming === 'object' ? incoming : {};
  const union = (a, b) => {
    const out = [];
    const seen = new Set();
    for (const item of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
      const key = String(item);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  };

  return {
    status: next.status || prev.status || null,
    motivos: union(prev.motivos, next.motivos),
    sinaisQuentes: union(prev.sinaisQuentes, next.sinaisQuentes),
    atencao: union(prev.atencao, next.atencao),
    lanes: union(prev.lanes, next.lanes),
    primaryLane: next.primaryLane || prev.primaryLane || null,
    ratingLetra: next.ratingLetra || prev.ratingLetra || null,
    ratingScore:
      next.ratingScore != null
        ? next.ratingScore
        : prev.ratingScore != null
          ? prev.ratingScore
          : null,
    ratingPromoted: Boolean(next.ratingPromoted || prev.ratingPromoted),
    importadoEm: prev.importadoEm || next.importadoEm || Date.now(),
    ultimaVarreduraEm: next.ultimaVarreduraEm || Date.now(),
    runId: next.runId ?? prev.runId ?? null,
  };
}
