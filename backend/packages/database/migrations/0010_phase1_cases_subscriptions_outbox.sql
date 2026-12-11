BEGIN;

CREATE TABLE IF NOT EXISTS intelligence.cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  summary text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'contained', 'monitoring', 'resolved', 'closed', 'false_positive')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  assigned_analyst_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS intelligence.case_incidents (
  case_id uuid NOT NULL REFERENCES intelligence.cases(id) ON DELETE CASCADE,
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  linked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, incident_id)
);

CREATE TABLE IF NOT EXISTS intelligence.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  delivery_channel text NOT NULL DEFAULT 'webhook' CHECK (delivery_channel IN ('webhook', 'email', 'sse', 'none')),
  delivery_target text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cases_owner_idx ON intelligence.cases (owner_organization_id, status, severity);
CREATE INDEX subscriptions_owner_idx ON intelligence.subscriptions (owner_organization_id, is_active);

GRANT SELECT, INSERT, UPDATE, DELETE ON intelligence.cases, intelligence.case_incidents, intelligence.subscriptions TO watchgrid_tenant_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA intelligence TO watchgrid_tenant_runtime;

ALTER TABLE audit.outbox_events
  ADD COLUMN IF NOT EXISTS lease_owner text,
  ADD COLUMN IF NOT EXISTS lease_until timestamptz,
  ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_error text;

COMMIT;
