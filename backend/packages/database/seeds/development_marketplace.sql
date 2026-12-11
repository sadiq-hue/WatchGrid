BEGIN;

-- Fictional development records. Production provider verification must use the review workflow.
INSERT INTO core.organizations (id, organization_type, legal_name, trading_name, registration_number, website, status, settings)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'security_provider', 'Sentinel Demonstration Services Ltd.', 'Sentinel Demo', 'DEMO/SEC/001', 'https://sentinel.example', 'active', '{"developmentSeed":true}'),
  ('11111111-1111-4111-8111-222222222222', 'security_provider', 'Coastal Demonstration Security Ltd.', 'Coastal Demo', 'DEMO/SEC/002', 'https://coastal.example', 'active', '{"developmentSeed":true}'),
  ('11111111-1111-4111-8111-333333333333', 'security_provider', 'Rift Demonstration Consulting Ltd.', 'Rift Demo', 'DEMO/SEC/003', 'https://rift.example', 'active', '{"developmentSeed":true}')
ON CONFLICT (id) DO UPDATE SET legal_name = EXCLUDED.legal_name, trading_name = EXCLUDED.trading_name,
  registration_number = EXCLUDED.registration_number, website = EXCLUDED.website, status = EXCLUDED.status;

INSERT INTO core.addresses (id, organization_id, label, address_line_1, city, country_code, location)
VALUES
  ('21111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Headquarters', 'Westlands Demonstration Centre', 'Nairobi', 'KE', ST_SetSRID(ST_MakePoint(36.8082, -1.2687), 4326)::geography),
  ('21111111-1111-4111-8111-222222222222', '11111111-1111-4111-8111-222222222222', 'Headquarters', 'Port Demonstration Centre', 'Mombasa', 'KE', ST_SetSRID(ST_MakePoint(39.6682, -4.0435), 4326)::geography),
  ('21111111-1111-4111-8111-333333333333', '11111111-1111-4111-8111-333333333333', 'Headquarters', 'Karen Demonstration Centre', 'Nairobi', 'KE', ST_SetSRID(ST_MakePoint(36.7129, -1.3197), 4326)::geography)
ON CONFLICT (id) DO UPDATE SET address_line_1 = EXCLUDED.address_line_1, city = EXCLUDED.city, location = EXCLUDED.location;

INSERT INTO marketplace.provider_profiles (
  organization_id, company_type, description, established_year, employee_count,
  psra_licence_number, psra_licence_expiry, verification_status, tier,
  response_time_hours, acceptance_rate, is_active, verified_at,
  headquarters_address_id, public_email, public_phone, public_contact_name, public_contact_role
) VALUES
  ('11111111-1111-4111-8111-111111111111', 'private_security_company', 'Fictional development provider offering executive protection, event security, and guarding services for marketplace testing.', 2018, 247, 'DEMO-PSRA-001', '2027-12-31', 'verified', 'premium', 2.3, 89, true, now(), '21111111-1111-4111-8111-111111111111', 'operations@sentinel.example', '+254 700 000 101', 'Demo Operations Desk', 'Operations'),
  ('11111111-1111-4111-8111-222222222222', 'private_security_company', 'Fictional development provider focused on coastal events, facilities, and specialist maritime environments.', 2020, 89, 'DEMO-PSRA-002', '2027-06-30', 'verified', 'standard', 3.1, 82, true, now(), '21111111-1111-4111-8111-222222222222', 'operations@coastal.example', '+254 700 000 202', 'Demo Coastal Desk', 'Operations'),
  ('11111111-1111-4111-8111-333333333333', 'private_security_company', 'Fictional development consultancy for risk assessments, security audits, and policy design.', 2019, 12, 'DEMO-PSRA-003', '2027-03-15', 'verified', 'premium', 1.8, 91, true, now(), '21111111-1111-4111-8111-333333333333', 'advisory@rift.example', '+254 700 000 303', 'Demo Advisory Desk', 'Principal Consultant')
ON CONFLICT (organization_id) DO UPDATE SET description = EXCLUDED.description, employee_count = EXCLUDED.employee_count,
  verification_status = EXCLUDED.verification_status, tier = EXCLUDED.tier, headquarters_address_id = EXCLUDED.headquarters_address_id,
  public_email = EXCLUDED.public_email, public_phone = EXCLUDED.public_phone, public_contact_name = EXCLUDED.public_contact_name,
  public_contact_role = EXCLUDED.public_contact_role, is_active = true;

