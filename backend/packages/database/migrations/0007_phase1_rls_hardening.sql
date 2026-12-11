BEGIN;

GRANT SELECT ON intelligence.raw_records, intelligence.ingestion_runs, intelligence.tags TO watchgrid_tenant_runtime;

ALTER TABLE intelligence.raw_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.ingestion_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY raw_records_tenant_select ON intelligence.raw_records FOR SELECT TO watchgrid_tenant_runtime
  USING (EXISTS (
    SELECT 1 FROM intelligence.sources s WHERE s.id = source_id
      AND (s.owner_organization_id IS NULL OR s.owner_organization_id = core.current_organization_id())
  ));

CREATE POLICY ingestion_runs_tenant_select ON intelligence.ingestion_runs FOR SELECT TO watchgrid_tenant_runtime
  USING (EXISTS (
    SELECT 1 FROM intelligence.source_connectors c
    JOIN intelligence.sources s ON s.id = c.source_id
    WHERE c.id = connector_id
      AND (s.owner_organization_id IS NULL OR s.owner_organization_id = core.current_organization_id())
  ));

COMMIT;
