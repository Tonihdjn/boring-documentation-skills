# Grill-Me Discovery Guide — LLD Document

Complete **Phase 2** using 3–5 focused questions per round. Branch automatically based on the system profile (`Infra/Cloud`, `Software/App`, or `Hybrid`).

```text
Completeness Tracker:
- [ ] Format, Metadata, HLD Reference & Profile
- [ ] Detailed Topology & Component Boundaries
- [ ] Technical Specs (IP/VLAN/Ports/Sizing and/or API/DB/Flows)
- [ ] Security, IAM, Encryption & Hardening
- [ ] Observability, Backup/DR (RPO/RTO), BOM & ADRs
```

---

## Round 1 — Reference, Metadata & Profile
1. **Reference / Template**: Existing LLD `.docx`/`.pdf`/`.md` example or corporate template, or built-in template?
2. **Metadata & Output**: `doc_id`, `client`, `project`, `author`/`reviewer`/`approver`, `classification`, `language` (`id`/`en`), output (`docx`/`pdf`/`both`).
3. **Profile**:
   - A) IT Infrastructure / Cloud / Network
   - B) Software / Application Architecture
   - C) Hybrid (both Infrastructure + Software)
4. **Upstream References**: Is there an approved HLD, Assessment, BRD, RFC, or existing repo/IaC this LLD implements?
5. **Environments Covered**: Production only, or also DR / Staging / UAT / Dev?

## Round 2 — Topology, Components & Data Flows
1. **Core Components**: Exact list of tiers/services/appliances and their single responsibility.
2. **Traffic & Data Flows**: End-to-end ingress, east-west service communication, egress, and external/third-party integrations.
3. **Naming & Tagging Convention**: Standard hostname/resource/service naming pattern, cloud tags, or repo/package naming.
4. **Constraints / Non-Goals**: Hard limits (on-prem only, data residency, specific OS/DB license, no downtime migration, out-of-scope items).

## Round 3 — Technical Specifications (Branch by Profile)

### If Infra / Cloud / Network (or Hybrid)
1. **IP / CIDR / VLAN / Subnet Plan**: Address ranges, VLAN IDs, gateways, DNS/NTP/AD servers.
2. **Firewall / Port Matrix**: Exact source → destination, protocol, port, direction, NAT/VIP, justification.
3. **Sizing & Capacity**: vCPU, RAM, disk type/size/IOPS, bandwidth, cluster node count, growth buffer (e.g., 30% headroom).
4. **Software/OS/Firmware Versions**: Exact pinned versions and licensing model.

### If Software / Application (or Hybrid)
1. **API Contracts**: Protocol (REST/gRPC/GraphQL/Event), base URLs, key endpoints, auth mechanism, pagination, rate limits, error schema.
2. **Data Model & Storage**: Database engine, core tables/collections, keys/indexes, retention/partitioning, migration strategy.
3. **Messaging / Caching / State**: Queue/broker topics, retry/DLQ rules, cache TTL/invalidation, idempotency keys.
4. **Concurrency & Error Handling**: Timeouts, circuit breakers, bulkheads, graceful degradation, transaction boundaries.

## Round 4 — Security, IAM, Encryption & Hardening
1. **Identity & Access Control**: SSO/IdP, RBAC roles, MFA, service accounts, break-glass access.
2. **Encryption & Secrets**: TLS versions/cert authority, encryption-at-rest (KMS/TDE/LUKS), secret manager (Vault/SSM/Key Vault) & rotation.
3. **Hardening & Perimeter**: WAF/DDoS, OS baseline (CIS), container image signing/scanning, network segmentation/private endpoints.
4. **Audit & Compliance**: Audit log retention, SIEM forwarding, PII masking/residency rules.

## Round 5 — HA/DR, Observability, BOM & Design Decisions (ADR)
1. **HA / DR Targets**: Redundancy mode (Active-Active / Active-Passive), **RPO**, **RTO**, backup schedule/retention/immutable copy, failover trigger.
2. **Observability**: Metrics, structured logs, distributed traces, dashboards, golden-signal alert thresholds, on-call routing.
3. **Deployment & CI/CD**: IaC/pipeline tool, rollout strategy (blue-green/canary/rolling), rollback trigger.
4. **BOM & Key ADRs**: Final Bill of Materials / SKU list (mark `[TBD]` if quotes pending) and 2–5 key Architecture Decision Records (choice made, alternatives rejected, trade-offs).

---

## Probing Patterns (Chase Vague Answers)

| Vague User Answer | Required Follow-Up Probe |
|---|---|
| *"Pakai VLAN terpisah dan firewall."* | *"What exact VLAN IDs, CIDRs, gateways, and allowed port/protocol flows between tiers? Default deny or explicit allow?"* |
| *"Server di-setup HA."* | *"Active-Active or Active-Passive? What handles VIP/failover (LB/Keepalived/Cluster), how is quorum protected (witness/odd nodes), and what are target RPO/RTO?"* |
| *"Nanti bikin REST API CRUD."* | *"Which exact endpoints, HTTP methods, request/response fields, auth token type, idempotency key for POST/PATCH, and error response format?"* |
| *"Database pakai Postgres."* | *"Exact version, sizing (vCPU/RAM/IOPS), primary-replica topology, connection pooling (PgBouncer?), backup/PITR retention, and index strategy for top queries?"* |

## Critical Facts Gate (Must Have Before Phase 3)
- Profile selected (`Infra/Cloud`, `Software/App`, or `Hybrid`) & upstream HLD/reference noted
- Complete component list and end-to-end flow description
- Concrete specs (Network/Port Matrix/Sizing OR API/DB/Error Handling) or explicit `[TBD]` markers
- Security (IAM, TLS, encryption, secrets) defined
- HA/DR targets (RPO/RTO), observability, and at least 1 key design decision (ADR) documented
