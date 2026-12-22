Documento de Especificação Funcional (PRD)
PRD – Painel de Recomendações e Planos de Ação Estágio Zero
Contexto:
Atualmente, a aba de "Análise" falha em dar direcionamento ao usuário quando um cenário de compra é classificado como "Crítico" ou "Atenção". O objetivo desta feature é substituir o conteúdo obsoleto dessa aba por um plano de ação dinâmico e otimista, focado em viabilizar a compra de forma saudável.

Objetivo:
Transformar dados financeiros restritivos em planos de metas acionáveis, projetando prazos e sugerindo alternativas de negociação (crédito e entrada).

Escopo Funcional & Componentes da Tela (Aba Análise):
A tela será dividida em duas seções principais assim que o usuário selecionar o Veículo + Cenário que deseja analisar:

Métricas de Diagnóstico (Onde o usuário está):

Exibição clara da Parcela Máxima Saudável (baseada na Meta de Lazer definida).

O gap financeiro atual (o quanto a parcela atual está invadindo a zona de risco).

Cards de Ação Dinâmicos (O caminho para alcançar):

Plano de Entrada Otimizado: Exibir o valor exato em reais (R$) necessário para ser adicionado à entrada atual para que o cenário mude de status (ex: de "Crítico" para "Confortável").

Projeção de Linha do Tempo: Cruzar o valor da entrada que falta com a "Meta de Aporte Mensal" (do Orçamento). Exibir uma linha do tempo estimando o mês e ano em que o usuário atingirá o montante se mantiver o ritmo de poupança.

Recomendação de Portabilidade/Crédito: Se o Rating do veículo (da Garagem) for classificado como Excelente/Boa Oportunidade, mas a taxa de juros (CET) inviabilizar a compra, disparar um insight sugerindo a busca por outras instituições financeiras com teto de juros recomendado.

Guardrails & Regras de Negócio:

Cenários já Viáveis: Se o cenário selecionado pelo usuário já for classificado como "Excelente" ou "Tranquilo", o plano de ação não deve focar em poupar mais. Em vez disso, deve exibir mensagens de validação e sucesso (ex: "Seu planejamento está impecável. Você pode avançar para a compra sem comprometer seu estilo de vida").

Cálculo de Projeção Realista: Se o usuário tiver a meta de aporte zerada ou não configurada no Orçamento, o card de projeção temporal deve ocultar a data final e exibir um alerta sutil convidando-o a estipular uma meta de investimento para calcular o prazo.

Abordagem Psicológica Otimista: Toda a cópia (textos) dos cards de ação deve adotar um tom encorajador e consultivo, evitando termos punitivos ou puramente restritivos.

Critérios de Aceitação de UI/UX:

Substituição completa do gráfico de linha antigo por um layout limpo baseado em cards de recomendação com ícones específicos (Ícone de Alvo/Meta para entrada, Ícone de Calendário para projeção de tempo, Ícone de Banco para juros).

Cada recomendação deve ser apresentada em formato de bullet points visuais legíveis (scannable), permitindo leitura rápida do plano.