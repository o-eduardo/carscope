import { ArrowUpDown, Building2, Heart, MapPin, MessageCircleOff, Sparkles } from 'lucide-react';
import { GARAGE_SORT_OPTIONS } from '../utils/garageSort';

export default function GarageSortBar({
  sortBy,
  onChange,
  totalCount,
  ratedCount,
  inativosCount = 0,
  favoritosCount = 0,
  lojaCount = 0,
  novosCount = 0,
  fantasmaCount = 0,
  visitaDemotadosCount = 0,
  showOnlyFavorites = false,
  onToggleFavoritesFilter,
  showOnlyLoja = false,
  onToggleLojaFilter,
  showOnlyNovos = false,
  onToggleNovosFilter,
  hideSemResposta = false,
  onToggleHideSemResposta,
  hideVisitaDemotados = false,
  onToggleHideVisitaDemotados,
}) {
  const pendingCount = totalCount - ratedCount;

  return (
    <div className="card flex flex-col gap-3 py-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 shrink-0">
            <ArrowUpDown size={16} className="text-zinc-500 dark:text-zinc-400" />
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {totalCount} {totalCount === 1 ? 'veículo' : 'veículos'}
            {ratedCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {ratedCount} com rating
              </>
            )}
            {pendingCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {pendingCount} aguardando simulação
              </>
            )}
            {novosCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {novosCount} {novosCount === 1 ? 'novo' : 'novos'}
              </>
            )}
            {lojaCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {lojaCount} {lojaCount === 1 ? 'loja' : 'lojas'}
              </>
            )}
            {favoritosCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {favoritosCount} {favoritosCount === 1 ? 'favorito' : 'favoritos'}
              </>
            )}
            {visitaDemotadosCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {visitaDemotadosCount}{' '}
                {visitaDemotadosCount === 1 ? 'rebaixado na visita' : 'rebaixados na visita'}
              </>
            )}
            {inativosCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-300 dark:text-zinc-600">·</span>
                {inativosCount} {inativosCount === 1 ? 'vendido/indisponível' : 'vendidos/indisponíveis'}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {novosCount > 0 && (
            <button
              type="button"
              onClick={onToggleNovosFilter}
              className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-colors ${
                showOnlyNovos
                  ? 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800'
                  : 'text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:border-violet-300 dark:hover:border-violet-700'
              }`}
              aria-pressed={showOnlyNovos}
            >
              <Sparkles size={12} />
              Novos da varredura
            </button>
          )}
          {lojaCount > 0 && (
            <button
              type="button"
              onClick={onToggleLojaFilter}
              className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-colors ${
                showOnlyLoja
                  ? 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800'
                  : 'text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:border-sky-300 dark:hover:border-sky-700'
              }`}
              aria-pressed={showOnlyLoja}
            >
              <Building2 size={12} />
              Só loja
            </button>
          )}
          {fantasmaCount > 0 && (
            <button
              type="button"
              onClick={onToggleHideSemResposta}
              className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-colors ${
                hideSemResposta
                  ? 'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                  : 'text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:border-amber-300 dark:hover:border-amber-700'
              }`}
              aria-pressed={hideSemResposta}
              title="Esconde vendedores sem resposta ou contato fechado"
            >
              <MessageCircleOff size={12} />
              Esconder fantasmas
            </button>
          )}
          {visitaDemotadosCount > 0 && (
            <button
              type="button"
              onClick={onToggleHideVisitaDemotados}
              className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-colors ${
                hideVisitaDemotados
                  ? 'text-orange-800 dark:text-orange-200 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800'
                  : 'text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:border-orange-300 dark:hover:border-orange-700'
              }`}
              aria-pressed={hideVisitaDemotados}
              title="Esconde carros rebaixados ou congelados no check-in pós-visita"
            >
              <MapPin size={12} />
              Esconder rebaixados
            </button>
          )}
          {favoritosCount > 0 && (
            <button
              type="button"
              onClick={onToggleFavoritesFilter}
              className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-colors ${
                showOnlyFavorites
                  ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
                  : 'text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:border-rose-300 dark:hover:border-rose-700'
              }`}
              aria-pressed={showOnlyFavorites}
            >
              <Heart size={12} className={showOnlyFavorites ? 'fill-current' : ''} />
              Só favoritos
            </button>
          )}
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Ordenar por
          </label>
          <select
            className="select-field text-sm py-1.5 max-w-[200px]"
            value={sortBy}
            onChange={(e) => onChange(e.target.value)}
          >
            {GARAGE_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
