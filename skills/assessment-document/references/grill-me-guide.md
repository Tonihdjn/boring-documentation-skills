# Grill-Me Discovery Guide — Assessment Document

Use this guide during **Phase 2** to extract every critical fact before writing the Assessment Document. Never ask redundant questions already answered by files discovered in Phase 0.

## Rules of Engagement
- Ask **3–5 questions per round** (never dump the entire bank at once).
- Provide quick-answer options or sensible defaults where helpful.
- Track status after each round:

```text
Completeness Tracker:
- [ ] Format, Metadata & Branding
- [ ] Scope, Objectives & Methodology
- [ ] As-Is Baseline & Inventory
- [ ] Findings, Evidence & Risk Scoring
- [ ] To-Be Targets & Remediation Roadmap
```

- **Escape Hatch**: Only skip unanswered items if the user explicitly asks to stop interviewing; mark every skipped item `[TBD: <missing detail>]`.

---

## Round 1 — Format, Metadata & Assessment Framing
1. **Reference / Template**: Do you have an existing Assessment `.docx`/`.pdf`/`.md` example or corporate template to follow, or should we use the built-in standard template?
2. **Metadata & Output**: Confirm `doc_id`, `client`, `project`, `author`/`reviewer`/`approver`, classification (`INTERNAL`/`CONFIDENTIAL`), language (`id`/`en`), and output format (`docx`, `pdf`, or `both`).
3. **Assessment Type & Domain**: Which focus applies?
   - A) IT Infrastructure / Cloud / Network
   - B) Software / Application Architecture & Codebase
   - C) Security / Compliance Readiness
   - D) Hybrid (Infra + Application)
   - E) Migration Readiness
4. **Business Driver**: What triggered this assessment (outage, scaling limit, audit, cost spike, modernization, M&A, renewal)?

## Round 2 — Scope, Out-of-Scope, Methodology & Stakeholders
1. **In-Scope Systems / Areas**: Exact list of environments, apps, clusters, VLANs, sites, repos, or business processes assessed.
2. **Out-of-Scope Boundaries**: What is explicitly excluded so stakeholders have no wrong expectations?
3. **Assessment Window & Data Sources**: When was data collected, and via what methods (interviews, config exports, monitoring dashboards, packet/log review, code audit, questionnaires)?
4. **Constraints & Compliance**: Regulatory standards (ISO 27001, SOC 2, PCI-DSS, OJK/PDP, CIS), freeze windows, or budget/headcount constraints?

## Round 3 — Current State (*As-Is*) & Quantitative Baseline
Adapt based on domain:
- **Infra / Cloud / Network**: Hardware/VM/instance specs, regions/sites, topology, utilization (CPU/RAM/storage/bandwidth), EOL/EOS versions, HA/DR status, backup RPO/RTO, monitoring/alerting, monthly cloud/infra cost.
- **Software / App**: Tech stack & versions, repo/module layout, deployment pipeline (CI/CD), test coverage, API/DB bottlenecks, error rates/latency/SLA, technical debt, security scanning status.
- Ask specifically:
  1. What are the actual **numbers/metrics** (capacity, uptime, latency, error rate, cost, ticket volume)?
  2. What are the **top 3–5 pain points** experienced by operations or end users today?
  3. Which components are **single points of failure (SPOF)** or **end-of-life / unsupported**?

## Round 4 — Findings, Evidence, Target State (*To-Be*) & Risk Appetite
1. **Evidence per Finding**: For each issue discovered, ask for concrete evidence (log snippet, metric, config line, screenshot path, ticket ID, or interviewee role).
2. **Business / Operational Impact**: If each finding is not fixed, what fails (downtime, data loss, compliance penalty, lost revenue, SLA breach, security exposure)?
3. **Target State (*To-Be*)**: Desired future state metrics (e.g., 99.95% uptime, RPO < 15m / RTO < 1h, zero Critical CVEs, automated CI/CD, 30% cost optimization).
4. **Scoring Confirmation**: Confirm whether to use the default 5×5 Risk Matrix & 1–5 Maturity Rubric in `references/scoring-rubric.md`, or a custom client scale.

## Round 5 — Remediation Roadmap, Ownership & Effort
1. **Time Horizons**: Confirm horizon buckets (default: Quick Wins 0–30 days, Short-Term 1–3 months, Mid-Term 3–6 months, Long-Term 6–12+ months).
2. **Dependencies & Sequencing**: Which fixes must happen before others (e.g., network redesign before DR cutover)?
3. **Budget / Effort Estimates**: Rough T-shirt sizing (`S`/`M`/`L`/`XL`) or cost ranges — mark `[TBD]` if procurement quotes are not ready.
4. **Owners & Sign-off**: Which team/role owns each action item, and who signs off on the final document?

---

## Probing Patterns (Chase Vague Answers)

| Vague User Answer | Required Follow-Up Probe |
|---|---|
| *"Server sering overload / lambat."* | *"Which server/service, during which peak hours, and what exact CPU/RAM/disk/latency metric did you observe? Any ticket ID or graph?"* |
| *"Backup sudah ada tapi belum pernah dites."* | *"What tool/schedule runs backups, where are they stored (same region/offsite), what is the retention period, and is there any documented restore test?"* |
| *"Keamanan masih kurang."* | *"Specifically which gap: MFA/IAM, unpatched OS/libraries, open firewall ports, plaintext secrets, missing WAF/EDR, or audit logging?"* |
| *"Nanti migrasi ke cloud."* | *"Which target cloud/region, which workloads move vs stay (rehost/replatform/refactor), and what is the target cutover deadline or compliance restriction?"* |

## Critical Facts Gate (Must Have Before Phase 3)
- Document metadata (ID, client/project, classification, author)
- Explicit In-Scope and Out-of-Scope lists
- At least 1 factual *As-Is* baseline description per assessed domain
- Every finding has Severity, Evidence (or explicit `[TBD]`), and Impact
- Clear Remediation Roadmap grouped by priority/horizon
