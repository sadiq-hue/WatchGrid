BEGIN;

ALTER TABLE intelligence.assets
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN archived_by uuid REFERENCES core.users(id) ON DELETE SET NULL;

ALTER TABLE intelligence.watch_areas
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN archived_by uuid REFERENCES core.users(id) ON DELETE SET NULL;

ALTER TABLE intelligence.assets
  ADD CONSTRAINT assets_archive_state_check
  CHECK ((is_active AND archived_at IS NULL) OR (NOT is_active));

ALTER TABLE intelligence.watch_areas
  ADD CONSTRAINT watch_areas_archive_state_check
  CHECK ((is_active AND archived_at IS NULL) OR (NOT is_active));

CREATE INDEX assets_active_geometry_gix
  ON intelligence.assets USING gist (geometry)
  WHERE is_active = true AND geometry IS NOT NULL;

CREATE INDEX watch_areas_active_geometry_gix
  ON intelligence.watch_areas USING gist (geometry)
  WHERE is_active = true;

COMMIT;
