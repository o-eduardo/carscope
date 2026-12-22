import { generateId } from '../utils/formatters.js';
import { normalizeAppData } from './StorageAdapter.js';

/**
 * Pure data migrations (v1–v4). Safe to run on import payloads and localStorage loads.
 *
 * @param {import('./defaults.js').DEFAULT_APP_DATA} data
 * @param {{ legacyMetaLazer?: unknown }} [options]
 * @returns {{ data: import('./defaults.js').DEFAULT_APP_DATA, changed: boolean }}
 */
export function migrateAppData(data, options = {}) {
  let updated = normalizeAppData(data);
  let changed = false;

  const { legacyMetaLazer } = options;

  if (legacyMetaLazer != null && legacyMetaLazer !== '' && !updated.goals.metaLazer) {
    updated = {
      ...updated,
      goals: { ...updated.goals, metaLazer: legacyMetaLazer },
    };
    changed = true;
  }

  const aporteAtual = Number(updated.budget.aporteInvestimento) || 0;
  if (aporteAtual === 0) {
    const totalInvestimentos = updated.expenses
      .filter((e) => e.categoria === 'Investimentos')
      .reduce((sum, e) => sum + (Number(e.valor) || 0), 0);
    if (totalInvestimentos > 0) {
      updated = {
        ...updated,
        budget: { ...updated.budget, aporteInvestimento: String(totalInvestimentos) },
      };
      changed = true;
    }
  }

  if (updated.budget.aporteInvestimento === undefined) {
    updated = {
      ...updated,
      budget: { ...updated.budget, aporteInvestimento: updated.budget.aporteInvestimento ?? '' },
    };
    changed = true;
  }

  if (updated.budget.valorEntradaDisponivel === undefined) {
    updated = {
      ...updated,
      budget: { ...updated.budget, valorEntradaDisponivel: '' },
    };
    changed = true;
  }

  const scenariosNeedingMigration = updated.scenarios.filter((s) => !s.veiculoId);
  if (scenariosNeedingMigration.length > 0) {
    const newVeiculos = [...updated.veiculos];
    const migratedScenarios = updated.scenarios.map((s) => {
      if (s.veiculoId) return s;

      const veiculoId = generateId();
      const nomeParts = [s.marca, s.modelo, s.ano].filter(Boolean);
      const veiculoNome = nomeParts.length > 0 ? nomeParts.join(' ') : (s.nome || 'Veículo');

      newVeiculos.push({
        id: veiculoId,
        nome: veiculoNome,
        marca: s.marca || '',
        modelo: s.modelo || '',
        ano: s.ano || '',
        kmAtual: s.kmAtual || '',
        valorVeiculo: s.valorVeiculo || '',
        tipoCambio: 'automatico',
        tipoVendedor: 'loja',
        historicoDocumentado: 'nenhum',
        urlAnuncio: '',
        rating: null,
      });

      return { ...s, veiculoId };
    });

    updated = { ...updated, veiculos: newVeiculos, scenarios: migratedScenarios };
    changed = true;
  }

  const veiculoIds = new Set(updated.veiculos.map((v) => v.id));
  // Remove apenas cenários órfãos (sem veículo válido). Rascunhos sem `parcela`
  // são preservados — antes eram apagados a cada boot, causando perda de trabalho.
  const cleanedScenarios = updated.scenarios.filter(
    (s) => s.veiculoId && veiculoIds.has(s.veiculoId)
  );
  if (cleanedScenarios.length !== updated.scenarios.length) {
    updated = { ...updated, scenarios: cleanedScenarios };
    changed = true;
  }

  // v5: garantir dadosAnuncio em veículos existentes
  const veiculosNeedDadosAnuncio = updated.veiculos.some((v) => v.dadosAnuncio === undefined);
  if (veiculosNeedDadosAnuncio) {
    updated = {
      ...updated,
      veiculos: updated.veiculos.map((v) =>
        v.dadosAnuncio === undefined ? { ...v, dadosAnuncio: null } : v
      ),
    };
    changed = true;
  }

  const normalized = normalizeAppData(updated);
  const normalizedChanged =
    JSON.stringify(normalized) !== JSON.stringify(updated);

  return {
    data: normalized,
    changed: changed || normalizedChanged,
  };
}
