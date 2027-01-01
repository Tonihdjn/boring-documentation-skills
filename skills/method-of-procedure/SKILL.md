---
name: method-of-procedure
description: Create zero-ambiguity Method of Procedure (MOP) documents for maintenance, upgrades, migrations, cutovers, and deployments (CR/window, Go/No-Go, prerequisites, pre-checks, exact step-by-step execution, post-checks, Point of No Return, and rollback plan) exported to Word (.docx) or PDF (.pdf). Includes mandatory strict Grill-Me interviews and reference template cloning. Gunakan saat user meminta membuat MOP, prosedur eksekusi perubahan, change plan, maintenance/cutover guide, atau rollback plan.
license: MIT
compatibility: Requires Node.js 18+ to run scripts/export-doc.mjs for .docx/.pdf export; optional Chrome/Edge or LibreOffice for PDF.
metadata:
  author: boring-documentation-skills
  version: "1.0.0"
---

# Method of Procedure (MOP) Skill

Produce **zero-ambiguity, CAB-ready Method of Procedure (MOP)** documents for infrastructure, cloud, network, database, and software changes, exported cleanly to **Word (`.docx`)** and/or **PDF (`.pdf`)**.

## Mandatory Rules

1. **Zero Ambiguity**: Every execution, pre-check, post-check, and rollback step MUST specify an **exact action/command**, **PIC/role**, **estimated duration**, **expected output / verification**, and **Pass/Fail checkbox**. Never write vague instructions like *"restart service and verify"*.
2. **Zero Hallucination**: Never guess hostnames, IPs, cluster names, credentials, SQL statements, CLI flags, maintenance times, or phone numbers. Unknown values MUST be marked `[TBD: description]`.
3. **Strict Rollback Discipline**: Every MOP must explicitly state **Go/No-Go criteria**, **Rollback triggers**, **Point of No Return (PoNR)**, and **step-by-step rollback procedures** aligned with execution steps.
4. **Grill-Me Before Drafting**: Complete the strict discovery interview in `references/grill-me-guide.md` first (unless the user explicitly invokes the skip escape hatch).
5. **Natural Human-Authored Style (No Callout Boxes)**: Never use Markdown alert/callout boxes (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`, `> [!CRITICAL]`, `> [!ROLLBACK]`) or shaded highlight boxes — they make deliverables look AI-generated. Write key takeaways, warnings, gates, prerequisites, and rollback triggers directly as normal, concise paragraphs (optionally with an inline bold lead-in such as `**Overall Assessment Posture:**` or `**Rollback Trigger:**`) or structured tables.

---

## 6-Phase Workflow

### Phase 0 — Pre-Grill Context Scan
Inspect available scripts, Ansible/Terraform/Helm/K8s files, SQL migrations, runbooks, LLD documents, change tickets, and topology notes in the workspace.
- Extract real service names, commands, config paths, namespaces, and validation endpoints.
- Summarize what was found before starting Round 1 so you never repeat known facts.

### Phase 1 — Format, Reference & Output Discovery
Ask in Round 1:
1. Reference/template: existing MOP example or corporate CAB template (`.docx`, `.pdf`, `.md`), or built-in standard (`assets/template.md`)?
   - If the user provides a `.docx` example, run:
     ```bash
     node scripts/export-doc.mjs --inspect "<path-to-example.docx>"
     ```
     Mirror its structure and table columns. If **Rollback Plan**, **Go/No-Go**, or **Pre-Check/Post-Check** is missing from their example, explicitly ask whether to add it (strongly recommended for CAB safety) or follow the example verbatim.
2. Language (`id` / `en`), output format (`docx`, `pdf`, or `both`), and branding (`branding.yaml` or corporate `.docx`).

### Phase 2 — Mandatory "Grill-Me" Multi-Round Interview
Follow `references/grill-me-guide.md`:
- Ask **3–5 sharp questions per round** with quick defaults where useful.
- **Chase vague steps relentlessly**: if an execution step lacks an exact command, expected output, duration, or rollback action, ask a targeted follow-up immediately.
- Maintain a **Completeness Tracker** (`Complete` / `Partial` / `Missing`) after each round.
- **Escape Hatch**: Only stop interviewing early if the user explicitly instructs you to skip and proceed; mark every missing command/detail as `[TBD: ...]`.

### Phase 3 — Summary Confirmation Gate
Before authoring, present ONE structured brief:
- CR/Ticket metadata, maintenance window (with timezone), downtime/impact, template mode, language, output format.
- Roles & Escalation matrix + Go/No-Go criteria.
- Ordered execution timeline (Pre-Check -> Execution -> Post-Check -> Validation) + total estimated duration vs window buffer.
- Rollback trigger, **Point of No Return**, and rollback duration.
- Explicit list of open `[TBD: ...]` items.

Wait for user confirmation before Phase 4.

### Phase 4 — Author Markdown & Quality Audit
1. Draft the MOP using `assets/template.md` (or the mirrored outline), `references/mop-standards.md`, and `references/rollback-patterns.md`.
2. State risky actions, Point of No Return (PoNR), and rollback triggers directly in plain paragraphs with bold inline lead-ins or structured tables — never use callout/admonition boxes.
3. Never embed real plaintext passwords, API tokens, or private keys — reference secret manager paths or placeholders (`<DB_PASSWORD>`).
4. Run the automated audit (also checks for recommended MOP sections):
   ```bash
   node scripts/export-doc.mjs "<draft.md>" --check
   ```
5. Verify every item in `references/quality-checklist.md`.

### Phase 5 — Export Word / PDF & Verify
```bash
# Built-in enterprise format
node scripts/export-doc.mjs "<draft.md>" --format both --out ./output/

# Custom branding YAML
node scripts/export-doc.mjs "<draft.md>" --format both --branding ./branding.yaml --out ./output/

# Corporate .docx template / reference CAB MOP
node scripts/export-doc.mjs "<draft.md>" --format both --template "<company.docx>" --out ./output/
```

Verify output files exist and are non-empty, then report paths, sizes, warnings, and any open `[TBD: ...]` items that must be filled before CAB approval/execution.

---

## Bundled Resources
- `references/grill-me-guide.md` — Strict 5-round interview bank & probing rules for zero-ambiguity MOPs
- `references/mop-standards.md` — Change control, window sizing, good-vs-bad step standards, Go/No-Go, PoNR
- `references/rollback-patterns.md` — Rollback patterns (Infra/VM/Cloud, Network/DNS, DB, App/K8s, Cutover)
- `references/quality-checklist.md` — Pre-CAB / pre-export QA checklist
- `assets/template.md` — Standard enterprise MOP Markdown template
- `assets/branding.example.yaml` — Custom branding YAML template
- `assets/corporate-template.docx` — Editable starter Word corporate template
- `scripts/export-doc.mjs` — Self-contained Node.js `.docx`/`.pdf` exporter, `--check`, and `--inspect`
