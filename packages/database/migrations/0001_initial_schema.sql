BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS intelligence;
CREATE SCHEMA IF NOT EXISTS marketplace;
CREATE SCHEMA IF NOT EXISTS developer;
CREATE SCHEMA IF NOT EXISTS audit;

CREATE OR REPLACE FUNCTION core.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Identity, tenancy, files, and shared locations.
CREATE TABLE core.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject text UNIQUE,
  email citext NOT NULL UNIQUE,
  phone text,
  full_name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended', 'disabled')),
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_type text NOT NULL CHECK (organization_type IN ('individual', 'enterprise', 'security_provider', 'data_partner', 'internal')),
  legal_name text NOT NULL,
  trading_name text,
  registration_number text,
  tax_id text,
  industry text,
  website text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
  default_currency char(3) NOT NULL DEFAULT 'KES',
  timezone text NOT NULL DEFAULT 'Africa/Nairobi',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.organization_memberships (
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES core.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'analyst', 'operator', 'procurement', 'provider_manager', 'developer', 'viewer')),
  permissions text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE core.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES core.organizations(id) ON DELETE CASCADE,
  label text,
  address_line_1 text NOT NULL,
  address_line_2 text,
  city text NOT NULL,
  region text,
  postal_code text,
  country_code char(2) NOT NULL,
  location geography(Point, 4326),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX addresses_location_gix ON core.addresses USING gist (location);

CREATE TABLE core.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES core.organizations(id) ON DELETE CASCADE,
  uploaded_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  storage_key text NOT NULL UNIQUE,
  original_name text NOT NULL,
  media_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  sha256 char(64) NOT NULL,
  classification text NOT NULL DEFAULT 'private' CHECK (classification IN ('public', 'internal', 'confidential', 'restricted')),
  malware_scan_status text NOT NULL DEFAULT 'pending' CHECK (malware_scan_status IN ('pending', 'clean', 'blocked', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE core.sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  address_id uuid REFERENCES core.addresses(id) ON DELETE SET NULL,
  name text NOT NULL,
  site_type text NOT NULL CHECK (site_type IN ('office', 'facility', 'venue', 'residential', 'industrial', 'retail', 'construction', 'event', 'other')),
  risk_level text CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  risk_factors text[] NOT NULL DEFAULT '{}',
  operating_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE core.access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_name text NOT NULL,
  contact_name text NOT NULL,
  email citext NOT NULL,
  phone text NOT NULL,
  applicant_role text NOT NULL CHECK (applicant_role IN ('individual', 'corporate', 'provider', 'developer')),
  desired_access text NOT NULL,
  intended_use text NOT NULL,
  terms_accepted_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'approved', 'declined', 'converted')),
  assigned_reviewer_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  reviewer_note text,
  converted_user_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  converted_organization_id uuid REFERENCES core.organizations(id) ON DELETE SET NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX access_requests_status_idx ON core.access_requests (status, submitted_at);

-- Intelligence sources and ingestion. Raw records are immutable evidence inputs.
CREATE TABLE intelligence.sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid REFERENCES core.organizations(id) ON DELETE SET NULL,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('osint', 'government_open_data', 'ngo', 'news', 'social', 'telemetry', 'contributor', 'partner', 'internal')),
  homepage_url text,
  api_base_url text,
  documentation_url text,
  license_name text,
  license_url text,
  attribution_text text,
  terms_url text,
  redistribution_allowed boolean NOT NULL DEFAULT false,
  commercial_use_allowed boolean NOT NULL DEFAULT false,
  geographic_coverage jsonb NOT NULL DEFAULT '{}'::jsonb,
  update_frequency interval,
  default_reliability numeric(5,4) CHECK (default_reliability BETWEEN 0 AND 1),
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'testing', 'active', 'degraded', 'paused', 'retired')),
  public_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE intelligence.source_connectors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES intelligence.sources(id) ON DELETE CASCADE,
  connector_type text NOT NULL CHECK (connector_type IN ('rest', 'websocket', 'rss', 'atom', 'csv', 'geojson', 'scraper', 'webhook', 'manual')),
  schedule_cron text,
  cursor_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  secret_reference text,
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  last_success_at timestamptz,
  last_error_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE intelligence.ingestion_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connector_id uuid NOT NULL REFERENCES intelligence.source_connectors(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'partial', 'failed', 'cancelled')),
  started_at timestamptz,
  finished_at timestamptz,
  fetched_count integer NOT NULL DEFAULT 0 CHECK (fetched_count >= 0),
  accepted_count integer NOT NULL DEFAULT 0 CHECK (accepted_count >= 0),
  rejected_count integer NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
  checkpoint jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE intelligence.raw_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES intelligence.sources(id),
  ingestion_run_id uuid REFERENCES intelligence.ingestion_runs(id) ON DELETE SET NULL,
  external_id text,
  canonical_url text,
  source_published_at timestamptz,
  retrieved_at timestamptz NOT NULL DEFAULT now(),
  content_language text,
  payload jsonb NOT NULL,
  payload_sha256 char(64) NOT NULL,
  validation_status text NOT NULL DEFAULT 'pending' CHECK (validation_status IN ('pending', 'accepted', 'rejected', 'quarantined')),
  validation_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (source_id, external_id),
  UNIQUE (source_id, payload_sha256)
);

