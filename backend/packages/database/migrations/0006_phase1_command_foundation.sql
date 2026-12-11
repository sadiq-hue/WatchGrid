BEGIN;

CREATE OR REPLACE FUNCTION core.current_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'watchgrid_tenant_runtime') THEN
    CREATE ROLE watchgrid_tenant_runtime NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA core, intelligence, audit TO watchgrid_tenant_runtime;
GRANT SELECT ON core.users, core.organizations, core.organization_memberships TO watchgrid_tenant_runtime;
GRANT SELECT, INSERT, UPDATE ON intelligence.sources, intelligence.source_connectors,
  intelligence.observations, intelligence.incidents, intelligence.incident_events,
  intelligence.incident_observations, intelligence.incident_relationships,
  intelligence.incident_tags, intelligence.tags TO watchgrid_tenant_runtime;
GRANT SELECT, INSERT ON audit.activity_log, audit.outbox_events TO watchgrid_tenant_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA core, intelligence, audit TO watchgrid_tenant_runtime;

ALTER TABLE intelligence.incidents
  DROP CONSTRAINT incidents_status_check;

ALTER TABLE intelligence.incidents
  ADD CONSTRAINT incidents_status_check CHECK (status IN (
    'new', 'triaged', 'acknowledged', 'investigating', 'contained', 'monitoring',
    'resolved', 'closed', 'false_positive', 'duplicate',
    'pending_review', 'under_verification', 'confirmed', 'archived', 'retracted'
  )),
  ADD COLUMN acknowledged_at timestamptz,
  ADD COLUMN assigned_at timestamptz,
  ADD COLUMN resolved_at timestamptz,
  ADD COLUMN closed_at timestamptz,
  ADD COLUMN sla_due_at timestamptz;

CREATE TABLE intelligence.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  asset_type text NOT NULL CHECK (asset_type IN ('facility', 'person', 'fleet', 'route', 'device', 'network', 'supplier', 'service', 'cyber_asset', 'other')),
  name text NOT NULL,
  description text,
  criticality text NOT NULL DEFAULT 'medium' CHECK (criticality IN ('low', 'medium', 'high', 'critical')),
  geometry geography(Geometry, 4326),
  operating_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX assets_owner_idx ON intelligence.assets (owner_organization_id, criticality, is_active);
CREATE INDEX assets_geometry_gix ON intelligence.assets USING gist (geometry);

CREATE TABLE intelligence.watch_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  geometry geography(Geometry, 4326) NOT NULL,
  event_types text[] NOT NULL DEFAULT '{}',
  minimum_severity text NOT NULL DEFAULT 'medium' CHECK (minimum_severity IN ('low', 'medium', 'high', 'critical')),
  minimum_confidence numeric(5,4) NOT NULL DEFAULT 0.6 CHECK (minimum_confidence BETWEEN 0 AND 1),
  notification_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_until IS NULL OR valid_until > valid_from)
);

CREATE INDEX watch_areas_owner_idx ON intelligence.watch_areas (owner_organization_id, is_active);
CREATE INDEX watch_areas_geometry_gix ON intelligence.watch_areas USING gist (geometry);

CREATE TABLE intelligence.incident_evidence (
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES core.files(id) ON DELETE RESTRICT,
  evidence_type text NOT NULL DEFAULT 'attachment' CHECK (evidence_type IN ('attachment', 'image', 'video', 'audio', 'document', 'log', 'statement', 'export')),
  description text,
  added_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (incident_id, file_id)
);

ALTER TABLE audit.outbox_events
  ADD COLUMN organization_id uuid REFERENCES core.organizations(id) ON DELETE CASCADE,
  ADD COLUMN event_version integer NOT NULL DEFAULT 1 CHECK (event_version > 0),
  ADD COLUMN claimed_at timestamptz,
  ADD COLUMN claim_owner text;

CREATE INDEX outbox_org_cursor_idx ON audit.outbox_events (organization_id, occurred_at, id);

CREATE TRIGGER touch_assets_updated_at
BEFORE UPDATE ON intelligence.assets
FOR EACH ROW EXECUTE FUNCTION core.touch_updated_at();

