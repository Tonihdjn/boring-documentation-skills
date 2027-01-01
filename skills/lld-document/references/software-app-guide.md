# Software / Application LLD Guide

Use this guide with `assets/template-software.md` (or the Software section of a Hybrid LLD).

## Essential Detail Standards

1. **Component & Module Architecture**
   - Diagram components, boundaries, external dependencies, sync vs async edges (Mermaid `flowchart` or `C4`-style diagram).
   - Define each service/module's clear responsibility, owner, runtime/framework version, and scaling unit.
2. **Sequence Diagrams for Critical Flows**
   - Provide at least 1 Mermaid `sequenceDiagram` for the primary business flow (happy path + key failure/retry path).
3. **API & Event Contracts**
   - Table columns: `Method | Endpoint / Topic | Auth / Scope | Request Key Fields | Response / Schema | Status Codes | Rate Limit / Idempotency`.
   - Standardize error envelope (e.g., `code`, `message`, `correlation_id`, `details`).
   - Specify versioning strategy (`/v1/...` or header), pagination, timeouts, and backwards-compatibility rules.
4. **Data Model & Storage Design**
   - ER diagram (Mermaid `erDiagram`) or concise schema table per entity (`Column | Type | Constraints | Index | Notes`).
   - Address migration tooling (Flyway/Prisma/Alembic), soft-delete/audit columns, partitioning, archival, and PII classification.
5. **Async Processing, Caching & Resilience**
   - Broker/queue semantics (at-least-once vs exactly-once), consumer concurrency, retry backoff, dead-letter queue (DLQ) handling, poison-message alerting.
   - Cache key pattern, TTL, invalidation trigger, cold-start behavior.
   - Circuit breakers, bulkheads, request deadlines, and graceful degradation when dependencies fail.
6. **Security, AuthN/AuthZ & Secrets**
   - Token flow (OAuth2/OIDC/JWT/mTLS), RBAC/ABAC permission matrix, input validation, CORS/CSRF, rate limiting, secret injection & rotation, audit logging.
7. **Configuration & Deployment Design**
   - Environment variables / config table (`Key | Type | Default | Secret? | Description`).
   - CI/CD stages, rollout strategy (rolling/blue-green/canary), health/readiness probes, rollback trigger.
8. **Observability & SLOs**
   - Golden signals (latency p95/p99, error rate, saturation, throughput), log format (JSON + correlation ID), trace propagation (W3C TraceContext), alert thresholds.
9. **Architecture Decision Records (ADRs)**
   - For each major trade-off: `ID | Decision | Context | Alternatives Rejected | Consequences / Trade-offs | Status`.
