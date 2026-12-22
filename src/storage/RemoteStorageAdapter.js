import { StorageAdapter, normalizeAppData } from './StorageAdapter.js';
import { createDefaultAppData } from './defaults.js';

const DEFAULT_API_URL = '/api/data';

/**
 * Remote persistence via REST API (AWS Lambda + DynamoDB in production).
 * Requires VITE_API_URL and optionally VITE_API_KEY.
 */
export class RemoteStorageAdapter extends StorageAdapter {
  constructor(options = {}) {
    super();
    this.apiUrl = options.apiUrl ?? import.meta.env.VITE_API_URL ?? DEFAULT_API_URL;
    this.apiKey = options.apiKey ?? import.meta.env.VITE_API_KEY ?? '';
  }

  buildHeaders(extra = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...extra,
    };

    if (this.apiKey) {
      headers['x-api-key'] = this.apiKey;
    }

    return headers;
  }

  async loadAll() {
    const response = await fetch(this.apiUrl, {
      method: 'GET',
      headers: this.buildHeaders(),
    });

    if (response.status === 404) {
      return createDefaultAppData();
    }

    if (!response.ok) {
      throw new Error(`Falha ao carregar dados remotos (${response.status}).`);
    }

    const payload = await response.json();
    return normalizeAppData(payload);
  }

  async saveAll(data) {
    const response = await fetch(this.apiUrl, {
      method: 'PUT',
      headers: this.buildHeaders(),
      body: JSON.stringify(normalizeAppData(data)),
    });

    if (!response.ok) {
      throw new Error(`Falha ao salvar dados remotos (${response.status}).`);
    }
  }

  async load(key) {
    const data = await this.loadAll();
    return data[key];
  }

  async save(key, value) {
    const data = await this.loadAll();
    await this.saveAll({ ...data, [key]: value });
  }
}

/**
 * Stub adapter used when remote mode is enabled but API is unavailable.
 * Falls back to in-memory defaults until the API responds.
 */
export class RemoteStorageAdapterStub extends RemoteStorageAdapter {
  constructor() {
    super();
    this.memory = createDefaultAppData();
    this.warned = false;
  }

  warnOnce() {
    if (this.warned) return;
    this.warned = true;
    console.warn(
      '[RemoteStorageAdapter] API remota não configurada. ' +
        'Defina VITE_API_URL e implemente a Fase 2 (Lambda + DynamoDB). ' +
        'Usando memória volátil até a API estar disponível.'
    );
  }

  async loadAll() {
    this.warnOnce();

    try {
      return await super.loadAll();
    } catch {
      return { ...this.memory };
    }
  }

  async saveAll(data) {
    this.warnOnce();
    this.memory = normalizeAppData(data);

    try {
      await super.saveAll(data);
    } catch {
      // Keep in-memory copy when remote API is not deployed yet.
    }
  }
}
