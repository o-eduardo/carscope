import { Lightbulb, Shield, Wrench } from 'lucide-react';
import { formatCurrency, formatPercent } from '../utils/formatters';
import { getOperationalInsightBullets } from '../utils/ratingInsights';

export function HistoricoTipCard({ dicaHistorico }) {
  if (!dicaHistorico) return null;

  return (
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
  );
}

export default function OperationalCostInsightCard({
  breakdown,
  rating,
  custosFixosInsuficientes = false,
}) {
  if (!breakdown) return null;

  const bullets = getOperationalInsightBullets(rating, breakdown);
  const showHistoricoBullet = bullets.some((b) => b.includes('histórico'));

  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-900/10 px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 shrink-0 mt-0.5 flex items-center gap-0.5">
          <Shield size={14} className="text-amber-600 dark:text-amber-400" />
          <Wrench size={14} className="text-amber-600 dark:text-amber-400" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">
            {custosFixosInsuficientes
              ? 'Custos operacionais acima do orçamento'
              : 'Custos operacionais pesam neste cenário'}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed mb-2">
            {custosFixosInsuficientes ? (
              <>
                Seguro, IPVA, combustível e manutenção somam{' '}
                <strong>{formatCurrency(breakdown.operacional)}/mês</strong> — já comprometem a meta de lazer
                antes da parcela. Aumentar a entrada <strong>não resolve</strong>; avalie um veículo com menor custo operacional.
              </>
            ) : (
              <>
                Seguro + manutenção somam{' '}
                <strong>{formatCurrency(breakdown.seguroManutencao)}/mês</strong> (
                <strong>{formatPercent(breakdown.seguroManutencaoPct)}</strong> do custo total).
                Em veículos mais antigos isso é comum — a parcela sozinha não conta a história.
              </>
            )}
          </p>
          <ul className="space-y-1">
            {bullets.map((bullet) => (
              <li key={bullet} className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
                <span className="text-amber-500 mt-0.5">•</span>
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
          {showHistoricoBullet && (
            <p className="text-[10px] text-amber-600/80 dark:text-amber-500/80 mt-2">
              Dica de histórico detalhada disponível no Raio-X abaixo.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
