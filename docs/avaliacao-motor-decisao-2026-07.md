# Avaliação — App como Motor de Decisão de Compra de Carro

> Avaliação técnica completa (jul/2026) do app como um todo, com foco no **simulador de cenários** e no **car hunter**. Objetivo pedido: transformar o app num *motor de decisão* que avalie ao máximo o carro, o cenário financeiro, o anúncio, os riscos e gastos; ache custo-benefício; e mitigue risco financeiro.
>
> Base: leitura de `src/utils/*`, `src/components/*`, `scripts/webmotors/*` e docs de regras. Cada afirmação cita `arquivo:linha`.

---

## 1. Diagnóstico geral

**O que o app já é (e faz bem):**

- Motor de **rating** de 8 pilares ponderados, calibrado e documentado (`ratingEngine.js`).
- Simulador de **financiamento** correto na parcela (Price/juros compostos, validado contra simulações reais — `calculations.js:279`, doc financiamento §6).
- Camada de **viabilidade** boa: resolve a entrada necessária para uma parcela-alvo e projeta timeline por aporte (`scenarioViability.js`).
- **Central de decisão** com melhor oportunidade, ranking, situação financeira, plano de ação, pontos de atenção (`Dashboard.jsx`, `decisionCenter.js`) — a `proposta-reformulacao.md` foi 100% implementada.
- **Car hunter** sólido em coleta e dedup cross-lane, com regras de descarte de risco (`scripts/webmotors/triage.py`).

**O gap central (a dor descrita):** o app hoje **calcula bem, mas ainda não "decide" nem quantifica risco/custo real.** Faltam justamente os eixos que dominam uma compra de usado:

1. **Custo real de posse (TCO)** — depreciação/revenda não existem em lugar nenhum; é o maior custo de um usado e não entra em nenhuma conta.
2. **Custo verdadeiro do crédito** — o "CET" exibido é fictício (taxa + constante), e ainda é usado para escolher o melhor cenário.
3. **Recomendação única** — há *dois* "melhores" (rating vs. custo-benefício) que podem discordar, sem reconciliação.
4. **Análise de anúncio rasa** — resume-se a FIPE% + keywords; dados ricos já coletados são descartados.

O resto deste documento detalha bugs, gaps por subsistema e um backlog priorizado.

---

## 2. Bugs e correções (fazer primeiro — baixo custo, alto risco se ignorado)

| # | Severidade | Bug | Local | Efeito |
|---|---|---|---|---|
| B1 | 🔴 Alta | **Carros 2024/2025/2026 recebem nota 20 no pilar Ano** (o pior). A tabela só vai até 2023; `tabela[2024] ?? 20`. | `ratingEngine.js:18-19` | Um seminovo recentíssimo é rebaixado artificialmente em 25% do rating. Quebra a premissa "carro mais novo é melhor". |
| B2 | 🔴 Alta | **Backup gerado pelo app não reimporta.** Grava `version 3`, aceita só `[1,2]` → lança "Versão não reconhecida". | `defaults.js:151` vs `StorageAdapter.js:106` | Perda de dados: usuário exporta backup e não consegue restaurar. |
| B3 | 🔴 Alta | **"Melhor cenário" é escolhido por CET fictício.** `resolveBestScenario` ordena por `cetEstimado = taxa + spread fixo`; ignora que Itaú isento de tarifa tem custo efetivo menor. | `scenarioHelpers.js:31`, `calculations.js:345` | O cenário rotulado "melhor" (que vira o rating do carro) pode estar errado. |
| B4 | 🟠 Média | **Rascunhos de cenário somem no reload.** `migrateAppData` apaga todo cenário sem `parcela` a cada boot. | `migrateAppData.js:88-90` | Trabalho perdido; `hasDrafts` só vive na sessão. |
| B5 | 🟠 Média | **Ano-base inconsistente:** rating usa `new Date()`, custo/saúde fixam `2026`. | `ratingEngine.js:26` vs `calculations.js:202`, `vehiclePreventiveHealth.js:4` | A partir de 2027, km/ano do rating e do custo divergem para o mesmo carro. |
| B6 | 🟠 Média | **`getConfortoParcela` com limites absolutos** (800/950/1100) hardcoded, sem relação com a renda. | `calculations.js:267-274` | Incoerente com o resto do app (que é relativo à sobra livre); erra para rendas altas/baixas. |
| B7 | 🟡 Baixa | **Threshold de fotos divergente:** `≥4` na análise vs `≥3` no import do hunter. | `listingQuality.js:50` vs `mapOpportunityToVeiculo.js:104` | Mesma foto-quantidade classificada diferente. |
| B8 | 🟡 Baixa | **`fipe_percent` truncado a int:** `95.9%` vira `95` e não dispara lead quente (`<95`). | `normalize.py:200` | Perde leads na fronteira exata. |
| B9 | 🟡 Baixa | **`HOT-PARADO` marca todo veículo como lead quente** incondicionalmente (dias-no-ar nem vem no contrato de import). | `triage.py:223`, `import_contract.py:64` | Infla o bundle importado com falso "quente". |
| B10 | 🟡 Baixa | **IOF flat 3,12% independente do prazo.** 36x e 60x recebem o mesmo IOF; real cresce com dias. | `calculations.js:327` | Subestima custo de prazos longos. |
| B11 | 🟡 Baixa | **Código morto / dívida:** `SensitivityAnalysis.jsx` provável órfão; ranking duplicado em 3 lugares (`decisionCenter.js:21`, `garageSort.js:53`, `ActionPlanPanel.jsx:72`); aliases legados em `calcScenarioSummary`. | vários | Risco de divergência de lógica. |
| B12 | 🔴 Alta | **Falha silenciosa de busca no Car Hunter — descoberta em incidente real.** `SearchResult.errors` (ex. "HTTP 401 na página 1") era capturado por lane mas **nunca lido** por `runner.py`/`report.py`; uma falha de auth/bloqueio produzia um report com "poucos/nenhum achado", indistinguível de "mercado sem carro bom". | `search_service.py` (captura), `runner.py`/`report.py` (antes: descartava) | **Corrigido** ✅ jul/2026 — ver §3.1. |

