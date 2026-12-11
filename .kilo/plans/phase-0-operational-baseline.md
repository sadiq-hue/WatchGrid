# Phase 0 Operational Baseline

**Document status:** Proposed baseline v1.0  
**Prepared:** 6 December 2026  
**Applies to:** WatchGrid Command Room controlled pilot  
**Approval state:** Internally complete; accountable-role and external design-partner signatures pending  
**Related documents:** `command-room-operational-hub.md`, `phase-0-data-and-feed-register.md`, `phase-0-threat-model.md`

## 1. Decision Record

This document fixes the Phase 0 operating assumptions so engineering can proceed without silently inventing policy. It becomes the pilot's governing baseline when the accountable roles in Section 17 sign it.

The pilot will validate two missions:

1. **Facility and route threat monitoring:** detect relevant security, hazard, infrastructure, and open-source signals near customer facilities, routes, and watch areas; triage them; and notify authorized customer contacts.
2. **Customer incident intake and triage:** accept customer reports and alarms, preserve evidence and provenance, assess severity/confidence, assign an operator, escalate when required, and create a complete incident timeline through closure and handover.

The pilot is decision support, not autonomous command. No automated physical dispatch, public warning, access-control change, endpoint/network containment, account suspension, or other disruptive action is permitted.

## 2. Pilot Objectives

The pilot must prove that WatchGrid can:

- Ingest heterogeneous public and customer signals without losing the original evidence.
- Distinguish source reliability, information credibility, confidence, severity, and customer impact.
- Correlate signals with authorized customer assets, routes, and watch areas.
- Deliver relevant intelligence to an operator within the agreed latency target.
- Give every operational incident an owner, SLA, timeline, provenance, and disposition.
- Make delayed, stale, failed, or unavailable feeds visible rather than implying safety.
- Notify approved contacts through controlled channels with delivery and acknowledgement tracking.
- Prevent cross-tenant access and unauthorized exports or response actions.
- Produce evidence sufficient to reconstruct why an operator or system made a decision.

## 3. Pilot Scope

### 3.1 Geographic scope

- Primary: Kenya, with initial concentration on Nairobi, Mombasa, and the Northern Corridor.
- Corridor context: authorized routes extending toward Kampala where customer operations require it.
- Global feeds may be ingested, but operators receive only signals relevant to pilot assets, watch areas, cyber exposure, or explicitly saved searches.
- NOAA alerts are retained as a connector/reference implementation and are not treated as authoritative for East African weather.

### 3.2 Tenant scope

- One internal WatchGrid operations organization.
- Two external design-partner security organizations.
- A maximum of five customer operating organizations during controlled pilot.
- Each organization must have an accountable tenant administrator and at least two operational contacts.

### 3.3 Data scope

In scope:

- Public hazard, vulnerability, conflict, protest, infrastructure, and OSINT signals.
- Customer-submitted incidents and authorized alarm/telemetry events.
- Customer facilities, routes, watch areas, criticality, operating hours, and response contacts.
- Evidence deliberately uploaded to an incident or case.
- Operator decisions, comments, assignments, transitions, exports, notifications, and approvals.

Out of scope unless a separate DPIA, contract, and security review approve it:

- Facial recognition or biometric identification.
- Bulk collection of private communications.
- Precise continuous person tracking.
- Covert surveillance tasking.
- Unrestricted social-profile enrichment.
- Weapons control, autonomous dispatch, or autonomous containment.
- Live video transport through the core Command API.
- Cross-customer sharing of non-public intelligence.

### 3.4 Operational hours

- Controlled pilot target: staffed 06:00-22:00 East Africa Time, seven days per week.
- Outside staffed hours: critical notifications route to the on-call supervisor; other items remain queued with visible SLA suspension rules.
- A customer contract may require 24/7 operation only after staffing and on-call coverage are formally accepted.

## 4. Pilot Users and Responsibilities

| Role | Primary responsibilities | Prohibited without escalation |
| --- | --- | --- |
| Operator | Monitor queues, acknowledge, conduct initial triage, contact approved points, update timeline, hand over | Close critical incidents, alter rules/feeds, approve high-risk action |
| Intelligence analyst | Validate sources, correlate signals, assess credibility/confidence, write assessments, tune proposed rules | Publish rule changes or share restricted intelligence alone |
| Supervisor | Set priority, reassign, approve escalation/closure, authorize customer notification, manage incidents and handover | Change contractual data rights or enable disruptive automation |
| Integration administrator | Configure approved connectors, test credentials, monitor health, perform bounded replay | View unrelated customer content, enable unapproved source/license |
| Tenant administrator | Manage tenant users, assets, watch areas, contacts, and notification preferences | Access another tenant or global integration credentials |
| Auditor | Read authorized audit/evidence records and export approved compliance reports | Modify operational records |
| Platform on-call | Restore service, disable connectors/playbooks, manage infrastructure incident | Make intelligence assessments or customer operational decisions |
| Data protection/security lead | Approve data class, retention, DPIA, incident handling, and exceptional access | Direct routine incident handling unless also assigned operational authority |

