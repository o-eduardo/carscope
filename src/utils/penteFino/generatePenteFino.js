import { VEHICLE_COLOR_OPTIONS } from '../../storage/defaults.js';
import { computeListingInsights } from '../webmotors/insights.js';

const CAMBIO_LABEL = { automatico: 'Automático', manual: 'Manual', cvt: 'CVT' };
const VENDEDOR_LABEL = { loja: 'Loja / Concessionária', pessoa_fisica: 'Pessoa Física' };
const COLOR_LABEL = Object.fromEntries(VEHICLE_COLOR_OPTIONS.map((o) => [o.value, o.label]));

/**
 * @param {unknown} value
 * @returns {string}
 */
function formatCurrency(value) {
  const n = Number(String(value ?? '').replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

/**
 * @param {unknown} km
 * @returns {string}
 */
function formatKm(km) {
  const n = Number(km);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return `${n.toLocaleString('pt-BR')} km`;
}

/**
 * @param {unknown} iso
 * @returns {string}
 */
function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

/**
 * @param {boolean|null|undefined} value
 * @returns {string}
 */
function yesNo(value) {
  if (value == null) return 'não veio no payload';
  return value ? 'sim' : 'não';
}

/**
 * @param {Record<string, unknown>|null|undefined} raw
 */
function photoUrlFromRaw(raw) {
  const photos = raw?.Media?.Photos;
  if (Array.isArray(photos) && photos[0]?.PhotoPath) {
    const path = String(photos[0].PhotoPath).replace(/\\/g, '/');
    if (path.startsWith('http')) return path;
    return `https://image.webmotors.com.br/_fotos/AnuncioUsados/gigante/${path}`;
  }
  if (raw?.PhotoPath) {
    const path = String(raw.PhotoPath).replace(/\\/g, '/');
    if (path.startsWith('http')) return path;
    return `https://image.webmotors.com.br/_fotos/AnuncioUsados/gigante/${path}`;
  }
  return null;
}

/**
 * @param {Record<string, unknown>} veiculo
 * @param {Record<string, unknown>|null|undefined} raw
 */
function resolveListingUrl(veiculo, raw) {
  return (
    veiculo.urlAnuncio ||
    veiculo.dadosAnuncio?.listingUrl ||
    raw?.ListingUrl ||
    null
  );
}

/**
 * @param {Record<string, unknown>} veiculo
 * @param {Record<string, unknown>|null|undefined} raw
 */
function resolveUniqueId(veiculo, raw) {
  return (
    raw?.UniqueId ??
    veiculo.dadosAnuncio?.uniqueId ??
    veiculo.id ??
    'sem-id'
  );
}

/**
 * @param {Record<string, unknown>} veiculo
 * @param {Record<string, unknown>|null|undefined} raw
 * @param {ReturnType<typeof computeListingInsights>|null} insights
 */
function buildResumoRows(veiculo, raw, insights) {
  const spec = raw?.Specification || {};
  const seller = raw?.Seller || {};
  const version =
    spec.Version?.Value ||
    insights?.versao ||
    '';
  const cor =
    spec.Color?.Primary ||
    COLOR_LABEL[veiculo.cor] ||
    veiculo.cor ||
    '—';
  const cambio =
    spec.Transmission ||
    CAMBIO_LABEL[veiculo.tipoCambio] ||
    '—';
  const bodyType = spec.BodyType || '—';
  const cidade = seller.City || insights?.vendedor?.cidade || '—';
  const estado = seller.State || insights?.vendedor?.estado || '';
  const local = [cidade, estado].filter(Boolean).join(' — ') || '—';
  const sellerName =
    seller.FantasyName ||
    insights?.vendedor?.nome ||
    '';
  const sellerType =
    seller.AdType?.Value ||
    VENDEDOR_LABEL[veiculo.tipoVendedor] ||
    veiculo.tipoVendedor ||
    '—';
  const sellerId = seller.Id ?? seller.SellerId ?? null;
  const fipePct =
    veiculo.dadosAnuncio?.fipePercent ??
    raw?.FipePercent ??
    insights?.fipePercent ??
    null;
  const preco =
    raw?.Prices?.Price ??
    veiculo.dadosAnuncio?.precoAnunciado ??
    veiculo.valorVeiculo;
  const km = spec.Odometer ?? veiculo.kmAtual;
  const anoFab = spec.YearFabrication || '';
  const anoMod = spec.YearModel || veiculo.ano || '';
  const anos =
    anoFab && anoMod
      ? `${anoFab} / ${anoMod}`
      : anoMod || anoFab || veiculo.ano || '—';
  const qtdeFotos =
    insights?.qtdeFotos ??
    veiculo.dadosAnuncio?.qtdeFotos ??
    (Array.isArray(raw?.Media?.Photos) ? raw.Media.Photos.length : null);
  const createdDate =
    veiculo.dadosAnuncio?.createdDate ||
    raw?.CreatedDate ||
    null;
  const diasNoAr = insights?.diasNoAr ?? veiculo.dadosAnuncio?.diasNoAr;
  const auction = spec.Auction;
  const goodDeal = raw?.GoodDeal ?? veiculo.dadosAnuncio?.goodDeal;
  const ports = spec.NumberPorts || insights?.portas || '—';
  const fuel = spec.Fuel || insights?.combustivel || '';
  const placa = spec.FinalPlate || insights?.placaFinal || '';

  /** @type {Array<[string, string]>} */
  const rows = [
    ['Marca / modelo', [veiculo.marca, veiculo.modelo].filter(Boolean).join(' ') || '—'],
    ['Versão', version || '—'],
    ['Ano fab/modelo', anos],
    ['Preço', formatCurrency(preco)],
    ['Km', formatKm(km)],
    ['Cor', String(cor)],
    ['Carroceria', String(bodyType)],
    ['Câmbio', String(cambio)],
  ];

  if (fuel) rows.push(['Combustível', String(fuel)]);
  if (placa) rows.push(['Final da placa', String(placa)]);

  rows.push(
    ['Cidade', local],
    [
      'Vendedor',
      sellerName
        ? `**${sellerType}** — ${sellerName}${sellerId != null ? ` (sellerId \`${sellerId}\`)` : ''}`
        : `**${sellerType}**${sellerId != null ? ` (sellerId \`${sellerId}\`)` : ''}`,
    ],
    ['Portas', String(ports)],
    [
      'FIPE %',
      fipePct != null
        ? `**${fipePct}%**${insights?.formatted?.fipe ? ` (FIPE ${insights.formatted.fipe})` : ''}`
        : 'não veio no payload',
    ],
    ['Good deal (WM)', yesNo(goodDeal == null ? null : Boolean(goodDeal))],
    ['Fotos', qtdeFotos != null ? String(qtdeFotos) : '—'],
    [
      'No ar desde (create)',
      createdDate
        ? `${createdDate}${diasNoAr != null ? ` (~**${diasNoAr} dias**)` : ''}`
        : '—',
    ],
    ['Favoritado (app)', yesNo(Boolean(veiculo.favorito))],
    ['Leilão (Auction)', auction == null ? 'não veio no payload' : auction ? '**sim**' : 'não'],
  );

  return rows;
}

/**
 * @param {Record<string, unknown>} veiculo
 * @param {Record<string, unknown>|null|undefined} raw
 * @param {ReturnType<typeof computeListingInsights>|null} insights
 * @returns {string[]}
 */
function buildChecklist(veiculo, raw, insights) {
  const items = [];
  const fipePct = veiculo.dadosAnuncio?.fipePercent ?? raw?.FipePercent ?? insights?.fipePercent;
  const auction = raw?.Specification?.Auction;
  const sinais = veiculo.sinaisRisco || {};
  const hunter = veiculo.hunter || {};
  const km = Number(raw?.Specification?.Odometer ?? veiculo.kmAtual) || null;
  const preco = Number(raw?.Prices?.Price ?? veiculo.valorVeiculo) || null;

  if (fipePct == null) {
    items.push('FIPE % atual (não veio no payload) — confirmar na Webmotors / tabela');
  } else if (insights?.precoSuspeito) {
    items.push(`Preço ~${Math.round(100 - Number(fipePct))}% abaixo da FIPE — investigar origem (sinistro, leilão, débitos)`);
  } else if (Number(fipePct) > 102) {
    items.push(`Preço ${Math.round(Number(fipePct) - 100)}% acima da FIPE — margem para negociar`);
  } else {
    items.push(`FIPE ${fipePct}% — dentro/perto da referência`);
  }

  if (auction || sinais.leilaoFinanceira) {
    items.push('Histórico de leilão financeiro — natureza, restrição, documentação');
  }
  if (sinais.leilaoSinistro) {
    items.push('Leilão de sinistro / seguradora declarado — bloquear ou exigir laudo estrutural');
  }
  if (sinais.repasse) {
    items.push('Indício de repasse / limpa pátio no anúncio — confirmar origem');
  }
  if (sinais.cautelarApontamentos) {
    items.push('Cautelar com apontamentos (check-in pós-visita) — rever severidade e fotos do laudo');
  }
  if (sinais.locadora) {
    items.push('Histórico de locadora / frota — confirmar manutenção e uso');
  }
  if (sinais.historicoOculto) {
    items.push('Anúncio omitiu cautelar/histórico — desconfiança no vendedor');
  }

  items.push('Laudo cautelar / sinistro / restrições');

  if (km != null) {
    items.push(`Km ${km.toLocaleString('pt-BR')} — conferir coerência com ano e perfil de uso`);
  }
  if (preco != null) {
    items.push(`Preço ${formatCurrency(preco)} vs teto/orçamento pessoal`);
  }

  const cambio = String(raw?.Specification?.Transmission || veiculo.tipoCambio || '');
  if (cambio) {
    items.push(`Câmbio (${cambio}) — confirmar tipo e histórico de manutenção`);
  }

  const revisoes = veiculo.dadosAnuncio?.revisoes || insights?.revisoes;
  if (revisoes?.concessionaria) {
    items.push('Revisões na concessionária declaradas — pedir NFs / carimbos');
  } else if (revisoes?.agendaDoCarro) {
    items.push('Revisões pela agenda do carro (não concessionária) — pedir comprovantes');
  } else {
    items.push('Histórico de revisões / concessionária (atributos vazios ou ausentes)');
  }

  if (Array.isArray(hunter.atencao) && hunter.atencao.length) {
    for (const note of hunter.atencao) {
      items.push(`Car Hunter atenção: ${note}`);
    }
  }
  if (Array.isArray(hunter.motivos) && hunter.motivos.length) {
    items.push(`Car Hunter motivos: ${hunter.motivos.join('; ')}`);
  }

  const sellerName = raw?.Seller?.FantasyName || insights?.vendedor?.nome;
  const sellerCity = raw?.Seller?.City || insights?.vendedor?.cidade;
  if (sellerName || sellerCity) {
    items.push(`Contato ${[sellerName, sellerCity].filter(Boolean).join(' — ')}`);
  } else {
    items.push('Contato do vendedor — confirmar WhatsApp / visita');
  }

  if (Array.isArray(insights?.alertas)) {
    for (const alerta of insights.alertas) {
      if (!items.some((i) => i.includes(alerta.slice(0, 40)))) {
        items.push(alerta);
      }
    }
  }

  return items;
}

/**
 * @param {Record<string, unknown>|null|undefined} raw
 * @param {Record<string, unknown>} veiculo
 */
function buildCompactPayload(raw, veiculo) {
  if (!raw || typeof raw !== 'object') {
    return {
      uniqueId: veiculo.dadosAnuncio?.uniqueId ?? null,
      listingUrl: veiculo.urlAnuncio || veiculo.dadosAnuncio?.listingUrl || null,
      marca: veiculo.marca,
      modelo: veiculo.modelo,
      ano: veiculo.ano,
      preco: veiculo.valorVeiculo,
      km: veiculo.kmAtual,
      fonte: veiculo.dadosAnuncio?.fonte || 'garagem',
      note: 'Payload detalhado ausente — gerado só com dados da garagem.',
    };
  }

  const spec = raw.Specification || {};
  const seller = raw.Seller || {};
  return {
    UniqueId: raw.UniqueId,
    FipePercent: raw.FipePercent ?? null,
    GoodDeal: raw.GoodDeal ?? null,
    CreatedDate: raw.CreatedDate ?? null,
    LongComment: raw.LongComment ?? null,
    Prices: raw.Prices || null,
    Specification: {
      Title: spec.Title,
      Make: spec.Make,
      Model: spec.Model,
      Version: spec.Version,
      YearFabrication: spec.YearFabrication,
      YearModel: spec.YearModel,
      Odometer: spec.Odometer,
      Transmission: spec.Transmission,
      NumberPorts: spec.NumberPorts,
      BodyType: spec.BodyType,
      Auction: spec.Auction,
      Armored: spec.Armored,
      Color: spec.Color,
      Fuel: spec.Fuel,
      FinalPlate: spec.FinalPlate,
      VehicleAttributes: spec.VehicleAttributes,
      Optionals: spec.Optionals,
      Evaluation: spec.Evaluation,
    },
    Seller: {
      Id: seller.Id,
      SellerType: seller.SellerType,
      City: seller.City,
      State: seller.State,
      AdType: seller.AdType,
      FantasyName: seller.FantasyName,
      DealerScore: seller.DealerScore,
      CarDelivery: seller.CarDelivery,
      TrocaComTroco: seller.TrocaComTroco,
      IsCtaWhatsApp: seller.IsCtaWhatsApp,
      AnswerQuickly: seller.AnswerQuickly,
      Localization: seller.Localization,
    },
    Media: {
      photoCount: Array.isArray(raw.Media?.Photos) ? raw.Media.Photos.length : null,
      PhotoPath: raw.PhotoPath || raw.Media?.Photos?.[0]?.PhotoPath || null,
    },
    HotDeal: raw.HotDeal || null,
    Channels: raw.Channels || null,
  };
}

/**
 * Gera o relatório pente fino (Markdown + JSON) a partir do veículo da garagem
 * e, quando disponível, do payload bruto da Webmotors.
 *
 * @param {Record<string, unknown>} veiculo
 * @param {{
 *   raw?: Record<string, unknown>|null,
 *   sourceNote?: string,
 *   generatedAt?: string|Date,
 * }} [options]
 */
export function generatePenteFino(veiculo, options = {}) {
  if (!veiculo || typeof veiculo !== 'object') {
    throw new Error('Veículo inválido para pente fino.');
  }

  const raw = options.raw !== undefined ? options.raw : veiculo.dadosAnuncio?.raw || null;
  const dadosAnuncio = veiculo.dadosAnuncio
    ? { ...veiculo.dadosAnuncio, raw: raw || veiculo.dadosAnuncio.raw || null }
    : raw
      ? { raw, listingUrl: veiculo.urlAnuncio || null }
      : null;

  const insights = dadosAnuncio ? computeListingInsights(dadosAnuncio) : null;
  const listingUrl = resolveListingUrl(veiculo, raw);
  const uniqueId = resolveUniqueId(veiculo, raw);
  const generatedAt = options.generatedAt
    ? new Date(options.generatedAt)
    : new Date();
  const generatedIso = generatedAt.toISOString();

  const titleParts = [veiculo.marca, veiculo.modelo].filter(Boolean);
  const version = raw?.Specification?.Version?.Value;
  if (version) titleParts.push(version);
  const title = titleParts.join(' ') || veiculo.nome || `Anúncio ${uniqueId}`;

  const sourceNote =
    options.sourceNote ||
    (raw
      ? `payload detalhe Webmotors (UniqueId ${raw.UniqueId ?? uniqueId})`
      : veiculo.dadosAnuncio
        ? `dados da garagem (fonte: ${veiculo.dadosAnuncio.fonte || 'desconhecida'}; raw ausente)`
        : 'somente campos manuais da garagem');

  const resumoRows = buildResumoRows(veiculo, raw, insights);
  const checklist = buildChecklist(veiculo, raw, insights);
  const attributes = insights?.attributes?.length
    ? insights.attributes
    : Array.isArray(raw?.Specification?.VehicleAttributes)
      ? raw.Specification.VehicleAttributes.map((a) => a?.Name).filter(Boolean)
      : [];
  const optionals = insights?.optionals?.length
    ? insights.optionals
    : Array.isArray(raw?.Specification?.Optionals)
      ? raw.Specification.Optionals.map((o) => o?.Name).filter(Boolean)
      : [];
  const hotDeals = insights?.hotDeals?.length
    ? insights.hotDeals
    : Array.isArray(raw?.HotDeal)
      ? raw.HotDeal.map((h) => h?.Value).filter(Boolean)
      : [];
  const longComment = String(raw?.LongComment || '').trim();
  const photoUrl = photoUrlFromRaw(raw);
  const compact = buildCompactPayload(raw, veiculo);
  const hunter = veiculo.hunter || null;

  const md = [];
  md.push(`# Pente fino — ${title} (${uniqueId})`);
  md.push('');
  if (listingUrl) {
    md.push(`**Link:** [abrir anúncio](${listingUrl})`);
  } else {
    md.push('**Link:** — (sem URL do anúncio)');
  }
  md.push('');
  md.push(`**Origem dos dados:** ${sourceNote}.`);
  md.push(`**Gerado em:** ${generatedIso}`);
  md.push('');

  if (hunter?.status || (Array.isArray(hunter?.lanes) && hunter.lanes.length)) {
    const laneTxt = Array.isArray(hunter.lanes) && hunter.lanes.length
      ? hunter.lanes.join(', ')
      : '—';
    md.push(
      `> **Nota Car Hunter:** status \`${hunter.status || '—'}\` · lanes: ${laneTxt}` +
        (hunter.ratingLetra ? ` · rating ${hunter.ratingLetra}` : '')
    );
    if (Array.isArray(hunter.atencao) && hunter.atencao.length) {
      md.push(`> Atenção: ${hunter.atencao.join('; ')}`);
    }
    md.push('');
  }

  md.push('---');
  md.push('');
  md.push('## Resumo');
  md.push('');
  md.push('| Campo | Valor |');
  md.push('|-------|-------|');
  for (const [campo, valor] of resumoRows) {
    md.push(`| ${campo} | ${String(valor).replace(/\|/g, '\\|')} |`);
  }
  md.push('');

  md.push('## Checklist pente fino');
  md.push('');
  for (const item of checklist) {
    md.push(`- [ ] ${item}`);
  }
  md.push('');

  if (longComment) {
    md.push('## Comentário do anúncio');
    md.push('');
    md.push(longComment);
    md.push('');
  }

  if (attributes.length) {
    md.push('## Atributos Webmotors');
    md.push('');
    for (const attr of attributes) md.push(`- ${attr}`);
    md.push('');
  }

  if (optionals.length) {
    md.push('## Opcionais');
    md.push('');
    for (const opt of optionals) md.push(`- ${opt}`);
    md.push('');
  }

  if (hotDeals.length) {
    md.push('## Hot deals / selos');
    md.push('');
    for (const deal of hotDeals) md.push(`- ${deal}`);
    md.push('');
  }

  if (photoUrl) {
    md.push('## Foto principal');
    md.push('');
    md.push(`![](${photoUrl})`);
    md.push('');
  }

  md.push('## Payload compacto');
  md.push('');
  md.push('```json');
  md.push(JSON.stringify(compact, null, 2));
  md.push('```');
  md.push('');
  md.push('---');
  md.push('');
  md.push('*Use este documento em outro agente para montar perguntas ao vendedor antes da visita.*');
  md.push('');
  md.push(`*Gerado em ${generatedIso}*`);

  const json = {
    generatedAt: generatedIso,
    source: sourceNote,
    listingUrl,
    uniqueId,
    vehicle: {
      id: veiculo.id ?? null,
      marca: veiculo.marca,
      modelo: veiculo.modelo,
      ano: veiculo.ano,
      kmAtual: veiculo.kmAtual,
      valorVeiculo: veiculo.valorVeiculo,
      valorFipe: veiculo.valorFipe,
      tipoCambio: veiculo.tipoCambio,
      tipoVendedor: veiculo.tipoVendedor,
      cor: veiculo.cor,
      favorito: Boolean(veiculo.favorito),
      historicoDocumentado: veiculo.historicoDocumentado,
      sinaisRisco: veiculo.sinaisRisco || null,
      hunter: hunter,
    },
    insights: insights
      ? {
          fipePercent: insights.fipePercent,
          diasNoAr: insights.diasNoAr,
          qtdeFotos: insights.qtdeFotos,
          alertas: insights.alertas,
          attributes: insights.attributes,
          optionals: insights.optionals,
          hotDeals: insights.hotDeals,
          revisoes: insights.revisoes,
          precoSuspeito: insights.precoSuspeito,
        }
      : null,
    checklist,
    compact,
    raw: raw || null,
  };

  const baseName = `pente-fino-${uniqueId}`;

  return {
    uniqueId,
    title,
    markdown: md.join('\n'),
    json,
    jsonText: `${JSON.stringify(json, null, 2)}\n`,
    checklist,
    filenameMd: `${baseName}.md`,
    filenameJson: `${baseName}.json`,
    hasRaw: Boolean(raw),
    listingUrl,
  };
}

/**
 * @param {Record<string, unknown>} veiculo
 * @returns {boolean}
 */
export function canGeneratePenteFino(veiculo) {
  if (!veiculo) return false;
  return Boolean(
    veiculo.urlAnuncio ||
      veiculo.dadosAnuncio ||
      veiculo.marca ||
      veiculo.modelo
  );
}
