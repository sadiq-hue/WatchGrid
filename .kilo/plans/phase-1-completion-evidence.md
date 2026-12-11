# Phase 1 Completion Evidence

**Phase:** Secure Platform and Command API Foundation  
**Status:** Command Room integration verified locally; blanket Phase 1 completion claim withdrawn  
**Verification date:** 7 December 2026  
**Scope:** The implemented incident, asset, map and stream workflows below, using disposable synthetic tenants. This is not whole-roadmap or production certification.

## Delivered Capabilities

- Tenant-owned incidents, assets, watch areas, evidence, audit, and outbox records.
- Restricted `watchgrid_tenant_runtime` database role and PostgreSQL RLS policies.
- Organization-scoped database context for Command Room intelligence and evidence reads/writes.
- Atomic command snapshot containing incidents, map observations, sources, assets, and watch areas, with tenant assets/routes/watch zones included as typed GeoJSON map features.
- Incident create, acknowledge, assign, transition, note, detail, timeline, and list APIs.
- Optimistic version checks, state-transition rules, severity-based SLA due times, and active-member assignment checks.
- Append-only incident events, audit records, and transactional outbox events.
- Organization-isolated, resumable SSE event stream with replay, heartbeat, and reconnect support.
- Asset and watch-area list/create/versioned-update/archive APIs, active-state retention, GeoJSON bounding-box filters, audit/outbox evidence, and live SSE refresh.
- Canonical, bounds-checked GeoJSON contracts for points, lines, polygons, and multi-geometries, including closed polygon-ring validation.
- Permission-aware Command Room asset administration with asset type, criticality, description, tags, watch thresholds, event types, editable geometry context, visible versions, and archived retention.
- Interactive map layers for tenant asset points/routes and watch-area polygons, with distinct criticality/severity symbology.
- Tenant audit-event query API with bounded pagination.
- Authenticated SeaweedFS S3 evidence storage, presigned upload/download, size and SHA-256 verification.
- ClamAV streaming malware scanning with `clean`, `blocked`, and `failed` states; downloads require `clean`.
- API-backed incident queue and map incident features from the same snapshot; map-to-dossier selection and locate-on-map navigation.
- Incident dossier reads persisted timeline and linked observations, supports acknowledgement, active-member assignment, allowed state transitions, notes and review-request notes. Writes carry loaded versions.
- Asset/watch-area active/archived filters, restore controls, retained geometry editing, operating-hours/metadata/notification-policy JSON, and explicit expiry clearing.
- Server-side PostGIS topology validation supplements coordinate and closed-ring checks. Expired watch areas leave the operational snapshot.
- Shared map-layer controls, explicit demo-layer gating, API feature inspector and current Nairobi date/time. Geographic city context remains static basemap data, not a live operational feed.
- Same-site local API hostname selection, proactive token renewal, PATCH/DELETE browser preflight support and preserved CORS headers on raw SSE responses.
- Explicit-only fixture fallback through `NEXT_PUBLIC_COMMAND_DEMO_FALLBACK=true`.
- OpenAPI 3.1 document and UI, shared Zod contracts, OpenTelemetry SDK, OTLP export, and Prometheus metrics.
- Healthy PostgreSQL/PostGIS, Redis, SeaweedFS, ClamAV, and OpenTelemetry Collector development services.
- Internal `/access-reviews` approval console with pending/approved/suspended/declined queues, search, application details, intended-use scope, mandatory reasons, and review history.
- Permission-gated access-review APIs with explicit approval, decline, suspension, reviewer identity, audit, and outbox events.
- Account registration captures intended security intelligence use and requested Command Room scope.

## Phase 1 API Surface

