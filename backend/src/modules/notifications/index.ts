import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, withTenantContext } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'

const templateSchema = z.object({
  organizationId: z.uuid(),
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2_000).optional(),
  channel: z.enum(['email', 'sms', 'webhook', 'teams', 'slack', 'pagerduty']),
  subject: z.string().trim().max(300).optional(),
  body: z.string().trim().min(1).max(20_000),
  language: z.string().trim().min(2).max(10).default('en'),
  classification: z.enum(['public', 'internal', 'confidential', 'restricted']).default('internal'),
  isSystem: z.boolean().default(false),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  timezone: z.string().trim().max(50).default('UTC'),
  fallbackChannel: z.enum(['email', 'sms', 'webhook', 'teams', 'slack', 'pagerduty']).optional(),
  escalationMinutes: z.number().int().min(1).max(1440).optional(),
  rateLimitPerHour: z.number().int().min(1).max(10000).optional(),
})

const templatePatchSchema = templateSchema.partial().required({ organizationId: true })

const deliverySchema = z.object({
  organizationId: z.uuid(),
  templateId: z.uuid().optional(),
  channel: z.enum(['email', 'sms', 'webhook', 'teams', 'slack', 'pagerduty']),
  recipient: z.string().trim().min(1).max(500),
  subject: z.string().trim().max(300).optional(),
  body: z.string().trim().min(1).max(20_000),
  idempotencyKey: z.string().trim().max(200).optional(),
  incidentId: z.uuid().optional(),
  caseId: z.uuid().optional(),
})

const listQuerySchema = z.object({
  organizationId: z.uuid(),
  channel: z.enum(['email', 'sms', 'webhook', 'teams', 'slack', 'pagerduty', 'all']).default('all'),
  status: z.enum(['pending', 'queued', 'sent', 'delivered', 'failed', 'cancelled', 'all']).default('all'),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})

