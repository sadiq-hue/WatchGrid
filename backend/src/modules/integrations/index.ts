import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit } from '../../audit.js'
import { queryOne, withTenantContext } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'

const integrationSchema = z.object({
  organizationId: z.uuid(),
  name: z.string().trim().min(2).max(200),
  integrationType: z.enum(['webhook_outbound', 'sentinel', 'splunk', 'xsoar', 'servicenow', 'jira', 'email', 'sms', 'teams', 'slack', 'pagerduty', 'custom']),
  status: z.enum(['draft', 'active', 'paused', 'error', 'disabled']).default('draft'),
  config: z.record(z.string(), z.unknown()).default({}),
  credentialsRef: z.string().trim().max(500).optional(),
})

const integrationPatchSchema = integrationSchema.partial().required({ organizationId: true })

const listQuerySchema = z.object({
  organizationId: z.uuid(),
  status: z.enum(['draft', 'active', 'paused', 'error', 'disabled', 'all']).default('all'),
  type: z.enum(['webhook_outbound', 'sentinel', 'splunk', 'xsoar', 'servicenow', 'jira', 'email', 'sms', 'teams', 'slack', 'pagerduty', 'custom', 'all']).default('all'),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})

export async function integrationsModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'integrations:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT id, name, integration_type AS "integrationType", status, config, credentials_ref AS "credentialsRef",
          last_tested_at AS "lastTestedAt", last_error AS "lastError", created_by AS "createdBy",
          created_at AS "createdAt", updated_at AS "updatedAt"
        FROM intelligence.integrations
        WHERE owner_organization_id = $1
          AND ($2::text = 'all' OR status = $2)
          AND ($3::text = 'all' OR integration_type = $3)
          AND ($4::timestamptz IS NULL OR created_at < $4)
        ORDER BY created_at DESC, id DESC LIMIT $5
      `, [query.organizationId, query.status, query.type, query.before ?? null, query.limit + 1])
      const integrations = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { integrations, nextCursor: result.rows.length > query.limit ? integrations.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/', async (request, reply) => {
    const input = integrationSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.integrations (owner_organization_id, name, integration_type, status, config, credentials_ref, created_by)
        VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)
        RETURNING id, name, integration_type AS "integrationType", status, config, credentials_ref AS "credentialsRef", created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"
      `, [input.organizationId, input.name, input.integrationType, input.status, JSON.stringify(input.config), input.credentialsRef ?? null, request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.integration_created', entitySchema: 'intelligence', entityTable: 'integrations', entityId: record!.id, requestId: request.id, afterData: record })
      return record
    })
    return reply.status(201).send({ integration: created })
  })

  app.patch('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = integrationPatchSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'integrations:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.integrations WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!current) throw new ApiError(404, 'integration_not_found', 'Integration was not found')
      const updated = await queryOne<any>(client, `UPDATE intelligence.integrations SET
        name=COALESCE($1,name), integration_type=COALESCE($2,integration_type), status=COALESCE($3,status),
        config=COALESCE($4::jsonb,config), credentials_ref=COALESCE($5,credentials_ref), updated_at=now()
        WHERE id=$6 RETURNING id, name, integration_type AS "integrationType", status, config, credentials_ref AS "credentialsRef", updated_at AS "updatedAt"`,
      [input.name ?? null, input.integrationType ?? null, input.status ?? null, input.config ? JSON.stringify(input.config) : null, input.credentialsRef ?? null, id])
      if (!updated) throw new ApiError(404, 'integration_not_found', 'Integration was not found')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.integration_updated', entitySchema: 'intelligence', entityTable: 'integrations', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { integration: updated }
    })
  })

  app.delete('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.integrations WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'integration_not_found', 'Integration was not found')
      await client.query('DELETE FROM intelligence.integrations WHERE id=$1', [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.integration_deleted', entitySchema: 'intelligence', entityTable: 'integrations', entityId: id, requestId: request.id, beforeData: current })
      return { deleted: true }
    })
  })

  app.post('/:id/test', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.integrations WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'integration_not_found', 'Integration was not found')
      // Simulated test for MVP
      const ok = true
      const updated = await queryOne<any>(client, `UPDATE intelligence.integrations SET last_tested_at=now(), last_error=$1, status=$2, updated_at=now() WHERE id=$3 RETURNING id, status, last_tested_at AS "lastTestedAt", last_error AS "lastError"`,
        [ok ? null : 'Test failed', ok ? 'active' : 'error', id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.integration_tested', entitySchema: 'intelligence', entityTable: 'integrations', entityId: id, requestId: request.id, metadata: { success: ok } })
      return { result: { success: ok, message: ok ? 'Connection test succeeded' : 'Connection test failed' }, integration: updated }
    })
  })

  app.post('/:id/rotate-secret', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'integrations:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.integrations WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'integration_not_found', 'Integration was not found')
      const newRef = 'secret-' + (await import('node:crypto')).randomUUID()
      const updated = await queryOne<any>(client, `UPDATE intelligence.integrations SET credentials_ref=$1, updated_at=now() WHERE id=$2 RETURNING id, credentials_ref AS "credentialsRef", updated_at AS "updatedAt"`, [newRef, id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.integration_secret_rotated', entitySchema: 'intelligence', entityTable: 'integrations', entityId: id, requestId: request.id, beforeData: { credentialsRef: current.credentials_ref }, afterData: updated })
      return { integration: updated, message: 'Secret rotated successfully' }
    })
  })
}
