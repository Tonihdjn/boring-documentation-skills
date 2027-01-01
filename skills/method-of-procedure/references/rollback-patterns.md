# Rollback Patterns — Method of Procedure

Select and adapt the pattern matching the change type. Ensure every rollback step specifies exact commands, PIC, duration, and verification criteria.

## 1. Application / Container / Kubernetes Release
- **Strategy**: Keep previous release symlink or container image tag immutable and pullable locally.
- **Commands**: `kubectl rollout undo deployment/<name> -n <ns>` or re-point symlink to previous release dir and restart service.
- **Verify**: Previous version reported on `/health/ready`, pods `Ready`, 5xx error rate returns to baseline for 10 min.
- **PoNR Note**: Usually reversible until an incompatible DB migration runs (use expand-and-contract pattern to keep DB backwards compatible).

## 2. Database Schema / Data Migration
- **Strategy**: Pre-migration snapshot/dump + backwards-compatible *expand* migrations separate from *contract* drops.
- **Before PoNR (no live writes post-migration)**: Stop app writes, restore snapshot or run tested down-migration script, verify row counts/checksums.
- **After PoNR (live writes committed)**: Do NOT blindly restore old snapshot (loses new transactions). Document forward-fix or selective point-in-time recovery + reconciliation decision escalated to Business Owner & DBA Lead.

## 3. Infrastructure / VM / OS Patching
- **Strategy**: Offline or quiesced VM snapshot/AMI taken pre-change; config directory tar backup (`cp -a` to `/var/backups/mop-<cr-id>/`).
- **Rollback**: Revert modified config files or boot from pre-change snapshot/previous kernel in GRUB via out-of-band console.
- **Verify**: Host reachable, services active, cluster quorum healthy, monitoring green.

## 4. Network / Firewall / Load Balancer / DNS
- **Strategy**: Export full running config backup before editing; configure automatic revert timer (`commit confirmed 10` on Junos/IOS-XR, `at` job reverting sshd/iptables if session drops) and lower DNS TTL to `60–300s` at T-24h.
- **Rollback**: Restore exported config/rule IDs, re-point VIP/backend pool to original target, restore original DNS record.
- **Verify**: End-to-end TCP/TLS probe, traceroute/BGP neighbor state, synthetic transaction green.

## 5. Cutover / Migration (DC or Cloud)
- **Strategy**: Dual-run / staged DNS or LB weighted shift (10% -> 50% -> 100%) while keeping source environment warm and read-only/synced during hypercare.
- **Rollback**: Freeze writes on target, switch LB/DNS weight back to source, reconcile delta writes if any.
- **PoNR**: Once source environment is decommissioned or reverse sync is disabled after live writes accumulate.
