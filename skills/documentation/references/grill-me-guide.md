# Grill-Me Discovery Guide — Documentation (Multi-Mode)

Ask **3–5 questions per round**. First lock in the mode in Round 1, then run the matching branch for Rounds 2–4 and close with Round 5.

```text
Completeness Tracker:
- [ ] Mode, Audience, Format, Metadata & Branding
- [ ] Core Scope & Source-of-Truth References
- [ ] Mode-Specific Technical / Operational Details
- [ ] Access, Security, Escalation / Support Details
- [ ] Diagrams, Screenshots & Final Brief Confirmation
```

---

## Round 1 — Mode Selection, Reference & Metadata
1. **Documentation Mode**: Which mode fits best?
   - A) **As-Built / Project Handover** (BAST, final config, deviations from LLD, handover sign-off)
   - B) **System / Technical Docs** (architecture, components/repos, deployment, configs, integrations)
   - C) **Operational Runbook / SOP** (routine tasks, alerts, troubleshooting playbooks, escalation)
   - D) **User Guide / Admin Guide** (roles, task workflows, admin settings, FAQ)
2. **Reference / Template**: Do you have an existing example/corporate template (`.docx`/`.pdf`/`.md`), or should we use the built-in template for that mode?
3. **Target Audience & Metadata**: Who reads this doc (L1/L2 Ops, Dev, Admin, End User, Client)? Confirm `doc_id`, `client`/`project`, `author`/`reviewer`/`approver`, `classification`, `language` (`id`/`en`), output (`docx`/`pdf`/`both`).

---

## Branch A — As-Built / Handover (`as-built`)
- **Round 2**: Approved LLD/MOP references, final deployed architecture & sites/regions, exact final inventory (servers, IPs, VLANs, clusters, cloud accounts, software versions).
- **Round 3**: **Deviations from LLD** (what changed during implementation, why, approved by whom?), final firewall/port rules, active monitoring/backup/DR jobs, and UAT/FAT/SAT acceptance summary.
- **Round 4**: Handover items (Vault/PAM paths — never plaintext passwords!), license keys/support contracts/expiry dates, known issues/residual risks, vendor TAC IDs, and formal handover/BAST signatories.

## Branch B — System / Technical Docs (`system-docs`)
- **Round 2**: System purpose, business boundaries, component/repo map, tech stack & pinned versions, external integrations/dependencies.
- **Round 3**: Local dev/build setup, CI/CD & deployment steps, environment variables & configuration reference, data storage & retention, security/auth model.
- **Round 4**: Known limitations, scalability bottlenecks, rate limits, SLA/SLOs, testing strategy, observability endpoints & dashboards.

## Branch C — Operational Runbook / SOP (`runbook`)
- **Round 2**: Service criticality (Tier-0/1/2), SLA/hours of support, on-call team, routine operational tasks (daily/weekly/monthly health checks, cert rotation, patching, log cleanup).
- **Round 3**: **Top Alerts & Troubleshooting Playbooks** — for each failure scenario ask: *Alert/Symptom -> Diagnosis Command -> Likely Cause -> Exact Fix Command -> Verification -> Escalation Condition*.
- **Round 4**: Backup/restore drill commands, start/stop/restart order, emergency contacts, escalation matrix (L1 -> L2 -> L3 -> Vendor), communication templates.

## Branch D — User Guide / Admin Guide (`user-admin`)
- **Round 2**: Roles covered (End User vs Power User vs System Admin), login/SSO/MFA flow, prerequisites/browser/network requirements, URLs (prod/UAT).
- **Round 3**: Top 5–10 real user/admin tasks (step-by-step UI navigation paths & exact menu/button labels — never guess UI labels!).
- **Round 4**: Admin-only settings (user provisioning, RBAC, config toggles, audit logs), common error messages/FAQ, support channel & SLA.

---

## Round 5 — Visuals, Diagrams & Open Gaps
1. Are there **screenshots, topology images, or existing diagrams** to embed (file paths)? Otherwise should we generate Mermaid diagrams?
2. Confirm any remaining unknown values to mark `[TBD: ...]`, and confirm if you are ready for the **Phase 3 Summary Confirmation Gate**.

## Probing Patterns (Chase Vague Answers)
| Vague User Answer | Required Follow-Up Probe |
|---|---|
| *"Sama persis seperti LLD."* | *"Were there ZERO deviations during build (IPs, versions, instance sizes, firewall ports, hostnames)? Should we state 'No deviations verified as of [date]' or list minor changes?"* |
| *"Kalau alert nyala, cek server lalu restart."* | *"Which exact alert name/threshold, which log/metric command diagnoses root cause, what confirms it's safe to restart, and when must L1 escalate to L2/L3?"* |
| *"Jelaskan cara pakai menu laporan."* | *"What are the exact menu/button labels, required role/permission, available filter fields, and export formats (CSV/PDF/Excel)?"* |
