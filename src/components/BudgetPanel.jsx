import { useState } from 'react';
import { Wallet, TrendingUp, PiggyBank, Car, CheckCircle2, AlertCircle, ChevronDown, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/formatters';
import {
  calcReceitaTotal,
  calcDespesasFixasTotais,
  calcAporteInvestimento,
  calcSaldoBase,
  calcMetasSugeridas,
  calcRendaLiquida,
} from '../utils/calculations';
import { meetsAporteGoal } from '../utils/healthClassifier';
import ExpenseManager from './ExpenseManager';

function EntradaCard({ budget, onChange }) {
  const valor = Number(budget.valorEntradaDisponivel) || 0;
  const hasValue = valor > 0;

  return (
    <div
      className={`card transition-colors duration-200 ${
        hasValue
          ? 'border-emerald-200 dark:border-emerald-800/50'
          : 'border-zinc-200 dark:border-zinc-800'
      }`}
    >
      <div className="flex items-center gap-2 mb-3">
        <div
          className={`p-1.5 rounded-lg ${
            hasValue
              ? 'bg-emerald-100 dark:bg-emerald-900/30'
              : 'bg-zinc-100 dark:bg-zinc-800'
          }`}
        >
          <Car
            size={15}
            className={hasValue ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'}
          />
        </div>
        <div>
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Reserva para Entrada de Veículo
          </span>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Dinheiro guardado para dar de entrada na compra — usado automaticamente nas simulações.
          </p>
        </div>
      </div>

      <div className="max-w-xs">
        <label className="input-label">Valor disponível para entrada (R$)</label>
        <input
          type="number"
          className={`input-field transition-colors duration-200 ${
            hasValue
              ? 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 focus:ring-emerald-500/20'
              : 'text-zinc-400 dark:text-zinc-500'
          }`}
          placeholder="R$ 0,00"
          value={budget.valorEntradaDisponivel ?? ''}
          onChange={(e) => onChange('valorEntradaDisponivel', e.target.value)}
          min="0"
          step="0.01"
        />
      </div>

      {hasValue && (
        <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          Sua reserva de entrada atual:{' '}
          <span className="font-semibold">{formatCurrency(valor)}</span>
        </p>
      )}
    </div>
  );
}

function AporteMensalCard({ budget, goals, onBudgetChange, onGoalsChange }) {
  const [showCalc, setShowCalc] = useState(false);

  const rendaLiquida = calcRendaLiquida(budget);
  const sugeridas = calcMetasSugeridas(budget);
  const hasRenda = rendaLiquida > 0;

  const aporteAtual = Number(budget.aporteInvestimento) || 0;
  const metaAporte = goals.metaAporte;
  const metaAtingida = meetsAporteGoal(aporteAtual, metaAporte);
  const faltam = metaAtingida === false ? Number(metaAporte) - aporteAtual : 0;

  const aplicarSugestao = () => {
    if (!hasRenda) return;
    onGoalsChange((g) => ({ ...g, metaAporte: String(sugeridas.metaAporte) }));
  };

  return (
    <div className="card">
      <h2 className="text-lg font-semibold mb-1 text-zinc-900 dark:text-zinc-50">
        Aporte de Investimento Mensal
      </h2>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
        Reserva prioritária — não conta como despesa de consumo (ex: Tesouro Direto, Ações)
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
        <div>
          <label className="input-label">Valor atual (R$)</label>
          <p className="text-xs text-zinc-400 dark:text-zinc-500 mb-2">
            O que você já reserva todo mês — usado em todos os cálculos do app
          </p>
          <input
            type="number"
            className="input-field"
            placeholder="Ex: 500"
            value={budget.aporteInvestimento ?? ''}
            onChange={(e) => onBudgetChange('aporteInvestimento', e.target.value)}
            min="0"
            step="0.01"
          />
        </div>

        <div>
          <label className="input-label">Meta mensal (R$)</label>
          <p className="text-xs text-zinc-400 dark:text-zinc-500 mb-2">
            Quanto você gostaria de investir por mês — usado no plano de ação
          </p>
          <input
            type="number"
            className="input-field"
            placeholder={hasRenda ? String(sugeridas.metaAporte) : 'Ex: 1000'}
            value={metaAporte ?? ''}
            onChange={(e) => onGoalsChange((g) => ({ ...g, metaAporte: e.target.value }))}
            min="0"
            step="100"
          />
          {hasRenda && (
            <button
              type="button"
              onClick={aplicarSugestao}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              <RotateCcw size={12} />
              Usar sugestão (20% da renda: {formatCurrency(sugeridas.metaAporte)})
            </button>
          )}
        </div>
      </div>

      {metaAtingida != null && (
        <div className="mt-4 max-w-2xl">
          <div
            className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm ${
              metaAtingida
                ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                : 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400'
            }`}
          >
            {metaAtingida ? (
              <>
                <CheckCircle2 size={16} className="shrink-0" />
                <span>
                  <strong>Meta atingida</strong> — você está reservando {formatCurrency(aporteAtual)}/mês, cobrindo sua meta de {formatCurrency(metaAporte)}.
                </span>
              </>
            ) : (
              <>
                <AlertCircle size={16} className="shrink-0" />
                <span>
                  Faltam <strong>{formatCurrency(faltam)}/mês</strong> para atingir sua meta de {formatCurrency(metaAporte)}.
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            className="mt-2 flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors"
          >
            <ChevronDown size={12} className={`transition-transform ${showCalc ? 'rotate-180' : ''}`} />
            Como isso é calculado?
          </button>

          {showCalc && (
            <div className="mt-2 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-xs text-zinc-600 dark:text-zinc-400 font-mono leading-relaxed">
              <div className="flex justify-between"><span>Valor atual reservado</span><span>{formatCurrency(aporteAtual)}</span></div>
              <div className="flex justify-between"><span>Meta mensal</span><span>{formatCurrency(metaAporte)}</span></div>
              <div className="border-t border-zinc-200 dark:border-zinc-700 mt-1 pt-1 flex justify-between font-semibold">
                <span>{metaAtingida ? 'Sobra além da meta' : 'Diferença para a meta'}</span>
                <span>{formatCurrency(Math.abs(aporteAtual - Number(metaAporte)))}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {metaAtingida == null && (
        <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500 max-w-2xl">
          Defina uma meta mensal para acompanhar seu progresso e habilitar a projeção de prazo na aba Análise.
        </p>
      )}
    </div>
  );
}

export default function BudgetPanel() {
  const { budget, setBudget, expenses, goals, setGoals } = useApp();

  const receitaTotal = calcReceitaTotal(budget);
  const despesasTotal = calcDespesasFixasTotais(expenses);
  const aporteTotal = calcAporteInvestimento(budget);
  const saldoBase = calcSaldoBase(budget, expenses);

  const handleChange = (field, value) => {
    setBudget((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
              <TrendingUp size={16} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="kpi-label">Receita Total</span>
          </div>
          <span className="kpi-value text-emerald-600 dark:text-emerald-400">
            {formatCurrency(receitaTotal)}
          </span>
        </div>

        <div className="kpi-card">
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/30">
              <Wallet size={16} className="text-rose-600 dark:text-rose-400" />
            </div>
            <span className="kpi-label">Despesas Fixas</span>
          </div>
          <span className="kpi-value text-rose-600 dark:text-rose-400">
            {formatCurrency(despesasTotal)}
          </span>
        </div>

        <div className="kpi-card">
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-violet-100 dark:bg-violet-900/30">
              <PiggyBank size={16} className="text-violet-600 dark:text-violet-400" />
            </div>
            <span className="kpi-label">Aporte de Investimento</span>
          </div>
          <span className="kpi-value text-violet-600 dark:text-violet-400">
            {formatCurrency(aporteTotal)}
          </span>
        </div>

        <div className="kpi-card">
          <div className="flex items-center gap-2 mb-1">
            <div className={`p-1.5 rounded-lg ${saldoBase >= 0 ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-rose-100 dark:bg-rose-900/30'}`}>
              <Wallet size={16} className={saldoBase >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'} />
            </div>
            <span className="kpi-label">Sobra Livre (sem veículo)</span>
          </div>
          <span className={`kpi-value ${saldoBase >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {formatCurrency(saldoBase)}
          </span>
        </div>
      </div>

      {/* Income Section */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4 text-zinc-900 dark:text-zinc-50">
          Receitas Mensais
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="input-label">Salário Líquido (R$)</label>
            <div>
              <input
                type="number"
                className="input-field"
                placeholder="0,00"
                value={budget.salario}
                onChange={(e) => handleChange('salario', e.target.value)}
                min="0"
                step="0.01"
              />
            </div>
          </div>
          <div>
            <label className="input-label">Outras Receitas Mensais (R$)</label>
            <div>
              <input
                type="number"
                className="input-field"
                placeholder="0,00"
                value={budget.outrasReceitas}
                onChange={(e) => handleChange('outrasReceitas', e.target.value)}
                min="0"
                step="0.01"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Investment contribution */}
      <AporteMensalCard
        budget={budget}
        goals={goals}
        onBudgetChange={handleChange}
        onGoalsChange={setGoals}
      />

      {/* Down-payment reserve */}
      <EntradaCard budget={budget} onChange={handleChange} />

      {/* Expenses Section */}
      <ExpenseManager />
    </div>
  );
}
