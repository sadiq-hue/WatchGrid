BEGIN;

ALTER TABLE marketplace.service_categories
  ADD COLUMN service_examples text[] NOT NULL DEFAULT '{}',
  ADD COLUMN availability_note text;

ALTER TABLE marketplace.provider_profiles
  ADD COLUMN headquarters_address_id uuid REFERENCES core.addresses(id) ON DELETE SET NULL,
  ADD COLUMN public_email citext,
  ADD COLUMN public_phone text,
  ADD COLUMN public_contact_name text,
  ADD COLUMN public_contact_role text;

ALTER TABLE marketplace.service_listings
  ADD COLUMN certifications text[] NOT NULL DEFAULT '{}';

CREATE UNIQUE INDEX provider_service_areas_label_idx
ON marketplace.provider_service_areas (provider_id, lower(label));

CREATE INDEX service_listings_public_idx
ON marketplace.service_listings (category_id, published_at DESC)
WHERE is_active = true AND published_at IS NOT NULL;

CREATE INDEX service_listings_search_idx
ON marketplace.service_listings
USING gin (to_tsvector('english', name || ' ' || description));

CREATE INDEX provider_profiles_public_idx
ON marketplace.provider_profiles (verification_status, is_active, updated_at DESC);

INSERT INTO marketplace.service_categories (
  slug, name, description, icon, service_examples,
  verification_requirements, availability_note, sort_order
) VALUES
  ('close-protection', 'Close Protection', 'Executive, personal, VIP, and delegation protection', 'UserCheck',
    ARRAY['Executive protection', 'VIP protection', 'Protective transport coordination'],
    '["Company registration", "PSRA close protection licence", "Personnel certifications", "Professional liability insurance"]'::jsonb,
    'Provider coverage and notice periods apply.', 10),
  ('event-security', 'Event Security', 'Conferences, concerts, weddings, and corporate functions', 'Users',
    ARRAY['Conference security', 'Crowd management', 'Event access control'],
    '["Company registration", "PSRA event security licence", "Crowd management certification", "Public liability insurance"]'::jsonb,
    'Advance booking is required for most events.', 20),
  ('guarding', 'Guarding & Site Security', 'Static, residential, commercial, and industrial security', 'Shield',
    ARRAY['Static guarding', 'Mobile patrols', 'Temporary site security'],
    '["Company registration", "PSRA guarding licence", "Personnel vetting", "Public liability insurance"]'::jsonb,
    'Coverage varies by service area and shift requirements.', 30),
  ('consulting', 'Security Consulting', 'Risk assessments, audits, planning, and policy development', 'Briefcase',
    ARRAY['Security risk assessments', 'Security audits', 'Policy development'],
    '["Company registration", "Professional indemnity insurance", "Consultant certifications", "Experience portfolio"]'::jsonb,
    'Remote and on-site engagements are available.', 40),
  ('technical', 'Technical Security', 'CCTV, access control, alarms, and intrusion detection', 'Wrench',
    ARRAY['CCTV installation', 'Access control systems', 'Alarm integration'],
    '["Company registration", "Technical certifications", "Installation licences", "Professional liability insurance"]'::jsonb,
    'A site survey is normally required before quotation.', 50),
  ('specialist', 'Specialist Security', 'K9, maritime, aviation, and other specialist services', 'Zap',
    ARRAY['K9 detection', 'Maritime security', 'Specialist response support'],
    '["Company registration", "Specialist operating licence", "Personnel certifications", "Specialist liability insurance"]'::jsonb,
    'Availability is subject to specialist team capacity.', 60)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  service_examples = EXCLUDED.service_examples,
  verification_requirements = EXCLUDED.verification_requirements,
  availability_note = EXCLUDED.availability_note,
  sort_order = EXCLUDED.sort_order;

COMMIT;
