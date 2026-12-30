# Definition of Ready

**Gate:** before development starts.  
**Not this gate:** [Definition of Done](04-definition-of-done.md).  
**Companion:** [Issue specification template](03-issue-specification-template.md) · [Framework](01-backlog-engineering-framework.md)

An AI manager agent evaluates this checklist. A high score never overrides a failed mandatory criterion.

Issue titles and bodies must be in pt-BR. Spec IDs, file paths, commands, and readiness tokens stay unchanged. An English issue body is `NEEDS_REFINEMENT`.

---

## 1. Status values

| Status | Meaning | May enter development? |
|--------|---------|------------------------|
| `DRAFT` | Template started; required fields missing or still being written | No |
| `NEEDS_REFINEMENT` | Intent is clear, but one or more mandatory criteria fail without an external blocker | No |
| `BLOCKED` | Cannot become READY until a decision, dependency, access, or artifact outside the issue is resolved | No |
| `READY` | All mandatory criteria pass; conditional criteria pass or are explicitly not applicable | Yes, if dependencies are Done and the manager selects it |

Evaluation order:

1. If required template fields are empty → `DRAFT`
2. Else if any hard blocker in §3 is true → `BLOCKED`
3. Else if any mandatory criterion fails → `NEEDS_REFINEMENT`
4. Else → `READY`

---

## 2. Readiness dimensions

Each criterion is **Mandatory (M)** or **Conditional (C)**. Conditional criteria apply only when the issue touches that concern.

### D1. Objective — M

**Required:** one sentence stating the business or technical outcome.

**Sufficient:** names the user, operator, or system outcome and the capability ID if one exists (`FR-*`, `NFR-*`, `BR-*`). ADP increments L0–L4 belong in `carscope-data`.

**Insufficient:** “improve pipeline”, “work on data”, “implement architecture”.

**AI check:** Objective is present, singular, written in pt-BR, and not a restatement of the title alone. Also fail D1 if the title is not in pt-BR.

### D2. Context and motivation — M

**Required:** why the work exists now, and what happens if it is skipped.

**Sufficient:** cites the current gap (Implemented vs Planned) and the upstream/downstream capability.

**Insufficient:** generic portfolio language with no current-state fact.

**AI check:** Context names current repository state or a spec gap. It does not describe Planned work as Implemented.

### D3. Scope and boundaries — M

**Required:** in-scope deliverable and explicit out-of-scope list.

**Sufficient:** a reader can tell which files, contracts, or runtime plane may change, and which neighboring work is excluded.

**Insufficient:** “implement the data platform”, “finish Phase 2”, or missing Out of Scope.

**AI check:** Scope is one cohesive outcome. Out of Scope excludes at least the neighboring epic work that a coding agent might otherwise start.

### D4. Functional requirements — C

**Applies when:** the issue changes user-visible, operator-visible, or contract-visible behavior.

**Required:** numbered requirements the implementation must satisfy.

**Sufficient:** each requirement is observable. Business rules cite BR IDs or the canonical engine/docs.

**Insufficient:** “works correctly”, “handles errors”, or a pasted PRD section with no issue-specific behavior.

**AI check:** every functional requirement can be mapped to at least one acceptance criterion. Technical-only chores may mark this `N/A` with a reason.

### D5. Technical requirements and constraints — M

**Required:** runtime, language/module home, contracts, security, and cost constraints that bind this issue.

**Sufficient:** cites the architecture plane and the constraints the coding agent must not violate. Names the execution environment when relevant: local app, frozen SAM API, or consume of published Gold.

**Insufficient:** “use best practices”, or silence on secrets, lake paths, or forbidden technologies when the issue touches ADP or infra.

**AI check:** constraints include the relevant locked rules from the audit (no Fargate ingest, no SPA DuckDB, no secrets in git, and so on).

### D6. Architecture and documentation references — M

**Required:** links to the specific spec sections, contracts, ADRs, or code files that govern the work.

**Sufficient:** 2–8 precise references. English spec paths. Section numbers where they exist.

**Insufficient:** “see architecture docs”, a folder link with no section, or references that contradict the issue body.

**AI check:** every cited path exists. If a cited ADR is only a candidate in `05`, the issue says “spec default, ADR not signed”.

### D7. Acceptance criteria — M

