# Quality Checklist — Assessment Document

Complete this check before running final `.docx`/`.pdf` export.

- [ ] Frontmatter complete (`title`, `subtitle`, `doc_type`, `doc_id`, `version`, `status`, `date`, `classification`, `author`, `reviewer`, `approver`, `client`, `project`, `organization`, `language`, `revision_history`).
- [ ] Executive Summary stands alone (<= 1 page) with finding counts, top risks, and key recommendations.
- [ ] In-Scope and Out-of-Scope boundaries are explicitly stated.
- [ ] Zero fabricated metrics, IPs, CVEs, costs, or citations — every unknown item is marked `[TBD: ...]`.
- [ ] Every finding has a unique ID (`FND-XXX`), Severity, Likelihood/Impact score, Evidence (or `[TBD]`), Affected Asset, Impact, and Recommendation.
- [ ] `Critical` and `High` findings include detailed root cause and verification criteria.
- [ ] *As-Is* vs *To-Be* comparison table uses measurable targets.
- [ ] Maturity table covers all assessed domains with scores justified by evidence.
- [ ] Remediation Roadmap maps every Critical/High finding to an action item with Horizon, Effort, Owner, Dependencies, and KPI.
- [ ] No AI-style callout/admonition boxes (`> [!NOTE]`, `> [!IMPORTANT]`, `> [!WARNING]`, etc.) appear anywhere in the document.
- [ ] `node scripts/export-doc.mjs <file.md> --check` passes with zero errors (no broken image paths).
- [ ] All open `[TBD]` markers are listed cleanly in the final delivery message to the user.
