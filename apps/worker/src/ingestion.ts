import { createHash } from 'node:crypto'
import type { PoolClient } from 'pg'
import { config } from './config.js'
import { database, transaction } from './database.js'
import { fetchProvider } from './connectors/providers.js'
import type { ConnectorRecord, NormalizedObservation } from './connectors/providers.js'

interface ClaimedConnectorRow {
  id: string
  source_id: string
  source_code: string
  source_name: string
  api_base_url: string
  connector_type: string
  configuration: Record<string, unknown>
  cursor_state: Record<string, unknown>
  etag: string | null
  last_modified: string | null
}

function mapConnector(row: ClaimedConnectorRow): ConnectorRecord {
  return {
    id: row.id,
    sourceId: row.source_id,
    sourceCode: row.source_code,
    sourceName: row.source_name,
    apiBaseUrl: row.api_base_url,
    connectorType: row.connector_type,
    configuration: row.configuration,
    cursorState: row.cursor_state,
    etag: row.etag,
    lastModified: row.last_modified,
  }
}

export async function claimDueConnector(): Promise<ConnectorRecord | null> {
  return transaction(async (client) => {
    const result = await client.query<ClaimedConnectorRow>(`
      WITH due AS (
        SELECT c.id
        FROM intelligence.source_connectors c
        JOIN intelligence.sources s ON s.id = c.source_id
        WHERE c.enabled = true
          AND s.status IN ('active', 'degraded', 'testing')
          AND COALESCE(c.next_run_at, now()) <= now()
          AND (c.lease_until IS NULL OR c.lease_until < now())
          AND (c.circuit_state IS NULL OR c.circuit_state = 'closed'
               OR (c.circuit_state = 'open' AND c.circuit_opened_at + (COALESCE(c.circuit_cooldown_seconds, 300) * interval '1 second') < now()))
        ORDER BY COALESCE(c.next_run_at, '-infinity'::timestamptz), c.id
        FOR UPDATE OF c SKIP LOCKED
        LIMIT 1
      )
      UPDATE intelligence.source_connectors c
      SET lease_until = now() + interval '2 minutes', last_attempt_at = now()
      FROM due, intelligence.sources s
      WHERE c.id = due.id AND s.id = c.source_id
      RETURNING c.id, c.source_id, s.code AS source_code, s.name AS source_name,
        s.api_base_url, c.connector_type, c.configuration, c.cursor_state,
        c.etag, c.last_modified
    `)
    return result.rows[0] ? mapConnector(result.rows[0]) : null
  })
}

function hashPayload(payload: unknown): { json: string; sha256: string } {
  const json = JSON.stringify(payload)
  return { json, sha256: createHash('sha256').update(json).digest('hex') }
}

function responseHeaders(result: { etag?: string | null; lastModified?: string | null }) {
  return { etag: result.etag ?? null, lastModified: result.lastModified ?? null }
}

async function storeObservation(
  client: PoolClient,
  connector: ConnectorRecord,
  runId: string,
  observation: NormalizedObservation,
  headers: Record<string, unknown>,
): Promise<boolean> {
  const { json, sha256 } = hashPayload(observation.raw)
  const raw = await client.query<{ id: string }>(`
    INSERT INTO intelligence.raw_records (
      source_id, ingestion_run_id, external_id, canonical_url, source_published_at,
      content_language, payload, payload_sha256, validation_status, response_headers,
      schema_version
    ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, 'accepted', $9::jsonb, 'open-feed-v1')
    ON CONFLICT (source_id, payload_sha256) DO NOTHING
    RETURNING id
  `, [
    connector.sourceId,
    runId,
    observation.externalId,
    observation.canonicalUrl ?? null,
    (observation as any).publishedAt ?? null,
    observation.language || null,
    json,
    sha256,
    JSON.stringify(headers),
  ])
  const rawId = raw.rows[0]?.id
  if (!rawId) return false

  const geometry = observation.geometry
    ? JSON.stringify(observation.geometry)
    : observation.longitude !== undefined && observation.latitude !== undefined
      ? JSON.stringify({ type: 'Point', coordinates: [observation.longitude, observation.latitude] })
      : null

  await client.query(`
    INSERT INTO intelligence.observations (
      raw_record_id, source_id, external_id, observation_type, title, summary,
      occurred_at, observed_at, expires_at, location, location_label,
      source_confidence, system_confidence, verification_state, sensitivity,
      severity, data_marking, attributes
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9,
      CASE WHEN $10::text IS NULL THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($10), 4326)::geography END,
      $11, $12, $12, 'unverified', 'public', $13, 'public', $14::jsonb
    )
    ON CONFLICT (source_id, external_id) WHERE external_id IS NOT NULL
    DO UPDATE SET
      raw_record_id = EXCLUDED.raw_record_id,
      title = EXCLUDED.title,
      summary = EXCLUDED.summary,
      occurred_at = EXCLUDED.occurred_at,
      observed_at = EXCLUDED.observed_at,
      expires_at = EXCLUDED.expires_at,
      location = EXCLUDED.location,
      location_label = EXCLUDED.location_label,
      source_confidence = EXCLUDED.source_confidence,
      system_confidence = EXCLUDED.system_confidence,
      severity = EXCLUDED.severity,
      attributes = EXCLUDED.attributes,
      updated_at = now()
  `, [
    rawId,
    connector.sourceId,
    observation.externalId,
    observation.type,
    observation.title.slice(0, 1_000),
    observation.summary || null,
    observation.occurredAt ?? null,
    observation.observedAt,
    observation.expiresAt ?? null,
    geometry,
    observation.locationLabel || null,
    observation.sourceConfidence ?? null,
    observation.severity ?? null,
    JSON.stringify(observation.attributes),
  ])
  return true
}

