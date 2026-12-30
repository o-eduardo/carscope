# Issue specification template

Use this body for future GitHub Issues. Do not create those issues in this phase.

**Optimized for:** an AI coding agent that must implement without making product or architecture decisions.  
**DoR:** [02-definition-of-ready.md](02-definition-of-ready.md)  
**DoD:** [04-definition-of-done.md](04-definition-of-done.md)

Copy from **Title** through **Readiness Status**. Keep headings stable so a manager agent can parse them.

---

## Template

```markdown
# Title
<!-- Mandatory. Imperative, specific, one outcome. Example: Write Bronze _ingest.json for a completed local hunt. -->

## 1. Issue Type
<!-- Mandatory. One of: Epic | Feature | Implementation | Technical Task | Bug | Spike | Architecture Decision -->

## 2. Epic / Domain
<!-- Mandatory. Epic name plus domain: AP | ADP | AMI | Platform | Docs -->

## 3. Objective
<!-- Mandatory. One or two sentences. Outcome, not activity. -->

## 4. Business or Technical Context
<!-- Mandatory. Current state, why now, what fails if skipped. Label Implemented vs Planned honestly. -->

## 5. Scope
<!-- Mandatory. In-scope deliverables. Name module homes when known: src/, scripts/, infra/, orchestration/, processing/, analytics/dbt/. -->

## 6. Out of Scope
<!-- Mandatory. Neighboring work the agent must not start. -->

## 7. References
<!-- Mandatory. Precise links: spec file + section, contract, ADR or "spec default, ADR unsigned", code path. -->

## 8. Functional Requirements
<!-- Conditional. Required when behavior or a contract changes. Numbered FR-local-1... Use N/A only for pure chores, with reason. -->

## 9. Technical Requirements
<!-- Mandatory. Runtime, contracts, paths, IAM/secrets, cost constraints, forbidden technologies. -->

## 10. Implementation Guidance
<!-- Conditional. Allowed hints and declared module homes. Must not prescribe every line. Must not hide a decision. -->

## 11. Acceptance Criteria
<!-- Mandatory. Numbered, objective, pass/fail. Include failure behavior when the spec defines it. -->

## 12. Test Strategy
<!-- Mandatory. Commands, fixtures, what not to call, CI vs local. -->

## 13. Dependencies
<!-- Mandatory. Issue IDs, decisions, artifacts, access. Use `none` if independent. Mark sequential vs parallel. -->

## 14. Constraints
<!-- Mandatory. Locked architecture, BR, legal, security, cost. Repeat only what this issue can violate. -->

## 15. Expected Evidence
<!-- Mandatory. What the coding agent must return. Align with DoD §3. -->

## 16. Definition of Done
<!-- Mandatory. Point to docs/backlog/04-definition-of-done.md and add issue-specific Done checks. Do not copy the whole DoD. -->

## 17. Open Questions
<!-- Mandatory. `none`, or classified items. Material questions keep the issue out of READY. -->

## 18. Readiness Status
<!-- Mandatory. DRAFT | NEEDS_REFINEMENT | BLOCKED | READY. Include the DoR fail reasons if not READY. -->
```

---

## Field guide

### Title — Mandatory

**Purpose:** identify the unit of work in lists and agent selection.

**Write:** verb + object + distinguishing constraint.  
**Fail:** “Data platform”, “Fix stuff”, “Phase 2”, titles that hide two outcomes.

### 1. Issue Type — Mandatory

**Purpose:** select DoR/DoD variants and whether a coding agent may receive the item.

**Write:** exactly one type from the framework.  
**Fail:** using Feature for a parent and an implementation issue interchangeably; calling a spike a feature.

### 2. Epic / Domain — Mandatory

**Purpose:** place the issue in AP, ADP, AMI, Platform, or Docs, and under one epic.

**Write:** `Epic: Bronze ingest · Domain: ADP`  
**Fail:** no domain; two domains without a declared primary owner.

### 3. Objective — Mandatory

**Purpose:** state the outcome.

**Write:** observable result.  
**Fail:** restating the title; mixing objectives.

### 4. Business or Technical Context — Mandatory

**Purpose:** give the agent the current-state facts it cannot infer safely.

