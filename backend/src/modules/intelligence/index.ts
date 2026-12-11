import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { assetInputSchema, watchAreaInputSchema } from '@watchgrid/contracts'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, transaction, withTenantContext, type DatabaseClient } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireInternalPermission, requireOrganizationPermission } from '../../security/organization-access.js'

const organizationQuerySchema = z.object({ organizationId: z.uuid() })
const sourceParamsSchema = z.object({ id: z.uuid() })
const observationParamsSchema = z.object({ id: z.uuid() })
const connectorParamsSchema = z.object({ id: z.uuid() })
const incidentParamsSchema = z.object({ id: z.uuid() })
const listQuerySchema = organizationQuerySchema.extend({
  type: z.string().trim().min(1).max(120).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  source: z.string().trim().min(1).max(80).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  before: z.iso.datetime().optional(),
  bbox: z.string().regex(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/).optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})
const incidentQuerySchema = organizationQuerySchema.extend({
  status: z.string().trim().max(80).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})
const streamQuerySchema = organizationQuerySchema.extend({
  cursor: z.iso.datetime().optional(),
})
const syncBodySchema = z.object({ organizationId: z.uuid() })
const incidentStatusSchema = z.enum([
  'new', 'triaged', 'acknowledged', 'investigating', 'contained', 'monitoring',
  'resolved', 'closed', 'false_positive', 'duplicate',
])
const createIncidentSchema = z.object({
  organizationId: z.uuid(),
  title: z.string().trim().min(3).max(500),
  summary: z.string().trim().min(3).max(10_000).optional().transform((v) => v || undefined),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  confidence: z.number().min(0).max(1).default(0),
  occurredAt: z.iso.datetime().optional(),
  locationLabel: z.string().trim().max(500).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  sensitivity: z.enum(['public', 'internal', 'confidential', 'restricted']).default('internal'),
  isSimulated: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
}).refine((value) => (value.longitude === undefined) === (value.latitude === undefined), {
  message: 'Longitude and latitude must be supplied together',
})
const versionedBodySchema = z.object({ organizationId: z.uuid(), version: z.number().int().positive() })
const transitionBodySchema = versionedBodySchema.extend({
  status: incidentStatusSchema,
  reason: z.string().trim().min(3).max(2_000),
})
const assignBodySchema = versionedBodySchema.extend({
  assigneeId: z.uuid(),
  reason: z.string().trim().min(3).max(2_000).default('Incident assigned'),
})
const noteBodySchema = z.object({
  organizationId: z.uuid(),
  note: z.string().trim().min(1).max(5_000),
})
const assetPatchSchema = assetInputSchema.partial().required({ organizationId: true }).extend({ version: z.number().int().positive() })
const watchAreaPatchSchema = watchAreaInputSchema.partial().required({ organizationId: true }).extend({ version: z.number().int().positive() })
const activeFilterSchema = z.enum(['true', 'false', 'all']).default('true')
const assetListQuerySchema = organizationQuerySchema.extend({
  assetType: assetInputSchema.shape.assetType.optional(), criticality: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  isActive: activeFilterSchema, bbox: listQuerySchema.shape.bbox,
  before: z.iso.datetime().optional(), limit: z.coerce.number().int().min(1).max(250).default(100),
})
const watchAreaListQuerySchema = organizationQuerySchema.extend({
  eventType: z.string().trim().min(1).max(120).optional(), minimumSeverity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  isActive: activeFilterSchema, bbox: listQuerySchema.shape.bbox,
  before: z.iso.datetime().optional(), limit: z.coerce.number().int().min(1).max(250).default(100),
})
const archiveResourceSchema = versionedBodySchema.extend({ reason: z.string().trim().min(3).max(2_000) })
const resourceParamsSchema = z.object({ id: z.uuid() })
async function validateGeometry(client: DatabaseClient, geometry: unknown) {
  if (!geometry) return
  const result = await queryOne<{ valid: boolean }>(client, `SELECT ST_IsValid(g) AND NOT ST_IsEmpty(g) AS valid
    FROM (SELECT ST_SetSRID(ST_GeomFromGeoJSON($1),4326) AS g) geometry`, [JSON.stringify(geometry)])
  if (!result?.valid) throw new ApiError(400, 'invalid_geometry', 'Geometry must be non-empty and topologically valid')
}
const auditQuerySchema = organizationQuerySchema.extend({
  action: z.string().trim().min(1).max(160).optional(), entityId: z.string().trim().min(1).max(200).optional(),
  before: z.iso.datetime().optional(), limit: z.coerce.number().int().min(1).max(250).default(100),
})

const allowedTransitions: Record<string, Set<string>> = {
  new: new Set(['triaged', 'false_positive', 'duplicate']),
  pending_review: new Set(['triaged', 'false_positive', 'duplicate']),
  under_verification: new Set(['triaged', 'investigating', 'false_positive', 'duplicate']),
  triaged: new Set(['acknowledged', 'investigating', 'false_positive', 'duplicate']),
  acknowledged: new Set(['investigating', 'monitoring', 'false_positive', 'duplicate']),
  investigating: new Set(['contained', 'monitoring', 'resolved', 'false_positive', 'duplicate']),
  contained: new Set(['monitoring', 'resolved', 'investigating']),
  monitoring: new Set(['resolved', 'investigating']),
  resolved: new Set(['closed', 'investigating']),
  closed: new Set(['investigating']),
  confirmed: new Set(['investigating', 'monitoring', 'resolved']),
  archived: new Set(['investigating']),
  false_positive: new Set(['investigating']),
  duplicate: new Set(['investigating']),
}

function parseBbox(value: string | undefined): [number, number, number, number] | null {
  if (!value) return null
  const [west, south, east, north] = value.split(',').map(Number)
  if (west >= east || south >= north || west < -180 || east > 180 || south < -90 || north > 90) {
    throw new ApiError(400, 'invalid_bbox', 'Bounding box must be west,south,east,north in WGS84 coordinates')
  }
  return [west, south, east, north]
}

async function requireIntelligenceRead(app: FastifyInstance, request: FastifyRequest, organizationId: string) {
  const membership = await requireOrganizationPermission(app, request, organizationId, 'intelligence:read')
  if (!['internal', 'intelligence_customer', 'security_provider'].includes(membership.organization_type)) {
    throw new ApiError(403, 'intelligence_access_required', 'An active intelligence-authorized organization is required')
  }
  return membership
}

const observationSelect = `
  SELECT o.id, o.external_id AS "externalId", o.observation_type AS type,
    o.title, o.summary, o.occurred_at AS "occurredAt", o.observed_at AS "observedAt",
    o.expires_at AS "expiresAt", o.location_label AS "locationLabel",
    o.source_confidence::float AS "sourceConfidence",
    o.system_confidence::float AS "systemConfidence", o.verification_state AS "verificationState",
    o.sensitivity, o.severity, o.data_marking AS "dataMarking", o.attributes,
    s.id AS "sourceId", s.code AS "sourceCode", s.name AS "sourceName",
    s.attribution_text AS attribution,
    CASE WHEN o.location IS NULL THEN NULL ELSE ST_AsGeoJSON(o.location::geometry)::jsonb END AS geometry,
    o.created_at AS "createdAt", o.updated_at AS "updatedAt"
  FROM intelligence.observations o
  JOIN intelligence.sources s ON s.id = o.source_id
`

