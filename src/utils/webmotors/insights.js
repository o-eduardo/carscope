import {
  calcDiasNoAr,
  classifyTempoNoAr,
  classifyFipe,
  classifyFotos,
  classifyDescricao,
  isPrecoSuspeito,
  formatTempoNoAr,
  TEMPO_NO_AR_LABELS,
  FIPE_LABELS,
  FOTOS_LABELS,
  DESCRICAO_LABELS,
} from './listingQuality.js';

function formatCurrency(value) {
  const n = Number(value);
  if (!n) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

function fipeDeltaPercent(fipePercent) {
  if (fipePercent == null) return null;
  return fipePercent - 100;
}

/**
 * @param {import('../../storage/defaults.js').EMPTY_VEICULO['dadosAnuncio']} dadosAnuncio
 * @param {number} [now]
 */
export function computeListingInsights(dadosAnuncio, now = Date.now()) {
  if (!dadosAnuncio) return null;

  const raw = dadosAnuncio.raw || {};
  const spec = raw.Specification || {};
  const seller = raw.Seller || {};

  const diasNoAr = dadosAnuncio.createdDate
    ? calcDiasNoAr(dadosAnuncio.createdDate, now)
    : dadosAnuncio.diasNoAr;

  const qualidade = dadosAnuncio.qualidade || {
    tempoNoAr: classifyTempoNoAr(diasNoAr),
    fotos: classifyFotos(dadosAnuncio.qtdeFotos ?? 0),
    descricao: classifyDescricao(Boolean(dadosAnuncio.temDescricao)),
    fipe: classifyFipe(dadosAnuncio.fipePercent, dadosAnuncio.fipe),
  };

  const deltaPct = fipeDeltaPercent(dadosAnuncio.fipePercent);
  const optionals = Array.isArray(spec.Optionals)
    ? spec.Optionals.map((o) => o?.Name).filter(Boolean)
    : [];
  const hotDeals = Array.isArray(raw.HotDeal)
    ? raw.HotDeal.map((h) => h?.Value).filter(Boolean)
    : [];
  const attributes = Array.isArray(spec.VehicleAttributes)
    ? spec.VehicleAttributes.map((a) => a?.Name).filter(Boolean)
    : [];

  const alertas = [];
  const tempoLabel = formatTempoNoAr(diasNoAr);
  if (qualidade.tempoNoAr === 'alerta') {
    alertas.push(`Anúncio publicado há ${tempoLabel} — pode indicar dificuldade de venda ou preço fora do mercado.`);
  } else if (qualidade.tempoNoAr === 'atencao') {
    alertas.push(`Anúncio há ${tempoLabel} no ar — vale investigar por que ainda não vendeu.`);
  }
  if (qualidade.fotos === 'muito_poucas') {
    alertas.push(`Apenas ${dadosAnuncio.qtdeFotos} foto(s) — anúncio com pouca transparência visual.`);
  }
  if (qualidade.descricao === 'ausente') {
    alertas.push('Anúncio sem descrição detalhada — bons vendedores costumam descrever revisões e estado do carro.');
  }
  if (qualidade.fipe === 'acima' && deltaPct != null) {
    alertas.push(`Preço ${deltaPct}% acima da FIPE — margem para negociar.`);
  }

  const precoSuspeito = isPrecoSuspeito(dadosAnuncio.fipePercent);
  if (precoSuspeito) {
    const abaixoPct = Math.round(100 - Number(dadosAnuncio.fipePercent));
    alertas.push(
      `Preço ~${abaixoPct}% abaixo da FIPE — muito abaixo do mercado. Bom demais para ser verdade costuma esconder algo: investigue origem (sinistro, leilão, débitos, documentação) antes de avançar.`
    );
  }

  const revisoes = dadosAnuncio.revisoes || {
    agendaDoCarro: false,
    concessionaria: false,
  };
  const historicoDerivado = dadosAnuncio.historicoDerivado || null;

  if (revisoes.agendaDoCarro && !revisoes.concessionaria) {
    alertas.push(
      'Anúncio alega revisões pela agenda do carro, mas não na concessionária — confirme NFs e carimbos antes de fechar.'
    );
  }

  const HISTORICO_LABELS = {
    completo: 'Revisões completas',
    parcial: 'Revisões parciais',
    vistoria: 'Laudo apenas',
    nenhum: 'Sem documentação',
  };

  return {
    precoAnunciado: dadosAnuncio.precoAnunciado,
    fipe: dadosAnuncio.fipe,
    fipePercent: dadosAnuncio.fipePercent,
    fipeDeltaReais: dadosAnuncio.fipeDeltaReais,
    fipeDeltaPercent: deltaPct,
    precoSuspeito,
    diasNoAr,
    tempoNoArFormatted: tempoLabel,
    createdDate: dadosAnuncio.createdDate,
    createdDateFormatted: formatDate(dadosAnuncio.createdDate),
    qtdeFotos: dadosAnuncio.qtdeFotos ?? 0,
    temDescricao: Boolean(dadosAnuncio.temDescricao),
    qualidade,
    labels: {
      tempoNoAr: TEMPO_NO_AR_LABELS[qualidade.tempoNoAr] || '—',
      fipe: FIPE_LABELS[qualidade.fipe] || '—',
      fotos: FOTOS_LABELS[qualidade.fotos] || '—',
      descricao: DESCRICAO_LABELS[qualidade.descricao] || '—',
    },
    formatted: {
      precoAnunciado: formatCurrency(dadosAnuncio.precoAnunciado),
      fipe: formatCurrency(dadosAnuncio.fipe),
      fipeDeltaReais: formatCurrency(dadosAnuncio.fipeDeltaReais),
    },
    versao: spec.Version?.Value || '',
    combustivel: spec.Fuel || '',
    placaFinal: spec.FinalPlate || '',
    portas: spec.NumberPorts || '',
    vendedor: {
      nome: seller.FantasyName || '',
      cidade: seller.City || '',
      estado: seller.State || '',
      tipo: seller.AdType?.Value || '',
    },
    optionals,
    hotDeals,
    attributes,
    revisoes,
    historicoDerivado,
    historicoDerivadoLabel: historicoDerivado ? HISTORICO_LABELS[historicoDerivado] : null,
    alertas,
    listingUrl: dadosAnuncio.listingUrl || raw.urlAnuncio || null,
  };
}
