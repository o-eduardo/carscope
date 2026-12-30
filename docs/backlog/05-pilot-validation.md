# Pilot validation — Bronze batch to validated analytical outputs

**Status:** hypothetical exercise. No GitHub Issues. No code.  
**Capability:** process an existing complete S3 Bronze batch into validated Silver/Gold analytical outputs, without calling Webmotors.  
**Purpose:** test whether the framework is specific enough for an AI coding agent.

This pilot uses the hybrid architecture as specified. It does not redesign it.

---

## 1. Capability decomposition

**Epic:** ADP processing of a stored Bronze batch  
**Domain:** ADP  
**Depends on foundations that do not exist in the tree today:** Bronze contract, sanitized fixture or real complete prefix, lake access, processing module home.

Recommended feature split:

| Feature | Outcome | Independently verifiable by |
|---------|---------|-----------------------------|
| F1 Bronze input contract | A complete prefix can be validated without Hunter | Fixture `_ingest.json` + object hashes |
| F2 Silver parse | Bronze JSON becomes typed Silver Parquet + rejects | Row counts, reject reasons, no Webmotors |
| F3 dbt models and tests | Dedup, identity, observations, uniqueness gates | `dbt test` on fixture Silver |
| F4 Quality and publish | Failed tests keep previous Gold; success writes `_publish.json` | Gate behavior on a forced failing test |
| F5 Replay | Same `run_id` rebuilds derived outputs without duplicate observations | Second run counts unchanged |

Do **not** open with “process Bronze on Fargate and show AMI charts”. AMI is Phase 3 and needs history plus an n minimum.

Do **not** put ingest, processing, and SPA consume in one issue.

First increment runtime: architecture allows a local processing image against S3 or a local mirror before Fargate exists, and allows one combined processing image at first. The pilot issue below **records** those choices as issue constraints so the coding agent does not choose the portfolio runtime.

---

## 2. Hypothetical issue, first draft — not READY

The following draft is intentionally incomplete. It is what a weak issue looks like.

```markdown
# Process Bronze batch

## 1. Issue Type
Implementation

## 2. Epic / Domain
ADP

## 3. Objective
Process Bronze data into Gold.

## 4. Business or Technical Context
The architecture says we need a data platform.

## 5. Scope
Implement processing.

## 6. Out of Scope

## 7. References
See architecture docs.

## 8. Functional Requirements
The pipeline should work.

## 9. Technical Requirements
Use Python, dbt, DuckDB, and Fargate.

## 10. Implementation Guidance
Use best practices.

## 11. Acceptance Criteria
Gold looks correct.

## 12. Test Strategy
Test the pipeline.

## 13. Dependencies

## 14. Constraints

## 15. Expected Evidence
PR

## 16. Definition of Done
Done when implemented.

## 17. Open Questions
Agent can choose Silver split and whether to call Webmotors if Bronze is incomplete.

## 18. Readiness Status
READY
```

### DoR evaluation of the weak draft

| Criterion | Result |
|-----------|--------|
| D1–D3 | Fail: objective and scope are a whole plane |
| D6 | Fail: no section references |
| D7–D8 | Fail: not verifiable |
| D9 | Fail: dependencies blank |
| D12 | Fail: material questions left to the agent |
| Hard blockers | Bronze/fixtures/Terraform missing in the real repo; Webmotors policy contradicted |

**Status if this were evaluated honestly:** `BLOCKED` and `NEEDS_REFINEMENT`. The claimed `READY` is invalid.

What would block even a well-written processing issue **today**:

- No S3 Bronze prefixes exist
- No sanitized fixture policy
- `processing/` and `analytics/dbt/` are placeholders
- No Terraform lake or task role
- Silver Python vs dbt split not recorded
- Combined vs split processing image not recorded

---

## 3. Hypothetical issue, refined — still blocked on foundations, otherwise specified

This is the issue a coding agent should receive **after** fixture policy, a sanitized complete Bronze fixture, and a processing/dbt skeleton exist. Until those predecessors are Done, the manager keeps it `BLOCKED`.

