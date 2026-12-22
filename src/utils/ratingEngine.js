/**
 * Motor de Rating de Veículos
 *
 * Implementação fiel ao documento "Regras de Negócio — Rating de Veículos Usados/Seminovos".
 * Todas as funções são puras. Nenhum critério foi inventado ou aproximado fora do documento.
 *
 * Auto-mapeamentos documentados:
 *  - tipoCambio 'automatico' → automatico_at (AT convencional)
 *  - tipoCambio 'cvt' + marca Honda|Nissan → cvt_consolidado; demais marcas → cvt_outros
 *  - historicoDocumentado: boolean legado true→'completo', false→'nenhum'
 *  - marca: normalização de acentos/caixa para chave do dicionário
 */

// ---------------------------------------------------------------------------
// 3.1 Ano do veículo (peso 25%)
// ---------------------------------------------------------------------------
export function pontuarAno(ano) {
  const a = Number(ano);
  // 2023 e mais novos (inclui 0 km / seminovos recentes) recebem nota máxima.
  // Sem esta guarda, carros 2024+ caíam no fallback e pontuavam 20 (o pior).
  if (a >= 2023) return 100;
  const tabela = { 2022: 95, 2021: 88, 2020: 80, 2019: 65, 2018: 50, 2017: 35 };
  return tabela[a] ?? 20;
}

// ---------------------------------------------------------------------------
// 3.2 KM/Ano — uso médio (peso 20%)
// ---------------------------------------------------------------------------
export function pontuarKmAnual(kmTotal, anoCarro) {
  const anoAtual = new Date().getFullYear();
  const anos = Math.max(anoAtual - Number(anoCarro), 1);
  const kmAnual = Number(kmTotal) / anos;
  if (kmAnual <= 10000) return 100;
  if (kmAnual <= 14000) return 85;
  if (kmAnual <= 20000) return 65;
  if (kmAnual <= 30000) return 40;
  return 10;
}

// ---------------------------------------------------------------------------
// 3.3 Quilometragem absoluta (peso 15%)
// ---------------------------------------------------------------------------
export function pontuarKmAbsoluto(km) {
  const k = Number(km);
  if (k <= 40000) return 100;
  if (k <= 70000) return 80;
  if (k <= 100000) return 55;
  if (k <= 130000) return 30;
  return 10;
}

// ---------------------------------------------------------------------------
// 3.4 Taxa de juros do mercado (peso 15%)
// taxa recebida em decimal (ex: 0.0195 = 1,95% a.m.)
// ---------------------------------------------------------------------------
export function pontuarTaxa(taxaMensal) {
  const t = Number(taxaMensal);
  if (t <= 0.0195) return 100;
  if (t <= 0.0201) return 90;
  if (t <= 0.0217) return 75;
  if (t <= 0.0243) return 55;
  if (t <= 0.0275) return 35;
  return 15;
}

// ---------------------------------------------------------------------------
// 3.5 Confiabilidade da marca (peso 10%)
// ---------------------------------------------------------------------------
const CONFIABILIDADE_MARCA = {
  toyota: 100,
  honda: 100,
  hyundai: 75,
  kia: 75,
  volkswagen: 75,
  chevrolet: 75,
  fiat: 60,
  nissan: 60,
  renault: 60,
  peugeot: 45,
  citroen: 45,
  chery: 35,
  jac: 35,
  ford: 20,
};

function normalizarMarca(marca) {
  return String(marca || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/caoa\s+chery/i, 'chery')
    .replace(/citro[eë]n/i, 'citroen')
    .trim();
}

export function pontuarMarca(marca) {
  const chave = normalizarMarca(marca);
  return CONFIABILIDADE_MARCA[chave] ?? 35; // default conservador (classe E)
}

// ---------------------------------------------------------------------------
// 3.6 Tipo de câmbio (peso 7%)
// Auto-map: tipoCambio vem como 'automatico' | 'manual' | 'cvt'
// CVT consolidado se marca ∈ {Honda, Nissan}
// ---------------------------------------------------------------------------
const MARCAS_CVT_CONSOLIDADO = ['honda', 'nissan'];

