import { useEffect } from 'react';
import {
  Target,
  Settings,
  PiggyBank,
  Sparkles,
  Lightbulb,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import DataBackup from './DataBackup';
import { formatCurrency } from '../utils/formatters';
import {
  calcMetasSugeridas,
  calcRendaLiquida,
  calcSaldoBase,
  META_LAZER_PCT,
} from '../utils/calculations';
import { meetsAporteGoal, DEFAULT_THRESHOLDS } from '../utils/healthClassifier';

function AporteReferenceCard({ budget, goals, onNavigateToBudget }) {
  const aporteAtual = Number(budget.aporteInvestimento) || 0;
  const metaAporte = goals.metaAporte;
  const metaAtingida = meetsAporteGoal(aporteAtual, metaAporte);

  return (
    <div className="p-4 rounded-xl border border-violet-100 dark:border-violet-900/40 bg-violet-50/30 dark:bg-violet-950/20">
      <label className="input-label flex items-center gap-1.5 text-violet-700 dark:text-violet-300">
        <PiggyBank size={14} />
        Meta de Aporte Mensal
      </label>
      <p className="text-xs text-violet-600/80 dark:text-violet-400/80 mb-3">
        Este valor é editado na aba <strong>Orçamento</strong>, junto com o valor que você realmente reserva todo mês.
      </p>

      <div className="flex items-center justify-between text-sm mb-2">
        <span className="text-zinc-500 dark:text-zinc-400">Valor atual</span>
        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{formatCurrency(aporteAtual)}</span>
      </div>
      <div className="flex items-center justify-between text-sm mb-3">
        <span className="text-zinc-500 dark:text-zinc-400">Meta mensal</span>
        <span className="font-mono font-semibold text-violet-700 dark:text-violet-300">
          {metaAporte ? formatCurrency(metaAporte) : '—'}
        </span>
      </div>

      {metaAtingida != null && (
        <div
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg mb-3 ${
            metaAtingida
              ? 'bg-emerald-100/80 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-amber-100/80 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
          }`}
        >
          {metaAtingida ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
          {metaAtingida
            ? 'Meta atingida'
            : `Faltam ${formatCurrency(Number(metaAporte) - aporteAtual)}/mês`}
        </div>
      )}

      <button
        type="button"
        onClick={onNavigateToBudget}
        className="inline-flex items-center gap-1.5 text-xs text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 transition-colors"
      >
        Editar na aba Orçamento
        <ArrowRight size={12} />
      </button>
    </div>
  );
}

function ThresholdRow({ label, colorClass, dotClass, value, onChange, rsExample }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="input-label flex items-center gap-1.5 mb-0">
          <span className={`inline-block w-2 h-2 rounded-full ${dotClass}`} />
          {label}
        </label>
        <span className="text-xs font-mono font-semibold text-zinc-600 dark:text-zinc-300">{value}%</span>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full h-2 rounded-full appearance-none cursor-pointer bg-zinc-200 dark:bg-zinc-700 ${colorClass}`}
      />
      <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
        {rsExample != null ? (
          <>Até <strong className="text-zinc-600 dark:text-zinc-300">{formatCurrency(rsExample)}/mês</strong> de custo de carro</>
        ) : (
          'Informe sua renda e despesas no Orçamento para ver o valor em R$'
        )}
      </p>
    </div>
  );
}

export default function GoalSetting() {
  const { budget, expenses, goals, setGoals, thresholds, setThresholds, setActiveTab } = useApp();

  const rendaLiquida = calcRendaLiquida(budget);
  const sugeridas = calcMetasSugeridas(budget);
  const hasRenda = rendaLiquida > 0;

  const saldoBase = calcSaldoBase(budget, expenses);
  const hasSaldoBase = saldoBase > 0;

  // Preenche sugestões automaticamente quando metas ainda estão vazias
  useEffect(() => {
    if (!hasRenda) return;
    if (goals.metaAporte || goals.metaLazer) return;

    setGoals((prev) => ({
      ...prev,
      metaAporte: String(sugeridas.metaAporte),
      metaLazer: String(sugeridas.metaLazer),
    }));
  }, [hasRenda, goals.metaAporte, goals.metaLazer, sugeridas.metaAporte, sugeridas.metaLazer, setGoals]);

  const aplicarSugestaoLazer = () => {
    if (!hasRenda) return;
    setGoals((g) => ({ ...g, metaLazer: String(sugeridas.metaLazer) }));
  };

  const rsFor = (pct) => (hasSaldoBase ? (saldoBase * pct) / 100 : null);

  const thresholdsSaoPadrao =
    thresholds.excellent === DEFAULT_THRESHOLDS.excellent &&
    thresholds.good === DEFAULT_THRESHOLDS.good &&
    thresholds.warning === DEFAULT_THRESHOLDS.warning;

  const restaurarLimitesPadrao = () => setThresholds(() => ({ ...DEFAULT_THRESHOLDS }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Goals */}
      <div className="card">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-900/30">
            <Target size={20} className="text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Assistente de Orçamento Saudável
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Metas inteligentes baseadas na sua renda — ajuste conforme seu padrão de vida
            </p>
          </div>
        </div>

        {hasRenda ? (
          <div className="mb-6 p-4 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-gradient-to-br from-blue-50/80 to-violet-50/50 dark:from-blue-950/30 dark:to-violet-950/20">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40 shrink-0">
                <Lightbulb size={18} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
                  Sugestão de lazer baseada na renda líquida de {formatCurrency(rendaLiquida)}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-3">
                  Qualidade de vida ({Math.round(META_LAZER_PCT * 100)}% da renda em lazer). Você pode editar livremente.
                </p>
                <div className="flex flex-wrap gap-3 text-sm">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-100/80 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300">
                    <Sparkles size={14} />
                    Lazer sugerido: <strong className="font-mono">{formatCurrency(sugeridas.metaLazer)}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={aplicarSugestaoLazer}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                >
                  <RotateCcw size={12} />
                  Restaurar sugestão da renda
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-6 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-sm text-zinc-500 dark:text-zinc-400">
            Informe seu salário líquido na aba <strong>Orçamento</strong> para receber sugestões automáticas de metas.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
          <AporteReferenceCard
            budget={budget}
            goals={goals}
            onNavigateToBudget={() => setActiveTab('budget')}
          />

          <div className="p-4 rounded-xl border border-orange-100 dark:border-orange-900/40 bg-orange-50/30 dark:bg-orange-950/20">
            <label className="input-label flex items-center gap-1.5 text-orange-700 dark:text-orange-300">
              <Sparkles size={14} />
              Meta de Lazer/Conforto Mensal (R$)
            </label>
            <p className="text-xs text-orange-600/80 dark:text-orange-400/80 mb-2">
              Meta de qualidade de vida — saldo livre após contas, investir e carro
            </p>
            <input
              type="number"
              className="input-field border-orange-200 dark:border-orange-800 focus:ring-orange-500/30"
              placeholder={hasRenda ? String(sugeridas.metaLazer) : 'Ex: 1500'}
              value={goals.metaLazer}
              onChange={(e) => setGoals((g) => ({ ...g, metaLazer: e.target.value }))}
              min="0"
              step="100"
            />
            {goals.metaLazer && (
              <p className="text-sm text-orange-600/90 dark:text-orange-400 mt-2">
                Mínimo desejado para lazer:{' '}
                <strong className="font-mono">{formatCurrency(goals.metaLazer)}</strong>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Thresholds */}
      <div className="card">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800">
            <Settings size={20} className="text-zinc-600 dark:text-zinc-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Limites de Saúde Financeira
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Define quanto do custo mensal do carro pode consumir da sua Sobra Livre antes de virar alerta
            </p>
          </div>
        </div>

        <div className="mb-5 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed flex items-start gap-2">
          <Info size={14} className="shrink-0 mt-0.5 text-zinc-400" />
          <span>
            <strong>Sobra Livre</strong> = renda − despesas fixas − aporte de investimento (configurado no Orçamento).
            {hasSaldoBase ? (
              <> A sua é atualmente <strong className="text-zinc-700 dark:text-zinc-200">{formatCurrency(saldoBase)}</strong>/mês — os exemplos abaixo usam esse valor.</>
            ) : (
              <> Preencha o Orçamento para ver os exemplos em R$ abaixo.</>
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-2xl">
          <ThresholdRow
            label="Excelente (até %)"
            dotClass="bg-emerald-500"
            colorClass="accent-emerald-500"
            value={thresholds.excellent}
            onChange={(v) => setThresholds((t) => ({ ...t, excellent: v }))}
            rsExample={rsFor(thresholds.excellent)}
          />
          <ThresholdRow
            label="Boa (até %)"
            dotClass="bg-blue-500"
            colorClass="accent-blue-500"
            value={thresholds.good}
            onChange={(v) => setThresholds((t) => ({ ...t, good: v }))}
            rsExample={rsFor(thresholds.good)}
          />
          <ThresholdRow
            label="Atenção (até %)"
            dotClass="bg-amber-500"
            colorClass="accent-amber-500"
            value={thresholds.warning}
            onChange={(v) => setThresholds((t) => ({ ...t, warning: v }))}
            rsExample={rsFor(thresholds.warning)}
          />
        </div>

        {/* Visual zones bar */}
        <div className="mt-5 max-w-2xl">
          <div className="flex h-3 rounded-full overflow-hidden">
            <div className="bg-emerald-500" style={{ width: `${thresholds.excellent}%` }} />
            <div className="bg-blue-500" style={{ width: `${Math.max(0, thresholds.good - thresholds.excellent)}%` }} />
            <div className="bg-amber-500" style={{ width: `${Math.max(0, thresholds.warning - thresholds.good)}%` }} />
            <div className="bg-rose-500 flex-1" />
          </div>
          <div className="flex justify-between text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">
            <span>0%</span>
            <span>100% da sobra livre</span>
          </div>
        </div>

        <div className="mt-4 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-lg text-sm text-zinc-600 dark:text-zinc-400">
          <p>
            <span className="badge badge-excellent mr-1">Excelente</span> ≤ {thresholds.excellent}% da sobra livre
            {' → '}
            <span className="badge badge-good mr-1">Boa</span> ≤ {thresholds.good}%
            {' → '}
            <span className="badge badge-warning mr-1">Atenção</span> ≤ {thresholds.warning}%
            {' → '}
            <span className="badge badge-critical">Crítica</span> {'>'} {thresholds.warning}%
          </p>
        </div>

        <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500 leading-relaxed">
          Sugestão baseada em referências de especialistas em finanças pessoais: o custo total de um veículo
          (parcela + seguro + IPVA + combustível + manutenção) deve ficar entre ~10% (excelente) e ~20% (teto antes
          da zona de risco) da renda líquida — convertido aqui para a base da sua Sobra Livre, assumindo uma
          composição típica de orçamento (~50% despesas essenciais, ~20% investimento, 30% sobra livre).
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={restaurarLimitesPadrao}
            disabled={thresholdsSaoPadrao}
            className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-blue-600"
          >
            <RotateCcw size={12} />
            {thresholdsSaoPadrao ? 'Já está na sugestão padrão' : 'Restaurar sugestão padrão de especialistas'}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('analysis');
              setTimeout(() => {
                document.getElementById('comprometimento-sobra-livre')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 50);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
          >
            Ver isso em ação na Análise Inteligente de Compra
            <ArrowRight size={12} />
          </button>
        </div>
      </div>

      <DataBackup />
    </div>
  );
}
