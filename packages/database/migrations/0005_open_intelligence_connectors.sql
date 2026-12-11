BEGIN;

ALTER TABLE intelligence.sources
  ADD COLUMN freshness_sla interval,
  ADD COLUMN last_observation_at timestamptz;

ALTER TABLE intelligence.source_connectors
  DROP CONSTRAINT source_connectors_connector_type_check;

ALTER TABLE intelligence.source_connectors
  ADD CONSTRAINT source_connectors_connector_type_check
  CHECK (connector_type IN (
    'rest', 'websocket', 'rss', 'atom', 'csv', 'geojson', 'cap', 'taxii',
    'scraper', 'webhook', 'object_storage', 'manual'
  ));

ALTER TABLE intelligence.source_connectors
  ADD COLUMN next_run_at timestamptz,
  ADD COLUMN lease_until timestamptz,
  ADD COLUMN last_attempt_at timestamptz,
  ADD COLUMN consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  ADD COLUMN etag text,
  ADD COLUMN last_modified text;

CREATE INDEX source_connectors_due_idx
ON intelligence.source_connectors (next_run_at)
WHERE enabled = true;

CREATE UNIQUE INDEX source_connectors_provider_idx
ON intelligence.source_connectors (source_id, (configuration ->> 'provider'));

ALTER TABLE intelligence.ingestion_runs
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE intelligence.raw_records
  ADD COLUMN response_headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN schema_version text;

ALTER TABLE intelligence.raw_records
  DROP CONSTRAINT raw_records_source_id_external_id_key;

CREATE INDEX raw_records_source_external_idx
ON intelligence.raw_records (source_id, external_id, retrieved_at DESC)
WHERE external_id IS NOT NULL;

ALTER TABLE intelligence.observations
  ADD COLUMN owner_organization_id uuid REFERENCES core.organizations(id) ON DELETE CASCADE,
  ADD COLUMN external_id text,
  ADD COLUMN severity text CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  ADD COLUMN data_marking text NOT NULL DEFAULT 'public'
    CHECK (data_marking IN ('public', 'tenant', 'confidential', 'restricted'));

CREATE UNIQUE INDEX observations_source_external_idx
ON intelligence.observations (source_id, external_id)
WHERE external_id IS NOT NULL;

CREATE INDEX observations_owner_time_idx
ON intelligence.observations (owner_organization_id, observed_at DESC);

ALTER TABLE intelligence.incidents
  ADD COLUMN owner_organization_id uuid REFERENCES core.organizations(id) ON DELETE CASCADE,
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0);

CREATE INDEX incidents_owner_status_idx
ON intelligence.incidents (owner_organization_id, status, last_observed_at DESC);

