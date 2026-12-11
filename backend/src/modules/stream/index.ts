import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { withTenantContext } from '../../database.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'
import { authenticate } from '../../security/auth.js'

const organizationQuerySchema = z.object({ organizationId: z.uuid(), cursor: z.iso.datetime().optional() })

export async function streamModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/command/stream', async (request, reply) => {
    const query = organizationQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'intelligence:read')

    reply.hijack()
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    })

    const send = (event: any) => {
      reply.raw.write(`event: ${event.eventType}\ndata: ${JSON.stringify(event)}\n\n`)
    }

    const replay = await withTenantContext(query.organizationId, (client) => client.query(`
      SELECT id, organization_id AS "organizationId", aggregate_type AS "aggregateType",
        aggregate_id AS "aggregateId", event_type AS "eventType", event_version AS "eventVersion",
        payload, occurred_at AS "occurredAt"
      FROM audit.outbox_events
      WHERE organization_id = $1 AND ($2::timestamptz IS NULL OR occurred_at > $2)
      ORDER BY occurred_at, id
      LIMIT 500
    `, [query.organizationId, query.cursor ?? null]))

    replay.rows.forEach(send)
    reply.raw.write('event: ready\ndata: {"ready":true}\n\n')

    const heartbeat = setInterval(() => reply.raw.write(`: heartbeat ${Date.now()}\n\n`), 15000)
    const rotation = setTimeout(() => reply.raw.end(), 60000)
    reply.raw.on('close', () => {
      clearInterval(heartbeat)
      clearTimeout(rotation)
    })
  })
}
