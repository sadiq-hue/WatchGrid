# Command Room Operational Hub Implementation Plan

## 1. Outcome and Scope

### Program status as of 7 December 2026

- Phase 0 policy artifacts are internally defined in `phase-0-operational-baseline.md`, `phase-0-data-and-feed-register.md`, and `phase-0-threat-model.md`.
- Phase 0 is **conditionally complete for synthetic development** and remains **not approved for live customer operation** until named accountable owners, two design partners, feed-rights confirmation, tenant asset/contact registers, and witnessed exercises are signed.
- Phase 1 is complete for synthetic development and approved public data. Completion evidence is recorded in `phase-1-completion-evidence.md`.
- Phase 2 is the next active engineering phase; selected public-feed connector work was completed early.
- The Phase 0 baseline prohibits Tier 2 and Tier 3 automation during the controlled pilot.

Transform the existing Command Room prototype into a multi-tenant operational hub where professional security teams can:

- Ingest first-party telemetry, contributor reports, public intelligence, commercial intelligence, and customer security-system events.
- Normalize every signal into a provenance-rich intelligence model and retain the original evidence.
- Correlate signals with customer assets, routes, facilities, people, and watch areas.
- Detect, prioritize, triage, investigate, and manage incidents in real time.
- Visualize operational risk on a live geospatial map and time-based dashboards.
- Collaborate through cases, tasks, notes, handovers, approvals, and immutable audit history.
- Notify stakeholders and execute controlled response playbooks through customer systems.
- Share intelligence through standards-based APIs without exposing one tenant's data to another.

The plan covers both physical and cyber intelligence because security companies commonly operate blended command centers. Each tenant can enable only the modules and feeds it is licensed and authorized to use.

### Target service levels

| Measure | Initial production target | Mature target |
| --- | ---: | ---: |
| High-priority event ingest-to-screen p95 | under 30 seconds | under 10 seconds |
| Operator API availability | 99.9% | 99.95% |
| High-priority notification dispatch p95 | under 60 seconds | under 20 seconds |
| Command API error rate | under 1% | under 0.25% |
| Recovery point objective | 15 minutes | 5 minutes |
| Recovery time objective | 4 hours | 1 hour |
| Cross-tenant data leakage | zero | zero |
| Automated destructive actions without an explicit policy gate | zero | zero |

## 2. Current-State Assessment

The repository already provides useful foundations:

- An npm workspace with separate `apps/web`, `apps/api`, `apps/worker`, `packages/contracts`, and `packages/database` packages (`package.json`).
- Next.js 16 and React 19 for the web application (`apps/web/package.json`).
- A MapLibre map with cities, incidents, zones, infrastructure, and network route layers (`apps/web/src/components/map/IntelligenceMap.tsx`).
- An incident registry with filtering, dossier, signals, timeline, related records, confidence, and placeholder case/report actions (`apps/web/app/command/page.tsx`).
- An ingestion dashboard with node health, payload inspection, throughput, latency, and validation-queue concepts (`apps/web/app/command/page.tsx`).
- Organization-aware access to the Command Room for active internal and intelligence-customer organizations (`apps/web/app/command/layout.tsx`).
- A Fastify 5 API with JWT/cookie authentication, active-account checks, organization memberships, role/explicit-permission checks, request IDs, and live/ready health endpoints (`apps/api/src/app.ts`, `apps/api/src/security`).
- A substantial dormant intelligence schema: licensed sources, secret references, connector cursor state, ingestion runs, immutable raw records with content hashes, observations, incidents, incident events/relationships/tags, alert zones, infrastructure nodes, and routes (`packages/database/migrations/0001_initial_schema.sql`).
- Append-only audit and transactional outbox tables plus API helpers, providing a foundation that should be activated rather than rebuilt (`apps/api/src/audit.ts`).
- PostgreSQL/PostGIS and Redis development infrastructure (`infrastructure/docker-compose.yml`).
- A central API client and bearer/cookie authentication seam (`apps/web/src/lib/api.ts`).
- A dedicated worker package and Zod-based contracts package, both suitable expansion points.

The principal gaps are functional, not visual:

- Command Room incidents, map features, feed metrics, and source nodes are static client-side fixtures.
- Map layer state and selection are hook-local rather than shared; live updates cannot reliably update all operator panels.
- Incident actions such as export, report, case linking, and review flags have no server-side workflow.
- The database models a source registry, raw evidence, normalized observations, incidents, geospatial layers, audit, and outbox, but the intelligence API module is empty and the worker only logs readiness; these schemas do not yet form an operating pipeline.
- There is no implemented connector runtime, outbox publisher, correlation/rule engine, case model, playbook engine, or action ledger.
- There is no WebSocket/SSE command stream, replay cursor, event versioning, or stale-data indication.
- Feed licensing, tenant entitlements, data markings, retention, and source-level access policies are not represented in the UI.
- Production dependencies such as object storage, secrets management, search, observability, and high-availability deployment are not yet defined.

The implementation should evolve the existing modular monolith and worker rather than begin with microservices. Extract services only when load, ownership, or isolation requirements justify it.

## 3. Architecture Principles