---

## 3.1 Incidente real e correção — falha silenciosa de busca (B12)

**Contexto:** um Peugeot 2008 Allure 2022 (rating A, achado legítimo) ficou só 4 dias no ar e foi vendido antes de ser importado. Investigação retroativa nos reports de 18–22/07 mostrou que **as lanes já cobriam esse perfil desde o dia 1** (`OBV-55K`, `NET-SEM-REVISAO`) — o problema não era lane faltando.

**Causa raiz:** comparando os reports salvos —

| Data | Lanes | Veículos encontrados | Duração | Situação |
|---|---|---|---|---|
| 19/07 | 20 | 197 | 14,4s | Saudável |
| **21/07** | **27** | **3** | **8s** | 🔴 **Falha silenciosa** (0,11 veículo/lane) |
| 22/07 | 27 | 233 | 23s | Saudável — carro finalmente capturado, já vendido pouco depois |

27 buscas reais não terminam em 8s — é a assinatura de erro de auth/bloqueio (401/403/429) atingindo quase todas as lanes quase instantaneamente. `SearchResult.errors` já capturava isso, mas nada no pipeline persistia ou exibia — o report de 21/07 só mostrou "3 descartados, nada relevante", indistinguível de um dia real sem achados.

**Correção implementada:**
- `runner.py`: `_lane_health_entries()` extrai por lane os erros HTTP + veículos retornados; `_build_search_health()` aplica heurística de 2 evidências independentes — (1) qualquer lane com erro HTTP explícito, (2) produtividade média < 2 veículos/lane **só quando `lanes_run ≥ 5`** (evita falso positivo em lanes estreitas isoladas, ex. `ACH-2014`). Resultado vira `meta["health"]` no report.
- `report.py`: `build_report_view` insere seção `kind: "warning"` no topo quando `health.status == "suspicious"`; `render_view_as_markdown` renderiza como blockquote `⚠️`.
- Testes: `test_search_health.py` (16 casos) + **validação retroativa contra os dados reais** — a heurística reproduz `suspicious` para 21/07 (0,11 veículo/lane) e `ok` para 19/07 e 22/07, sem falso positivo.

**Efeito:** a próxima vez que a busca falhar (auth expirada, bloqueio anti-bot, rate limit), o report vai avisar explicitamente em vez de parecer um dia sem oportunidades — fechando a janela de "carro bom vendido enquanto o pipeline estava cego".

---

## 3. Simulador financeiro — avaliar ao máximo o cenário financeiro

