---
title: "Method of Procedure — [TBD: Change Title]"
subtitle: "Change Execution, Verification, and Rollback Plan"
doc_type: "Method of Procedure (MOP)"
doc_id: "MOP-CHG-001"
version: "1.0"
status: "Draft"
date: "2027-01-01"
classification: "CONFIDENTIAL"
author: "[TBD: Change Engineer]"
reviewer: "[TBD: Peer Reviewer]"
approver: "[TBD: CAB / Approver]"
client: "[TBD: Client / System Owner]"
project: "[TBD: Project / Change Name]"
organization: "[TBD: Operations / Delivery Team]"
language: "en"
revision_history:
  - version: "0.1"
    date: "2027-01-01"
    author: "[TBD: Change Engineer]"
    description: "Initial MOP draft for peer review"
---

# 1. Change Overview & Window

| Field | Detail |
|---|---|
| **Change Request / Ticket** | [TBD: CR-YYYY-XXXX] |
| **Change Type / Risk Level** | [TBD: Normal / Emergency / Standard — Low / Medium / High] |
| **Target Systems / CIs** | [TBD: Exact hostnames, clusters, devices, databases] |
| **Maintenance Window** | [TBD: YYYY-MM-DD HH:MM – HH:MM TZ (e.g., WIB / UTC+7)] |
| **Estimated Execution Time** | [TBD: e.g., 60 min (Pre 15m + Exec 30m + Post 15m)] |
| **Estimated Rollback Time** | [TBD: e.g., 25 min] |
| **Rollback Cutoff Time** | [TBD: HH:MM TZ — start rollback no later than this time] |
| **Expected Downtime / Impact** | [TBD: e.g., 10 min service degradation / zero downtime] |

## 1.1 Purpose & Scope
[TBD: Clearly state what is changing, why, current version/state -> target version/state, and what is explicitly NOT touched.]

# 2. Roles, Contacts & Escalation Matrix

| Role | Name | Team | Contact / Bridge | Responsibility |
|---|---|---|---|---|
| **Change Lead** | [TBD] | [TBD] | [TBD] | Go/No-Go, timeline & rollback decision |
| **Primary Executor** | [TBD] | [TBD] | [TBD] | Executes MOP steps |
| **Peer Verifier** | [TBD] | [TBD] | [TBD] | Four-eyes command & output verification |
| **App / Business Owner** | [TBD] | [TBD] | [TBD] | Smoke test sign-off |
| **Escalation Manager** | [TBD] | [TBD] | [TBD] | Sev-1 escalation / executive notice |

# 3. Go / No-Go Criteria (T-15 Minutes)

> [!IMPORTANT]
> Do NOT start execution step `EX-01` unless every mandatory Go/No-Go item below is marked **PASS**.

| # | Criterion | Required Evidence | Status |
|:---:|---|---|:---:|
| 1 | Change Request approved by CAB | Ticket status = `Scheduled / Approved` | [ ] PASS / [ ] FAIL |
| 2 | Full backup / snapshot verified | Job ID & checksum / status = `SUCCESS` | [ ] PASS / [ ] FAIL |
| 3 | No active Sev-1 / Sev-2 incidents | Status page / incident queue clear | [ ] PASS / [ ] FAIL |
| 4 | Executor, Verifier & Owner on bridge | Roll call confirmed | [ ] PASS / [ ] FAIL |
| 5 | Artifacts / packages staged & verified | SHA-256 checksum matches release note | [ ] PASS / [ ] FAIL |

# 4. Prerequisites Checklist (Complete Before Window)

- [ ] **PR-01**: Stakeholder maintenance notification sent at T-24h (`[TBD: distribution list / channel]`).
- [ ] **PR-02**: Access verified (VPN, bastion, PAM/sudo elevation, out-of-band console `[TBD]`).
- [ ] **PR-03**: Target binaries/images/configs staged on `[TBD: path/registry]`.
- [ ] **PR-04**: Pre-change config/DB backup completed and integrity verified (`[TBD: backup ID/path]`).
- [ ] **PR-05**: Rollback artifacts and credentials accessible via Vault/PAM (`[TBD: secret path]`).
- [ ] **PR-06**: Monitoring alert silencing / maintenance mode prepared (`[TBD: tool/schedule]`).

# 5. Pre-Check (Baseline Capture)

| Step ID | Target | PIC | Est. | Exact Command / Action | Expected Output / Baseline | Status |
|---|---|---|:---:|---|---|:---:|
| **PC-01** | [TBD: target host] | Executor | 5m | `[TBD: e.g., systemctl status <svc>]` | `active (running)`, zero recent errors | [ ] PASS / [ ] FAIL |
| **PC-02** | [TBD: endpoint] | Verifier | 5m | `[TBD: e.g., curl -sfI https://<url>/health]` | HTTP `200 OK`, record current version | [ ] PASS / [ ] FAIL |
| **PC-03** | [TBD: database/cluster] | Executor | 5m | `[TBD: capture baseline metrics / row count / quorum]` | Record output as rollback baseline | [ ] PASS / [ ] FAIL |

