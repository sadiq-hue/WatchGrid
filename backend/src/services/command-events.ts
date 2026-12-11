import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import type { PoolClient } from 'pg'

export interface CommandEvent {
  id: string
  organizationId: string
  eventType: string
  eventVersion: number
  aggregateType: string
  aggregateId: string
  occurredAt: string
  payload: unknown
}

export class CommandEventBus {
  private readonly emitter = new EventEmitter()

  constructor() {
    this.emitter.setMaxListeners(1_000)
  }

  publish(event: CommandEvent) {
    this.emitter.emit(event.organizationId, event)
  }

  subscribe(organizationId: string, listener: (event: CommandEvent) => void) {
    this.emitter.on(organizationId, listener)
    return () => this.emitter.off(organizationId, listener)
  }
}

interface OutboxRow {
  id: string
  organization_id: string | null
  aggregate_type: string
  aggregate_id: string
  event_type: string
  event_version: number
  payload: unknown
  occurred_at: Date
}

export function startOutboxPublisher(database: Pool, bus: CommandEventBus, intervalMs = 500) {
  const owner = `api-${process.pid}-${randomUUID()}`
  let active = false

  async function publishBatch() {
    if (active) return
    active = true
    let client: PoolClient | undefined
    try {
      client = await database.connect()
      await client.query('BEGIN')
      const result = await client.query<OutboxRow>(`
        WITH pending AS (
          SELECT id FROM audit.outbox_events
          WHERE published_at IS NULL
            AND organization_id IS NOT NULL
            AND (claimed_at IS NULL OR claimed_at < now() - interval '1 minute')
          ORDER BY occurred_at, id
          FOR UPDATE SKIP LOCKED
          LIMIT 100
        )
        UPDATE audit.outbox_events e
        SET claimed_at = now(), claim_owner = $1, attempts = attempts + 1
        FROM pending
        WHERE e.id = pending.id
        RETURNING e.*
      `, [owner])
      await client.query('COMMIT')

      for (const row of result.rows) {
        const event: CommandEvent = {
          id: row.id,
          organizationId: row.organization_id!,
          eventType: row.event_type,
          eventVersion: row.event_version,
          aggregateType: row.aggregate_type,
          aggregateId: row.aggregate_id,
          occurredAt: row.occurred_at.toISOString(),
          payload: row.payload,
        }
        bus.publish(event)
        await database.query(`UPDATE audit.outbox_events
          SET published_at = now(), claimed_at = NULL, claim_owner = NULL, last_error = NULL
          WHERE id = $1 AND claim_owner = $2`, [row.id, owner])
      }
    } catch (error) {
      await client?.query('ROLLBACK').catch(() => undefined)
      console.error(JSON.stringify({ level: 'error', message: 'outbox publish failed', error: error instanceof Error ? error.message : String(error) }))
    } finally {
      client?.release()
      active = false
    }
  }

  const timer = setInterval(() => void publishBatch(), intervalMs)
  timer.unref()
  void publishBatch()
  return () => clearInterval(timer)
}
