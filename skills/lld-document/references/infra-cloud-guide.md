# Infrastructure / Cloud / Network LLD Guide

Use this guide with `assets/template-infra.md` (or the Infra section of a Hybrid LLD).

## Essential Detail Standards

1. **Architecture & Topology Diagrams**
   - Include at least one logical topology diagram (Mermaid or embedded PNG/SVG) showing trust zones (Internet/DMZ/App/Data/Mgmt), load balancers, HA pairs, and external links.
2. **Naming Convention & Tagging Matrix**
   - Define exact pattern (`<env>-<region>-<tier>-<role>-<nn>`) with concrete examples.
   - Define mandatory tags/labels (`Owner`, `Environment`, `CostCenter`, `Criticality`, `DataClass`, `ManagedBy`).
3. **IP Addressing, VLAN & Subnet Plan**
   - Columns: `Zone | VLAN ID | Subnet CIDR | Usable Range | Gateway | DNS/NTP | Purpose | Notes`.
   - Flag non-overlapping CIDRs and reserved IP blocks (future expansion).
4. **Firewall / Security Group / Port Matrix**
   - Every rule must follow least privilege (`any/any` is forbidden unless explicitly justified on public ingress 443).
   - Columns: `Rule ID | Source (IP/SG/Zone) | Destination (IP/SG/Zone) | Protocol | Port | Direction | NAT/VIP | Justification | Status`.
5. **Compute, Storage & Network Sizing Table**
   - Show exact vCPU, RAM, disk tier/IOPS/capacity, NIC/bandwidth, OS version, node count, and peak headroom assumption (typically 25–40%).
6. **High Availability, Backup & DR**
   - State exact failure scenarios (single node loss, AZ loss, DC/region loss) and expected failover behavior + timing.
   - Document Backup Policy table: `Target | Method | Frequency | Retention | Storage Tier / Offsite | Immutable? | Restore Test Cadence`.
   - Explicitly record **RPO** and **RTO**.
7. **Security Hardening & Management Access**
   - Bastion/VPN/SSM access only (no public SSH/RDP).
   - TLS min version (1.2/1.3), cert renewal automation, encryption-at-rest (KMS/AES-256), patch window, EDR/AV, NTP sync, syslog/SIEM targets.
8. **Bill of Materials (BOM) & Licensing**
   - List hardware/cloud SKUs, quantities, license editions, support tier, and EOL/renewal notes (mark prices `[TBD]` unless confirmed).
9. **Configuration Baseline Snippets**
   - Include sanitized key configuration blocks (sysctl, nginx/HAProxy, Terraform vars, BGP/VLAN interface snippet, backup policy JSON) where valuable.
