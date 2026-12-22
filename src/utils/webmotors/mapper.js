import { MARCAS_VEICULO, VEHICLE_COLOR_OPTIONS } from '../../storage/defaults.js';
import { classifyListingQuality } from './listingQuality.js';

const COLOR_MAP = {
  branco: ['branco', 'white'],
  preto: ['preto', 'black'],
  prata: ['prata', 'silver'],
  cinza: ['cinza', 'grafite', 'gray', 'grey'],
  vermelho: ['vermelho', 'red'],
  azul: ['azul', 'blue'],
  azul_marinho: ['azul-marinho', 'marinho', 'navy'],
  verde: ['verde', 'green'],
  amarelo: ['amarelo', 'yellow'],
  laranja: ['laranja', 'orange'],
  marrom: ['marrom', 'bege', 'brown', 'beige'],
  vinho: ['vinho', 'bordo', 'burgundy'],
};

function titleCase(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function normalizeMarca(makeValue) {
  const raw = String(makeValue || '').trim();
  if (!raw) return '';

  const titled = titleCase(raw);
  const match = MARCAS_VEICULO.find(
    (m) => m.toLowerCase() === titled.toLowerCase() || m.toLowerCase() === raw.toLowerCase()
  );
  return match || titled;
}

export function mapCor(colorPrimary) {
  const normalized = String(colorPrimary || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!normalized) return '';

  for (const [value, aliases] of Object.entries(COLOR_MAP)) {
    if (aliases.some((alias) => normalized.includes(alias))) {
      if (VEHICLE_COLOR_OPTIONS.some((o) => o.value === value)) return value;
    }
  }
  return '';
}

export function mapCambio(transmission) {
  const t = String(transmission || '').toLowerCase();
  if (t.includes('cvt')) return 'cvt';
  if (t.includes('manual')) return 'manual';
  if (t.includes('autom')) return 'automatico';
  return 'automatico';
}

export function mapVendedor(adTypeValue) {
  const v = String(adTypeValue || '').toLowerCase();
  if (v.includes('loja') || v.includes('concession')) return 'loja';
  return 'pessoa_fisica';
}

function normalizeAttributeNames(attributes) {
  return (Array.isArray(attributes) ? attributes : [])
    .map((a) => String(a?.Name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

/**
 * @param {unknown} attributes - Specification.VehicleAttributes
 * @returns {{ agendaDoCarro: boolean, concessionaria: boolean }}
 */
export function parseRevisoesFromAttributes(attributes) {
  const names = normalizeAttributeNames(attributes);

  const concessionaria = names.some((n) => n.includes('revis') && n.includes('concession'));
  const agendaDoCarro = names.some(
    (n) => n.includes('revis') && (n.includes('agenda') || n.includes('agenda do carro'))
  );

  return { agendaDoCarro, concessionaria };
}

/**
 * @param {{ agendaDoCarro: boolean, concessionaria: boolean }} revisoes
 * @returns {'completo'|'parcial'|'nenhum'}
 */
export function deriveHistoricoDocumentado(revisoes) {
  if (revisoes.concessionaria) return 'completo';
  if (revisoes.agendaDoCarro) return 'parcial';
  return 'nenhum';
}

/** @param {unknown} attributes */
function mapHistorico(attributes) {
  return deriveHistoricoDocumentado(parseRevisoesFromAttributes(attributes));
}

function detectRepasse(apiResponse) {
  const hotDeals = Array.isArray(apiResponse?.HotDeal) ? apiResponse.HotDeal : [];
  const hotText = hotDeals.map((h) => String(h?.Value || '').toLowerCase()).join(' ');
  const comment = String(apiResponse?.LongComment || '').toLowerCase();
  const title = String(apiResponse?.Specification?.Title || '').toLowerCase();
  const combined = `${hotText} ${comment} ${title}`;
  return combined.includes('repasse') || combined.includes('limpa patio') || combined.includes('limpa pátio');
}

/**
 * @param {Record<string, unknown>} apiResponse
 * @param {string} [listingUrl]
 */
export function buildDadosAnuncio(apiResponse, listingUrl) {
  const quality = classifyListingQuality(apiResponse);
  const revisoes = parseRevisoesFromAttributes(apiResponse?.Specification?.VehicleAttributes);

  return {
    fonte: 'webmotors',
    uniqueId: apiResponse?.UniqueId ?? null,
    importadoEm: Date.now(),
    listingUrl: listingUrl || null,
    raw: apiResponse,
    precoAnunciado: quality.precoAnunciado || null,
    fipe: quality.fipe,
    fipePercent: quality.fipePercent,
    fipeDeltaReais: quality.fipeDeltaReais,
    createdDate: quality.createdDate,
    diasNoAr: quality.diasNoAr,
    qtdeFotos: quality.qtdeFotos,
    temDescricao: quality.temDescricao,
    descricaoLength: quality.descricaoLength,
    qualidade: quality.qualidade,
    revisoes,
    historicoDerivado: deriveHistoricoDocumentado(revisoes),
  };
}

/**
 * @param {Record<string, unknown>} apiResponse
 * @param {string} [listingUrl]
 */
export function mapWebmotorsToVeiculo(apiResponse, listingUrl) {
  const spec = apiResponse?.Specification || {};
  const make = spec.Make?.Value;
  const model = spec.Model?.Value;
  const quality = classifyListingQuality(apiResponse);
  const sinaisRisco = {
    leilaoFinanceira: false,
    leilaoSinistro: false,
    repasse: detectRepasse(apiResponse),
  };

  return {
    marca: normalizeMarca(make),
    modelo: String(model || '').trim(),
    ano: String(spec.YearModel || spec.YearFabrication || ''),
    kmAtual: String(spec.Odometer || ''),
    valorVeiculo: String(apiResponse?.Prices?.Price || ''),
    valorFipe: quality.fipe ? String(quality.fipe) : '',
    tipoCambio: mapCambio(spec.Transmission),
    tipoVendedor: mapVendedor(apiResponse?.Seller?.AdType?.Value),
    cor: mapCor(spec.Color?.Primary),
    urlAnuncio: listingUrl || '',
    historicoDocumentado: mapHistorico(spec.VehicleAttributes),
    sinaisRisco,
    dadosAnuncio: buildDadosAnuncio(apiResponse, listingUrl),
  };
}
