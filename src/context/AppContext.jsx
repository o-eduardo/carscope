import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAppStorage } from '../hooks/useStorage';
import { generateId } from '../utils/formatters';
import {
  EMPTY_CENARIO,
  EMPTY_VEICULO,
  MOTIVO_DESLIKE_NAO_GOSTEI,
  createBackupPayload,
  parseBackupPayload,
  migrateAppData,
} from '../storage';
import { calcularRating, verificarElegibilidade } from '../utils/ratingEngine';
import { resolveBestScenario } from '../utils/scenarioHelpers';
import { getTaxaMensal, calcularFinanciamento, calcularEstimativasVeiculo } from '../utils/calculations';
import { buildContatoUpdate } from '../utils/vehicleContato';
import { buildVisitaUpdate, mergeSinaisRiscoFromCheckin } from '../utils/vehicleVisita';

const DENORM_VEICULO_FIELDS = ['valorVeiculo', 'ano', 'kmAtual'];

const AppContext = createContext(null);

const ACTIVE_TAB_KEY = 'sim_active_tab';
const LAST_HUNTER_KEY = 'sim_last_hunter_import';
const VALID_TABS = new Set(['budget', 'garage', 'scenarios', 'dashboard', 'analysis', 'goals']);

function readStoredActiveTab() {
  try {
    const stored = sessionStorage.getItem(ACTIVE_TAB_KEY);
    if (stored && VALID_TABS.has(stored)) return stored;
  } catch {
    // sessionStorage indisponível
  }
  return 'budget';
}

function readLastHunterImport() {
  try {
    const raw = sessionStorage.getItem(LAST_HUNTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      runId: parsed.runId ?? null,
      em: Number(parsed.em) || Date.now(),
      novosIds: Array.isArray(parsed.novosIds) ? parsed.novosIds : [],
      atualizadosIds: Array.isArray(parsed.atualizadosIds) ? parsed.atualizadosIds : [],
      novos: Array.isArray(parsed.novos) ? parsed.novos : [],
    };
  } catch {
    return null;
  }
}

