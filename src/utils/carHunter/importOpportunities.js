import { buildAutoItauScenario } from '../buildAutoItauScenario.js';
import { generateId } from '../formatters.js';
import { isVeiculoAtivo } from '../garageSort.js';
import { extractUniqueId, normalizeAnuncioUrl } from '../vehicleDuplicate.js';
import { mapOpportunityToVeiculo, mergeHunterMeta } from './mapOpportunityToVeiculo.js';

/**
 * @param {Record<string, unknown>} mapped
 * @param {string} id
 */
function previewFromMapped(mapped, id) {
  return {
    id,
    marca: mapped.marca || '',
    modelo: mapped.modelo || '',
    ano: mapped.ano || '',
    valorVeiculo: mapped.valorVeiculo || '',
    tipoVendedor: mapped.tipoVendedor || '',
    urlAnuncio: mapped.urlAnuncio || '',
    hunterStatus: mapped.hunter?.status || null,
  };
}

/**
 * Pontua quanto estado do usuário o veículo carrega (visita, contato, etc.).
 * @param {Record<string, unknown>} veiculo
 */
function scoreUserState(veiculo) {
  let score = 0;
  if (veiculo?.visita) score += 4;
  if (veiculo?.contato) score += 2;
  if (!isVeiculoAtivo(veiculo)) score += 3;
  if (veiculo?.motivoInativacao) score += 1;
  if (veiculo?.favorito) score += 1;
  if (veiculo?.rating) score += 1;
  return score;
}

/**
 * Coleta veículos que batem com a oportunidade.
 * Só uniqueId/URL — fingerprint (marca+modelo+ano+km) é fraco demais para o Hunter:
 * dezenas de anúncios iguais colapsavam num só, e um dislike bloqueava a classe inteira.
 * @param {Array<Record<string, unknown>>} veiculos
 * @param {Record<string, unknown>} candidate
 */
function collectDuplicateMatches(veiculos, candidate) {
  const others = (Array.isArray(veiculos) ? veiculos : []).filter((v) => v?.id);
  /** @type {Array<{ veiculo: Record<string, unknown>, reason: string }>} */
  const matches = [];
  const seen = new Set();

  const push = (veiculo, reason) => {
    if (!veiculo?.id || seen.has(veiculo.id)) return;
    seen.add(veiculo.id);
    matches.push({ veiculo, reason });
  };

  const candidateUniqueId = extractUniqueId(candidate);
  if (candidateUniqueId != null) {
    for (const v of others) {
      if (extractUniqueId(v) === candidateUniqueId) push(v, 'uniqueId');
    }
  }

  const candidateUrl = normalizeAnuncioUrl(
    candidate?.urlAnuncio || candidate?.dadosAnuncio?.listingUrl
  );
  if (candidateUrl) {
    for (const v of others) {
      const url = normalizeAnuncioUrl(v?.urlAnuncio || v?.dadosAnuncio?.listingUrl);
      if (url && url === candidateUrl) push(v, 'url');
    }
  }

  return matches;
}

/**
 * Resolve alvo do import: pula se houver inativo; senão prefere o com mais estado do usuário.
 * @param {Array<Record<string, unknown>>} veiculos
 * @param {Record<string, unknown>} candidate
 */
function resolveImportTarget(veiculos, candidate) {
  const matches = collectDuplicateMatches(veiculos, candidate);
  if (matches.length === 0) return null;

  const inactive = matches.find((m) => !isVeiculoAtivo(m.veiculo));
  if (inactive) {
    return { veiculo: inactive.veiculo, reason: inactive.reason, action: 'skip_inactive' };
  }

  matches.sort((a, b) => scoreUserState(b.veiculo) - scoreUserState(a.veiculo));
  return { veiculo: matches[0].veiculo, reason: matches[0].reason, action: 'update' };
}

/**
 * Mescla anúncio sem apagar metadados locais.
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {Record<string, unknown>} mapped
 */
function mergeDadosAnuncio(existing, mapped) {
  if (existing?.fonte === 'webmotors' && existing?.raw) {
    return {
      ...existing,
      uniqueId: existing.uniqueId ?? mapped.uniqueId,
      listingUrl: existing.listingUrl || mapped.listingUrl,
      precoAnunciado: mapped.precoAnunciado ?? existing.precoAnunciado,
      fipe: mapped.fipe ?? existing.fipe,
      fipePercent: mapped.fipePercent ?? existing.fipePercent,
      fipeDeltaReais: mapped.fipeDeltaReais ?? existing.fipeDeltaReais,
      createdDate: existing.createdDate || mapped.createdDate,
      diasNoAr: mapped.diasNoAr ?? existing.diasNoAr,
      goodDeal: mapped.goodDeal ?? existing.goodDeal,
      qualidade: mapped.qualidade || existing.qualidade,
      revisoes: mapped.revisoes || existing.revisoes,
      historicoDerivado: mapped.historicoDerivado || existing.historicoDerivado,
    };
  }

  return {
    ...mapped,
    importadoEm: existing?.importadoEm ?? mapped.importadoEm,
    uniqueId: existing?.uniqueId ?? mapped.uniqueId,
  };
}

/**
 * Hunter só acrescenta leilão/repasse; espelhos de visita nunca são apagados.
 * @param {Record<string, unknown>|null|undefined} existing
 * @param {Record<string, unknown>|null|undefined} mapped
 */
