import { parseAnoCarro } from './calculations.js';
import { getVisitaPrioridadeRank, isVisitaDemotada } from './vehicleVisita.js';

export const DEFAULT_GARAGE_SORT = 'rating';

export const GARAGE_SORT_OPTIONS = [
  { value: 'rating', label: 'Melhor rating' },
  { value: 'preco_asc', label: 'Menor preço' },
  { value: 'ano_desc', label: 'Ano mais recente' },
  { value: 'km_asc', label: 'Menor quilometragem' },
  { value: 'cadastro', label: 'Ordem de cadastro' },
];

const RATING_ORDER = { A: 4, B: 3, C: 2, D: 1 };

/** Veículo sem status (legado) ou status 'ativo' é considerado ativo. */
export function isVeiculoAtivo(veiculo) {
  return !veiculo?.status || veiculo.status === 'ativo';
}

export function isVeiculoFavorito(veiculo) {
  return Boolean(veiculo?.favorito);
}

function getPreco(veiculo) {
  return Number(veiculo?.valorVeiculo) || 0;
}

function getKm(veiculo) {
  const km = Number(veiculo?.kmAtual) || 0;
  return km > 0 ? km : Infinity;
}

function getRatingSortKey(veiculo) {
  if (!veiculo?.rating?.letra) return { hasRating: false, letter: 0, score: 0 };
  return {
    hasRating: true,
    letter: RATING_ORDER[veiculo.rating.letra] ?? 0,
    score: Number(veiculo.rating.score) || 0,
  };
}

function compareByIndex(a, b) {
  return a.originalIndex - b.originalIndex;
}

function compareByFavoritadoEm(a, b) {
  const ta = Number(a.veiculo?.favoritadoEm) || 0;
  const tb = Number(b.veiculo?.favoritadoEm) || 0;
  if (tb !== ta) return tb - ta;
  return compareByIndex(a, b);
}

function compareByRating(a, b) {
  const ra = getRatingSortKey(a.veiculo);
  const rb = getRatingSortKey(b.veiculo);

  if (ra.hasRating !== rb.hasRating) return ra.hasRating ? -1 : 1;
  if (!ra.hasRating) return compareByIndex(a, b);

  if (rb.letter !== ra.letter) return rb.letter - ra.letter;
  if (rb.score !== ra.score) return rb.score - ra.score;
  return compareByIndex(a, b);
}

function compareByPreco(a, b) {
  const pa = getPreco(a.veiculo);
  const pb = getPreco(b.veiculo);
  if (pa !== pb) return pa - pb;

  const ra = getRatingSortKey(a.veiculo);
  const rb = getRatingSortKey(b.veiculo);
  if (ra.hasRating !== rb.hasRating) return ra.hasRating ? -1 : 1;
  if (ra.hasRating && rb.letter !== ra.letter) return rb.letter - ra.letter;
  return compareByIndex(a, b);
}

function compareByAno(a, b) {
  const aa = parseAnoCarro(a.veiculo?.ano);
  const ab = parseAnoCarro(b.veiculo?.ano);
  if (ab !== aa) return ab - aa;
  return compareByIndex(a, b);
}

function compareByKm(a, b) {
  const ka = getKm(a.veiculo);
  const kb = getKm(b.veiculo);
  if (ka !== kb) return ka - kb;
  return compareByIndex(a, b);
}

// Independente do critério escolhido, veículos inativos (vendidos/indisponíveis/desistidos)
// vão sempre para o final da lista — a garagem prioriza decisões em aberto.
function withInactiveLast(comparator) {
  return (a, b) => {
    const aAtivo = isVeiculoAtivo(a.veiculo);
    const bAtivo = isVeiculoAtivo(b.veiculo);
    if (aAtivo !== bAtivo) return aAtivo ? -1 : 1;
    return comparator(a, b);
  };
}