export function pontuarCambio(tipoCambio, marca) {
  const tc = String(tipoCambio || '').toLowerCase();
  if (tc === 'automatico') return 100;
  if (tc === 'manual') return 60;
  if (tc === 'cvt') {
    const marcaNorm = normalizarMarca(marca);
    return MARCAS_CVT_CONSOLIDADO.includes(marcaNorm) ? 90 : 65;
  }
  // Valores granulares futuros (caso o campo seja expandido)
  if (tc === 'cvt_consolidado') return 90;
  if (tc === 'cvt_outros') return 65;
  if (tc === 'amt') return 50;
  return 60;
}

// ---------------------------------------------------------------------------
// 3.7 Histórico documentado (peso 5%)
// Aceita string de 4 níveis; compatível com boolean legado
// ---------------------------------------------------------------------------
export function pontuarHistorico(historicoDocumentado) {
  // backward-compat com boolean legado
  if (historicoDocumentado === true) return 100;
  if (historicoDocumentado === false) return 20;
  const tabela = { completo: 100, parcial: 60, vistoria: 40, nenhum: 20 };
  return tabela[historicoDocumentado] ?? 20;
}

// ---------------------------------------------------------------------------
// 3.8 Tipo de vendedor (peso 3%)
// ---------------------------------------------------------------------------
export function pontuarVendedor(tipoVendedor) {
  if (tipoVendedor === 'loja') return 80;
  if (tipoVendedor === 'pessoa_fisica') return 70;
  return 70;
}

// ---------------------------------------------------------------------------
// 0. Filtro de elegibilidade — leilão de sinistro/seguradora e repasse
// bloqueiam o cadastro (risco estrutural/documental grave). Leilão de
// financeira (busca e apreensão por inadimplência) NÃO bloqueia — é tratado
// como ajuste + alerta no score, pois não indica dano estrutural.
// ---------------------------------------------------------------------------
export function verificarElegibilidade(veiculo) {
  const sinais = veiculo?.sinaisRisco || {};

  if (sinais.leilaoSinistro) {
    return {
      elegivel: false,
      motivo: 'Leilão de sinistro/seguradora — indício de dano estrutural grave. Veículo não elegível para análise de rating.',
    };
  }

  if (sinais.repasse) {
    return {
      elegivel: false,
      motivo: 'Repasse — alto risco de sinistro ou leilão oculto. Veículo não elegível para análise de rating.',
    };
  }

  return { elegivel: true };
}

