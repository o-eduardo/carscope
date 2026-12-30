# Auditoria da documentação para engenharia de backlog

**Data:** 2026-12-30 (America/Sao_Paulo)  
**Escopo:** inventário do repositório da aplicação `carscope` depois da separação do repo de dados.  
**Fora de escopo:** GitHub Issues, código de aplicação, redesenho de arquitetura.

Esta auditoria substitui o snapshot do monorepo de 2026-12-29. Hunter, docs de lake e lares ADP vivem no [`carscope-data`](https://github.com/o-eduardo/carscope-data).

A discovery continua um snapshot inspect-first datado de 2026-12-21.

Original em inglês: [`../00-documentation-audit.md`](../00-documentation-audit.md). Em divergência, prevalece o original.

---

## 1. Inventário de artefatos

### 1.1 Specs de produto e arquitetura neste repo

| Artefato | Local | Propósito |
|----------|-------|-----------|
| Índice | [`docs/brand-new-car-2.0/README.md`](../../brand-new-car-2.0/README.md) | Specs da aplicação depois da separação |
| Discovery | [`docs/brand-new-car-2.0/01-discovery-report.md`](../../brand-new-car-2.0/01-discovery-report.md) | Snapshot AS-IS de 2026-12-21 |
| PRD | [`docs/brand-new-car-2.0/02-prd.md`](../../brand-new-car-2.0/02-prd.md) | Jornadas, FR/NFR/BR, escopo de fase |
| Arquitetura técnica | [`docs/brand-new-car-2.0/03-technical-architecture.md`](../../brand-new-car-2.0/03-technical-architecture.md) | Runtime da Application Platform |
| Roadmap | [`docs/brand-new-car-2.0/05-roadmap-and-decisions.md`](../../brand-new-car-2.0/05-roadmap-and-decisions.md) | Sequência; ADP agora é L0–L4 no repo de dados |
| Espelhos pt-BR | [`docs/brand-new-car-2.0/pt-br/`](../../brand-new-car-2.0/pt-br/README.md) | Tradução. Inglês vence em divergência |

Os documentos 04, 06 e 07 foram para o `carscope-data`.

### 1.2 Docs de apoio

| Artefato | Local | Propósito |
|----------|-------|-----------|
| Índice de docs | [`docs/README.md`](../../README.md) | Linguagem Implemented / Planned / Proposed |
| README | [`README.md`](../../../README.md) | Runtime atual vs consume planejado |
| Setup | [`docs/development/setup.md`](../../development/setup.md) | Comandos da app; operador Hunter no `carscope-data` |
| ADRs | [`docs/adr/README.md`](../../adr/README.md) | ADRs da aplicação |
| Ponteiro do contrato | [`docs/car-hunter-import-contract.md`](../../car-hunter-import-contract.md) | Link para `schemaVersion: 1` no repo de dados |
| Regras de financiamento | [`docs/regras simulador financiamento.md`](../../regras%20simulador%20financiamento.md) | Fonte de BR |
| Regras de rating | [`docs/regras rating veiculos.md`](../../regras%20rating%20veiculos.md) | Fonte de BR |
| Contribuição | [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) | Branch, commit, segredo e docs |
| CI | [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) | `web` lint/test/build |

### 1.3 Autoridades do repo de dados

Lake, contrato, Hunter, ADRs e backlog ADP: [`carscope-data`](https://github.com/o-eduardo/carscope-data).

---

## 2. Fonte da verdade

| Assunto | Fonte |
|---------|--------|
| Intenção de produto, jornadas, FR/NFR/BR | PRD `02` |
| Runtime da aplicação | `03` da Application Platform |
| Lake, contratos, qualidade, replay | `04` + ADRs do `carscope-data` |
| Sequência | Roadmap `05` + L0–L4 no repo de dados |
| Import da garagem | Contrato no `carscope-data`; este repo guarda o ponteiro. Até o Gold existir, o import continua em `:8765` |
| Idioma | Originais em inglês neste repo; espelhos em `pt-br/` |

Em divergência de produto, este repo vence. Em divergência de lake ou contrato, o repo de dados vence.

---

## 3. Decisões travadas nesta fase

- Preservar SPA React, engines JS e contrato de import v1.
- Hunter e ADP vivem no `carscope-data`.
- Até o Gold existir, o import da garagem continua em `:8765`.
- Rating JS×Python fica sinalizado até o Gold publicar o rating.
- `src/utils/webmotors/*` e `/api/webmotors` ficam sinalizados e devem ser descontinuados quando o Gold existir.
- Hosting, Cognito e API remota ficam fora do plano ativo.
- Fixtures sintéticas podem ser commitadas no repo de dados. Nunca cookies, tokens, dumps vivos ou dado de vendedor.

---

## 4. Ainda não implementado neste repo

- Consumir o último snapshot Gold publicado (depois do L3)
- UI de Market Intelligence (Phase 3)

L1–L4 da ADP vivem no `carscope-data` e continuam Planned lá.

---

## 5. Implicações para a criação do backlog

1. Escreva issues contra `01`/`02`/`03`/`05` em inglês, código atual e links para as specs do repo de dados. Títulos e corpos em pt-BR.
2. Domínio principal neste repo: `ap`. Issues de consume do Gold são cross-domain com dono `ap`.
3. Lares: `src/`, `infra/lambda/`, `infra/template.yaml`.
4. CI citado: `web`.
5. Não crie GitHub Issues até este framework ser aceito.
6. O piloto Bronze→Gold vive no `carscope-data`, não aqui.
