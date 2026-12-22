/**
 * Classificador de Saúde Financeira
 * Baseado no percentual do custo do veículo sobre a sobra livre.
 */

/**
 * Defaults sugeridos com base em referências de especialistas em finanças
 * pessoais no Brasil sobre o peso ideal do custo de um veículo no orçamento:
 *  - Custo total do carro (parcela + seguro + IPVA + combustível + manutenção)
 *    idealmente até 10-15% da renda líquida (Santander, Investidor.net);
 *    teto de mercado por volta de 20% antes de entrar em zona de risco.
 *  - Regra 20/4/10: custo total do veículo abaixo de 10% da renda bruta.
 *  - Serasa (comprometimento de renda): teto de 30% da renda líquida para
 *    todas as dívidas/créditos; composição sugerida ~50% essenciais / ~20%
 *    investimento / 30% remanescente ("sobra livre") antes do carro.
 *
 * Como este classificador mede o custo do carro sobre a Sobra Livre (não
 * sobre a renda), as faixas de % da renda acima foram convertidas usando
 * essa Sobra Livre de referência (30% da renda líquida): % renda ÷ 30%.
 *   10% renda ≈ 35% da sobra livre · 15% renda = 50% · 20% renda ≈ 65%.
 */
export const DEFAULT_THRESHOLDS = {
  excellent: 35,  // ≤ 35% da sobra livre (~10% da renda líquida)
  good: 50,       // 36-50% da sobra livre (~15% da renda líquida)
  warning: 65,    // 51-65% da sobra livre (~20% da renda líquida — teto de mercado)
  // > 65% = critical (acima do teto recomendado por especialistas)
};

export function classifyHealth(pctVeiculoSobreSobra, thresholds = DEFAULT_THRESHOLDS) {
  if (pctVeiculoSobreSobra <= thresholds.excellent) {
    return {
      level: 'excellent',
      label: 'Excelente',
      color: 'emerald',
      badgeClass: 'badge-excellent',
    };
  }
  if (pctVeiculoSobreSobra <= thresholds.good) {
    return {
      level: 'good',
      label: 'Boa',
      color: 'blue',
      badgeClass: 'badge-good',
    };
  }
  if (pctVeiculoSobreSobra <= thresholds.warning) {
    return {
      level: 'warning',
      label: 'Atenção',
      color: 'amber',
      badgeClass: 'badge-warning',
    };
  }
  return {
    level: 'critical',
    label: 'Crítica',
    color: 'rose',
    badgeClass: 'badge-critical',
  };
}

export function meetsLeisureGoal(margemLazer, metaLazer) {
  if (metaLazer == null || metaLazer === '') return null;
  return margemLazer >= Number(metaLazer);
}

/**
 * Compara o aporte de investimento realmente reservado (Orçamento) com a
 * meta de aporte definida (Metas). Retorna null quando a meta não foi
 * configurada, para diferenciar "sem meta" de "meta não atingida".
 */
export function meetsAporteGoal(aporteAtual, metaAporte) {
  if (metaAporte == null || metaAporte === '') return null;
  return Number(aporteAtual) >= Number(metaAporte);
}

/**
 * Feedback de saúde financeira com base na margem de lazer vs meta.
 * @returns {{ level: 'critical' | 'warning', impacto?: number } | null}
 */
export function getLeisureHealthFeedback(margemLazer, metaLazer) {
  if (margemLazer < 0) {
    return { level: 'critical' };
  }
  if (metaLazer == null || metaLazer === '') return null;
  const meta = Number(metaLazer);
  if (meta <= 0 || margemLazer >= meta) return null;
  return { level: 'warning', impacto: meta - margemLazer };
}

/** @deprecated Use meetsLeisureGoal */
export function meetsGoal(saldoRestante, metaMinima) {
  return meetsLeisureGoal(saldoRestante, metaMinima);
}
