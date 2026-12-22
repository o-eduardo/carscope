# Feature: Análise Inteligente de Compra de Veículos

## Visão

Evoluir a aba **Análise** de um simulador financeiro para um
**assistente de decisão de compra**.

A tela deixa de responder apenas **"Consigo pagar este carro?"** e passa
a responder **"Este carro faz sentido para minha realidade?"**.

## Pilares

### 1. Viabilidade Financeira

-   Validar orçamento.
-   Comparar margem de lazer com a meta.
-   Sugerir aumento de entrada.
-   Projetar quando a entrada ideal será atingida.

### 2. Qualidade da Oportunidade

-   Exibir Rating do veículo com justificativa.

### 3. Custo Estimado de Propriedade

Apresentar: - Seguro - IPVA - Reserva mensal para manutenção
preventiva - Demais custos recorrentes

### 4. Saúde do Veículo (Nova Feature)

Adicionar um card ao final da análise.

Objetivo: orientar o comprador sobre verificações preventivas conforme
idade, quilometragem e transmissão, sem diagnosticar defeitos.

Exemplo de itens: - Velas - Fluido de freio - Fluido de arrefecimento -
Correias - Suspensão - Amortecedores

Mensagem: \> Caso o vendedor possua histórico ou notas fiscais das
revisões, confirme se esses itens já foram substituídos.

## Perguntas recomendadas ao vendedor

-   Quando foi realizada a última troca de óleo?
-   Possui histórico de revisões?
-   O fluido de freio já foi substituído?
-   Os pneus são recentes?
-   A bateria ainda é a original?
-   Possui notas fiscais das últimas manutenções?

## Uso do veículo

Utilizar o cálculo de km/ano para classificar: - Uso abaixo da média -
Uso dentro da média - Uso acima da média

Apresentar recomendações específicas para cada faixa.

## Indicador de Saúde Preventiva

Exibir: - 🟢 Boa - 🟡 Atenção - 🔴 Alta atenção

Baseado apenas em idade, quilometragem, km/ano e tipo de câmbio.

## Resumo Executivo

Encerrar a análise com: - Situação financeira - Uso do veículo -
Próximas manutenções esperadas - Conclusão recomendando validar o
histórico de manutenção.

## Princípios

-   Não substituir inspeção mecânica.
-   Não diagnosticar falhas.
-   Basear recomendações em boas práticas.
-   Apoiar a decisão de compra.
