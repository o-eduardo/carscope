import { Wallet, Car, Compass, Lightbulb, Target, Warehouse } from 'lucide-react';
import { useApp } from './context/AppContext';
import ThemeToggle from './components/ThemeToggle';
import BudgetPanel from './components/BudgetPanel';
import GarageList from './components/GarageList';
import ScenarioList from './components/ScenarioList';
import Dashboard from './components/Dashboard';
import GoalSetting from './components/GoalSetting';
import ActionPlanPanel from './components/ActionPlanPanel';
import HunterHuntPanel from './components/HunterHuntPanel';

const TABS = [
  { id: 'budget', label: 'Orçamento', icon: Wallet },
  { id: 'garage', label: 'Garagem', icon: Warehouse },
  { id: 'scenarios', label: 'Cenários', icon: Car },
  { id: 'dashboard', label: 'Central de Decisão', icon: Compass },
  { id: 'analysis', label: 'Análise', icon: Lightbulb },
  { id: 'goals', label: 'Metas', icon: Target },
];

export default function App() {
  const { activeTab, setActiveTab, hunterMode, closeHunter } = useApp();

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090b] transition-colors duration-300">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-zinc-925/80 backdrop-blur-lg border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/25">
              <Car size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Simulador Financeiro
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 hidden sm:block">
                Impacto da compra de veículo no seu orçamento
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Tab navigation */}
      <nav className="bg-white dark:bg-zinc-925 border-b border-zinc-200 dark:border-zinc-800 sticky top-[65px] z-30">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6">
          <div className="flex gap-0 overflow-x-auto -mb-px">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`tab flex items-center gap-1.5 ${activeTab === id ? 'tab-active' : ''}`}
              >
                <Icon size={16} />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'budget' && <BudgetPanel />}
        {activeTab === 'garage' && <GarageList />}
        {activeTab === 'scenarios' && <ScenarioList />}
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'analysis' && <ActionPlanPanel />}
        {activeTab === 'goals' && <GoalSetting />}
      </main>

      {/* Hunter fora da Garagem: sobrevive a troca de tab / remount */}
      <HunterHuntPanel
        open={Boolean(hunterMode)}
        mode={hunterMode}
        onClose={closeHunter}
      />

      {/* Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-4 mt-8">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 text-center text-xs text-zinc-400 dark:text-zinc-600">
          MVP — estado no navegador (export/import em Metas) · Car Hunter só alimenta a garagem
        </div>
      </footer>
    </div>
  );
}