- `GET /api/v1/intelligence/command/snapshot`
- `GET /api/v1/intelligence/command/stream`
- `GET/POST /api/v1/intelligence/incidents`
- `GET /api/v1/intelligence/incidents/{id}`
- `POST /api/v1/intelligence/incidents/{id}/acknowledge`
- `POST /api/v1/intelligence/incidents/{id}/assign`
- `POST /api/v1/intelligence/incidents/{id}/transition`
- `POST /api/v1/intelligence/incidents/{id}/notes`
- `GET/POST /api/v1/intelligence/assets`
- `PATCH /api/v1/intelligence/assets/{id}`
- `DELETE /api/v1/intelligence/assets/{id}` (audited soft archive with version precondition)
- `GET/POST /api/v1/intelligence/watch-areas`
- `PATCH /api/v1/intelligence/watch-areas/{id}`
- `DELETE /api/v1/intelligence/watch-areas/{id}` (audited soft archive with version precondition)
- `GET /api/v1/intelligence/audit-events`
- `GET /api/v1/intelligence/sources`
- `GET /api/v1/intelligence/sources/{id}/health`
- `GET /api/v1/intelligence/observations`
- `GET /api/v1/intelligence/observations/{id}`
- `GET /api/v1/intelligence/map/features`
- `POST /api/v1/intelligence/connectors/{id}/sync`
- `POST /api/v1/evidence/uploads`
- `POST /api/v1/evidence/{id}/complete`
- `GET /api/v1/evidence/{id}/download`
- `GET /docs`, `GET /docs/json`, and `GET /metrics`
- `GET /api/v1/organizations/access-reviews`
- `GET /api/v1/organizations/access-reviews/{id}`
- `POST /api/v1/organizations/access-reviews/{id}/decision`

## Verification Evidence

Rows below include earlier foundation evidence. The new browser section records checks actually rerun in the integration correction. Historical connector/OTLP/backup evidence was not rerun in this correction and does not establish current production health.

| Gate | Result |
| --- | --- |
| Database migrations through `0009_phase1_asset_lifecycle.sql` | Passed |
| Restricted-role tenant RLS test | Passed; cross-tenant asset and watch-area read/update denied |
| Phase 1 live smoke workflow | Passed |
| Incident create/list/acknowledge/detail/timeline | Passed |
| Stale version write | Rejected with HTTP 409 |
| Cross-tenant incident query | Incident not visible |
| Asset and watch-area create/list/update/archive | Passed |
| Asset optimistic concurrency | Stale write rejected with HTTP 409 |
| Asset/watch-area retention | Archived records excluded by default and retained through `isActive=all` |
| GeoJSON filters and validation | Bounding-box queries passed; coordinate bounds and polygon closure enforced by canonical contracts |
| Command map operational context | Asset and watch-area features included and typed in snapshot |
| Asset/watch-area live refresh | SSE events trigger snapshot refresh for `asset` and `watch_area` aggregates |
| Asset/watch-area audit and outbox | Create, update, and archive produced at least 6 audit and 6 outbox records |
| Synthetic-test cleanup | Evidence links removed in dependency order; no `Phase One %` organizations remain after smoke completion |
| Authorized audit query | Passed |
| SSE outbox replay | Passed |
| Clean evidence scan | `clean`; download URL authorized |
| EICAR antivirus test | Detected; persisted `blocked`; HTTP 422 |
| OTLP metric export | Collector exposed `watchgrid_api_requests` |
| OTLP trace export | Collector reported WatchGrid resource spans |
| API tests | 15 passed, 0 failed; includes allowed and disallowed-origin lifecycle preflight tests |
| Access-review workflow | Unauthorized denied; pending listed; intended use visible; approve/suspend and reviewer audit passed |
| Connector tests | 6 passed, 0 failed |
| Full workspace typecheck | Passed |
| API, worker, contracts builds | Passed |
| Next.js production build | Passed; 19 routes generated including `/admin` and `/access-reviews` |
| Final PostgreSQL backup/restore | Passed; migration 0009 and all six asset/watch lifecycle columns verified in restored database |
| Dependency audit | 0 known vulnerabilities |

Expanded smoke result:

```json
{
  "status": "passed",
  "timelineEvents": 2,
  "auditEvents": 2,
  "outboxEvents": 2,
  "evidenceScan": "clean",
  "assets": 1,
  "watchAreas": 1,
  "crossTenantIsolation": true,
  "staleWriteRejected": true,
  "staleAssetWriteRejected": true,
  "assetLifecycle": true,
  "geospatialFilters": true,
  "mapOperationalContext": true,
  "streamReplay": true,
  "malwareBlocked": true
}
```

## Phase Gate Decision

Phase 1 gap work is now implemented and verified: outbox publisher, Redis integration, intelligence entity APIs, incident links and PATCH, cases and subscriptions modules, named roles with ABAC, MFA (TOTP), OIDC client endpoints, React Query, and Zustand. The Command Room integration correction is browser-tested. This report does not certify production readiness, which remains gated by Phase 0 external approvals.