1. **Tenant isolation is structural.** Every customer-owned record carries `organization_id`; PostgreSQL row-level security and API authorization both enforce it.
2. **Raw evidence is immutable.** Keep the exact source payload, hash, receipt time, source license, and transformation version before normalization.
3. **Provenance is visible.** Operators see source, observed time, ingested time, confidence, reliability, corroboration, transformations, and data marking.
4. **Standards first, vendors second.** Use STIX 2.1/TAXII 2.1 for cyber intelligence, CAP 1.2 for all-hazard warnings, GeoJSON for geography, CACAO 2.0-compatible playbooks, and OpenC2-compatible action envelopes where practical.
5. **At-least-once ingestion, idempotent processing.** Connector checkpoints, source event IDs, content hashes, and deduplication keys prevent duplicate operational records.
6. **Event-driven internally, REST externally.** Durable domain events power correlation and live updates; versioned REST APIs serve CRUD/query operations; SSE or WebSocket serves operator deltas.
7. **Human control before machine action.** Informational actions can auto-run; containment, access-control, dispatch, public warning, or disruptive actions require policy and usually approval.
8. **Fail visibly and safely.** Operators always see feed freshness, degraded sources, delayed correlation, and failed notifications; a missing feed must never look like a safe environment.
9. **Start regionally, design globally.** East Africa remains the first operational theater, while schemas use UTC, IANA time zones, ISO country codes, and WGS84/PostGIS geography.
10. **APIs never expose provider credentials to browsers.** External feeds and response systems are accessed only through server-side connector and action services.

## 4. Target Architecture

```mermaid
flowchart LR
  subgraph Sources
    A[Customer sensors and systems]
    B[OSINT and hazard feeds]
    C[Cyber threat intelligence]
    D[Contributor reports]
  end

  subgraph Ingestion
    E[Connector runtime]
    F[Webhook gateway]
    G[Schema validation and quarantine]
  end

  subgraph Platform
    H[Durable event bus]
    I[Normalization and enrichment]
    J[Correlation and rules]
    K[Case and incident service]
    L[Playbook and action service]
  end

  subgraph Data
    M[(PostgreSQL and PostGIS)]
    N[(Raw object storage)]
    O[(Search index)]
    P[(Redis cache and presence)]
  end

  subgraph Experience
    Q[Versioned REST API]
    R[SSE or WebSocket gateway]
    S[Command Room web app]
    T[Outbound webhooks and integrations]
  end

  A --> E
  B --> E
  C --> E
  D --> F
  E --> G
  F --> G
  G --> N
  G --> H
  H --> I
  I --> M
  I --> J
  J --> M
  J --> K
  K --> M
  K --> H
  H --> L
  L --> T
  M --> O
  Q --> M
  Q --> O
  H --> R
  Q --> S
  R --> S
  P --> Q
```

### Recommended technology evolution

| Concern | Initial choice | Scale-out trigger |
| --- | --- | --- |
| Transactional and geospatial store | Existing PostgreSQL 16/PostGIS | Read replicas and partitioning when query/retention load requires it |
| Jobs, rate limiting, short-lived cache | Existing Redis 7; BullMQ or equivalent | Redis Cluster or managed queue when a single instance is insufficient |
| Durable domain events | PostgreSQL transactional outbox in early phases | Redpanda/Kafka when sustained volume, replay, or independent consumers demand it |
| Raw evidence and exports | S3-compatible object storage with versioning and object lock | Cross-region replication for regulated customers |
| Full-text and faceted search | PostgreSQL search for MVP | OpenSearch when corpus size and cross-entity search exceed PostgreSQL targets |
| Live operator updates | SSE first for server-to-client deltas | WebSocket where presence, collaborative editing, or bidirectional control is needed |
| Mapping | Existing MapLibre client plus compliant tile provider | Self-hosted vector tiles/PMTiles for offline, sovereign, or high-volume deployments |
| Telemetry | OpenTelemetry traces/metrics/logs | Central collector and managed backend from the first production pilot |
| Secrets | Cloud KMS plus secrets manager/Vault | Customer-managed keys and per-tenant keys for regulated tiers |

## 5. Canonical Data Model

Extend the existing intelligence, core, and audit schemas incrementally through `packages/database/migrations`; expose the same concepts through `packages/contracts`. Preserve the current table names where they are adequate, using the conceptual mappings below rather than performing cosmetic renames (`raw_events` maps to `intelligence.raw_records`, for example).

### Core entities

| Entity | Purpose and required fields |
| --- | --- |
| `sources` | Extend `intelligence.sources`: provider, connector type, tenant/global scope, license, classification, reliability score, polling policy, freshness SLA, health state |
| `connector_instances` | Extend `intelligence.source_connectors`: encrypted credential reference, config, checkpoint, rate-limit state, last success/error, owner organization |
| `raw_events` | Extend `intelligence.raw_records`: source event ID, idempotency key, received/observed times, inline/object-storage payload reference, SHA-256, MIME type, schema version, processing state |
| `intelligence_items` | Extend/use `intelligence.observations`: canonical type, title, summary, category, severity, confidence, status, valid time, geometry, source/provenance, markings |
| `observables` | IP, domain, hash, vehicle, phone, identifier, organization, person alias, asset, place, route, or other typed observable |
| `relationships` | Typed, directional links among intelligence items, observables, assets, incidents, and cases with confidence/provenance |
| `assets` | Customer facility, person, fleet, route, device, network, supplier, or service; criticality, owner, geometry, tags, schedules |
| `watch_areas` | Tenant-owned points, corridors, polygons, geofences, risk thresholds, notification policies |
| `incidents` | Extend `intelligence.incidents`: operational state machine, priority, impact, tenant, owner, SLA clocks, source correlation, location, and version |
| `incident_events` | Extend `intelligence.incident_events`: append-only transitions, comments, evidence links, assignments, approvals, and automation results |
| `cases`, `case_tasks`, `case_links` | Investigation container, task ownership, due dates, notes, linked incidents/intelligence/evidence |
| `detection_rules` | Versioned condition, scope, suppression/dedup window, severity mapping, owner, test fixtures, lifecycle state |
| `playbooks`, `playbook_versions` | Versioned DAG/steps, trigger, inputs, approvals, retry/timeout, rollback/compensation, dry-run result |
| `action_executions` | Immutable request, policy decision, approver, target, result, timestamps, external correlation ID, rollback state |
| `subscriptions` | Saved searches, notification routing, channels, quiet hours, escalation, acknowledgement rules |
| `data_entitlements` | Tenant-to-feed/product grants, field restrictions, region limits, expiry, licensing constraints |
| `audit_events` | Extend `audit.activity_log`: actor/service, organization, request ID, action, resource, before/after hashes, IP/device, outcome, timestamp |