export function AppProvider({ children }) {
  const [activeTab, setActiveTabState] = useState(readStoredActiveTab);
  // Car Hunter fica no provider para não desmontar se a tab mudar/remountar a Garagem
  const [hunterMode, setHunterMode] = useState(null);
  const [lastHunterImport, setLastHunterImportState] = useState(readLastHunterImport);
  const [showOnlyNovosHunter, setShowOnlyNovosHunter] = useState(false);
  const [hideSemResposta, setHideSemResposta] = useState(false);

  const setActiveTab = (tabId) => {
    if (!VALID_TABS.has(tabId)) return;
    setActiveTabState(tabId);
    try {
      sessionStorage.setItem(ACTIVE_TAB_KEY, tabId);
    } catch {
      // ignore
    }
  };
  const navigateTo = (tabId) => setActiveTab(tabId);

  const openHunter = (mode) => {
    setActiveTab('garage');
    setHunterMode(mode);
  };
  const closeHunter = () => setHunterMode(null);

  const setLastHunterImport = (summary) => {
    const next = summary
      ? {
          runId: summary.runId ?? null,
          em: summary.em || Date.now(),
          novosIds: Array.isArray(summary.novosIds) ? summary.novosIds : [],
          atualizadosIds: Array.isArray(summary.atualizadosIds) ? summary.atualizadosIds : [],
          novos: Array.isArray(summary.novos) ? summary.novos : [],
        }
      : null;
    setLastHunterImportState(next);
    try {
      if (next) sessionStorage.setItem(LAST_HUNTER_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(LAST_HUNTER_KEY);
    } catch {
      // ignore
    }
  };

  const viewNovosNaGaragem = () => {
    setActiveTab('garage');
    setShowOnlyNovosHunter(true);
    setHunterMode(null);
  };

  const {
    data,
    isLoaded,
    saveError,
    storageMode,
    replaceAll,
    updateBudget,
    updateExpenses,
    updateScenarios,
    updateVeiculos,
    patchAppData,
    updateGoals,
    updateThresholds,
    updateDarkMode,
  } = useAppStorage();

  const { budget, expenses, scenarios, veiculos, goals, thresholds, darkMode } = data;

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // --- Rating auto-recalc ---
  // Runs whenever vehicles or scenarios change. Compares newly computed rating
  // against the stored one and only writes when something actually changed,
  // preventing infinite update loops.
  const prevRatingKeyRef = useRef('');
  const prevEntradaRef = useRef(null);
  useEffect(() => {
    if (!isLoaded || veiculos.length === 0) return;

    // Build a fingerprint of the data that drives each rating
    const key = JSON.stringify(
      veiculos.map((v) => ({
        id: v.id, ano: v.ano, km: v.kmAtual, marca: v.marca,
        cambio: v.tipoCambio, historico: v.historicoDocumentado, vendedor: v.tipoVendedor,
        sinaisRisco: v.sinaisRisco,
      }))
    ) + '||' + JSON.stringify(
      scenarios.map((s) => ({ id: s.id, veiculoId: s.veiculoId, cet: s.cetEstimado, taxa: s.taxaMensal, parcela: s.parcela }))
    );

    if (key === prevRatingKeyRef.current) return;
    prevRatingKeyRef.current = key;

    let changed = false;
    const next = veiculos.map((veiculo) => {
      // Veículos com sinais de risco graves (leilão de sinistro/repasse) nunca
      // chegam ao cálculo dos 8 pilares — ficam com status "não elegível"
      // independentemente de haver ou não cenário de financiamento simulado.
      const elegibilidade = verificarElegibilidade(veiculo);
      if (!elegibilidade.elegivel) {
        const atual = veiculo.rating;
        const jaReprovado = atual && atual.elegivel === false && atual.motivo === elegibilidade.motivo;
        if (jaReprovado) return veiculo;

        changed = true;
        return {
          ...veiculo,
          rating: {
            elegivel: false,
            motivo: elegibilidade.motivo,
            score: null,
            letra: null,
            alertas: [],
            pilares: [],
            calculatedAt: Date.now(),
          },
        };
      }

      const bestScenario = resolveBestScenario(veiculo.id, scenarios, veiculos);

      if (!bestScenario) {
        // No active scenario — rating must be null (pending state)
        if (veiculo.rating !== null) {
          changed = true;
          return { ...veiculo, rating: null };
        }
        return veiculo;
      }

      // Resolve taxa: use scenario's taxaMensal, fallback to default by year/bank
      const taxaMensal =
        Number(bestScenario.taxaMensal) ||
        getTaxaMensal(veiculo.ano, bestScenario.banco);

      const novoRating = calcularRating(veiculo, taxaMensal);
      novoRating.cenarioId = bestScenario.id;

      // Compare with stored rating to skip unnecessary writes
      const atual = veiculo.rating;
      const igual =
        atual &&
        atual.score === novoRating.score &&
        atual.letra === novoRating.letra &&
        atual.cenarioId === novoRating.cenarioId;

      if (igual) return veiculo;

      changed = true;
      return { ...veiculo, rating: novoRating };
    });

    if (changed) {
      // Só aplica patch de rating por id — nunca substitui o array inteiro
      // (evita apagar veículos acrescentados no mesmo ciclo pelo Car Hunter).
      const ratingById = new Map(next.map((v) => [v.id, v.rating]));
      updateVeiculos((prev) =>
        prev.map((v) => (ratingById.has(v.id) ? { ...v, rating: ratingById.get(v.id) } : v))
      );
    }
  }, [veiculos, scenarios, isLoaded, updateVeiculos]);

  // --- Sync entrada + financing when budget.valorEntradaDisponivel changes ---
  // When the user edits the down-payment field in Orçamento, all scenarios are
  // recalculated immediately so ScenarioCards and the Action Plan reflect the
  // updated value without requiring the user to re-open each scenario form.
  useEffect(() => {
    if (!isLoaded) return;
    const novaEntrada = Number(budget.valorEntradaDisponivel) || 0;

    // Skip initialization — only react to real user edits after first load
    if (prevEntradaRef.current === null) {
      prevEntradaRef.current = novaEntrada;
      return;
    }
    if (novaEntrada === prevEntradaRef.current) return;
    prevEntradaRef.current = novaEntrada;

    let changed = false;
    const next = scenarios.map((s) => {
      if (!Number(s.valorVeiculo)) return s; // draft scenario without vehicle value — skip
      changed = true;
      const updates = { entrada: novaEntrada };

      // Only recalculate financing for scenarios that have been fully simulated
      if (s.parcela) {
        const r = calcularFinanciamento({
          valorCarro: s.valorVeiculo,
          valorEntrada: novaEntrada,
          anoCarro: s.ano,
          numeroParcelas: Number(s.numeroParcelas) || 48,
          banco: s.banco || 'santander',
          taxaManual: s.taxaManual || null,
          itauCorrentista: s.itauCorrentista !== false,
        });
        Object.assign(updates, {
          parcela: r.parcela,
          taxaMensal: r.taxaMensal,
          saldoFinanciado: r.saldoFinanciado,
          totalParcelas: r.totalParcelas,
          totalPago: r.totalPago,
          custoFinanceiro: r.custoFinanceiro,
          cetEstimado: r.cetEstimado,
          cetAnual: r.cetAnual,
          tarifaCadastro: r.tarifaCadastro,
          tarifaAvaliacao: r.tarifaAvaliacao,
          registroDetran: r.registroDetran,
          totalTarifas: r.totalTarifas,
          iof: r.iof,
          saldoBase: r.saldoBase,
          prazoMaximo: r.prazoMaximo,
          prazoIncompativel: r.prazoIncompativel,
          confortoParcela: r.confortoParcela,
        });
      }
      return { ...s, ...updates };
    });

    if (changed) updateScenarios(next);
  }, [budget.valorEntradaDisponivel, scenarios, isLoaded, updateScenarios]);

  const setBudget = updateBudget;
  const setGoals = updateGoals;
  const setThresholds = updateThresholds;

  // --- Expenses ---
  const addExpense = (expense) => {
    updateExpenses((prev) => [...prev, { ...expense, id: generateId() }]);
  };

  const updateExpense = (id, updates) => {
    updateExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...updates } : e))
    );
  };

  const removeExpense = (id) => {
    updateExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  // --- Veículos ---
  const addVeiculo = (fields = {}) => {
    const id = fields.id || generateId();
    updateVeiculos((prev) => [
      ...prev,
      { ...EMPTY_VEICULO, ...fields, id, criadoEm: fields.criadoEm || Date.now() },
    ]);
    return id;
  };

  /**
   * Aplica adds/updates do Car Hunter num único setState — evita corrida com o
   * recalc de rating que antes podia sobrescrever a lista e “zerar” a garagem.
   * @param {{
   *   updates: Array<{ id: string, patch: Record<string, unknown> }>,
   *   adds: Array<{ veiculo: Record<string, unknown>, scenarioOverrides: Record<string, unknown> }>,
   * }} batch
   */
  const applyHunterBatch = (batch) => {
    const updates = Array.isArray(batch?.updates) ? batch.updates : [];
    const adds = Array.isArray(batch?.adds) ? batch.adds : [];
    if (updates.length === 0 && adds.length === 0) return;

    const updateMap = new Map(updates.map((u) => [u.id, u.patch]));

    patchAppData((prev) => {
      let nextVeiculos = prev.veiculos.map((v) =>
        updateMap.has(v.id) ? { ...v, ...updateMap.get(v.id) } : v
      );

      const newScenarios = [];
      for (const item of adds) {
        const veiculo = {
          ...EMPTY_VEICULO,
          ...item.veiculo,
          id: item.veiculo.id || generateId(),
          criadoEm: item.veiculo.criadoEm || Date.now(),
        };
        nextVeiculos = [...nextVeiculos, veiculo];
        newScenarios.push({
          ...EMPTY_CENARIO,
          valorVeiculo: veiculo.valorVeiculo || '',
          ano: veiculo.ano || '',
          kmAtual: veiculo.kmAtual || '',
          entrada: Number(prev.budget?.valorEntradaDisponivel) || 0,
          ...(item.scenarioOverrides || {}),
          id: generateId(),
          veiculoId: veiculo.id,
        });
      }

      // Denormaliza cenários dos veículos atualizados (preço/ano/km)
      const denormIds = new Set(
        updates
          .filter((u) => DENORM_VEICULO_FIELDS.some((f) => u.patch?.[f] !== undefined))
          .map((u) => u.id)
      );
      const nextScenarios = [
        ...prev.scenarios.map((s) => {
          if (!denormIds.has(s.veiculoId)) return s;
          const veiculo = nextVeiculos.find((v) => v.id === s.veiculoId);
          if (!veiculo) return s;
          return {
            ...s,
            valorVeiculo: veiculo.valorVeiculo,
            ano: veiculo.ano,
            kmAtual: veiculo.kmAtual,
          };
        }),
        ...newScenarios,
      ];

      return { veiculos: nextVeiculos, scenarios: nextScenarios };
    });
  };

  const updateVeiculo = (id, updates) => {
    updateVeiculos((prev) =>
      prev.map((v) => (v.id === id ? { ...v, ...updates } : v))
    );

    const affectsDenorm = DENORM_VEICULO_FIELDS.some((field) => updates[field] !== undefined);
    if (!affectsDenorm) return;

    updateScenarios((prev) =>
      prev.map((s) => {
        if (s.veiculoId !== id) return s;

        const scenarioUpdates = {};
        for (const field of DENORM_VEICULO_FIELDS) {
          if (updates[field] !== undefined) scenarioUpdates[field] = updates[field];
        }

        const nextScenario = { ...s, ...scenarioUpdates };
        const valor = nextScenario.valorVeiculo;
        const ano = nextScenario.ano;

        if (valor && ano) {
          const estimativas = calcularEstimativasVeiculo(valor, ano, nextScenario.kmAtual);
          if (estimativas.seguroMensal) nextScenario.seguro = estimativas.seguroMensal;
          if (estimativas.ipvaMensal) nextScenario.ipva = estimativas.ipvaMensal;
          if (estimativas.manutencaoMensal) nextScenario.manutencao = estimativas.manutencaoMensal;
          if (estimativas.riscoKm) nextScenario.riscoKm = estimativas.riscoKm;
        }

        return nextScenario;
      })
    );
  };

  const removeVeiculo = (id) => {
    // Remove vehicle and all its linked scenarios
    updateVeiculos((prev) => prev.filter((v) => v.id !== id));
    updateScenarios((prev) => prev.filter((s) => s.veiculoId !== id));
  };

  // Marca/reverte o status do veículo (vendido/indisponível/desistiu/ativo) sem
  // excluir o registro — preserva o veículo e seus cenários como histórico.
  const setVeiculoStatus = (id, status, extra = {}) => {
    updateVeiculo(id, { status, statusAlteradoEm: Date.now(), ...extra });
  };

  const toggleFavorito = (id) => {
    updateVeiculos((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const next = !v.favorito;
        return {
          ...v,
          favorito: next,
          favoritadoEm: next ? Date.now() : null,
        };
      })
    );
  };

  /** Dislike rápido: desistiu + “Não gostei do carro”, sem modal. */
  const dislikeVeiculo = (id) => {
    updateVeiculos((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        return {
          ...v,
          status: 'desistiu',
          statusAlteradoEm: Date.now(),
          motivoInativacao: MOTIVO_DESLIKE_NAO_GOSTEI,
          favorito: false,
          favoritadoEm: null,
        };
      })
    );
  };

  const setVeiculoContato = (id, status, extra = {}) => {
    updateVeiculos((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        if (!status) return { ...v, contato: null };
        return { ...v, contato: buildContatoUpdate(v.contato, status, extra) };
      })
    );
  };

  /** Salva check-in pós-visita e espelha sinais (cautelar/locadora/omitido). */
  const setVeiculoVisita = (id, checkinPayload) => {
    updateVeiculos((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        if (checkinPayload == null) {
          return {
            ...v,
            visita: null,
            sinaisRisco: {
              ...v.sinaisRisco,
              cautelarApontamentos: false,
              locadora: false,
              historicoOculto: false,
            },
          };
        }
        const visita = buildVisitaUpdate(v.visita, checkinPayload);
        return {
          ...v,
          visita,
          sinaisRisco: mergeSinaisRiscoFromCheckin(v.sinaisRisco, visita.checkin),
        };
      })
    );
  };

  // --- Cenários ---
  // overrides: campos extras (ex.: buildAutoItauScenario). id e veiculoId
  // sempre vêm desta função — overrides não podem sobrescrevê-los.
  const addScenario = (veiculoId, overrides = {}) => {
    const veiculo = veiculos.find((v) => v.id === veiculoId);
    const id = generateId();
    const newScenario = {
      ...EMPTY_CENARIO,
      // Denormalize vehicle fields needed by calculations.js
      valorVeiculo: veiculo?.valorVeiculo || '',
      ano: veiculo?.ano || '',
      kmAtual: veiculo?.kmAtual || '',
      // Auto-inject down payment from budget
      entrada: Number(budget.valorEntradaDisponivel) || 0,
      ...overrides,
      id,
      veiculoId: veiculoId || '',
    };
    updateScenarios((prev) => [...prev, newScenario]);
    return id;
  };

  const updateScenario = (id, updates) => {
    updateScenarios((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );
  };

  const removeScenario = (id) => {
    updateScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const duplicateScenario = (id) => {
    updateScenarios((prev) => {
      const original = prev.find((s) => s.id === id);
      if (!original) return prev;
      const copy = { ...original, id: generateId(), nome: `${original.nome} (cópia)` };
      return [...prev, copy];
    });
  };

  const toggleDarkMode = () => updateDarkMode((prev) => !prev);

  const exportData = () =>
    createBackupPayload({
      budget,
      expenses,
      scenarios,
      veiculos,
      goals,
      thresholds,
      darkMode,
    });

  const importData = async (payload) => {
    const parsed = parseBackupPayload(payload);
    const { data: migrated } = migrateAppData(parsed);
    await replaceAll(migrated);
  };

  const value = {
    activeTab,
    setActiveTab,
    navigateTo,
    hunterMode,
    openHunter,
    closeHunter,
    lastHunterImport,
    setLastHunterImport,
    showOnlyNovosHunter,
    setShowOnlyNovosHunter,
    viewNovosNaGaragem,
    hideSemResposta,
    setHideSemResposta,
    setVeiculoContato,
    setVeiculoVisita,
    budget,
    setBudget,
    expenses,
    addExpense,
    updateExpense,
    removeExpense,
    veiculos,
    addVeiculo,
    applyHunterBatch,
    updateVeiculo,
    removeVeiculo,
    setVeiculoStatus,
    toggleFavorito,
    dislikeVeiculo,
    scenarios,
    addScenario,
    updateScenario,
    removeScenario,
    duplicateScenario,
    goals,
    setGoals,
    thresholds,
    setThresholds,
    darkMode,
    toggleDarkMode,
    exportData,
    importData,
    isLoaded,
    saveError,
    storageMode,
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-[#09090b]">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Carregando dados...</p>
      </div>
    );
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

export { EMPTY_CENARIO as EMPTY_SCENARIO };