export async function notificationsModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  // Templates
  app.get('/templates', async (request) => {
    const query = z.object({ organizationId: z.uuid(), channel: z.enum(['email', 'sms', 'webhook', 'teams', 'slack', 'pagerduty', 'all']).default('all'), before: z.iso.datetime().optional(), limit: z.coerce.number().int().min(1).max(250).default(100) }).parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'notifications:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT id, name, description, channel, subject, body, language, classification, is_system AS "isSystem",
          quiet_hours_start AS "quietHoursStart", quiet_hours_end AS "quietHoursEnd", timezone,
          fallback_channel AS "fallbackChannel", escalation_minutes AS "escalationMinutes",
          rate_limit_per_hour AS "rateLimitPerHour",
          created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"
        FROM intelligence.notification_templates
        WHERE owner_organization_id = $1
          AND ($2::text = 'all' OR channel = $2)
          AND ($3::timestamptz IS NULL OR created_at < $3)
        ORDER BY created_at DESC, id DESC LIMIT $4
      `, [query.organizationId, query.channel, query.before ?? null, query.limit + 1])
      const templates = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { templates, nextCursor: result.rows.length > query.limit ? templates.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/templates', async (request, reply) => {
    const input = templateSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'notifications:manage')
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.notification_templates (owner_organization_id, name, description, channel, subject, body, language, classification, is_system, created_by, quiet_hours_start, quiet_hours_end, timezone, fallback_channel, escalation_minutes, rate_limit_per_hour)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        RETURNING id, name, description, channel, subject, body, language, classification, is_system AS "isSystem",
          quiet_hours_start AS "quietHoursStart", quiet_hours_end AS "quietHoursEnd", timezone,
          fallback_channel AS "fallbackChannel", escalation_minutes AS "escalationMinutes",
          rate_limit_per_hour AS "rateLimitPerHour",
          created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"
      `, [input.organizationId, input.name, input.description ?? null, input.channel, input.subject ?? null, input.body, input.language, input.classification, input.isSystem, request.currentUser!.id,
          input.quietHoursStart ?? null, input.quietHoursEnd ?? null, input.timezone, input.fallbackChannel ?? null, input.escalationMinutes ?? null, input.rateLimitPerHour ?? null])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.notification_template_created', entitySchema: 'intelligence', entityTable: 'notification_templates', entityId: record!.id, requestId: request.id, afterData: record })
      return record
    })
    return reply.status(201).send({ template: created })
  })

  app.patch('/templates/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = templatePatchSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'notifications:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.notification_templates WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!current) throw new ApiError(404, 'template_not_found', 'Notification template was not found')
      const updated = await queryOne<any>(client, `UPDATE intelligence.notification_templates SET
        name=COALESCE($1,name), description=COALESCE($2,description), channel=COALESCE($3,channel),
        subject=COALESCE($4,subject), body=COALESCE($5,body), language=COALESCE($6,language),
        classification=COALESCE($7,classification), is_system=COALESCE($8,is_system),
        quiet_hours_start=COALESCE($9,quiet_hours_start), quiet_hours_end=COALESCE($10,quiet_hours_end),
        timezone=COALESCE($11,timezone), fallback_channel=COALESCE($12,fallback_channel),
        escalation_minutes=COALESCE($13,escalation_minutes), rate_limit_per_hour=COALESCE($14,rate_limit_per_hour),
        updated_at=now()
        WHERE id=$15 RETURNING id, name, description, channel, subject, body, language, classification, is_system AS "isSystem",
          quiet_hours_start AS "quietHoursStart", quiet_hours_end AS "quietHoursEnd", timezone,
          fallback_channel AS "fallbackChannel", escalation_minutes AS "escalationMinutes",
          rate_limit_per_hour AS "rateLimitPerHour", updated_at AS "updatedAt"`,
      [input.name ?? null, input.description ?? null, input.channel ?? null, input.subject ?? null, input.body ?? null, input.language ?? null, input.classification ?? null, input.isSystem ?? null,
       input.quietHoursStart ?? null, input.quietHoursEnd ?? null, input.timezone ?? null, input.fallbackChannel ?? null, input.escalationMinutes ?? null, input.rateLimitPerHour ?? null, id])
      if (!updated) throw new ApiError(404, 'template_not_found', 'Notification template was not found')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.notification_template_updated', entitySchema: 'intelligence', entityTable: 'notification_templates', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { template: updated }
    })
  })

  app.delete('/templates/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'notifications:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.notification_templates WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'template_not_found', 'Notification template was not found')
      await client.query('DELETE FROM intelligence.notification_templates WHERE id=$1', [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.notification_template_deleted', entitySchema: 'intelligence', entityTable: 'notification_templates', entityId: id, requestId: request.id, beforeData: current })
      return { deleted: true }
    })
  })

  // Deliveries
  app.get('/deliveries', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'notifications:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT id, template_id AS "templateId", channel, recipient, subject, body, status,
          idempotency_key AS "idempotencyKey", incident_id AS "incidentId", case_id AS "caseId",
          error, retry_count AS "retryCount", sent_at AS "sentAt", delivered_at AS "deliveredAt",
          failed_at AS "failedAt", created_at AS "createdAt", updated_at AS "updatedAt"
        FROM intelligence.notification_deliveries
        WHERE owner_organization_id = $1
          AND ($2::text = 'all' OR channel = $2)
          AND ($3::text = 'all' OR status = $3)
          AND ($4::timestamptz IS NULL OR created_at < $4)
        ORDER BY created_at DESC, id DESC LIMIT $5
      `, [query.organizationId, query.channel, query.status, query.before ?? null, query.limit + 1])
      const deliveries = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { deliveries, nextCursor: result.rows.length > query.limit ? deliveries.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/send', async (request, reply) => {
    const input = deliverySchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'notifications:send')
    // Rate limiting
    const oneHourAgo = new Date(Date.now() - 3600_000).toISOString()
    const rateCheck = await withTenantContext(input.organizationId, async (client) => {
      const r = await client.query('SELECT COUNT(*)::int AS c FROM intelligence.notification_deliveries WHERE owner_organization_id=$1 AND created_at > $2', [input.organizationId, oneHourAgo])
      return r.rows[0]?.c ?? 0
    })
    const limit = 1000
    if (rateCheck >= limit) throw new ApiError(429, 'rate_limit_exceeded', 'Notification rate limit exceeded; try again later')
    // Idempotency check
    if (input.idempotencyKey) {
      const existing = await withTenantContext(input.organizationId, async (client) => {
        return queryOne<any>(client, 'SELECT id, status FROM intelligence.notification_deliveries WHERE owner_organization_id=$1 AND idempotency_key=$2', [input.organizationId, input.idempotencyKey])
      })
      if (existing) return reply.status(200).send({ delivery: existing, deduplicated: true })
    }
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.notification_deliveries (owner_organization_id, template_id, channel, recipient, subject, body, idempotency_key, incident_id, case_id, status)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'queued')
        RETURNING id, template_id AS "templateId", channel, recipient, subject, body, status, idempotency_key AS "idempotencyKey", incident_id AS "incidentId", case_id AS "caseId", retry_count AS "retryCount", created_at AS "createdAt", updated_at AS "updatedAt"
      `, [input.organizationId, input.templateId ?? null, input.channel, input.recipient, input.subject ?? null, input.body, input.idempotencyKey ?? null, input.incidentId ?? null, input.caseId ?? null])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.notification_queued', entitySchema: 'intelligence', entityTable: 'notification_deliveries', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'notification', record!.id, 'notification.queued', record, input.organizationId)
      return record
    })
    // Simulated dispatch: mark as sent immediately for MVP
    await withTenantContext(input.organizationId, async (client) => {
      await client.query(`UPDATE intelligence.notification_deliveries SET status='sent', sent_at=now(), updated_at=now() WHERE id=$1`, [created!.id])
    })
    return reply.status(201).send({ delivery: { ...created, status: 'sent' } })
  })

  app.post('/deliveries/:id/acknowledge', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'notifications:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.notification_deliveries WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'delivery_not_found', 'Notification delivery was not found')
      if (current.status !== 'sent' && current.status !== 'delivered') throw new ApiError(409, 'delivery_not_ackable', 'Only sent or delivered notifications can be acknowledged')
      const updated = await queryOne<any>(client, `UPDATE intelligence.notification_deliveries SET status='delivered', delivered_at=COALESCE(delivered_at, now()), acknowledged_at=now(), acknowledged_by=$1, updated_at=now() WHERE id=$2 RETURNING id, status, delivered_at AS "deliveredAt", acknowledged_at AS "acknowledgedAt", acknowledged_by AS "acknowledgedBy"`, [request.currentUser!.id, id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.notification_acknowledged', entitySchema: 'intelligence', entityTable: 'notification_deliveries', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { delivery: updated }
    })
  })
}
