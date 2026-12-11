BEGIN;

-- Case templates
CREATE TABLE IF NOT EXISTS intelligence.case_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  category text NOT NULL CHECK (category IN ('robbery', 'access_breach', 'insider_threat', 'fraud', 'vandalism', 'trespass', 'other')),
  default_severity text NOT NULL DEFAULT 'medium' CHECK (default_severity IN ('low', 'medium', 'high', 'critical')),
  default_status text NOT NULL DEFAULT 'open' CHECK (default_status IN ('open', 'investigating', 'contained', 'monitoring', 'resolved', 'closed', 'false_positive')),
  sla_hours integer NOT NULL DEFAULT 24,
  checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  owner_organization_id uuid REFERENCES core.organizations(id) ON DELETE CASCADE,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Case SLA tracking
ALTER TABLE intelligence.cases
  ADD COLUMN IF NOT EXISTS sla_due_at timestamptz,
  ADD COLUMN IF NOT EXISTS sla_breached boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES intelligence.case_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS disposition text,
  ADD COLUMN IF NOT EXISTS closed_at timestamptz,
  ADD COLUMN IF NOT EXISTS closed_by uuid REFERENCES core.users(id) ON DELETE SET NULL;

-- Case timeline events
CREATE TABLE IF NOT EXISTS intelligence.case_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES intelligence.cases(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('created', 'status_changed', 'assigned', 'note_added', 'evidence_added', 'incident_linked', 'incident_unlinked', 'severity_changed', 'sla_breached', 'closed', 'reopened')),
  description text NOT NULL,
  actor_user_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX case_events_case_idx ON intelligence.case_events (case_id, occurred_at DESC);

-- Evidence tags
ALTER TABLE core.files
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS retention_until timestamptz;

-- Case evidence linking (beyond incident_evidence)
CREATE TABLE IF NOT EXISTS intelligence.case_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES intelligence.cases(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES core.files(id) ON DELETE CASCADE,
  evidence_type text NOT NULL DEFAULT 'attachment' CHECK (evidence_type IN ('attachment', 'image', 'video', 'audio', 'document', 'log', 'statement', 'screenshot')),
  classification text NOT NULL DEFAULT 'confidential' CHECK (classification IN ('public', 'internal', 'confidential', 'restricted')),
  added_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  UNIQUE (case_id, file_id)
);

CREATE INDEX case_evidence_case_idx ON intelligence.case_evidence (case_id);

-- Seed system case templates
INSERT INTO intelligence.case_templates (name, description, category, default_severity, sla_hours, checklist, is_system) VALUES
  ('Robbery Investigation', 'Standard template for robbery incidents including theft, burglary, and armed robbery', 'robbery', 'high', 24, '["Verify incident report", "Collect witness statements", "Review CCTV footage", "Identify suspects", "Document stolen items", "Coordinate with law enforcement", "Prepare incident report"]'::jsonb, true),
  ('Access Breach', 'Template for unauthorized access incidents including tailgating, credential theft, and perimeter breaches', 'access_breach', 'high', 12, '["Identify breach point", "Review access logs", "Check credential compromise", "Notify affected parties", "Implement interim controls", "Document timeline", "Prepare remediation plan"]'::jsonb, true),
  ('Insider Threat', 'Template for insider threat investigations including data theft, sabotage, and policy violations', 'insider_threat', 'critical', 8, '["Preserve evidence", "Review user activity logs", "Interview witnesses", "Assess data exposure", "Coordinate with HR/Legal", "Implement access restrictions", "Prepare investigation report"]'::jsonb, true),
  ('Fraud Investigation', 'Template for fraud cases including financial fraud, identity theft, and document forgery', 'fraud', 'high', 48, '["Document financial impact", "Collect transaction records", "Identify involved parties", "Review audit trails", "Coordinate with finance/legal", "Prepare fraud report", "Implement controls"]'::jsonb, true),
  ('Vandalism', 'Template for vandalism and property damage incidents', 'vandalism', 'medium', 72, '["Document damage", "Collect evidence (photos, CCTV)", "Estimate repair costs", "Identify suspects", "File police report", "Prepare incident report"]'::jsonb, true),
  ('Trespass', 'Template for unauthorized entry incidents', 'trespass', 'medium', 24, '["Document entry point", "Review access logs", "Identify individual", "Assess security gaps", "Implement controls", "Prepare incident report"]'::jsonb, true)
ON CONFLICT (name) DO NOTHING;

GRANT SELECT, INSERT, UPDATE, DELETE ON intelligence.case_templates, intelligence.case_events, intelligence.case_evidence TO watchgrid_tenant_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA intelligence TO watchgrid_tenant_runtime;

COMMIT;
