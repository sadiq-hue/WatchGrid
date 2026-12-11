import { config } from './config.js'
import { database } from './database.js'
import { claimDueConnector, runConnector } from './ingestion.js'

let stopping = false
let active = false

console.log(JSON.stringify({ level: 'info', message: 'worker ready', worker: config.WORKER_NAME }))

async function publishOutbox() {
  const client = await database.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(`
      SELECT id, aggregate_type, aggregate_id, event_type, payload, organization_id,
        attempt_count, max_attempts
      FROM audit.outbox_events
      WHERE published_at IS NULL
        AND dead_lettered_at IS NULL
        AND (lease_until IS NULL OR lease_until < now())
      ORDER BY occurred_at, id
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    `)
    const events = result.rows
    for (const event of events) {
      try {
        await client.query(`
          UPDATE audit.outbox_events SET lease_owner = $1, lease_until = now() + interval '30 seconds',
            attempt_count = attempt_count + 1
          WHERE id = $2
        `, [config.WORKER_NAME, event.id])
        // Publish to internal event bus (in-process for now; external broker in production)
        console.log(JSON.stringify({ level: 'info', message: 'outbox published', eventId: event.id, eventType: event.event_type, aggregateType: event.aggregate_type }))
        await client.query(`
          UPDATE audit.outbox_events SET published_at = now(), lease_owner = NULL, lease_until = NULL
          WHERE id = $1
        `, [event.id])
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const attempts = event.attempt_count + 1
        if (attempts >= event.max_attempts) {
          await client.query(`
            UPDATE audit.outbox_events SET dead_lettered_at = now(), last_error = $1,
              lease_owner = NULL, lease_until = NULL
            WHERE id = $2
          `, [message, event.id])
          console.error(JSON.stringify({ level: 'error', message: 'outbox dead-lettered', eventId: event.id, error: message }))
        } else {
          await client.query(`
            UPDATE audit.outbox_events SET lease_owner = NULL, lease_until = NULL, last_error = $1
            WHERE id = $2
          `, [message, event.id])
          console.error(JSON.stringify({ level: 'error', message: 'outbox publish failed', eventId: event.id, error: message, attempt: attempts }))
        }
      }
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    console.error(JSON.stringify({ level: 'error', message: 'outbox batch failed', error: error instanceof Error ? error.message : String(error) }))
  } finally {
    client.release()
  }
}

async function tick() {
  if (stopping || active) return
  active = true
  try {
    await publishOutbox()
    const connector = await claimDueConnector()
    if (connector) await runConnector(connector)
  } catch (error) {
    console.error(JSON.stringify({
      level: 'error',
      message: 'worker tick failed',
      error: error instanceof Error ? error.message : String(error),
    }))
  } finally {
    active = false
  }
}

const timer = setInterval(() => void tick(), config.WORKER_POLL_INTERVAL_MS)
timer.unref()
void tick()

async function shutdown(signal: string) {
  if (stopping) return
  stopping = true
  clearInterval(timer)
  console.log(JSON.stringify({ level: 'info', message: 'worker stopping', signal }))
  while (active) await new Promise((resolve) => setTimeout(resolve, 100))
  await database.end()
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
