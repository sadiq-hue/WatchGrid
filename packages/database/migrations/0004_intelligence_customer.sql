BEGIN;

ALTER TABLE core.organizations
  DROP CONSTRAINT IF EXISTS organizations_organization_type_check;

ALTER TABLE core.organizations
  ADD CONSTRAINT organizations_organization_type_check
  CHECK (organization_type IN (
    'individual',
    'enterprise',
    'security_provider',
    'data_partner',
    'intelligence_customer',
    'internal'
  ));

COMMIT;
