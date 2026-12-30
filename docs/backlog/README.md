# Backlog engineering

This folder defines how CarScope development work is decomposed, specified, validated, prioritized, and later executed by an AI-assisted workflow.

**Status:** methodology only. No GitHub Issues, labels, milestones, or application code are created by these documents.

**Issue language:** future issue titles and bodies are written in **pt-BR** so they can be reviewed. Spec IDs, file paths, commands, and readiness tokens stay unchanged. English architecture specs remain authoritative.

| # | Document | Purpose |
|---|----------|---------|
| 0 | [Documentation audit](00-documentation-audit.md) | Artifact inventory, source of truth, gaps, contradictions |
| 1 | [Backlog Engineering Framework](01-backlog-engineering-framework.md) | Full methodology: decomposition, lifecycle, AI workflow, metadata, DoD relationship |
| 2 | [Definition of Ready](02-definition-of-ready.md) | Operational pre-development gate |
| 3 | [Issue specification template](03-issue-specification-template.md) | Reusable issue body for future GitHub Issues |
| 4 | [Definition of Done](04-definition-of-done.md) | Operational post-implementation gate |
| 5 | [Pilot validation](05-pilot-validation.md) | Pointer to the ADP pilot in `carscope-data` |

This copy applies to **`carscope`**. The sibling copy lives in [`carscope-data`](https://github.com/o-eduardo/carscope-data/blob/main/docs/backlog/README.md). Product specs in this repo win on product divergence. Lake and contract specs in the data repo win on data divergence.

English architecture specs in [`../brand-new-car-2.0/`](../brand-new-car-2.0/README.md) remain authoritative for product. These backlog documents do not redesign that architecture.

Portuguese translations of this backlog set live in [`pt-br/`](pt-br/README.md). Portuguese translations of the architecture set live in [`../brand-new-car-2.0/pt-br/`](../brand-new-car-2.0/pt-br/README.md). On divergence, the English original wins.