```markdown
# Build Silver Parquet from a complete Bronze fixture

## 1. Issue Type
Implementation

## 2. Epic / Domain
Epic: ADP Bronze-batch processing · Domain: ADP

## 3. Objective
Given one complete sanitized Bronze batch, produce typed Silver listing Parquet and reject files without calling Webmotors.

## 4. Business or Technical Context
Hunter today writes dated triage reports under gitignored `results/`. Those files are not Bronze. Target architecture stores immutable Bronze JSON plus `_ingest.json` on S3. Downstream processing must rebuild Silver from that Bronze contract. This issue implements the first parse step only.

## 5. Scope
- Add a Python Silver job under `processing/` that reads a declared Bronze prefix or local fixture mirror.
- Validate `_ingest.json` per data architecture §3.1 and §5.2.
- Write Silver Parquet for accepted listings and reject files for parse failures.
- Write `_process.json` with received / processed / rejected counts, `run_id`, and `payload_hash` checks.
- Add unit/contract tests using the sanitized fixture.

## 6. Out of Scope
- Live Webmotors calls, cookies, or Hunter changes
- dbt models, Gold publish, Airflow DAGs, Terraform, Fargate task definitions
- `vehicle_config_id` hashing, observation facts, AMI marts
- SPA consume
- Changing rating rules

## 7. References
- `docs/brand-new-car-2.0/04-data-architecture.md` §3.1 Bronze, §3.2 Silver, §5.2 ingest→processing contract, §6 quality ownership
- `docs/brand-new-car-2.0/03-technical-architecture.md` §3 runtime planes; processing must not receive Webmotors credentials
- `docs/brand-new-car-2.0/02-prd.md` FR-ADP-02, FR-ADP-23, FR-ADP-24, NFR-SEC-SECRET
- `scripts/webmotors/normalize.py` as the existing normalization source
- Spec default: Python may write Silver Parquet; dbt owns later dedup/identity. ADR unsigned.

## 8. Functional Requirements
- FR-L-1: Refuse to process when `_ingest.json` is missing, `contract_version` is unsupported, or `ingest_status != complete`, unless an explicit override is recorded in `_process.json`.
- FR-L-2: Emit one Silver row per successfully parsed `(run_id, listing_id)`.
- FR-L-3: Failed required-field parses go to rejects with `reject_reason`, `payload_hash`, and `bronze_path`. They are counted, not dropped.
- FR-L-4: Seller phone/name fields are not required in Silver outputs used later by Gold; this issue must not copy secrets from Bronze metadata.

## 9. Technical Requirements
- Runtime for this issue: local processing against the sanitized fixture mirror. Fargate execution is a later issue.
- Input: complete Bronze fixture with `_ingest.json`, page JSON, and listing JSON.
- Output: Silver Parquet + rejects + `_process.json`.
- Reuse `normalize.py` rather than inventing a second listing parser.
- Fuel/engine extraction may pass through raw/normalized text fields already available; canonical `powertrain` mapping is out of scope until the mapping spike lands.
- No network call to `webmotors.com.br`.
- No credentials in code, fixtures, or logs.

## 10. Implementation Guidance
- Keep the job in `processing/`.
- Treat Bronze as read-only.
- Prefer a small CLI that accepts input and output prefixes.
- Do not create dbt models in this issue.

## 11. Acceptance Criteria
- AC-1: Given a complete fixture batch, the job exits 0 and writes Silver Parquet plus `_process.json`.
- AC-2: `_process.json` received count equals fixture listing/page inputs as defined by the fixture README; processed + rejected equals received.
- AC-3: A listing missing required identity is present in rejects and absent from accepted Silver.
- AC-4: Given `ingest_status=failed`, the job exits non-zero and writes no Silver success outputs.
- AC-5: Tests run with network disabled to Webmotors and without `WEBMOTORS_*` variables.
- AC-6: Re-running the job on the same fixture replaces that batch’s Silver outputs and does not append a second copy.

## 12. Test Strategy
- Unit tests for contract validation and reject routing.
- One fixture-based integration test that writes to a temp directory.
- Commands documented in the PR: Python test invocation plus the CLI invocation.
- Existing `npm test` and Hunter unit tests must remain green.
- CI must not need AWS or Webmotors secrets for this issue.

## 13. Dependencies
- Sequential: sanitized Bronze fixture policy and fixture land in git or CI artifacts.
- Sequential: `processing/` skeleton exists.
- Parallel-safe with: Terraform lake issue, as long as this issue uses the local fixture mirror.
- Decision recorded here: first increment uses Python Silver Parquet as the later dbt source.

## 14. Constraints
- Only Hunter writes Bronze.
- Processing never calls Webmotors and never reads ingest cookies.
- Dated `results/achados-*` are not valid Bronze inputs for this issue.
- Do not commit live samples, `reponse.json`, or seller contact data.
- Do not introduce Spark, Glue, Great Expectations, or a shared DuckDB warehouse file.

## 15. Expected Evidence
- Files created/modified
- Test commands and results
- Sample `_process.json` with secrets removed
- Acceptance matrix AC-1…AC-6
- Statement that no Webmotors call occurred
- Known limitations: configuration identity not built yet

## 16. Definition of Done
Follow `docs/backlog/04-definition-of-done.md`.
Issue-specific: fixture replay of this Silver job is documented; dbt/Gold remain Planned.

## 17. Open Questions
none

## 18. Readiness Status
BLOCKED — predecessors missing on current `main`: sanitized fixture, processing skeleton. Specification itself is otherwise sufficient.
```

