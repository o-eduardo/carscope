# Contributing to CarScope

Thank you for considering a contribution.

## Workflow

1. Branch from `main`.
2. Use a focused branch name: `feat/`, `fix/`, `docs/`, `chore/`, or `ci/`.
3. Use [Conventional Commits](https://www.conventionalcommits.org/).
4. Open a pull request with the repository template.
5. Keep `main` protected. Do not push directly to `main` after the foundation commit.

Examples:

```text
feat/spa-gold-import
fix/backup-version-reimport
docs/adr-local-ingest
chore/repo-foundation
```

```text
docs: add development setup guide
ci: add lint and unit-test workflow
fix(storage): accept backup version 3
```

## Local checks

```bash
npm install
npm run lint
npm test
npm run build
```

Hunter unit tests:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r scripts/requirements.txt
cd scripts
python -m unittest webmotors.test_import_contract webmotors.test_rating_soft webmotors.test_search_health webmotors.test_triage_leilao
```

## Security and data rules

- Never commit `.env`, cookies, JWTs, API keys, or cloud credentials.
- Never commit hunt reports, raw Webmotors captures, listing photos, or seller contact data.
- Use synthetic fixtures in tests and documentation.
- Do not put real seller names, phones, addresses, or tax IDs in examples or screenshots.
- Keep personal hunt lanes in a local file that stays out of Git.

## Documentation rules

- Write Markdown.
- Prefer Mermaid for architecture diagrams.
- Label capabilities as **Implemented**, **Planned**, or **Proposed**.
- Do not describe planned Airflow, dbt, S3, Fargate, or Cognito work as already running.

## Architecture decisions

Record accepted decisions in `docs/adr/`. Follow [docs/adr/README.md](docs/adr/README.md).
