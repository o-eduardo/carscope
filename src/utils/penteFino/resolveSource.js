import { buildDadosAnuncio } from '../webmotors/mapper.js';
import { fetchWebmotorsDetail } from '../webmotors/client.js';
import { parseWebmotorsUrl } from '../webmotors/parser.js';

/**
 * @param {Record<string, unknown>} veiculo
 * @returns {string|null}
 */
export function getVeiculoListingUrl(veiculo) {
  return veiculo?.urlAnuncio || veiculo?.dadosAnuncio?.listingUrl || null;
}

/**
 * Resolve o melhor payload para o pente fino.
 * Preferência: raw já salvo → fetch live do detalhe (quando há URL) → só garagem.
 *
 * @param {Record<string, unknown>} veiculo
 * @param {{
 *   forceRefresh?: boolean,
 *   rawOverride?: Record<string, unknown>|null,
 *   fetchDetail?: typeof fetchWebmotorsDetail,
 * }} [options]
 */
export async function resolvePenteFinoSource(veiculo, options = {}) {
  const fetchDetail = options.fetchDetail || fetchWebmotorsDetail;
  const listingUrl = getVeiculoListingUrl(veiculo);

  if (options.rawOverride && typeof options.rawOverride === 'object') {
    const built = buildDadosAnuncio(options.rawOverride, listingUrl || undefined);
    return {
      raw: options.rawOverride,
      sourceNote: `JSON colado manualmente (UniqueId ${options.rawOverride.UniqueId ?? '—'})`,
      dadosAnuncioPatch: mergeDadosAnuncio(veiculo.dadosAnuncio, built),
      fetched: false,
      listingUrl,
    };
  }

  const existingRaw = veiculo?.dadosAnuncio?.raw;
  if (existingRaw && typeof existingRaw === 'object' && !options.forceRefresh) {
    return {
      raw: existingRaw,
      sourceNote: `dadosAnuncio.raw já salvo na garagem (fonte: ${veiculo.dadosAnuncio?.fonte || 'webmotors'}; UniqueId ${existingRaw.UniqueId ?? veiculo.dadosAnuncio?.uniqueId ?? '—'})`,
      dadosAnuncioPatch: null,
      fetched: false,
      listingUrl,
    };
  }

  if (listingUrl) {
    const parsed = parseWebmotorsUrl(listingUrl);
    if (!parsed.ok) {
      return {
        raw: existingRaw || null,
        sourceNote: existingRaw
          ? 'raw salvo (URL do anúncio inválida para refresh)'
          : `URL inválida: ${parsed.error}`,
        dadosAnuncioPatch: null,
        fetched: false,
        listingUrl,
        warning: parsed.error,
      };
    }

    try {
      const data = await fetchDetail(parsed.slug);
      const built = buildDadosAnuncio(data, parsed.listingUrl);
      return {
        raw: data,
        sourceNote: options.forceRefresh
          ? `detalhe Webmotors atualizado via API (UniqueId ${data.UniqueId})`
          : `detalhe Webmotors via API (UniqueId ${data.UniqueId}) — raw não estava na garagem`,
        dadosAnuncioPatch: mergeDadosAnuncio(veiculo.dadosAnuncio, built),
        fetched: true,
        listingUrl: parsed.listingUrl,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao buscar detalhe.';
      return {
        raw: existingRaw || null,
        sourceNote: existingRaw
          ? `raw salvo na garagem (refresh falhou: ${message})`
          : `garagem sem raw — fetch falhou: ${message}`,
        dadosAnuncioPatch: null,
        fetched: false,
        listingUrl,
        warning: message,
        fetchError: message,
      };
    }
  }

  return {
    raw: existingRaw || null,
    sourceNote: existingRaw
      ? 'dadosAnuncio.raw na garagem'
      : veiculo?.dadosAnuncio
        ? `somente resumo da garagem (fonte: ${veiculo.dadosAnuncio.fonte || 'desconhecida'}; sem URL para fetch)`
        : 'somente campos manuais da garagem (sem anúncio vinculado)',
    dadosAnuncioPatch: null,
    fetched: false,
    listingUrl: null,
  };
}

/**
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {ReturnType<typeof buildDadosAnuncio>} built
 */
function mergeDadosAnuncio(existing, built) {
  const prev = existing && typeof existing === 'object' ? existing : {};
  return {
    ...prev,
    ...built,
    fonte: prev.fonte && prev.fonte !== 'webmotors' ? prev.fonte : built.fonte,
    goodDeal: built.goodDeal ?? prev.goodDeal,
    listingUrl: built.listingUrl || prev.listingUrl || null,
    raw: built.raw,
  };
}
