import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, withTenantContext } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'
import { rateLimit } from '../../redis.js'

// Satellite tile proxy (avoids CORS issues)
export async function satelliteProxy(app: FastifyInstance) {
  app.get('/satellite/tile/:z/:x/:y', async (request, reply) => {
    const { z: zParam, x, y } = z.object({ z: z.coerce.number(), x: z.coerce.number(), y: z.coerce.number() }).parse(request.params)
    const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zParam}/${y}/${x}`
    const response = await fetch(url)
    if (!response.ok) throw new ApiError(502, 'tile_fetch_failed', 'Failed to fetch satellite tile')
    const buffer = await response.arrayBuffer()
    reply.type('image/jpeg')
    return Buffer.from(buffer)
  })
}

export async function ingestionModule(app: FastifyInstance) {

const webhookIngestSchema = z.object({
  sourceId: z.uuid(),
  connectorId: z.uuid().optional(),
  organizationId: z.uuid(),
  idempotencyKey: z.string().trim().min(1).max(200).optional(),
  payload: z.unknown(),
  signature: z.string().optional(),
})

const connectorCreateSchema = z.object({
  organizationId: z.uuid(),
  sourceId: z.uuid(),
  connectorType: z.enum(['rest', 'websocket', 'rss', 'atom', 'csv', 'geojson', 'scraper', 'webhook', 'manual', 'cap', 'taxii', 'object_storage']),
  configuration: z.record(z.string(), z.unknown()).default({}),
  credentialsRef: z.string().trim().max(500).optional(),
  enabled: z.boolean().default(true),
})

const connectorPatchSchema = z.object({
  organizationId: z.uuid(),
  configuration: z.record(z.string(), z.unknown()).optional(),
  credentialsRef: z.string().trim().max(500).optional(),
  enabled: z.boolean().optional(),
  circuitState: z.enum(['closed', 'open', 'half_open']).optional(),
})

  // Geocoding proxy (avoids CORS issues with Nominatim)
  app.get('/geocode', async (request) => {
    const { q, country, near } = z.object({
      q: z.string().trim().min(3).max(200),
      country: z.string().trim().length(2).optional(),
      near: z.string().trim().optional(), // "lon,lat" to bias results
    }).parse(request.query)

    let url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=8&addressdetails=1`
    // Bias to Kenya by default
    url += `&countrycodes=${country ?? 'ke'}`
    // Bias to a specific area if provided
    if (near) {
      const [lon, lat] = near.split(',').map(Number)
      if (!isNaN(lon) && !isNaN(lat)) {
        url += `&viewbox=${lon - 0.5},${lat + 0.5},${lon + 0.5},${lat - 0.5}&bounded=0`
      }
    }

    const response = await fetch(url, { headers: { 'User-Agent': 'WatchGrid-CommandRoom/1.0', 'Accept': 'application/json' } })
    if (!response.ok) throw new ApiError(502, 'geocode_failed', 'Geocoding service unavailable')
    const results = await response.json()
    return { results: (results as any[]).map((r: any) => ({
      displayName: r.display_name,
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon),
      type: r.type,
      importance: r.importance,
      address: r.address,
    })) }
  })
  app.addHook('preHandler', authenticate)

  // Webhook ingestion endpoint
  app.post('/ingest/events', async (request, reply) => {
    const input = webhookIngestSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')

    // Rate limiting
    const rl = await rateLimit(`ingest:${input.organizationId}`, 60, 100)
    if (!rl.allowed) throw new ApiError(429, 'rate_limited', 'Ingestion rate limit exceeded')

    const payloadHash = (await import('node:crypto')).createHash('sha256').update(JSON.stringify(input.payload)).digest('hex')

    // Idempotency check
    if (input.idempotencyKey) {
      const existing = await queryOne<{ id: string }>(app.database, `
        SELECT id FROM intelligence.ingest_receipts WHERE idempotency_key = $1 AND source_id = $2
      `, [input.idempotencyKey, input.sourceId])
      if (existing) return reply.status(200).send({ receiptId: existing.id, status: 'duplicate' })
    }

    const receipt = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.ingest_receipts (source_id, connector_id, idempotency_key, payload_sha256, status, metadata)
        VALUES ($1, $2, $3, $4, 'received', $5::jsonb)
        RETURNING id
      `, [input.sourceId, input.connectorId ?? null, input.idempotencyKey ?? null, payloadHash, JSON.stringify({ receivedBy: request.currentUser!.id })])

      // Store raw record
      const rawRecord = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.raw_records (source_id, external_id, payload, payload_sha256, validation_status, response_headers, schema_version)
        VALUES ($1, $2, $3::jsonb, $4, 'pending', $5::jsonb, 'ingest-v1')
        ON CONFLICT (source_id, payload_sha256) DO NOTHING
        RETURNING id
      `, [input.sourceId, input.idempotencyKey ?? payloadHash.slice(0, 32), JSON.stringify(input.payload), payloadHash, JSON.stringify({})])

      if (rawRecord?.id) {
        await client.query(`UPDATE intelligence.ingest_receipts SET raw_record_id = $1, status = 'processing' WHERE id = $2`, [rawRecord.id, record!.id])
      }

      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.ingest_received', entitySchema: 'intelligence', entityTable: 'ingest_receipts', entityId: record!.id, requestId: request.id, metadata: { sourceId: input.sourceId, payloadHash } })
      await writeOutbox(client, 'ingest_receipt', record!.id, 'ingest.received', { receiptId: record!.id, sourceId: input.sourceId }, input.organizationId)

      return record
    })

    return reply.status(202).send({ receiptId: receipt!.id, status: 'received' })
  })

  // CAP XML ingestion
  app.post('/ingest/cap', async (request, reply) => {
    const input = z.object({
      organizationId: z.uuid(),
      sourceId: z.uuid(),
      payload: z.string(),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')
    const rl = await rateLimit(`ingest:${input.organizationId}`, 60, 50)
    if (!rl.allowed) throw new ApiError(429, 'rate_limited', 'Ingestion rate limit exceeded')

    const payloadHash = (await import('node:crypto')).createHash('sha256').update(input.payload).digest('hex')
    const receipt = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.ingest_receipts (source_id, payload_sha256, status, metadata)
        VALUES ($1, $2, 'received', $3::jsonb)
        RETURNING id
      `, [input.sourceId, payloadHash, JSON.stringify({ format: 'cap', receivedBy: request.currentUser!.id })])

      const rawRecord = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.raw_records (source_id, payload, payload_sha256, validation_status, schema_version)
        VALUES ($1, $2::jsonb, $3, 'pending', 'cap-1.2')
        ON CONFLICT (source_id, payload_sha256) DO NOTHING
        RETURNING id
      `, [input.sourceId, JSON.stringify({ raw: input.payload }), payloadHash])

      if (rawRecord?.id) {
        await client.query(`UPDATE intelligence.ingest_receipts SET raw_record_id = $1, status = 'processing' WHERE id = $2`, [rawRecord.id, record!.id])
      }

      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.cap_ingested', entitySchema: 'intelligence', entityTable: 'ingest_receipts', entityId: record!.id, requestId: request.id, metadata: { sourceId: input.sourceId } })
      await writeOutbox(client, 'ingest_receipt', record!.id, 'ingest.cap_received', { receiptId: record!.id }, input.organizationId)

      return record
    })

    return reply.status(202).send({ receiptId: receipt!.id, status: 'received' })
  })

  // File presign for file drop
  app.post('/ingest/files/presign', async (request, reply) => {
    const input = z.object({
      organizationId: z.uuid(),
      sourceId: z.uuid(),
      fileName: z.string().trim().min(1).max(255),
      contentType: z.string().trim().min(1).max(200),
      sizeBytes: z.number().int().positive().max(100_000_000),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')

    const storageKey = `ingest/${input.organizationId}/${input.sourceId}/${Date.now()}-${input.fileName}`
    const fileDrop = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.file_drops (source_id, organization_id, file_name, content_type, size_bytes, storage_key, status)
        VALUES ($1, $2, $3, $4, $5, $6, 'pending')
        RETURNING id
      `, [input.sourceId, input.organizationId, input.fileName, input.contentType, input.sizeBytes, storageKey])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.file_drop_created', entitySchema: 'intelligence', entityTable: 'file_drops', entityId: record!.id, requestId: request.id, metadata: { fileName: input.fileName, sizeBytes: input.sizeBytes } })
      return record
    })

    return reply.status(201).send({ fileDropId: fileDrop!.id, storageKey, uploadUrl: `/api/v1/evidence/uploads` })
  })

  // Connector CRUD
  app.post('/connectors', async (request, reply) => {
    const input = connectorCreateSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')
    const connector = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.source_connectors (source_id, connector_type, configuration, credentials_ref, enabled, next_run_at)
        VALUES ($1, $2, $3::jsonb, $4, $5, now())
        RETURNING id, connector_type, configuration, enabled, created_at
      `, [input.sourceId, input.connectorType, JSON.stringify(input.configuration), input.credentialsRef ?? null, input.enabled])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.connector_created', entitySchema: 'intelligence', entityTable: 'source_connectors', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'connector', record!.id, 'connector.created', record, input.organizationId)
      return record
    })
    return reply.status(201).send({ connector })
  })

  app.patch('/connectors/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = connectorPatchSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.source_connectors WHERE id = $1', [id])
      if (!current) throw new ApiError(404, 'connector_not_found', 'Connector was not found')
      const updated = await queryOne<any>(client, `UPDATE intelligence.source_connectors SET
        configuration = COALESCE($1::jsonb, configuration),
        credentials_ref = COALESCE($2, credentials_ref),
        enabled = COALESCE($3, enabled),
        circuit_state = COALESCE($4, circuit_state),
        updated_at = now()
        WHERE id = $5 RETURNING id, connector_type, configuration, enabled, circuit_state, updated_at
      `, [input.configuration ? JSON.stringify(input.configuration) : null, input.credentialsRef ?? null, input.enabled ?? null, input.circuitState ?? null, id])
      if (!updated) throw new ApiError(404, 'connector_not_found', 'Connector was not found')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.connector_updated', entitySchema: 'intelligence', entityTable: 'source_connectors', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'connector', id, 'connector.updated', updated, input.organizationId)
      return { connector: updated }
    })
  })

  app.post('/connectors/:id/test', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const connector = await queryOne<any>(client, 'SELECT * FROM intelligence.source_connectors WHERE id = $1', [id])
      if (!connector) throw new ApiError(404, 'connector_not_found', 'Connector was not found')
      await client.query(`UPDATE intelligence.source_connectors SET next_run_at = now(), lease_until = NULL WHERE id = $1`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.connector_tested', entitySchema: 'intelligence', entityTable: 'source_connectors', entityId: id, requestId: request.id })
      return { status: 'queued', connectorId: id }
    })
  })

  app.post('/connectors/:id/pause', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      await client.query(`UPDATE intelligence.source_connectors SET enabled = false, circuit_state = 'open', circuit_opened_at = now() WHERE id = $1`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.connector_paused', entitySchema: 'intelligence', entityTable: 'source_connectors', entityId: id, requestId: request.id })
      return { status: 'paused', connectorId: id }
    })
  })

  app.post('/connectors/:id/resume', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      await client.query(`UPDATE intelligence.source_connectors SET enabled = true, circuit_state = 'closed', circuit_opened_at = NULL, consecutive_failures = 0, next_run_at = now() WHERE id = $1`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.connector_resumed', entitySchema: 'intelligence', entityTable: 'source_connectors', entityId: id, requestId: request.id })
      return { status: 'resumed', connectorId: id }
    })
  })

  app.post('/connectors/:id/replay', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId, fromRunId } = z.object({ organizationId: z.uuid(), fromRunId: z.uuid().optional() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const connector = await queryOne<any>(client, 'SELECT * FROM intelligence.source_connectors WHERE id = $1', [id])
      if (!connector) throw new ApiError(404, 'connector_not_found', 'Connector was not found')
      const run = await queryOne<{ id: string }>(client, `
        INSERT INTO intelligence.ingestion_runs (connector_id, status, started_at, replay_of, metadata, fetched_count, accepted_count, rejected_count, checkpoint)
        VALUES ($1, 'queued', now(), $2, $3::jsonb, 0, 0, 0, '{}'::jsonb)
        RETURNING id
      `, [id, fromRunId ?? null, JSON.stringify({ replay: true, requestedBy: request.currentUser!.id })])
      await client.query(`UPDATE intelligence.source_connectors SET next_run_at = now(), lease_until = NULL WHERE id = $1`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.connector_replay_requested', entitySchema: 'intelligence', entityTable: 'source_connectors', entityId: id, requestId: request.id, metadata: { runId: run!.id } })
      await writeOutbox(client, 'connector', id, 'connector.replay_requested', { connectorId: id, runId: run!.id }, organizationId)
      return { status: 'queued', connectorId: id, runId: run!.id }
    })
  })

  // Ingestion receipts
  app.get('/ingest/receipts/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const receipt = await queryOne<any>(client, 'SELECT * FROM intelligence.ingest_receipts WHERE id = $1', [id])
      if (!receipt) throw new ApiError(404, 'receipt_not_found', 'Ingestion receipt was not found')
      return { receipt }
    })
  })

  // Freshness check
  app.post('/sources/:id/freshness', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const source = await queryOne<{ last_observation_at: Date | null; freshness_sla: string | null }>(client, 'SELECT last_observation_at, freshness_sla FROM intelligence.sources WHERE id = $1', [id])
      if (!source) throw new ApiError(404, 'source_not_found', 'Source was not found')
      const slaMinutes = source.freshness_sla ? parseInt(source.freshness_sla) : 60
      const lastObs = source.last_observation_at ? new Date(source.last_observation_at).getTime() : 0
      const ageMinutes = lastObs ? (Date.now() - lastObs) / 60000 : Infinity
      const status = ageMinutes <= slaMinutes ? 'fresh' : ageMinutes <= slaMinutes * 2 ? 'stale' : ageMinutes <= slaMinutes * 4 ? 'delayed' : 'offline'
      await client.query(`UPDATE intelligence.sources SET freshness_status = $1, freshness_checked_at = now() WHERE id = $2`, [status, id])
      if (status === 'offline' || status === 'delayed') {
        await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.source_stale', entitySchema: 'intelligence', entityTable: 'sources', entityId: id, requestId: request.id, metadata: { status, ageMinutes, slaMinutes } })
      }
      return { sourceId: id, status, ageMinutes: Math.round(ageMinutes), slaMinutes }
    })
  })
}