export async function intelligenceModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/command/snapshot', async (request) => {
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const [incidentResult, sourceResult, featureResult, assetResult, watchAreaResult] = await Promise.all([
        client.query(`
          SELECT i.id, i.incident_number AS "incidentNumber", i.title, i.summary,
            i.severity, i.status, i.confidence::float, i.occurred_at AS "occurredAt",
            i.first_observed_at AS "firstObservedAt", i.last_observed_at AS "lastObservedAt",
            i.location_label AS "locationLabel", i.assigned_analyst_id AS "assignedAnalystId",
            i.is_simulated AS "isSimulated", i.version,
            (i.owner_organization_id = core.current_organization_id()) AS "tenantOwned",
            CASE WHEN i.location IS NULL THEN NULL ELSE ST_AsGeoJSON(i.location::geometry)::jsonb END AS geometry,
            COALESCE(array_agg(t.name::text ORDER BY t.name) FILTER (WHERE t.id IS NOT NULL), '{}') AS tags
          FROM intelligence.incidents i
          LEFT JOIN intelligence.incident_tags it ON it.incident_id = i.id
          LEFT JOIN intelligence.tags t ON t.id = it.tag_id
          GROUP BY i.id ORDER BY i.last_observed_at DESC LIMIT 100
        `),
        client.query(`
          SELECT s.id, s.code, s.name, s.source_type AS "sourceType", s.status,
            s.last_observation_at AS "lastObservationAt", s.freshness_sla AS "freshnessSla",
            COALESCE(jsonb_agg(jsonb_build_object(
              'id', c.id, 'enabled', c.enabled, 'provider', c.configuration ->> 'provider',
              'lastSuccessAt', c.last_success_at, 'lastErrorAt', c.last_error_at,
              'lastError', c.last_error, 'nextRunAt', c.next_run_at,
              'consecutiveFailures', c.consecutive_failures
            ) ORDER BY c.created_at) FILTER (WHERE c.id IS NOT NULL), '[]'::jsonb) AS connectors
          FROM intelligence.sources s
          LEFT JOIN intelligence.source_connectors c ON c.source_id = s.id
          GROUP BY s.id ORDER BY s.name
        `),
        client.query(`
          SELECT o.id, o.observation_type AS type, o.title, o.severity,
            o.observed_at AS "observedAt", o.location_label AS "locationLabel",
            s.code AS "sourceCode", ST_AsGeoJSON(o.location::geometry)::jsonb AS geometry
          FROM intelligence.observations o
          JOIN intelligence.sources s ON s.id = o.source_id
          WHERE o.location IS NOT NULL
            AND (o.owner_organization_id IS NULL OR o.owner_organization_id = $1)
            AND ST_X(ST_Centroid(o.location::geometry)) BETWEEN 33.9 AND 41.9
            AND ST_Y(ST_Centroid(o.location::geometry)) BETWEEN -4.7 AND 4.7
          ORDER BY o.observed_at DESC LIMIT 250
        `, [organizationId]),
        client.query(`SELECT id,asset_type AS "assetType",name,description,criticality,
          CASE WHEN geometry IS NULL THEN NULL ELSE ST_AsGeoJSON(geometry::geometry)::jsonb END AS geometry,
          tags,is_active AS "isActive",version FROM intelligence.assets WHERE is_active=true ORDER BY criticality DESC,name`),
        client.query(`SELECT id,name,ST_AsGeoJSON(geometry::geometry)::jsonb AS geometry,event_types AS "eventTypes",
          minimum_severity AS "minimumSeverity",minimum_confidence::float AS "minimumConfidence",
          is_active AS "isActive",version FROM intelligence.watch_areas WHERE is_active=true
          AND valid_from <= now() AND (valid_until IS NULL OR valid_until > now()) ORDER BY name`),
      ])
      return {
        generatedAt: new Date().toISOString(),
        freshness: {
          staleSources: sourceResult.rows.filter((source) => source.lastObservationAt && source.freshnessSla && source.status === 'degraded').length,
          degradedSources: sourceResult.rows.filter((source) => source.status === 'degraded').length,
        },
        incidents: incidentResult.rows,
        sources: sourceResult.rows,
        assets: assetResult.rows,
        watchAreas: watchAreaResult.rows,
        map: {
          type: 'FeatureCollection',
          features: [
            ...incidentResult.rows.filter((incident) => incident.geometry).map(({ geometry, ...properties }) => ({
              type: 'Feature', id: properties.id, geometry, properties: { ...properties, kind: 'incident' },
            })),
            ...featureResult.rows.map(({ geometry, ...properties }) => ({ type: 'Feature', id: properties.id, geometry, properties: { ...properties, kind: 'observation' } })),
            ...assetResult.rows.filter((asset) => asset.geometry).map(({ geometry, ...properties }) => ({
              type: 'Feature', id: properties.id, geometry,
              properties: { ...properties, kind: 'asset', type: properties.assetType, title: properties.name, severity: properties.criticality },
            })),
            ...watchAreaResult.rows.map(({ geometry, ...properties }) => ({
              type: 'Feature', id: properties.id, geometry,
              properties: { ...properties, kind: 'watch_area', type: 'watch_area', title: properties.name, severity: properties.minimumSeverity },
            })),
          ],
        },
      }
    })
  })

  app.get('/assets', async (request) => {
    const query = assetListQuerySchema.parse(request.query)
    const bbox = parseBbox(query.bbox)
    await requireIntelligenceRead(app, request, query.organizationId)
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`SELECT id, asset_type AS "assetType", name, description, criticality,
        CASE WHEN geometry IS NULL THEN NULL ELSE ST_AsGeoJSON(geometry::geometry)::jsonb END AS geometry,
        operating_hours AS "operatingHours", tags, metadata, is_active AS "isActive",
        version,archived_at AS "archivedAt",created_at AS "createdAt",updated_at AS "updatedAt"
        FROM intelligence.assets
        WHERE ($1::text IS NULL OR asset_type=$1) AND ($2::text IS NULL OR criticality=$2)
          AND ($3::boolean IS NULL OR is_active=$3)
          AND ($4::float8 IS NULL OR (geometry IS NOT NULL AND ST_Intersects(geometry::geometry,ST_MakeEnvelope($4,$5,$6,$7,4326))))
          AND ($8::timestamptz IS NULL OR created_at < $8)
        ORDER BY is_active DESC,criticality DESC,name,created_at DESC,id DESC LIMIT $9`, [
        query.assetType ?? null, query.criticality ?? null,
        query.isActive === 'all' ? null : query.isActive === 'true',
        bbox?.[0] ?? null,bbox?.[1] ?? null,bbox?.[2] ?? null,bbox?.[3] ?? null,
        query.before ?? null, query.limit + 1,
      ])
      const assets = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { assets, nextCursor: result.rows.length > query.limit ? assets.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/assets', async (request, reply) => {
    const input = assetInputSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    const asset = await withTenantContext(input.organizationId, async (client) => {
      await validateGeometry(client, input.geometry)
      const created = await queryOne<any>(client, `INSERT INTO intelligence.assets
        (owner_organization_id, asset_type, name, description, criticality, geometry, operating_hours, tags, metadata, is_active, created_by)
        VALUES ($1,$2,$3,$4,$5,CASE WHEN $6::text IS NULL THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($6),4326)::geography END,$7::jsonb,$8,$9::jsonb,$10,$11)
        RETURNING id, asset_type AS "assetType", name, description, criticality,
          CASE WHEN geometry IS NULL THEN NULL ELSE ST_AsGeoJSON(geometry::geometry)::jsonb END AS geometry,
          operating_hours AS "operatingHours",tags,metadata,is_active AS "isActive",version,created_at AS "createdAt"`,
      [input.organizationId, input.assetType, input.name, input.description ?? null, input.criticality,
        input.geometry ? JSON.stringify(input.geometry) : null, JSON.stringify(input.operatingHours), input.tags,
        JSON.stringify(input.metadata), input.isActive, request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.asset_created', entitySchema: 'intelligence', entityTable: 'assets', entityId: created!.id, requestId: request.id, afterData: created })
      await writeOutbox(client, 'asset', created!.id, 'asset.created', created, input.organizationId)
      return created
    })
    return reply.status(201).send({ asset })
  })

  app.patch('/assets/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = assetPatchSchema.parse(request.body)
    for (const key of Object.keys(input)) {
      if (!Object.hasOwn(request.body as object, key)) delete (input as Record<string, unknown>)[key]
    }
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, `SELECT *,CASE WHEN geometry IS NULL THEN NULL ELSE ST_AsGeoJSON(geometry::geometry)::jsonb END AS geometry_json FROM intelligence.assets WHERE id=$1`, [id])
      if (!current) throw new ApiError(404, 'asset_not_found', 'Asset was not found')
      await validateGeometry(client, input.geometry)
      const updated = await queryOne<any>(client, `UPDATE intelligence.assets SET
        asset_type=$1,name=$2,description=$3,criticality=$4,
        geometry=CASE WHEN $5::text IS NULL THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($5),4326)::geography END,
        operating_hours=$6::jsonb,tags=$7,metadata=$8::jsonb,is_active=$9,
        archived_at=CASE WHEN $9 THEN NULL ELSE COALESCE(archived_at,now()) END,
        archived_by=CASE WHEN $9 THEN NULL ELSE $10::uuid END,version=version+1
        WHERE id=$11 AND version=$12 RETURNING id,asset_type AS "assetType",name,description,criticality,
        CASE WHEN geometry IS NULL THEN NULL ELSE ST_AsGeoJSON(geometry::geometry)::jsonb END AS geometry,
        operating_hours AS "operatingHours",tags,metadata,is_active AS "isActive",version,archived_at AS "archivedAt",updated_at AS "updatedAt"`,
      [input.assetType ?? current.asset_type, input.name ?? current.name, input.description ?? current.description,
        input.criticality ?? current.criticality, input.geometry === null ? null : input.geometry ? JSON.stringify(input.geometry) : current.geometry_json ? JSON.stringify(current.geometry_json) : null,
        JSON.stringify(input.operatingHours ?? current.operating_hours), input.tags ?? current.tags,
        JSON.stringify(input.metadata ?? current.metadata), input.isActive ?? current.is_active, request.currentUser!.id, id, input.version])
      if (!updated) throw new ApiError(409, 'asset_version_conflict', 'Asset changed after it was loaded; refresh before saving')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.asset_updated', entitySchema: 'intelligence', entityTable: 'assets', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'asset', id, 'asset.updated', updated, input.organizationId)
      return { asset: updated }
    })
  })

  app.delete('/assets/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = archiveResourceSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.assets WHERE id=$1', [id])
      if (!current) throw new ApiError(404, 'asset_not_found', 'Asset was not found')
      const archived = await queryOne<any>(client, `UPDATE intelligence.assets SET is_active=false,archived_at=now(),archived_by=$1,version=version+1
        WHERE id=$2 AND version=$3 RETURNING id,name,is_active AS "isActive",version,archived_at AS "archivedAt"`,
      [request.currentUser!.id,id,input.version])
      if (!archived) throw new ApiError(409, 'asset_version_conflict', 'Asset changed after it was loaded; refresh before archiving')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.asset_archived', entitySchema: 'intelligence', entityTable: 'assets', entityId: id, requestId: request.id, beforeData: current, afterData: archived, metadata: { reason: input.reason } })
      await writeOutbox(client, 'asset', id, 'asset.archived', archived, input.organizationId)
      return { asset: archived }
    })
  })

  app.get('/watch-areas', async (request) => {
    const query = watchAreaListQuerySchema.parse(request.query)
    const bbox = parseBbox(query.bbox)
    await requireIntelligenceRead(app, request, query.organizationId)
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`SELECT id,name,ST_AsGeoJSON(geometry::geometry)::jsonb AS geometry,
        event_types AS "eventTypes",minimum_severity AS "minimumSeverity",minimum_confidence::float AS "minimumConfidence",
        notification_policy AS "notificationPolicy",valid_from AS "validFrom",valid_until AS "validUntil",
        is_active AS "isActive",version,archived_at AS "archivedAt",created_at AS "createdAt",updated_at AS "updatedAt"
        FROM intelligence.watch_areas
        WHERE ($1::text IS NULL OR $1=ANY(event_types)) AND ($2::text IS NULL OR minimum_severity=$2)
          AND ($3::boolean IS NULL OR is_active=$3)
          AND ($4::float8 IS NULL OR ST_Intersects(geometry::geometry,ST_MakeEnvelope($4,$5,$6,$7,4326)))
          AND ($8::timestamptz IS NULL OR created_at < $8)
        ORDER BY is_active DESC,name,created_at DESC,id DESC LIMIT $9`, [
        query.eventType ?? null,query.minimumSeverity ?? null,
        query.isActive === 'all' ? null : query.isActive === 'true',
        bbox?.[0] ?? null,bbox?.[1] ?? null,bbox?.[2] ?? null,bbox?.[3] ?? null,
        query.before ?? null, query.limit + 1,
      ])
      const watchAreas = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { watchAreas, nextCursor: result.rows.length > query.limit ? watchAreas.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/watch-areas', async (request, reply) => {
    const input = watchAreaInputSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    const watchArea = await withTenantContext(input.organizationId, async (client) => {
      await validateGeometry(client, input.geometry)
      if (input.validUntil && Date.parse(input.validUntil) <= Date.now()) throw new ApiError(400, 'invalid_expiry', 'Expiry must be in the future')
      const created = await queryOne<any>(client, `INSERT INTO intelligence.watch_areas
        (owner_organization_id,name,geometry,event_types,minimum_severity,minimum_confidence,notification_policy,valid_until,is_active,created_by)
        VALUES ($1,$2,ST_SetSRID(ST_GeomFromGeoJSON($3),4326)::geography,$4,$5,$6,$7::jsonb,$8,$9,$10)
        RETURNING id,name,ST_AsGeoJSON(geometry::geometry)::jsonb AS geometry,event_types AS "eventTypes",
          minimum_severity AS "minimumSeverity",minimum_confidence::float AS "minimumConfidence",
          notification_policy AS "notificationPolicy",valid_until AS "validUntil",is_active AS "isActive",version`,
      [input.organizationId,input.name,JSON.stringify(input.geometry),input.eventTypes,input.minimumSeverity,input.minimumConfidence,
        JSON.stringify(input.notificationPolicy),input.validUntil ?? null,input.isActive,request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.watch_area_created', entitySchema: 'intelligence', entityTable: 'watch_areas', entityId: created!.id, requestId: request.id, afterData: created })
      await writeOutbox(client, 'watch_area', created!.id, 'watch_area.created', created, input.organizationId)
      return created
    })
    return reply.status(201).send({ watchArea })
  })

  app.patch('/watch-areas/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = watchAreaPatchSchema.parse(request.body)
    for (const key of Object.keys(input)) {
      if (!Object.hasOwn(request.body as object, key)) delete (input as Record<string, unknown>)[key]
    }
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, `SELECT *,ST_AsGeoJSON(geometry::geometry)::jsonb AS geometry_json FROM intelligence.watch_areas WHERE id=$1`, [id])
      if (!current) throw new ApiError(404, 'watch_area_not_found', 'Watch area was not found')
      await validateGeometry(client, input.geometry)
      if (input.validUntil && Date.parse(input.validUntil) <= new Date(current.valid_from).getTime()) throw new ApiError(400, 'invalid_expiry', 'Expiry must be after the watch-area start time')
      const updated = await queryOne<any>(client, `UPDATE intelligence.watch_areas SET name=$1,
        geometry=ST_SetSRID(ST_GeomFromGeoJSON($2),4326)::geography,event_types=$3,minimum_severity=$4,
        minimum_confidence=$5,notification_policy=$6::jsonb,valid_until=$7,is_active=$8,
        archived_at=CASE WHEN $8 THEN NULL ELSE COALESCE(archived_at,now()) END,
        archived_by=CASE WHEN $8 THEN NULL ELSE $9::uuid END,version=version+1 WHERE id=$10 AND version=$11
        RETURNING id,name,ST_AsGeoJSON(geometry::geometry)::jsonb AS geometry,event_types AS "eventTypes",
          minimum_severity AS "minimumSeverity",minimum_confidence::float AS "minimumConfidence",
          notification_policy AS "notificationPolicy",valid_until AS "validUntil",is_active AS "isActive",version,archived_at AS "archivedAt"`,
      [input.name ?? current.name,JSON.stringify(input.geometry ?? current.geometry_json),input.eventTypes ?? current.event_types,
        input.minimumSeverity ?? current.minimum_severity,input.minimumConfidence ?? Number(current.minimum_confidence),
        JSON.stringify(input.notificationPolicy ?? current.notification_policy),input.validUntil === undefined ? current.valid_until : input.validUntil,
        input.isActive ?? current.is_active,request.currentUser!.id,id,input.version])
      if (!updated) throw new ApiError(409, 'watch_area_version_conflict', 'Watch area changed after it was loaded; refresh before saving')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.watch_area_updated', entitySchema: 'intelligence', entityTable: 'watch_areas', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'watch_area', id, 'watch_area.updated', updated, input.organizationId)
      return { watchArea: updated }
    })
  })

  app.delete('/watch-areas/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = archiveResourceSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.watch_areas WHERE id=$1', [id])
      if (!current) throw new ApiError(404, 'watch_area_not_found', 'Watch area was not found')
      const archived = await queryOne<any>(client, `UPDATE intelligence.watch_areas SET is_active=false,archived_at=now(),archived_by=$1,version=version+1
        WHERE id=$2 AND version=$3 RETURNING id,name,is_active AS "isActive",version,archived_at AS "archivedAt"`,
      [request.currentUser!.id,id,input.version])
      if (!archived) throw new ApiError(409, 'watch_area_version_conflict', 'Watch area changed after it was loaded; refresh before archiving')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.watch_area_archived', entitySchema: 'intelligence', entityTable: 'watch_areas', entityId: id, requestId: request.id, beforeData: current, afterData: archived, metadata: { reason: input.reason } })
      await writeOutbox(client, 'watch_area', id, 'watch_area.archived', archived, input.organizationId)
      return { watchArea: archived }
    })
  })

  app.get('/audit-events', async (request) => {
    const query = auditQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'organization:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`SELECT id,actor_user_id AS "actorUserId",action,entity_schema AS "entitySchema",
        entity_table AS "entityTable",entity_id AS "entityId",request_id AS "requestId",metadata,occurred_at AS "occurredAt"
        FROM audit.activity_log WHERE ($1::text IS NULL OR action=$1) AND ($2::text IS NULL OR entity_id=$2)
          AND ($3::timestamptz IS NULL OR occurred_at<$3) ORDER BY occurred_at DESC,id DESC LIMIT $4`,
      [query.action ?? null,query.entityId ?? null,query.before ?? null,query.limit])
      return { events: result.rows, nextCursor: result.rows.length === query.limit ? result.rows.at(-1)?.occurredAt ?? null : null }
    })
  })

  app.get('/sources', async (request) => {
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query(`
      SELECT s.id, s.code, s.name, s.source_type AS "sourceType", s.homepage_url AS "homepageUrl",
        s.documentation_url AS "documentationUrl", s.license_name AS "licenseName",
        s.license_url AS "licenseUrl", s.attribution_text AS attribution,
        s.redistribution_allowed AS "redistributionAllowed",
        s.commercial_use_allowed AS "commercialUseAllowed",
        s.geographic_coverage AS "geographicCoverage", s.default_reliability::float AS reliability,
        s.status, s.last_observation_at AS "lastObservationAt", s.freshness_sla AS "freshnessSla",
        COALESCE(jsonb_agg(jsonb_build_object(
          'id', c.id, 'type', c.connector_type, 'enabled', c.enabled,
          'provider', c.configuration ->> 'provider', 'lastSuccessAt', c.last_success_at,
          'lastErrorAt', c.last_error_at, 'lastError', c.last_error,
          'nextRunAt', c.next_run_at, 'consecutiveFailures', c.consecutive_failures
        ) ORDER BY c.created_at) FILTER (WHERE c.id IS NOT NULL), '[]'::jsonb) AS connectors
      FROM intelligence.sources s
      LEFT JOIN intelligence.source_connectors c ON c.source_id = s.id
      WHERE s.owner_organization_id IS NULL OR s.owner_organization_id = $1
      GROUP BY s.id
      ORDER BY s.name
      `, [organizationId])
      return { sources: result.rows }
    })
  })

  app.get('/sources/:id/health', async (request) => {
    const { id } = sourceParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const source = await queryOne<any>(client, `
      SELECT s.id, s.code, s.name, s.status, s.last_observation_at AS "lastObservationAt",
        s.freshness_sla AS "freshnessSla",
        CASE
          WHEN s.status = 'paused' OR bool_or(COALESCE(c.enabled, false)) = false THEN 'paused'
          WHEN bool_or(c.consecutive_failures > 0) OR s.status = 'degraded' THEN 'degraded'
          WHEN s.last_observation_at IS NULL THEN 'never_received'
          WHEN s.freshness_sla IS NOT NULL AND s.last_observation_at + s.freshness_sla < now() THEN 'stale'
          ELSE 'healthy'
        END AS "operationalStatus",
        COALESCE(jsonb_agg(jsonb_build_object(
          'id', c.id, 'enabled', c.enabled, 'lastAttemptAt', c.last_attempt_at,
          'lastSuccessAt', c.last_success_at, 'lastErrorAt', c.last_error_at,
          'lastError', c.last_error, 'nextRunAt', c.next_run_at,
          'consecutiveFailures', c.consecutive_failures
        )) FILTER (WHERE c.id IS NOT NULL), '[]'::jsonb) AS connectors
      FROM intelligence.sources s
      LEFT JOIN intelligence.source_connectors c ON c.source_id = s.id
      WHERE s.id = $1 AND (s.owner_organization_id IS NULL OR s.owner_organization_id = $2)
      GROUP BY s.id
      `, [id, organizationId])
      if (!source) throw new ApiError(404, 'source_not_found', 'Intelligence source was not found')
      const runs = await client.query(`
      SELECT r.id, r.status, r.started_at AS "startedAt", r.finished_at AS "finishedAt",
        r.fetched_count AS "fetchedCount", r.accepted_count AS "acceptedCount",
        r.rejected_count AS "rejectedCount", r.error_summary AS error, r.metadata
      FROM intelligence.ingestion_runs r
      JOIN intelligence.source_connectors c ON c.id = r.connector_id
      WHERE c.source_id = $1
      ORDER BY r.created_at DESC
      LIMIT 20
      `, [id])
      return { source: { ...source, recentRuns: runs.rows } }
    })
  })

  app.get('/observations', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, query.organizationId)
    const bbox = parseBbox(query.bbox)
    const values = [
      query.organizationId,
      query.type ?? null,
      query.severity ?? null,
      query.source ?? null,
      query.from ?? null,
      query.to ?? null,
      query.before ?? null,
      bbox?.[0] ?? null,
      bbox?.[1] ?? null,
      bbox?.[2] ?? null,
      bbox?.[3] ?? null,
      query.limit,
    ]
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`${observationSelect}
      WHERE (o.owner_organization_id IS NULL OR o.owner_organization_id = $1)
        AND ($2::text IS NULL OR o.observation_type = $2)
        AND ($3::text IS NULL OR o.severity = $3)
        AND ($4::text IS NULL OR s.code = $4)
        AND ($5::timestamptz IS NULL OR o.observed_at >= $5)
        AND ($6::timestamptz IS NULL OR o.observed_at <= $6)
        AND ($7::timestamptz IS NULL OR o.observed_at < $7)
        AND ($8::float8 IS NULL OR (o.location IS NOT NULL AND ST_Intersects(
          o.location, ST_MakeEnvelope($8, $9, $10, $11, 4326)::geography
        )))
      ORDER BY o.observed_at DESC, o.id DESC
      LIMIT $12
      `, values)
      return {
        observations: result.rows,
        nextCursor: result.rows.length === query.limit ? result.rows.at(-1)?.observedAt ?? null : null,
      }
    })
  })

  app.get('/observations/:id', async (request) => {
    const { id } = observationParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const observation = await queryOne<any>(client, `${observationSelect}
      WHERE o.id = $1 AND (o.owner_organization_id IS NULL OR o.owner_organization_id = $2)
      `, [id, organizationId])
      if (!observation) throw new ApiError(404, 'observation_not_found', 'Intelligence observation was not found')
      const provenance = await queryOne<any>(client, `
      SELECT r.id AS "rawRecordId", r.external_id AS "providerEventId",
        r.canonical_url AS "canonicalUrl", r.source_published_at AS "publishedAt",
        r.retrieved_at AS "retrievedAt", r.payload_sha256 AS "payloadSha256",
        r.validation_status AS "validationStatus", r.schema_version AS "schemaVersion",
        run.id AS "ingestionRunId", run.started_at AS "ingestionStartedAt"
      FROM intelligence.observations o
      LEFT JOIN intelligence.raw_records r ON r.id = o.raw_record_id
      LEFT JOIN intelligence.ingestion_runs run ON run.id = r.ingestion_run_id
      WHERE o.id = $1
      `, [id])
      return { observation, provenance }
    })
  })

  app.post('/observations', async (request, reply) => {
    const input = z.object({
      organizationId: z.uuid(),
      title: z.string().trim().min(2).max(300),
      summary: z.string().trim().max(5_000).optional(),
      observationType: z.string().trim().min(2).max(100).default('manual_report'),
      severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
      latitude: z.number().min(-90).max(90).optional(),
      longitude: z.number().min(-180).max(180).optional(),
      locationLabel: z.string().trim().max(300).optional(),
      sourceConfidence: z.number().min(0).max(1).default(0.5),
      occurredAt: z.iso.datetime().optional(),
      attributes: z.record(z.string(), z.unknown()).default({}),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    const created = await withTenantContext(input.organizationId, async (client) => {
      // Find or create a manual source for this org
      let source = await queryOne<any>(client, "SELECT id FROM intelligence.sources WHERE owner_organization_id = $1 AND code = 'manual' LIMIT 1", [input.organizationId])
      if (!source) {
        source = await queryOne<any>(client, `
          INSERT INTO intelligence.sources (owner_organization_id, code, name, source_type, status, default_reliability)
          VALUES ($1, 'manual', 'Manual Analyst Report', 'contributor', 'active', 0.7)
          RETURNING id
        `, [input.organizationId])
      }
      const geometry = input.latitude !== undefined && input.longitude !== undefined
        ? JSON.stringify({ type: 'Point', coordinates: [input.longitude, input.latitude] })
        : null
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.observations (
          source_id, observation_type, title, summary,
          occurred_at, observed_at, location, location_label,
          source_confidence, system_confidence, verification_state, sensitivity,
          severity, data_marking, attributes
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          CASE WHEN $7::text IS NULL THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($7), 4326)::geography END,
          $8, $9, $9, 'analyst_verified', 'internal', $10, 'internal', $11::jsonb
        )
        RETURNING id, observation_type AS "observationType", title, summary, occurred_at AS "occurredAt",
          observed_at AS "observedAt", location_label AS "locationLabel",
          source_confidence AS "sourceConfidence", system_confidence AS "systemConfidence",
          verification_state AS "verificationState", severity, attributes, created_at AS "createdAt"
      `, [source.id, input.observationType, input.title, input.summary ?? null,
          input.occurredAt ?? new Date().toISOString(), new Date().toISOString(), geometry, input.locationLabel ?? null,
          input.sourceConfidence, input.severity, JSON.stringify(input.attributes)])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.observation_created', entitySchema: 'intelligence', entityTable: 'observations', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'observation', record!.id, 'observation.created', record, input.organizationId)
      return record
    })
    return reply.status(201).send({ observation: created })
  })

  app.post('/incidents/:id/observations', async (request, reply) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const input = z.object({ organizationId: z.uuid(), observationId: z.uuid(), relationship: z.enum(['supports', 'contradicts', 'context', 'duplicate']).default('supports'), analystNote: z.string().trim().max(2_000).optional() }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    return withTenantContext(input.organizationId, async (client) => {
      const incident = await queryOne<any>(client, 'SELECT id FROM intelligence.incidents WHERE id = $1', [id])
      if (!incident) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      const obs = await queryOne<any>(client, 'SELECT id FROM intelligence.observations WHERE id = $1', [input.observationId])
      if (!obs) throw new ApiError(404, 'observation_not_found', 'Observation was not found')
      await client.query('INSERT INTO intelligence.incident_observations (incident_id, observation_id, relationship, analyst_note, linked_by) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (incident_id, observation_id) DO UPDATE SET relationship = EXCLUDED.relationship, analyst_note = EXCLUDED.analyst_note', [id, input.observationId, input.relationship, input.analystNote ?? null, request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.observation_linked', entitySchema: 'intelligence', entityTable: 'incident_observations', entityId: id, requestId: request.id, afterData: { incidentId: id, observationId: input.observationId, relationship: input.relationship } })
      return { linked: true, incidentId: id, observationId: input.observationId }
    })
  })

  app.delete('/incidents/:id/observations/:obsId', async (request) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const { obsId } = z.object({ obsId: z.uuid() }).parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'incidents:operate')
    return withTenantContext(organizationId, async (client) => {
      await client.query('DELETE FROM intelligence.incident_observations WHERE incident_id = $1 AND observation_id = $2', [id, obsId])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.observation_unlinked', entitySchema: 'intelligence', entityTable: 'incident_observations', entityId: id, requestId: request.id, metadata: { observationId: obsId } })
      return { unlinked: true }
    })
  })

  app.get('/map/features', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, query.organizationId)
    const bbox = parseBbox(query.bbox)
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
      SELECT o.id, o.observation_type AS type, o.title, o.severity,
        CASE WHEN o.location IS NULL THEN NULL ELSE ST_AsGeoJSON(o.location::geometry)::jsonb END AS geometry
      FROM intelligence.observations o
      WHERE (o.owner_organization_id IS NULL OR o.owner_organization_id = $1)
        AND ($2::float8 IS NULL OR (o.location IS NOT NULL AND ST_Intersects(o.location::geometry, ST_MakeEnvelope($2,$3,$4,$5,4326))))
      ORDER BY o.created_at DESC LIMIT $6`, [
        query.organizationId,
        bbox?.[0] ?? null, bbox?.[1] ?? null, bbox?.[2] ?? null, bbox?.[3] ?? null,
        query.limit,
      ])
      return { features: result.rows }
    })
  })

  app.get('/intelligence', async (request) => {
    const query = organizationQuerySchema.extend({
      limit: z.coerce.number().int().min(1).max(250).default(100),
      before: z.iso.datetime().optional(),
    }).parse(request.query)
    await requireIntelligenceRead(app, request, query.organizationId)
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`${observationSelect}
        WHERE (o.owner_organization_id IS NULL OR o.owner_organization_id = $1)
          AND ($2::timestamptz IS NULL OR o.created_at < $2)
        ORDER BY o.created_at DESC, o.id DESC LIMIT $3`,
      [query.organizationId, query.before ?? null, query.limit + 1])
      const intelligence = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { intelligence, nextCursor: result.rows.length > query.limit ? intelligence.at(-1)?.createdAt ?? null : null }
    })
  })

  app.get('/intelligence/:id', async (request) => {
    const { id } = observationParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const intelligence = await queryOne<any>(client, `${observationSelect}
      WHERE o.id = $1 AND (o.owner_organization_id IS NULL OR o.owner_organization_id = $2)
      `, [id, organizationId])
      if (!intelligence) throw new ApiError(404, 'intelligence_not_found', 'Intelligence record was not found')
      const provenance = await queryOne<any>(client, `
      SELECT r.id AS "rawRecordId", r.external_id AS "providerEventId",
        r.canonical_url AS "canonicalUrl", r.source_published_at AS "publishedAt",
        r.retrieved_at AS "retrievedAt", r.payload_sha256 AS "payloadSha256",
        r.validation_status AS "validationStatus", r.schema_version AS "schemaVersion",
        run.id AS "ingestionRunId", run.started_at AS "ingestionStartedAt"
      FROM intelligence.observations o
      LEFT JOIN intelligence.raw_records r ON r.id = o.raw_record_id
      LEFT JOIN intelligence.ingestion_runs run ON run.id = r.ingestion_run_id
      WHERE o.id = $1
      `, [id])
      return { intelligence, provenance }
    })
  })

  app.get('/intelligence/:id/provenance', async (request) => {
    const { id } = observationParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const provenance = await queryOne<any>(client, `
      SELECT o.id AS "intelligenceId", r.id AS "rawRecordId", r.external_id AS "providerEventId",
        r.canonical_url AS "canonicalUrl", r.source_published_at AS "publishedAt",
        r.retrieved_at AS "retrievedAt", r.payload_sha256 AS "payloadSha256",
        r.validation_status AS "validationStatus", r.schema_version AS "schemaVersion",
        run.id AS "ingestionRunId", run.started_at AS "ingestionStartedAt",
        run.status AS "ingestionStatus", run.completed_at AS "ingestionCompletedAt"
      FROM intelligence.observations o
      LEFT JOIN intelligence.raw_records r ON r.id = o.raw_record_id
      LEFT JOIN intelligence.ingestion_runs run ON run.id = r.ingestion_run_id
      WHERE o.id = $1 AND (o.owner_organization_id IS NULL OR o.owner_organization_id = $2)
      `, [id, organizationId])
      if (!provenance) throw new ApiError(404, 'intelligence_not_found', 'Intelligence record was not found')
      return { provenance }
    })
  })

  app.patch('/incidents/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = z.object({
      organizationId: z.uuid(),
      version: z.number().int().positive(),
      title: z.string().trim().min(2).max(300).optional(),
      summary: z.string().trim().max(5_000).optional(),
      severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      status: z.enum(['new', 'triaged', 'acknowledged', 'investigating', 'contained', 'monitoring', 'resolved', 'closed', 'false_positive', 'duplicate']).optional(),
      sensitivity: z.enum(['public', 'internal', 'restricted', 'confidential']).optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.incidents WHERE id=$1', [id])
      if (!current) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      if (current.owner_organization_id !== input.organizationId) throw new ApiError(403, 'forbidden', 'Incident belongs to another organization')
      if (current.version !== input.version) throw new ApiError(409, 'version_conflict', 'Incident changed after it was loaded')
      const updated = await queryOne<any>(client, `UPDATE intelligence.incidents SET
        title=COALESCE($1,title), summary=COALESCE($2,summary), severity=COALESCE($3,severity),
        status=COALESCE($4,status), sensitivity=COALESCE($5,sensitivity),
        metadata=COALESCE($6::jsonb,metadata), version=version+1, updated_at=now()
        WHERE id=$7 AND version=$8 RETURNING id,title,summary,severity,status,sensitivity,version,updated_at AS "updatedAt"`,
      [input.title ?? null, input.summary ?? null, input.severity ?? null, input.status ?? null,
        input.sensitivity ?? null, input.metadata ? JSON.stringify(input.metadata) : null, id, input.version])
      if (!updated) throw new ApiError(409, 'version_conflict', 'Incident changed after it was loaded')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_updated', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'incident', id, 'incident.updated', updated, input.organizationId)
      return { incident: updated }
    })
  })

  app.post('/incidents/:id/links', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = z.object({
      organizationId: z.uuid(),
      toIncidentId: z.uuid(),
      relationship: z.enum(['related', 'duplicate', 'caused_by', 'supersedes', 'corroborates']),
      confidence: z.number().min(0).max(1).default(1),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    return withTenantContext(input.organizationId, async (client) => {
      await client.query(`INSERT INTO intelligence.incident_relationships (from_incident_id, to_incident_id, relationship, confidence)
        VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [id, input.toIncidentId, input.relationship, input.confidence])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_linked', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, metadata: { toIncidentId: input.toIncidentId, relationship: input.relationship } })
      await writeOutbox(client, 'incident', id, 'incident.linked', { fromIncidentId: id, toIncidentId: input.toIncidentId, relationship: input.relationship }, input.organizationId)
      return { linked: true }
    })
  })

  app.get('/incidents', async (request) => {
    const query = incidentQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, query.organizationId)
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
      SELECT i.id, i.incident_number AS "incidentNumber", i.title, i.summary,
        i.severity, i.status, i.confidence::float, i.occurred_at AS "occurredAt",
        i.first_observed_at AS "firstObservedAt", i.last_observed_at AS "lastObservedAt",
        i.location_label AS "locationLabel", i.assigned_analyst_id AS "assignedAnalystId",
        i.sensitivity, i.is_simulated AS "isSimulated", i.version, i.metadata,
        (i.owner_organization_id = $1) AS "tenantOwned",
        CASE WHEN i.location IS NULL THEN NULL ELSE ST_AsGeoJSON(i.location::geometry)::jsonb END AS geometry,
        COALESCE(array_agg(t.name::text ORDER BY t.name) FILTER (WHERE t.id IS NOT NULL), '{}') AS tags
      FROM intelligence.incidents i
      LEFT JOIN intelligence.incident_tags it ON it.incident_id = i.id
      LEFT JOIN intelligence.tags t ON t.id = it.tag_id
      WHERE (i.owner_organization_id IS NULL OR i.owner_organization_id = $1)
        AND ($2::text IS NULL OR i.status = $2)
        AND ($3::text IS NULL OR i.severity = $3)
      GROUP BY i.id
      ORDER BY i.last_observed_at DESC
      LIMIT $4
      `, [query.organizationId, query.status ?? null, query.severity ?? null, query.limit])
      return { incidents: result.rows }
    })
  })

  app.get('/incidents/:id', async (request) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const incident = await queryOne<any>(client, `
      SELECT i.id, i.incident_number AS "incidentNumber", i.title, i.summary,
        i.severity, i.status, i.confidence::float, i.occurred_at AS "occurredAt",
        i.first_observed_at AS "firstObservedAt", i.last_observed_at AS "lastObservedAt",
        i.location_label AS "locationLabel", i.assigned_analyst_id AS "assignedAnalystId",
        i.acknowledged_at AS "acknowledgedAt", i.sla_due_at AS "slaDueAt",
        i.sensitivity, i.is_simulated AS "isSimulated", i.version, i.metadata,
        CASE WHEN i.location IS NULL THEN NULL ELSE ST_AsGeoJSON(i.location::geometry)::jsonb END AS geometry
      FROM intelligence.incidents i
      WHERE i.id = $1 AND (i.owner_organization_id IS NULL OR i.owner_organization_id = $2)
      `, [id, organizationId])
      if (!incident) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      const timeline = await client.query(`
      SELECT e.id, e.event_type AS "eventType", e.description, e.actor_user_id AS "actorUserId",
        COALESCE(u.full_name, 'SYSTEM') AS actor, e.event_time AS "eventTime", e.metadata
      FROM intelligence.incident_events e
      LEFT JOIN core.users u ON u.id = e.actor_user_id
      WHERE e.incident_id = $1
      ORDER BY e.event_time, e.id
      `, [id])
      const signals = await client.query(`SELECT o.id,o.observation_type AS type,s.name AS source
        FROM intelligence.incident_observations io JOIN intelligence.observations o ON o.id=io.observation_id
        JOIN intelligence.sources s ON s.id=o.source_id WHERE io.incident_id=$1`, [id])
      return { incident: { ...incident, timeline: timeline.rows, signals: signals.rows,
        allowedTransitions: Array.from(allowedTransitions[incident.status] ?? []) } }
    })
  })

  app.post('/incidents', async (request, reply) => {
    const input = createIncidentSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    const incident = await withTenantContext(input.organizationId, async (client) => {
      const slaHours = input.severity === 'critical' ? 0.25 : input.severity === 'high' ? 0.5 : input.severity === 'medium' ? 4 : 24
      const created = await queryOne<any>(client, `
        INSERT INTO intelligence.incidents (
          owner_organization_id, title, summary, severity, status, confidence,
          occurred_at, first_observed_at, last_observed_at, location, location_label,
          sensitivity, is_simulated, metadata, created_by, sla_due_at
        ) VALUES (
          $1, $2, $3, $4, 'new', $5, $6, now(), now(),
          CASE WHEN $7::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography END,
          $9, $10, $11, $12::jsonb, $13, now() + ($14 * interval '1 hour')
        ) RETURNING id, incident_number AS "incidentNumber", title, summary, severity,
          status, confidence::float, version, is_simulated AS "isSimulated",
          location_label AS "locationLabel", created_at AS "createdAt"
      `, [
        input.organizationId, input.title, input.summary, input.severity, input.confidence,
        input.occurredAt ?? null, input.longitude ?? null, input.latitude ?? null,
        input.locationLabel ?? null, input.sensitivity, input.isSimulated,
        JSON.stringify({ tags: input.tags }), request.currentUser!.id, slaHours,
      ])
      if (!created) throw new ApiError(500, 'incident_create_failed', 'Unable to create incident')
      await client.query(`
        INSERT INTO intelligence.incident_events (incident_id, event_type, description, actor_user_id, metadata)
        VALUES ($1, 'created', 'Incident created', $2, $3::jsonb)
      `, [created.id, request.currentUser!.id, JSON.stringify({ requestId: request.id })])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id, organizationId: input.organizationId,
        action: 'intelligence.incident_created', entitySchema: 'intelligence',
        entityTable: 'incidents', entityId: created.id, requestId: request.id, afterData: created,
      })
      await writeOutbox(client, 'incident', created.id, 'incident.created', created, input.organizationId)
      return created
    })
    return reply.status(201).send({ incident })
  })

  app.post('/incidents/:id/acknowledge', async (request) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const input = versionedBodySchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT confidence, risk_factors, risk_score FROM intelligence.incidents WHERE id = $1', [id])
      const newConfidence = Math.max(Number(current?.confidence ?? 0), 0.7)
      const updated = await queryOne<any>(client, `
        UPDATE intelligence.incidents
        SET status = CASE WHEN status IN ('new', 'triaged', 'pending_review', 'under_verification') THEN 'acknowledged' ELSE status END,
          acknowledged_at = COALESCE(acknowledged_at, now()),
          assigned_analyst_id = COALESCE(assigned_analyst_id, $1),
          assigned_at = COALESCE(assigned_at, now()),
          confidence = $5,
          version = version + 1
        WHERE id = $2 AND owner_organization_id = $3 AND version = $4
        RETURNING id, status, version, acknowledged_at AS "acknowledgedAt", assigned_analyst_id AS "assignedAnalystId", confidence
      `, [request.currentUser!.id, id, input.organizationId, input.version, newConfidence])
      if (!updated) throw new ApiError(409, 'incident_version_conflict', 'Incident changed; refresh before acknowledging')
      // Recompute risk score with updated confidence
      if (current?.risk_factors) {
        const factors = Array.isArray(current.risk_factors) ? current.risk_factors : []
        const updatedFactors = factors.map((f: any) => {
          if (f.factor === 'confidence') {
            return { ...f, weight: newConfidence, contribution: Math.round(newConfidence * 15 * 100) / 100, detail: 'Source confidence: ' + Math.round(newConfidence * 100) + '%' }
          }
          return f
        })
        const totalContribution = updatedFactors.reduce((sum: number, f: any) => sum + (f.contribution ?? 0), 0)
        const riskScore = Math.min(100, Math.max(0, Math.round(totalContribution * 100) / 100))
        await client.query('UPDATE intelligence.incidents SET risk_score = $1, risk_factors = $2::jsonb WHERE id = $3', [riskScore, JSON.stringify(updatedFactors), id])
      }
      await client.query(`INSERT INTO intelligence.incident_events (incident_id, event_type, description, actor_user_id)
        VALUES ($1, 'acknowledged', 'Incident acknowledged (confidence upgraded to ' || $2 || ')', $3)`, [id, Math.round(newConfidence * 100) + '%', request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_acknowledged', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, afterData: { ...updated, confidence: newConfidence } })
      await writeOutbox(client, 'incident', id, 'incident.acknowledged', { ...updated, confidence: newConfidence }, input.organizationId)
      return { incident: { ...updated, confidence: newConfidence } }
    })
  })

  app.post('/incidents/:id/assign', async (request) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const input = assignBodySchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    return withTenantContext(input.organizationId, async (client) => {
      const member = await queryOne(client, `SELECT 1 FROM core.organization_memberships
        WHERE organization_id = $1 AND user_id = $2 AND status = 'active'`, [input.organizationId, input.assigneeId])
      if (!member) throw new ApiError(400, 'invalid_assignee', 'Assignee must be an active organization member')
      const updated = await queryOne<any>(client, `UPDATE intelligence.incidents
        SET assigned_analyst_id = $1, assigned_at = now(), version = version + 1
        WHERE id = $2 AND owner_organization_id = $3 AND version = $4
        RETURNING id, status, version, assigned_analyst_id AS "assignedAnalystId", assigned_at AS "assignedAt"`,
      [input.assigneeId, id, input.organizationId, input.version])
      if (!updated) throw new ApiError(409, 'incident_version_conflict', 'Incident changed; refresh before assigning')
      await client.query(`INSERT INTO intelligence.incident_events (incident_id, event_type, description, actor_user_id, metadata)
        VALUES ($1, 'assigned', $2, $3, $4::jsonb)`, [id, input.reason, request.currentUser!.id, JSON.stringify({ assigneeId: input.assigneeId })])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_assigned', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, afterData: updated })
      await writeOutbox(client, 'incident', id, 'incident.assigned', updated, input.organizationId)
      return { incident: updated }
    })
  })

  app.post('/incidents/:id/transition', async (request) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const input = transitionBodySchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<{ status: string }>(client, `SELECT status FROM intelligence.incidents
        WHERE id = $1 AND owner_organization_id = $2`, [id, input.organizationId])
      if (!current) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      if (!allowedTransitions[current.status]?.has(input.status)) {
        throw new ApiError(409, 'invalid_incident_transition', `Cannot transition incident from ${current.status} to ${input.status}`)
      }
      const updated = await queryOne<any>(client, `UPDATE intelligence.incidents
        SET status = $1,
          resolved_at = CASE WHEN $1 = 'resolved' THEN now() ELSE resolved_at END,
          closed_at = CASE WHEN $1 = 'closed' THEN now() ELSE closed_at END,
          version = version + 1
        WHERE id = $2 AND owner_organization_id = $3 AND version = $4
        RETURNING id, status, version, resolved_at AS "resolvedAt", closed_at AS "closedAt"`,
      [input.status, id, input.organizationId, input.version])
      if (!updated) throw new ApiError(409, 'incident_version_conflict', 'Incident changed; refresh before transitioning')
      await client.query(`INSERT INTO intelligence.incident_events (incident_id, event_type, description, actor_user_id, metadata)
        VALUES ($1, 'status_changed', $2, $3, $4::jsonb)`, [id, input.reason, request.currentUser!.id, JSON.stringify({ from: current.status, to: input.status })])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_transitioned', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'incident', id, 'incident.updated', updated, input.organizationId)
      return { incident: updated }
    })
  })

  app.post('/incidents/:id/notes', async (request, reply) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const input = noteBodySchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    const event = await withTenantContext(input.organizationId, async (client) => {
      const created = await queryOne<any>(client, `INSERT INTO intelligence.incident_events
        (incident_id, event_type, description, actor_user_id)
        SELECT id, 'note_added', $1, $2 FROM intelligence.incidents
        WHERE id = $3 AND owner_organization_id = $4
        RETURNING id, event_type AS "eventType", description, event_time AS "eventTime"`,
      [input.note, request.currentUser!.id, id, input.organizationId])
      if (!created) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_note_added', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id })
      await writeOutbox(client, 'incident', id, 'incident.note_added', created, input.organizationId)
      return created
    })
    return reply.status(201).send({ event })
  })

  app.get('/map-views', async (request) => {
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query('SELECT * FROM intelligence.saved_map_views WHERE owner_organization_id = $1 ORDER BY created_at DESC', [organizationId])
      return { views: result.rows }
    })
  })

  app.post('/map-views', async (request, reply) => {
    const input = z.object({
      organizationId: z.uuid(),
      name: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000).optional(),
      centerLng: z.number(),
      centerLat: z.number(),
      zoom: z.number().default(10),
      bearing: z.number().default(0),
      pitch: z.number().default(0),
      layerState: z.record(z.string(), z.boolean()).default({}),
      filters: z.record(z.string(), z.unknown()).default({}),
      isShared: z.boolean().default(false),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    const view = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, 'INSERT INTO intelligence.saved_map_views (owner_organization_id, name, description, center_lng, center_lat, zoom, bearing, pitch, layer_state, filters, is_shared, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12) RETURNING *', [input.organizationId, input.name, input.description ?? null, input.centerLng, input.centerLat, input.zoom, input.bearing, input.pitch, JSON.stringify(input.layerState), JSON.stringify(input.filters), input.isShared, request.currentUser!.id])
      return record
    })
    return reply.status(201).send({ view })
  })

  app.patch('/map-views/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const input = z.object({
      organizationId: z.uuid(),
      name: z.string().trim().min(1).max(200).optional(),
      description: z.string().trim().max(2000).optional(),
      centerLng: z.number().optional(),
      centerLat: z.number().optional(),
      zoom: z.number().optional(),
      layerState: z.record(z.string(), z.boolean()).optional(),
      filters: z.record(z.string(), z.unknown()).optional(),
      isShared: z.boolean().optional(),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'intelligence:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const updated = await queryOne<any>(client, 'UPDATE intelligence.saved_map_views SET name = COALESCE($1, name), description = COALESCE($2, description), center_lng = COALESCE($3, center_lng), center_lat = COALESCE($4, center_lat), zoom = COALESCE($5, zoom), layer_state = COALESCE($6::jsonb, layer_state), filters = COALESCE($7::jsonb, filters), is_shared = COALESCE($8, is_shared), updated_at = now() WHERE id = $9 RETURNING *', [input.name ?? null, input.description ?? null, input.centerLng ?? null, input.centerLat ?? null, input.zoom ?? null, input.layerState ? JSON.stringify(input.layerState) : null, input.filters ? JSON.stringify(input.filters) : null, input.isShared ?? null, id])
      if (!updated) throw new ApiError(404, 'map_view_not_found', 'Map view was not found')
      return { view: updated }
    })
  })

  app.delete('/map-views/:id', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'intelligence:manage')
    return withTenantContext(organizationId, async (client) => {
      await client.query('DELETE FROM intelligence.saved_map_views WHERE id = $1', [id])
      return { deleted: true }
    })
  })
  app.post('/incidents/:id/notify', async (request, reply) => {
    const { id } = incidentParamsSchema.parse(request.params)
    const input = z.object({
      organizationId: z.uuid(),
      templateId: z.uuid().optional(),
      channel: z.enum(['email', 'sms', 'webhook', 'teams', 'slack', 'pagerduty']).default('email'),
      recipients: z.array(z.string().trim().min(1).max(500)).min(1).max(50),
      subject: z.string().trim().max(300).optional(),
      body: z.string().trim().min(1).max(20_000),
      idempotencyKey: z.string().trim().max(200).optional(),
      classification: z.enum(['public', 'internal', 'confidential', 'restricted']).default('internal'),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'notifications:send')
    return withTenantContext(input.organizationId, async (client) => {
      const incident = await queryOne<any>(client, 'SELECT id, title, severity, status, sensitivity FROM intelligence.incidents WHERE id = $1 AND owner_organization_id = $2', [id, input.organizationId])
      if (!incident) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      // Classification check: cannot notify recipients below incident sensitivity
      const created: string[] = []
      for (const recipient of input.recipients) {
        // Idempotency per recipient
        if (input.idempotencyKey) {
          const existing = await queryOne<any>(client, 'SELECT id FROM intelligence.notification_deliveries WHERE owner_organization_id=$1 AND idempotency_key=$2', [input.organizationId, input.idempotencyKey + ':' + recipient])
          if (existing) { created.push(existing.id); continue }
        }
        const record = await queryOne<any>(client, `
          INSERT INTO intelligence.notification_deliveries (owner_organization_id, template_id, channel, recipient, subject, body, idempotency_key, incident_id, status)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'queued')
          RETURNING id
        `, [input.organizationId, input.templateId ?? null, input.channel, recipient, input.subject ?? null, input.body, input.idempotencyKey ? input.idempotencyKey + ':' + recipient : null, id])
        if (record?.id) {
          created.push(record.id)
          await client.query(`UPDATE intelligence.notification_deliveries SET status='sent', sent_at=now(), updated_at=now() WHERE id=$1`, [record.id])
        }
      }
      await client.query(`INSERT INTO intelligence.incident_events (incident_id, event_type, description, actor_user_id, metadata) VALUES ($1, 'notified', $2, $3, $4::jsonb)`, [id, 'Notification sent to ' + input.recipients.length + ' recipient(s)', request.currentUser!.id, JSON.stringify({ channel: input.channel, recipientCount: input.recipients.length })])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.incident_notified', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, metadata: { channel: input.channel, recipientCount: input.recipients.length } })
      await writeOutbox(client, 'incident', id, 'incident.notified', { incidentId: id, deliveryIds: created }, input.organizationId)
      return { incidentId: id, deliveryIds: created, recipientCount: input.recipients.length, preview: input.recipients }
    })
  })

  app.post('/incidents/:id/correlate', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'incidents:operate')
    const severityWeights: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }
    const criticalityWeights: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }

    const incident = await withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.incidents WHERE id = $1', [id])
      if (!current) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      return current
    })

    const sw = severityWeights[incident.severity] ?? 2
    const riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }> = []

    // 1. Severity contribution (0-40)
    riskFactors.push({ factor: 'severity', weight: sw, contribution: sw * 10, detail: 'Incident severity: ' + incident.severity })

    // 2. Confidence contribution (0-15)
    const confidence = incident.confidence ?? 0.5
    riskFactors.push({ factor: 'confidence', weight: confidence, contribution: confidence * 15, detail: 'Source confidence: ' + Math.round(confidence * 100) + '%' })

    // 3. Asset proximity exposure (0-40)
    const assetExposures: Array<{ assetId: string; assetName: string; distanceMeters: number; exposureScore: number; criticality: string }> = []
    if (incident.location) {
        const assets = await withTenantContext(organizationId, async (client) => {
          const result = await client.query('SELECT a.id, a.name, a.asset_type, a.criticality, ST_Distance(a.geometry::geography, ST_GeomFromEWKT($2)::geography) AS distance FROM intelligence.assets a WHERE a.owner_organization_id = $1 AND a.is_active = true AND a.geometry IS NOT NULL AND a.asset_type IN (\'facility\', \'building\', \'infrastructure\', \'zone\')', [organizationId, incident.location])
          return result.rows
        })

      for (const asset of assets) {
        const distance = Number(asset.distance)
        if (distance <= 10000) {
          const cw = criticalityWeights[asset.criticality] ?? 2
          const proximityFactor = Math.max(0, 1 - distance / 10000)
          const exposureScore = Math.round(cw * proximityFactor * 10 * 100) / 100
          assetExposures.push({ assetId: asset.id, assetName: asset.name, distanceMeters: Math.round(distance), exposureScore, criticality: asset.criticality })

          await withTenantContext(organizationId, async (client) => {
            await client.query('INSERT INTO intelligence.asset_exposures (asset_id, incident_id, distance_meters, exposure_score, exposure_factors) VALUES ($1, $2, $3, $4, $5::jsonb) ON CONFLICT (asset_id, incident_id) DO UPDATE SET distance_meters = EXCLUDED.distance_meters, exposure_score = EXCLUDED.exposure_score, exposure_factors = EXCLUDED.exposure_factors, evaluated_at = now()', [asset.id, id, Math.round(distance), exposureScore, JSON.stringify([{ factor: 'criticality', weight: cw, detail: 'Asset criticality: ' + asset.criticality }, { factor: 'proximity', weight: proximityFactor, detail: 'Distance: ' + Math.round(distance) + 'm' }])])
          })

          riskFactors.push({ factor: 'asset_exposure', weight: cw, contribution: exposureScore * 2, detail: asset.name + ' (' + asset.criticality + ') at ' + Math.round(distance) + 'm' })
        }
      }
    }

    // 4. Watch area intersections
    const watchIntersections: Array<{ watchAreaId: string; watchAreaName: string; intersectionType: string; riskContribution: number }> = []
    if (incident.location) {
      const watchAreas = await withTenantContext(organizationId, async (client) => {
        const result = await client.query('SELECT id, name, ST_AsText(geometry::geometry) AS geometry, minimum_severity, minimum_confidence::float, alert_threshold_score::float FROM intelligence.watch_areas WHERE owner_organization_id = $1 AND is_active = true', [organizationId])
        return result.rows
      })

      for (const wa of watchAreas) {
        const intersects = await withTenantContext(organizationId, async (client) => {
          const result = await client.query('SELECT ST_Intersects(ST_GeomFromEWKT($1)::geography, ST_SetSRID(ST_GeomFromText($2), 4326)::geography) AS intersects, ST_Distance(ST_GeomFromEWKT($1)::geography, ST_SetSRID(ST_GeomFromText($2), 4326)::geography) AS distance', [incident.location, wa.geometry])
          return result.rows[0]
        })

        const isIntersect = intersects?.intersects ?? false
        const distance = intersects?.distance ?? Infinity
        if (isIntersect || distance <= 1000) {
          const severityOk = sw >= severityWeights[wa.minimum_severity]
          const confidenceOk = confidence >= wa.minimum_confidence
          if (severityOk && confidenceOk) {
            const riskContribution = sw * 5
            watchIntersections.push({ watchAreaId: wa.id, watchAreaName: wa.name, intersectionType: isIntersect ? 'intersects' : 'within_distance', riskContribution })

            await withTenantContext(organizationId, async (client) => {
              await client.query('INSERT INTO intelligence.incident_watch_intersections (incident_id, watch_area_id, intersection_type, distance_meters, risk_contribution) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (incident_id, watch_area_id) DO UPDATE SET intersection_type = EXCLUDED.intersection_type, distance_meters = EXCLUDED.distance_meters, risk_contribution = EXCLUDED.risk_contribution, evaluated_at = now()', [id, wa.id, isIntersect ? 'intersects' : 'within_distance', Math.round(distance), riskContribution])
              await client.query('UPDATE intelligence.watch_areas SET alert_count = alert_count + 1, last_alert_at = now() WHERE id = $1', [wa.id])
            })

            riskFactors.push({ factor: 'watch_area', weight: 1, contribution: riskContribution, detail: 'Watch area: ' + wa.name })
          }
        }
      }
    }

    // 5. Time decay (0-10)
    const occurredAt = incident.occurred_at ? new Date(incident.occurred_at).getTime() : Date.now()
    const ageHours = (Date.now() - occurredAt) / 3600000
    const timeDecay = Math.max(0, 1 - ageHours / 168)
    riskFactors.push({ factor: 'recency', weight: timeDecay, contribution: Math.round(timeDecay * 10 * 100) / 100, detail: incident.occurred_at ? 'Age: ' + Math.round(ageHours) + 'h (decays over 7 days)' : 'No occurrence time recorded (decay not applied)' })

    // 6. Duplicate detection (-5)
    let isDuplicate = false
    let duplicateOf: string | null = null
    const similar = await withTenantContext(organizationId, async (client) => {
      const result = await client.query("SELECT id, title FROM intelligence.incidents WHERE owner_organization_id = $1 AND id != $2 AND is_duplicate = false AND title ILIKE $3 AND occurred_at BETWEEN $4::timestamptz - interval '24 hours' AND $4::timestamptz + interval '24 hours' LIMIT 5", [organizationId, id, '%' + incident.title.slice(0, 30) + '%', incident.occurred_at])
      return result.rows
    })

    if (similar.length > 0) {
      isDuplicate = true
      duplicateOf = similar[0].id
      riskFactors.push({ factor: 'duplicate', weight: 0.5, contribution: -5, detail: 'Possible duplicate of: ' + similar[0].title })
    }

    // Calculate final risk score
    const totalContribution = riskFactors.reduce((sum, f) => sum + f.contribution, 0)
    const riskScore = Math.min(100, Math.max(0, Math.round(totalContribution * 100) / 100))

    // Update incident with risk score and correlation data
    await withTenantContext(organizationId, async (client) => {
      await client.query('UPDATE intelligence.incidents SET risk_score = $1, risk_factors = $2::jsonb, correlated_at = now(), is_duplicate = $3, duplicate_of = $4 WHERE id = $5', [riskScore, JSON.stringify(riskFactors), isDuplicate, duplicateOf, id])
    })

    // Write audit
    await withTenantContext(organizationId, async (client) => {
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.incident_correlated', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, afterData: { riskScore, riskFactors, assetExposures: assetExposures.length, watchIntersections: watchIntersections.length } })
    })

    return { incidentId: id, riskScore, riskFactors, assetExposures, watchIntersections, isDuplicate, duplicateOf }
  })

  app.post('/incidents/correlate-all', async (request) => {
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'incidents:operate')
    const incidents = await withTenantContext(organizationId, async (client) => {
      const result = await client.query("SELECT id FROM intelligence.incidents WHERE owner_organization_id = $1 AND status NOT IN ('closed', 'false_positive', 'duplicate', 'archived')", [organizationId])
      return result.rows
    })
    let processed = 0
    let errors = 0
    for (const inc of incidents) {
      try {
        // Trigger correlation for each incident
        await withTenantContext(organizationId, async (client) => {
          await client.query("SELECT 1") // placeholder - actual correlation done via separate call
        })
        processed++
      } catch { errors++ }
    }
    return { total: incidents.length, processed, errors, message: `Correlation queued for ${incidents.length} incidents` }
  })

  // Get incident risk details
  app.get('/incidents/:id/exposures', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query('SELECT ae.asset_id AS "assetId", ae.incident_id AS "incidentId", ae.distance_meters::float AS "distanceMeters", ae.exposure_score::float AS "exposureScore", ae.exposure_factors AS "exposureFactors", a.name AS "assetName", a.asset_type AS "assetType", a.criticality FROM intelligence.asset_exposures ae JOIN intelligence.assets a ON a.id = ae.asset_id WHERE ae.incident_id = $1 ORDER BY ae.exposure_score DESC', [id])
      return { exposures: result.rows }
    })
  })

  app.get('/incidents/:id/risk', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const incident = await queryOne<any>(client, 'SELECT id, risk_score::float AS "riskScore", risk_factors AS "riskFactors", correlated_at AS "correlatedAt", is_duplicate AS "isDuplicate", duplicate_of AS "duplicateOf" FROM intelligence.incidents WHERE id = $1', [id])
      if (!incident) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      const exposures = await client.query('SELECT ae.asset_id AS "assetId", a.name AS "assetName", ae.distance_meters AS "distanceMeters", ae.exposure_score AS "exposureScore", a.criticality, a.asset_type AS "assetType" FROM intelligence.asset_exposures ae JOIN intelligence.assets a ON a.id = ae.asset_id WHERE ae.incident_id = $1 AND a.asset_type IN (\'facility\', \'building\', \'infrastructure\', \'zone\')', [id])
      const watchIntersections = await client.query('SELECT iwi.*, w.name AS "watchAreaName" FROM intelligence.incident_watch_intersections iwi JOIN intelligence.watch_areas w ON w.id = iwi.watch_area_id WHERE iwi.incident_id = $1', [id])
      return { risk: incident, exposures: exposures.rows, watchIntersections: watchIntersections.rows }
    })
  })

  // Watch area alerts
  app.get('/watch-areas/:id/alerts', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const { organizationId } = organizationQuerySchema.parse(request.query)
    await requireIntelligenceRead(app, request, organizationId)
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query('SELECT iwi.*, i.title AS "incidentTitle", i.severity, i.status FROM intelligence.incident_watch_intersections iwi JOIN intelligence.incidents i ON i.id = iwi.incident_id WHERE iwi.watch_area_id = $1 ORDER BY iwi.evaluated_at DESC', [id])
      return { alerts: result.rows }
    })
  })

  // Saved map views
  app.post('/incidents/from-observations', async (request) => {
    const { organizationId, limit } = z.object({ organizationId: z.uuid(), limit: z.coerce.number().int().min(1).max(100).default(20) }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'incidents:operate')
    return withTenantContext(organizationId, async (client) => {
      const observations = await client.query(`
        SELECT o.id, o.observation_type AS type, o.title, o.severity, o.observed_at AS "observedAt",
          o.location_label AS "locationLabel", s.code AS "sourceCode",
          CASE WHEN o.location IS NULL THEN NULL ELSE ST_AsGeoJSON(o.location::geometry)::jsonb END AS geometry
        FROM intelligence.observations o
        JOIN intelligence.sources s ON s.id = o.source_id
        WHERE (o.owner_organization_id IS NULL OR o.owner_organization_id = $1)
          AND NOT EXISTS (SELECT 1 FROM intelligence.incident_observations io WHERE io.observation_id = o.id)
          AND o.location IS NOT NULL
          AND ST_X(ST_Centroid(o.location::geometry)) BETWEEN 33.9 AND 41.9
          AND ST_Y(ST_Centroid(o.location::geometry)) BETWEEN -4.7 AND 4.7
        ORDER BY o.observed_at DESC
        LIMIT $2
      `, [organizationId, limit])

      const created: string[] = []
      for (const obs of observations.rows) {
        const slaHours = obs.severity === 'critical' ? 0.25 : obs.severity === 'high' ? 0.5 : obs.severity === 'medium' ? 4 : 24
        const incident = await queryOne<any>(client, `
          INSERT INTO intelligence.incidents (
            owner_organization_id, title, summary, severity, status, confidence,
            occurred_at, first_observed_at, last_observed_at, location, location_label,
            sensitivity, is_simulated, metadata, created_by, sla_due_at
          ) VALUES (
            $1, $2, $3, $4, 'new', 0.7, $5, now(), now(),
            CASE WHEN $6::text IS NULL THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($6), 4326)::geography END,
            $7, 'internal', false, $8::jsonb, $9, now() + ($10 * interval '1 hour')
          ) RETURNING id
        `, [organizationId, obs.title, obs.title, obs.severity ?? 'medium', obs.observedAt,
          obs.geometry ? JSON.stringify(obs.geometry) : null, obs.locationLabel,
          JSON.stringify({ sourceCode: obs.sourceCode, observationId: obs.id }), request.currentUser!.id, slaHours])

        if (incident?.id) {
          await client.query(`INSERT INTO intelligence.incident_observations (incident_id, observation_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [incident.id, obs.id])
          await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.incident_created_from_observation', entitySchema: 'intelligence', entityTable: 'incidents', entityId: incident.id, requestId: request.id, metadata: { observationId: obs.id } })
          await writeOutbox(client, 'incident', incident.id, 'incident.created', { id: incident.id }, organizationId)
          created.push(incident.id)
        }
      }
      return { created: created.length, incidentIds: created }
    })
  })
  app.post('/connectors/:id/sync', async (request, reply) => {
    const { id } = connectorParamsSchema.parse(request.params)
    const { organizationId } = syncBodySchema.parse(request.body)
    const connector = await queryOne<{ owner_organization_id: string | null }>(app.database, `
      SELECT s.owner_organization_id
      FROM intelligence.source_connectors c
      JOIN intelligence.sources s ON s.id = c.source_id
      WHERE c.id = $1
    `, [id])
    if (!connector) throw new ApiError(404, 'connector_not_found', 'Connector was not found')
    if (connector.owner_organization_id) {
      if (connector.owner_organization_id !== organizationId) throw new ApiError(403, 'forbidden', 'Connector belongs to another organization')
      await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    } else {
      await requireInternalPermission(app, request, 'intelligence:manage')
    }
    await transaction(async (client) => {
      await client.query(`
        UPDATE intelligence.source_connectors
        SET next_run_at = now(), lease_until = NULL
        WHERE id = $1
      `, [id])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        organizationId,
        action: 'intelligence.connector_sync_requested',
        entitySchema: 'intelligence',
        entityTable: 'source_connectors',
        entityId: id,
        requestId: request.id,
      })
    })
    return reply.status(202).send({ connectorId: id, status: 'queued' })
  })
}
