import { Pool, type PoolClient, type QueryResultRow } from 'pg'
import { config } from './config.js'

export type DatabaseClient = Pool | PoolClient

export const database = new Pool({
  connectionString: config.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
})

database.on('error', (err) => {
  console.error('Database pool error:', err.message)
})

export async function queryOne<T extends QueryResultRow>(
  client: DatabaseClient,
  text: string,
  values: unknown[] = [],
): Promise<T | null> {
  const result = await client.query<T>(text, values)
  return result.rows[0] ?? null
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function withTenantContext<T>(
  organizationId: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return transaction(async (client) => {
    await client.query(`SELECT set_config('app.organization_id', $1, true)`, [organizationId])
    await client.query('SET LOCAL ROLE watchgrid_tenant_runtime')
    return work(client)
  })
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await database.query('SELECT 1')
    return true
  } catch {
    return false
  }
}
