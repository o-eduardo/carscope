import { DEFAULT_THRESHOLDS } from '../utils/healthClassifier.js';

export { DEFAULT_THRESHOLDS };

export const STORAGE_KEYS = {
  budget: 'sim_budget',
  expenses: 'sim_expenses',
  scenarios: 'sim_scenarios',
  veiculos: 'sim_veiculos',
  goals: 'sim_goals',
  thresholds: 'sim_thresholds',
  darkMode: 'sim_darkMode',
};

export const DEFAULT_BUDGET = {
  salario: '',
  outrasReceitas: '',
  aporteInvestimento: '',
  valorEntradaDisponivel: '',
};

export const DEFAULT_GOALS = {
  metaAporte: '',
  metaLazer: '',
};

export const MARCAS_VEICULO = [
  'Toyota',
  'Honda',
  'Hyundai',
  'Volkswagen',
  'Chevrolet',
  'Peugeot',
  'Citroën',
  'Caoa Chery',
  'Ford',
  'Nissan',
];

export const STATUS_VEICULO_OPTIONS = [
  { value: 'ativo', label: 'Ativo' },
  { value: 'vendido', label: 'Vendido' },
  { value: 'indisponivel', label: 'Anúncio removido' },
  { value: 'desistiu', label: 'Desisti da compra' },
];

/** Motivo padrão do dislike rápido na garagem (1 clique, sem modal). */
export const MOTIVO_DESLIKE_NAO_GOSTEI = 'Não gostei do carro';

// Paleta fixa de cores reais de carro, usada para identificar visualmente
// veículos com marca/modelo repetidos na garagem e nos cenários.
export const VEHICLE_COLOR_OPTIONS = [
  { value: 'branco', label: 'Branco', hex: '#F5F5F5', swatchBorder: true },
  { value: 'preto', label: 'Preto', hex: '#1A1A1A' },
  { value: 'prata', label: 'Prata', hex: '#C7C9CC', swatchBorder: true },
  { value: 'cinza', label: 'Cinza grafite', hex: '#5B5E63' },
  { value: 'vermelho', label: 'Vermelho', hex: '#D62828' },
  { value: 'azul', label: 'Azul', hex: '#1D6FD6' },
  { value: 'azul_marinho', label: 'Azul-marinho', hex: '#1B2A4A' },
  { value: 'verde', label: 'Verde', hex: '#2E7D46' },
  { value: 'amarelo', label: 'Amarelo', hex: '#F2C230', swatchBorder: true },
  { value: 'laranja', label: 'Laranja', hex: '#E4772E' },
  { value: 'marrom', label: 'Marrom/Bege', hex: '#8A6A4B' },
  { value: 'vinho', label: 'Vinho', hex: '#6B1E2B' },
];

// Sinais de risco declarados a partir da leitura do anúncio (Webmotors/iCarros/OLX).
// leilaoFinanceira: busca e apreensão por inadimplência do dono anterior — risco
//   documental/histórico, NÃO indica dano estrutural. Gera alerta + ajuste no score.
// leilaoSinistro: leilão de seguradora/perda total — risco estrutural. Bloqueia o cadastro.
// repasse: já documentado nas regras de negócio como bloqueio de cadastro.
export const EMPTY_SINAIS_RISCO = {
  leilaoFinanceira: false,
  leilaoSinistro: false,
  repasse: false,
  // Preenchidos pelo check-in pós-visita (espelho; não bloqueiam cadastro)
  cautelarApontamentos: false,
  locadora: false,
  historicoOculto: false,
};

export const EMPTY_VISITA = {
  status: null,
  visitadoEm: null,
  checkin: {
    cautelar: 'nao_vi',
    severidadeCautelar: null,
    historicoLocadora: false,
    historicoOcultoAnuncio: false,
    nota: '',
    apontamentos: [],
  },
  prioridade: 'normal',
};

export const EMPTY_HUNTER = {
  status: null,
  motivos: [],
  sinaisQuentes: [],
  atencao: [],
  lanes: [],
  primaryLane: null,
  ratingLetra: null,
  ratingScore: null,
  ratingPromoted: false,
  importadoEm: null,
  ultimaVarreduraEm: null,
  runId: null,
};

export const EMPTY_CONTATO = {
  status: null,
  contatadoEm: null,
  atualizadoEm: null,
  nota: '',
};

export const EMPTY_VEICULO = {
  nome: '',
  marca: '',
  modelo: '',
  ano: '',
  kmAtual: '',
  valorVeiculo: '',
  valorFipe: '',
  tipoCambio: 'automatico',
  tipoVendedor: 'loja',
  historicoDocumentado: 'nenhum',
  urlAnuncio: '',
  sinaisRisco: { ...EMPTY_SINAIS_RISCO },
  rating: null,
  status: 'ativo',
  criadoEm: null,
  statusAlteradoEm: null,
  precoObservadoFinal: '',
  motivoInativacao: '',
  cor: '',
  dadosAnuncio: null,
  hunter: null,
  contato: null,
  visita: null,
  favorito: false,
  favoritadoEm: null,
};

export const EMPTY_CENARIO = {
  veiculoId: '',
  nome: '',
  // denormalized copies from veiculo — needed for calculations.js
  valorVeiculo: '',
  ano: '',
  kmAtual: '',
  entrada: '',
  banco: 'santander',
  itauCorrentista: true,
  numeroParcelas: 48,
  taxaManual: '',
  parcela: '',
  seguro: '',
  ipva: '',
  ipvaJaPagoNoAno: false,
  combustivel: '',
  manutencao: '',
  estacionamento: '',
  pedagios: '',
  outrosCustos: '',
};

/**
 * Additional scenario fields persisted after financing simulation (not in EMPTY_CENARIO defaults):
 * id, taxaMensal, cetEstimado, cetAnual, saldoFinanciado, totalParcelas, totalPago,
 * custoFinanceiro, tarifaCadastro, tarifaAvaliacao, registroDetran, totalTarifas, iof,
 * saldoBase, prazoMaximo, prazoIncompativel, confortoParcela, riscoKm
 */
export const SCENARIO_PERSISTED_EXTRA_FIELDS = [
  'id', 'taxaMensal', 'cetEstimado', 'cetAnual', 'saldoFinanciado', 'totalParcelas', 'totalPago',
  'custoFinanceiro', 'tarifaCadastro', 'tarifaAvaliacao', 'registroDetran', 'totalTarifas',
  'iof', 'saldoBase', 'prazoMaximo', 'prazoIncompativel', 'confortoParcela', 'riscoKm',
];

// Legacy alias — keep so existing imports don't break during the transition
export const EMPTY_SCENARIO = EMPTY_CENARIO;

export const BACKUP_VERSION = 3;

export const DEFAULT_APP_DATA = {
  budget: DEFAULT_BUDGET,
  expenses: [],
  scenarios: [],
  veiculos: [],
  goals: DEFAULT_GOALS,
  thresholds: DEFAULT_THRESHOLDS,
  darkMode: false,
};

export function createDefaultAppData() {
  return {
    budget: { ...DEFAULT_BUDGET },
    expenses: [],
    scenarios: [],
    veiculos: [],
    goals: { ...DEFAULT_GOALS },
    thresholds: { ...DEFAULT_THRESHOLDS },
    darkMode: false,
  };
}
