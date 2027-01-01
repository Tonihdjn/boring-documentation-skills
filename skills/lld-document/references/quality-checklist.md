# Quality Checklist — LLD Document

Verify before exporting final `.docx`/`.pdf`:

- [ ] Frontmatter complete (`title`, `subtitle`, `doc_type`, `doc_id`, `version`, `status`, `date`, `classification`, `author`, `reviewer`, `approver`, `client`, `project`, `organization`, `language`, `revision_history`).
- [ ] Upstream HLD / BRD / Assessment references are explicitly linked or marked `[TBD]`.
- [ ] Scope, Non-Goals, and Assumptions are clearly defined.
- [ ] Architecture diagram(s) accurately match the written tables and specifications.
- [ ] Zero fabricated IPs, VLANs, ports, instance SKUs, API fields, DB columns, or costs — unknown values are marked `[TBD: ...]`.
- [ ] **Infra/Cloud profile**: Naming convention, IP/VLAN table, least-privilege Firewall/Port matrix, Sizing table, HA/DR (RPO/RTO), Backup policy, Hardening, and BOM are complete.
- [ ] **Software/App profile**: Component boundaries, Sequence diagram, API/Event contracts, DB schema & indexes, Resilience/Retry/DLQ, Config/Env table, AuthN/AuthZ, and SLOs are complete.
- [ ] Key trade-offs are captured as Architecture Decision Records (ADRs).
- [ ] No AI-style callout/admonition boxes (`> [!NOTE]`, `> [!IMPORTANT]`, `> [!WARNING]`, etc.) appear anywhere in the document.
- [ ] `node scripts/export-doc.mjs <file.md> --check` passes with zero errors.
- [ ] Remaining `[TBD: ...]` items are summarized for the user in the final response.