**Write:** what exists today, which spec gap this closes, which user or operator is affected.  
**Fail:** describing Airflow/dbt/S3 as already running; omitting the defect that motivated a bug.

### 5. Scope — Mandatory

**Purpose:** bound the change.

**Write:** deliverables and allowed directories.  
**Fail:** “as needed”; entire planes; silent refactors.

### 6. Out of Scope — Mandatory

**Purpose:** stop helpful over-implementation.

**Write:** the next slice, neighboring planes, and known temptations (Cognito, live scrape, AMI UI, NAT, rating rewrite).  
**Fail:** empty; “anything else”.

### 7. References — Mandatory

**Purpose:** point to authority without pasting whole specs.

**Write:** `docs/brand-new-car-2.0/04-data-architecture.md` §3.1; code paths; ADR status.  
**Fail:** folder-only links; Portuguese path when English exists; citing stale `docs/implementation_plan.md` as authority.

### 8. Functional Requirements — Conditional

**Purpose:** list behavior the system must exhibit.

**Write:** numbered, testable statements. Cite BR IDs for rule-sensitive work.  
**Fail:** design essays; requirements that contradict Out of Scope.

### 9. Technical Requirements — Mandatory

**Purpose:** bind runtime and contracts.

**Write:** environment, inputs/outputs, idempotency, metadata files, IAM, secret rules.  
**Fail:** “use AWS”; omitting “must not call Webmotors” on a processing issue.

### 10. Implementation Guidance — Conditional

**Purpose:** reduce thrash without removing engineering judgment.

**Write:** module home, existing functions to reuse, fixture location, suggested split already decided by the issue.  
**Fail:** a full code dump; “choose Fargate or local”; guidance that contradicts Technical Requirements.

### 11. Acceptance Criteria — Mandatory

**Purpose:** make Done decidable.

**Write:** AC-1… with Given/When/Then. Include negative cases: auth failure, quality-gate failure, missing snapshot.  
**Fail:** subjective criteria; criteria that need an undocumented constant.

### 12. Test Strategy — Mandatory

**Purpose:** tell the agent how to prove AC.

**Write:** commands from [`docs/development/setup.md`](../development/setup.md) plus issue-specific tests. State whether CI must run them.  
**Fail:** “manual check only” for contract work; requiring live cookies in CI.

### 13. Dependencies — Mandatory

**Purpose:** keep the manager from delegating too early.

**Write:** predecessor IDs and decision IDs. Say `parallel with #N` when safe.  
**Fail:** blank; circular “depends on the epic”.

### 14. Constraints — Mandatory

**Purpose:** list the few locked rules this issue can break.

**Write:** 3–8 constraints.  
**Fail:** pasting the entire architecture; omitting NFR-SEC-SECRET on ingest.

### 15. Expected Evidence — Mandatory

**Purpose:** make review possible.

**Write:** files, commands, samples, screenshots, limitation notes.  
**Fail:** “PR opened”.

### 16. Definition of Done — Mandatory

**Purpose:** keep the completion gate visible without mixing it into DoR.

**Write:** link to the standalone DoD plus 2–5 issue-specific Done checks.  
**Fail:** copying readiness criteria into Done; “code complete”.

### 17. Open Questions — Mandatory

**Purpose:** force classification.

**Write:** `none`, or each question tagged `coding-detail` or `blocker`.  
**Fail:** hidden TBDs; questions that the agent is told to “use judgment” on.

### 18. Readiness Status — Mandatory

**Purpose:** manager selection.

**Write:** one status and, if not READY, the failed DoR IDs.  
**Fail:** READY with open blockers; using GitHub “open” as readiness.

---

## Writing rules

- Prefer English, matching the canonical specs.
- Cite IDs (`FR-ADP-23`, `BR-11`, `Q3`) instead of paraphrasing them loosely.
- Do not paste entire architecture sections.
- Do not include secrets, live listing payloads, or seller PII.
- One issue, one pull request, unless the issue is a parent.
- Parents (Epic, Feature) use the same headings, but Implementation Guidance says `not executable`.

---

## Minimal filled example

See the hypothetical Silver-from-Bronze issue in [05-pilot-validation.md](05-pilot-validation.md). That example is illustrative. It is not an authorized GitHub Issue.
