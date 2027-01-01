# Mode Guide — As-Built & Project Handover Documentation

Use with `assets/template-as-built.md`.

## Purpose
Records **exact reality as deployed**, serving as the contractual/operational baseline after build completion and during handover (BAST) from Delivery/Project team to Operations/Client.

## Key Sections & Quality Rules
1. **Executive Summary & Handover Scope** — Reference project/SOW/PO, go-live date, receiving team.
2. **LLD Deviation Register (Critical!)** — Explicitly list every difference between approved LLD and final production (`Dev ID | LLD Spec | Actual As-Built | Reason | Approved By | Date`). If none, state *"No deviations confirmed"* only after verifying with the user.
3. **Final Deployed Architecture** — Updated topology diagram (Mermaid or image) reflecting actual hosts, VIPs, subnets, and integrations.
4. **Final Inventory & Configuration Baseline** — Hostnames, IPs, VLANs, SKUs, OS/software versions, finalized port matrix, backup/DR jobs, monitoring targets.
5. **Access, Credentials & License Handover** — Never list plaintext passwords; list **secret vault/PAM paths, ownership transfers, admin groups, support contracts, vendor TAC IDs, and license renewal dates**.
6. **Acceptance Testing & Verification Summary** — FAT/UAT/SAT status, pending punch-list items / residual risks with owners & target dates.
7. **Formal Handover / BAST Sign-Off Table** — Project Manager, Lead Engineer, Receiving Ops Lead, Client Approver.
