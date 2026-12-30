# Backlog Engineering Framework

**Product:** CarScope  
**Status:** methodology for the next backlog-creation phase  
**Does not:** create GitHub Issues, implement code, or redesign architecture

Companions:

- [Documentation audit](00-documentation-audit.md)
- [Definition of Ready](02-definition-of-ready.md)
- [Issue specification template](03-issue-specification-template.md)
- [Definition of Done](04-definition-of-done.md)
- [Pilot validation](05-pilot-validation.md)

Architecture authority remains [`docs/brand-new-car-2.0/`](../brand-new-car-2.0/README.md).

---

## 1. Purpose

This framework governs how CarScope work is decomposed, specified, validated, prioritized, and later executed.

The consumer is an AI-assisted workflow:

1. A manager agent evaluates the backlog.
2. It selects eligible READY issues and respects dependencies.
3. It delegates one issue to a coding agent.
4. The coding agent implements only that scope.
5. A reviewer evaluates the result against acceptance criteria and the Definition of Done.

Issues must be self-contained enough that the coding agent does not invent product or architecture decisions.

Two gates stay separate:

| Gate | Question |
|------|----------|
| Definition of Ready | May development start? |
| Definition of Done | May the implementation be accepted? |

---

## 2. Principles

1. **Specs first.** English `01`/`02`/`03`/`05` in this repo, data specs in `carscope-data`, and signed ADRs beat working notes and coding-agent preference.
2. **No silent decisions.** If a material choice is missing, the issue is not READY, and a running agent stops.
3. **Contracts over heroics.** Data-platform work is sliced at Bronze, Silver, dbt/quality, publish, replay, and consume boundaries.
4. **Independently verifiable.** Every implementation issue has a pass/fail result that does not require finishing the next epic.
5. **Honest status.** Docs and issues say Implemented, Planned, or Proposed. Planned work is not described as running.
6. **Cost and security are requirements.** NFR-COST and NFR-SEC-SECRET bind issues that touch cloud or ingest.
7. **Preserve working product engines.** Rating, financing, TCO, health, and decision-score rules change only with a documented BR update and tests.
8. **Low ceremony.** The template is mandatory. Extra labels, story points, and duplicated spec text are not.

---

## 3. Work-item types

| Type | Definition | Executable by a coding agent? | GitHub representation later |
|------|------------|-------------------------------|-----------------------------|
| **Epic** | A capability outcome spanning multiple features, usually one PRD phase slice or DE increment | No | Parent issue |
| **Feature** | A user- or operator-visible capability inside an epic | No | Parent issue |
| **Implementation issue** | One cohesive, verifiable change that delivers part of a feature | Yes | Child issue |
| **Technical task** | Engineering work with no direct product behavior: CI, fixtures, IaC module, chore | Yes | Child issue |
| **Bug** | Observed behavior that violates an existing contract, BR, or acceptance criterion | Yes | Issue |
| **Spike** | Time-boxed research that produces a decision note, not production behavior | Yes, as research only | Issue |
| **Architecture Decision** | Write or accept an ADR | Yes, docs only; acceptance may need the owner | Issue plus `docs/adr/` file |

**Subtasks:** do not use GitHub subtasks for implementation. If a piece is independently verifiable, it is its own issue. If it is not, it stays inside the parent implementation issue as a checklist item in Scope.

Parents exist to organize. Only leaf issues become READY for execution.

---

## 4. Decomposition rules

### 4.1 What “good size” means

An issue is the right size when:

- It has one objective.
- Its acceptance criteria can pass or fail without another unfinished implementation issue, except declared predecessors that are already Done.
- A coding agent can finish it without designing a neighboring plane.
- The result is reviewable in one pull request.

Do **not** size issues by hours or story points. Size them by cohesive outcome and verification boundary.

### 4.2 Split an issue when