### Required metadata on every normalized intelligence item

- `organization_id` or explicit globally shared scope.
- `source_id`, provider event ID, and raw-event reference.
- `observed_at`, `published_at`, `received_at`, `normalized_at`, and expiry when applicable.
- `confidence` and separately modeled source reliability.
- Classification/data marking, license/redistribution policy, and permitted audiences.
- WGS84 geometry with accuracy/precision and original location text.
- Transformation pipeline/version and analyst overrides with history.
- Deduplication/correlation keys and supersedes/update/cancel links.

## 6. Phased Delivery Roadmap

Durations assume one cross-functional platform squad, one operator-experience squad, and shared security/SRE support. Some workstreams overlap, but phase gates must remain explicit.

### Phase 0: Operational Discovery and Safety Baseline (2-3 weeks)

**Objective:** agree on the first operational mission, data rights, safety boundaries, and measurable baseline before connecting live sources.

**Work:**

- Run workflow sessions with dispatchers, intelligence analysts, supervisors, account administrators, and customer security leads.
- Select two pilot scenarios, recommended: facility/route threat monitoring and customer incident triage.
- Define incident taxonomy, severity matrix, confidence rubric, source reliability scale, operational SLAs, shift-handover process, and escalation authority.
- Inventory customer assets, watch areas, geographic coverage, data residency, retention, and contractual feed entitlements.
- Threat-model ingest, multi-tenancy, evidence handling, exports, response actions, and privileged administration.
- Establish environments, infrastructure-as-code, CI gates, secrets management, dependency scanning, SBOM generation, and backup/restore exercises.
- Continue the repository's `/api/v1` prefix and define an API style guide: OpenAPI 3.1, Zod contracts, RFC 9457-style errors, cursor pagination, idempotency keys, UTC timestamps, request IDs, and deprecation policy.

**APIs/integrations:** no production feed integration. Validate sandbox access and contracts for ACLED, a CAP-compatible alert source, one customer source, the selected map/tile service, and one notification channel.

**Exit gate:** signed operational concept, data-processing register, threat model, pilot tenants/users/assets, feed license approval, SLOs, and response action matrix (`automatic`, `approval required`, `prohibited`).

### Phase 1: Secure Platform and Command API Foundation (4-6 weeks)

**Objective:** create the tenant-safe system of record and replace the Command Room's first static read paths.

**Backend and data:**

- Extend the existing API rather than split services immediately; implement the currently empty intelligence module and introduce modules for sources, assets/watch areas, incidents, cases, subscriptions, and audit.
- Extend existing intelligence tables with explicit tenant ownership, then add PostgreSQL row-level security, optimistic versioning, and retention semantics. Reuse and harden the existing incident timeline, activity log, and transactional outbox.
- Implement an outbox publisher with leases, retries, dead-letter handling, and idempotent consumers; the table and `writeOutbox` helper already exist but no worker currently publishes them.
- Expand `packages/contracts` with canonical Zod schemas used by API, worker, and web.
- Add S3-compatible evidence storage, signed upload/download URLs, encryption, checksums, content-type limits, and malware scanning quarantine.
- Use Redis for request throttles, short-lived cache, job leases, and session/presence only; do not use it as the source of record.
- Add OpenAPI generation, health/readiness endpoints, structured logs, OpenTelemetry, Prometheus-compatible metrics, and correlation IDs.

**Identity and control:**

- Preserve current organization access, then add role and capability checks: `operator`, `analyst`, `supervisor`, `integrations_admin`, `tenant_admin`, and `auditor`.
- Add OIDC first; schedule SAML 2.0 and SCIM 2.0 for enterprise rollout. Require MFA/step-up authentication for approvals, exports, credential changes, and response actions.
- Model ABAC attributes for tenant, feed entitlement, geography, classification, case membership, and action risk.

**Initial internal APIs:**

- `GET /api/v1/command/snapshot` for atomic initial screen state and freshness metadata.
- `GET /api/v1/intelligence`, `GET /api/v1/intelligence/{id}`, `GET /api/v1/intelligence/{id}/provenance`.
- `GET/POST /api/v1/incidents`, `GET/PATCH /api/v1/incidents/{id}`, `GET /api/v1/incidents/{id}/timeline`.
- `POST /api/v1/incidents/{id}/assign`, `/acknowledge`, `/transition`, `/notes`, `/links` using explicit state transitions.
- `GET/POST/PATCH /api/v1/assets` and `/api/v1/watch-areas`, including GeoJSON geometry filters.
- `GET /api/v1/audit-events` for authorized auditors.
- `GET /api/v1/command/stream?cursor=...` using SSE with resumable event IDs and authorization on every topic.

