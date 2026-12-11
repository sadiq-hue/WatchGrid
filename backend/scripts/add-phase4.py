p = 'backend/src/modules/cases/index.ts'
s = open(p).read()

new_endpoints = r'''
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

'''

last_brace = s.rfind('}')
s = s[:last_brace] + new_endpoints + s[last_brace:]
open(p, 'w').write(s)
print('done')