INSERT INTO marketplace.provider_service_areas (id, provider_id, label, country_code, is_active)
VALUES
  ('31111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Nairobi', 'KE', true),
  ('31111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', 'Mombasa', 'KE', true),
  ('31111111-1111-4111-8111-111111111113', '11111111-1111-4111-8111-111111111111', 'Kampala', 'UG', true),
  ('31111111-1111-4111-8111-222222222221', '11111111-1111-4111-8111-222222222222', 'Mombasa', 'KE', true),
  ('31111111-1111-4111-8111-222222222222', '11111111-1111-4111-8111-222222222222', 'Kilifi', 'KE', true),
  ('31111111-1111-4111-8111-222222222223', '11111111-1111-4111-8111-222222222222', 'Lamu', 'KE', true),
  ('31111111-1111-4111-8111-333333333331', '11111111-1111-4111-8111-333333333333', 'Nairobi', 'KE', true),
  ('31111111-1111-4111-8111-333333333332', '11111111-1111-4111-8111-333333333333', 'Nakuru', 'KE', true),
  ('31111111-1111-4111-8111-333333333333', '11111111-1111-4111-8111-333333333333', 'Remote', 'KE', true)
ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label, country_code = EXCLUDED.country_code, is_active = true;

INSERT INTO marketplace.service_listings (
  id, provider_id, category_id, name, description, availability_type, notice_period_hours,
  pricing_model, base_price, currency, indicative_only, minimum_personnel, maximum_personnel,
  specialisations, certifications, equipment, requirements, is_active, published_at
) VALUES
  ('41111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', (SELECT id FROM marketplace.service_categories WHERE slug = 'close-protection'), 'Executive Protection Detail', 'Protective team planning, advance work, secure transport coordination, and close protection personnel.', 'on_call', 24, 'daily', 120000, 'KES', true, 2, 8, ARRAY['Close Protection', 'Advanced Driving', 'First Aid'], ARRAY['PSRA Close Protection'], ARRAY['Communications equipment', 'Medical kit', 'GPS tracking'], ARRAY['Itinerary review', 'Risk briefing'], true, now()),
  ('41111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', (SELECT id FROM marketplace.service_categories WHERE slug = 'event-security'), 'Conference Security Package', 'Access control, perimeter coordination, crowd safety, and incident response planning for business events.', 'event_based', 72, 'event', 850000, 'KES', true, 10, 50, ARRAY['Event Security', 'Crowd Management'], ARRAY['PSRA Event Security'], ARRAY['Communications network', 'Screening equipment'], ARRAY['Venue plan', 'Attendance estimate'], true, now()),
  ('41111111-1111-4111-8111-222222222221', '11111111-1111-4111-8111-222222222222', (SELECT id FROM marketplace.service_categories WHERE slug = 'event-security'), 'Coastal Event Security', 'Security coordination for coastal conferences, festivals, and private events.', 'event_based', 96, 'event', 1100000, 'KES', true, 15, 80, ARRAY['Crowd Management', 'Coastal Operations'], ARRAY['PSRA Event Security'], ARRAY['Communications equipment', 'Mobile command post'], ARRAY['Venue inspection', 'Emergency plan'], true, now()),
  ('41111111-1111-4111-8111-222222222222', '11111111-1111-4111-8111-222222222222', (SELECT id FROM marketplace.service_categories WHERE slug = 'guarding'), 'Port Facility Guarding', 'Shift-based access control and guarding support for logistics and coastal facilities.', 'full_time', 168, 'monthly', 420000, 'KES', true, 4, 30, ARRAY['Facility Guarding', 'Access Control'], ARRAY['PSRA Guarding'], ARRAY['Patrol equipment', 'Incident logs'], ARRAY['Site survey', 'Shift plan'], true, now()),
  ('41111111-1111-4111-8111-333333333331', '11111111-1111-4111-8111-333333333333', (SELECT id FROM marketplace.service_categories WHERE slug = 'consulting'), 'Enterprise Security Risk Assessment', 'Structured threat, vulnerability, and control assessment with a prioritized remediation roadmap.', 'part_time', 120, 'custom', NULL, 'KES', true, 1, 4, ARRAY['Risk Assessment', 'Security Audit'], ARRAY['CPP', 'PSP'], ARRAY['Assessment toolkit'], ARRAY['Management interviews', 'Site access'], true, now())
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description,
  base_price = EXCLUDED.base_price, is_active = true, published_at = EXCLUDED.published_at;

INSERT INTO marketplace.listing_service_areas (listing_id, service_area_id)
VALUES
  ('41111111-1111-4111-8111-111111111111', '31111111-1111-4111-8111-111111111111'),
  ('41111111-1111-4111-8111-111111111111', '31111111-1111-4111-8111-111111111112'),
  ('41111111-1111-4111-8111-111111111112', '31111111-1111-4111-8111-111111111111'),
  ('41111111-1111-4111-8111-111111111112', '31111111-1111-4111-8111-111111111113'),
  ('41111111-1111-4111-8111-222222222221', '31111111-1111-4111-8111-222222222221'),
  ('41111111-1111-4111-8111-222222222221', '31111111-1111-4111-8111-222222222222'),
  ('41111111-1111-4111-8111-222222222222', '31111111-1111-4111-8111-222222222221'),
  ('41111111-1111-4111-8111-333333333331', '31111111-1111-4111-8111-333333333331'),
  ('41111111-1111-4111-8111-333333333331', '31111111-1111-4111-8111-333333333333')
ON CONFLICT DO NOTHING;

COMMIT;