# 6. Step-by-Step Execution Procedure

> [!WARNING]
> Stop immediately and notify the Change Lead if ANY step fails twice or returns unexpected output. Do not improvise undocumented commands in production.

| Step ID | Target | PIC | Est. | Exact Command / Action | Expected Output / Verification | RB Ref | Status |
|---|---|---|:---:|---|---|:---:|:---:|
| **EX-01** | [TBD] | Executor | 5m | `[TBD: drain traffic / enable maintenance mode]` | Zero active in-flight sessions / banner live | RB-01 | [ ] PASS / [ ] FAIL |
| **EX-02** | [TBD] | Executor | 5m | `[TBD: backup config file to /var/backups/mop-xxx/]` | Backup file created; verify size & checksum | RB-02 | [ ] PASS / [ ] FAIL |
| **EX-03** | [TBD] | Executor | 10m | `[TBD: apply upgrade / config / deployment]` | Exit code `0`, no fatal errors in logs | RB-03 | [ ] PASS / [ ] FAIL |
| **EX-04** | [TBD] | Executor | 5m | `[TBD: restart / reload / re-enable traffic]` | Service healthy; target version active | RB-04 | [ ] PASS / [ ] FAIL |

> [!CRITICAL]
> **POINT OF NO RETURN (PoNR)**: **[TBD: Step ID — e.g., EX-03 destructive schema change]**. After this step begins, simple rollback is no longer possible without restoring data/reconciling transactions. Obtain explicit **Change Lead verbal + written GO** in the war-room before proceeding.

# 7. Post-Check & Smoke Tests

| Step ID | Target | PIC | Est. | Exact Verification Command / Test | Expected Result | Status |
|---|---|---|:---:|---|---|:---:|
| **PS-01** | [TBD: app/service] | Executor | 5m | `[TBD: health/version endpoint check]` | HTTP `200 OK`, target version confirmed | [ ] PASS / [ ] FAIL |
| **PS-02** | [TBD: logs/metrics] | Verifier | 5m | `[TBD: check error rate, latency, 5xx logs]` | Error rate & latency within baseline | [ ] PASS / [ ] FAIL |
| **PS-03** | [TBD: business flow] | App Owner | 5m | `[TBD: end-to-end synthetic user transaction]` | Transaction succeeds end-to-end | [ ] PASS / [ ] FAIL |

# 8. Rollback / Backout Plan

> [!ROLLBACK]
> **Trigger rollback immediately if ANY condition occurs:**
> 1. Any execution step (`EX-xx`) fails twice and cannot be safely resolved within 10 minutes.
> 2. Post-check `PS-01`–`PS-03` fails (error rate > **[TBD: e.g., 2%]** or core flow broken).
> 3. **Rollback Cutoff Time** (`[TBD: HH:MM TZ]`) is reached before execution completes.

| Step ID | Target | PIC | Est. | Exact Rollback Command / Action | Expected Output / Verification | Status |
|---|---|---|:---:|---|---|:---:|
| **RB-04** | [TBD] | Executor | 5m | `[TBD: stop/drain changed service]` | Traffic drained / service stopped | [ ] PASS / [ ] FAIL |
| **RB-03** | [TBD] | Executor | 10m | `[TBD: revert binary/image/migration to previous version]` | Previous version restored cleanly | [ ] PASS / [ ] FAIL |
| **RB-02** | [TBD] | Executor | 5m | `[TBD: restore config from /var/backups/mop-xxx/]` | Config checksum matches pre-change | [ ] PASS / [ ] FAIL |
| **RB-01** | [TBD] | Verifier | 5m | `[TBD: resume traffic & rerun PC-01..PC-03]` | Service restored to pre-change baseline | [ ] PASS / [ ] FAIL |

# 9. Communication & Post-Implementation Sign-Off

- **Completion / Abort Notice**: Send summary email/message to `[TBD: distribution list]` with final status (`Completed` / `Rolled Back`), start/end times, and any anomalies.
- **Hypercare Monitoring Window**: `[TBD: e.g., 2 hours post-change]`.

| Role | Name | Signature / Approval | Date & Time (TZ) | Final Outcome |
|---|---|---|---|---|
| Change Lead | [TBD] | | | [ ] Closed / [ ] Rolled Back |
| Primary Executor | [TBD] | | | |
| Peer Verifier | [TBD] | | | |
| App / Business Owner | [TBD] | | | |
