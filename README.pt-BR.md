# CarScope

O CarScope é um **produto de inteligência automotiva** e um **projeto de portfólio em Engenharia de Dados**.

Ele ajuda o comprador a comparar oportunidades de usados com orçamento, financiamento, custo de posse e qualidade do anúncio. A plataforma de longo prazo foi desenhada para transformar extrações de anúncios em produtos de dados de mercado versionados.

Versão principal em inglês: [README.md](README.md)

## O que já funciona

- Aplicação React + Vite: orçamento, garagem, cenários, central de decisão, análise e metas
- Persistência local, com API pessoal opcional em SAM + DynamoDB
- Car Hunter local contra endpoints HTTP não oficiais da Webmotors
- Contrato de importação dos relatórios do Hunter para a garagem
- Testes unitários dos motores JavaScript e do contrato do Hunter

## O que está planejado

Estas capacidades estão especificadas em [`docs/`](docs/README.md). Elas **ainda não estão implementadas** neste repositório:

- Hospedagem pública e identidade opcional com Cognito
- Armazenamento Bronze imutável e replay
- Orquestração local com Airflow
- Processamento sob demanda com Python, dbt e DuckDB
- Snapshots Gold publicados para a aplicação
- Visões de Market Intelligence

## Arquitetura

Comece pelo [índice da documentação](docs/README.md).

## Início rápido

Veja [docs/development/setup.md](docs/development/setup.md).

```bash
cp .env.example .env
npm install
npm run dev
```

## Aviso sobre a fonte de dados

O Car Hunter usa endpoints não oficiais da Webmotors para pesquisa local. Este projeto não é afiliado à Webmotors. Não faça commit de cookies, tokens, dumps brutos de anúncios ou dados de contato de vendedores.

Preço anunciado não é preço de venda. Anúncio ausente não prova que o veículo foi vendido.

## Contribuição

Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

[MIT](LICENSE)
