# Scoring Rubric — Assessment Document

Use this default rubric unless the client specifies an alternative methodology during Grill-Me.

## 1. Finding Severity Scale

| Severity | Definition | Expected SLA to Address |
|---|---|---|
| **Critical** | Active vulnerability, imminent outage, confirmed SPOF on Tier-0 service, unrecoverable data-loss exposure, or severe compliance breach. | Immediate (0–7 days) |
| **High** | Significant weakness likely to cause extended downtime, major degradation, security compromise, or audit failure. | Urgent (1–30 days) |
| **Medium** | Notable deviation from best practice causing elevated operational risk, partial inefficiency, or localized failure impact. | Planned (1–3 months) |
| **Low** | Minor hygiene issue, documentation gap, or optimization opportunity with limited blast radius. | Backlog (3–6+ months) |
| **Info** | Observation or positive practice noted for completeness; no remediation required. | N/A |

## 2. Likelihood × Impact Risk Matrix (5×5)

**Likelihood (1–5):**
1. **Rare** — Exceptional circumstances only (<10% per year)
2. **Unlikely** — Could occur occasionally (10–25% per year)
3. **Possible** — Might occur periodically (25–50% per year)
4. **Likely** — Expected to occur multiple times or within 12 months (50–80%)
5. **Almost Certain** — Active issue or expected frequently (>80%)

**Impact (1–5):**
1. **Negligible** — No customer impact, minor internal inconvenience
2. **Minor** — Brief degradation (<15 min) or small workaround
3. **Moderate** — Noticeable service disruption (15–60 min), localized data rework, minor audit finding
4. **Major** — Prolonged outage (1–8 hrs), significant SLA breach, sensitive data risk, major audit finding
5. **Catastrophic** — Extended outage (>8 hrs), unrecoverable data loss, regulatory sanctions, reputational damage

**Risk Score = Likelihood × Impact (1–25):**
- **20–25**: `Critical`
- **12–19**: `High`
- **6–11**: `Medium`
- **1–5**: `Low`

| Likelihood \ Impact | 1 Negligible | 2 Minor | 3 Moderate | 4 Major | 5 Catastrophic |
|---|:---:|:---:|:---:|:---:|:---:|
| **5 Almost Certain** | 5 (Low) | 10 (Med) | 15 (High) | 20 (Crit) | 25 (Crit) |
| **4 Likely** | 4 (Low) | 8 (Med) | 12 (High) | 16 (High) | 20 (Crit) |
| **3 Possible** | 3 (Low) | 6 (Med) | 9 (Med) | 12 (High) | 15 (High) |
| **2 Unlikely** | 2 (Low) | 4 (Low) | 6 (Med) | 8 (Med) | 10 (Med) |
| **1 Rare** | 1 (Low) | 2 (Low) | 3 (Low) | 4 (Low) | 5 (Low) |

## 3. Maturity Level Scale (1–5)

| Level | Label | Operational Characteristics |
|:---:|---|---|
| **1** | **Initial / Ad-hoc** | Undocumented, reactive, depends on tribal knowledge; frequent firefighting. |
| **2** | **Repeatable / Developing** | Basic processes exist for core tasks, inconsistently applied across teams/systems. |
| **3** | **Defined / Standardized** | Documented standards, baseline monitoring, periodic reviews, clear ownership. |
| **4** | **Managed / Measured** | KPIs/SLIs actively tracked, automated testing/patching/backups, proactive capacity planning. |
| **5** | **Optimized / Resilient** | Continuous improvement, self-healing/automated remediation, validated DR chaos drills, cost-governed. |

## 4. Roadmap Effort Sizing (T-Shirt)

| Size | Typical Effort | Typical Elapsed Time |
|:---:|---|---|
| **S** | < 5 person-days | 1–2 weeks |
| **M** | 5–20 person-days | 2–6 weeks |
| **L** | 20–60 person-days | 1–3 months |
| **XL** | > 60 person-days (program/project) | 3–12 months |