**Required:** numbered, objectively verifiable criteria.

**Sufficient:** Given/When/Then or equivalent. Includes failure behavior when the spec defines it. Uses fixtures or commands a reviewer can rerun.

**Insufficient:** “code is clean”, “works as expected”, “demo looks good”, or criteria that require a live unofficial API when a fixture would prove the contract.

**AI check:** each criterion has an observable pass/fail. No criterion depends on an undocumented number or an unnamed host.

### D8. Test and validation strategy — M

**Required:** how the coding agent and reviewer will prove the acceptance criteria.

**Sufficient:** names test type (unit, contract, fixture replay, lint/build), commands, and what is explicitly not required (for example, no live Webmotors call).

**Insufficient:** “add tests” with no command, or a strategy that cannot run in CI or locally without undeclared credentials.

**AI check:** strategy matches issue type. Bugs include a regression test. Spikes include the decision artifact they must produce.

### D9. Dependencies and prerequisites — M

**Required:** predecessor issues, required artifacts, and `none` if truly independent.

**Sufficient:** each dependency is an issue ID, a document, an environment, or a decision ID. Sequential vs parallel is clear.

**Insufficient:** blank Dependencies, “after backend”, or hidden reliance on unfinished Bronze/Terraform/fixtures.

**AI check:** every listed predecessor exists or is marked as a decision/access prerequisite. Unresolved predecessors keep the issue out of execution even if the text is READY.

### D10. Security and cost — C

**Applies when:** the issue touches secrets, IAM, public data, PII, network, cloud resources, or dependencies that can create idle cost.

**Required:** secret handling, data classification, and cost guardrails.

**Sufficient:** states what must never be committed or logged, which IAM principal may act, and which idle-cost resources remain forbidden.

**Insufficient:** “be secure”, or an ADP issue that never mentions ingest credentials vs task roles.

**AI check:** if the issue can expose seller PII, cookies, or AWS keys, the criterion is present and specific. Pure copy-edit docs issues may mark `N/A`.

### D11. Expected implementation evidence — M

**Required:** the evidence pack the coding agent must return. See DoD.

**Sufficient:** files, commands, contract samples, and known-limitation notes that a reviewer can inspect without interviewing the author.

**Insufficient:** “open a PR”.

**AI check:** Expected Evidence is present and consistent with Test Strategy.

### D12. Unresolved decisions — M

**Required:** Open Questions is `none`, or every remaining question is classified as a coding-agent implementation detail.

**Sufficient:** product, architecture, legal, cost, identity, grain, and contract questions are closed or the issue is blocked.

**Insufficient:** “TBD”, “agent can decide hosting”, “choose Cognito or local”, “pick n minimum”.

**AI check:** any material open question → not READY.

### D13. Access and environment — C

**Applies when:** validation needs AWS, Docker, Webmotors credentials, or a deployed host.

**Required:** what access is required, and whether a fixture path exists if live access is absent.

**Sufficient:** CI-safe issues declare that they run without secrets. Live-cloud issues declare the needed account/role and stay `BLOCKED` if that access is unavailable.

**Insufficient:** “run against production” with no credentials plan.

**AI check:** if required access is unavailable and no fixture substitute is specified → `BLOCKED`.

### D14. Size and independence — M

**Required:** the issue is one verifiable unit.

**Sufficient:** a coding agent can finish it without designing a neighboring plane. Split rules in the framework are respected.

**Insufficient:** mixed ADP lake work + SPA consume; mixed decision + implementation; “implement L3”.

**AI check:** if two acceptance groups could ship independently, the issue is too broad.

---

## 3. Hard blockers

Mark `BLOCKED` if any of these is true, even when the prose looks complete:

1. An unresolved architectural or product decision is required (Q1, unnamed Q3 host, AMI n minimum, unsigned change to an ADR candidate, unspecified `vehicle_config_id` mapping).
2. A predecessor implementation issue is not Done.
3. Required credentials, infrastructure, or access are unavailable and no allowed fixture substitute is specified.
4. A required contract or fixture does not exist yet.
5. The issue asks the coding agent to redesign architecture.

Mark `NEEDS_REFINEMENT` if the blocker is only incomplete writing: missing out-of-scope, vague acceptance criteria, absent references, or mixed DoR/DoD language.

---

