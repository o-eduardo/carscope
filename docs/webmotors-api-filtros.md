# API Webmotors — Filtros de busca (`/api/search/car`)

Gerado automaticamente por `scripts/explore_webmotors_filters.py`.

## Arquitetura

A API **não recebe filtros diretos**. O frontend monta uma URL de busca;
a API recebe essa URL no param `url` (encoded).

```
GET /api/search/car?url=<frontend_url_encoded>&displayPerPage=47&actualPage=1&order=5
```

**Autenticação nesta execução:** sem token (público)

## Resultados da varredura

| Teste | Status | Count | Validação |
|-------|--------|-------|-----------|
| 01-baseline-capture | 200 | 3 | 0/3 fora (0%) |
| 02-ano-2018-2022 | 200 | 8 | 0/8 fora (0%) |
| 03-km-max-50000 | 200 | 0 | — |
| 04-km-max-100000 | 200 | 4 | 0/4 fora (0%) |
| 05-marca-peugeot-2008 | 200 | 2 | 0/2 fora (0%) |
| 06-cidade-sbc | 200 | 3 | 3/3 fora (100%) |
| 07-cambio-auto-cvt | 200 | 3 | 0/3 fora (0%) |
| 08-vendedor-pf | 200 | 2 | 0/2 fora (0%) |
| 09-vendedor-concessionaria | 200 | 1 | 0/1 fora (0%) |
| 10-pagina-2 | 200 | 3 | — |

## Params da URL frontend (confirmados)

| Filtro | Param | Exemplo |
|--------|-------|---------|
| Ano min/max | `anode`, `anoate` | `2020` |
| Km max/min | `kmate`, `kmde` | `70000` |
| Preço max/min | `precoate`, `precode` | `60000` |
| Marca/modelo | path + `marca1`, `modelo1` | `/peugeot/2008` |
| Cidade/UF | path + `estadocidade` | `São Paulo-sao-paulo` |
| Raio | `localizacao` | `-23.55,-46.63x50km` |
| Câmbio | `cambio` (pipe-separated) | `Automática\|CVT\|...` |
| Vendedor | `anunciante` (pipe-separated) | `Pessoa Física` |
| Revisões | `atributos` | nomes exatos da UI |
| Ordenação | `o` + API `order` | `5` |
| Paginação | `page` + API `actualPage` | `1` |

## Response útil

- `SearchResults[]` — schema rico (igual detail API)
- `Count` — total de anúncios
- `FilterCustom` — filtros parseados pelo servidor
- `Filters[]` — facets com contagens
- `Pagination.PageCurrent` / `PageTotal`

## Showroom vs Search

| API | Uso |
|-----|-----|
| `/api/extras/showroom` | Favoritos da conta (auth obrigatório) |
| `/api/search/car` | Catálogo com filtros |

## Observações da varredura

- **Auth:** `/api/search/car` respondeu 200 sem token JWT.
- **Cidade:** alterar só o path sem ajustar `localizacao` mantém o raio da capital;
  use coordenadas da cidade alvo em `localizacao`.
- **Km/preço/ano/marca/vendedor/câmbio:** validação 0% de violações nos testes que retornaram resultados.

## Exemplo — baseline capture

```
https://www.webmotors.com.br/carros-usados/sp-sao-paulo?lkid=1000&tipoveiculo=carros-usados&o=5&page=1&localizacao=-23.5505199%2C-46.6333094x50km&estadocidade=S%C3%A3o+Paulo-sao-paulo&kmate=70000&precoate=60000&anode=2020&anoate=2020&anunciante=Loja%7CConcession%C3%A1ria%7CPessoa+F%C3%ADsica&atributos=Todas+as+revis%C3%B5es+feitas+pela+agenda+do+carro%7CTodas+as+revis%C3%B5es+feitas+pela+concession%C3%A1ria&cambio=Autom%C3%A1tica%7CAutom%C3%A1tico%7CAutom%C3%A1tica+Sequencial%7CAutomatizada%7CAutomatizada+DCT%7CCVT%7CSemi-autom%C3%A1tica%7CDHT
```
