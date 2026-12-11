import { resolve } from 'node:path'
import { config as loadEnvironment } from 'dotenv'
import { z } from 'zod'

loadEnvironment({ path: resolve(process.cwd(), '../../.env'), quiet: true })
loadEnvironment({ quiet: true })

const environmentSchema = z.object({
  API_HOST: z.string().default('127.0.0.1'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().default('postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid'),
  JWT_SECRET: z.string().min(32).default('development-only-change-this-secret'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  WEB_ORIGIN: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),
  S3_ENDPOINT: z.string().url().default('http://127.0.0.1:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY: z.string().default('watchgrid'),
  S3_SECRET_KEY: z.string().min(8).default('watchgrid-development-secret'),
  S3_EVIDENCE_BUCKET: z.string().default('watchgrid-evidence'),
  CLAMAV_HOST: z.string().default('127.0.0.1'),
  CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
  CLAMAV_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(30_000),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().default('http://127.0.0.1:4318'),
})

export const config = environmentSchema.parse(process.env)

if (config.NODE_ENV === 'production' && config.JWT_SECRET === 'development-only-change-this-secret') {
  throw new Error('JWT_SECRET must be configured in production')
}
