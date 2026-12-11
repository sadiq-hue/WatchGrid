import type { PoolClient } from 'pg'

interface AuditEvent {
  actorUserId?: string
  organizationId?: string
  action: string
  entitySchema: string
  entityTable: string
  entityId: string
  requestId?: string
  beforeData?: unknown
  afterData?: unknown
  metadata?: Record<string, unknown>
}

export async function writeAudit(client: PoolClient, event: AuditEvent) {
  await client.query(`
    INSERT INTO audit.activity_log (
      actor_user_id, organization_id, action, entity_schema, entity_table,
      entity_id, request_id, before_data, after_data, metadata
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
  `, [
    event.actorUserId ?? null,
    event.organizationId ?? null,
    event.action,
    event.entitySchema,
    event.entityTable,
    event.entityId,
    event.requestId ?? null,
    event.beforeData ? JSON.stringify(event.beforeData) : null,
    event.afterData ? JSON.stringify(event.afterData) : null,
    JSON.stringify(event.metadata ?? {}),
  ])
}

export async function writeOutbox(
  client: PoolClient,
  aggregateType: string,
  aggregateId: string,
  eventType: string,
  payload: unknown,
  organizationId?: string,
) {
  await client.query(`
    INSERT INTO audit.outbox_events (organization_id, aggregate_type, aggregate_id, event_type, payload)
    VALUES ($1, $2, $3, $4, $5)
  `, [organizationId ?? null, aggregateType, aggregateId, eventType, JSON.stringify(payload)])
}