// ---------------------------------------------------------------------------
// 4. Rating letra
// ---------------------------------------------------------------------------
export function getRatingLetra(score) {
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

// ---------------------------------------------------------------------------
// 5.2 Desvio do valor FIPE/WebMotors (alertas — não entra no score ponderado)
// ---------------------------------------------------------------------------
export const DESVIO_FIPE_ACIMA_THRESHOLD = 0.10;
export const DESVIO_FIPE_ABAIXO_THRESHOLD = -0.15;

export function calcularDesvioFipe(valorVeiculo, valorFipe) {
  const preco = Number(valorVeiculo);
  const fipe = Number(valorFipe);
  if (!preco || !fipe || fipe <= 0) return null;
  return (preco - fipe) / fipe;
}

export function formatDesvioFipePct(desvio) {
  if (desvio == null) return null;
  const pct = Math.round(desvio * 100);
  const sinal = pct > 0 ? '+' : '';
  return `${sinal}${pct}%`;
}

export function getDesvioFipeStatus(desvio) {
  if (desvio == null) return null;
  if (desvio > DESVIO_FIPE_ACIMA_THRESHOLD) return 'acima';
  if (desvio < DESVIO_FIPE_ABAIXO_THRESHOLD) return 'abaixo';
  return 'normal';
}

// ---------------------------------------------------------------------------
// 5. Alertas automáticos (independentes do score)
// ---------------------------------------------------------------------------
export function getAlertas(veiculo) {
  const alertas = [];
  const kmTotal = Number(veiculo.kmAtual) || 0;
  const ano = Number(veiculo.ano) || 0;
  const marca = normalizarMarca(veiculo.marca);
  const anoAtual = new Date().getFullYear();
  const kmAnual = kmTotal / Math.max(anoAtual - ano, 1);

  if (kmAnual > 25000)
    alertas.push('KM/ano muito alto — possível uso como aplicativo ou frota');

  if (kmTotal > 150000)
    alertas.push('Quilometragem elevada — risco alto de manutenção próxima');

  if (ano > 0 && ano <= 2016)
    alertas.push('Veículo com mais de 8 anos — peças envelhecidas pelo tempo');

  if (marca === 'ford')
    alertas.push('Ford saiu do Brasil — peças e assistência podem ser limitadas');

  if (veiculo.sinaisRisco?.leilaoFinanceira)
    alertas.push(
      'Passagem por leilão de financeira (busca e apreensão) — verifique a baixa da alienação fiduciária no CRLV, débitos/multas do período de inadimplência e possível lacuna de manutenção antes da retomada.'
    );

  const desvioFipe = calcularDesvioFipe(veiculo.valorVeiculo, veiculo.valorFipe);
  if (desvioFipe != null && desvioFipe > DESVIO_FIPE_ACIMA_THRESHOLD) {
    const pct = Math.round(desvioFipe * 100);
    alertas.push(
      `Anunciado ${pct}% acima da FIPE/WebMotors — pouca margem de negociação, avalie se o preço reflete algo fora da ficha (baixa km, histórico impecável) antes de aceitar.`
    );
  }
  if (desvioFipe != null && desvioFipe < DESVIO_FIPE_ABAIXO_THRESHOLD) {
    const pct = Math.abs(Math.round(desvioFipe * 100));
    alertas.push(
      `Anunciado ${pct}% abaixo da FIPE/WebMotors — investigue o motivo antes de negociar (mecânica oculta, sinistro não declarado, documentação); preço muito abaixo do mercado sem explicação é sinal de atenção.`
    );
  }

  return alertas;
}

// ---------------------------------------------------------------------------
// Pilares para o Raio-X
// ---------------------------------------------------------------------------
function statusPilar(pontos) {
  if (pontos >= 70) return 'forte';
  if (pontos >= 50) return 'neutro';
  return 'fraco';
}

const INTERPRETACOES = {
  ano: (p) =>
    p >= 88 ? 'Veículo recente, depreciação controlada' :
    p >= 65 ? 'Veículo com alguns anos, atenção à manutenção' :
    'Veículo antigo — maior risco de peças e desgaste',
  kmAnual: (p) =>
    p >= 85 ? 'Uso médio saudável (≤ 14 mil km/ano)' :
    p >= 65 ? 'Uso acima da média — atenção' :
    'Uso intenso — possível aplicativo ou frota',
  kmAbsoluto: (p) =>
    p >= 80 ? 'Quilometragem baixa, boa conservação' :
    p >= 55 ? 'Quilometragem moderada' :
    'Quilometragem elevada — revisões iminentes',
  taxa: (p) =>
    p >= 90 ? 'Juros excelentes — banco confia no veículo' :
    p >= 55 ? 'Taxa compatível com o mercado' :
    'Taxa alta — proxy de risco elevado do veículo',
  marca: (p) =>
    p >= 75 ? 'Marca com boa confiabilidade e peças acessíveis' :
    p >= 60 ? 'Confiabilidade média — manutenção aceitável' :
    'Confiabilidade menor — peças ou rede limitadas',
  cambio: (p) =>
    p >= 90 ? 'Câmbio com alta demanda e boa valorização' :
    p >= 60 ? 'Câmbio com manutenção simples' :
    'Câmbio com menor demanda ou maior custo de reparo',
  historico: (p) =>
    p >= 100 ? 'Histórico completo documentado — excelente' :
    p >= 60 ? 'Histórico parcial — verifique os registros' :
    'Sem histórico — risco de manutenção oculta',
  vendedor: (p) =>
    p >= 80 ? 'Loja com garantia legal de 90 dias' :
    'Pessoa física — sem garantia formal, preço geralmente menor',
};

// ---------------------------------------------------------------------------
// Função principal
// ---------------------------------------------------------------------------
// Ajuste fixo aplicado fora do somatório ponderado dos 8 pilares — reflete
// risco documental/histórico (baixa de alienação, débitos, lacuna de
// manutenção), não risco mecânico. Por isso não entra como pilar normal.
export const AJUSTE_LEILAO_FINANCEIRA = -8;

export function calcularRating(veiculo, taxaMensal) {
  const elegibilidade = verificarElegibilidade(veiculo);
  if (!elegibilidade.elegivel) {
    return {
      elegivel: false,
      motivo: elegibilidade.motivo,
      score: null,
      letra: null,
      alertas: [],
      pilares: [],
      taxaUsada: taxaMensal,
      calculatedAt: Date.now(),
    };
  }

  const ano = Number(veiculo.ano) || 0;
  const kmTotal = Number(veiculo.kmAtual) || 0;

  const pontos = {
    ano: pontuarAno(ano),
    kmAnual: pontuarKmAnual(kmTotal, ano),
    kmAbsoluto: pontuarKmAbsoluto(kmTotal),
    taxa: pontuarTaxa(taxaMensal),
    marca: pontuarMarca(veiculo.marca),
    cambio: pontuarCambio(veiculo.tipoCambio, veiculo.marca),
    historico: pontuarHistorico(veiculo.historicoDocumentado),
    vendedor: pontuarVendedor(veiculo.tipoVendedor),
  };

  const pesos = {
    ano: 0.25,
    kmAnual: 0.20,
    kmAbsoluto: 0.15,
    taxa: 0.15,
    marca: 0.10,
    cambio: 0.07,
    historico: 0.05,
    vendedor: 0.03,
  };

  const labels = {
    ano: 'Ano do veículo',
    kmAnual: 'KM/Ano (uso médio)',
    kmAbsoluto: 'Quilometragem absoluta',
    taxa: 'Taxa de juros',
    marca: 'Confiabilidade da marca',
    cambio: 'Tipo de câmbio',
    historico: 'Histórico documentado',
    vendedor: 'Tipo de vendedor',
  };

  const scoreRaw = Object.keys(pesos).reduce(
    (acc, chave) => acc + pontos[chave] * pesos[chave],
    0
  );

  const temLeilaoFinanceira = Boolean(veiculo.sinaisRisco?.leilaoFinanceira);
  const ajusteLeilaoFinanceira = temLeilaoFinanceira ? AJUSTE_LEILAO_FINANCEIRA : 0;
  const score = Math.max(0, Math.min(100, Math.round(scoreRaw) + ajusteLeilaoFinanceira));
  const letra = getRatingLetra(score);
  const alertas = getAlertas(veiculo);

  const pilares = Object.keys(pesos).map((chave) => ({
    chave,
    label: labels[chave],
    peso: pesos[chave],
    pontos: pontos[chave],
    contribuicao: Math.round(pontos[chave] * pesos[chave] * 10) / 10,
    interpretacao: INTERPRETACOES[chave]?.(pontos[chave]) ?? '',
    status: statusPilar(pontos[chave]),
  }));

  // Ajuste "origem" — não é um pilar ponderado, aparece no Raio-X como
  // linha informativa separada para deixar claro que o desconto vem de um
  // sinal de risco declarado, não de um atributo mecânico do veículo.
  if (temLeilaoFinanceira) {
    pilares.push({
      chave: 'origem',
      label: 'Ajuste — Leilão de financeira',
      peso: null,
      pontos: null,
      contribuicao: ajusteLeilaoFinanceira,
      interpretacao: 'Busca e apreensão por inadimplência do dono anterior — risco documental/histórico, não estrutural.',
      status: 'fraco',
    });
  }

  return {
    elegivel: true,
    score,
    letra,
    alertas,
    pilares,
    ajustes: { leilaoFinanceira: ajusteLeilaoFinanceira },
    taxaUsada: taxaMensal,
    calculatedAt: Date.now(),
  };
}