**UI:**

- Add a typed command API layer, query cache, centralized selection/layer store, loading/empty/error/stale states, and a connection/freshness indicator.
- Replace static incidents first; retain fixtures behind an explicit demo-data feature flag.
- Connect assignments, acknowledgement, review flags, and state changes with optimistic concurrency and visible conflict handling.

**Exit gate:** two pilot organizations pass automated tenant-isolation tests; live database incidents render and update across two browser sessions; all mutations create audit and timeline events; backup restore succeeds.

### Phase 2: Ingestion Gateway and First Live Feeds (5-7 weeks)

**Objective:** establish a reliable, observable path from external signal to raw evidence and normalized intelligence.

**Connector framework:**

- Implement connector plugins in `apps/worker` with `discover`, `backfill`, `poll/subscribe`, `checkpoint`, `normalize`, `health`, and `replay` interfaces.
- Support REST polling, signed inbound webhooks, RSS/Atom, JSON/CSV file drop, STIX/TAXII, CAP XML, and customer S3/Azure Blob pulls.
- Add per-source concurrency, token bucket rate limits, exponential backoff with jitter, circuit breakers, dead-letter/quarantine queues, checkpoint transactions, and replay by raw-event range.
- Validate payload size/type/schema, redact configured sensitive fields, hash/store originals, and only then publish an ingest event.
- Track source freshness separately from connector uptime; expose lag, last event, last success, error budget, rejected records, and quota consumption.

**Priority external feeds:**

1. **ACLED API** for geocoded political violence, demonstrations, actors, source scale, and fatalities. Use OAuth token access, timestamp/cursor deltas, license-aware field storage, and server-side polling.
2. **GDELT Project** for multilingual news discovery and event/context enrichment. Use DOC 2.0 for focused discovery and 15-minute Event/GKG files or BigQuery for volume; do not mistake article volume for confirmed incidents.
3. **CAP 1.2 adapter** for official all-hazard warnings. Start with a relevant national/regional authority; use NOAA `api.weather.gov/alerts` only for US pilot coverage. Preserve CAP update/cancel references, urgency, severity, certainty, instructions, and polygons.
4. **CISA KEV JSON** plus **NVD CVE API 2.0** for exploited-vulnerability prioritization and CVE enrichment.
5. **Customer inbound webhook v1** for alarm panels, guard applications, access systems, telemetry, and contributor reports.

**Inbound APIs:**

- `POST /api/v1/ingest/events` with source-scoped OAuth2 client credentials or mTLS, `Idempotency-Key`, optional detached signature, and an asynchronous `202` receipt.
- `POST /api/v1/ingest/cap`, `POST /api/v1/ingest/stix`, and `POST /api/v1/ingest/files/presign`.
- `GET /api/v1/ingest/receipts/{id}` and `GET /api/v1/sources/{id}/health`.
- `POST /api/v1/connectors/{id}/test`, `/pause`, `/resume`, `/replay` restricted to integration administrators.

**UI:**

- Replace simulated ingestion metrics with connector health, freshness SLA, queue lag, throughput, rejects, quota, and last error.
- Build a safe payload inspector with raw/normalized diff, schema errors, provenance, replay controls, and field redaction.
- Show live-source, demo, stale, delayed, and offline badges consistently across map, registry, and source screens.

**Exit gate:** each priority connector survives duplicate delivery, bad payloads, provider outage, quota exhaustion, restart/checkpoint recovery, and replay testing; raw-to-normalized lineage is inspectable; critical source staleness generates an operational alert.

### Phase 3: Enrichment, Correlation, Search, and Risk Detection (5-7 weeks)

**Objective:** turn feeds into relevant, explainable security intelligence instead of an undifferentiated event stream.

**Processing:**

- Normalize place names and coordinates; geocode only where licensing permits and retain accuracy plus original text.
- Resolve entities and observables using deterministic identifiers first, then conservative fuzzy matching with explainable scores and review queues.
- Enrich events with customer asset/watch-area intersection, distance-to-route/facility, jurisdiction, local time, vulnerability exposure, and source corroboration.
- Implement exact/source deduplication, near-duplicate clustering, and CAP update/cancel handling.
- Create a versioned risk model separating source reliability, information credibility, confidence, severity, customer asset criticality, proximity, recency, and corroboration.
- Build versioned detection rules with suppression windows, allowlists, test fixtures, shadow mode, reason codes, and analyst feedback.
- Add full-text, geospatial, temporal, relationship, and faceted search; start in PostgreSQL and introduce OpenSearch only after load tests show need.

**Optional paid enrichment after procurement:**

- **VirusTotal API v3 Premium** for file/hash/URL/domain/IP reputation. The public API is not licensed for commercial workflows and must not be used in production.
- **Shodan REST/Streaming/Network Alert APIs** for customer-authorized external exposure monitoring.
- **MISP REST API** and generic **TAXII 2.1 Collections** for customer/community threat exchanges.
- Commercial intelligence such as Recorded Future, Flashpoint, Dataminr, or regional providers only through the same connector contract and entitlement layer.
- Hazard specialists such as GDACS, USGS earthquakes, NASA FIRMS, and licensed weather providers based on pilot geography and customer need.
- Aviation/maritime feeds such as OpenSky and a licensed AIS vendor only after legal review, coverage validation, and clear operational use cases.

**APIs:**

