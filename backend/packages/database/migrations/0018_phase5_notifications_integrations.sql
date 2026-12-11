-- Phase 5: Notifications, Integrations, and Guarded Automation

CREATE TABLE IF NOT EXISTS intelligence.notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  channel text NOT NULL CHECK (channel IN ('email','sms','webhook','teams','slack','pagerduty')),
  subject text,
  body text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  classification text NOT NULL DEFAULT 'internal',
  is_system boolean NOT NULL DEFAULT false,
  quiet_hours_start time,
  quiet_hours_end time,
  timezone text DEFAULT 'UTC',
  fallback_channel text,
  escalation_minutes int,
  rate_limit_per_hour int,
  created_by uuid REFERENCES core.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS intelligence.notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  template_id uuid REFERENCES intelligence.notification_templates(id) ON DELETE SET NULL,
  channel text NOT NULL,
  recipient text NOT NULL,
  subject text,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','queued','sent','delivered','failed','cancelled')),
  idempotency_key text,
  incident_id uuid REFERENCES intelligence.incidents(id) ON DELETE SET NULL,
  case_id uuid REFERENCES intelligence.cases(id) ON DELETE SET NULL,
  error text,
  retry_count int NOT NULL DEFAULT 0,
  sent_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  acknowledged_at timestamptz,
  acknowledged_by uuid REFERENCES core.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS notification_deliveries_idempotency_idx
  ON intelligence.notification_deliveries (owner_organization_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS intelligence.integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  integration_type text NOT NULL CHECK (integration_type IN ('webhook_outbound','sentinel','splunk','xsoar','servicenow','jira','email','sms','teams','slack','pagerduty','custom')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','error','disabled')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  credentials_ref text,
  last_tested_at timestamptz,
  last_error text,
  created_by uuid REFERENCES core.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS intelligence.playbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  version int NOT NULL DEFAULT 1,
  definition jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  risk_tier int NOT NULL DEFAULT 0 CHECK (risk_tier BETWEEN 0 AND 3),
  maintenance_window_start timestamptz,
  maintenance_window_end timestamptz,
  auto_suspend_after_failures int DEFAULT 5,
  canary_scope text,
  step_up_auth_required boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES core.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS intelligence.action_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  playbook_id uuid REFERENCES intelligence.playbooks(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  target text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','awaiting_approval','approved','running','succeeded','failed','cancelled','rolled_back')),
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb,
  approved_by uuid REFERENCES core.users(id),
  approved_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  error text,
  retry_count int NOT NULL DEFAULT 0,
  requires_second_approval boolean NOT NULL DEFAULT false,
  second_approved_by uuid REFERENCES core.users(id),
  second_approved_at timestamptz,
  created_by uuid REFERENCES core.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE intelligence.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.action_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY notification_templates_tenant ON intelligence.notification_templates
  FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = current_setting('app.organization_id', true)::uuid)
  WITH CHECK (owner_organization_id = current_setting('app.organization_id', true)::uuid);

CREATE POLICY notification_deliveries_tenant ON intelligence.notification_deliveries
  FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = current_setting('app.organization_id', true)::uuid)
  WITH CHECK (owner_organization_id = current_setting('app.organization_id', true)::uuid);

CREATE POLICY integrations_tenant ON intelligence.integrations
  FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = current_setting('app.organization_id', true)::uuid)
  WITH CHECK (owner_organization_id = current_setting('app.organization_id', true)::uuid);

CREATE POLICY playbooks_tenant ON intelligence.playbooks
  FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = current_setting('app.organization_id', true)::uuid)
  WITH CHECK (owner_organization_id = current_setting('app.organization_id', true)::uuid);

CREATE POLICY action_executions_tenant ON intelligence.action_executions
  FOR ALL TO watchgrid_tenant_runtime
  USING (owner_organization_id = current_setting('app.organization_id', true)::uuid)
  WITH CHECK (owner_organization_id = current_setting('app.organization_id', true)::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON
  intelligence.notification_templates,
  intelligence.notification_deliveries,
  intelligence.integrations,
  intelligence.playbooks,
  intelligence.action_executions
  TO watchgrid_tenant_runtime;
