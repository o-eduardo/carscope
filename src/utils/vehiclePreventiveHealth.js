import { parseAnoCarro, classificarRiscoKm, anoBase } from './calculations';
import { formatCurrency } from './formatters';

const CURRENT_YEAR = anoBase();

const USAGE_BANDS = {
  low: {
    band: 'below_average',
    label: 'Uso abaixo da média',
    recommendations: [
      'Rodagem leve — manutenção tende a ser mais previsível.',
      'Ainda assim, confirme se as revisões periódicas foram feitas no prazo.',
    ],
  },
  normal: {
    band: 'average',
    label: 'Uso dentro da média',
    recommendations: [
      'Padrão urbano — acompanhe revisões conforme o manual do fabricante.',
      'Solicite histórico de manutenção para validar o cuidado com o veículo.',
    ],
  },
  intense: {
    band: 'above_average',
    label: 'Uso acima da média',
    recommendations: [
      'Desgaste acelerado — priorize histórico de revisões documentado.',
      'Confirme itens de desgaste (freios, suspensão, pneus) com o vendedor.',
    ],
  },
  'very-high': {
    band: 'above_average',
    label: 'Uso acima da média (alerta)',
    recommendations: [
      'Uso intenso — confirme itens de desgaste com o vendedor antes de fechar.',
      'Peça notas fiscais das últimas manutenções realizadas.',
    ],
  },
};

const PREVENTIVE_LEVELS = {
  good: { label: 'Boa', badgeClass: 'badge-excellent', dotClass: 'bg-emerald-500' },
  attention: { label: 'Atenção', badgeClass: 'badge-warning', dotClass: 'bg-amber-500' },
  high: { label: 'Alta atenção', badgeClass: 'badge-critical', dotClass: 'bg-rose-500' },
};

const BASE_SELLER_QUESTIONS = [
  { id: 'oleo', text: 'Quando foi realizada a última troca de óleo?' },
  { id: 'historico', text: 'Possui histórico de revisões?' },
  { id: 'freio', text: 'O fluido de freio já foi substituído?' },
  { id: 'pneus', text: 'Os pneus são recentes?' },
  { id: 'bateria', text: 'A bateria ainda é a original?' },
  { id: 'notas', text: 'Possui notas fiscais das últimas manutenções?' },
];

// Perguntas específicas para veículos com passagem por leilão de financeira —
// focam no risco documental/histórico (não mecânico) desse tipo de leilão.
const LEILAO_FINANCEIRA_QUESTIONS = [
  { id: 'alienacao_baixada', text: 'A alienação fiduciária já foi baixada no CRLV?' },
  { id: 'arrematacao', text: 'Você tem o documento de arrematação do leilão?' },
  { id: 'tempo_retido', text: 'Quanto tempo o carro ficou retido entre a apreensão e o leilão?' },
  { id: 'gap_manutencao', text: 'As revisões continuaram nos meses antes da retomada, ou houve um intervalo sem manutenção?' },
];

export const CHECKLIST_FOOTER_MESSAGE =
  'Caso o vendedor possua histórico ou notas fiscais das revisões, confirme se esses itens já foram substituídos.';

function getVehicleAge(veiculo) {
  const ano = parseAnoCarro(veiculo?.ano);
  if (!ano) return null;
  return Math.max(CURRENT_YEAR - ano, 1);
}

function getVehicleKm(veiculo, scenario) {
  const km = Number(scenario?.kmAtual || veiculo?.kmAtual) || 0;
  return km > 0 ? km : null;
}

export function hasVehicleUsageData(veiculo, scenario) {
  const ano = parseAnoCarro(veiculo?.ano);
  const km = getVehicleKm(veiculo, scenario);
  return Boolean(ano && km);
}

export function resolveRiscoKm(veiculo, scenario) {
  const km = getVehicleKm(veiculo, scenario);
  const ano = veiculo?.ano || scenario?.ano;
  if (!km || !ano) return null;
  return scenario?.riscoKm || classificarRiscoKm(km, ano);
}

export function classifyVehicleUsage(riscoKm) {
  if (!riscoKm) return null;

  const config = USAGE_BANDS[riscoKm.level] || USAGE_BANDS.normal;
  return {
    band: config.band,
    label: config.label,
    mediaKmAno: riscoKm.mediaKmAno,
    recommendations: config.recommendations,
    riscoLevel: riscoKm.level,
  };
}

