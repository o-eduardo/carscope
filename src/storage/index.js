export {
  STORAGE_KEYS,
  DEFAULT_BUDGET,
  DEFAULT_GOALS,
  DEFAULT_THRESHOLDS,
  EMPTY_SCENARIO,
  EMPTY_CENARIO,
  EMPTY_VEICULO,
  EMPTY_HUNTER,
  EMPTY_CONTATO,
  EMPTY_VISITA,
  EMPTY_SINAIS_RISCO,
  MARCAS_VEICULO,
  STATUS_VEICULO_OPTIONS,
  MOTIVO_DESLIKE_NAO_GOSTEI,
  VEHICLE_COLOR_OPTIONS,
  BACKUP_VERSION,
  DEFAULT_APP_DATA,
  createDefaultAppData,
} from './defaults.js';

export {
  StorageAdapter,
  normalizeAppData,
  createBackupPayload,
  parseBackupPayload,
} from './StorageAdapter.js';

export {
  normalizeVeiculo,
  normalizeScenario,
  normalizeExpense,
  normalizeDadosAnuncio,
  normalizeHunter,
} from './normalizeEntities.js';
export { migrateAppData } from './migrateAppData.js';

export { LocalStorageAdapter, runLegacyMigrations } from './LocalStorageAdapter.js';
export { RemoteStorageAdapter, RemoteStorageAdapterStub } from './RemoteStorageAdapter.js';
export { createStorageAdapter, getStorageMode, resetStorageAdapter } from './createStorageAdapter.js';