**Já produz:** parcela (Price, correto), saldo financiado (PV com IOF+tarifas), total pago, custo financeiro, conforto da parcela, prazo máximo por ano, sensibilidade (só da parcela), viabilidade (entrada necessária + timeline), decomposição de custo mensal.

**Gaps (ordenados por impacto na decisão):**

1. **Depreciação e valor de revenda — ausente por completo.** Nenhum `grep` encontra. Para um usado, a depreciação costuma superar os juros. Sem isto não há TCO real nem alerta de **equity negativo** (dever mais que o carro vale — risco alto em 60x).
2. **CET real (IRR) — não existe.** O exibido é `taxa + 0,45pp` (`calculations.js:345`), decorativo, e rotulado "CET a.m." quando CET é anual (`ScenarioFinancingTab.jsx:93`). Precisa ser a TIR do fluxo entrada→parcelas.
3. **À vista vs. financiado — nunca comparado.** A taxa (~2%/mês ≈ 27%/ano) supera muito qualquer rendimento; o custo de financiar vs. esperar/pagar à vista não é quantificado.
4. **Custo de oportunidade da entrada** — o valor parado na entrada não tem rendimento alternativo modelado.
5. **Amortização / quitação antecipada** — sem tabela de amortização, sem split juros/principal, sem simular quitar antes.
6. **Sensibilidade unidimensional** — varia só a parcela (variável *derivada*); não varia taxa, prazo, entrada ou preço.
7. **Comparação de bancos lado a lado** — exige criar cenários separados; sem painel comparativo direto.
8. **Taxa por perfil de crédito** — só ano+banco; o próprio doc (§10) admite erro de até ~R$200/mês por convênio de loja. Falta banda de incerteza.

---

## 4. Rating & avaliação do carro / risco / gastos

**Já produz:** 8 pilares (ano 25%, km/ano 20%, km absoluto 15%, taxa 15%, marca 10%, câmbio 7%, histórico 5%, vendedor 3%), letra A–D, Raio-X por pilar, ajuste −8 para leilão de financeira, bloqueio por sinistro/repasse, alertas de FIPE/km, saúde preventiva (checklist por idade/km), estimativas de IPVA/seguro/manutenção como % do valor.

**Gaps (avaliar ao máximo o carro e os gastos):**

1. **Custo real de peças/manutenção por modelo** — hoje é % genérico do valor (`calculations.js:220`), igual para Toyota e Chery de mesmo preço. Deveria variar por marca/motorização.
2. **IPVA por UF** — fixo 4% nacional (`calculations.js:208`); sem isenção por idade estadual.
3. **Seguro por modelo/perfil** — só função de valor+idade (`calculations.js:212`); ignora índice de roubo, CEP, grupo tarifário, perfil do condutor.
4. **Revisão oficial por km do fabricante** — checklist usa faixas genéricas (`vehiclePreventiveHealth.js:194`), não a tabela real (correia dentada vs. corrente muda tudo no custo).
5. **Recall** — nenhuma verificação.
6. **Procedência real** — depende de 3 checkboxes manuais; sem laudo cautelar/consulta placa/Detran (o doc §0 lista mas não implementa).
7. **Desvalorização por modelo** — desvio FIPE é só alerta pontual (`ratingEngine.js:231`); não projeta curva de depreciação nem melhor momento de revenda.
8. **Confiabilidade por motorização** — marca agregada (`ratingEngine.js:65`); não distingue motor problemático (ex. família de câmbio com defeito conhecido).
9. **Combustível 100% manual** — nenhum estimador a partir de consumo × km/ano × preço.
10. **FIPE fora do score** — um carro caríssimo acima da FIPE pode ter rating A (por design, mas questionável para um motor de decisão).

---

## 5. Car hunter & análise de anúncio

**Já produz:** coleta multi-lane, dedup cross-lane por fingerprint, classificação lead_quente/achado/óbvio/rebaixar/descartado, FIPE%, sinais de risco por keyword+flags (`Auction`/`alienado`), atenção (repasse/sem garantia), nº fotos, tempo no ar (só na análise manual).

**Gaps (avaliar o anúncio, achar custo-benefício, mitigar risco):**

