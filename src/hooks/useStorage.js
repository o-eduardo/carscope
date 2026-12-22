import { useState, useEffect, useCallback, useRef } from 'react';
import {
  createStorageAdapter,
  createDefaultAppData,
  runLegacyMigrations,
  getStorageMode,
  normalizeAppData,
} from '../storage';

const SAVE_DEBOUNCE_MS = 500;

export function useAppStorage() {
  const adapterRef = useRef(createStorageAdapter());
  const [data, setData] = useState(createDefaultAppData);
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const migratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        if (!migratedRef.current) {
          migratedRef.current = true;
          await runLegacyMigrations(adapterRef.current);
        }

        const loaded = await adapterRef.current.loadAll();
        if (!cancelled) {
          setData(loaded);
          setIsLoaded(true);
        }
      } catch (error) {
        console.warn('Error initializing storage:', error);
        if (!cancelled) {
          setData(createDefaultAppData());
          setIsLoaded(true);
        }
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return undefined;

    const debounce = getStorageMode() === 'remote' ? SAVE_DEBOUNCE_MS : 0;

    const timer = setTimeout(() => {
      adapterRef.current
        .saveAll(data)
        .then(() => setSaveError(null))
        .catch((error) => {
          console.warn('Error saving app data:', error);
          setSaveError(error instanceof Error ? error.message : 'Erro ao salvar dados.');
        });
    }, debounce);

    return () => clearTimeout(timer);
  }, [data, isLoaded]);

  const replaceAll = useCallback(async (nextData) => {
    const normalized = normalizeAppData(nextData);
    await adapterRef.current.saveAll(normalized);
    setData(normalized);
    setSaveError(null);
  }, []);

  const updateBudget = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      budget: typeof updater === 'function' ? updater(prev.budget) : updater,
    }));
  }, []);

  const updateExpenses = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      expenses: typeof updater === 'function' ? updater(prev.expenses) : updater,
    }));
  }, []);

  const updateScenarios = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      scenarios: typeof updater === 'function' ? updater(prev.scenarios) : updater,
    }));
  }, []);

  const updateVeiculos = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      veiculos: typeof updater === 'function' ? updater(prev.veiculos) : updater,
    }));
  }, []);

  /** Atualiza várias fatias num único setState (ex.: import Car Hunter). */
  const patchAppData = useCallback((updater) => {
    setData((prev) => {
      const patch = typeof updater === 'function' ? updater(prev) : updater;
      if (!patch || typeof patch !== 'object') return prev;
      return { ...prev, ...patch };
    });
  }, []);

  const updateGoals = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      goals: typeof updater === 'function' ? updater(prev.goals) : updater,
    }));
  }, []);

  const updateThresholds = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      thresholds: typeof updater === 'function' ? updater(prev.thresholds) : updater,
    }));
  }, []);

  const updateDarkMode = useCallback((updater) => {
    setData((prev) => ({
      ...prev,
      darkMode: typeof updater === 'function' ? updater(prev.darkMode) : updater,
    }));
  }, []);

  return {
    data,
    isLoaded,
    saveError,
    storageMode: getStorageMode(),
    replaceAll,
    updateBudget,
    updateExpenses,
    updateScenarios,
    updateVeiculos,
    patchAppData,
    updateGoals,
    updateThresholds,
    updateDarkMode,
  };
}

/**
 * Hook for a single persisted slice (kept for compatibility with useLocalStorage API).
 */
export function useStorage(key, initialValue) {
  const adapterRef = useRef(createStorageAdapter());
  const [storedValue, setStoredValue] = useState(initialValue);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    adapterRef.current
      .load(key)
      .then((value) => {
        if (!cancelled) {
          setStoredValue(value ?? initialValue);
          setIsLoaded(true);
        }
      })
      .catch((error) => {
        console.warn(`Error loading storage key "${key}":`, error);
        if (!cancelled) {
          setStoredValue(initialValue);
          setIsLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [key, initialValue]);

  useEffect(() => {
    if (!isLoaded) return undefined;

    const debounce = getStorageMode() === 'remote' ? SAVE_DEBOUNCE_MS : 0;

    const timer = setTimeout(() => {
      adapterRef.current.save(key, storedValue).catch((error) => {
        console.warn(`Error saving storage key "${key}":`, error);
      });
    }, debounce);

    return () => clearTimeout(timer);
  }, [key, storedValue, isLoaded]);

  const setValue = useCallback((value) => {
    setStoredValue((prev) => (typeof value === 'function' ? value(prev) : value));
  }, []);

  return [storedValue, setValue, isLoaded];
}
