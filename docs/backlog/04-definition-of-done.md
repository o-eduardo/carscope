# Definition of Done

**Gate:** after implementation, before the issue is complete.  
**Not this gate:** [Definition of Ready](02-definition-of-ready.md).  
**Companion:** [Issue specification template](03-issue-specification-template.md) · [Framework](01-backlog-engineering-framework.md)

READY means the issue may start. DONE means the result matches the issue, the specs, and this checklist.

---

## 1. Universal Done criteria

An issue is Done only when all applicable items pass.

| ID | Criterion | Pass condition |
|----|-----------|----------------|
| DONE-1 | Scope | Every in-scope requirement is implemented. No out-of-scope work landed unless recorded as a follow-up issue |
| DONE-2 | Acceptance | Every acceptance criterion is Pass, with evidence |
| DONE-3 | Tests | The issue test strategy ran. Required suites are green. New behavior has automated coverage unless the issue is a documented spike |
| DONE-4 | Architecture | Locked constraints still hold. No silent product or architecture decision |
| DONE-5 | Security | No secrets, cookies, JWTs, raw listing dumps, or seller contact data in git, logs, fixtures, or evidence |
| DONE-6 | Docs | User-facing or operator-facing docs changed when behavior, setup, or capability status changed. Status labels remain honest |
| DONE-7 | Evidence | The coding agent returned the evidence pack in §3 |
| DONE-8 | Review | A reviewer or validation agent checked the result against the original issue, not against a rewritten issue |
| DONE-9 | Follow-ups | Remaining work is listed as new issues or explicit limitations. It is not hidden in the PR |

If any DONE item fails, the issue is not Done. Partial credit is not used.

---

## 2. Type-specific Done criteria

### Feature / implementation issue

- Code lives in the declared module home.
- Contracts remain backward compatible unless the issue authorized a version bump.
- Existing domain tests still pass when the issue touches Application Platform engines.

### Technical task

- The operational outcome exists: workflow, IaC, fixture, or chore result.
- No product behavior change unless the issue said so.

### Bug

- The reported failure no longer reproduces.
- A regression test fails on the old behavior and passes on the fix, unless the issue documents why automation is impossible.

### Research / spike

- The spike does **not** ship production behavior unless the issue explicitly allowed a throwaway prototype.
- The deliverable is a decision note: options, recommendation, unresolved risks, and whether an ADR or follow-up issue is required.
- Time-box or scope-box in the issue was respected.

### Architecture decision

- `docs/adr/NNNN-short-title.md` exists and follows [`docs/adr/README.md`](../adr/README.md).
- Status is `Proposed` or `Accepted` as the issue required.
- Consequences name the issues that become unblocked or newly constrained.

### Epic / Feature parent

Parents are Done only when their child implementation issues are Done. A parent is never assigned to a coding agent.

---

## 3. Evidence pack the coding agent must return

The PR or completion comment must include the following, written in pt-BR when it is prose for human review:

1. **Files created or modified** — paths only, grouped by purpose.
2. **Tests executed and results** — exact commands and pass/fail counts.
3. **Acceptance matrix** — each issue criterion marked Pass/Fail with a pointer to evidence.
4. **Technical decisions made** — only coding-agent details allowed by DoR. Material decisions must be listed as “none” or as a stop-and-ask event.
5. **Validation results** — contract samples, fixture outputs, screenshots, or command transcripts with secrets removed.
6. **Documentation updates** — paths, or `none` with reason.
7. **Known limitations** — what still does not work.
8. **Remaining work** — follow-up issues or `none`.
9. **Security confirmation** — statement that evidence contains no secrets or listing PII.

Missing evidence is a Done failure even if the code appears to work.

---

## 4. Domain Done rules

### Application Platform

- BR numbers remain those in the canonical engines and `docs/regras *.md` unless the issue authorized a rule change.
- Existing `npm test` stays green.
- UI changes keep Implemented vs Planned language honest.

### Automotive Data Platform

- Ingest issues never write Gold `*_latest`.
- Processing issues never call Webmotors and never receive ingest cookies.
- Replay issues prove derived rebuild from Bronze only.
- Failed quality gates leave previous `*_latest` untouched.
- Observation replay replaces the batch; it does not duplicate facts.
- `no_longer_observed` is never labeled sold.
- Seller PII stays out of Gold intended for the SPA.

### Infrastructure

- No forbidden MVP idle-cost resources: NAT Gateway, MWAA, always-on Fargate, Secrets Manager for processing jobs.
- Task definitions do not use floating `latest` tags.
- IAM matches the plane: ingest, Airflow operator, Fargate task, public Gold read.

---

## 5. Reviewer evaluation

The reviewer compares the result to the **original READY issue**.

| Finding | Action |
|---------|--------|
| All DONE items pass | Mark Done |
| Acceptance fail, fixable inside scope | Return to In Progress |
| Agent changed a contract or BR without authorization | Reject; reopen refinement |
| Agent stopped on a material ambiguity | Do not punish. Move issue to `BLOCKED` or `NEEDS_REFINEMENT` |
| Evidence missing | Not Done |
| Extra out-of-scope work | Request split or revert; do not silently accept scope creep |

The reviewer does not invent new acceptance criteria after the fact. If the issue was underspecified, the defect is in readiness, and the issue returns to refinement.

---

## 6. What Done does not require

- Perfect future-proofing
- Implementing the next epic
- Live Webmotors calls when fixtures prove the contract
- Cloud deploy, unless the issue’s acceptance criteria require it
- Rewriting architecture documents to match an unauthorized implementation
