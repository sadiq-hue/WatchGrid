# Phase 0 Command Room Threat Model

**Document status:** Proposed baseline v1.0  
**Prepared:** 6 December 2026  
**Method:** Asset/trust-boundary analysis with STRIDE-informed abuse cases  
**Review trigger:** Architecture boundary change, privileged integration, disruptive automation, material incident, or phase gate

## 1. Security Objectives

1. A tenant cannot access or influence another tenant's data or actions.
2. Operators can reconstruct the origin and transformation of every intelligence item.
3. Untrusted providers cannot compromise the platform through ingest content.
4. Stale, delayed, or failed data cannot silently appear healthy.
5. Credentials and signing material never enter normal API payloads, logs, or browser code.
6. No response action exceeds the tenant's authority, approved target, or human approval policy.
7. Evidence, audit, and action history resist undetected alteration.
8. The platform degrades safely and can disable a connector, notification path, tenant, or future playbook independently.

## 2. Protected Assets

- Tenant identities, memberships, permissions, sessions, and API credentials.
- Facilities, routes, watch areas, contacts, cyber assets, and notification policies.
- Raw intelligence, normalized observations, incidents, cases, evidence, and exports.
- Source identity, contributor identity, license markings, and provider credentials.
- Detection rules, confidence/risk logic, notification templates, and response policies.
- Audit records, outbox events, connector checkpoints, action decisions, and approval history.
- Availability and integrity of the Command API, worker, database, object storage, search, Redis, and map dependencies.

## 3. Trust Boundaries

```mermaid
flowchart LR
  U[Operator browser] -->|Untrusted network, authenticated session| W[Next.js web]
  W -->|Bearer/cookie plus tenant context| A[Fastify API]
  P[External feeds] -->|Untrusted content| C[Connector worker]
  X[Customer systems] -->|Signed webhook or scoped client| A
  C -->|Raw then normalized writes| D[(PostgreSQL/PostGIS)]
  A --> D
  A --> R[(Redis)]
  A --> O[(Evidence object storage)]
  A --> N[Notification/action providers]
  S[Administrators] -->|Privileged control plane| A
```

External feed content, customer webhook content, file uploads, browser input, map tiles, notification callbacks, and integration responses are untrusted even when the provider is authenticated.

## 4. Priority Abuse Cases and Controls

