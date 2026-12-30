const BASE = '/api/car-hunter';

/**
 * @param {Response} res
 */
async function parseError(res) {
  let detail = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    detail = body.detail || body.message || detail;
  } catch {
    // ignore
  }
  const err = new Error(detail);
  err.status = res.status;
  return err;
}

/**
 * @returns {Promise<Record<string, { label: string, n: number, lanes: string[] }>>}
 */
export async function fetchSchedules() {
  let res;
  try {
    res = await fetch(`${BASE}/schedules`);
  } catch {
    const err = new Error(
      'Car Hunter offline. Inicie o operador no repositório carscope-data (porta 8765).'
    );
    err.code = 'OFFLINE';
    throw err;
  }
  if (!res.ok) throw await parseError(res);
  return res.json();
}

/**
 * @returns {Promise<{ running: boolean, last_summary: object|null, last_error: string|null }>}
 */
export async function getStatus() {
  let res;
  try {
    res = await fetch(`${BASE}/status`);
  } catch {
    const err = new Error(
      'Car Hunter offline. Inicie o operador no repositório carscope-data (porta 8765).'
    );
    err.code = 'OFFLINE';
    throw err;
  }
  if (!res.ok) throw await parseError(res);
  return res.json();
}

/**
 * @param {{ schedule?: string, include_rejected?: number, max_pages?: number|null, delay_ms?: number }} [opts]
 */
export async function startRun(opts = {}) {
  let res;
  try {
    res = await fetch(`${BASE}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schedule: opts.schedule || 'daily',
        include_rejected: opts.include_rejected ?? 10,
        max_pages: opts.max_pages ?? null,
        delay_ms: opts.delay_ms ?? 500,
      }),
    });
  } catch {
    const err = new Error(
      'Car Hunter offline. Inicie o operador no repositório carscope-data (porta 8765).'
    );
    err.code = 'OFFLINE';
    throw err;
  }
  if (!res.ok) throw await parseError(res);
  return res.json();
}

/**
 * @returns {Promise<{ schemaVersion: number, opportunities: Array, summary: object, source: object, generatedAt: string }>}
 */
export async function fetchImportBundle() {
  let res;
  try {
    res = await fetch(`${BASE}/import-bundle`);
  } catch {
    const err = new Error(
      'Car Hunter offline. Inicie o operador no repositório carscope-data (porta 8765).'
    );
    err.code = 'OFFLINE';
    throw err;
  }
  if (!res.ok) throw await parseError(res);
  const data = await res.json();
  const bundle = data.bundle;
  if (!bundle || bundle.schemaVersion !== 1) {
    throw new Error('Contrato de importação inválido ou incompatível (schemaVersion)');
  }
  return bundle;
}

/**
 * Assina SSE de progresso do Car Hunter.
 * @param {(event: { type: string, running?: boolean, payload?: object }) => void} onEvent
 * @returns {() => void} unsubscribe
 */
export function subscribeEvents(onEvent) {
  const source = new EventSource(`${BASE}/events`);
  let closed = false;

  source.onmessage = (msg) => {
    if (closed) return;
    try {
      const data = JSON.parse(msg.data);
      onEvent(data);
    } catch {
      // ignore malformed keepalive payloads
    }
  };

  source.onerror = () => {
    // Evita loop de reconnect depois que o painel encerrou a assinatura.
    if (closed) {
      try {
        source.close();
      } catch {
        // ignore
      }
    }
  };

  return () => {
    closed = true;
    source.onmessage = null;
    source.onerror = null;
    source.close();
  };
}