No person may approve their own privileged access, high-risk response action, or exception to a data-sharing restriction.

## 5. Required Pilot Asset Register

Every pilot tenant must supply the following before activation:

| Record | Required fields |
| --- | --- |
| Facility | Name, tenant, WGS84 point/polygon, criticality, operating hours, responsible contact, approved notification policy |
| Route/corridor | Name, tenant, ordered geometry, vehicle/service type, operating windows, criticality, diversion/escalation contact |
| Watch area | Geometry, included event types, distance buffer, minimum severity/confidence, expiry/review date |
| Cyber asset | Authorized domain/IP/range/product, business owner, criticality, monitoring authority, exclusion list |
| Response contact | Name/role, verified channel, hours, escalation order, data classification they may receive |
| Integration | System owner, scope, environment, credential owner, permitted read/write actions, kill-switch contact |

Assets without a verified owner and response contact may be monitored but cannot trigger external operational notification.

## 6. Incident Taxonomy

Every incident has one primary category and may have secondary tags.

| Category | Subcategories |
| --- | --- |
| Physical security | Intrusion, access violation, theft, robbery, assault, suspicious activity, perimeter breach, vandalism |
| Protective security | Threat to principal, route compromise, hostile surveillance, crowd threat, itinerary exposure |
| Civil unrest/conflict | Protest, riot, armed clash, political violence, road blockade, curfew, public disorder |
| Infrastructure | Power, telecom, road, port, airport, fuel, water, facility-system degradation |
| Natural hazard | Flood, severe weather, earthquake, wildfire, landslide, epidemic/public-health warning |
| Cyber security | Known exploited vulnerability, exposed service, malicious indicator, account compromise, malware, service disruption |
| Information integrity | False report, coordinated misinformation, impersonation, source compromise, data tampering |
| Operational/platform | Feed stale, connector failure, processing backlog, notification failure, tenant access anomaly |
| Safety/medical | Injury, medical emergency, fire, evacuation, hazardous material |
| Test/exercise | Synthetic event, tabletop inject, training record; always visibly marked and excluded from live reports by default |

An OSINT article is a signal, not automatically an incident. It becomes an incident only when a rule or operator identifies an operationally relevant condition and records the supporting rationale.

## 7. Severity Model

Severity represents expected operational impact, not source confidence. A low-confidence report can describe a critical potential impact and must display both values.

| Level | Criteria | Examples |
| --- | --- | --- |
| Critical / P0 | Credible imminent threat to life; major active compromise of a critical asset; widespread operational loss; public warning or executive crisis decision required | Active armed attack at protected facility, confirmed principal threat, critical system compromise with active impact |
| High / P1 | Serious localized impact or credible near-term threat; material interruption; urgent customer decision needed | Violent protest blocking active route, confirmed perimeter breach, exploited critical vulnerability on exposed asset |
| Medium / P2 | Limited or potential impact requiring investigation or planned mitigation | Nearby demonstration, degraded redundant infrastructure, suspicious access pattern, relevant moderate vulnerability |
| Low / P3 | Awareness item, weak relevance, no immediate action, or routine operational issue | General regional report, isolated low-magnitude hazard, non-urgent feed-quality issue |

### 7.1 Severity assignment rules

- Automated logic may propose severity but must provide reason codes.
- Operators may raise severity with a recorded reason.
- Lowering P0/P1 severity requires a supervisor and reason.
- Customer asset criticality, proximity, time horizon, affected population, redundancy, and potential reversibility influence severity.
- Source reputation or confidence never directly lowers potential impact; it controls verification and notification behavior.

## 8. Reliability, Credibility, and Confidence

### 8.1 Source reliability

| Grade | Meaning | Guidance |
| --- | --- | --- |
| A | Consistently reliable/authoritative | Official sensor or authority with verified history |
| B | Usually reliable | Vetted provider or contributor with strong history |
| C | Mixed/unknown reliability | New provider, broad OSINT, or incomplete history |
| D | Usually unreliable | Repeated errors, poor attribution, or material bias |
| E | Unreliable/compromised | Demonstrably false or compromised; retain only for analysis |

### 8.2 Information credibility

