BEGIN;

CREATE TABLE core.auth_credentials (
  user_id uuid PRIMARY KEY REFERENCES core.users(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  password_changed_at timestamptz NOT NULL DEFAULT now(),
  failed_login_attempts integer NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER touch_updated_at
BEFORE UPDATE ON core.auth_credentials
FOR EACH ROW EXECUTE FUNCTION core.touch_updated_at();

CREATE TABLE core.auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES core.users(id) ON DELETE CASCADE,
  refresh_token_hash char(64) NOT NULL UNIQUE,
  user_agent text,
  ip_address inet,
  expires_at timestamptz NOT NULL,
  last_used_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);

CREATE INDEX auth_sessions_user_idx ON core.auth_sessions (user_id, expires_at DESC);
CREATE INDEX auth_sessions_active_idx ON core.auth_sessions (refresh_token_hash) WHERE revoked_at IS NULL;

CREATE TABLE core.identity_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES core.users(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);

CREATE INDEX identity_tokens_active_idx ON core.identity_tokens (user_id, purpose, expires_at)
WHERE consumed_at IS NULL;

CREATE TABLE core.organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  email citext NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'analyst', 'operator', 'procurement', 'provider_manager', 'developer', 'viewer')),
  permissions text[] NOT NULL DEFAULT '{}',
  token_hash char(64) NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES core.users(id),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);

CREATE UNIQUE INDEX organization_invitations_pending_idx
ON core.organization_invitations (organization_id, email)
WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX organization_memberships_user_idx
ON core.organization_memberships (user_id, status);

COMMIT;