export async function runConnector(connector: ConnectorRecord): Promise<void> {
  const run = await database.query<{ id: string }>(`
    INSERT INTO intelligence.ingestion_runs (connector_id, status, started_at)
    VALUES ($1, 'running', now())
    RETURNING id
  `, [connector.id])
  const runId = run.rows[0]!.id
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), config.CONNECTOR_REQUEST_TIMEOUT_MS)

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json, application/geo+json, application/rss+xml, application/xml;q=0.9, text/xml;q=0.8',
      'User-Agent': config.CONNECTOR_USER_AGENT,
    }
    if (connector.etag) headers['If-None-Match'] = connector.etag
    if (connector.lastModified) headers['If-Modified-Since'] = connector.lastModified
    if (connector.sourceCode === 'NVD_CVE' && config.NVD_API_KEY) headers.apiKey = config.NVD_API_KEY

    const result = await fetchProvider(connector, { signal: controller.signal, headers })
    let accepted = 0
    await transaction(async (client) => {
      for (const observation of result.observations) {
        if (await storeObservation(client, connector, runId, observation, responseHeaders(result))) accepted += 1
      }
      const intervalSeconds = Math.max(60, Number(connector.configuration.interval_seconds ?? 900))
      await client.query(`
        UPDATE intelligence.source_connectors
        SET cursor_state = $1::jsonb, etag = $2, last_modified = $3,
          last_success_at = now(), last_error = NULL, consecutive_failures = 0,
          lease_until = NULL, next_run_at = now() + ($4 * interval '1 second')
        WHERE id = $5
      `, [
        JSON.stringify(result.cursorState ?? connector.cursorState),
        result.etag ?? connector.etag,
        result.lastModified ?? connector.lastModified,
        intervalSeconds,
        connector.id,
      ])
      await client.query(`
        UPDATE intelligence.ingestion_runs
        SET status = 'succeeded', finished_at = now(), fetched_count = $1,
          accepted_count = $2, checkpoint = $3::jsonb, metadata = $4::jsonb
        WHERE id = $5
      `, [
        result.observations.length,
        accepted,
        JSON.stringify(result.cursorState ?? connector.cursorState),
        JSON.stringify({ ...result.metadata, notModified: result.notModified ?? false }),
        runId,
      ])
      await client.query(`
        UPDATE intelligence.sources
        SET last_observation_at = CASE WHEN $1 > 0 THEN now() ELSE last_observation_at END,
          status = CASE WHEN status = 'degraded' THEN 'active' ELSE status END
        WHERE id = $2
      `, [accepted, connector.sourceId])
    })
    console.log(JSON.stringify({ level: 'info', message: 'connector completed', connector: connector.id, source: connector.sourceCode, fetched: result.observations.length, accepted }))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await transaction(async (client) => {
      await client.query(`
        UPDATE intelligence.source_connectors
        SET last_error_at = now(), last_error = $1,
          consecutive_failures = consecutive_failures + 1, lease_until = NULL,
          next_run_at = now() + (LEAST(3600, 30 * power(2, LEAST(consecutive_failures, 7))) * interval '1 second')
        WHERE id = $2
      `, [message.slice(0, 2_000), connector.id])
      await client.query(`
        UPDATE intelligence.ingestion_runs
        SET status = 'failed', finished_at = now(), error_summary = $1
        WHERE id = $2
      `, [message.slice(0, 2_000), runId])
      await client.query(`
        UPDATE intelligence.sources s
        SET status = 'degraded'
        FROM intelligence.source_connectors c
        WHERE c.id = $1 AND s.id = c.source_id AND c.consecutive_failures >= 2
      `, [connector.id])
    })
    console.error(JSON.stringify({ level: 'error', message: 'connector failed', connector: connector.id, source: connector.sourceCode, error: message }))
  } finally {
    clearTimeout(timeout)
  }
}
