# Quality Checklist — Method of Procedure (MOP)

Verify every item before submitting to CAB or exporting `.docx`/`.pdf`:

- [ ] Frontmatter complete (`title`, `subtitle`, `doc_type: "Method of Procedure (MOP)"`, `doc_id`, `version`, `status`, `date`, `classification`, `author`, `reviewer`, `approver`, `client`, `project`, `organization`, `language`, `revision_history`).
- [ ] CR/Ticket ID, exact target CI list, maintenance window **with timezone**, and expected downtime are clearly stated.
- [ ] Total estimated duration (`Pre-Check + Execution + Post-Check + Rollback`) fits inside the maintenance window with buffer.
- [ ] Roles, Escalation Matrix, and Stakeholder Notification plan are complete.
- [ ] Go/No-Go criteria table exists with clear `PASS / FAIL` checks.
- [ ] Prerequisites checklist uses `- [ ]` checkboxes and separates T-24h/T-1h prep from window execution.
- [ ] Every Pre-Check, Execution, Post-Check, and Rollback step has: **Step ID**, **Target**, **PIC**, **Est. Duration**, **Exact Action/Command**, **Expected Output / Verification**, and **Pass/Fail checkbox**.
- [ ] **Point of No Return (PoNR)** is explicitly called out with a `> [!CRITICAL]` box.
- [ ] Rollback triggers and step-by-step rollback procedure (`> [!ROLLBACK]`) are complete and match execution steps.
- [ ] Zero real passwords, tokens, or private keys embedded anywhere in the document.
- [ ] Zero hallucinated hostnames, IPs, flags, or outputs — unknowns marked `[TBD: ...]`.
- [ ] `node scripts/export-doc.mjs <file.md> --check` passes with zero errors and zero missing MOP section warnings.
- [ ] All remaining `[TBD: ...]` items are highlighted to the user as mandatory pre-execution action items.