- `POST /api/v1/search` for typed cross-entity search with field-level authorization.
- `GET /api/v1/map/features?bbox=&from=&to=&layers=&cursor=` returning GeoJSON or vector-tile references.
- `GET /api/v1/analytics/timeseries`, `/breakdowns`, `/hotspots`, and `/source-quality` using bounded query templates, not arbitrary SQL.
- `GET /api/v1/intelligence/{id}/relationships` and `/corroboration`.
- `GET/POST/PATCH /api/v1/detection-rules`; `POST /api/v1/detection-rules/{id}/test` and `/simulate`.

**UI:**

- Live clustered map layers for incidents, hazards, customer assets, watch zones, routes, and infrastructure with time slider and saved views.
- Explainable risk panel showing why an item is prioritized, what feeds corroborate it, and what is uncertain.
- Global search and entity/relationship views; operators can pivot from an event to asset, actor, place, observable, incident, and case.
- Analytics for trends, hotspots, SLA aging, source quality, false-positive feedback, and tenant-specific exposure.

**Exit gate:** pilot datasets meet agreed precision/recall and false-positive thresholds; every risk score can be reconstructed; map and search performance meet SLOs at two times forecast pilot volume; rule changes are versioned and testable.

### Phase 4: Professional Operator Workflow and Case Management (5-7 weeks)

**Objective:** make the Command Room usable throughout a real shift, investigation, escalation, and handover.

**Workflow:**

- Implement incident states such as `new`, `triaged`, `acknowledged`, `investigating`, `contained`, `monitoring`, `resolved`, `closed`, and `false_positive`, with permitted transitions by role.
- Add queues by team/region/customer, ownership, priority, SLA timers, acknowledgement, escalation, duplicate/merge, related incidents, watchers, and supervisor review.
- Add cases with tasks, evidence, notes, mentions, immutable timeline, linked entities, report templates, legal hold, and chain-of-custody records.
- Generate signed, access-controlled PDF/JSON/CSV/STIX reports asynchronously; watermark classified exports and audit every download.
- Implement shift handover: outstanding critical incidents, degraded feeds, pending approvals, overdue tasks, and acknowledged operational risks.

**APIs:**

- `POST/GET/PATCH /api/v1/cases`, `/api/v1/cases/{id}/tasks`, `/notes`, `/evidence`, `/links`, `/watchers`.
- `POST /api/v1/incidents/{id}/merge`, `/link-case`, `/escalate`, `/close`, `/reopen`.
- `POST /api/v1/reports`, `GET /api/v1/reports/{id}`, and short-lived `GET /api/v1/reports/{id}/download`.
- `GET/POST /api/v1/saved-views`, `/subscriptions`, and `/handover-reports`.

**Operator UI:**

- Three-pane triage workspace: queue, live operational picture, and dossier/case context.
- Keyboard-first navigation, command palette, bulk triage with safeguards, resizable panels, dense/comfortable modes, timezone controls, and accessible color plus text/icon severity encoding.
- Presence and edit-conflict indicators, new-update markers, stable selection during live refresh, and pause/resume stream controls.
- Dossier actions become functional with permissions, confirmation, progress, failure detail, and undo/compensating action where possible.
- Mobile/tablet views prioritize acknowledgement, field evidence upload, task updates, and emergency contact rather than attempting to reproduce the full desktop console.

**Exit gate:** operators complete scripted triage, investigation, escalation, export, and handover exercises without developer assistance; accessibility reaches WCAG 2.2 AA for core flows; user acceptance sign-off is recorded.

### Phase 5: Notifications, Integrations, and Guarded Automation (6-8 weeks)

**Objective:** close the loop from detection to reliable notification and controlled action.

**Notification adapters:**

- Email provider, SMS/voice through Twilio or regional equivalent, Microsoft Teams, Slack, and PagerDuty/Opsgenie.
- Customer outbound webhooks signed with rotating secrets and replay protection.
- Templates by tenant, language, channel, classification, and incident type; deduplication, rate limits, quiet hours, escalation, delivery receipts, acknowledgement, and fallback channels.

**Enterprise security integrations:**

- **Microsoft Sentinel REST API** for incidents, threat indicators, comments, and status synchronization.
- **Splunk HEC/search APIs** and Splunk SOAR REST API for event/case exchange and approved action runs.
- **Palo Alto Cortex XSOAR**, **ServiceNow Security Incident Response**, and **Jira Service Management** based on pilot demand.
- EDR/firewall/access-control/PSIM/VMS adapters only with customer sandbox testing and narrowly scoped service identities. Examples include CrowdStrike, Microsoft Defender, Genetec, or Milestone where licensed.

**Playbook engine:**

- Represent playbooks as versioned DAGs compatible in concept with CACAO 2.0: trigger, conditions, enrichment, operator prompt, approval, action, verification, timeout, retry, and compensation.
- Classify actions: Tier 0 read/enrich, Tier 1 notify/create ticket, Tier 2 reversible containment, Tier 3 disruptive/dispatch/public warning. Require stronger approval and step-up authentication as tier increases.
- Support dry-run, simulation against historical events, canary scope, two-person approval, maintenance windows, per-target rate limits, kill switch, and automatic suspension after repeated failures.
- Use an OpenC2-compatible action envelope where it improves portability, but translate through vendor-specific adapters.
- Never permit an LLM-generated recommendation to execute directly. AI may summarize or suggest only when source citations, confidence, policy validation, and explicit human approval are present.

**APIs:**