INSERT INTO intelligence.sources (
  code, name, source_type, homepage_url, api_base_url, documentation_url,
  license_name, license_url, attribution_text, terms_url,
  redistribution_allowed, commercial_use_allowed, geographic_coverage,
  update_frequency, freshness_sla, default_reliability, status, public_metadata
) VALUES
  (
    'GDELT_DOC', 'GDELT Project DOC 2.0', 'news', 'https://www.gdeltproject.org/',
    'https://api.gdeltproject.org/api/v2/doc/doc',
    'https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/',
    'GDELT open data', 'https://www.gdeltproject.org/about.html',
    'Data provided by the GDELT Project', 'https://www.gdeltproject.org/about.html',
    true, true, '{"scope":"global"}', interval '15 minutes', interval '45 minutes',
    0.55, 'active', '{"signal_only":true}'
  ),
  (
    'CISA_KEV', 'CISA Known Exploited Vulnerabilities', 'government_open_data',
    'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
    'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    'US Government public data', 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    'Cybersecurity and Infrastructure Security Agency', 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    true, true, '{"scope":"global"}', interval '1 hour', interval '3 hours',
    0.95, 'active', '{}'
  ),
  (
    'NVD_CVE', 'NIST National Vulnerability Database', 'government_open_data',
    'https://nvd.nist.gov/', 'https://services.nvd.nist.gov/rest/json/cves/2.0',
    'https://nvd.nist.gov/developers/vulnerabilities',
    'US Government public data', 'https://www.nist.gov/open/license',
    'National Institute of Standards and Technology', 'https://www.nist.gov/open/license',
    true, true, '{"scope":"global"}', interval '2 hours', interval '6 hours',
    0.9, 'active', '{}'
  ),
  (
    'NOAA_ALERTS', 'NOAA National Weather Service Alerts', 'government_open_data',
    'https://www.weather.gov/', 'https://api.weather.gov/alerts/active',
    'https://www.weather.gov/documentation/services-web-api',
    'US Government public data', 'https://www.weather.gov/disclaimer',
    'NOAA National Weather Service', 'https://www.weather.gov/disclaimer',
    true, true, '{"countries":["US"]}', interval '1 minute', interval '5 minutes',
    0.95, 'active', '{"format":"GeoJSON/CAP"}'
  ),
  (
    'GDACS_ALERTS', 'Global Disaster Alert and Coordination System', 'government_open_data',
    'https://www.gdacs.org/', 'https://www.gdacs.org/xml/rss.xml',
    'https://www.gdacs.org/About/overview.aspx',
    'GDACS feed terms', 'https://www.gdacs.org/About/termsofuse.aspx',
    'Global Disaster Alert and Coordination System', 'https://www.gdacs.org/About/termsofuse.aspx',
    true, true, '{"scope":"global"}', interval '15 minutes', interval '1 hour',
    0.85, 'active', '{}'
  ),
  (
    'USGS_EARTHQUAKES', 'USGS Earthquake Hazards Program', 'government_open_data',
    'https://earthquake.usgs.gov/',
    'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
    'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',
    'US Government public data', 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
    'U.S. Geological Survey', 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
    true, true, '{"scope":"global"}', interval '5 minutes', interval '20 minutes',
    0.95, 'active', '{}'
  ),
  (
    'ACLED_EVENTS', 'Armed Conflict Location and Event Data', 'ngo',
    'https://acleddata.com/', 'https://acleddata.com/api/acled/read',
    'https://acleddata.com/api-documentation/getting-started',
    'ACLED account license', 'https://acleddata.com/terms-of-use',
    'Armed Conflict Location & Event Data Project', 'https://acleddata.com/terms-of-use',
    false, false, '{"scope":"global","access":"account_required"}', interval '1 hour', interval '4 hours',
    0.85, 'testing', '{"requires_token":true}'
  )
ON CONFLICT (code) DO UPDATE SET
  api_base_url = EXCLUDED.api_base_url,
  documentation_url = EXCLUDED.documentation_url,
  license_name = EXCLUDED.license_name,
  license_url = EXCLUDED.license_url,
  attribution_text = EXCLUDED.attribution_text,
  terms_url = EXCLUDED.terms_url,
  freshness_sla = EXCLUDED.freshness_sla,
  public_metadata = intelligence.sources.public_metadata || EXCLUDED.public_metadata;

INSERT INTO intelligence.source_connectors (
  source_id, connector_type, schedule_cron, configuration, enabled, next_run_at
)
SELECT s.id, v.connector_type, v.schedule_cron, v.configuration, v.enabled, now()
FROM intelligence.sources s
JOIN (VALUES
  ('GDELT_DOC', 'rest', '*/15 * * * *', '{"provider":"gdelt","interval_seconds":900,"query":"(security OR conflict OR protest OR attack)"}'::jsonb, true),
  ('CISA_KEV', 'rest', '5 * * * *', '{"provider":"cisa_kev","interval_seconds":3600}'::jsonb, true),
  ('NVD_CVE', 'rest', '15 */2 * * *', '{"provider":"nvd","interval_seconds":7200}'::jsonb, true),
  ('NOAA_ALERTS', 'cap', '* * * * *', '{"provider":"noaa","interval_seconds":60}'::jsonb, true),
  ('GDACS_ALERTS', 'rss', '*/15 * * * *', '{"provider":"gdacs","interval_seconds":900}'::jsonb, true),
  ('USGS_EARTHQUAKES', 'geojson', '*/5 * * * *', '{"provider":"usgs","interval_seconds":300}'::jsonb, true),
  ('ACLED_EVENTS', 'rest', '25 * * * *', '{"provider":"acled","interval_seconds":3600}'::jsonb, false)
) AS v(source_code, connector_type, schedule_cron, configuration, enabled)
  ON s.code = v.source_code
ON CONFLICT (source_id, (configuration ->> 'provider')) DO NOTHING;

COMMIT;
