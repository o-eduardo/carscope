import { useState } from 'react';
import { X, AlertTriangle, Ban, Car, Sparkles, TrendingUp, TrendingDown, Minus, Lightbulb, ExternalLink, FileSearch } from 'lucide-react';
import { useApp } from '../context/AppContext';
import RatingBadge from './RatingBadge';
import { computeDicaHistorico } from '../utils/ratingInsights';
import { getBancoLabel } from '../constants/bancos';
import ListingInsightsPreview from './ListingInsightsPreview';
import PenteFinoModal from './PenteFinoModal';
import { canGeneratePenteFino } from '../utils/penteFino';

function formatPercent(value) {
  return `${(value * 100).toFixed(0)}%`;
}

function PilarRow({ pilar }) {
  const statusConfig = {
    forte: {
      icon: <TrendingUp size={14} />,
      cls: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
      label: 'Forte',
    },
    neutro: {
      icon: <Minus size={14} />,
      cls: 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
      label: 'Neutro',
    },
    fraco: {
      icon: <TrendingDown size={14} />,
      cls: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
      label: 'Fraco',
    },
  };

  const cfg = statusConfig[pilar.status] ?? statusConfig.neutro;

  // "origem" é um ajuste fora dos 8 pilares ponderados (ex.: leilão de
  // financeira) — não tem "pontos de 0-100" nem peso, só uma contribuição
  // fixa em pontos. Exibido sem barra de progresso para não sugerir que é
  // um pilar mecânico comparável aos demais.
  const isAjuste = pilar.peso == null;
  const barWidth = isAjuste ? 0 : Math.round((pilar.pontos / 100) * 100);

  return (
    <div className="py-3 border-b border-zinc-100 dark:border-zinc-800 last:border-0">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">
            {pilar.label}
          </span>
          {!isAjuste && (
            <span className="text-xs text-zinc-400 dark:text-zinc-500 shrink-0">
              {formatPercent(pilar.peso)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300">
            {isAjuste ? `${pilar.contribuicao > 0 ? '+' : ''}${pilar.contribuicao} pts` : `${pilar.pontos} pts`}
          </span>
          <span className={`inline-flex items-center gap-1 text-[10px] font-medium border rounded-full px-1.5 py-0.5 ${cfg.cls}`}>
            {cfg.icon}
            {cfg.label}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      {!isAjuste && (
        <div className="w-full h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden mb-1">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pilar.status === 'forte' ? 'bg-emerald-500' :
              pilar.status === 'fraco' ? 'bg-rose-500' :
              'bg-zinc-400 dark:bg-zinc-500'
            }`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
      )}

      <p className="text-xs text-zinc-500 dark:text-zinc-400">{pilar.interpretacao}</p>
    </div>
  );
}

export default function VehicleRatingModal({ veiculo, onClose }) {
  const { scenarios } = useApp();
  const [showPenteFino, setShowPenteFino] = useState(false);
  const rating = veiculo.rating;

  // Find the scenario used for this rating
  const cenario = rating?.cenarioId
    ? scenarios.find((s) => s.id === rating.cenarioId)
    : null;

  const dicaHistorico = computeDicaHistorico(rating, veiculo);

  const vehicleName = [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40">
              <Car size={18} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">
                Raio-X do Rating
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[220px]">
                {vehicleName || 'Veículo'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Qualidade do anúncio — sempre visível se importado */}
          {veiculo.dadosAnuncio && (
            <div>
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
                Qualidade do Anúncio
              </h3>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-4 bg-zinc-50/50 dark:bg-zinc-800/30">
                <ListingInsightsPreview dadosAnuncio={veiculo.dadosAnuncio} mode="expanded" />
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  {veiculo.urlAnuncio && (
                    <a
                      href={veiculo.urlAnuncio}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <ExternalLink size={12} />
                      Abrir anúncio na Webmotors
                    </a>
                  )}
                  {canGeneratePenteFino(veiculo) && (
                    <button
                      type="button"
                      onClick={() => setShowPenteFino(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                    >
                      <FileSearch size={12} />
                      Gerar pente fino
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {!veiculo.dadosAnuncio && canGeneratePenteFino(veiculo) && (
            <button
              type="button"
              onClick={() => setShowPenteFino(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
            >
              <FileSearch size={12} />
              Gerar pente fino
            </button>
          )}

          {rating?.elegivel === false ? (
            /* Não elegível — leilão de sinistro/seguradora ou repasse */
            <div className="flex flex-col items-center justify-center py-10 text-center gap-4">
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30">
                <Ban size={28} className="text-rose-500 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="font-semibold text-rose-700 dark:text-rose-400 mb-1">
                  Veículo não elegível para rating
                </h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-xs">
                  {rating.motivo}
                </p>
              </div>
            </div>
          ) : rating ? (
            <>
              {/* Score + cenário de referência */}
              <div className="flex items-center gap-6 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
                <RatingBadge rating={rating} size="lg" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-0.5">Pontuação final</p>
                  <p className="text-3xl font-black text-zinc-900 dark:text-zinc-50">{rating.score}<span className="text-sm font-normal text-zinc-400 ml-1">/ 100</span></p>
                  {cenario && (
                    <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 space-y-0.5">
                      <p>
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">Melhor cenário:</span>{' '}
                        {cenario.nome || (cenario.banco ? getBancoLabel(cenario.banco) : 'Cenário')}
                      </p>
                      {cenario.taxaMensal && (
                        <p>
                          Taxa: {(cenario.taxaMensal * 100).toFixed(2)}% a.m.
                          {cenario.cetEstimado ? ` · CET: ${(cenario.cetEstimado * 100).toFixed(2)}% a.m.` : ''}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Pilares */}
              <div>
                <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-1">
                  Pontos fortes e fracos
                </h3>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
                  {rating.pilares.map((pilar) => (
                    <div key={pilar.chave} className="px-4">
                      <PilarRow pilar={pilar} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Dica de histórico */}
              {dicaHistorico && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-900/10 px-4 py-3 flex items-start gap-3">
                  <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 shrink-0 mt-0.5">
                    <Lightbulb size={15} className="text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">
                      Solicite o histórico de revisões ao vendedor
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                      Com o histórico de manutenção documentado, a pontuação deste veículo subiria para aproximadamente{' '}
                      <strong>{dicaHistorico.scoreComHistorico} pts</strong>, alcançando o{' '}
                      <strong>Rating {dicaHistorico.letraAlvo}</strong>. Vale a pena investigar — pode ser uma oportunidade viável com uma classificação bem melhor.
                    </p>
                  </div>
                </div>
              )}

              {/* Alertas automáticos */}
              {rating.alertas.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                    Alertas
                  </h3>
                  {rating.alertas.map((alerta, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300"
                    >
                      <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                      <span>{alerta}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* Pending state */
            <div className="flex flex-col items-center justify-center py-12 text-center gap-4">
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                <Sparkles size={28} className="text-zinc-400 dark:text-zinc-500" />
              </div>
              <div>
                <h3 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Rating ainda não calculado
                </h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-xs">
                  Crie uma simulação de financiamento na aba{' '}
                  <strong>Cenários</strong> para este veículo. O rating será calculado automaticamente com a melhor condição encontrada.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <button onClick={onClose} className="btn-secondary">
            Fechar
          </button>
        </div>
      </div>

      {showPenteFino && (
        <PenteFinoModal
          veiculo={veiculo}
          onClose={() => setShowPenteFino(false)}
        />
      )}
    </div>
  );
}
