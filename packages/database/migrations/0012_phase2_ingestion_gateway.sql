BEGIN;

-- Connector circuit breaker and retry fields
ALTER TABLE intelligence.source_connectors
  ADD COLUMN IF NOT EXISTS circuit_state text NOT NULL DEFAULT 'closed'
    CHECK (circuit_state IN ('closed', 'open', 'half_open')),
  ADD COLUMN IF NOT EXISTS circuit_opened_at timestamptz,
  ADD COLUMN IF NOT EXISTS circuit_failure_threshold integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS circuit_cooldown_seconds integer NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_success_at timestamptz,
  ADD COLUMN IF NOT EXISTS configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS credentials_ref text,
  ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;

-- Raw record quarantine tracking
ALTER TABLE intelligence.raw_records
  ADD COLUMN IF NOT EXISTS quarantined_at timestamptz,
  ADD COLUMN IF NOT EXISTS quarantine_reason text,
  ADD COLUMN IF NOT EXISTS redacted_payload jsonb,
  ADD COLUMN IF NOT EXISTS redaction_applied boolean NOT NULL DEFAULT false;

-- Ingestion run checkpoint and replay fields
ALTER TABLE intelligence.ingestion_runs
  ADD COLUMN IF NOT EXISTS replay_of uuid REFERENCES intelligence.ingestion_runs(id),
  ADD COLUMN IF NOT EXISTS checkpoint_cursor text,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

-- Webhook receipts for inbound ingestion
CREATE TABLE IF NOT EXISTS intelligence.ingest_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES intelligence.sources(id) ON DELETE CASCADE,
  connector_id uuid REFERENCES intelligence.source_connectors(id) ON DELETE SET NULL,
  idempotency_key text,
  payload_sha256 text NOT NULL,
  validation_status text NOT NULL DEFAULT 'pending'
    CHECK (validation_status IN ('pending', 'accepted', 'rejected', 'quarantined')),
  validation_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_record_id uuid REFERENCES intelligence.raw_records(id) ON DELETE SET NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  status text NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'processing', 'completed', 'failed', 'dead_lettered')),
  error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX ingest_receipts_source_idx ON intelligence.ingest_receipts (source_id, received_at DESC);
CREATE INDEX ingest_receipts_idempotency_idx ON intelligence.ingest_receipts (idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Source freshness tracking
ALTER TABLE intelligence.sources
  ADD COLUMN IF NOT EXISTS freshness_status text NOT NULL DEFAULT 'unknown'
    CHECK (freshness_status IN ('fresh', 'stale', 'delayed', 'offline', 'unknown')),
  ADD COLUMN IF NOT EXISTS freshness_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS freshness_sla_minutes integer;

-- File drop storage references
CREATE TABLE IF NOT EXISTS intelligence.file_drops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES intelligence.sources(id) ON DELETE CASCADE,
  connector_id uuid REFERENCES intelligence.source_connectors(id) ON DELETE SET NULL,
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL,
  storage_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  ingestion_run_id uuid REFERENCES intelligence.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  error text
);

CREATE INDEX file_drops_source_idx ON intelligence.file_drops (source_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON intelligence.ingest_receipts, intelligence.file_drops TO watchgrid_tenant_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA intelligence TO watchgrid_tenant_runtime;

COMMIT;
