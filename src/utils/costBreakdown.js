import { calcCustoMensalVeiculo, calcIpvaMensalEfetivo } from './calculations';

const ITEM_LABELS = {
  parcela: 'Parcela',
  seguro: 'Seguro',
  ipva: 'IPVA',
  combustivel: 'Combustível',
  manutencao: 'Manutenção',
  estacionamento: 'Estacionamento',
  pedagios: 'Pedágios',
  outrosCustos: 'Outros',
};

const OPERATIONAL_KEYS = [
  'seguro', 'ipva', 'combustivel', 'manutencao',
  'estacionamento', 'pedagios', 'outrosCustos',
];

function getItemValue(scenario, key) {
  if (key === 'ipva') return calcIpvaMensalEfetivo(scenario);
  return Number(scenario[key]) || 0;
}

export function getCustoMensalBreakdown(scenario) {
  const parcela = Number(scenario?.parcela) || 0;

  const operationalItems = OPERATIONAL_KEYS.map((key) => ({
    key,
    label: ITEM_LABELS[key],
    value: getItemValue(scenario, key),
  })).filter((item) => item.value > 0);

  const operacional = operationalItems.reduce((sum, item) => sum + item.value, 0);
  const total = calcCustoMensalVeiculo(scenario);

  const allItems = [
    { key: 'parcela', label: ITEM_LABELS.parcela, value: parcela },
    ...operationalItems,
  ].filter((item) => item.value > 0);

  const items = allItems
    .map((item) => ({
      ...item,
      pct: total > 0 ? (item.value / total) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const seguro = getItemValue(scenario, 'seguro');
  const manutencao = getItemValue(scenario, 'manutencao');
  const seguroManutencao = seguro + manutencao;

  return {
    total,
    parcela,
    operacional,
    seguro,
    manutencao,
    seguroManutencao,
    parcelaPct: total > 0 ? (parcela / total) * 100 : 0,
    operacionalPct: total > 0 ? (operacional / total) * 100 : 0,
    seguroManutencaoPct: total > 0 ? (seguroManutencao / total) * 100 : 0,
    items,
  };
}

export function getDominantCostDriver(breakdown) {
  if (!breakdown || breakdown.total <= 0) return 'parcela';

  const { parcelaPct, seguroManutencaoPct, operacionalPct } = breakdown;

  if (parcelaPct > 65) return 'parcela';

  if (seguroManutencaoPct >= 35 || (breakdown.operacional > breakdown.parcela && seguroManutencaoPct >= 25)) {
    return 'seguro_manutencao';
  }

  if (operacionalPct > parcelaPct) return 'operacional_misto';

  return 'parcela';
}

export function isSeguroManutencaoOfensor(breakdown) {
  if (!breakdown || breakdown.total <= 0) return false;
  return (
    breakdown.seguroManutencaoPct >= 35 ||
    breakdown.operacional > breakdown.parcela
  );
}

export function shouldShowOperationalInsight(breakdown, { custosFixosInsuficientes = false, isViavel = false } = {}) {
  if (custosFixosInsuficientes) return true;
  if (isViavel && getDominantCostDriver(breakdown) === 'parcela') return false;
  return isSeguroManutencaoOfensor(breakdown);
}