CREATE INDEX raw_records_retrieved_idx ON intelligence.raw_records (retrieved_at DESC);

CREATE TABLE intelligence.observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_record_id uuid REFERENCES intelligence.raw_records(id) ON DELETE SET NULL,
  source_id uuid NOT NULL REFERENCES intelligence.sources(id),
  observation_type text NOT NULL,
  title text NOT NULL,
  summary text,
  occurred_at timestamptz,
  observed_at timestamptz NOT NULL,
  expires_at timestamptz,
  location geography(Geometry, 4326),
  location_label text,
  source_confidence numeric(5,4) CHECK (source_confidence BETWEEN 0 AND 1),
  system_confidence numeric(5,4) CHECK (system_confidence BETWEEN 0 AND 1),
  verification_state text NOT NULL DEFAULT 'unverified' CHECK (verification_state IN ('unverified', 'corroborated', 'analyst_verified', 'disputed', 'retracted')),
  sensitivity text NOT NULL DEFAULT 'internal' CHECK (sensitivity IN ('public', 'internal', 'confidential', 'restricted')),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX observations_location_gix ON intelligence.observations USING gist (location);
CREATE INDEX observations_time_idx ON intelligence.observations (observed_at DESC);
CREATE INDEX observations_state_idx ON intelligence.observations (verification_state, observation_type);

CREATE TABLE intelligence.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  title text NOT NULL,
  summary text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'under_verification', 'investigating', 'monitoring', 'confirmed', 'resolved', 'archived', 'retracted')),
  confidence numeric(5,4) NOT NULL DEFAULT 0 CHECK (confidence BETWEEN 0 AND 1),
  occurred_at timestamptz,
  first_observed_at timestamptz NOT NULL,
  last_observed_at timestamptz NOT NULL,
  location geography(Geometry, 4326),
  location_label text,
  assigned_analyst_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  sensitivity text NOT NULL DEFAULT 'internal' CHECK (sensitivity IN ('public', 'internal', 'confidential', 'restricted')),
  is_simulated boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (last_observed_at >= first_observed_at)
);

CREATE INDEX incidents_location_gix ON intelligence.incidents USING gist (location);
CREATE INDEX incidents_status_idx ON intelligence.incidents (status, severity, last_observed_at DESC);

CREATE TABLE intelligence.incident_observations (
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  observation_id uuid NOT NULL REFERENCES intelligence.observations(id) ON DELETE RESTRICT,
  relationship text NOT NULL DEFAULT 'supports' CHECK (relationship IN ('supports', 'contradicts', 'context', 'duplicate')),
  analyst_note text,
  linked_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  linked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (incident_id, observation_id)
);

CREATE TABLE intelligence.incident_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  description text NOT NULL,
  actor_user_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  event_time timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE intelligence.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name citext NOT NULL UNIQUE,
  description text
);

CREATE TABLE intelligence.incident_tags (
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES intelligence.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (incident_id, tag_id)
);

