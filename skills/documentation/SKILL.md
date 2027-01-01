---
name: documentation
description: Multi-mode technical documentation skill producing As-Built/Handover Docs, System/Technical Architecture Docs, Operational Runbooks/SOPs, or User/Admin Guides, exported to Word (.docx) or PDF (.pdf). Includes mandatory Grill-Me interviews and reference template cloning. Gunakan saat user meminta membuat dokumentasi sistem, as-built/handover/BAST, runbook/SOP operasional, troubleshooting guide, user guide, atau admin guide.
license: MIT
compatibility: Requires Node.js 18+ to run scripts/export-doc.mjs for .docx/.pdf export; optional Chrome/Edge or LibreOffice for PDF.
metadata:
  author: boring-documentation-skills
  version: "1.0.0"
---

# Documentation Skill (Multi-Mode)

Produce clear, audience-tailored technical and operational documentation exported cleanly to **Word (`.docx`)** and/or **PDF (`.pdf`)**. Automatically routes to the right documentation mode:

| Mode | Best For | Reference Guide | Standard Template |
|---|---|---|---|
| **`as-built`** | Project handover, BAST, final deployed configuration, deviations from LLD, final inventory & access handover | `references/mode-as-built.md` | `assets/template-as-built.md` |
| **`system-docs`** | Technical/architecture reference for engineers (components, repos, setup, configs, integrations, limits) | `references/mode-system-docs.md` | `assets/template-system-docs.md` |
| **`runbook`** | Operational SOPs, routine tasks, alert response, symptom → diagnosis → resolution playbooks, escalation | `references/mode-runbook.md` | `assets/template-runbook.md` |
| **`user-admin`** | End-user guides and admin guides (role matrix, task-based step-by-step walkthroughs, FAQ, admin settings) | `references/mode-user-admin.md` | `assets/template-user-admin.md` |

## Mandatory Rules

1. **Zero Hallucination**: Never fabricate URLs, IPs, ports, credentials, CLI flags, UI button labels, SLA values, or LLD deviations. Mark missing facts `[TBD: description]`.
2. **Never Leak Real Secrets**: Document secret *locations* (e.g., Vault path, PAM group, env var name) — never plaintext passwords or API keys.
3. **Grill-Me Before Drafting**: Complete the mode-specific interview in `references/grill-me-guide.md` first (unless the user explicitly invokes the skip escape hatch).
4. **Adaptive Format**: Mirror the user's reference `.docx`/`.pdf`/`.md` example if supplied; otherwise use the standard template matching the selected mode.
5. **Natural Human-Authored Style (No Callout Boxes)**: Never use Markdown alert/callout boxes (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`, `> [!CRITICAL]`, `> [!ROLLBACK]`) or shaded highlight boxes — they make deliverables look AI-generated. Write key takeaways, warnings, gates, prerequisites, and rollback triggers directly as normal, concise paragraphs (optionally with an inline bold lead-in such as `**Overall Assessment Posture:**` or `**Rollback Trigger:**`) or structured tables.

---

## 6-Phase Workflow

### Phase 0 — Pre-Grill Context Scan
Inspect workspace files, repos, READMEs, IaC/K8s/Docker configs, LLDs, MOPs, runbooks, screenshots, and existing docs first.
- Identify the likely mode (`as-built`, `system-docs`, `runbook`, or `user-admin`) and extract existing facts so you never ask redundant questions.

### Phase 1 — Mode, Format, Reference & Output Discovery
Ask in Round 1:
1. Confirm documentation **mode**: `as-built`, `system-docs`, `runbook`, or `user-admin` (or a combined handover pack).
2. Reference/template: existing example or corporate `.docx`/`.pdf`/`.md` template, or built-in template for that mode?
   - If given a `.docx`, run:
     ```bash
     node scripts/export-doc.mjs --inspect "<path-to-example.docx>"
     ```
     Mirror its heading structure and table headers; ask before inserting any missing critical section.
3. Target audience (executive, L1/L2 ops, developer, admin, end user), language (`id` / `en`), output format (`docx`, `pdf`, or `both`), and branding (`branding.yaml` or corporate `.docx`).

### Phase 2 — Mandatory "Grill-Me" Multi-Round Interview
Follow `references/grill-me-guide.md`:
- Ask **3–5 focused questions per round** using the branch for the chosen mode.
- Offer quick options/defaults and probe vague answers for exact commands, UI paths, deviations, thresholds, or escalation contacts.
- Show a compact **Completeness Tracker** (`Complete` / `Partial` / `Missing`) after each round.
- **Escape Hatch**: If the user explicitly asks to skip remaining questions and generate now, mark every unanswered fact `[TBD: ...]`.

### Phase 3 — Summary Confirmation Gate
Before drafting, display ONE structured brief:
- Selected mode, audience, metadata, language, output format, template mode.
- Outline (built-in or mirrored from user example).
- Key sections/facts gathered + explicit list of open `[TBD: ...]` items.

Wait for user confirmation before Phase 4.

### Phase 4 — Author Markdown & Quality Audit
1. Draft the document using the mode's template (`assets/template-<mode>.md`) and guide (`references/mode-<mode>.md`).
2. Add Mermaid diagrams or embed provided screenshots (`![caption](path)`) where helpful.
3. Run the automated audit:
   ```bash
   node scripts/export-doc.mjs "<draft.md>" --check
   ```
4. Verify every item in `references/quality-checklist.md`.

### Phase 5 — Export Word / PDF & Verify
```bash
# Built-in enterprise format
node scripts/export-doc.mjs "<draft.md>" --format both --out ./output/

# Custom branding YAML
node scripts/export-doc.mjs "<draft.md>" --format both --branding ./branding.yaml --out ./output/

# Corporate .docx template / reference .docx
node scripts/export-doc.mjs "<draft.md>" --format both --template "<company.docx>" --out ./output/
```

Confirm generated files exist and are non-empty, then report output paths, sizes, warnings, and any open `[TBD: ...]` markers.

---

## Bundled Resources
- `references/grill-me-guide.md` — Mode selection + branching interview bank for all 4 modes
- `references/mode-as-built.md` — As-Built & Handover / BAST authoring guide
- `references/mode-system-docs.md` — Technical / System / Architecture Docs guide
- `references/mode-runbook.md` — Operational Runbook / SOP & Troubleshooting guide
- `references/mode-user-admin.md` — User Guide & Admin Guide authoring guide
- `references/quality-checklist.md` — Pre-export QA checklist
- `assets/template-as-built.md` — As-Built / Handover template
- `assets/template-system-docs.md` — System / Technical Docs template
- `assets/template-runbook.md` — Operational Runbook template
- `assets/template-user-admin.md` — User & Admin Guide template
- `assets/branding.example.yaml` — Custom branding YAML template
- `assets/corporate-template.docx` — Editable starter Word corporate template
- `scripts/export-doc.mjs` — Self-contained Node.js `.docx`/`.pdf` exporter, `--check`, and `--inspect`
