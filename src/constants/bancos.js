/**
 * Financeiras suportadas no simulador de financiamento.
 *
 * 'bv' (BV Financeira) ainda não tem curva de taxa própria modelada —
 * por ora espelha integralmente as regras da Santander (taxa, tarifas, CET)
 * em `src/utils/calculations.js`. As taxas realizadas devem ser ajustadas
 * manualmente por cenário via o campo "Taxa manual" até termos dados
 * suficientes para uma curva própria.
 */
export const BANCO_LABELS = {
  santander: 'Santander',
  itau: 'Itaú',
  bv: 'BV',
};

export const DEFAULT_BANCO = 'santander';

export function getBancoLabel(banco) {
  return BANCO_LABELS[banco] ?? BANCO_LABELS[DEFAULT_BANCO];
}

/** Opções para o select do formulário de cenário. */
export const BANCO_SELECT_OPTIONS = [
  { value: 'santander', label: BANCO_LABELS.santander },
  { value: 'itau', label: BANCO_LABELS.itau },
  { value: 'bv', label: BANCO_LABELS.bv },
];

/** Opções para os pills de filtro (inclui "Todas"). */
export const BANCO_FILTER_OPTIONS = [
  { value: 'all', label: 'Todas' },
  ...BANCO_SELECT_OPTIONS,
];