CREATE TABLE intelligence.incident_relationships (
  from_incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  to_incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE CASCADE,
  relationship text NOT NULL CHECK (relationship IN ('related', 'duplicate', 'caused_by', 'follow_up', 'contradicts')),
  confidence numeric(5,4) CHECK (confidence BETWEEN 0 AND 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (from_incident_id, to_incident_id, relationship),
  CHECK (from_incident_id <> to_incident_id)
);

CREATE TABLE intelligence.alert_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  status text NOT NULL CHECK (status IN ('elevated', 'active_monitoring', 'degraded_coverage', 'inactive')),
  boundary geography(Polygon, 4326) NOT NULL,
  coverage_info text,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  created_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX alert_zones_boundary_gix ON intelligence.alert_zones USING gist (boundary);

CREATE TABLE intelligence.infrastructure_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  node_type text NOT NULL,
  location geography(Point, 4326) NOT NULL,
  status text NOT NULL CHECK (status IN ('operational', 'degraded', 'offline', 'maintenance')),
  uptime_percent numeric(6,3) CHECK (uptime_percent BETWEEN 0 AND 100),
  latency_ms integer CHECK (latency_ms >= 0),
  last_heartbeat_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX infrastructure_nodes_location_gix ON intelligence.infrastructure_nodes USING gist (location);

CREATE TABLE intelligence.network_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_node_id uuid NOT NULL REFERENCES intelligence.infrastructure_nodes(id) ON DELETE CASCADE,
  to_node_id uuid NOT NULL REFERENCES intelligence.infrastructure_nodes(id) ON DELETE CASCADE,
  path geography(LineString, 4326),
  status text NOT NULL CHECK (status IN ('healthy', 'degraded', 'offline')),
  latency_ms integer CHECK (latency_ms >= 0),
  connected_feed_count integer NOT NULL DEFAULT 0 CHECK (connected_feed_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_node_id, to_node_id),
  CHECK (from_node_id <> to_node_id)
);

-- Marketplace provider verification and catalog.
CREATE TABLE marketplace.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  icon text,
  verification_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.provider_profiles (
  organization_id uuid PRIMARY KEY REFERENCES core.organizations(id) ON DELETE CASCADE,
  company_type text NOT NULL,
  description text NOT NULL,
  established_year integer,
  employee_count integer CHECK (employee_count >= 0),
  psra_licence_number text,
  psra_licence_expiry date,
  verification_status text NOT NULL DEFAULT 'registered' CHECK (verification_status IN ('registered', 'submitted', 'pending_verification', 'verified', 'suspended', 'rejected')),
  tier text NOT NULL DEFAULT 'standard' CHECK (tier IN ('standard', 'premium', 'enterprise')),
  response_time_hours numeric(8,2),
  acceptance_rate numeric(5,2) CHECK (acceptance_rate BETWEEN 0 AND 100),
  is_active boolean NOT NULL DEFAULT true,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.provider_service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id) ON DELETE CASCADE,
  label text NOT NULL,
  area geography(MultiPolygon, 4326),
  country_code char(2) NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE INDEX provider_service_areas_gix ON marketplace.provider_service_areas USING gist (area);

CREATE TABLE marketplace.verification_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES core.files(id) ON DELETE RESTRICT,
  document_type text NOT NULL CHECK (document_type IN ('company_registration', 'psra_licence', 'professional_certificate', 'identity', 'insurance', 'service_authorisation', 'other')),
  document_number text,
  issued_at date,
  expires_at date,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
  reviewed_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.provider_personnel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id) ON DELETE CASCADE,
  user_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  role text NOT NULL,
  phone text,
  psra_certificate_number text,
  psra_expiry date,
  identity_verified boolean NOT NULL DEFAULT false,
  background_check_status text NOT NULL DEFAULT 'pending' CHECK (background_check_status IN ('pending', 'clear', 'flagged', 'expired')),
  background_check_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.personnel_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  personnel_id uuid NOT NULL REFERENCES marketplace.provider_personnel(id) ON DELETE CASCADE,
  name text NOT NULL,
  issuer text,
  certificate_number text,
  issued_at date,
  expires_at date,
  file_id uuid REFERENCES core.files(id) ON DELETE SET NULL,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'expired'))
);

