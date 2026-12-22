import { LocalStorageAdapter } from './LocalStorageAdapter.js';
import { RemoteStorageAdapterStub } from './RemoteStorageAdapter.js';

let cachedAdapter = null;

/**
 * @param {{ force?: boolean }} [options]
 * @returns {import('./StorageAdapter.js').StorageAdapter}
 */
export function createStorageAdapter(options = {}) {
  if (cachedAdapter && !options.force) {
    return cachedAdapter;
  }

  const mode = import.meta.env.VITE_STORAGE ?? 'local';

  cachedAdapter = mode === 'remote'
    ? new RemoteStorageAdapterStub()
    : new LocalStorageAdapter();

  return cachedAdapter;
}

export function getStorageMode() {
  return import.meta.env.VITE_STORAGE ?? 'local';
}

export function resetStorageAdapter() {
  cachedAdapter = null;
}
