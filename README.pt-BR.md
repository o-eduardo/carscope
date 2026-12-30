# CarScope

O CarScope é um **produto de inteligência automotiva**. A plataforma de dados vive em [`o-eduardo/carscope-data`](https://github.com/o-eduardo/carscope-data).

Ele ajuda o comprador a comparar oportunidades de usados com orçamento, financiamento, custo de posse e qualidade do anúncio.

Versão principal em inglês: [README.md](README.md)

## O que já funciona

- Aplicação React + Vite: orçamento, garagem, cenários, central de decisão, análise e metas
- Persistência local, com API pessoal opcional em SAM + DynamoDB (congelada; só local)
- Importação da garagem pelo operador do Hunter em `:8765`, iniciado no repositório de **dados**
- Testes unitários dos motores JavaScript e dos helpers de importação

## O que está planejado

- Consumir o JSON Gold publicado pelo `carscope-data` (depois do L3)
- Visões de Market Intelligence (Phase 3)
- Hospedagem pública, Cognito e API remota estão **fora do plano ativo**

Engenharia de Dados (Bronze, Dagster, Iceberg, dbt, replay, qualidade) é **prioridade 1** e vive no `carscope-data`, não neste repositório.

## Rating

O rating da garagem está em `src/utils/ratingEngine.js`. O proxy Python está no `carscope-data`. Até o Gold publicar o rating como fonte única, as duas cópias são aceitas e **sinalizadas**.

## Helpers Webmotors na SPA

`src/utils/webmotors/*` e o proxy Vite `/api/webmotors` continuam para autofill local. Conflitam com “a app nunca chama a Webmotors” e devem ser descontinuados quando o Gold existir.

## Início rápido

Veja [docs/development/setup.md](docs/development/setup.md).

```bash
cp .env.example .env
npm install
npm run dev
```

Para importar oportunidades, suba o operador do `carscope-data` na porta `8765`.

## Aviso sobre a fonte de dados

O Car Hunter usa endpoints não oficiais da Webmotors para pesquisa local. Este projeto não é afiliado à Webmotors. Não faça commit de cookies, tokens, dumps brutos de anúncios ou dados de contato de vendedores.

Preço anunciado não é preço de venda. Anúncio ausente não prova que o veículo foi vendido.

## Contribuição

Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

[MIT](LICENSE)
