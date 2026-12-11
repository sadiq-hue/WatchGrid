# Phase 0 Data and Feed Register

**Document status:** Proposed baseline v1.0  
**Prepared:** 6 December 2026  
**Owner:** Legal/data-protection owner, pending assignment  
**Rule:** A connector may be technically integrated while disabled; production enablement requires an approved row in this register.

## 1. Data Classification

| Class | Examples | Access | Default retention | Export/share rule |
| --- | --- | --- | --- | --- |
| Public | Public authority alerts, public CVE data, licensed public OSINT fields | Authenticated intelligence users where licensing permits | Raw 1 year; normalized 3 years | Attribution and provider terms apply |
| Tenant | Customer assets, watch areas, contacts, customer incidents | Tenant members with appropriate capability and authorized internal operations | Active contract plus 1 year | Tenant-authorized recipients only |
| Confidential | Detailed routes, evidence, vulnerability exposure, investigation notes | Case/team membership or explicit capability | 1 year after closure unless contract requires less/more | Approved export with audit and watermark |
| Restricted | Contributor identity, precise person location, sensitive video/image, credentials, legal material | Named users; step-up access where supported | Minimum necessary, class-specific | Dual approval; never included in general intelligence feed |
| Security secret | API tokens, signing secrets, private keys, recovery credentials | Runtime identity and integration/security admins through secret manager | Until rotation/expiry; metadata retained | Never returned through normal API or export |

Retention is a default ceiling, not a requirement to retain. Source contracts, local law, legal hold, customer agreement, and incident-response duties may require a shorter or longer period. Deletion must include derived/search copies and leave an auditable tombstone where lawful.

## 2. Personal and Sensitive Data Register

| Processing activity | Data subjects/data | Purpose | Lawful/contractual basis to confirm | Risk controls | Status |
| --- | --- | --- | --- | --- | --- |
| Tenant contacts | Name, role, work email/phone, availability | Operational notification and escalation | Contract/legitimate interest | Tenant scope, verification, access review, retention | Pending legal confirmation |
| Contributor reports | Report content, optional contact/provenance | Security intelligence validation | Consent/contract/legitimate interest by context | Pseudonymization, identity separation, restricted access | Disabled for live pilot until DPIA |
| Incident evidence | Images, files, logs, statements | Investigation and reporting | Contract/legal obligation/legitimate interest | Malware scan, encryption, object lock, case access, legal hold | Design approved; storage not yet implemented |
| Operator activity | User ID, IP/device, reads/writes, approvals | Security, accountability, compliance | Contract/legitimate interest/legal duty | Tamper evidence, auditor restriction, monitored access | Implemented in part |
| Customer asset exposure | Facility/route/cyber asset and risk links | Relevant intelligence and response | Customer authorization/contract | Minimize precision, tenant isolation, export controls | Pilot input pending |

No special-category or biometric processing is approved by this baseline.

## 3. External Feed Register

“Open” describes technical/public availability, not unrestricted commercial rights. Legal review must use the provider's current terms at approval time.

