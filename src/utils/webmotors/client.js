import { mapWebmotorsToVeiculo } from './mapper.js';

function isPerimeterXBlock(data) {
  return Boolean(data && typeof data === 'object' && 'appId' in data && !('UniqueId' in data));
}

/**
 * @param {string} slug
 */
export async function fetchWebmotorsDetail(slug) {
  const url = `/api/webmotors/${slug}?pandora=false`;

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Não foi possível conectar. Rode com npm run dev para usar o proxy local.');
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Anúncio não encontrado ou removido.');
    }
    throw new Error(`Erro ao buscar anúncio (${response.status}). Tente colar o JSON manualmente.`);
  }

  const data = await response.json();

  if (isPerimeterXBlock(data)) {
    throw new Error(
      'A Webmotors bloqueou a requisição. Abra o anúncio no navegador, copie o JSON da API no DevTools e use o fallback abaixo.'
    );
  }

  if (!data?.UniqueId) {
    throw new Error('Resposta inválida da Webmotors. Tente colar o JSON manualmente.');
  }

  return data;
}

/**
 * @param {unknown} json
 * @param {string} [listingUrl]
 */
export function parseWebmotorsJson(json, listingUrl) {
  let data = json;
  if (typeof json === 'string') {
    try {
      data = JSON.parse(json);
    } catch {
      throw new Error('JSON inválido. Cole a resposta completa da API de detalhes.');
    }
  }

  if (isPerimeterXBlock(data)) {
    throw new Error('JSON parece ser um bloqueio de bot, não os dados do anúncio.');
  }

  if (!data?.UniqueId) {
    throw new Error('JSON não contém dados de anúncio (UniqueId ausente).');
  }

  return mapWebmotorsToVeiculo(data, listingUrl);
}
