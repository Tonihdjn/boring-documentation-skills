# MOP Standards & Zero-Ambiguity Rules

## 1. Zero-Ambiguity Step Writing
Every execution, verification, and rollback step must answer **WHO, WHERE, WHEN, WHAT, HOW TO VERIFY, and HOW LONG**.

**BAD (Rejected):**
- *"Update the application server to the new version and verify everything works."*

**GOOD (Accepted):**
- **Step**: `EX-03` | **Target**: `prod-jkt-app-01` (`10.20.30.11`) | **PIC**: App Ops | **Est.**: `5 min`
- **Action**:
  ```bash
  sudo systemctl stop billing-api && sudo ln -sfn /opt/billing-api/releases/v2.4.1 /opt/billing-api/current && sudo systemctl start billing-api
  ```
- **Expected Output / Verify**: `systemctl is-active billing-api` returns `active`; `curl -sf http://127.0.0.1:8080/health/ready` returns `{"status":"ok","version":"2.4.1"}` within 60s.
- **Rollback Ref**: `RB-03`

## 2. Maintenance Window Budget Formula
Always validate total time fits inside the approved window:

`Total Window >= Pre-Check + Execution + Post-Check + Full Rollback Duration + 20% Buffer`

If `Execution + Rollback` leaves no buffer, flag a **WARNING** during Phase 3 Confirmation Gate and recommend extending the window or splitting the change into two phases.

## 3. Go / No-Go Gate (T-15 min)
All critical Go/No-Go rows must be `PASS` before executing step `EX-01`:
- Approved CR/Ticket & CAB sign-off
- Verified backup/snapshot completed with checksum/status OK
- No active Sev-1 / Sev-2 incidents impacting target environment
- Primary Executor + Peer Verifier + Rollback Owner present in war-room
- Staging/UAT dry-run validated (or documented waiver)
- Out-of-band access (console/iLO/SSM) verified if network/OS changes are in scope

## 4. Point of No Return (PoNR)
Explicitly mark the **exact step** after which simple rollback is no longer safe (e.g., destructive schema drop, irreversible firmware upgrade, split-brain write traffic after cutover). State the Point of No Return clearly in a bold lead-in paragraph immediately BEFORE that step (never use a shaded callout box) and mandate an explicit Lead Go-ahead pause.

## 5. Secrets & Safety Hygiene
- NEVER embed real passwords, bearer tokens, SSH private keys, or live webhook secrets inside an MOP.
- Always reference vault/PAM paths or uppercase placeholders (e.g., `$DB_ADMIN_PASSWORD` loaded from Vault path `secret/prod/db`).
- Require explicit target flags on destructive commands (never `rm -rf $VAR/*` without guards; prefer moving to timestamped backup dir first).
