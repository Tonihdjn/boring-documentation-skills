# Boring Documentation Skills

A collection of **4 self-contained Agent Skills** following the open [Agent Skills specification](https://agentskills.io) (`npx skills add`), designed to interview you rigorously ("Grill-Me"), prevent hallucinated details, adapt to your own reference documents or corporate Word templates, and export polished **Word (`.docx`)** and **PDF (`.pdf`)** deliverables.

Works across **IT Infrastructure / Cloud / Network / DevOps** and **Software / Application Architecture** (hybrid).

## Included Skills

| Skill | Purpose | Output Modes / Profiles |
|---|---|---|
| `assessment-document` | Current-state (*As-Is*) vs target-state (*To-Be*) assessment with Findings & Gap Register, Risk Matrix, Maturity Score, and Remediation Roadmap. | Infra/Cloud, Security/Compliance, Migration, Software/App |
| `lld-document` | Implementation-ready Low-Level Design blueprint with topology/network/port matrix, sizing, security hardening, HA/DR, API/DB schema, and ADRs. | Infra/Cloud, Software/App, Hybrid |
| `method-of-procedure` | Zero-ambiguity change execution plan with Go/No-Go criteria, prerequisites, pre-checks, exact step-by-step commands, post-checks, and rollback plan (*Point of No Return*). | Maintenance, Cutover, Upgrade, Migration, Rollout |
| `documentation` | Multi-mode documentation skill that routes automatically based on audience and lifecycle stage. | As-Built/Handover, System/Technical Docs, Operational Runbook, User/Admin Guide |

## Installation (`npx skills`)

Install all 4 skills at once:

```bash
npx skills add Tonihdjn/boring-documentation-skills
```

List available skills in this repository:

```bash
npx skills add Tonihdjn/boring-documentation-skills --list
```

Install a single self-contained skill:

```bash
npx skills add Tonihdjn/boring-documentation-skills --skill assessment-document
npx skills add Tonihdjn/boring-documentation-skills --skill lld-document
npx skills add Tonihdjn/boring-documentation-skills --skill method-of-procedure
npx skills add Tonihdjn/boring-documentation-skills --skill documentation
```

Every skill under `skills/<name>/` bundles its own `SKILL.md`, `references/`, `assets/` (including `corporate-template.docx` and `branding.example.yaml`), and `scripts/` (export engine), so single-skill installation works without missing files.

## Key Features

### 1. Mandatory "Grill-Me" Discovery Protocol
Every skill follows a strict 6-phase workflow:
1. **Context Scan** — Reads workspace files, configs, code, and attached docs first so it never asks redundant questions.
2. **Format & Reference Discovery** — Asks whether to use the built-in enterprise format, mirror an existing example document (`.docx`/`.pdf`/`.md`), or apply a corporate `.docx` template / `branding.yaml`.
3. **Multi-Round Grill-Me Interview** — Asks 3–5 sharp questions per round with recommended defaults, probes vague answers, tracks completeness (`Complete` / `Partial` / `Missing`), and supports an explicit escape hatch if you ask to skip and mark remaining gaps as `[TBD: ...]`.
4. **Summary Confirmation Gate** — Presents all gathered facts, structure, decisions, and `[TBD]` items for approval before generating the document.
5. **Markdown Authoring & Quality Audit** — Writes a single-source-of-truth Markdown document with YAML frontmatter and runs `--check` plus the skill's quality checklist.
6. **Export & Verification** — Generates `.docx` and/or `.pdf` and verifies the resulting files.

### 2. Three Document Format Modes
1. **Built-in Standard Enterprise Format** (default): Clean **monochrome** layout (black, white, neutral grays — zero colored accents unless customized via `branding.yaml` or `--template`), ordered as **clean borderless executive Cover page → Table of Contents → dedicated Document Control & Version History page**, followed by main content with running header/footer (`Page X of Y`), styled tables with repeating headers, natural prose formatting (no AI-style shaded callout boxes), code blocks, task checkboxes, and highlighted `[TBD: ...]` badges.
2. **Reference Document Cloning**: Pass an existing `.docx` example (e.g., last project's MOP or Assessment). The agent runs `--inspect` to extract its outline, table column headers, fonts, theme colors, page size, margins, and placeholders, mirrors its structure, and can pass it via `--template` (`replace-body` mode) to keep the original header, footer, logo, and theme while replacing body content.
3. **Corporate Template / Branding YAML**:
   - Edit `assets/corporate-template.docx` in Microsoft Word (swap logo, colors, header/footer, cover) while keeping markers like `{{TITLE}}`, `{{DOC_ID}}`, `{{VERSION}}`, and `{{CONTENT}}`.
   - Or copy `assets/branding.example.yaml` to customize logo, colors, font, organization, header/footer text, classification, page size (`A4`/`Letter`), and language (`id`/`en`).

## Zero-Pollution Node.js Export Engine

The exporter runs on Node.js (18+) and automatically installs its runtime dependencies (`docx`, `marked`, `js-yaml`, `jszip`, `mermaid@10.9.3`) into your OS cache directory on first run — never into your project's `node_modules/` or `.agents/skills/`:
- **Windows**: `%LOCALAPPDATA%\boring-docs-exporter\<hash>\`
- **macOS/Linux**: `~/.cache/boring-docs-exporter/<hash>/`
- Override with `BORING_DOCS_CACHE_DIR`.

**Mermaid diagrams (` ```mermaid `):**
- Automatically rendered offline into high-DPI **monochrome PNGs** (embedded in both `.docx` and `.pdf`) using the cached local `mermaid.min.js` bundle and system Chrome/Edge headless — no separate `mmdc` / Mermaid CLI installation required (`mmdc` is kept as a secondary fallback, and code blocks as final fallback if no browser is available).

**PDF rendering engines:**
- **With `--template <file.docx>` + LibreOffice installed**: Converts the merged `.docx` directly to `.pdf` via `soffice --headless` for 1:1 visual fidelity with your corporate Word template.
- **Standard / `branding.yaml` mode (or fallback without LibreOffice)**: Renders print-ready HTML/CSS (`@page` running headers/footers, page counters, repeating table headers) via system Chrome or Edge headless.

## CLI Reference (`scripts/export-doc.mjs`)

Run from inside an installed skill directory (e.g., `.agents/skills/method-of-procedure/`):

```bash
# Inspect an existing .docx example (structure, table columns, fonts, colors, placeholders)
node scripts/export-doc.mjs --inspect ./contoh-lama.docx
node scripts/export-doc.mjs --inspect ./contoh-lama.docx --json

# Audit a Markdown draft (frontmatter, broken images, [TBD] locations, MOP sections)
node scripts/export-doc.mjs ./draft.md --check

# Export to both Word (.docx) and PDF (.pdf) with default enterprise styling
node scripts/export-doc.mjs ./draft.md --format both --out ./output/

# Export with custom branding YAML
node scripts/export-doc.mjs ./draft.md --format both --branding ./branding.yaml --out ./output/

# Export using a corporate .docx template (auto-detects placeholder vs replace-body)
node scripts/export-doc.mjs ./draft.md --format both --template ./corporate-template.docx --out ./output/

# Export cloning an old .docx example's header/footer/logo/theme
node scripts/export-doc.mjs ./draft.md --format docx --template ./contoh-lama.docx --template-mode replace-body --out ./output/final.docx

# Force a specific PDF engine (auto | html | libreoffice) or toggle cover page
node scripts/export-doc.mjs ./draft.md --format pdf --pdf-engine html --no-cover --out ./output/

# Generate a fresh starter corporate-template.docx
node scripts/export-doc.mjs --create-template ./my-corporate-template.docx
```

## Maintainer Workflow

The master engine source lives in `engine/` and is synced into every `skills/*/scripts/` directory (along with the starter `assets/corporate-template.docx`).

```bash
# Sync engine/ and corporate-template.docx to all 4 skills
npm run sync

# Check sync parity without writing
npm run sync:check

# Validate agentskills.io frontmatter, internal links, and sync parity
npm run validate

# Run full validation + end-to-end export tests (.docx, .pdf, branding, template merges, OOXML integrity)
npm test
```

## License

[MIT](./LICENSE)
