export function isCenarioCompleto(scenario) {
  // A scenario is complete only when financing was calculated (parcela present).
  // entrada alone (including 0 from budget) does not mean the simulation was run.
  return Boolean(scenario?.parcela);
}

/** Scenario visible in UI: complete simulation linked to an existing vehicle. */
export function isScenarioActive(scenario, veiculos = []) {
  if (!isCenarioCompleto(scenario)) return false;
  if (!scenario?.veiculoId) return false;
  return veiculos.some((v) => v.id === scenario.veiculoId);
}

/**
 * Resolve o melhor cenário para rating de um veículo.
 * Retorna null se o veículo não tiver nenhum cenário ativo — rating não é calculado.
 *
 * Critério: menor taxa mensal (o que o pilar de taxa do rating usa); em empate,
 * menor custo financeiro real (juros + tarifas + IOF), que captura, por exemplo,
 * a isenção de tarifa do Itaú. NÃO usa cetEstimado, que é fictício (taxa + spread fixo).
 *
 * @param {string} veiculoId
 * @param {Array} scenarios
 * @param {Array} veiculos
 * @returns {{ taxaMensal: number, custoFinanceiro: number, id: string, banco: string } | null}
 */
export function resolveBestScenario(veiculoId, scenarios, veiculos) {
  const ativos = scenarios.filter(
    (s) => s.veiculoId === veiculoId && isScenarioActive(s, veiculos)
  );
  if (ativos.length === 0) return null;

  return ativos.reduce((best, s) => {
    const taxaS = Number(s.taxaMensal) || Infinity;
    const taxaB = Number(best.taxaMensal) || Infinity;
    if (taxaS !== taxaB) return taxaS < taxaB ? s : best;
    // Empate na taxa → menor custo real de crédito (inclui tarifas e IOF).
    const custoS = Number(s.custoFinanceiro) || Infinity;
    const custoB = Number(best.custoFinanceiro) || Infinity;
    return custoS < custoB ? s : best;
  });
}