| ID | Threat/abuse case | Impact | Required control | Current state | Residual action |
| --- | --- | --- | --- | --- | --- |
| T01 | Tenant A queries Tenant B identifiers directly | Critical confidentiality breach | Tenant filter before query, RLS, opaque IDs, negative tests, audit | API membership checks exist; RLS pending | Phase 1 blocker before live customer data |
| T02 | Global source endpoint leaks restricted fields/license data | High legal/confidentiality impact | Field entitlements, markings, serializer policy, export tests | Source metadata modeled; field entitlements pending | Add entitlement enforcement |
| T03 | Malicious feed payload exploits parser or SQL/log path | High compromise/availability impact | Size/type limits, strict parser, no dynamic eval, parameterized SQL, timeouts, quarantine, fuzz tests | Parameterized ingest and timeouts exist; quarantine pending | Implement ingest gateway/quarantine |
| T04 | SSRF through configurable connector URL/webhook test | Critical internal access/credential exposure | Provider allowlist, DNS/IP validation after resolution, egress proxy, block private/link-local/cloud metadata, redirect revalidation | Not yet exposed as config API | Required before customer-defined URLs |
| T05 | Duplicate/reordered provider events create false incident storm | High operational harm | Idempotency hashes, external IDs, update/cancel semantics, suppression, replay tests | Hash/external ID implemented in part | Add rule/correlation tests |
| T06 | Feed fails but map appears clear/safe | High operational harm | Independent freshness SLA, degraded banner, operational alert, last-success time | Health fields/API exist; UI alert pending | Phase 1 UI blocker |
| T07 | Credential appears in config JSON, error, or log | Critical credential compromise | Secret references, log redaction, response filtering, rotation, egress scopes | Secret reference schema exists; full manager pending | Add secret-manager integration |
| T08 | Forged/replayed customer webhook | High false intelligence/action | HMAC/mTLS, timestamp/nonce, idempotency, source scope, rate limit | Endpoint pending | Required with webhook implementation |
| T09 | Evidence upload contains malware or dangerous active content | High operator compromise | Presigned upload, content/size allowlist, quarantine, malware scan, safe preview, separate origin | Object storage pending | Required before evidence upload |
| T10 | Operator exports restricted evidence to wrong audience | High privacy/legal impact | ABAC, recipient/classification preview, watermark, expiring URL, download audit, dual approval | Audit base exists; export control pending | Phase 4 requirement; exports disabled meanwhile |
| T11 | Privileged admin grants self access or hides action | High integrity risk | Separation of duties, immutable audit, external audit export, periodic review | Role checks/audit exist in part | Add access review and audit monitoring |
| T12 | Stolen session performs privileged action | High compromise | MFA/step-up, short session, device/IP context, revocation, CSRF protection, no browser provider secrets | Basic auth exists | Step-up required before privileged pilot actions |
| T13 | Notification sends classified data to wrong contact | High confidentiality/operational impact | Verified contact registry, tenant templates, recipient preview, classification policy, idempotency, correction flow | Policy defined; adapter pending | Phase 5, no live outbound until implemented |
| T14 | Automation targets wrong asset or broadens scope | Critical operational harm | Typed target, tenant ownership, simulation, approval, scope preview, verification, rollback, kill switch | Tier 2/3 prohibited | Preserve prohibition through pilot |
| T15 | LLM hallucinates threat or executes recommendation | Critical operational harm | Retrieval citations, confidence, human review, no direct action, prompt/data isolation, audit | AI not in operational path | Threat-model before any AI feature |
| T16 | Audit/outbox rows are altered or never published | High non-repudiation/reliability impact | Append-only DB permission, hash chain/WORM export, outbox publisher metrics and retries | Tables exist; publisher/tamper evidence pending | Phase 1 blocker for audited workflows |
| T17 | Database backup exposes all tenants or cannot restore | Critical confidentiality/availability impact | Encrypted backups, separate credentials, restore tests, access logs, retention | Local DB only | Required before pilot |
| T18 | Map/tile dependency tracks users or becomes unavailable | Medium privacy/availability impact | Approved provider, request minimization, CSP, fallback/degraded indicator, sovereign option | OSM raster development use | Select production tile policy |
| T19 | Rate-limited public feed causes retry storm | Medium availability/provider ban | Token bucket, Retry-After, jitter, exponential backoff, per-source circuit breaker | Exponential backoff exists; shared-IP GDELT 429 observed | Add Retry-After and circuit breaker metrics |
| T20 | Exercise data reaches a real customer/action | High operational harm | `exercise` marking end to end, visible UI, channel suppression, separate recipients, test assertions | Policy defined; enforcement pending | Required before exercises |

## 5. Security Control Baseline

### Identity and access

- OIDC-backed human identity with MFA for pilot operators.
- Tenant membership checked at the API and PostgreSQL RLS layer.
- RBAC capabilities plus ABAC for tenant, classification, feed entitlement, geography, case, and action tier.
- Step-up authentication for credential change, export, privileged replay, notification approval, and any future Tier 2/3 action.
- Break-glass identity is time-bound, monitored, independently reviewed, and never used routinely.

### Ingestion

- Source-scoped identity, egress allowlist, TLS validation, fixed timeout, response-size ceiling, rate limit, and redirect policy.
- Raw content hashed and stored before normalization.
- Parser and schema version recorded; malformed content enters quarantine, not an operational table.
- Connector health, freshness, quota, lag, rejection, and schema drift are observable.
- Replay is bounded, previewed, audited, and protected from duplicate downstream actions.

### Application/API

