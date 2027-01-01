# Mode Guide — Operational Runbook / SOP

Use with `assets/template-runbook.md`.

## Purpose
Equips L1/L2/L3 operations engineers to **keep the service healthy and recover quickly under pressure** without tribal knowledge.

## Key Sections & Quality Rules
1. **Service Card & Criticality** — Tier, business owner, support hours, SLA/SLO, key URLs/dashboards, dependency summary, on-call channel.
2. **Start / Stop / Restart Sequence** — Exact dependency-safe order and health check command after each action.
3. **Routine Operational Tasks** — Daily / Weekly / Monthly / Quarterly checklists (`Task | Frequency | Owner | Command/Tool | Expected Result`).
4. **Alert Response & Troubleshooting Playbooks** — Structured per alert/symptom:
   - **Alert / Symptom** (exact alert name or user-visible error)
   - **Severity & Impact**
   - **Diagnosis Steps** (exact read-only commands/queries)
   - **Resolution Steps** (exact fix commands + cautions)
   - **Verification** (command/metric proving recovery)
   - **Escalation Trigger** (when to stop retrying and page L2/L3/Vendor)
5. **Backup, Restore & Failover Procedures** — Exact restore command pointers, last verified drill date, RPO/RTO.
6. **Escalation Matrix & Incident Comms** — L1 -> L2 -> L3 -> Vendor TAC contacts + status update cadence.
