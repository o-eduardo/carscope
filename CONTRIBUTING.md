# Contributing to CarScope

Thank you for considering a contribution.

## Workflow

1. Branch from `main`.
2. Use a focused branch name: `feat/`, `fix/`, `docs/`, `chore/`, or `ci/`.
3. Use [Conventional Commits](https://www.conventionalcommits.org/).
4. Open a pull request with the repository template.
5. Keep `main` protected. Do not push directly to `main` after the foundation commit.

Issues in this repository follow the [backlog framework](docs/backlog/README.md): pt-BR titles and bodies, DoR before development, DoD before acceptance.

Data-platform work belongs in [`carscope-data`](https://github.com/o-eduardo/carscope-data).

## Local checks

```bash
npm install
npm run lint
npm test
npm run build
```

Hunter unit tests run in `carscope-data`.

## Security and data rules

- Never commit `.env`, cookies, JWTs, API keys, or cloud credentials.
- Never commit hunt reports, raw Webmotors captures, listing photos, or seller contact data.
- Use synthetic fixtures in tests and documentation.
- Do not put real seller names, phones, addresses, or tax IDs in examples or screenshots.

## Documentation rules

- Write Markdown.
- Prefer Mermaid for architecture diagrams.
- Label capabilities as **Implemented**, **Planned**, or **Proposed**.
- Do not describe planned Gold consume, hosting, or Cognito work as already running.

## Architecture decisions

Record accepted decisions in `docs/adr/`. Follow [docs/adr/README.md](docs/adr/README.md). Data-platform ADRs live in `carscope-data`.
