import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadEnvironment } from 'dotenv'
import pg from 'pg'

const packageDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
loadEnvironment({ path: resolve(packageDirectory, '../../../.env'), quiet: true })
const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is required')

const seedName = process.env.DATABASE_SEED ?? 'development_marketplace.sql'
if (!/^[a-z0-9_-]+\.sql$/i.test(seedName)) throw new Error('Invalid DATABASE_SEED name')

const client = new pg.Client({ connectionString })
await client.connect()
try {
  const sql = await readFile(resolve(packageDirectory, 'seeds', seedName), 'utf8')
  await client.query(sql)
  console.log(`Applied ${seedName}`)
} finally {
  await client.end()
}