- `/api/v1`, generated OpenAPI, strict Zod schemas, bounded queries, cursor pagination, request IDs, and stable errors.
- Parameterized SQL only; no arbitrary query/filter language passed to SQL.
- Authorization occurs before query and object-storage signing.
- State-changing requests use CSRF protection where cookies authenticate, and idempotency where repetition is unsafe.
- Security headers include an explicit CSP, frame restrictions, referrer policy, and appropriate cache controls.

### Data/evidence

- Encryption in transit and at rest; secrets use envelope encryption and secret references.
- Evidence uses isolated object paths/keys by tenant, malware quarantine, short-lived URLs, and audited reads.
- Restricted evidence and audit/action records use object lock/tamper-evident export where contracted.
- Retention/deletion jobs are tested against primary, search, cache, object, and backup copies.

### Operations

- Separate development, staging, pilot, and production identities/accounts.
- Signed artifacts, dependency/SBOM scanning, secret scanning, SAST/DAST, container scanning, and protected deployment approvals.
- SLO and security alerts route to named owners; logs redact secrets and minimize tenant content.
- Incident runbooks include cross-tenant exposure, compromised connector, false mass alert, stolen credential, evidence malware, and automation shutdown.

## 6. Privacy Threats

The initial pilot uses data minimization:

- No biometric templates or automated person identification.
- Exact person location is not a general intelligence field.
- Contributor identity is stored separately from report content and exposed only when necessary.
- Customer routes/watch areas are tenant data and never used for general benchmarking without explicit permission.
- Public-source personal data is not presumed safe for unrestricted republishing.
- Operators see only fields necessary for their role and case.
- Analytics require minimum aggregation thresholds before cross-tenant comparison.

A DPIA is mandatory before adding biometrics, systematic public-space monitoring, precise person tracking, large-scale social monitoring, or automated decisions with material effect.

## 7. Security Verification Before Pilot

- [ ] Automated negative tenant-isolation tests at API, database/RLS, cache, object storage, search, live stream, and export layers.
- [ ] Authentication, session revocation, CSRF, capability, and step-up tests.
- [ ] Ingest parser fuzz tests, response-size tests, decompression-bomb tests, and provider redirect/SSRF tests.
- [ ] Webhook signature, replay, timestamp, nonce, and idempotency tests.
- [ ] Backup/restore test with encrypted artifacts and provenance validation.
- [ ] Connector outage, stale feed, retry storm, queue backlog, and database failover exercises.
- [ ] Secret rotation and compromised-connector kill-switch exercise.
- [ ] Evidence malware/quarantine and unsafe preview exercise.
- [ ] Independent penetration test with no unresolved critical/high issue.
- [ ] Audit completeness check for reads, writes, denials, exports, approvals, credentials, and actions.

## 8. Residual Risk Decisions

| Residual risk | Pilot treatment | Accountable acceptance |
| --- | --- | --- |
| Public feeds may be incomplete, delayed, biased, or rate-limited | Display freshness/provenance; never represent as complete coverage | Product and operations lead |
| OSINT may be false or legally restricted | Signal-only default, corroboration, original links, field/export restrictions | Intelligence and legal lead |
| Human operators can make incorrect assessments | Training, supervisor escalation, reason codes, audit, exercises | Operations lead |
| Development map/feed providers lack production SLA | Do not promise production coverage until contracts/fallback approved | Product and engineering lead |
| Tier 2/3 actions lack mature safeguards | Prohibited during pilot | Operations and security lead |
| RLS, evidence store, live-stream authorization, and outbox publisher are incomplete | Synthetic/non-customer use only until implemented and tested | Engineering and security lead |

## 9. Threat Model Approval

| Role | Named approver | Status | Date/notes |
| --- | --- | --- | --- |
| Security lead | Pending assignment | Pending | Must accept controls and residual risk |
| Engineering lead | Pending assignment | Pending | Must own remediation plan |
| Operations lead | Pending assignment | Pending | Must accept operational failure modes |
| Legal/data-protection owner | Pending assignment | Pending | Must accept privacy/data threats |
| Design-partner security owner | Pending selection | Pending | Required for customer-specific boundaries |