CREATE TRIGGER touch_watch_areas_updated_at
BEFORE UPDATE ON intelligence.watch_areas
FOR EACH ROW EXECUTE FUNCTION core.touch_updated_at();

ALTER TABLE intelligence.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.source_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.incident_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.incident_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.incident_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.incident_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.watch_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.incident_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.outbox_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY sources_tenant_select ON intelligence.sources FOR SELECT TO watchgrid_tenant_runtime
  USING (owner_organization_id IS NULL OR owner_organization_id = core.current_organization_id());
CREATE POLICY sources_tenant_write ON intelligence.sources FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = core.current_organization_id())
  WITH CHECK (owner_organization_id = core.current_organization_id());

CREATE POLICY connectors_tenant_select ON intelligence.source_connectors FOR SELECT TO watchgrid_tenant_runtime
  USING (EXISTS (
    SELECT 1 FROM intelligence.sources s WHERE s.id = source_id
      AND (s.owner_organization_id IS NULL OR s.owner_organization_id = core.current_organization_id())
  ));
CREATE POLICY connectors_tenant_write ON intelligence.source_connectors FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (
    SELECT 1 FROM intelligence.sources s WHERE s.id = source_id
      AND s.owner_organization_id = core.current_organization_id()
  ));

CREATE POLICY observations_tenant_select ON intelligence.observations FOR SELECT TO watchgrid_tenant_runtime
  USING (owner_organization_id IS NULL OR owner_organization_id = core.current_organization_id());
CREATE POLICY observations_tenant_write ON intelligence.observations FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = core.current_organization_id())
  WITH CHECK (owner_organization_id = core.current_organization_id());

CREATE POLICY incidents_tenant_select ON intelligence.incidents FOR SELECT TO watchgrid_tenant_runtime
  USING (owner_organization_id IS NULL OR owner_organization_id = core.current_organization_id());
CREATE POLICY incidents_tenant_write ON intelligence.incidents FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = core.current_organization_id())
  WITH CHECK (owner_organization_id = core.current_organization_id());

CREATE POLICY incident_events_tenant ON intelligence.incident_events FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()));
CREATE POLICY incident_observations_tenant ON intelligence.incident_observations FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()));
CREATE POLICY incident_relationships_tenant ON intelligence.incident_relationships FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = from_incident_id AND i.owner_organization_id = core.current_organization_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = from_incident_id AND i.owner_organization_id = core.current_organization_id()));
CREATE POLICY incident_tags_tenant ON intelligence.incident_tags FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()));

CREATE POLICY assets_tenant ON intelligence.assets FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = core.current_organization_id())
  WITH CHECK (owner_organization_id = core.current_organization_id());
CREATE POLICY watch_areas_tenant ON intelligence.watch_areas FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = core.current_organization_id())
  WITH CHECK (owner_organization_id = core.current_organization_id());
CREATE POLICY evidence_tenant ON intelligence.incident_evidence FOR ALL TO watchgrid_tenant_runtime
  USING (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM intelligence.incidents i WHERE i.id = incident_id AND i.owner_organization_id = core.current_organization_id()));
CREATE POLICY files_tenant ON core.files FOR ALL TO watchgrid_tenant_runtime
  USING (organization_id = core.current_organization_id())
  WITH CHECK (organization_id = core.current_organization_id());
CREATE POLICY activity_log_tenant ON audit.activity_log FOR SELECT TO watchgrid_tenant_runtime
  USING (organization_id = core.current_organization_id());
CREATE POLICY activity_log_insert ON audit.activity_log FOR INSERT TO watchgrid_tenant_runtime
  WITH CHECK (organization_id = core.current_organization_id());
CREATE POLICY outbox_tenant_select ON audit.outbox_events FOR SELECT TO watchgrid_tenant_runtime
  USING (organization_id = core.current_organization_id());
CREATE POLICY outbox_tenant_insert ON audit.outbox_events FOR INSERT TO watchgrid_tenant_runtime
  WITH CHECK (organization_id = core.current_organization_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON intelligence.assets, intelligence.watch_areas,
  intelligence.incident_evidence, core.files TO watchgrid_tenant_runtime;

COMMIT;