1. **Histórico de variação de preço — inexistente.** Cada varredura sobrescreve o preço (`mapOpportunityToVeiculo.js:132`); não detecta "baixou R$3k em 20 dias" (o sinal mais forte de negociação).
2. **Comparação com anúncios similares — ausente.** FIPE% é o único benchmark; os dados de toda a lane estão em memória (`search_lanes`) mas não viram percentis de preço/km. "Este está no p20 de preço da categoria" seria trivial e poderoso.
3. **Score km × idade — ausente.** Só há corte fixo de 70k (`report.py:22`); não sinaliza km baixo demais (adulteração) nem alto.
4. **"Preço bom demais" — não sinalizado.** FIPE `<75%` costuma indicar sinistro/leilão não declarado; hoje vira *lead quente*, deveria virar *atenção*.
5. **Sinais nativos desperdiçados:** `GoodDeal` da Webmotors é coletado (`normalize.py:201`) e **nunca usado**; `CreatedDate` (dias no ar) é descartado no contrato Python (`import_contract.py:64`), então a lane `HOT-PARADO` nunca tem o dado que a justifica; `Optionals`/`FinalPlate`/`Fuel` coletados e não pontuados.
6. **Dedup frágil** — fingerprint exige preço(int)+km idênticos (`triage.py:416`); a mesma unidade em duas lojas com R$500 de diferença não colapsa (falso negativo).
7. **NLP rudimentar** — só substring de keywords; não extrai "único dono", "IPVA pago", "pneus novos", urgência de venda; e substring puro pode gerar falso positivo de risco.
8. **Cobertura invisível** — `total_reported` vs `total_returned` coletado (`search_service.py:180`) mas não exposto ("varremos 141 de 890").

---

## 6. Central de decisão — de "dashboard" para "motor"

**Gaps:**

1. **Sem recomendação final única.** `compareByDecisionRank` (`decisionCenter.js:21-33`) é ranking essencialmente por rating; custo/parcela/TCO não entram. O toggle "melhor rating" vs "melhor custo-benefício" pode apontar carros diferentes sem reconciliar.
2. **Ranking não é multi-critério.** A "tabela comparativa lado a lado" prevista em `implementation_plan.md:134` **nunca foi implementada**.
3. **Sem trade-offs explícitos** — falta o texto "Carro A tem rating +12 mas custa R$180/mês a mais que B" (o scatter existe mas exige interpretação).
4. **Viabilidade fora do ranking** — um cenário inviável (não atende meta) ainda pode aparecer em #1.
5. **Custo-benefício usa custo mensal, não TCO total** — não projeta parcela×prazo + operacional + depreciação − revenda no horizonte de posse.
6. **Sem pesos configuráveis** — não dá para o usuário priorizar economia vs. qualidade.

---

## 7. Backlog priorizado

### P0 — Correções (1 sprint curto)
- [x] **B1** `pontuarAno` cobre 2024–2026 (guarda `a >= 2023 → 100`) — `ratingEngine.js:17`. ✅ jul/2026
- [x] **B2** backup aceita version 3 (`SUPPORTED_BACKUP_VERSIONS = [1,2,3]`) — `StorageAdapter.js:108`. ✅
- [x] **B3** melhor cenário por menor taxa, desempate por `custoFinanceiro` real (não mais CET fictício) — `scenarioHelpers.js:23`. ✅
- [x] **B4** rascunhos preservados no boot (só remove órfãos) — `migrateAppData.js:88`. ✅
- [x] **B5** ano-base único via `anoBase()`; `calculations.js` e `vehiclePreventiveHealth.js` alinhados. ✅
- [x] **B7** limite de fotos unificado (`≥4 = poucas`) — `mapOpportunityToVeiculo.js:104`. ✅
- [ ] **B6** conforto da parcela relativo à renda — **adiado**: exige threading da renda em `calcularFinanciamento` (muda assinatura); é ajuste de produto, não bug de crash. Decidir faixas (% da renda) antes.
- [ ] **B8** `fipe_percent` como float — **adiado**: impacto real ~nulo (truncamento por piso só torna `< limiar` mais provável, nunca exclui lead) e mudaria o formato do report. Baixa prioridade.
- [x] **B9** `HOT-PARADO` só vira lead quente com dias-no-ar ≥ 60 (gate `_dias_no_ar` em `triage.py`) — resolvido junto do F6 (propagação de `CreatedDate`). ✅ jul/2026
- [ ] **B10** IOF por prazo (fórmula por dias) — **adiado**: é mudança de modelagem; entra junto do F1.

