BEGIN;
-- Fix RLS for raw_records (was missing INSERT)
GRANT INSERT, UPDATE, DELETE ON intelligence.raw_records TO watchgrid_tenant_runtime;
GRANT INSERT, UPDATE, DELETE ON intelligence.ingest_receipts, intelligence.file_drops TO watchgrid_tenant_runtime;
DROP POLICY IF EXISTS raw_records_tenant_insert ON intelligence.raw_records;
CREATE POLICY raw_records_tenant_insert ON intelligence.raw_records
  FOR INSERT TO watchgrid_tenant_runtime
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.sources s WHERE s.id = raw_records.source_id AND (s.owner_organization_id IS NULL OR s.owner_organization_id = core.current_organization_id())));

-- Fix RLS for ingestion_runs (was missing INSERT)
GRANT INSERT ON intelligence.ingestion_runs TO watchgrid_tenant_runtime;
DROP POLICY IF EXISTS ingestion_runs_tenant_insert ON intelligence.ingestion_runs;
CREATE POLICY ingestion_runs_tenant_insert ON intelligence.ingestion_runs
  FOR INSERT TO watchgrid_tenant_runtime
  WITH CHECK (true);

-- Fix RLS for source_connectors (write policy was too restrictive)
DROP POLICY IF EXISTS connectors_tenant_write ON intelligence.source_connectors;
CREATE POLICY connectors_tenant_write ON intelligence.source_connectors
  FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (SELECT 1 FROM intelligence.sources s WHERE s.id = source_connectors.source_id AND (s.owner_organization_id IS NULL OR s.owner_organization_id = core.current_organization_id())))
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.sources s WHERE s.id = source_connectors.source_id AND (s.owner_organization_id IS NULL OR s.owner_organization_id = core.current_organization_id())));
COMMIT;