### DoR evaluation of the refined issue

| Criterion | Result |
|-----------|--------|
| D1–D8, D10–D12, D14 | Pass |
| D9 | Pass as written; predecessors are explicit |
| D13 | Pass for fixture execution; would fail if the issue required live AWS without access |
| Hard blockers on current `main` | Yes: fixture and processing skeleton do not exist |

**Today’s status:** `BLOCKED`  
**Status after predecessors Done:** `READY`

This is the intended behavior. A complete specification does not override missing foundations.

---

## 4. What the coding agent would receive

After the issue is READY, the manager handoff is:

- The refined issue body
- `main` SHA
- Paths: `processing/`, fixture directory, `scripts/webmotors/normalize.py`
- Commands from the test strategy
- Stop rule: do not invent `powertrain` mapping, do not start dbt/Gold, do not call Webmotors
- DoD evidence list

The agent may choose CLI flag names and test file layout. It may not choose to read `results/achados-*` as Bronze, skip reject files, or add Fargate in this issue.

---

## 5. Completion validation against DoD

The reviewer would require:

| Check | Evidence |
|-------|----------|
| AC-1…AC-6 | Test output and CLI transcript |
| No Webmotors | Tests run without credentials; code search shows no fetch to the source |
| `_process.json` counts | Sample file |
| Idempotent replace | Second-run test |
| Secrets/PII | Diff scan |
| Out of Scope held | No dbt project, no DAG, no SPA change |
| Docs | `processing/README.md` updated from empty Planned stub to the new local command, still honest about Fargate being Planned |

If `_process.json` is missing, DONE fails even if Parquet exists, because architecture observability requires that object.

If the agent also “helpfully” published `opportunities_latest.json`, review fails for scope creep.

---

## 6. Follow-on hypothetical issues, not specified in full

After Silver exists:

1. dbt staging/int/marts + uniqueness tests on fixture Silver
2. Publish gate that refuses to replace `*_latest` on test failure
3. Replay of the same fixture `run_id` with observation replace semantics
4. Fargate task definition that runs the same image
5. SPA consume of published opportunities JSON

Each needs its own READY evaluation. Issue 1 cannot start AMI UI. Issue 4 cannot start before an image and task role exist.

---

## 7. Framework weaknesses exposed by the pilot

| Weakness found | Revision made in this framework |
|----------------|----------------------------------|
| A processing issue can look “architectural” while Bronze/fixtures do not exist | DoR hard blocker for missing contracts/fixtures; READY vs BLOCKED distinguished from specification quality |
| Architecture allows more than one Silver/dbt split and more than one first-image shape | Issues must record the chosen increment; coding agent may not choose |
| `_process.json` is required by `03`/`04` quality text but easy to omit from the S3 layout sketch | ADP DoD and the pilot issue require `_process.json` |
| Fuel/powertrain is required later but unspecified | Silver pilot keeps canonical powertrain mapping out of scope and points to a spike |
| Local Scenario 1 vs Fargate Scenario 2 can be mixed accidentally | Technical Requirements must name the runtime this issue proves |
| Existing GitHub issue templates would have accepted the weak draft | Framework requires the long-form template; YAML replacement is a later task |
| Discovery/portfolio docs still say git/CI are missing | Audit tells backlog authors to use current `main`, not the 2026-12-21 snapshot |

---

## 8. Pilot verdict

The framework is sufficient for an AI coding agent **when**:

- the leaf issue records runtime, contracts, predecessors, and out-of-scope temptations
- missing foundations keep the issue `BLOCKED`
- the agent is forbidden to resolve mapping, hosting, identity, and n-gate questions

The framework is not sufficient if authors paste roadmap packs or architecture sections into GitHub and mark them READY.

Remaining blockers are product/architecture gaps listed in the audit. They should become spike or decision issues in the later backlog-creation phase. They should not be filled in by a coding agent.