- `GET/POST/PATCH /api/v1/playbooks`, `POST /api/v1/playbooks/{id}/simulate`, `/publish`, `/execute`.
- `GET /api/v1/action-executions`, `POST /api/v1/action-executions/{id}/approve`, `/reject`, `/cancel`, `/retry`, `/rollback`.
- `GET/POST /api/v1/integrations`, `POST /api/v1/integrations/{id}/test`, and `POST /api/v1/outbound-webhooks/{id}/rotate-secret`.
- `POST /api/v1/incidents/{id}/notify` with recipient preview, classification check, and idempotency.

**Exit gate:** at least three production-grade playbooks pass simulation, approval, partial-failure, retry, compensation, and kill-switch tests; notification delivery/acknowledgement is measurable end to end; no adapter has broader credentials than required.

### Phase 6: Enterprise Hardening, Pilot, and General Availability (6-8 weeks)

**Objective:** prove reliability, security, operability, and customer onboarding before general availability.

**Hardening:**

- Add SAML SSO, SCIM provisioning, customer-defined roles, IP/device policies, session controls, and break-glass procedure.
- Encrypt in transit and at rest; rotate secrets; support customer-managed encryption keys where contracted.
- Implement partitioning, retention, archive, legal hold, tenant deletion, data export, and evidence object lock.
- Add WAF/API gateway policies, DDoS protection, mTLS for privileged machine integrations, egress allowlists, signed artifacts, SAST/DAST, dependency/container scanning, and penetration testing.
- Run load, soak, chaos, failover, restore, connector outage, event storm, duplicate storm, and notification-provider failure exercises.
- Create dashboards and alerts for SLOs, queue lag, source freshness, ingest rejects, correlation lag, notification failure, action failure, audit gaps, and entitlement denials.
- Produce runbooks for degraded feeds, false mass alerts, leaked credentials, compromised connector, tenant isolation incident, map outage, and automation shutdown.

**Deployment:**

- Use infrastructure-as-code with separate development, staging, pilot, and production accounts/projects.
- Use blue/green or canary API/worker deployment; use expand/migrate/contract database changes and backward-compatible event schemas.
- Pilot with one internal operations team and two design-partner security companies; enable feeds and automations per tenant with feature flags.
- Run parallel operations against the previous workflow, measure false positives and missed incidents, and schedule daily pilot review.

**Exit gate:** independent penetration test has no unresolved critical/high findings; disaster recovery and tenant isolation are witnessed; SLOs hold through a 30-day pilot; runbooks and on-call ownership are accepted; legal and security approve GA.

### Phase 7: Scale and Intelligence Productization (continuous)

- Add TAXII 2.1 server collections, customer data products, signed outbound intelligence feeds, and field-level entitlements.
- Add private/on-premises connector agents for customer networks with outbound-only control channels.
- Introduce Kafka/Redpanda and OpenSearch only when observed scale justifies operational cost.
- Add multi-region read/failover, sovereign deployment patterns, localized taxonomies/templates, and regional feed packs.
- Improve correlation with analyst feedback and champion/challenger models; maintain explainability, bias review, drift monitoring, and easy rollback.
- Add aggregate benchmarking only with contractual permission and privacy-preserving thresholds.

## 7. External API and Feed Matrix

| Capability | Preferred integration | Pattern | Phase | Important constraint |
| --- | --- | --- | ---: | --- |
| Conflict/protest events | ACLED API | OAuth, cursor/timestamp pull | 2 | Contract controls timeliness and redistribution |
| Global news/context | GDELT DOC 2.0 plus Event/GKG feeds | REST plus 15-minute files | 2 | Treat as signals; corroborate before incident escalation |
| Official emergency warnings | CAP 1.2 authority feeds | CAP XML/Atom/REST | 2 | Preserve update/cancel and geographic semantics |
| US weather pilot | `api.weather.gov/alerts` | GeoJSON/JSON-LD/CAP | 2 | US only; cache and respect refresh guidance |
| Exploited vulnerabilities | CISA KEV JSON | Scheduled conditional GET | 2 | Prioritization input, not complete vulnerability data |
| Vulnerability detail | NVD CVE API 2.0 | Incremental REST with API key | 2 | Page and rate-limit; use last-modified windows |
| CTI exchange | TAXII 2.1/STIX 2.1 | Collections over HTTPS | 2-3 | Enforce markings and collection entitlements |
| Customer CTI | MISP REST API | REST/webhook | 3 | Tenant-specific sharing groups and distribution flags |
| Malware/IOC enrichment | VirusTotal v3 Premium | Header-auth REST | 3 | Public API cannot support this commercial product |
| External exposure | Shodan REST/Streaming/Alerts | REST/stream | 3 | Paid rights; monitor only customer-authorized assets |
| Natural hazards | GDACS, USGS, NASA FIRMS | RSS/GeoJSON/REST | 3 | Validate regional coverage and latency |
| Routing/evacuation context | Mapbox/HERE/approved regional service | Directions/matrix/isochrone | 3 | Licensing may require results on provider maps |
| Notifications | Email, Twilio/regional SMS, Teams, Slack, PagerDuty | REST/webhook | 5 | Delivery is not acknowledgement; record both |
| SIEM/SOAR | Sentinel, Splunk, XSOAR | OAuth/service principal REST | 5 | Bidirectional loop prevention and external IDs |
| Case/ticket systems | ServiceNow SIR, Jira Service Management | OAuth REST/webhook | 5 | Define source of truth for each field/state |
| Endpoint/network response | Defender, CrowdStrike, firewall vendors | Scoped REST/OpenC2 adapter | 5 | Approval, verification, rollback, and tenant kill switch |
| Physical security systems | Genetec/Milestone/ONVIF-capable systems | Vendor API/event gateway | 5+ | Isolated credentials; avoid streaming video through core API |

