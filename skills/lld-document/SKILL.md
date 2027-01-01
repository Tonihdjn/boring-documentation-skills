---
name: lld-document
description: Create implementation-ready Low-Level Design (LLD) documents for IT Infrastructure/Cloud/Network, Software/Application Architecture, or Hybrid systems and export to Word (.docx) or PDF (.pdf). Includes mandatory Grill-Me discovery interviews, ADR/BOM/port-matrix standards, and reference template cloning. Gunakan saat user meminta membuat LLD, detailed technical design, blueprint implementasi, port/IP matrix, API/DB schema design.
license: MIT
compatibility: Requires Node.js 18+ to run scripts/export-doc.mjs for .docx/.pdf export; optional Chrome/Edge or LibreOffice for PDF.
metadata:
  author: boring-documentation-skills
  version: "1.0.0"
---

# Low-Level Design (LLD) Document Skill

Produce build-ready, unambiguous **Low-Level Design (LLD)** documents adaptable across **Infrastructure / Cloud / Network**, **Software / Application Architecture**, and **Hybrid** systems, exported cleanly to **Word (`.docx`)** and/or **PDF (`.pdf`)**.

## Mandatory Rules

1. **Zero Hallucination**: Never invent IP ranges, VLAN IDs, firewall ports, VM/instance SKUs, API endpoints, database columns, SLA/RPO/RTO values, or cost numbers. Mark unknown items `[TBD: description]`.
2. **Grill-Me Before Drafting**: Always complete the adaptive interview in `references/grill-me-guide.md` first (unless the user explicitly invokes the skip escape hatch).
3. **Implementation-Ready Detail**: An engineer who was not in the design meeting should be able to provision or implement the system directly from this LLD without guessing parameters.
4. **Adaptive Format**: Mirror the user's reference `.docx`/`.pdf`/`.md` example if supplied; otherwise select `assets/template-infra.md` (Infra/Cloud/Network), `assets/template-software.md` (Software/App), or combine both for Hybrid.
5. **Natural Human-Authored Style (No Callout Boxes)**: Never use Markdown alert/callout boxes (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`, `> [!CRITICAL]`, `> [!ROLLBACK]`) or shaded highlight boxes — they make deliverables look AI-generated. Write key takeaways, warnings, gates, prerequisites, and rollback triggers directly as normal, concise paragraphs (optionally with an inline bold lead-in such as `**Overall Assessment Posture:**` or `**Rollback Trigger:**`) or structured tables.

---

## 6-Phase Workflow

### Phase 0 — Pre-Grill Context Scan
Inspect workspace files, Terraform/Bicep/Ansible/K8s manifests, docker-compose files, OpenAPI/GraphQL specs, SQL migrations, source code, HLD/BRD documents, and diagrams first.
- Extract real names, CIDRs, ports, schemas, versions, and dependencies already defined.
- Briefly summarize extracted facts so you only ask about missing or undecided details.

### Phase 1 — Format, Reference, Profile & Output Discovery
Ask in Round 1:
1. Reference/template: existing LLD example or corporate template (`.docx`, `.pdf`, `.md`), or built-in standard?
   - For `.docx`, run:
     ```bash
     node scripts/export-doc.mjs --inspect "<path-to-example.docx>"
     ```
     Mirror its outline and table schemas; ask before adding missing critical sections (Security, HA/DR, Port Matrix, API Contracts, ADRs).
2. LLD profile: **Infra / Cloud / Network**, **Software / Application**, or **Hybrid**.
3. Language (`id` / `en`), output format (`docx`, `pdf`, or `both`), and branding (`branding.yaml` or corporate `.docx`).

### Phase 2 — Mandatory "Grill-Me" Multi-Round Interview
Follow `references/grill-me-guide.md`:
- Ask **3–5 focused questions per round** with recommended defaults.
- Branch questions based on chosen profile (Infra/Cloud vs Software/App vs Hybrid).
- **Probe vague design answers** (e.g., *"pakai HA"*, *"standar security"*, *"scalable database"*).
- Maintain a **Completeness Tracker** (`Complete` / `Partial` / `Missing`) after each round.
- Respect an explicit skip command by recording unanswered items as `[TBD: ...]`.

### Phase 3 — Summary Confirmation Gate
Present ONE consolidated design summary for approval before writing:
- Metadata, profile, template mode, language, and output format.
- Final outline (standard or mirrored).
- Architecture components, interfaces/network/ports or API/DB schema, security, HA/DR (RPO/RTO), observability, BOM/sizing, and key ADRs.
- Explicit list of `[TBD: ...]` items.

Wait for user confirmation before Phase 4.

### Phase 4 — Author Markdown & Quality Audit
1. Draft the document using `assets/template-infra.md`, `assets/template-software.md`, or a combined Hybrid structure, guided by `references/infra-cloud-guide.md` and/or `references/software-app-guide.md`.
2. Include clean Mermaid diagrams (topology, sequence flow, component interaction) where helpful.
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

# Corporate .docx template or reference .docx
node scripts/export-doc.mjs "<draft.md>" --format both --template "<company.docx>" --out ./output/
```

Verify output files exist and are non-empty, then report file paths, sizes, warnings, and any open `[TBD: ...]` markers.

---

## Bundled Resources
- `references/grill-me-guide.md` — Adaptive 5-round interview bank (Infra/Cloud, Software/App, Hybrid)
- `references/infra-cloud-guide.md` — Topology, IP/VLAN/Port Matrix, sizing, HA/DR, hardening, BOM
- `references/software-app-guide.md` — Component design, API contracts, DB schema, sequence flows, ADRs
- `references/quality-checklist.md` — Pre-export QA checklist
- `assets/template-infra.md` — Standard Infrastructure / Cloud / Network LLD template
- `assets/template-software.md` — Standard Software / Application LLD template
- `assets/branding.example.yaml` — Custom branding YAML template
- `assets/corporate-template.docx` — Editable starter Word corporate template
- `scripts/export-doc.mjs` — Self-contained Node.js `.docx`/`.pdf` exporter, `--check`, and `--inspect`