CREATE TABLE marketplace.service_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES marketplace.service_categories(id),
  name text NOT NULL,
  description text NOT NULL,
  availability_type text NOT NULL CHECK (availability_type IN ('full_time', 'part_time', 'on_call', 'event_based')),
  schedule jsonb NOT NULL DEFAULT '{}'::jsonb,
  notice_period_hours integer CHECK (notice_period_hours >= 0),
  pricing_model text NOT NULL CHECK (pricing_model IN ('hourly', 'daily', 'event', 'monthly', 'custom', 'quote_only')),
  base_price numeric(14,2) CHECK (base_price >= 0),
  currency char(3) NOT NULL DEFAULT 'KES',
  indicative_only boolean NOT NULL DEFAULT true,
  minimum_personnel integer NOT NULL DEFAULT 1 CHECK (minimum_personnel > 0),
  maximum_personnel integer CHECK (maximum_personnel >= minimum_personnel),
  specialisations text[] NOT NULL DEFAULT '{}',
  equipment text[] NOT NULL DEFAULT '{}',
  requirements text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.listing_service_areas (
  listing_id uuid NOT NULL REFERENCES marketplace.service_listings(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES marketplace.provider_service_areas(id) ON DELETE CASCADE,
  PRIMARY KEY (listing_id, service_area_id)
);

-- Requests, quotations, assignments, and operations.
CREATE TABLE marketplace.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_organization_id uuid NOT NULL REFERENCES core.organizations(id),
  created_by uuid NOT NULL REFERENCES core.users(id),
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  category_id uuid NOT NULL REFERENCES marketplace.service_categories(id),
  title text NOT NULL,
  description text NOT NULL,
  urgency text NOT NULL DEFAULT 'standard' CHECK (urgency IN ('standard', 'elevated', 'critical')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'quotations_received', 'provider_selected', 'confirmed', 'in_progress', 'completed', 'cancelled', 'disputed')),
  service_location geography(Point, 4326),
  location_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  event_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  personnel_count integer CHECK (personnel_count > 0),
  specialisations text[] NOT NULL DEFAULT '{}',
  certifications_required text[] NOT NULL DEFAULT '{}',
  equipment_required text[] NOT NULL DEFAULT '{}',
  shift_pattern text,
  budget_min numeric(14,2) CHECK (budget_min >= 0),
  budget_max numeric(14,2) CHECK (budget_max >= budget_min),
  currency char(3),
  submitted_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX service_requests_location_gix ON marketplace.service_requests USING gist (service_location);

CREATE TABLE marketplace.request_provider_invitations (
  request_id uuid NOT NULL REFERENCES marketplace.service_requests(id) ON DELETE CASCADE,
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'viewed', 'responded', 'declined')),
  invited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (request_id, provider_id)
);

CREATE TABLE marketplace.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES marketplace.service_requests(id) ON DELETE CASCADE,
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id),
  pricing_model text NOT NULL CHECK (pricing_model IN ('hourly', 'daily', 'event', 'monthly', 'custom')),
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL,
  terms text,
  personnel_count integer NOT NULL CHECK (personnel_count > 0),
  mobilisation_hours integer CHECK (mobilisation_hours >= 0),
  availability_confirmation text,
  conditions text[] NOT NULL DEFAULT '{}',
  validity_days integer NOT NULL CHECK (validity_days > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'viewed', 'accepted', 'declined', 'expired', 'withdrawn')),
  submitted_at timestamptz,
  viewed_at timestamptz,
  responded_at timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, provider_id)
);

CREATE TABLE marketplace.quotation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES marketplace.quotations(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('personnel', 'equipment', 'service', 'tax', 'discount', 'other')),
  description text NOT NULL,
  quantity numeric(12,2) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL,
  total numeric(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

CREATE TABLE marketplace.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES marketplace.service_requests(id),
  quotation_id uuid NOT NULL UNIQUE REFERENCES marketplace.quotations(id),
  customer_organization_id uuid NOT NULL REFERENCES core.organizations(id),
  provider_id uuid NOT NULL REFERENCES marketplace.provider_profiles(organization_id),
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled', 'disputed')),
  scheduled_start timestamptz NOT NULL,
  scheduled_end timestamptz NOT NULL,
  actual_start timestamptz,
  actual_end timestamptz,
  location geography(Point, 4326),
  location_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (scheduled_end > scheduled_start),
  CHECK (actual_end IS NULL OR actual_start IS NOT NULL)
);

