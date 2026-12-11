BEGIN;

ALTER TABLE core.organizations
  DROP CONSTRAINT organizations_status_check;

ALTER TABLE core.organizations
  ADD CONSTRAINT organizations_status_check
  CHECK (status IN ('pending', 'active', 'suspended', 'declined', 'closed')),
  ADD COLUMN intended_use text,
  ADD COLUMN requested_access_scope text[] NOT NULL DEFAULT '{}',
  ADD COLUMN review_note text,
  ADD COLUMN reviewed_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  ADD COLUMN reviewed_at timestamptz;

CREATE INDEX organizations_review_queue_idx
ON core.organizations (status, organization_type, created_at DESC)
WHERE organization_type <> 'internal';

UPDATE core.organizations
SET requested_access_scope = ARRAY['command_room'],
    intended_use = COALESCE(intended_use, 'Security intelligence and Command Room access requested during account registration.')
WHERE organization_type = 'intelligence_customer'
  AND cardinality(requested_access_scope) = 0;

COMMIT;