### P1 — Núcleo do motor de decisão (maior ROI)
- [x] **F1. CET real (IRR)** do fluxo crédito→parcelas, a.m. + a.a., comparável entre bancos. `calcularCET` em `calculations.js`; substitui o CET fictício (agora `cetEstimado` = CET real, `cetAnual` adicionado e persistido); rótulos mostram a.a. em `ScenarioFinancingTab`/`ScenarioViewPanel`. Testes em `calculations.test.js`. ✅ jul/2026
  - Ex.: HB20 2022 Santander 48x → CET **2,62% a.m. / 36,45% a.a.** (antigo fictício dizia 2,46%). Itaú (isento de tarifa) → 2,31% a.m. / 31,54% a.a.
  - **B10 resolvido por análise:** IOF flat 3,12% é aceitável aqui — todos os prazos ofertados (36–60m) excedem o teto de 365 dias do IOF diário, então o IOF é ~constante nessa faixa; e o CET real (IRR) captura o custo verdadeiro de qualquer forma. Sem risco à parcela calibrada (doc financiamento §6).
- [x] **F2. Depreciação + TCO real + equity negativo.** ✅ jul/2026 — `ownershipProjection.js` (funções puras + testes em `ownershipProjection.test.js`): curva de depreciação por saldo (taxa cai com a idade), valor de revenda projetado, **TCO** (desembolso − patrimônio recuperado na venda) e **custo real/mês**, saldo devedor Price mês a mês e **alerta de equity negativo** (meses underwater, quando vira positivo, gap máximo). UI: `OwnershipProjectionCard.jsx` plugado na aba Análise (`ActionPlanPanel`). Verificado no app rodando.
  - Ex. (Honda City 2020, entrada 15k, 60x): revenda projetada R$39.617 (−29,3%), TCO **R$97.183** / **R$1.620/mês real** (vs. custo mensal naive R$2.030 — o insight não-óbvio de que a revenda recupera valor). Equity: sem período negativo (entrada protege). Caso ruim testado (2024 acima da FIPE, entrada baixa, 60x): 47 meses underwater, gap máx R$7.812.
  - **Nota de modelagem:** as taxas de depreciação (13/10/7/5% a.a. por faixa de idade) são heurísticas; curva por modelo é o F8.
- [x] **F3. Score de decisão único e configurável.** ✅ jul/2026 — `decisionScore.js` (`computeDecisionRanking` + `buildDecisionTradeoff`, testes em `decisionScore.test.js`): nota composta 0–100 de 3 dimensões normalizadas (Qualidade=rating, Custo=TCO/mês por razão ao mais barato, Viabilidade=saúde financeira), com pesos por preset (Equilíbrio/Qualidade/Custo/Viabilidade). Aponta **um vencedor** com nível de confiança (delta entre 1º e 2º) e trade-off explícito vs. vice. UI: `DecisionRecommendationCard` substitui o toggle de dois "melhores" na Central de Decisão; ranking re-driven pela nota composta. Verificado no app (preset re-ranqueia ao vivo). Reconcilia o gap dos "dois melhores" e já entrega o trade-off textual do F4.
  - Órfãos removidos após a troca (jul/2026): `BestOpportunityCard.jsx`, `WhyThisScenarioCard.jsx`, e os exports `pickBestOpportunity`/`pickBestCostBenefit`/`rankScenarios` + helpers `compareByDecisionRank`/`getRatingKey`/`RATING_ORDER` em `decisionCenter.js`. Também removidos 2 imports mortos em `ActionPlanPanel.jsx`.
- [x] **F4. Comparador lado a lado.** ✅ jul/2026 — `ScenarioComparisonTable` (helper `computeComparisonBests` + teste): tabela N-a-N com Nota, Rating, Parcela, Custo real/mês, TCO, CET a.a., Saldo livre e Equity; melhor valor de cada coluna destacado em verde e o vencedor marcado com ★. Integra num só lugar as camadas do F1 (CET real), F2 (TCO/equity) e F3 (nota). Verificado no app.
- [x] **F5. À vista vs. financiado + custo de esperar.** ✅ jul/2026 — `financingComparison.js` (`compareCashVsFinanced`, `marginalEntradaBenefit`, `costOfWaiting`, `buildFinancingComparison` + testes): custo de financiar vs. à vista (R$ e % do carro), custo de oportunidade da entrada (o dinheiro na entrada "rende" o CET evitado, ~39% a.a. vs. ~12% investindo) e tabela de "custo de esperar" (juros evitados e parcela por meses de aporte acumulado). UI: `FinancingComparisonCard` na aba Análise. Verificado no app (ex.: financiar custa R$20.702 / 37,6% do carro; esperar 6 meses economiza R$6.030).