function scoreAge(age) {
  if (age < 5) return 0;
  if (age < 10) return 1;
  if (age < 15) return 2;
  return 3;
}

function scoreKm(km) {
  if (km < 60000) return 0;
  if (km < 120000) return 1;
  if (km < 180000) return 2;
  return 3;
}

function scoreKmYear(level) {
  if (level === 'low' || level === 'normal') return 0;
  if (level === 'intense') return 2;
  if (level === 'very-high') return 3;
  return 0;
}

function scoreCambio(tipoCambio) {
  const tc = String(tipoCambio || '').toLowerCase();
  if (tc === 'cvt') return 1;
  return 0;
}

export function assessPreventiveHealth(veiculo, riscoKm, scenario = null) {
  const age = getVehicleAge(veiculo);
  const km = getVehicleKm(veiculo, scenario);

  if (!age || !km || !riscoKm) return null;

  const factors = [];
  let riskScore = 0;

  const agePts = scoreAge(age);
  riskScore += agePts;
  if (agePts >= 2) factors.push(`${age} anos de uso`);

  const kmPts = scoreKm(km);
  riskScore += kmPts;
  if (kmPts >= 1) factors.push(`${km.toLocaleString('pt-BR')} km`);

  const kmYearPts = scoreKmYear(riscoKm.level);
  riskScore += kmYearPts;
  if (kmYearPts >= 2) factors.push('uso intenso (km/ano elevado)');

  const cambioPts = scoreCambio(veiculo?.tipoCambio);
  riskScore += cambioPts;
  if (cambioPts > 0) factors.push('câmbio CVT — atenção a revisões específicas');

  if (veiculo?.historicoDocumentado === 'nenhum' || veiculo?.historicoDocumentado === false) {
    riskScore += 1;
    factors.push('histórico de manutenção não documentado');
  }

  let level = 'good';
  if (riskScore >= 6) level = 'high';
  else if (riskScore >= 3) level = 'attention';

  return {
    level,
    riskScore,
    ...PREVENTIVE_LEVELS[level],
    factors,
  };
}

export function buildPreventiveChecklist(veiculo, riscoKm, scenario = null) {
  const items = [];

  // Item documental (não depende de ano/km) — sempre aparece quando o
  // sinal de leilão de financeira estiver marcado no cadastro do veículo.
  if (veiculo?.sinaisRisco?.leilaoFinanceira) {
    items.push({
      id: 'leilao_financeira',
      label: 'Documentação de leilão de financeira',
      reason: 'Confirme a baixa da alienação fiduciária no CRLV, débitos/multas do período de inadimplência e o tempo que o carro ficou retido antes do leilão.',
    });
  }

  const age = getVehicleAge(veiculo);
  const km = getVehicleKm(veiculo, scenario);
  if (!age || !km || !riscoKm) return items;

  const tc = String(veiculo?.tipoCambio || '').toLowerCase();
  const highUsage = riscoKm.level === 'intense' || riscoKm.level === 'very-high';

  if (age >= 4 || km >= 80000) {
    items.push({
      id: 'velas',
      label: 'Velas de ignição',
      reason: 'Confirme com o vendedor se já foram substituídas.',
    });
  }

  if (age >= 2 || km >= 40000) {
    items.push({
      id: 'freio',
      label: 'Fluido de freio',
      reason: 'Confirme se já foi substituído conforme o manual.',
    });
  }

  if (age >= 3) {
    items.push({
      id: 'arrefecimento',
      label: 'Fluido de arrefecimento',
      reason: 'Vale confirmar a última troca com o vendedor.',
    });
  }

  if (age >= 5 || km >= 100000) {
    items.push({
      id: 'correias',
      label: 'Correias',
      reason: 'Confirme se já foram substituídas ou estão dentro do prazo.',
    });
  }

  if (km >= 80000 || highUsage) {
    items.push({
      id: 'suspensao',
      label: 'Suspensão e amortecedores',
      reason: 'Vale confirmar o estado e histórico de substituição.',
    });
  }

  if ((tc === 'automatico' || tc === 'cvt') && age >= 5) {
    items.push({
      id: 'cambio',
      label: tc === 'cvt' ? 'Fluido do câmbio CVT' : 'Fluido do câmbio automático',
      reason: 'Confirme se a troca do fluido foi realizada no prazo.',
    });
  }

  return items;
}

