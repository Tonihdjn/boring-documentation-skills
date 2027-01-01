# Mode Guide — System / Technical Documentation

Use with `assets/template-system-docs.md`.

## Purpose
Provides engineers, architects, and maintainers with a clear, accurate technical reference explaining **how the system works, how it is configured/deployed, and where its limits lie**.

## Key Sections & Quality Rules
1. **System Overview & Architecture** — Purpose, boundaries, context/component Mermaid diagram, key design principles, tech stack table (exact versions).
2. **Repository & Code / IaC Layout** — Directory structure map and key entrypoints/modules (never paste giant raw listings).
3. **Environments, Build & Deployment** — Local/staging/prod overview, prerequisites, build/test commands, CI/CD pipeline stages, deployment & rollback flow.
4. **Configuration & Secrets Reference** — Table of config keys/env vars (`Key | Default | Secret? | Description | Restart Required?`) pointing to secret manager locations.
5. **Integrations, APIs & Data Stores** — Upstream/downstream dependencies, auth mechanisms, database/storage summaries, scheduled jobs/queues.
6. **Security, Observability & SLOs** — AuthN/AuthZ overview, encryption, log/metric/trace endpoints, dashboards, health checks.
7. **Known Limitations, Debt & Troubleshooting Notes** — Honest limits, scaling constraints, common dev/ops gotchas, and references to related ADRs/runbooks.