All provider selection remains subject to current coverage, SLA, commercial-use terms, redistribution rights, data-residency requirements, and procurement. A connector certification checklist should capture these before production enablement.

## 8. API Design and Event Contracts

### REST conventions

- Publish OpenAPI 3.1 from shared schemas and generate typed web clients.
- Use opaque cursor pagination; never expose unbounded list endpoints.
- Require `Idempotency-Key` for ingest, notification, playbook execution, report generation, and external synchronization.
- Return `ETag`/version on mutable resources and require `If-Match` for state transitions where a lost update is unsafe.
- Use request/trace IDs and stable machine error codes; redact secrets and restricted fields from errors.
- Use short-lived signed URLs for evidence/report transfers, never proxy large media through normal JSON endpoints.
- Apply tenant, role, entitlement, geography, and classification authorization before querying, not after serialization.
- Keep bulk APIs asynchronous with receipt/job resources and partial-result reporting.

### Domain event envelope

Every internal event should include:

```json
{
  "event_id": "uuid",
  "event_type": "incident.updated",
  "event_version": 1,
  "occurred_at": "2026-12-06T11:00:00Z",
  "organization_id": "uuid",
  "actor": { "type": "user|service", "id": "uuid" },
  "resource": { "type": "incident", "id": "uuid", "version": 7 },
  "correlation_id": "uuid",
  "causation_id": "uuid",
  "classification": "tenant-restricted",
  "payload": {}
}
```

Maintain a schema registry in source control, use additive changes within an event version, contract-test every producer/consumer, and retain replay compatibility through the supported window.

## 9. Operator Experience Specification

### Command map

- View live and historical layers with clear timestamps, confidence, precision, source markings, and freshness.
- Cluster at low zoom, aggregate on the server, and progressively load bounded viewports.
- Support watch polygons, facilities, routes/corridors, heatmaps, hazard polygons, and resource/response overlays.
- Provide timeline playback, compare windows, saved views, linkable viewport/filter state, and screenshot/export controls with classification watermarking.
- Display provider/tile outage separately from a lack of incidents.

### Incident and case workbench

- Queue views show priority, severity, confidence, impacted assets, SLA, ownership, last update, and unread changes.
- Dossier shows narrative, provenance, corroboration, related entities, map, timeline, evidence, actions, and audit-relevant state changes.
- Actions are permission-aware and explain disabled state; high-risk operations show target, scope, consequence, approvers, and rollback plan.
- Live updates never move the operator's active selection without consent; changed fields are highlighted.

### Ingestion and administration

- Source catalog and connection wizard, secret reference rather than secret display, test result, rate/usage quota, checkpoint, freshness, lag, schema drift, and errors.
- Replay requires a bounded time/source scope, impact estimate, dry run where possible, and confirmation.
- Rule/playbook editors include validation, version diff, fixture tests, simulation, publish approval, and rollback.

### Human factors

- Design for 24/7 high-density desktop use, two-monitor layouts, reduced motion, color-vision safety, screen-reader labels, and full keyboard operation.
- Use UTC plus user-selected local time; show both around incident deadlines and handovers.
- Prevent alert fatigue with grouping, deduplication, suppression, acknowledgement, and supervisor-visible tuning metrics.

## 10. Security, Privacy, and Governance Controls

- Map controls to ISO 27001/SOC 2; use NIST CSF 2.0 for the operational security program and applicable privacy/local regulations for each deployment.
- Treat contributor identity, exact locations, biometrics, video, and personal identifiers as restricted data with minimization and field-level access.
- Use row-level security, per-request tenant context, negative authorization tests, and periodic access review.
- Encrypt provider/customer credentials with envelope encryption; never store them in connector config JSON or expose them through APIs.
- Use separate service identities per connector and response adapter; default to read-only and scope to a tenant and environment.
- Validate webhook signatures and timestamps; reject replay, enforce allowlists/mTLS where feasible, and rotate secrets without downtime.
- Audit reads of sensitive evidence as well as writes; export audit logs to the platform security account/SIEM.
- Keep tamper-evident hashes for raw evidence, timeline, report, and action records; use object lock for chain-of-custody tiers.
- Enforce retention and deletion by data class/source contract; legal hold overrides normal deletion through an audited workflow.
- Perform DPIA/legal review before facial recognition, social monitoring, precise person tracking, or cross-customer intelligence sharing. These are not default features.

## 11. Testing and Verification Strategy

| Layer | Required coverage |
| --- | --- |
| Contracts | Schema compatibility, malformed payloads, optional/unknown fields, time/geometry edge cases |
| Connectors | Recorded provider fixtures, sandbox tests, duplicate/out-of-order events, pagination, rate limits, expiry, outage, checkpoint/replay |
| Data | Migration forward/backward safety, RLS isolation, retention, partitioning, deduplication, provenance reconstruction |
| API | Authentication, authorization matrix, idempotency, concurrency/ETag, pagination, bounded queries, audit completeness |
| Correlation | Golden datasets, precision/recall, explainability, suppression, rule simulation, model/rule rollback |
| Live delivery | Reconnect, missed-event replay, cursor expiry, authorization changes, event storms, stale-state UI |
| Automation | Dry run, approval, timeout, partial failure, retry, compensation, target verification, kill switch |
| UI | Core operator flows, keyboard/a11y, large datasets, slow/offline states, responsive field workflows, visual regression |
| Resilience | Load/soak, queue backlog, provider outage, database failover, Redis loss, object-store latency, notification failover |
| Security | SAST/DAST/SCA, secret scanning, fuzzing ingest parsers, penetration test, tenant escape, SSRF, webhook replay, export leakage |

