# Grill-Me Discovery Guide — Method of Procedure (MOP)

Complete **Phase 2** with **zero-ambiguity discipline**. Ask 3–5 focused questions per round and refuse to accept vague steps without probing.

```text
Completeness Tracker:
- [ ] Format, Metadata, CR/Ticket & Maintenance Window
- [ ] Roles, Escalation Matrix & Go/No-Go Criteria
- [ ] Prerequisites & Pre-Check Baseline (commands + expected outputs)
- [ ] Exact Step-by-Step Execution (commands, PIC, duration, verification)
- [ ] Post-Check, Rollback Triggers, Point of No Return & Rollback Steps
```

---

## Round 1 — Reference, Change Ticket & Maintenance Window
1. **Reference / Template**: Existing MOP/CAB template (`.docx`/`.pdf`/`.md`), or built-in standard (`assets/template.md`)?
2. **Metadata & Output**: `doc_id`, Change Request / Ticket ID, `client`/`project`, `author`/`reviewer`/`approver`, `language` (`id`/`en`), output (`docx`/`pdf`/`both`).
3. **Change Summary & Target Systems**: Exact hostnames/clusters/services/devices/DBs (CI list) being changed and target version/config change.
4. **Maintenance Window & Impact**: Start/end date & time **with timezone** (e.g., `2027-01-16 22:00–02:00 WIB`), expected downtime (zero / degraded / full outage + minutes), and impacted users/services.

## Round 2 — Roles, Escalation, Communication & Go/No-Go
1. **Roles & PICs**: Who is Change Lead, Primary Executor, Peer Verifier ("four-eyes"), App/Business Owner, and Approver/CAB?
2. **Escalation & Comms**: War-room bridge/channel, stakeholder notification cadence (T-24h, T-0, completion, abort), vendor TAC support IDs if relevant.
3. **Go / No-Go Criteria**: Exact conditions required BEFORE execution starts (e.g., backup verified green, no P1/P2 active incidents, peer reviewer on bridge, artifacts staged).
4. **Rollback Cutoff Time**: Latest clock time inside the window to trigger rollback safely before window end.

## Round 3 — Prerequisites & Pre-Checks
1. **Preparation Ahead of Window (T-24h / T-1h)**: Package/image uploads, firewall pre-staging, backups/snapshots taken, licenses/certs staged, freeze confirmed, dry-run/UAT sign-off.
2. **Pre-Check Commands & Expected Baseline**: Exact commands/URLs/queries to capture current healthy state BEFORE touching anything (e.g., cluster health, active connections, routing table, checksum, row count, error rate, HTTP 200).
3. **Access & Tools Required**: VPN/bastion, SSH key/PAM elevation, CLI versions, console/iLO/IPMI fallback access.

## Round 4 — Step-by-Step Execution (Strict Detail)
Ask the user to walk through every ordered change step. For EACH step confirm:
1. **Step ID & Action Title** (e.g., `EX-01`, `EX-02`, ...)
2. **Exact Command / GUI Path / Config Change** (sanitized — zero real passwords!)
3. **Target Node / Scope** (e.g., `db-standby-01`, never "the server")
4. **PIC & Estimated Duration** (in minutes — ensure total + rollback fits inside the window!)
5. **Expected Output & Immediate Verification** before moving to the next step

## Round 5 — Post-Checks / Smoke Tests & Rollback Plan
1. **Post-Check / Smoke Tests**: Exact technical AND functional/business tests proving success (latency, error rate, replication lag, synthetic login/transaction, monitoring clean).
2. **Rollback Triggers**: Objective failure conditions requiring immediate abort (e.g., error rate > 2% for 5 min, step fails twice, migration corrupts row count, cutoff time reached).
3. **Point of No Return (PoNR)**: Which exact step (if any) makes automated rollback impossible or destructive, and what forward-fix / DR restore applies after PoNR?
4. **Step-by-Step Rollback**: Exact reversed/recovery commands, PIC, estimated rollback duration, and post-rollback verification steps.
5. **Observation / Hypercare & Sign-Off**: Monitoring duration after completion (e.g., 2h hypercare) and who signs final closure.

---

## Probing Patterns (Chase Vague Answers)

| Vague User Answer | Required Follow-Up Probe |
|---|---|
| *"Restart service lalu pastikan normal."* | *"Which exact command restarts the service (e.g., `systemctl restart ...` or `kubectl rollout restart ...`), which host/namespace, what is the expected healthy output, and which health endpoint/log confirms normal?"* |
| *"Backup DB dulu."* | *"Exact backup command/tool, destination path/bucket, estimated backup duration/size, and how do we verify integrity (checksum, exit code, row count)?"* |
| *"Kalau gagal tinggal rollback."* | *"What objective trigger initiates rollback? Which step is the Point of No Return? What are the exact commands to restore service, how long does rollback take, and how do we verify the old state works?"* |
| *"Downtime sebentar saja."* | *"How many minutes exactly, which user-facing functions fail during that window, and is there a maintenance banner or traffic drain step?"* |

## Critical Facts Gate (Must Have Before Phase 3)
- CR/Ticket ID, exact maintenance window + timezone, and total step duration check
- Roles & escalation contacts (or explicit `[TBD]`)
- Explicit Go/No-Go criteria and prerequisites checklist
- Every execution step has: ID, PIC, duration, exact command/action (or `[TBD]`), and verification criteria
- Pre-checks, post-checks, **Point of No Return**, rollback triggers, and exact rollback steps