| Source | Data/use | Technical state | Commercial/redistribution posture | Attribution | Pilot decision | Approval needed |
| --- | --- | --- | --- | --- | --- | --- |
| CISA KEV | Known exploited vulnerabilities | Integrated and enabled | US Government public data; verify current notices | CISA | Approved for development; production legal confirmation pending | Legal/data owner |
| NIST NVD CVE 2.0 | CVE/vulnerability enrichment | Integrated and enabled | US Government public data; rate/attribution rules apply | NIST/NVD | Approved for development; production legal confirmation pending | Legal/data owner |
| NOAA/NWS Alerts | US weather/CAP reference | Integrated and enabled | US Government public data; US coverage only | NOAA/NWS | Development/reference only for East Africa | Product and legal |
| GDACS | Global disaster alerts | Integrated and enabled | Subject to GDACS terms; verify commercial redistribution | GDACS | Internal pilot correlation only until rights confirmed | Legal/data owner |
| USGS Earthquakes | Global earthquake feed | Integrated and enabled | US Government public data; attribution applies | U.S. Geological Survey | Approved for development; production legal confirmation pending | Legal/data owner |
| GDELT DOC 2.0 | Global news discovery/signals | Integrated; provider rate-limited in shared dev environment | Underlying article rights remain with publishers; never redistribute article content as owned data | GDELT plus original publisher link | Signal discovery only; no automatic incident confirmation | Legal/product |
| ACLED | Conflict/protest events | Integrated but disabled; token required | Account/license terms control commercial use and redistribution | ACLED | Disabled until contract, token, fields, retention, and export rights approved | Procurement/legal |
| Customer webhook | Customer alarms/reports | Planned | Customer contract and data-processing schedule | Customer/source system | Per-tenant disabled until integration authorization | Tenant admin, legal, security |
| Generic CAP authority | Official all-hazard warning | Planned | Authority-specific terms and jurisdiction | Issuing authority | Add only for pilot geography | Product/legal |
| TAXII/STIX collection | Cyber intelligence exchange | Planned | Collection markings and sharing agreements | Object producer/collection | Per-collection entitlement required | Security/legal |
| MISP | Customer/community CTI | Planned | Sharing groups and distribution markings | Producing organization | Per-tenant only | Tenant/security/legal |

## 4. Connector Production-Enablement Checklist

Every connector requires:

- [ ] Named business and technical owner.
- [ ] Current terms/license URL and reviewed copy/date.
- [ ] Commercial use confirmed.
- [ ] Redistribution, derived-data, caching, and retention rights documented.
- [ ] Permitted geography/audience and prohibited uses recorded.
- [ ] Attribution string and original-link behavior approved.
- [ ] Credentials stored by secret reference and scoped to least privilege.
- [ ] Rate limits, polling schedule, conditional requests, and cost ceiling configured.
- [ ] Data schema, markings, PII fields, and redaction rules reviewed.
- [ ] Freshness SLA and stale-feed alert configured.
- [ ] Duplicate, update, cancel, outage, quota, replay, and malformed-payload tests passed.
- [ ] Export and customer-display fields approved.
- [ ] Disable/kill-switch owner and provider-incident contact recorded.

## 5. Customer Data-Processing Schedule Minimum

Each design-partner agreement must state:

- Controller/processor roles by data activity.
- Authorized users, systems, facilities, routes, and geographic scope.
- Purpose limitation and prohibited uses.
- Data categories, sensitive fields, retention, deletion, and legal hold.
- Approved subprocessors and hosting/data-residency region.
- Incident notification window and contacts.
- Access/export/correction/deletion request workflow.
- Cross-border transfer mechanism where applicable.
- Audit evidence available to the customer.
- Termination export and deletion procedure.
- Permission or prohibition for aggregate/benchmark use.

## 6. Data Quality and Provenance Minimum

Every normalized record must preserve:

- Provider/source and source event identifier.
- Original retrieval and publication/observation time.
- Immutable raw payload reference and SHA-256 hash.
- Transformation/schema version.
- Attribution, license/marking, and permitted audience.
- Geographic precision and original location text.
- Source reliability, information credibility, confidence, and analyst overrides.
- Update/cancel/supersede links and expiry where supplied.
- Tenant owner or explicit global/public scope.

## 7. Register Approval

| Decision | Owner | Status | Evidence |
| --- | --- | --- | --- |
| Data classification and retention | Legal/data-protection owner | Pending named owner | Signed register version |
| Public feed commercial use | Legal/procurement | Pending | Terms review per source |
| Pilot customer processing | Design partner plus WatchGrid legal | Pending partner selection | Executed DPA/pilot agreement |
| Technical connector controls | Engineering/security | Implemented in part | Connector tests and security review |
| Production feed enablement | Product, legal, security, operations | Pending | Completed connector checklist |
