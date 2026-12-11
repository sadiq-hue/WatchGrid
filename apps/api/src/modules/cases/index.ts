import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, withTenantContext } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'

const caseSchema = z.object({
  organizationId: z.uuid(),
  title: z.string().trim().min(2).max(300),
  summary: z.string().trim().max(5_000).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assignedAnalystId: z.uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
})

const casePatchSchema = caseSchema.partial().required({ organizationId: true }).extend({
  version: z.number().int().positive(),
  status: z.enum(['open', 'investigating', 'contained', 'monitoring', 'resolved', 'closed', 'false_positive']).optional(),
})

const listQuerySchema = z.object({
  organizationId: z.uuid(),
  status: z.enum(['open', 'investigating', 'contained', 'monitoring', 'resolved', 'closed', 'false_positive', 'all']).default('all'),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})

const linkIncidentSchema = z.object({
  organizationId: z.uuid(),
  incidentId: z.uuid(),
})

export async function casesModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'cases:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT c.id, c.title, c.summary, c.status, c.severity, c.assigned_analyst_id AS "assignedAnalystId",
          c.version, c.metadata, c.created_at AS "createdAt", c.updated_at AS "updatedAt",
          COALESCE(array_agg(ci.incident_id) FILTER (WHERE ci.incident_id IS NOT NULL), '{}') AS "incidentIds"
        FROM intelligence.cases c
        LEFT JOIN intelligence.case_incidents ci ON ci.case_id = c.id
        WHERE c.owner_organization_id = $1
          AND ($2::text = 'all' OR c.status = $2)
          AND ($3::text IS NULL OR c.severity = $3)
          AND ($4::timestamptz IS NULL OR c.created_at < $4)
        GROUP BY c.id
        ORDER BY c.created_at DESC, c.id DESC LIMIT $5
      `, [query.organizationId, query.status, query.severity ?? null, query.before ?? null, query.limit + 1])
      const cases = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { cases, nextCursor: result.rows.length > query.limit ? cases.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/', async (request, reply) => {
    const input = caseSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'cases:manage')
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.cases (owner_organization_id, title, summary, severity, assigned_analyst_id, metadata, created_by)
        VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)
        RETURNING id, title, summary, status, severity, assigned_analyst_id AS "assignedAnalystId", version, metadata, created_at AS "createdAt", updated_at AS "updatedAt"
      `, [input.organizationId, input.title, input.summary ?? null, input.severity, input.assignedAnalystId ?? null, JSON.stringify(input.metadata), request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.case_created', entitySchema: 'intelligence', entityTable: 'cases', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'case', record!.id, 'case.created', record, input.organizationId)
      return record
    })
    return reply.status(201).send({ case: created })
  })

  app.get('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'cases:read')
    return withTenantContext(organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        SELECT c.id, c.title, c.summary, c.status, c.severity, c.assigned_analyst_id AS "assignedAnalystId",
          c.version, c.metadata, c.created_at AS "createdAt", c.updated_at AS "updatedAt",
          COALESCE(array_agg(ci.incident_id) FILTER (WHERE ci.incident_id IS NOT NULL), '{}') AS "incidentIds"
        FROM intelligence.cases c
        LEFT JOIN intelligence.case_incidents ci ON ci.case_id = c.id
        WHERE c.id = $1 AND c.owner_organization_id = $2
        GROUP BY c.id
      `, [id, organizationId])
      if (!record) throw new ApiError(404, 'case_not_found', 'Case was not found')
      return { case: record }
    })
  })

  app.patch('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = casePatchSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'cases:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.cases WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!current) throw new ApiError(404, 'case_not_found', 'Case was not found')
      if (current.version !== input.version) throw new ApiError(409, 'version_conflict', 'Case changed after it was loaded')
      const updated = await queryOne<any>(client, `UPDATE intelligence.cases SET
        title=COALESCE($1,title), summary=COALESCE($2,summary), status=COALESCE($3,status),
        severity=COALESCE($4,severity), assigned_analyst_id=COALESCE($5,assigned_analyst_id),
        metadata=COALESCE($6::jsonb,metadata), version=version+1, updated_at=now()
        WHERE id=$7 AND version=$8 RETURNING id, title, summary, status, severity, assigned_analyst_id AS "assignedAnalystId", version, metadata, updated_at AS "updatedAt"`,
      [input.title ?? null, input.summary ?? null, input.status ?? null, input.severity ?? null,
        input.assignedAnalystId ?? null, input.metadata ? JSON.stringify(input.metadata) : null, id, input.version])
      if (!updated) throw new ApiError(409, 'version_conflict', 'Case changed after it was loaded')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.case_updated', entitySchema: 'intelligence', entityTable: 'cases', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'case', id, 'case.updated', updated, input.organizationId)
      return { case: updated }
    })
  })

  app.post('/:id/incidents', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = linkIncidentSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'cases:manage')
    return withTenantContext(input.organizationId, async (client) => {
      await client.query(`INSERT INTO intelligence.case_incidents (case_id, incident_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, input.incidentId])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.case_incident_linked', entitySchema: 'intelligence', entityTable: 'cases', entityId: id, requestId: request.id, metadata: { incidentId: input.incidentId } })
      await writeOutbox(client, 'case', id, 'case.incident_linked', { caseId: id, incidentId: input.incidentId }, input.organizationId)
      return { linked: true }
    })
  })

  app.delete('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId, version } = z.object({ organizationId: z.uuid(), version: z.number().int().positive() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'cases:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.cases WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'case_not_found', 'Case was not found')
      if (current.version !== version) throw new ApiError(409, 'version_conflict', 'Case changed after it was loaded')
      await client.query('DELETE FROM intelligence.case_incidents WHERE case_id=$1', [id])
      await client.query('DELETE FROM intelligence.cases WHERE id=$1 AND version=$2', [id, version])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.case_deleted', entitySchema: 'intelligence', entityTable: 'cases', entityId: id, requestId: request.id, beforeData: current })
      await writeOutbox(client, 'case', id, 'case.deleted', { id }, organizationId)
      return { deleted: true }
    })
  })

  // Case templates
  app.get('/templates', async (request) => {
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'cases:read')
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query('SELECT id, name, description, category, default_severity AS "defaultSeverity", default_status AS "defaultStatus", sla_hours AS "slaHours", checklist, metadata, is_system AS "isSystem", created_at AS "createdAt" FROM intelligence.case_templates WHERE is_system = true OR owner_organization_id = $1 ORDER BY is_system DESC, name', [organizationId])
      return { templates: result.rows }
    })
  })

  // Create case from template
  app.post('/from-template', async (request, reply) => {
    const input = z.object({
      organizationId: z.uuid(),
      templateId: z.uuid(),
      title: z.string().trim().min(2).max(300),
      incidentIds: z.array(z.uuid()).default([]),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'cases:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const template = await queryOne<any>(client, 'SELECT * FROM intelligence.case_templates WHERE id = $1', [input.templateId])
      if (!template) throw new ApiError(404, 'template_not_found', 'Case template was not found')
      const slaDueAt = new Date(Date.now() + template.sla_hours * 3600000).toISOString()
      const record = await queryOne<any>(client, 'INSERT INTO intelligence.cases (owner_organization_id, title, summary, status, severity, metadata, created_by, sla_due_at, template_id) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9) RETURNING id, title, summary, status, severity, version, metadata, sla_due_at AS "slaDueAt", created_at AS "createdAt", updated_at AS "updatedAt"', [input.organizationId, input.title, template.description, template.default_status, template.default_severity, JSON.stringify(template.metadata), request.currentUser!.id, slaDueAt, input.templateId])
      for (const incidentId of input.incidentIds) {
        await client.query('INSERT INTO intelligence.case_incidents (case_id, incident_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [record!.id, incidentId])
      }
      await client.query('INSERT INTO intelligence.case_events (case_id, event_type, description, actor_user_id, after_data) VALUES ($1, $2, $3, $4, $5::jsonb)', [record!.id, 'created', 'Case created from template: ' + template.name, request.currentUser!.id, JSON.stringify({ templateId: input.templateId, incidentCount: input.incidentIds.length })])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.case_created_from_template', entitySchema: 'intelligence', entityTable: 'cases', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'case', record!.id, 'case.created', record, input.organizationId)
      return reply.status(201).send({ case: record })
    })
  })

  // Case events timeline
  app.get('/:id/events', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'cases:read')
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query('SELECT id, case_id AS "caseId", event_type AS "eventType", description, actor_user_id AS "actorUserId", before_data AS "beforeData", after_data AS "afterData", metadata, occurred_at AS "occurredAt" FROM intelligence.case_events WHERE case_id = $1 ORDER BY occurred_at DESC', [id])
      return { events: result.rows }
    })
  })

  app.post('/:id/events', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = z.object({
      organizationId: z.uuid(),
      eventType: z.enum(['created', 'status_changed', 'assigned', 'note_added', 'evidence_added', 'incident_linked', 'incident_unlinked', 'severity_changed', 'sla_breached', 'closed', 'reopened']),
      description: z.string().trim().min(1).max(5000),
      metadata: z.record(z.string(), z.unknown()).default({}),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'cases:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, 'INSERT INTO intelligence.case_events (case_id, event_type, description, actor_user_id, metadata) VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id, case_id AS "caseId", event_type AS "eventType", description, actor_user_id AS "actorUserId", occurred_at AS "occurredAt"', [id, input.eventType, input.description, request.currentUser!.id, JSON.stringify(input.metadata)])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.case_event_added', entitySchema: 'intelligence', entityTable: 'cases', entityId: id, requestId: request.id, metadata: { eventType: input.eventType } })
      return { event: record }
    })
  })

  // Case SLA status
  app.get('/:id/sla', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'cases:read')
    return withTenantContext(organizationId, async (client) => {
      const record = await queryOne<any>(client, 'SELECT id, sla_due_at AS "slaDueAt", sla_breached AS "slaBreached", status, closed_at AS "closedAt" FROM intelligence.cases WHERE id = $1 AND owner_organization_id = $2', [id, organizationId])
      if (!record) throw new ApiError(404, 'case_not_found', 'Case was not found')
      const now = new Date()
      const dueAt = record.slaDueAt ? new Date(record.slaDueAt) : null
      const breached = dueAt ? now > dueAt && record.status !== 'resolved' && record.status !== 'closed' : false
      const remainingMinutes = dueAt ? Math.round((dueAt.getTime() - now.getTime()) / 60000) : null
      return { sla: { ...record, breached, remainingMinutes } }
    })
  })

  // Case report generation
  app.get('/:id/report', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'cases:read')
    return withTenantContext(organizationId, async (client) => {
      const caseRecord = await queryOne<any>(client, 'SELECT c.*, u.full_name AS "assignedAnalystName" FROM intelligence.cases c LEFT JOIN core.users u ON u.id = c.assigned_analyst_id WHERE c.id = $1 AND c.owner_organization_id = $2', [id, organizationId])
      if (!caseRecord) throw new ApiError(404, 'case_not_found', 'Case was not found')
      const incidents = await client.query('SELECT i.id, i.title, i.severity, i.status, i.occurred_at AS "occurredAt", i.risk_score AS "riskScore" FROM intelligence.incidents i JOIN intelligence.case_incidents ci ON ci.incident_id = i.id WHERE ci.case_id = $1', [id])
      const events = await client.query('SELECT id, event_type AS "eventType", description, occurred_at AS "occurredAt" FROM intelligence.case_events WHERE case_id = $1 ORDER BY occurred_at', [id])
      const evidence = await client.query('SELECT ce.*, f.original_name AS "fileName", f.media_type AS "mediaType", f.byte_size AS "byteSize", f.sha256, f.malware_scan_status AS "scanStatus", f.classification, f.tags FROM intelligence.case_evidence ce JOIN core.files f ON f.id = ce.file_id WHERE ce.case_id = $1', [id])
      return {
        report: {
          case: caseRecord,
          incidents: incidents.rows,
          events: events.rows,
          evidence: evidence.rows,
          generatedAt: new Date().toISOString(),
          summary: {
            totalIncidents: incidents.rows.length,
            totalEvents: events.rows.length,
            totalEvidence: evidence.rows.length,
            status: caseRecord.status,
            severity: caseRecord.severity,
            slaDueAt: caseRecord.sla_due_at,
            slaBreached: caseRecord.sla_breached,
          }
        }
      }
    })
  })

  // Case evidence linking
  app.post('/:id/evidence', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = z.object({
      organizationId: z.uuid(),
      fileId: z.uuid(),
      evidenceType: z.enum(['attachment', 'image', 'video', 'audio', 'document', 'log', 'statement', 'screenshot']).default('attachment'),
      classification: z.enum(['public', 'internal', 'confidential', 'restricted']).default('confidential'),
      notes: z.string().trim().max(2000).optional(),
    }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'cases:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const file = await queryOne<any>(client, 'SELECT id FROM core.files WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL', [input.fileId, input.organizationId])
      if (!file) throw new ApiError(404, 'evidence_not_found', 'Evidence file was not found')
      const record = await queryOne<any>(client, 'INSERT INTO intelligence.case_evidence (case_id, file_id, evidence_type, classification, added_by, notes) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (case_id, file_id) DO UPDATE SET evidence_type = EXCLUDED.evidence_type, classification = EXCLUDED.classification, notes = EXCLUDED.notes RETURNING *', [id, input.fileId, input.evidenceType, input.classification, request.currentUser!.id, input.notes ?? null])
      await client.query('INSERT INTO intelligence.case_events (case_id, event_type, description, actor_user_id, metadata) VALUES ($1, $2, $3, $4, $5::jsonb)', [id, 'evidence_added', 'Evidence file linked to case', request.currentUser!.id, JSON.stringify({ fileId: input.fileId })])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.case_evidence_linked', entitySchema: 'intelligence', entityTable: 'cases', entityId: id, requestId: request.id, metadata: { fileId: input.fileId } })
      return { evidence: record }
    })
  })

  app.get('/:id/evidence', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.query)
    await requireOrganizationPermission(app, request, organizationId, 'cases:read')
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query('SELECT ce.*, f.original_name AS "fileName", f.media_type AS "mediaType", f.byte_size AS "byteSize", f.sha256, f.malware_scan_status AS "scanStatus", f.classification, f.tags FROM intelligence.case_evidence ce JOIN core.files f ON f.id = ce.file_id WHERE ce.case_id = $1 ORDER BY ce.added_at DESC', [id])
      return { evidence: result.rows }
    })
  })

}