function mergeSinaisRiscoFromHunter(existing, mapped) {
  const prev = existing && typeof existing === 'object' ? existing : {};
  const incoming = mapped && typeof mapped === 'object' ? mapped : {};
  return {
    ...prev,
    leilaoFinanceira: Boolean(prev.leilaoFinanceira || incoming.leilaoFinanceira),
    leilaoSinistro: Boolean(prev.leilaoSinistro || incoming.leilaoSinistro),
    repasse: Boolean(prev.repasse || incoming.repasse),
    cautelarApontamentos: Boolean(prev.cautelarApontamentos),
    locadora: Boolean(prev.locadora),
    historicoOculto: Boolean(prev.historicoOculto),
  };
}

/**
 * @param {Record<string, unknown>} bundle
 * @param {{
 *   veiculos: Array<Record<string, unknown>>,
 *   applyHunterBatch?: (batch: {
 *     updates: Array<{ id: string, patch: Record<string, unknown> }>,
 *     adds: Array<{ veiculo: Record<string, unknown>, scenarioOverrides: Record<string, unknown> }>,
 *   }) => void,
 *   addVeiculo?: (fields: Record<string, unknown>) => string,
 *   updateVeiculo?: (id: string, updates: Record<string, unknown>) => void,
 *   addScenario?: (veiculoId: string, overrides?: Record<string, unknown>) => void,
 *   budget?: Record<string, unknown>,
 * }} deps
 * @returns {{
 *   added: number,
 *   updated: number,
 *   skipped: number,
 *   skippedInactive: number,
 *   errors: string[],
 *   addedIds: string[],
 *   updatedIds: string[],
 *   novos: Array<Record<string, unknown>>,
 *   runId: string|null,
 * }}
 */
export function importOpportunities(bundle, deps) {
  const {
    veiculos,
    applyHunterBatch,
    addVeiculo,
    updateVeiculo,
    addScenario,
    budget = {},
  } = deps;
  const opportunities = Array.isArray(bundle?.opportunities) ? bundle.opportunities : [];
  const meta = {
    runId: bundle?.source?.runId ?? null,
    generatedAt: bundle?.generatedAt ?? null,
  };

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let skippedInactive = 0;
  const errors = [];
  const addedIds = [];
  const updatedIds = [];
  const novos = [];
  /** @type {Array<{ id: string, patch: Record<string, unknown> }>} */
  const pendingUpdates = [];
  /** @type {Array<{ veiculo: Record<string, unknown>, scenarioOverrides: Record<string, unknown> }>} */
  const pendingAdds = [];

  // Snapshot mutável para detectar duplicatas dentro do mesmo batch
  const working = [...(Array.isArray(veiculos) ? veiculos : [])];

  for (const opportunity of opportunities) {
    try {
      if (!opportunity?.listingId) {
        skipped += 1;
        continue;
      }

      const mapped = mapOpportunityToVeiculo(opportunity, meta);
      const target = resolveImportTarget(working, mapped);

      if (target?.action === 'skip_inactive') {
        skipped += 1;
        skippedInactive += 1;
        continue;
      }

      if (target?.action === 'update') {
        const existing = target.veiculo;
        // Patch só de listing/hunter. Estado do usuário (visita, contato, status,
        // favorito, rating) não entra aqui — isso é do app/backup em Metas, não do Car Hunter.
        const updates = {
          marca: mapped.marca || existing.marca,
          modelo: mapped.modelo || existing.modelo,
          ano: mapped.ano || existing.ano,
          kmAtual: mapped.kmAtual || existing.kmAtual,
          valorVeiculo: mapped.valorVeiculo || existing.valorVeiculo,
          valorFipe: mapped.valorFipe || existing.valorFipe,
          tipoCambio: mapped.tipoCambio || existing.tipoCambio,
          tipoVendedor: mapped.tipoVendedor || existing.tipoVendedor,
          cor: mapped.cor || existing.cor,
          urlAnuncio: mapped.urlAnuncio || existing.urlAnuncio,
          historicoDocumentado: mapped.historicoDocumentado || existing.historicoDocumentado,
          sinaisRisco: mergeSinaisRiscoFromHunter(existing.sinaisRisco, mapped.sinaisRisco),
          hunter: mergeHunterMeta(existing.hunter, mapped.hunter),
          dadosAnuncio: mergeDadosAnuncio(existing.dadosAnuncio, mapped.dadosAnuncio),
        };

        pendingUpdates.push({ id: existing.id, patch: updates });
        const idx = working.findIndex((v) => v.id === existing.id);
        if (idx >= 0) working[idx] = { ...existing, ...updates };
        updated += 1;
        updatedIds.push(existing.id);
      } else {
        const id = generateId();
        const veiculo = { ...mapped, id, criadoEm: Date.now() };
        const scenarioOverrides = buildAutoItauScenario(mapped, budget);
        pendingAdds.push({ veiculo, scenarioOverrides });
        working.push(veiculo);
        added += 1;
        addedIds.push(id);
        novos.push(previewFromMapped(mapped, id));
      }
    } catch (err) {
      errors.push(err?.message || String(err));
      skipped += 1;
    }
  }

  if (typeof applyHunterBatch === 'function') {
    applyHunterBatch({ updates: pendingUpdates, adds: pendingAdds });
  } else {
    // Fallback (testes / callers legados): aplica um a um
    for (const item of pendingUpdates) {
      updateVeiculo?.(item.id, item.patch);
    }
    for (const item of pendingAdds) {
      const id = addVeiculo?.(item.veiculo) ?? item.veiculo.id;
      addScenario?.(id, item.scenarioOverrides);
    }
  }

  return {
    added,
    updated,
    skipped,
    skippedInactive,
    errors,
    addedIds,
    updatedIds,
    novos,
    runId: meta.runId,
  };
}