## 4. Decisions vs coding-agent details

**Must be resolved before READY**

- Product rules and BR numbers
- Identity model, hosting target, persistence model
- Grain, identity keys, observation states, sold/ask semantics
- Contract versions and breaking field changes
- Runtime plane: this app vs ADP work in `carscope-data`
- Public vs private Gold consume path
- Fixture publication policy
- Any new cloud service or idle-cost resource
- AMI sample-size minimums
- Legal posture toward unofficial APIs

**May be left to the coding agent**

- Internal function and file names inside the declared module home
- Test case organization, as long as required commands and contracts pass
- Log message wording, if required fields and secret redaction are specified
- Equivalent library calls that do not change contracts, cost class, or security posture
- Local variable names, folder placement already declared by the issue

If a “detail” would change a contract, a BR, IAM, cost class, or user-visible behavior, it is not a detail.

---

## 5. Scoring

A coverage score is optional and diagnostic only.

| Score | Meaning |
|-------|---------|
| 0 | Missing |
| 1 | Present but insufficient |
| 2 | Sufficient |

Rules:

- READY requires every applicable criterion at 2.
- Any mandatory criterion at 0 or 1 → not READY.
- Any hard blocker → `BLOCKED`, regardless of total.
- A total of 24/28 cannot compensate for missing acceptance criteria, unresolved Q1, or absent validation.

Do not publish the numeric score as the readiness status. Publish `DRAFT` / `NEEDS_REFINEMENT` / `BLOCKED` / `READY`.

---

## 6. Checklist the manager agent fills

```text
Issue:
D1 Objective                         M   PASS/FAIL
D2 Context                           M   PASS/FAIL
D3 Scope / Out of Scope              M   PASS/FAIL
D4 Functional requirements           C   PASS/FAIL/NA
D5 Technical requirements            M   PASS/FAIL
D6 References                        M   PASS/FAIL
D7 Acceptance criteria               M   PASS/FAIL
D8 Test strategy                     M   PASS/FAIL
D9 Dependencies                      M   PASS/FAIL
D10 Security and cost                C   PASS/FAIL/NA
D11 Expected evidence                M   PASS/FAIL
D12 Open questions classified        M   PASS/FAIL
D13 Access / environment             C   PASS/FAIL/NA/BLOCKED
D14 Size and independence            M   PASS/FAIL
Hard blockers                        none / listed
Readiness                            DRAFT | NEEDS_REFINEMENT | BLOCKED | READY
```

---

## 7. Pass and fail examples

Issue titles and bodies in these examples follow the pt-BR rule. Spec IDs and paths stay unchanged.

### Pass — “Alinhar defaults de saúde da Lambda ao BR-01”

A issue diz: alterar defaults de `infra/lambda/handler.mjs` para thresholds 35/50/65, incluir `veiculos: []` e `valorEntradaDisponivel`, manter `USER#default`, não adicionar Cognito. O aceite cita BR-01 e `03` §2.4. Os testes cobrem defaults vazios no GET e round-trip de `veiculos` no PUT. Fora de escopo: CORS, hosting, identidade. Referências: PRD FR-AP-04, arquitetura `03` §2.4, handler atual. Perguntas em aberto: nenhuma.

Resultado: `READY` quando o corpo da issue estiver completo. Q1 não bloqueia esta correção.

### Fail — “Implementar Market Intelligence”

O objetivo é uma fase inteira. Sem mínimo de n. Sem contrato Gold. Mistura marts dbt e gráficos da SPA. O n-gate de AMI não está documentado.

Resultado: `BLOCKED` pelo mínimo de n ausente e pelo contrato Gold de AMI ausente; também amplo demais.

### Fail — “Processar Bronze no Fargate”

Sem contrato Bronze, sem fixture, sem escolha de imagem/runtime, sem dizer que a Webmotors não deve ser chamada, sem comportamento do gate de qualidade.

Resultado: `NEEDS_REFINEMENT` se esses campos só não foram escritos e os predecessores existem; `BLOCKED` se Bronze/fixtures/Terraform ainda não existem.

### Fail — nota alta, critério duro ausente

Todos os campos de prosa estão preenchidos. Os critérios de aceite dizem “o Silver parece correto”.

Resultado: `NEEDS_REFINEMENT`. A nota não salva D7.