// Favoritos sobem ao topo (dentro do mesmo bloco ativo/inativo).
function withFavoritesFirst(comparator) {
  return (a, b) => {
    const aFav = isVeiculoFavorito(a.veiculo);
    const bFav = isVeiculoFavorito(b.veiculo);
    if (aFav !== bFav) return aFav ? -1 : 1;
    if (aFav && bFav) {
      const byDate = compareByFavoritadoEm(a, b);
      if (byDate !== 0) return byDate;
    }
    return comparator(a, b);
  };
}

function isFantasmaContato(veiculo) {
  const status = veiculo?.contato?.status;
  return status === 'sem_resposta' || status === 'fechado_contato';
}

// Sem resposta / contato fechado descem (rating alto não compete com quem responde).
function withFantasmaLast(comparator) {
  return (a, b) => {
    const aGhost = isFantasmaContato(a.veiculo);
    const bGhost = isFantasmaContato(b.veiculo);
    if (aGhost !== bGhost) return aGhost ? 1 : -1;
    return comparator(a, b);
  };
}

// Check-in pós-visita negativo (rebaixado/congelado) vai para o fim entre ativos —
// inclusive acima de favorito: a visita supera o like do anúncio.
function withVisitaDemotedLast(comparator) {
  return (a, b) => {
    const ra = getVisitaPrioridadeRank(a.veiculo);
    const rb = getVisitaPrioridadeRank(b.veiculo);
    if (ra !== rb) return ra - rb;
    return comparator(a, b);
  };
}

function wrapComparator(comparator) {
  return withInactiveLast(
    withVisitaDemotedLast(withFavoritesFirst(withFantasmaLast(comparator)))
  );
}

const COMPARATORS = {
  rating: wrapComparator(compareByRating),
  preco_asc: wrapComparator(compareByPreco),
  ano_desc: wrapComparator(compareByAno),
  km_asc: wrapComparator(compareByKm),
  cadastro: wrapComparator(compareByIndex),
};

export function countVeiculosComRating(veiculos) {
  return veiculos.filter((v) => v.rating?.letra).length;
}

export function countVeiculosInativos(veiculos) {
  return veiculos.filter((v) => !isVeiculoAtivo(v)).length;
}

export function countVeiculosFavoritos(veiculos) {
  return veiculos.filter((v) => isVeiculoFavorito(v)).length;
}

export function filterFavoritos(veiculos) {
  return veiculos.filter((v) => isVeiculoFavorito(v));
}

export function isVeiculoLoja(veiculo) {
  return veiculo?.tipoVendedor === 'loja';
}

export function countVeiculosLoja(veiculos) {
  return veiculos.filter((v) => isVeiculoLoja(v)).length;
}

export function filterLoja(veiculos) {
  return veiculos.filter((v) => isVeiculoLoja(v));
}

export function filterByIds(veiculos, ids) {
  const set = new Set(Array.isArray(ids) ? ids : []);
  if (set.size === 0) return [];
  return veiculos.filter((v) => set.has(v.id));
}

export function filterAcionaveisContato(veiculos) {
  return veiculos.filter((v) => {
    const status = v?.contato?.status;
    return status !== 'sem_resposta' && status !== 'fechado_contato';
  });
}

export function countSemRespostaOuFechado(veiculos) {
  return veiculos.filter((v) => {
    const status = v?.contato?.status;
    return status === 'sem_resposta' || status === 'fechado_contato';
  }).length;
}

export function countVeiculosVisitaDemotados(veiculos) {
  return veiculos.filter((v) => isVisitaDemotada(v)).length;
}

/** Mantém só veículos sem rebaixamento/congelamento pós-visita. */
export function filterSemVisitaDemotada(veiculos) {
  return veiculos.filter((v) => !isVisitaDemotada(v));
}

export function sortVeiculos(veiculos, sortBy = DEFAULT_GARAGE_SORT) {
  const comparator = COMPARATORS[sortBy] ?? COMPARATORS.rating;
  const indexed = veiculos.map((veiculo, originalIndex) => ({ veiculo, originalIndex }));
  return [...indexed].sort(comparator).map(({ veiculo }) => veiculo);
}