### P2 — Aprofundar avaliação (carro, anúncio, gastos)
- [~] **F6. Análise de anúncio++** — parcial ✅ jul/2026:
  - [x] **Flag "preço bom demais"** nas duas camadas: app (`isPrecoSuspeito`/`LIMIAR_FIPE_SUSPEITO` em `listingQuality.js`; alerta + `precoSuspeito` em `insights.js`, testes em `listingQuality.test.js`) e report Python (`FIPE_SUSPEITO_MAX=80` em `defaults.py`; flag em `_attention_flags` de `triage.py`). FIPE < 80% vira atenção "investigar origem (sinistro/leilão/débitos)" em vez de só "ótimo negócio". Verificado no app (FIPE 72% → alerta) e via testes (50 JS + 10 Python).
  - [x] **Propagar `CreatedDate` + `GoodDeal`** pela cadeia (`normalize.py` captura → `import_contract.py` propaga → `mapOpportunityToVeiculo.js` consome, calculando `diasNoAr`/`tempoNoAr` reais e expondo `goodDeal`). Fecha o **B9**: `HOT-PARADO` em `triage.py` agora só vira lead quente com dias-no-ar ≥ 60 (gate `_dias_no_ar`), não mais incondicionalmente. Testes: +2 JS (`importOpportunities.test.js`), 10 Python OK. ✅ jul/2026
  - [ ] Percentis de preço/km por categoria a partir dos dados já coletados na varredura.
  - [ ] Score km×idade (km incompatível com a idade → possível adulteração/desgaste).
- [ ] **F7. Histórico de preço do anúncio** — persistir série a cada varredura e detectar quedas.
- [ ] **F8. Custo de posse por modelo** — IPVA por UF, seguro por grupo tarifário, tabela de revisão oficial por km, sinal de correia vs. corrente.
- [ ] **F9. Sensibilidade multivariada** — taxa/prazo/entrada, com banda de incerteza da taxa (±0,5pp).
- [ ] **F10. Amortização + quitação antecipada** — tabela e simulação.

---

## 8. Features novas — "mostrar o não-óbvio"

Ideias que usam dados/lógica **já existentes** e entregam insight que hoje o usuário não vê:

- **"Quanto falta para subir de classe"** por pilar (km, entrada→taxa, câmbio) — o padrão já existe para histórico (`ratingInsights.js:14`), basta generalizar.
- **Custo por km rodado** (R$/km) — combina km/ano (`classificarRiscoKm`) com manutenção estimada, hoje nunca cruzados.
- **Curva de amortização** mostrando que ~metade das primeiras parcelas em 48x@2% é só juros — argumento visual pró-entrada maior.
- **Custo marginal 48x→60x** e **benefício de +R$5k de entrada** em R$ de juros poupados.
- **"Este anúncio está no percentil X de preço"** entre similares da mesma categoria/km.
- **Alerta de preço suspeito** (FIPE muito abaixo → provável sinistro não declarado).
- **Melhor momento de revenda** a partir da curva de depreciação projetada.
- **Barra de progresso "Evolução da entrada"** (atual→ideal→faltam→chega em data) — proposta em `ideias-novas-graficos.md:142`, hoje só existe como texto.

---

## 9. Recomendação de sequência

1. **Semana 1:** P0 (bugs) — corrige confiabilidade do que já existe.
2. **Semanas 2–4:** F1 (CET real) → F2 (depreciação/TCO/equity) → F3 (score único). Estes três, juntos, é o que muda o app de "calculadora" para "motor de decisão".
3. **Depois:** F4/F5 (comparação e à-vista-vs-financiado), depois P2 (anúncio e custo por modelo).

*As correções de bug e F1/F2/F3 endereçam diretamente a dor central: avaliar ao máximo o cenário financeiro, o custo real e mitigar risco (equity negativo, CET verdadeiro, custo-benefício confiável).*
