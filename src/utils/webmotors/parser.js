const WEBMOTORS_HOST = 'webmotors.com.br';

/**
 * @param {string} url
 * @returns {{ ok: true, slug: string, uniqueId: number, listingUrl: string } | { ok: false, error: string }}
 */
export function parseWebmotorsUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Informe o link do anúncio.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Link inválido.' };
  }

  if (!parsed.hostname.includes(WEBMOTORS_HOST)) {
    return { ok: false, error: 'Use um link da Webmotors (webmotors.com.br).' };
  }

  const pathParts = parsed.pathname.split('/').filter(Boolean);
  const comprarIndex = pathParts.indexOf('comprar');

  if (comprarIndex === -1 || comprarIndex >= pathParts.length - 1) {
    return {
      ok: false,
      error: 'Link não reconhecido. Use a URL da página do anúncio (/comprar/...).',
    };
  }

  const slugParts = pathParts.slice(comprarIndex + 1);
  const lastPart = slugParts[slugParts.length - 1];

  if (!/^\d+$/.test(lastPart)) {
    return { ok: false, error: 'Não foi possível identificar o ID do anúncio no link.' };
  }

  const uniqueId = Number(lastPart);
  const slug = slugParts.join('/');

  return {
    ok: true,
    slug,
    uniqueId,
    listingUrl: trimmed.split('?')[0],
  };
}