CREATE TABLE marketplace.assignment_personnel (
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id) ON DELETE CASCADE,
  personnel_id uuid NOT NULL REFERENCES marketplace.provider_personnel(id),
  role text NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'on_site', 'completed', 'absent')),
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  last_location geography(Point, 4326),
  PRIMARY KEY (assignment_id, personnel_id)
);

CREATE TABLE marketplace.assignment_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  checkpoint_type text NOT NULL CHECK (checkpoint_type IN ('patrol', 'inspection', 'meeting', 'handover', 'incident_check', 'custom')),
  scheduled_at timestamptz NOT NULL,
  completed_at timestamptz,
  completed_by uuid REFERENCES marketplace.provider_personnel(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'skipped', 'overdue')),
  location geography(Point, 4326),
  notes text,
  required_personnel integer NOT NULL DEFAULT 1 CHECK (required_personnel > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.assignment_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id) ON DELETE CASCADE,
  report_type text NOT NULL CHECK (report_type IN ('daily', 'incident', 'completion', 'post_assignment', 'weekly', 'monthly', 'custom')),
  title text NOT NULL,
  content text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewed', 'approved', 'rejected')),
  submitted_by uuid NOT NULL REFERENCES core.users(id),
  submitted_at timestamptz,
  reviewed_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.report_files (
  report_id uuid NOT NULL REFERENCES marketplace.assignment_reports(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES core.files(id) ON DELETE RESTRICT,
  PRIMARY KEY (report_id, file_id)
);

-- Marketplace reports never become intelligence automatically; this table is an explicit review queue.
CREATE TABLE intelligence.submission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL UNIQUE REFERENCES marketplace.assignment_reports(id) ON DELETE CASCADE,
  submitted_by uuid NOT NULL REFERENCES core.users(id),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'accepted', 'rejected', 'needs_information')),
  reviewed_by uuid REFERENCES core.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  resulting_observation_id uuid UNIQUE REFERENCES intelligence.observations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.assignment_incidents (
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id) ON DELETE CASCADE,
  incident_id uuid NOT NULL REFERENCES intelligence.incidents(id) ON DELETE RESTRICT,
  link_type text NOT NULL CHECK (link_type IN ('reported_during', 'affected_by', 'context')),
  linked_by uuid NOT NULL REFERENCES core.users(id),
  linked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (assignment_id, incident_id)
);

CREATE TABLE marketplace.assignment_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'file', 'system', 'checkpoint', 'report')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE TABLE marketplace.assignment_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id) ON DELETE CASCADE,
  author_organization_id uuid NOT NULL REFERENCES core.organizations(id),
  subject_organization_id uuid NOT NULL REFERENCES core.organizations(id),
  reliability smallint CHECK (reliability BETWEEN 1 AND 5),
  professionalism smallint CHECK (professionalism BETWEEN 1 AND 5),
  communication smallint CHECK (communication BETWEEN 1 AND 5),
  value smallint CHECK (value BETWEEN 1 AND 5),
  comment text,
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'published', 'hidden', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, author_organization_id, subject_organization_id),
  CHECK (author_organization_id <> subject_organization_id)
);

CREATE TABLE marketplace.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES marketplace.assignments(id),
  invoice_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  issuer_organization_id uuid NOT NULL REFERENCES core.organizations(id),
  customer_organization_id uuid NOT NULL REFERENCES core.organizations(id),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'partial', 'paid', 'overdue', 'disputed', 'void', 'refunded')),
  currency char(3) NOT NULL,
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  tax_total numeric(14,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  total numeric(14,2) NOT NULL CHECK (total >= 0),
  due_at timestamptz,
  issued_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE marketplace.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES marketplace.invoices(id),
  payment_provider text,
  provider_reference text,
  status text NOT NULL CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'refunded')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL,
  paid_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Developer products and API access.
CREATE TABLE developer.data_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('data_infrastructure', 'operations', 'intelligence')),
  description text NOT NULL,
  coverage jsonb NOT NULL DEFAULT '{}'::jsonb,
  access_methods text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'development' CHECK (status IN ('available', 'beta', 'development', 'deprecated')),
  current_schema_version text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE developer.api_spec_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES developer.data_products(id) ON DELETE CASCADE,
  version text NOT NULL,
  format text NOT NULL DEFAULT 'openapi_3_1' CHECK (format IN ('openapi_3_0', 'openapi_3_1', 'asyncapi_2', 'json_schema')),
  specification jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'deprecated')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, version, format)
);

