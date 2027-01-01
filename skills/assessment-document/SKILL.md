---
name: assessment-document
description: Create structured enterprise Assessment Documents (As-Is vs To-Be, Findings & Gap Register, Risk Matrix, Maturity Score, Remediation Roadmap) and export to Word (.docx) or PDF (.pdf). Features mandatory Grill-Me discovery interviews and reference template cloning. Gunakan saat user meminta membuat dokumen assessment, audit/evaluasi sistem, gap analysis, readiness/migration assessment (infra, cloud, network, security, atau software).
license: MIT
compatibility: Requires Node.js 18+ to run scripts/export-doc.mjs for .docx/.pdf export; optional Chrome/Edge or LibreOffice for PDF.
metadata:
  author: boring-documentation-skills
  version: "1.0.0"
---

# Assessment Document Skill

Produce evidence-backed, executive-ready **Assessment Documents** for IT Infrastructure, Cloud, Network, Security/Compliance, Migration Readiness, or Software/Application Architecture, exported cleanly to **Word (`.docx`)** and/or **PDF (`.pdf`)**.

## Mandatory Rules

1. **Zero Hallucination**: Never fabricate server counts, IP addresses, SLA metrics, audit scores, benchmark numbers, costs, or evidence. Unknown facts MUST be marked `[TBD: description]`.
2. **Grill-Me Before Drafting**: Do NOT immediately write the final assessment document. Always complete the discovery interview in `references/grill-me-guide.md` first (unless the user explicitly invokes the skip escape hatch).
3. **Evidence-Linked Findings**: Every finding must cite concrete evidence (file, command output, interview note, config snapshot, or `[TBD: evidence]`) and link to business/technical impact.
4. **Adaptive Structure**: Follow the user's reference `.docx`/`.pdf`/`.md` example if provided; otherwise use the built-in standard in `assets/template.md`.
5. **Natural Human-Authored Style (No Callout Boxes)**: Never use Markdown alert/callout boxes (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`, `> [!CRITICAL]`, `> [!ROLLBACK]`) or shaded highlight boxes — they make deliverables look AI-generated. Write key takeaways, warnings, gates, prerequisites, and rollback triggers directly as normal, concise paragraphs (optionally with an inline bold lead-in such as `**Overall Assessment Posture:**` or `**Rollback Trigger:**`) or structured tables.

---

## 6-Phase Workflow

### Phase 0 — Pre-Grill Context Scan (Zero Redundant Questions)
Before asking a single question, inspect any files, configs, diagrams, spreadsheets, logs, repositories, or existing docs provided in the workspace.
- Extract already-known facts (inventory, architecture, versions, pain points, client/project names, compliance references).
- Briefly summarize what you already found so you only ask for missing or ambiguous details.

### Phase 1 — Format, Reference & Output Discovery
Ask the user in Round 1:
1. Do they have an existing example document or corporate template (`.docx`, `.pdf`, or `.md`) to follow, or should you use the built-in standard (`assets/template.md`)?
   - If the user provides a `.docx` example/template, run:
     ```bash
     node scripts/export-doc.mjs --inspect "<path-to-example.docx>"
     ```
     Mirror its heading hierarchy and table columns. If a critical assessment section (such as Risk Matrix or Remediation Roadmap) is absent from the example, ask whether to add it or follow the example verbatim.
   - If the user provides a `.pdf` or `.md` example, read it directly and extract its structure.
2. Desired document language (`id` Bahasa Indonesia or `en` English) and output format (`docx`, `pdf`, or `both`).
3. Branding preferences: default style, custom `branding.yaml` (see `assets/branding.example.yaml`), or corporate Word template (`assets/corporate-template.docx` or their own `.docx`).

### Phase 2 — Mandatory "Grill-Me" Multi-Round Interview
Follow `references/grill-me-guide.md` strictly:
- Ask **3–5 sharp, grouped questions per round** — never dump 20+ questions at once.
- Offer concise default options so the user can reply quickly (e.g., *"1A, 2 AWS Jakarta, ..."*).
- **Actively probe vague answers**: if the user says "server sering lambat" or "security kurang bagus", chase exact metrics, symptoms, scope, affected systems, and evidence.
- Display a compact **Completeness Tracker** (`Complete` / `Partial` / `Missing`) after each round.
- **Escape Hatch**: If the user explicitly says to stop interviewing and generate now (e.g., *"skip / cukup, sisanya tandai TBD"*), proceed to Phase 3 and record every unanswered critical fact as `[TBD: ...]`.

### Phase 3 — Summary Confirmation Gate
Before generating any final deliverable, present ONE structured summary containing:
- Document metadata (ID, version, client, project, authors/reviewers/approvers, classification, language, output format, template mode).
- Adopted outline (standard or mirrored from user example).
- Assessment domain, scope, out-of-scope, *As-Is* summary, findings list with Severity & Risk scores, maturity ratings, and roadmap phases.
- Explicit list of open `[TBD: ...]` items.

Wait for explicit user confirmation before moving to Phase 4.

### Phase 4 — Author Markdown & Quality Audit
1. Draft the single-source-of-truth Markdown document using `assets/template.md` (or the mirrored outline), `references/section-guide.md`, and `references/scoring-rubric.md`.
2. Ensure YAML frontmatter includes `title`, `subtitle`, `doc_type: "Assessment Document"`, `doc_id`, `version`, `status`, `date`, `classification`, `author`, `reviewer`, `approver`, `client`, `project`, `organization`, `language`, and `revision_history`.
3. Run the automated audit:
   ```bash
   node scripts/export-doc.mjs "<draft.md>" --check
   ```
4. Verify every item in `references/quality-checklist.md` and fix any errors or broken image paths.

### Phase 5 — Export Word / PDF & Verify
Run the exporter matching the user's chosen format and styling:

```bash
# Built-in enterprise format (both .docx and .pdf)
node scripts/export-doc.mjs "<draft.md>" --format both --out ./output/

# Custom branding YAML (logo, colors, fonts, header/footer)
node scripts/export-doc.mjs "<draft.md>" --format both --branding ./branding.yaml --out ./output/

# Corporate .docx template (auto-detects placeholder vs replace-body)
node scripts/export-doc.mjs "<draft.md>" --format both --template "<company.docx>" --out ./output/
```

Confirm the generated files exist and are non-empty. Report:
- Output file paths (`.docx` and/or `.pdf`) and sizes.
- Any warnings (e.g., Mermaid CLI not installed).
- Remaining open `[TBD: ...]` markers requiring user follow-up.

---

## Bundled Resources
- `references/grill-me-guide.md` — 5-round interview bank, probing rules, and critical facts gate
- `references/section-guide.md` — Section-by-section authoring guide (Infra/Cloud & Software/App)
- `references/scoring-rubric.md` — Severity, 5x5 Risk Matrix, Maturity 1–5, Roadmap prioritization
- `references/quality-checklist.md` — Pre-export QA checklist
- `assets/template.md` — Standard enterprise Assessment Markdown template
- `assets/branding.example.yaml` — Custom branding YAML template
- `assets/corporate-template.docx` — Editable starter Word corporate template
- `scripts/export-doc.mjs` — Self-contained Node.js `.docx`/`.pdf` exporter, `--check`, and `--inspect`