| Grade | Meaning |
| --- | --- |
| 1 | Confirmed by direct evidence or at least two independent reliable sources |
| 2 | Probably true and consistent with other known information |
| 3 | Possibly true but not sufficiently corroborated |
| 4 | Doubtful, contradicted, or materially incomplete |
| 5 | Demonstrably false |

### 8.3 Confidence score

The displayed 0-100 confidence score combines, with versioned and reconstructable weights:

- Source reliability: 25%.
- Information credibility/corroboration: 30%.
- Evidence quality and directness: 20%.
- Geolocation/time precision: 10%.
- Recency relative to event type: 10%.
- Analyst validation: 5%.

Confidence bands:

| Score | Label | Default treatment |
| ---: | --- | --- |
| 80-100 | High | May support external notification subject to severity and policy |
| 60-79 | Moderate | Operator review; external notification for P0/P1 with caveat and supervisor approval |
| 40-59 | Low | Triage queue and corroboration; no automated external notification |
| 0-39 | Unverified | Retain as signal; suppress from customer operational alerts unless specifically requested |

Known false information is not deleted when it forms part of an investigation; it is marked false, linked to its correction, and excluded from active alerting.

## 9. Incident State Model

```text
new -> triaged -> acknowledged -> investigating -> contained -> monitoring -> resolved -> closed
                 |                 |                                  |
                 +-> false_positive                                   +-> reopened
                 +-> duplicate/merged
```

Rules:

- `new` is system-created or newly submitted and unowned.
- `triaged` has category, provisional severity/confidence, affected tenant/assets, and a disposition.
- `acknowledged` has a named owner who accepted the SLA.
- `investigating` has active validation or response work.
- `contained` means immediate spread/impact is controlled; it does not mean resolved.
- `resolved` has no active threat and a documented outcome.
- `closed` requires completion evidence and, for P0/P1, supervisor approval.
- `false_positive` requires reason and feedback to the originating rule/source.
- Merges retain both identifiers and full histories.
- Reopening creates a timeline event and restarts the appropriate SLA.

## 10. Service Levels and Escalation

Timers begin when the normalized event is operationally available. Provider publication delay is measured separately.

| Priority | Operator acknowledgement | Initial assessment | Supervisor escalation | Customer notification target | Update cadence |
| --- | ---: | ---: | ---: | ---: | ---: |
| P0 Critical | 5 min | 10 min | Immediate, max 5 min | 15 min after sufficient validation, or earlier with explicit uncertainty | Every 15 min |
| P1 High | 15 min | 30 min | 15 min if unowned or impact rising | 30 min when notification policy matches | Every 30 min |
| P2 Medium | 60 min staffed hours | 4 staffed hours | At SLA breach or material escalation | Per subscription or daily brief | Every 4 hours while active |
| P3 Low | 4 staffed hours | 1 staffed day | At repeated breach/pattern | Digest unless requested | At material change |

Escalation triggers independent of timer:

- Threat to life, principal, or critical facility.
- Two or more tenants potentially affected.
- Public/media sensitivity or government notification implications.
- Suspected cross-tenant exposure, compromised source, or evidence tampering.
- Feed outage affecting a critical watch area.
- Notification/action sent to the wrong audience or target.
- Operator conflict of interest or inability to establish authority.

SLA suspension is permitted only for an explicit customer wait, planned maintenance, or unstaffed-hours policy. The reason and resumed time are audited.

## 11. Escalation Authority

| Decision | Operator | Analyst | Supervisor | Tenant admin | Security/DPO | Platform on-call |
| --- | --- | --- | --- | --- | --- | --- |
| Acknowledge/triage | Approve | Approve | Approve | View | View | No |
| Raise severity | Recommend/approve | Recommend/approve | Approve | Recommend | Recommend | No |
| Lower P0/P1 severity | Recommend | Recommend | Approve | Recommend | Recommend | No |
| Send approved-template P2/P3 notification | Approve within policy | Approve within policy | Approve | Define recipients | Review restricted classes | No |
| Send P0/P1 notification | Draft | Draft | Approve | Receive/confirm | Approve privacy exception | No |
| Close P0/P1 | Recommend | Recommend | Approve | Confirm where contracted | Review if reportable | No |
| Disable failing connector | Request | Request | Approve operationally | Request tenant connector | Advise | Execute |
| Emergency platform kill switch | Request | Request | Request | Request | Request | Execute and notify supervisor |
| Export restricted evidence | No | Request | Operational approval | Tenant approval | Privacy/security approval | No |

“Approve” means the system records the decision, actor, scope, reason, and time. Verbal approval must be entered into the timeline as soon as safely possible.

## 12. Response Safety Tiers

