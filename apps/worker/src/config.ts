import { resolve } from 'node:path'
import { config as loadEnvironment } from 'dotenv'
import { z } from 'zod'

loadEnvironment({ path: resolve(process.cwd(), '../../.env'), quiet: true })
loadEnvironment({ quiet: true })

const environmentSchema = z.object({
  DATABASE_URL: z.string().default('postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid'),
  WORKER_NAME: z.string().default('watchgrid-ingestion-worker'),
  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(1_000).max(60_000).default(5_000),
  CONNECTOR_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(20_000),
  CONNECTOR_USER_AGENT: z.string().min(1).default('WatchGrid/0.1'),
  NVD_API_KEY: z.string().optional(),
  ACLED_API_TOKEN: z.string().optional(),
})

export const config = environmentSchema.parse(process.env)
