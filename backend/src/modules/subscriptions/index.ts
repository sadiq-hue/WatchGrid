import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, withTenantContext } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'

const subscriptionSchema = z.object({
  organizationId: z.uuid(),
  name: z.string().trim().min(2).max(300),
  description: z.string().trim().max(5_000).optional(),
  filter: z.record(z.string(), z.unknown()).default({}),
  deliveryChannel: z.enum(['webhook', 'email', 'sse', 'none']).default('webhook'),
  deliveryTarget: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
})

const subscriptionPatchSchema = subscriptionSchema.partial().required({ organizationId: true }).extend({
  version: z.number().int().positive().optional(),
})

const listQuerySchema = z.object({
  organizationId: z.uuid(),
  isActive: z.enum(['true', 'false', 'all']).default('all'),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})

export async function subscriptionsModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'subscriptions:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT id, name, description, filter, delivery_channel AS "deliveryChannel",
          delivery_target AS "deliveryTarget", is_active AS "isActive",
          created_at AS "createdAt", updated_at AS "updatedAt"
        FROM intelligence.subscriptions
        WHERE owner_organization_id = $1
          AND ($2::boolean IS NULL OR is_active = $2)
          AND ($3::timestamptz IS NULL OR created_at < $3)
        ORDER BY created_at DESC, id DESC LIMIT $4
      `, [query.organizationId,
        query.isActive === 'all' ? null : query.isActive === 'true',
        query.before ?? null, query.limit + 1])
      const subscriptions = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { subscriptions, nextCursor: result.rows.length > query.limit ? subscriptions.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/', async (request, reply) => {
    const input = subscriptionSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'subscriptions:manage')
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.subscriptions (owner_organization_id, name, description, filter, delivery_channel, delivery_target, is_active, created_by)
        VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8)
        RETURNING id, name, description, filter, delivery_channel AS "deliveryChannel", delivery_target AS "deliveryTarget", is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"
      `, [input.organizationId, input.name, input.description ?? null, JSON.stringify(input.filter), input.deliveryChannel, input.deliveryTarget ?? null, input.isActive, request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.subscription_created', entitySchema: 'intelligence', entityTable: 'subscriptions', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'subscription', record!.id, 'subscription.created', record, input.organizationId)
      return record
    })
    return reply.status(201).send({ subscription: created })
  })

  app.patch('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = subscriptionPatchSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'subscriptions:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.subscriptions WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!current) throw new ApiError(404, 'subscription_not_found', 'Subscription was not found')
      const updated = await queryOne<any>(client, `UPDATE intelligence.subscriptions SET
        name=COALESCE($1,name), description=COALESCE($2,description), filter=COALESCE($3::jsonb,filter),
        delivery_channel=COALESCE($4,delivery_channel), delivery_target=COALESCE($5,delivery_target),
        is_active=COALESCE($6,is_active), updated_at=now()
        WHERE id=$7 RETURNING id, name, description, filter, delivery_channel AS "deliveryChannel", delivery_target AS "deliveryTarget", is_active AS "isActive", updated_at AS "updatedAt"`,
      [input.name ?? null, input.description ?? null, input.filter ? JSON.stringify(input.filter) : null,
        input.deliveryChannel ?? null, input.deliveryTarget ?? null, input.isActive ?? null, id])
      if (!updated) throw new ApiError(404, 'subscription_not_found', 'Subscription was not found')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.subscription_updated', entitySchema: 'intelligence', entityTable: 'subscriptions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'subscription', id, 'subscription.updated', updated, input.organizationId)
      return { subscription: updated }
    })
  })

  app.delete('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'subscriptions:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.subscriptions WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'subscription_not_found', 'Subscription was not found')
      await client.query('DELETE FROM intelligence.subscriptions WHERE id=$1', [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.subscription_deleted', entitySchema: 'intelligence', entityTable: 'subscriptions', entityId: id, requestId: request.id, beforeData: current })
      await writeOutbox(client, 'subscription', id, 'subscription.deleted', { id }, organizationId)
      return { deleted: true }
    })
  })
}