| Tier | Actions | Pilot policy | Required control |
| --- | --- | --- | --- |
| Tier 0: Read/enrich | Query feeds, geocode, correlate, calculate risk, create internal task | May run automatically | Allowlisted connector, audit, timeout, rate limit |
| Tier 1: Communicate/create | Approved internal alert, customer notification draft, email/SMS after approval, create ticket/case | Automatic drafting; sending only within tenant policy | Recipient preview, classification check, idempotency, delivery receipt |
| Tier 2: Reversible containment | Temporarily isolate endpoint, disable credential, change access rule, block indicator | Prohibited during initial pilot | Later: simulation, two-person approval, step-up auth, verify and rollback |
| Tier 3: Disruptive/external | Dispatch personnel, lock facility, public warning, shutdown service, contact emergency authority | Prohibited | Later: contractual authority, two-person approval, direct confirmation, runbook, compensation where possible |

### 12.1 Always prohibited

- Action against an asset not explicitly authorized by its tenant owner.
- Action initiated solely from an LLM output.
- Action based only on a low/unverified-confidence signal without a declared emergency exception.
- Silent widening of target scope.
- Public release of contributor/customer identity or restricted evidence.
- Bypassing approval because a provider integration does not support it.

## 13. Notification Policy

- Tenant administrators define recipient groups and channels by severity/category/watch area.
- P0/P1 messages state what is known, unknown, source/confidence, affected asset, recommended action, next update time, and operator contact.
- Unverified information is labeled prominently.
- Recipient preview and classification checks occur before sending.
- Delivery is not acknowledgement; both are recorded separately.
- A failed primary channel uses the configured fallback and alerts the operator.
- Corrections reference the original notification and are at least as prominent.
- Customer contacts may opt into P2/P3 digests; they may not opt out of contractual P0 safety notices.

## 14. Shift Handover Minimum

Every handover records:

- Active P0/P1 incidents and next required action/update.
- Unacknowledged and SLA-breached incidents.
- Pending approvals, customer waits, and unresolved notification failures.
- Degraded/stale feeds, queue lag, connector quotas, and planned maintenance.
- Active exercises clearly separated from live operations.
- Material assumptions, uncertainty, and known false reports.
- Name/time of outgoing and accepting operator or supervisor.

## 15. Pilot Exercises and Acceptance Evidence

Before live activation, execute and retain evidence for:

1. Relevant public signal intersects a customer watch area and reaches the operator queue.
2. Duplicate and updated provider events do not create misleading duplicate incidents.
3. Customer incident is submitted, acknowledged, assigned, escalated, notified, resolved, and closed.
4. Low-confidence critical-impact report is visibly uncertain and follows supervisor approval rules.
5. Critical feed goes stale and produces an operational alert without implying zero incidents.
6. Notification provider fails and fallback/escalation works.
7. User from Tenant A attempts to read/export Tenant B data and is denied/audited.
8. Connector credential is rotated and the old credential becomes unusable.
9. Backup is restored and incident evidence/provenance hashes validate.
10. Exercise data remains visibly marked and excluded from live customer reporting.

Evidence includes timestamps, screenshots or API results, audit IDs, participants, deviations, corrective actions, and approving supervisor.

## 16. Phase 0 Exit Criteria

### 16.1 Pilot success measures and system SLOs

| Measure | Controlled pilot target | Measurement/evidence |
| --- | ---: | --- |
| P0/P1 event ingest-to-operator-screen p95 | Under 30 seconds, excluding provider publication delay | Raw receipt, normalization, stream delivery, browser receipt timestamps |
| Command API availability during staffed hours | 99.9% monthly | Synthetic authenticated request plus server telemetry |
| Command API read latency p95 | Under 500 ms for bounded pilot queries | OpenTelemetry server spans |
| Incident mutation latency p95 | Under 1 second | API spans and audit timestamps |
| P0/P1 notification dispatch p95 | Under 60 seconds after approval | Approval, provider acceptance, delivery records |
| Critical source freshness | Within source-specific SLA at least 99% of staffed time | Connector health/freshness measurements |
| Cross-tenant data leakage | Zero | Automated negative tests, access-denial audit, penetration test |
| Unapproved Tier 2/3 actions | Zero | Action/audit ledger and integration scopes |
| P0/P1 operator acknowledgement within SLA | At least 95% | Incident timeline and staffed-hours calendar |
| Required provenance completeness | 100% | Automated raw/normalized lineage check |
| Backup recovery point | 15 minutes or better | Restore exercise and database/object timestamps |
| Pilot recovery time | Under 4 hours | Timed disaster-recovery exercise |

