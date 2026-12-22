import { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useScenarioForm } from '../../hooks/useScenarioForm';
import { formatCurrency } from '../../utils/formatters';
import ScenarioSummaryStrip from './ScenarioSummaryStrip';
import ScenarioFinancingTab from './ScenarioFinancingTab';
import ScenarioCostsTab from './ScenarioCostsTab';
import ScenarioViewPanel from './ScenarioViewPanel';
import VehicleColorDot from '../VehicleColorDot';

const TABS = [
  { id: 'financing', label: 'Financiamento' },
  { id: 'costs', label: 'Custos mensais' },
];

function buildVehicleTitle(veiculo) {
  if (!veiculo) return 'Simulação';
  const parts = [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean);
  const title = parts.join(' ');
  if (veiculo.valorVeiculo) {
    return `${title} · ${formatCurrency(veiculo.valorVeiculo)}`;
  }
  return title || 'Simulação';
}

export default function ScenarioModal({
  scenarioId,
  veiculo: veiculoProp,
  mode: initialMode = 'edit',
  onClose,
}) {
  const { navigateTo } = useApp();
  const [mode, setMode] = useState(initialMode);
  const [activeTab, setActiveTab] = useState('financing');

  const { scenario, veiculo, handleChange, derived } = useScenarioForm(scenarioId, veiculoProp);

  if (!scenario || !derived) return null;

  const { summary, metaLazer } = derived;
  const parcela = Number(scenario.parcela) || 0;

  const handleNavigateBudget = () => {
    onClose();
    navigateTo('budget');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-925 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 truncate flex items-center gap-1.5">
              <VehicleColorDot cor={veiculo?.cor} size="sm" />
              <span className="truncate">{buildVehicleTitle(veiculo)}</span>
            </h2>
            {mode === 'edit' ? (
              <input
                type="text"
                className="mt-1.5 w-full text-sm bg-transparent border-0 border-b border-zinc-200 dark:border-zinc-700 focus:border-zinc-400 dark:focus:border-zinc-500 outline-none text-zinc-600 dark:text-zinc-400 placeholder:text-zinc-400 py-0.5"
                placeholder="Nome da simulação (opcional)"
                value={scenario.nome || ''}
                onChange={(e) => handleChange('nome', e.target.value)}
              />
            ) : (
              scenario.nome && (
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{scenario.nome}</p>
              )
            )}
          </div>
          <button onClick={onClose} className="btn-icon shrink-0" title="Fechar">
            <X size={20} />
          </button>
        </div>

        {/* Summary strip */}
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
          <ScenarioSummaryStrip
            parcela={parcela}
            custoMensal={summary.custoVeiculo}
            saldoLivre={summary.margemLazer}
            metaLazer={metaLazer}
          />
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {mode === 'view' ? (
            <ScenarioViewPanel scenario={scenario} derived={derived} veiculo={veiculo} />
          ) : (
            <>
              <div className="flex gap-1 mb-5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 text-sm font-medium py-2 px-3 rounded-md transition-colors ${
                      activeTab === tab.id
                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'financing' ? (
                <ScenarioFinancingTab
                  scenario={scenario}
                  derived={derived}
                  onChange={handleChange}
                  onNavigateBudget={handleNavigateBudget}
                />
              ) : (
                <ScenarioCostsTab
                  scenario={scenario}
                  derived={derived}
                  onChange={handleChange}
                />
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 p-5 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          {mode === 'view' ? (
            <>
              <button type="button" onClick={onClose} className="btn-ghost">
                Fechar
              </button>
              <button type="button" onClick={() => setMode('edit')} className="btn-primary">
                Editar simulação
              </button>
            </>
          ) : (
            <>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 hidden sm:block">
                Alterações salvas automaticamente
              </span>
              <button type="button" onClick={onClose} className="btn-secondary ml-auto">
                Fechar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
