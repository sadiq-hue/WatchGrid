-- Seed Kenyan news RSS feeds as intelligence sources
INSERT INTO intelligence.sources (owner_organization_id, code, name, source_type, homepage_url, status, default_reliability, geographic_coverage)
VALUES
  (NULL, 'DAILY_NATION_RSS', 'Daily Nation', 'news', 'https://nation.africa', 'active', 0.7, '{"country":"Kenya"}'::jsonb),
  (NULL, 'STANDARD_MEDIA_RSS', 'The Standard', 'news', 'https://www.standardmedia.co.ke', 'active', 0.7, '{"country":"Kenya"}'::jsonb),
  (NULL, 'CITIZEN_TV_RSS', 'Citizen TV', 'news', 'https://citizentv.co.ke', 'active', 0.7, '{"country":"Kenya"}'::jsonb),
  (NULL, 'KBC_NEWS_RSS', 'Kenya Broadcasting Corporation', 'news', 'https://www.kbc.co.ke', 'active', 0.65, '{"country":"Kenya"}'::jsonb),
  (NULL, 'REUTERS_AFRICA_RSS', 'Reuters Africa', 'news', 'https://www.reuters.com', 'active', 0.8, '{"region":"Africa"}'::jsonb),
  (NULL, 'BBC_AFRICA_RSS', 'BBC Africa', 'news', 'https://www.bbc.com', 'active', 0.8, '{"region":"Africa"}'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- Create RSS connectors for each news source
INSERT INTO intelligence.source_connectors (source_id, connector_type, configuration, enabled, schedule_cron)
SELECT s.id, 'rss', jsonb_build_object('provider', 'rss', 'url', CASE s.code
  WHEN 'DAILY_NATION_RSS' THEN 'https://nation.africa/feed/'
  WHEN 'STANDARD_MEDIA_RSS' THEN 'https://www.standardmedia.co.ke/rss/headlines.php'
  WHEN 'CITIZEN_TV_RSS' THEN 'https://citizentv.co.ke/feed/'
  WHEN 'KBC_NEWS_RSS' THEN 'https://www.kbc.co.ke/feed/'
  WHEN 'REUTERS_AFRICA_RSS' THEN 'https://www.reuters.com/arc/outboundfeeds/v3/all/?outputType=xml&size=50'
  WHEN 'BBC_AFRICA_RSS' THEN 'https://feeds.bbci.co.uk/news/world/africa/rss.xml'
END), true, '*/10 * * * *'
FROM intelligence.sources s
WHERE s.code IN ('DAILY_NATION_RSS','STANDARD_MEDIA_RSS','CITIZEN_TV_RSS','KBC_NEWS_RSS','REUTERS_AFRICA_RSS','BBC_AFRICA_RSS')
ON CONFLICT DO NOTHING;
