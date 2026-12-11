import { readdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadEnvironment } from 'dotenv'
import pg from 'pg'

const packageDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
loadEnvironment({ path: resolve(packageDirectory, '../../../.env'), quiet: true })

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is required')

const client = new pg.Client({ connectionString })
await client.connect()

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `)

  const directory = resolve(packageDirectory, 'migrations')
  const migrations = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort()

  for (const name of migrations) {
    const applied = await client.query('SELECT 1 FROM public.schema_migrations WHERE name = $1', [name])
    if (applied.rowCount) continue

    const sql = await readFile(resolve(directory, name), 'utf8')
    await client.query(sql)
    await client.query('INSERT INTO public.schema_migrations (name) VALUES ($1)', [name])
    console.log(`Applied ${name}`)
  }
} finally {
  await client.end()
}