- It crosses two write-owning planes (ADP work in `carscope-data` vs SPA consume).
- It mixes a decision/spike with production implementation.
- It contains two independently shippable acceptance groups.
- It requires both a live Webmotors hunt and a fixture-only parser proof.
- It changes a BR and also builds unrelated UI.
- Out of Scope cannot be written without listing half the roadmap.
- Validation needs infrastructure that another issue must create first.

### 4.3 Do not split when

- Tests and the code they prove are the same unit.
- A required docs status-label update belongs to the same change.
- A fixture is required only to validate this contract.
- The remaining work is a rename or log field inside the same module.

Avoid micro-issues such as “add one dbt `not_null` test” unless that test is the entire defect.

### 4.4 Ownership

Each implementation issue names one primary owner plane:

| Domain | Typical module homes today / planned |
|--------|--------------------------------------|
| AP | `src/`, `infra/lambda/`, `infra/template.yaml` |
| Docs / ADR | `docs/` |

ADP ingest, orchestration, processing, analytics, and data Terraform live in [`carscope-data`](https://github.com/o-eduardo/carscope-data). ADP issues are not opened in this repository.

Cross-domain issues are allowed only for a thin contract handoff, for example “SPA reads `opportunities_latest.json`”. They still name one primary owner.

### 4.5 Vertical slices

Vertical slices are appropriate when a user or operator can observe a thin end-to-end path **after** the contracts exist.

They are not appropriate as the first ADP issues. “Hunt to AMI chart” is an epic, not an issue.

For the Automotive Data Platform, preserve this order of independently verifiable slices:

1. **Bronze contract** — raw JSON + `_ingest.json` from local ingest or a sanitized fixture writer.
2. **Silver parse** — typed Parquet + rejects from Bronze only.
3. **dbt identity and facts** — dedup, `vehicle_config_id`, observations, tests.
4. **Quality and publish** — gate, `_publish.json`, `*_latest` pointer rules.
5. **Replay** — rebuild derived layers from stored Bronze with no Webmotors call.
6. **Consume** — SPA GET of published JSON.
7. **AMI** — only after observations, configuration identity, and a documented n minimum exist.

Each slice may use fixtures. A later demo issue may stitch a happy path. The stitch issue must not be the first implementation of the contracts.

Application Platform slices stay closer to journeys J1–J5, because those engines already exist. Prefer defect slices over rewriting tabs. Hosting is out of the active plan.

### 4.6 Dependencies

| Kind | How to represent |
|------|------------------|
| Sequential | `Depends on: #12 (must be Done)` |
| Parallel | `Parallel with: #13` plus a shared predecessor if any |
| Shared foundation | A technical task that others depend on, for example sanitized Bronze fixtures |
| Cross-domain | Consumer issue depends on the published contract issue, not on the producer’s internal refactor |
| Must precede a feature | Foundation issue listed on the Feature parent and on each child that needs it |
| Unresolved discovery | Spike or Architecture Decision issue; implementation stays `BLOCKED` |

The manager agent never starts a child whose predecessor is not Done.

---

## 5. Specification rules

Every future issue uses [the template](03-issue-specification-template.md).

Specification principles:

- Write for an agent that has the repository and the linked specs, not for an agent that attended discovery.
- Reference spec sections. Do not duplicate them.
- Put business rules in Functional Requirements and Acceptance Criteria, with BR IDs.
- Put runtime and forbidden moves in Technical Requirements and Constraints.
- Keep Implementation Guidance shorter than the requirements.
- Classify every open question.
- Record spec defaults as constraints when the issue adopts them, and note that the ADR is unsigned.
- Write issue titles and bodies in **pt-BR**. Keep spec IDs, file paths, commands, contract field names, and readiness tokens unchanged.

Current `.github/ISSUE_TEMPLATE/*.yml` files are too thin for this workflow. Replacing them is a later repository task, not part of this methodology phase.

---

## 6. Readiness lifecycle

```mermaid
flowchart LR
  draft[DRAFT]
  refine[NEEDS_REFINEMENT]
  blocked[BLOCKED]
  ready[READY]
  progress[IN_PROGRESS]
  review[IN_REVIEW]
  done[DONE]
  cancelled[CANCELLED]
  draft --> refine
  refine --> blocked
  refine --> ready
  blocked --> refine
  ready --> progress
  progress --> review
  review --> done
  review --> progress
  draft --> cancelled
  refine --> cancelled
  blocked --> cancelled
```

| Status | Who sets it | Meaning |
|--------|-------------|---------|
| `DRAFT` | Author | Incomplete template |
| `NEEDS_REFINEMENT` | Author or manager | Writable gaps remain |
| `BLOCKED` | Manager | External decision, dependency, artifact, or access missing |
| `READY` | Manager after DoR | Eligible for selection |
| `IN_PROGRESS` | Manager on delegation | Coding agent is implementing |
| `IN_REVIEW` | Coding agent on handoff | Evidence pack submitted |
| `DONE` | Reviewer | DoD passed |
| `CANCELLED` | Owner / manager | Work dropped on purpose |

READY is a readiness status, not a GitHub open/closed state. An issue can be open and `BLOCKED`.

If implementation discovers a material ambiguity, status returns to `BLOCKED` or `NEEDS_REFINEMENT`. The coding agent does not keep going.

---

## 7. Definition of Ready and Definition of Done

Use the standalone checklists:

- DoR: [02-definition-of-ready.md](02-definition-of-ready.md)
- DoD: [04-definition-of-done.md](04-definition-of-done.md)

Framework rules:

- DoR never asks whether tests already passed. That is unknowable before development.
- DoD never asks whether the issue was well written. If it was not, review fails and the issue returns to refinement.
- Mandatory DoR criteria override any optional coverage score.
- An issue-specific DoD section may add checks. It may not weaken the universal DoD.

---

## 8. AI execution workflow

### 8.1 Manager selection

Before delegation, the manager agent evaluates:

1. Readiness is `READY`.
2. All sequential dependencies are `DONE`.
3. No hard blocker from DoR §3 is true.
4. Required repository context is named: branch base `main`, module homes, fixtures.
5. Acceptance criteria and test commands are present.
6. Architecture constraints that this issue can violate are listed.
7. Human approval or an ADR is not still required.
8. Priority and milestone allow the issue to run now.
9. No other `IN_PROGRESS` issue writes the same contract or derived partition.

If two READY issues are parallel-safe, the manager may delegate both. If they write the same Gold pointer, observation partition, or Lambda handler, they are sequential.

### 8.2 Handoff: manager → coding agent

The coding agent receives:

- The full issue body
- Readiness = READY
- Links to DoR, DoD, and cited specs
- Current `main` SHA
- Allowed module homes
- Test commands
- Explicit stop rules

The coding agent must not:

- Change BR numbers, grains, or contracts unless the issue says so
- Add forbidden MVP services
- Call Webmotors from processing or CI
- Commit secrets or listing PII
- Expand into Out of Scope work
- Mark itself Done

### 8.3 Stop-and-ask rule

If the coding agent hits a material ambiguity, it stops, leaves the tree uncommitted or on a draft branch, and reports:

- The question
- Why it changes behavior, contract, cost, or security
- The spec sections consulted
- The options it refused to choose

Material means: product rule, architecture plane, identity/grain, IAM, public exposure, cost class, or acceptance meaning.

Non-material means: local naming, equivalent helper structure, test organization.

### 8.4 Handoff: coding agent → reviewer

The coding agent returns the DoD evidence pack and opens a pull request that cites the issue.

### 8.5 Reviewer evaluation

The reviewer checks:

- Diff vs Scope / Out of Scope
- Acceptance matrix
- Test commands and CI
- Constraint violations
- Secret/PII scan of the diff and evidence
- Docs status language
- Whether any material decision was made silently

Pass → `DONE`. Fail inside scope → `IN_PROGRESS`. Spec gap → `NEEDS_REFINEMENT` or `BLOCKED`.

### 8.6 Human approval points

Human or owner approval is required before READY when:

- Q1 identity path is chosen
- Q3 host is chosen
- An ADR is accepted
- A BR number changes
- Public Gold exposure is chosen
- A fixture containing listing-derived data is proposed for git
- Live AWS apply is requested

The manager agent may recommend. It may not sign those decisions.

---

## 9. Backlog organization and metadata

Do not create labels, projects, or milestones in this phase. The model below is the recommendation for the later GitHub setup.

### 9.1 Metadata

Keep one value per axis.

| Axis | Values | Why |
|------|--------|-----|
| Type | `epic`, `feature`, `implementation`, `task`, `bug`, `spike`, `adr` | Execution vs parent |
| Domain | `ap`, `platform`, `docs` | Ownership in this repo |
| Readiness / lifecycle | `draft`, `needs-refinement`, `blocked`, `ready`, `in-progress`, `in-review`, `done` | Manager selection |
| Priority | `p0`, `p1`, `p2`, `p3` | Order among READY issues |
| Milestone | `phase-1-app`, `gold-consume`, `phase-3-ami`, `phase-4-research` | App alignment after ADP |
| Portfolio | `portfolio-demo` only when the issue produces interview evidence | Optional |

Do **not** also add overlapping labels such as `enhancement`, `chore`, `data`, `backend`, `frontend`, `ready-for-dev`. Domain plus type is enough.

Dependencies live in the issue body and, later, in GitHub issue links. They do not become labels.

Technical area, when needed, is the module home in Scope, not a second taxonomy.

### 9.2 Priority

| Priority | Meaning |
|----------|---------|
| `p0` | Defect or foundation that blocks a usable public app or a DE contract |
| `p1` | Current milestone Must requirement |
| `p2` | Should requirement in the current milestone |
| `p3` | Could / later |

Default order: ADP L0–L4 in `carscope-data` first; this app’s Gold consume and later UI work after the published contract exists. Hosting and Cognito stay deferred.

### 9.3 Suggested first backlog shape, not issues

When issue creation is authorized, rewrite roadmap packs A–O into epics and leaf issues. Do not paste the packs unchanged.

Audit current `main` first: Pack A git/README/CI is largely done.

Candidates in this repo after the split: keep `:8765` import healthy; later SPA consume of synced Gold JSON; flag and eventually retire the Vite Webmotors proxy.

Bronze, Dagster, Iceberg, dbt, replay, and AMI issues belong in `carscope-data`. Hosting, Cognito, and Lambda parity are not the first active backlog.

### 9.4 Automated selection query

The manager selects issues where:

```text
type in {implementation, task, bug, spike, adr}
AND readiness = ready
AND lifecycle not in {in-progress, in-review, done, cancelled}
AND all sequential dependencies are done
AND milestone is the active milestone
ORDER BY priority, then roadmap sequence
```

Parents are never selected.

---

## 10. Relationship to existing repository practice

- Branch from `main`. This framework does not replace [`CONTRIBUTING.md`](../../CONTRIBUTING.md).
- One implementation issue maps to one pull request.
- CI in this repo is the `web` job. Hunter CI lives in `carscope-data`.
- Capability status in docs stays Implemented / Planned / Proposed.

---

## 11. What this framework deliberately leaves open

These remain owner or later-phase decisions. The framework records them; it does not answer them:

- Q1, Q3, Q8
- AMI n minimum
- Fuel/engine/powertrain mapping
- Silver Python vs dbt split for the first increment
- Gold consume path after L3
- Hosting, Cognito, and remote API remain out of the active plan

Until those are decided, dependent issues stay `BLOCKED` or adopt a documented spec default where `05` already provides one.