Error-budget exhaustion causes a change freeze on the affected capability except for reliability/security remediation. Missing telemetry is treated as an SLO failure, not a successful interval.

### 16.2 Design-partner selection and onboarding gate

Select two security companies using a documented scorecard:

| Criterion | Minimum |
| --- | --- |
| Operational fit | Runs a staffed security/incident operation covering a pilot mission |
| Accountable ownership | Names executive sponsor, tenant admin, operations lead, and security/privacy contact |
| Pilot participation | Commits operators to discovery, exercises, weekly review, and incident feedback |
| Data authority | Can lawfully provide the nominated assets, routes, contacts, and source-system events |
| Technical readiness | Can support HTTPS integrations, verified contacts, and a staging/sandbox path |
| Safety alignment | Accepts the pilot automation prohibitions and escalation model |
| Contract readiness | Will execute pilot agreement, DPA, confidentiality, and feed/system permissions |
| Representativeness | Together, partners cover at least one facility operation and one mobile/route operation |

Onboarding pack:

- Signed pilot scope, DPA, security schedule, and acceptable-use terms.
- Named owner/contact list and staffed-hours/on-call confirmation.
- Asset, route, watch-area, and cyber-asset register.
- User/role roster and access approval.
- Integration authorization and least-privilege credential plan.
- Notification templates, recipients, channels, and escalation tree.
- Data retention/export requirements.
- Exercise calendar and acceptance witnesses.
- Exit, data-export, and deletion procedure.

### 16.3 API and environment baseline

- API prefix is `/api/v1`; OpenAPI 3.1 is the target contract.
- Zod schemas are shared by API, worker, and clients where practical.
- Errors use stable machine codes and RFC 9457-style problem details as the migration target.
- Lists are bounded and cursor-paginated; bulk work returns an asynchronous receipt/job.
- Unsafe repeatable operations require an idempotency key; versioned mutable records require optimistic concurrency.
- All times are UTC on the wire with IANA time zones for presentation; coordinates are WGS84.
- Development, staging, pilot, and production use separate credentials and data stores.
- Only synthetic/public approved data may enter development; customer pilot data stays in the pilot environment.
- Deployment artifacts, migrations, and event contracts are versioned and promoted through staging before pilot.

### 16.4 Exit checklist

Internal completion criteria:

- [x] Two pilot missions selected and bounded.
- [x] Geographic, tenant, data, and automation scope defined.
- [x] Operator roles and separation of duties defined.
- [x] Incident taxonomy and state model defined.
- [x] Severity, reliability, credibility, and confidence models defined.
- [x] SLA, escalation triggers, and authority matrix defined.
- [x] Response safety tiers and pilot prohibitions defined.
- [x] Notification and handover minimums defined.
- [x] Pilot exercises and acceptance evidence defined.
- [x] Data/feed register prepared.
- [x] Threat model and control baseline prepared.

External/accountable approval criteria:

- [ ] Named WatchGrid product owner accepts scope and success measures.
- [ ] Named operations lead accepts staffing, SLA, escalation, and runbooks.
- [ ] Named security lead accepts the threat model and residual risks.
- [ ] Named data-protection/legal owner accepts data classes, retention, and feed terms.
- [ ] Two design-partner companies sign pilot participation and data-processing terms.
- [ ] Each pilot tenant submits an approved asset/contact register.
- [ ] Commercial-use and redistribution rights are confirmed for every enabled source.
- [ ] Incident/notification exercise is witnessed by operations and one design partner.

Engineering may proceed with non-customer development and synthetic testing while approvals are pending. Live customer data and outbound operational notifications must remain disabled until the applicable approval criteria are satisfied.

## 17. Approval Record

| Accountable role | Named approver | Decision | Date | Conditions/reference |
| --- | --- | --- | --- | --- |
| WatchGrid product owner | Pending assignment | Pending | - | - |
| WatchGrid operations lead | Pending assignment | Pending | - | - |
| WatchGrid security lead | Pending assignment | Pending | - | - |
| WatchGrid legal/data-protection owner | Pending assignment | Pending | - | - |
| Engineering lead | Pending assignment | Pending | - | - |
| Design partner 1 authorized representative | Pending selection | Pending | - | Pilot agreement required |
| Design partner 2 authorized representative | Pending selection | Pending | - | Pilot agreement required |

## 18. Change Control

- Changes to pilot scope, severity definitions, SLA, permitted actions, or data rights require a new document version and approval by the affected accountable roles.
- Emergency temporary exceptions expire within 24 hours unless formally approved.
- Engineering configuration must reference the effective baseline version.
- A review occurs after every P0 incident, material data/security incident, and pilot phase boundary.
