/**
 * @typedef {import('./defaults.js').DEFAULT_APP_DATA} AppData
 */

import { DEFAULT_BUDGET, DEFAULT_GOALS, DEFAULT_THRESHOLDS, BACKUP_VERSION } from './defaults.js';
import { normalizeVeiculo, normalizeScenario, normalizeExpense } from './normalizeEntities.js';

/**
 * Contract for app persistence backends (localStorage, remote API, etc.).
 */
export class StorageAdapter {
  /**
   * @returns {Promise<AppData>}
   */
  async loadAll() {
    throw new Error('StorageAdapter.loadAll() must be implemented');
  }

  /**
   * @param {Partial<AppData>} data
   * @returns {Promise<void>}
   */
  async saveAll(_data) {
    throw new Error('StorageAdapter.saveAll() must be implemented');
  }

  /**
   * @param {keyof typeof import('./defaults.js').STORAGE_KEYS} key
   * @returns {Promise<unknown>}
   */
  async load(_key) {
    throw new Error('StorageAdapter.load() must be implemented');
  }

  /**
   * @param {keyof typeof import('./defaults.js').STORAGE_KEYS} key
   * @param {unknown} value
   * @returns {Promise<void>}
   */
  async save(_key, _value) {
    throw new Error('StorageAdapter.save() must be implemented');
  }
}

/**
 * @param {unknown} data
 * @returns {AppData}
 */
export function normalizeAppData(data) {
  const defaults = {
    budget: { ...DEFAULT_BUDGET },
    expenses: [],
    scenarios: [],
    veiculos: [],
    goals: { ...DEFAULT_GOALS },
    thresholds: { ...DEFAULT_THRESHOLDS },
    darkMode: false,
  };

  if (!data || typeof data !== 'object') {
    return { ...defaults };
  }

  const source = /** @type {Record<string, unknown>} */ (data);

  const veiculos = Array.isArray(source.veiculos)
    ? source.veiculos.map(normalizeVeiculo)
    : defaults.veiculos;

  const veiculoIds = new Set(veiculos.map((v) => v.id));

  const scenarios = Array.isArray(source.scenarios)
    ? source.scenarios.map((s) => normalizeScenario(s, veiculoIds))
    : defaults.scenarios;

  const expenses = Array.isArray(source.expenses)
    ? source.expenses.map(normalizeExpense)
    : defaults.expenses;

  return {
    budget: { ...defaults.budget, ...(source.budget && typeof source.budget === 'object' ? source.budget : {}) },
    expenses,
    scenarios,
    veiculos,
    goals: { ...defaults.goals, ...(source.goals && typeof source.goals === 'object' ? source.goals : {}) },
    thresholds: {
      ...defaults.thresholds,
      ...(source.thresholds && typeof source.thresholds === 'object' ? source.thresholds : {}),
    },
    darkMode: typeof source.darkMode === 'boolean' ? source.darkMode : defaults.darkMode,
  };
}

/**
 * @param {AppData} data
 * @returns {{ version: number, exportedAt: string } & AppData}
 */
export function createBackupPayload(data) {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    ...normalizeAppData(data),
  };
}

// Deve incluir BACKUP_VERSION atual — senão o backup gerado pelo próprio app
// não reimporta ("Versão do backup não reconhecida").
const SUPPORTED_BACKUP_VERSIONS = [1, 2, 3];

/**
 * @param {unknown} payload
 * @returns {AppData}
 */
export function parseBackupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Arquivo de backup inválido.');
  }

  const source = /** @type {Record<string, unknown>} */ (payload);

  if (source.version !== undefined) {
    if (typeof source.version !== 'number' || !SUPPORTED_BACKUP_VERSIONS.includes(source.version)) {
      throw new Error('Versão do backup não reconhecida.');
    }
  }

  return normalizeAppData(source);
}
