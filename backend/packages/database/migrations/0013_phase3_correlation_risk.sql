BEGIN;

-- Risk scoring fields on incidents
ALTER TABLE intelligence.incidents
  ADD COLUMN IF NOT EXISTS risk_score numeric(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS risk_factors jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS correlated_at timestamptz,
  ADD COLUMN IF NOT EXISTS duplicate_of uuid REFERENCES intelligence.incidents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_duplicate boolean NOT NULL DEFAULT false;

-- Watch-area alert tracking
ALTER TABLE intelligence.watch_areas
  ADD COLUMN IF NOT EXISTS alert_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_alert_at timestamptz,
  ADD COLUMN IF NOT EXISTS alert_threshold_score numeric(5,2) DEFAULT 50;

-- Incident-watch area intersections
CREATE TABLE IF NOT EXISTS intelligence.incident_watch_intersections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  watch_area_id uuid NOT NULL REFERENCES intelligence.watch_areas(id) ON DELETE CASCADE,
  intersection_type text NOT NULL DEFAULT 'contains' CHECK (intersection_type IN ('contains', 'intersects', 'within_distance')),
  distance_meters numeric,
  risk_contribution numeric(5,2) DEFAULT 0,
  evaluated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (incident_id, watch_area_id)
);

-- Asset exposure tracking
CREATE TABLE IF NOT EXISTS intelligence.asset_exposures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES intelligence.assets(id) ON DELETE CASCADE,
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  distance_meters numeric NOT NULL,
  exposure_score numeric(5,2) DEFAULT 0,
  exposure_factors jsonb NOT NULL DEFAULT '[]'::jsonb,
  evaluated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asset_id, incident_id)
);

-- Saved map views
CREATE TABLE IF NOT EXISTS intelligence.saved_map_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  center_lng numeric NOT NULL,
  center_lat numeric NOT NULL,
  zoom numeric NOT NULL DEFAULT 10,
  bearing numeric DEFAULT 0,
  pitch numeric DEFAULT 0,
  layer_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_shared boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX incident_watch_intersections_incident_idx ON intelligence.incident_watch_intersections (incident_id);
CREATE INDEX incident_watch_intersections_watch_idx ON intelligence.incident_watch_intersections (watch_area_id);
CREATE INDEX asset_exposures_asset_idx ON intelligence.asset_exposures (asset_id);
CREATE INDEX asset_exposures_incident_idx ON intelligence.asset_exposures (incident_id);
CREATE INDEX saved_map_views_org_idx ON intelligence.saved_map_views (owner_organization_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON intelligence.incident_watch_intersections, intelligence.asset_exposures, intelligence.saved_map_views TO watchgrid_tenant_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA intelligence TO watchgrid_tenant_runtime;

COMMIT;
