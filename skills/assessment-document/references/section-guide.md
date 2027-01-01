# Section-by-Section Guide — Assessment Document

Use this guide when drafting the Assessment Document in Markdown (unless overriding with a user-supplied reference document outline).

## 1. Executive Summary
- Max 1 page. Written for CIO/CTO/VP/Director who may not read the rest.
- Include: Purpose & scope in 2–3 sentences, overall health/maturity rating, finding count summary table (`Critical`, `High`, `Medium`, `Low`, `Info`), top 3 business risks, and top 3 strategic recommendations with expected outcomes.

## 2. Background, Objectives & Scope
- **Background**: Business trigger and why the assessment is happening now.
- **Objectives**: Measurable outcomes (e.g., identify SPOFs, evaluate cloud readiness, baseline security posture).
- **In-Scope / Out-of-Scope Table**: Explicit boundary matrix covering Systems/Environments, Locations/Regions, Teams, and Processes.
- **Assumptions & Constraints**: Data cutoff date, access limitations, freeze windows, regulatory rules.

## 3. Methodology & Scoring Framework
- Data collection methods (workshops/interviews, config dumps, telemetry, repository review, automated scans).
- Scoring rubric summary referencing `references/scoring-rubric.md` (Severity, Likelihood × Impact Risk Matrix, Maturity Levels 1–5).

## 4. Current State (*As-Is*) Analysis
Include a **Mermaid architecture/context diagram** where helpful (exported as image if `mmdc` is installed, or clean source diagram).

### For IT Infrastructure / Cloud / Network Assessments
- Inventory summary (compute, storage, network, security appliances, cloud accounts/subscriptions, OS/firmware versions, EOL status).
- Capacity & performance baseline (peak/avg CPU, RAM, IOPS, throughput, growth trend).
- Availability, Backup & DR posture (redundancy, SPOFs, RPO/RTO actual vs required, restore testing).
- Security & Operations (IAM/MFA, segmentation, patching, logging/SIEM, monitoring/alerting, runbooks).

### For Software / Application Assessments
- Architecture & tech stack overview (frameworks, runtime versions, databases, queues, external integrations).
- Code quality, testing & CI/CD (repo health, branch strategy, automated tests, deployment frequency, rollback maturity).
- Performance, reliability & scalability (throughput, latency p95/p99, error budgets, bottlenecks, caching).
- Application security & governance (authN/authZ, secrets management, dependency CVEs, OWASP gaps, observability).

## 5. Target State (*To-Be*) & Gap Overview
- Side-by-side comparison table: `Domain | As-Is State | To-Be Target | Gap Summary | Priority`.
- Keep targets measurable and aligned with business drivers.

## 6. Findings & Gap Register
Assign unique IDs (`FND-001`, `FND-002`, ...) sorted by Risk Score descending (highest risk first).

Required columns:
`ID | Domain | Finding Title | Severity | Likelihood | Impact | Risk Rating | Evidence | Affected Asset | Impact Summary | Recommendation`

For `Critical` and `High` findings, add a brief **Finding Detail** subsection covering:
- **Observation & Evidence** (exact config/metric/log reference or `[TBD: ...]`)
- **Risk / Business Impact**
- **Root Cause**
- **Recommended Remediation**
- **Verification Criteria** (how to prove the finding is closed)

## 7. Risk Matrix & Maturity Assessment
- Summary count grid of findings plotted onto the 5×5 Likelihood × Impact Risk Matrix.
- Maturity table per domain: `Domain | Current Score (1-5) | Target Score (1-5) | Gap | Key Rationale`.

## 8. Remediation Roadmap
Group recommendations into actionable horizons:
- **Phase 0 — Quick Wins (0–30 days)**: Low effort, high risk reduction.
- **Phase 1 — Short-Term (1–3 months)**: Critical/High remediation & foundational controls.
- **Phase 2 — Mid-Term (3–6 months)**: Architecture hardening, automation, DR validation.
- **Phase 3 — Long-Term (6–12+ months)**: Modernization, optimization, continuous governance.

Roadmap table columns:
`ID | Action Item | Related Finding | Horizon | Effort (S/M/L/XL) | Est. Cost | Owner | Dependencies | Success KPI`

## 9. Appendices
- **Appendix A**: Asset / System Inventory snapshot (or `[TBD: attach CSV]`).
- **Appendix B**: Interviewees & Data Sources log.
- **Appendix C**: Glossary & Open `[TBD]` Action List.
