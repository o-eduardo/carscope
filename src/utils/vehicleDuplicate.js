import { STATUS_VEICULO_OPTIONS } from '../storage/defaults.js';
import { parseWebmotorsUrl } from './webmotors/parser.js';

const STATUS_LABEL = Object.fromEntries(STATUS_VEICULO_OPTIONS.map((o) => [o.value, o.label]));

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function normalizeKm(value) {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * @param {string} url
 * @returns {string|null}
 */
export function normalizeAnuncioUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return null;

  const webmotors = parseWebmotorsUrl(trimmed);
  if (webmotors.ok) {
    return webmotors.listingUrl.toLowerCase();
  }

  try {
    const parsed = new URL(trimmed);
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${path}`;
  } catch {
    return trimmed.toLowerCase().split('?')[0].split('#')[0].replace(/\/+$/, '');
  }
}

/**
 * @param {Record<string, unknown>} veiculo
 * @returns {number|null}
 */
export function extractUniqueId(veiculo) {
  const fromDados = veiculo?.dadosAnuncio?.uniqueId;
  if (fromDados != null && fromDados !== '') {
    const n = Number(fromDados);
    if (Number.isFinite(n) && n > 0) return n;
  }

  const url = veiculo?.urlAnuncio || veiculo?.dadosAnuncio?.listingUrl;
  if (url) {
    const parsed = parseWebmotorsUrl(String(url));
    if (parsed.ok) return parsed.uniqueId;
  }

  return null;
}

/**
 * @param {Record<string, unknown>} veiculo
 * @returns {{ marca: string, modelo: string, ano: string, km: number|null }|null}
 */
export function normalizeVeiculoFingerprint(veiculo) {
  const marca = normalizeText(veiculo?.marca);
  const modelo = normalizeText(veiculo?.modelo);
  const ano = String(veiculo?.ano || '').trim();
  const km = normalizeKm(veiculo?.kmAtual);

  if (!marca || !modelo || !ano || km == null) return null;

  return { marca, modelo, ano, km };
}

function formatVeiculoLabel(veiculo) {
  const parts = [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean);
  const nome = parts.length > 0 ? parts.join(' ') : veiculo.nome || 'Veículo';
  const status = veiculo.status && veiculo.status !== 'ativo'
    ? STATUS_LABEL[veiculo.status] || veiculo.status
    : 'ativo';
  return `${nome} (${status})`;
}

/**
 * @param {Array<Record<string, unknown>>} veiculos
 * @param {Record<string, unknown>} candidate
 * @param {{ excludeId?: string }} [options]
 * @returns {{ veiculo: Record<string, unknown>, reason: 'uniqueId'|'url'|'fingerprint' }|null}
 */
export function findDuplicateVeiculo(veiculos, candidate, options = {}) {
  const { excludeId } = options;
  const others = (Array.isArray(veiculos) ? veiculos : []).filter(
    (v) => v?.id && v.id !== excludeId
  );

  const candidateUniqueId = extractUniqueId(candidate);
  if (candidateUniqueId != null) {
    const match = others.find((v) => extractUniqueId(v) === candidateUniqueId);
    if (match) return { veiculo: match, reason: 'uniqueId' };
  }

  const candidateUrl = normalizeAnuncioUrl(candidate?.urlAnuncio || candidate?.dadosAnuncio?.listingUrl);
  if (candidateUrl) {
    const match = others.find((v) => {
      const url = normalizeAnuncioUrl(v?.urlAnuncio || v?.dadosAnuncio?.listingUrl);
      return url && url === candidateUrl;
    });
    if (match) return { veiculo: match, reason: 'url' };
  }

  const candidateFp = normalizeVeiculoFingerprint(candidate);
  if (candidateFp) {
    const match = others.find((v) => {
      const fp = normalizeVeiculoFingerprint(v);
      if (!fp) return false;
      return (
        fp.marca === candidateFp.marca &&
        fp.modelo === candidateFp.modelo &&
        fp.ano === candidateFp.ano &&
        fp.km === candidateFp.km
      );
    });
    if (match) return { veiculo: match, reason: 'fingerprint' };
  }

  return null;
}

/**
 * @param {{ veiculo: Record<string, unknown>, reason: string }} match
 * @returns {string}
 */
export function getDuplicateMessage(match) {
  const label = formatVeiculoLabel(match.veiculo);

  if (match.reason === 'uniqueId' || match.reason === 'url') {
    return `Este anúncio já está na garagem: ${label}.`;
  }

  return `Veículo com mesma marca, modelo, ano e quilometragem já cadastrado: ${label}.`;
}
