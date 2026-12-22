import { StorageAdapter, normalizeAppData } from './StorageAdapter.js';
import { migrateAppData } from './migrateAppData.js';
import {
  STORAGE_KEYS,
  DEFAULT_BUDGET,
  DEFAULT_GOALS,
  DEFAULT_THRESHOLDS,
  createDefaultAppData,
} from './defaults.js';

const ENTITY_DEFAULTS = {
  budget: DEFAULT_BUDGET,
  expenses: [],
  scenarios: [],
  veiculos: [],
  goals: DEFAULT_GOALS,
  thresholds: DEFAULT_THRESHOLDS,
  darkMode: false,
};

function readItem(storageKey, fallback) {
  try {
    const item = window.localStorage.getItem(storageKey);
    return item ? JSON.parse(item) : fallback;
  } catch (error) {
    console.warn(`Error reading localStorage key "${storageKey}":`, error);
    return fallback;
  }
}

function writeItem(storageKey, value) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch (error) {
    console.warn(`Error writing localStorage key "${storageKey}":`, error);
    throw error;
  }
}

export class LocalStorageAdapter extends StorageAdapter {
  async loadAll() {
    return normalizeAppData({
      budget: readItem(STORAGE_KEYS.budget, ENTITY_DEFAULTS.budget),
      expenses: readItem(STORAGE_KEYS.expenses, ENTITY_DEFAULTS.expenses),
      scenarios: readItem(STORAGE_KEYS.scenarios, ENTITY_DEFAULTS.scenarios),
      veiculos: readItem(STORAGE_KEYS.veiculos, ENTITY_DEFAULTS.veiculos),
      goals: readItem(STORAGE_KEYS.goals, ENTITY_DEFAULTS.goals),
      thresholds: readItem(STORAGE_KEYS.thresholds, ENTITY_DEFAULTS.thresholds),
      darkMode: readItem(STORAGE_KEYS.darkMode, ENTITY_DEFAULTS.darkMode),
    });
  }

  async saveAll(data) {
    const normalized = normalizeAppData(data);
    writeItem(STORAGE_KEYS.budget, normalized.budget);
    writeItem(STORAGE_KEYS.expenses, normalized.expenses);
    writeItem(STORAGE_KEYS.scenarios, normalized.scenarios);
    writeItem(STORAGE_KEYS.veiculos, normalized.veiculos);
    writeItem(STORAGE_KEYS.goals, normalized.goals);
    writeItem(STORAGE_KEYS.thresholds, normalized.thresholds);
    writeItem(STORAGE_KEYS.darkMode, normalized.darkMode);
  }

  async load(key) {
    return readItem(STORAGE_KEYS[key], ENTITY_DEFAULTS[key]);
  }

  async save(key, value) {
    writeItem(STORAGE_KEYS[key], value);
  }

  async clear() {
    Object.values(STORAGE_KEYS).forEach((storageKey) => {
      window.localStorage.removeItem(storageKey);
    });
  }
}

/**
 * Runs legacy localStorage key reads + data migrations on boot.
 */
export function runLegacyMigrations(adapter) {
  return adapter.loadAll().then((data) => {
    let legacyMetaLazer;

    const legacyGoal = window.localStorage.getItem('sim_goal');
    if (legacyGoal && legacyGoal !== '""' && legacyGoal !== 'null') {
      try {
        legacyMetaLazer = JSON.parse(legacyGoal);
      } catch {
        // ignore invalid legacy data
      }
      window.localStorage.removeItem('sim_goal');
    }

    const { data: migrated, changed } = migrateAppData(data, { legacyMetaLazer });

    if (changed) {
      return adapter.saveAll(migrated).then(() => migrated);
    }

    return migrated;
  });
}

export { createDefaultAppData };