export function getRecommendedSellerQuestions(veiculo, checklist) {
  const checklistIds = new Set((checklist || []).map((i) => i.id));
  const prioritized = [];

  if (veiculo?.sinaisRisco?.leilaoFinanceira) {
    for (const q of LEILAO_FINANCEIRA_QUESTIONS) {
      if (!prioritized.some((p) => p.id === q.id)) prioritized.push(q);
    }
  }

  const always = ['historico', 'notas', 'oleo'];
  for (const id of always) {
    const q = BASE_SELLER_QUESTIONS.find((item) => item.id === id);
    if (q) prioritized.push(q);
  }

  if (checklistIds.has('freio')) {
    const q = BASE_SELLER_QUESTIONS.find((item) => item.id === 'freio');
    if (q && !prioritized.some((p) => p.id === q.id)) prioritized.push(q);
  }

  for (const q of BASE_SELLER_QUESTIONS) {
    if (!prioritized.some((p) => p.id === q.id)) prioritized.push(q);
  }

  return prioritized;
}

function buildFinancialSummaryText(analysis, summary) {
  if (!analysis) return 'Selecione um cenário para ver a situação financeira.';
  if (analysis.semMeta) {
    return 'Meta de lazer não configurada — configure na aba Metas para análise completa de viabilidade.';
  }
  if (analysis.isViavel) {
    const sobra = analysis.margemLazer - analysis.metaLazer;
    return `Cenário viável: margem de lazer de ${formatCurrency(analysis.margemLazer)}, com ${formatCurrency(sobra)} acima da meta.`;
  }
  if (analysis.custosFixosInsuficientes) {
    return 'Custos operacionais inviabilizam a compra mesmo sem parcela — avalie um veículo com menor custo mensal.';
  }
  return `Cenário com déficit de ${formatCurrency(analysis.deficit)}/mês em relação à meta de lazer.`;
}

function buildUsageSummaryText(usage) {
  if (!usage) return 'Complete ano e quilometragem na Garagem para analisar o padrão de uso.';
  const kmAno = Math.round(usage.mediaKmAno).toLocaleString('pt-BR');
  return `${usage.label} — média de ${kmAno} km/ano.`;
}

function buildVerificationSummaryText(preventive, checklist) {
  if (!preventive) return 'Dados insuficientes para verificações preventivas.';
  const topItems = (checklist || []).slice(0, 3).map((i) => i.label);
  const itemsText = topItems.length > 0 ? ` Priorize: ${topItems.join(', ')}.` : '';
  return `Saúde preventiva: ${preventive.label}.${itemsText}`;
}

function buildConclusionText(analysis, veiculo) {
  const rating = veiculo?.rating?.letra;
  const isGoodRating = rating === 'A' || rating === 'B';
  const isViavel = analysis?.isViavel;

  if (isViavel && isGoodRating) {
    return `Este veículo combina viabilidade financeira com Rating ${rating}. Antes de fechar, valide o histórico de manutenção com o vendedor — isso não substitui uma inspeção mecânica, mas reduz riscos na decisão.`;
  }

  if (isViavel) {
    return 'O cenário é financeiramente viável. Valide o histórico de manutenção e confirme os itens preventivos com o vendedor antes de fechar negócio.';
  }

  if (analysis && !analysis.semMeta && !analysis.isViavel) {
    return 'O cenário ainda precisa de ajustes financeiros. Mesmo assim, valide o histórico de manutenção — um bom preço não compensa surpresas mecânicas.';
  }

  return 'Valide o histórico de manutenção com o vendedor antes de fechar. Esta análise orienta verificações preventivas, mas não substitui uma inspeção técnica.';
}

export function buildExecutiveSummary({ analysis, summary, usage, preventive, checklist, veiculo }) {
  return {
    financial: buildFinancialSummaryText(analysis, summary),
    usage: buildUsageSummaryText(usage),
    verifications: buildVerificationSummaryText(preventive, checklist),
    conclusion: buildConclusionText(analysis, veiculo),
  };
}
