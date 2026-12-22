Documento de Especificação Funcional (PRD) – Score e Rating de Veículos
Contexto:
Estamos introduzindo a inteligência de "Rating do Veículo" para ajudar o usuário a tomar decisões de compra racionais. O Rating é uma nota integrada que avalia a qualidade do veículo cruzada com a eficiência das condições de financiamento encontradas.

Objetivo:
Consolidar os dados técnicos do carro (da Garagem) e as condições financeiras (dos Cenários) para gerar e persistir uma avaliação de custo-benefício centralizada.

Escopo de Negócio & Variáveis de Entrada:
O cálculo do Rating é estritamente determinístico e deve consumir dados de duas origens:

Dados do Veículo (Origem: Garagem): Ano do modelo, Quilometragem (KM) e tipo de transmissão (Câmbio).

Dados do Cenário (Origem: Cenários): Condições de juros (Taxa / CET). No caso de múltiplos cenários para o mesmo carro, o motor de cálculo deve adotar os dados do cenário que apresentar o menor CET (Melhor Condição).

Regras de Processamento (Guardrails):

Inexistência de Cenário: Se um carro estiver cadastrado na Garagem, mas não possuir nenhum cenário financeiro simulado, o cálculo do Rating não deve ser acionado. A interface deve exibir um estado pendente informativo.

Fidelidade Matemática: A lógica de pontuação e os pesos das variáveis devem seguir rigorosamente e unicamente as diretrizes especificadas no documento externo de regras de rating que será fornecido. Não inventar ou aproximar critérios fora daquele documento.

Recálculo Dinâmico: O Rating deve ser reavaliado automaticamente sempre que:

Um dado técnico do carro for editado na Garagem.

Um novo cenário financeiro for adicionado, editado ou excluído para aquele veículo.

Requisitos de Persistência:

O resultado do Rating (a nota final e as justificativas dos pilares) deve ser tratado como um dado persistente da aplicação (armazenado junto ao modelo do veículo), evitando reprocessamento visual contínuo a cada troca de tela.

Critérios de Aceitação de UI/UX (Fluxo do Usuário):

Tela da Garagem: Cada card de veículo deve exibir de forma resumida e proeminente a nota do Rating (quando calculada) ou um indicador visual sutil de "Simule para gerar a nota" (quando pendente).

Tela de Análise (Painel de Detalhes): Ao acessar o detalhamento do veículo, o usuário deve visualizar o Raio-X do Rating explicativo, demonstrando os pontos fortes e fracos que justificaram a nota final com base no documento de referência.