This decision does not override Phase 0 external governance requirements. Live customer data, operational notifications, and production activation still require named accountable approvals, design-partner agreements, feed-rights confirmation, tenant registers, and witnessed exercises.

Local authentication uses WatchGrid JWT sessions, role/capability checks, lockout controls, and tenant-scoped authorization. Production OIDC selection, MFA/step-up ceremonies, and final ABAC policy bindings require the named enterprise identity provider and approved action-risk matrix; they remain production-activation gates and are not represented as locally witnessed evidence.

## Browser Integration Verification

Command: `npm run test:command-browser -w @watchgrid/web`

Uses real Chromium, two isolated browser contexts, actual API login, disposable tenant records, PostgreSQL cleanup, and the production Next.js build. No persistent administrator password is embedded in the test.

Final run passed:

| Browser check | Result |
| --- | --- |
| Authenticated stream and CORS headers | Passed |
| Map click selects the same persisted incident as the dossier | Passed |
| Incident acknowledge, assignment and transition | Passed |
| Persisted note visible in the second context | Passed |
| Asset create/edit visible in the second context | Passed |
| Line geometry preserved during name edit | Passed |
| Asset archive/removal and restore/reappearance | Passed |
| Watch-area create/edit, expiry clearing, polygon preservation | Passed |
| Watch-area archive and restore in second context | Passed |
| Normal EOF followed by a new stream request | Passed |
| Offline interruption followed by connected stream | Passed |
| 390px mobile viewport, asset screen and no page overflow | Passed |
| Uncaught browser runtime errors | None in final run |

API/web typechecks, contracts build, web production build (19 routes), API tests (15), Phase 1 smoke, RLS verification, access-review smoke and production dependency audit (zero findings) were also rerun successfully. Earlier browser attempts exposed and led to fixes for missing SSE CORS headers, missing PATCH/DELETE preflight methods, disconnected map layer controls and incident-action refresh races. Some earlier runs also encountered transient local PostgreSQL connection timeouts; the final production-build browser run completed without API 5xx responses.

## Freshness Semantics

- Tenant incident/asset/watch mutations commit audit and outbox events. SSE notifications cause the shared snapshot to be refetched; lists and map then update from that snapshot.
- Public observations and source health are polled every 30 seconds because upstream ingestion does not always emit tenant events. External-feed acquisition frequency is separate from browser refresh frequency.
- A successful snapshot timestamp is displayed. `LIVE EVENTS` describes stream connectivity, not a guarantee that every source is current or that records are nonsynthetic.
- Heartbeats are every 15 seconds; the client detects missing traffic after 40 seconds. EOF and network errors trigger bounded exponential reconnect; a ready event causes resnapshot so bounded replay cannot leave the view stale.
- Streams rotate after 60 seconds to rerun token and membership authorization. Token renewal occurs before expiry. This bounds reauthorization delay; it is not instantaneous revocation.
- The current event bus is process-local. Multi-instance distribution, load/soak testing, exact latency guarantees and full token-expiry/revocation browser scenarios were not certified by this test.

## Explicit Remaining Limits

- Geometry editing is via validated GeoJSON, not a graphical drawing/corridor editor. Every geometry variation and browser engine has not been visually tested.
- Notification policy is retained configuration; entering it does not send operational notifications.
- The incident workspace does not expose case linking, generated reports, exports or evidence-upload controls. Those are not represented by clickable placeholders in the new workspace.
- Public feed rights, production OIDC/MFA/ABAC, operational approval and comprehensive whole-roadmap acceptance remain separate work. No claim is made that all Phase 1 acceptance criteria are complete merely because the browser suite passes.

## Deferred by Design

The following are not Phase 1 defects and belong to later roadmap phases:

- Generic inbound webhooks, TAXII/STIX, CAP XML, file-drop, and object-storage feed connectors: Phase 2.
- Correlation, detection rules, risk scoring, advanced search, and analytics: Phase 3.
- Full cases, tasks, reports, and shift-handover workflow: Phase 4.
- Notification providers and guarded response playbooks: Phase 5.
- SAML, SCIM, customer-managed encryption keys, independent penetration test, and GA hardening: Phase 6.
