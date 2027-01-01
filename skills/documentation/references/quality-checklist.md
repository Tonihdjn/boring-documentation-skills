# Quality Checklist — Documentation (Multi-Mode)

Verify before final `.docx`/`.pdf` export:

- [ ] Correct mode selected (`as-built`, `system-docs`, `runbook`, or `user-admin`) matching the user's audience and goal.
- [ ] Frontmatter complete (`title`, `subtitle`, `doc_type`, `doc_id`, `version`, `status`, `date`, `classification`, `author`, `reviewer`, `approver`, `client`, `project`, `organization`, `language`, `revision_history`).
- [ ] Zero fabricated URLs, IPs, ports, UI labels, commands, SLA numbers, or deviations — unknowns marked `[TBD: ...]`.
- [ ] Zero real plaintext passwords, tokens, or private keys anywhere in the document.
- [ ] Mode-specific essentials verified:
  - `as-built`: LLD Deviation Register, Final Inventory, Handover/Licenses (vault paths only), BAST Sign-off.
  - `system-docs`: Architecture diagram, Repo/Component map, Deployment, Config/Env table, Integrations, Limitations.
  - `runbook`: Service Card, Routine Tasks, Symptom → Diagnosis → Fix → Verify → Escalate playbooks, Escalation Matrix.
  - `user-admin`: Role Matrix, Goal-based step-by-step tasks with exact UI labels, Admin section, FAQ, Support SLA.
- [ ] No AI-style callout/admonition boxes (`> [!NOTE]`, `> [!IMPORTANT]`, `> [!WARNING]`, etc.) appear anywhere in the document.
- [ ] `node scripts/export-doc.mjs <file.md> --check` passes with zero errors (no broken image paths).
- [ ] Open `[TBD: ...]` markers reported cleanly to the user.