CREATE TABLE developer.product_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES developer.data_products(id) ON DELETE CASCADE,
  name text NOT NULL,
  monthly_price numeric(14,2),
  per_request_price numeric(14,6),
  currency char(3) NOT NULL DEFAULT 'KES',
  included_requests bigint,
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (product_id, name)
);

CREATE TABLE developer.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES developer.product_plans(id),
  status text NOT NULL CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
  current_period_start timestamptz NOT NULL,
  current_period_end timestamptz NOT NULL,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, plan_id)
);

CREATE TABLE developer.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES core.users(id),
  name text NOT NULL,
  key_prefix text NOT NULL UNIQUE,
  key_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  rate_limit_per_minute integer CHECK (rate_limit_per_minute > 0),
  last_used_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE developer.webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  api_key_id uuid REFERENCES developer.api_keys(id) ON DELETE SET NULL,
  url text NOT NULL,
  event_types text[] NOT NULL,
  secret_hash text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'failed')),
  max_retries integer NOT NULL DEFAULT 8 CHECK (max_retries >= 0),
  backoff_seconds integer NOT NULL DEFAULT 30 CHECK (backoff_seconds > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE developer.webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES developer.webhooks(id) ON DELETE CASCADE,
  event_id uuid NOT NULL,
  event_type text NOT NULL,
  attempt integer NOT NULL DEFAULT 1 CHECK (attempt > 0),
  request_body jsonb NOT NULL,
  response_status integer,
  response_body text,
  status text NOT NULL CHECK (status IN ('queued', 'delivering', 'succeeded', 'failed', 'dead_letter')),
  next_attempt_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE developer.api_usage_hourly (
  bucket_start timestamptz NOT NULL,
  api_key_id uuid NOT NULL REFERENCES developer.api_keys(id) ON DELETE CASCADE,
  route text NOT NULL,
  request_count bigint NOT NULL DEFAULT 0,
  error_count bigint NOT NULL DEFAULT 0,
  latency_p50_ms integer,
  latency_p95_ms integer,
  latency_p99_ms integer,
  bytes_in bigint NOT NULL DEFAULT 0,
  bytes_out bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket_start, api_key_id, route)
);

-- Append-only accountability and reliable asynchronous events.
CREATE TABLE audit.activity_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_user_id uuid REFERENCES core.users(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES core.organizations(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_schema text NOT NULL,
  entity_table text NOT NULL,
  entity_id text NOT NULL,
  ip_address inet,
  user_agent text,
  request_id text,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX activity_log_entity_idx ON audit.activity_log (entity_schema, entity_table, entity_id, occurred_at DESC);
CREATE INDEX activity_log_org_idx ON audit.activity_log (organization_id, occurred_at DESC);

CREATE TABLE audit.outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  last_error text
);

CREATE INDEX outbox_unpublished_idx ON audit.outbox_events (occurred_at) WHERE published_at IS NULL;

-- Keep mutable records timestamped consistently.
DO $$
DECLARE
  target regclass;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'core.users'::regclass,
    'core.organizations'::regclass,
    'core.addresses'::regclass,
    'core.sites'::regclass,
    'core.access_requests'::regclass,
    'intelligence.sources'::regclass,
    'intelligence.source_connectors'::regclass,
    'intelligence.observations'::regclass,
    'intelligence.incidents'::regclass,
    'intelligence.alert_zones'::regclass,
    'intelligence.infrastructure_nodes'::regclass,
    'intelligence.network_routes'::regclass,
    'marketplace.service_categories'::regclass,
    'marketplace.provider_profiles'::regclass,
    'marketplace.verification_documents'::regclass,
    'marketplace.provider_personnel'::regclass,
    'marketplace.service_listings'::regclass,
    'marketplace.service_requests'::regclass,
    'marketplace.quotations'::regclass,
    'marketplace.assignments'::regclass,
    'marketplace.assignment_reports'::regclass,
    'marketplace.invoices'::regclass,
    'developer.data_products'::regclass,
    'developer.subscriptions'::regclass,
    'developer.webhooks'::regclass
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER touch_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION core.touch_updated_at()',
      target
    );
  END LOOP;
END;
$$;

COMMIT;