Maintain synthetic events in production that are visibly marked `exercise` and excluded from customer reporting unless explicitly included. Use them to continuously verify ingest, detection, notification, and acknowledgement paths.

## 12. Rollout and Migration

1. Keep existing fixtures as a named `demo` source and visible `DEMO DATA` mode; never silently mix them with live operational data.
2. Introduce API-backed incidents behind tenant feature flags, then map layers, then ingestion metrics.
3. Shadow-ingest live feeds and compare counts, lag, normalization, duplicates, and source updates before operators can act on them.
4. Run detection rules in shadow mode; tune with analyst feedback before enabling notifications.
5. Enable notification-only playbooks first, then ticket creation, then reversible containment for selected targets.
6. Require supervisor approval for each tenant's first production playbook version and any risk-tier increase.
7. Maintain rollback at connector, rule, feed, UI feature, and playbook level; disabling one tenant must not affect another.

## 13. Team and Delivery Model

Recommended core team for the first six phases:

- Product lead with command-center/security operations experience.
- Security intelligence/domain lead and two design-partner operator representatives.
- Platform lead plus two backend/integration engineers.
- Two frontend/geospatial engineers.
- Data/correlation engineer.
- SRE/platform engineer.
- Product security engineer shared across phases, increasing during hardening.
- QA automation engineer and UX/product designer with accessibility experience.

Use a two-week iteration cadence, but evaluate progress against phase exit gates rather than story completion. Hold an operator exercise and threat-model delta review at every phase boundary.

Expected time to a controlled live pilot is approximately 6-8 months; guarded automation and enterprise hardening bring the initial GA horizon to approximately 9-12 months. Procurement, feed licensing, customer system access, and security review are likely to determine the critical path more often than code.

## 14. Key Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Noisy feeds overwhelm operators | Relevance by customer asset/watch area, confidence separation, deduplication, suppression, feedback metrics, shadow rules |
| Provider outage appears as a safe situation | Persistent freshness/staleness indicators and operational alerts independent of incident counts |
| Feed license breach | Entitlement and marking model, field restrictions, export policy checks, contract metadata on every source |
| Cross-tenant exposure | RLS, scoped object paths/keys, authorization-before-query, tenant isolation test suite, independent penetration test |
| Automated action causes harm | Risk tiers, dry run, explicit approval, step-up auth, scope limits, target verification, compensation, kill switch |
| Vendor lock-in | Canonical model, connector/action interfaces, standards support, raw evidence retention, provider-independent UI |
| Cost growth from maps/search/feeds | Per-tenant metering, caching, viewport bounds, quota dashboards, staged paid-feed procurement |
| False geolocation or entity match | Accuracy/confidence fields, original value retention, explainable match, analyst review and correction history |
| Event duplication or reordering | Idempotency keys, source versions, update/cancel links, deterministic reducers, replay tests |
| Prototype UI fails under live churn | Centralized server state, stable selection, bounded updates, unread indicators, reconnect/replay, load testing |
| Sensitive intelligence leaks through AI | No unrestricted prompts, tenant-scoped retrieval, redaction, citation requirements, no direct action execution, full audit |

## 15. Program-Level Definition of Done

The Command Room is a functional operational hub only when all of the following are true:

- At least three heterogeneous live sources and one customer source meet freshness and reliability SLOs.
- Every displayed intelligence item can be traced to immutable raw evidence and its transformation history.
- Tenant, role, classification, geographic, and feed-entitlement controls are enforced and independently tested.
- Operators can triage, assign, investigate, collaborate, escalate, resolve, report, and hand over incidents end to end.
- Map, search, analytics, and live stream remain usable at forecast production volume and during degraded dependencies.
- Source outage, stale data, processing lag, and failed delivery are visible and alertable.
- Notifications have delivery and acknowledgement tracking with audited escalation.
- Response playbooks are versioned, simulated, approved, observable, reversible where possible, and stoppable per tenant.
- Backup/restore, disaster recovery, incident response, security testing, and 30-day pilot SLOs have passed.
- Operational owners, on-call rotation, runbooks, feed contracts, and customer support procedures are in place.

## 16. Immediate Next 30 Days

1. Name the two pilot use cases and recruit two design-partner security companies plus internal operators.
2. Finalize the incident taxonomy, risk/confidence model, asset/watch-area schema, role matrix, and response safety tiers.
3. Obtain sandbox/licensing approval for ACLED, the relevant CAP authority, CISA/NVD, map tiles, and one notification provider.
4. Produce OpenAPI sketches and Zod contracts for command snapshot, incidents, intelligence, assets/watch areas, source health, ingest receipts, and SSE events.
5. Draft additive migrations that tenant-scope and harden the existing source, raw-record, observation, incident-event, and audit tables; add assets, watch areas, entitlements, version columns, and RLS policies.
6. Stand up object storage, secrets management, OpenTelemetry collection, and CI security gates in a staging environment.
7. Replace the static incident registry with an API-backed vertical slice including authentication, tenant isolation, audit, live update, and explicit demo fallback.
8. Implement one connector end to end in shadow mode and measure real ingest lag, duplication, schema drift, and operator relevance before estimating the remaining connectors.
