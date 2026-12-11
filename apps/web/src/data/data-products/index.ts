export type DataProductId =
  | 'security-intelligence-feeds'
  | 'geospatial-intelligence-api'
  | 'incident-data-aggregation'
  | 'infrastructure-monitoring'
  | 'risk-analytics-engine'
  | 'data-enrichment-pipeline'

export type DataProductCategory =
  | 'Data Infrastructure'
  | 'Operations'
  | 'Intelligence'

export type DataProductStatus =
  | 'Available'
  | 'Beta'
  | 'Development'
  | 'Deprecated'

export type DataProductLicensing =
  | 'Per-seat / Enterprise'
  | 'Per-request / Volume'
  | 'Enterprise'
  | 'Included with API'
  | 'Per-enrichment'

export interface DataProduct {
  id: DataProductId
  name: string
  category: DataProductCategory
  description: string
  longDescription: string
  coverage: string
  frequency: string
  accessMethod: string
  licensing: DataProductLicensing
  reliability: string
  status: DataProductStatus
  endpoints: APIEndpoint[]
  schemas: DataSchema[]
  pricing: PricingTier[]
  documentation: string
  changelog: ChangelogEntry[]
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface APIEndpoint {
  id: string
  productId: DataProductId
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  path: string
  description: string
  parameters: APIParameter[]
  responses: APIResponse[]
  authentication: 'api_key' | 'bearer_token' | 'oauth2' | 'none'
  rateLimit: RateLimit
  examples: APIExample[]
  deprecated?: boolean
}

export interface APIParameter {
  name: string
  in: 'query' | 'path' | 'header' | 'body'
  required: boolean
  type: string
  description?: string
  example?: any
  enum?: string[]
}

export interface APIResponse {
  status: number
  description: string
  schema?: string
  example?: any
}

export interface APIExample {
  language: 'curl' | 'javascript' | 'python' | 'go'
  code: string
  description: string
}

export interface RateLimit {
  requests: number
  window: 'second' | 'minute' | 'hour' | 'day'
  scope: 'global' | 'per_key' | 'per_ip'
}

export interface DataSchema {
  name: string
  version: string
  format: 'json' | 'protobuf' | 'avro' | 'csv'
  schema: Record<string, any>
  description: string
}

export interface PricingTier {
  name: string
  description: string
  monthlyPrice?: number
  perRequestPrice?: number
  includedRequests?: number
  features: string[]
  limits: Record<string, any>
}

export interface ChangelogEntry {
  version: string
  date: string
  changes: string[]
}

export interface APIKey {
  id: string
  name: string
  keyPrefix: string
  hashedKey: string
  userId: string
  organizationId?: string
  scopes: string[]
  rateLimit: RateLimit
  status: 'active' | 'revoked' | 'expired'
  lastUsedAt?: string
  expiresAt?: string
  createdAt: string
}

export interface UsageMetrics {
  apiKeyId: string
  period: 'hour' | 'day' | 'month'
  timestamp: string
  requests: number
  errors: number
  latencyP50: number
  latencyP95: number
  latencyP99: number
  bandwidthIn: number
  bandwidthOut: number
}

export interface WebhookConfig {
  id: string
  apiKeyId: string
  url: string
  events: string[]
  secret: string
  status: 'active' | 'paused' | 'failed'
  retryPolicy: {
    maxRetries: number
    backoffMs: number
  }
  createdAt: string
  updatedAt: string
}

export interface DataSubscription {
  id: string
  userId: string
  organizationId?: string
  productId: DataProductId
  tier: string
  status: 'active' | 'cancelled' | 'past_due' | 'trialing'
  currentPeriodStart: string
  currentPeriodEnd: string
  cancelAtPeriodEnd: boolean
  paymentMethodId?: string
}

export const DATA_PRODUCTS: DataProduct[] = [
  {
    id: 'security-intelligence-feeds',
    name: 'Security Intelligence Feeds',
    category: 'Data Infrastructure',
    description: 'Real-time and historical security intelligence from vetted sources across East Africa.',
    longDescription: 'The Security Intelligence Feeds product provides continuous access to curated security intelligence from multiple source categories including OSINT, contributor submissions, telemetry, and partner feeds. Data is normalized, enriched with geospatial context, and tagged with confidence scores and source attribution. Feeds cover incident reports, threat indicators, infrastructure status, and situational awareness updates across Kenya, Uganda, Tanzania, and Rwanda.',
    coverage: 'East Africa (Kenya, Uganda, Tanzania, Rwanda)',
    frequency: 'Real-time / Hourly / Daily',
    accessMethod: 'REST API, WebSocket, Webhook',
    licensing: 'Per-seat / Enterprise',
    reliability: '99.5%+',
    status: 'Available',
    endpoints: [
      {
        id: 'sif-incidents',
        productId: 'security-intelligence-feeds',
        method: 'GET',
        path: '/v1/feeds/incidents',
        description: 'Retrieve paginated incident feed with filtering options',
        parameters: [
          { name: 'since', in: 'query', required: false, type: 'string', description: 'ISO 8601 timestamp to fetch incidents after', example: '2026-01-15T00:00:00Z' },
          { name: 'severity', in: 'query', required: false, type: 'string', description: 'Filter by severity level', enum: ['critical', 'warning', 'routine'] },
          { name: 'source', in: 'query', required: false, type: 'string', description: 'Filter by source category', enum: ['osint', 'telemetry', 'contributor', 'partner'] },
          { name: 'bbox', in: 'query', required: false, type: 'string', description: 'Bounding box filter (minLon,minLat,maxLon,maxLat)', example: '36.5,-1.5,37.5,-0.5' },
          { name: 'limit', in: 'query', required: false, type: 'integer', description: 'Maximum results per page (max 500)', example: '100' },
          { name: 'cursor', in: 'query', required: false, type: 'string', description: 'Pagination cursor for next page' }
        ],
        responses: [
          { status: 200, description: 'Successful response with incident array and pagination cursor', example: { data: [], cursor: 'abc123', hasMore: true } },
          { status: 400, description: 'Invalid query parameters' },
          { status: 401, description: 'Invalid or missing API key' },
          { status: 429, description: 'Rate limit exceeded' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 1000, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/feeds/incidents?severity=critical&limit=50"', description: 'Fetch critical incidents' },
          { language: 'python', code: 'import requests\nheaders = {"Authorization": "Bearer wg_live_abc123"}\nresp = requests.get("https://api.watchgrid.ke/v1/feeds/incidents", headers=headers, params={"severity": "critical", "limit": 50})\nprint(resp.json())', description: 'Python requests example' }
        ]
      },
      {
        id: 'sif-sources',
        productId: 'security-intelligence-feeds',
        method: 'GET',
        path: '/v1/feeds/sources',
        description: 'List available intelligence sources with metadata',
        parameters: [
          { name: 'category', in: 'query', required: false, type: 'string', description: 'Filter by source category', enum: ['osint', 'telemetry', 'contributor', 'partner'] },
          { name: 'status', in: 'query', required: false, type: 'string', description: 'Filter by source status', enum: ['active', 'degraded', 'offline'] }
        ],
        responses: [
          { status: 200, description: 'Array of source objects with metadata' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 100, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/feeds/sources"', description: 'List all sources' }
        ]
      },
      {
        id: 'sif-webhook',
        productId: 'security-intelligence-feeds',
        method: 'POST',
        path: '/v1/webhooks',
        description: 'Register a webhook endpoint for real-time incident notifications',
        parameters: [
          { name: 'url', in: 'body', required: true, type: 'string', description: 'HTTPS endpoint to receive notifications' },
          { name: 'events', in: 'body', required: true, type: 'array', description: 'Event types to subscribe to', example: ['incident.created', 'incident.updated', 'source.status_changed'] },
          { name: 'secret', in: 'body', required: false, type: 'string', description: 'Optional secret for signature verification' }
        ],
        responses: [
          { status: 201, description: 'Webhook created successfully' },
          { status: 400, description: 'Invalid URL or events' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 10, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -X POST -H "Authorization: Bearer wg_live_abc123" -H "Content-Type: application/json" -d \'{"url": "https://myapp.com/webhook", "events": ["incident.created"]}\' "https://api.watchgrid.ke/v1/webhooks"', description: 'Register webhook' }
        ]
      }
    ],
    schemas: [
      {
        name: 'Incident',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            severity: { type: 'string', enum: ['critical', 'warning', 'routine'] },
            location: { type: 'string' },
            coordinates: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
            note: { type: 'string' },
            source: { type: 'string' },
            confidence: { type: 'integer', minimum: 0, maximum: 100 },
            status: { type: 'string' },
            timestamp: { type: 'string', format: 'date-time' },
            tags: { type: 'array', items: { type: 'string' } }
          },
          required: ['id', 'severity', 'location', 'timestamp']
        },
        description: 'Standard incident object returned by feeds'
      },
      {
        name: 'Source',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            category: { type: 'string', enum: ['osint', 'telemetry', 'contributor', 'partner'] },
            status: { type: 'string', enum: ['active', 'degraded', 'offline'] },
            reliability: { type: 'number' },
            lastUpdate: { type: 'string', format: 'date-time' },
            coverage: { type: 'string' }
          }
        },
        description: 'Intelligence source metadata'
      }
    ],
    pricing: [
      {
        name: 'Developer',
        description: 'For development and testing',
        monthlyPrice: 0,
        perRequestPrice: 0,
        includedRequests: 10000,
        features: ['REST API access', 'WebSocket streaming', 'Basic filtering', 'Community support'],
        limits: { requestsPerMonth: 10000, webhooks: 2, retentionDays: 7 }
      },
      {
        name: 'Professional',
        description: 'For production applications',
        monthlyPrice: 29900,
        perRequestPrice: 0.5,
        includedRequests: 500000,
        features: ['All Developer features', 'Webhook delivery', 'Advanced filtering', 'Priority support', 'SLA 99.5%'],
        limits: { requestsPerMonth: 500000, webhooks: 10, retentionDays: 90 }
      },
      {
        name: 'Enterprise',
        description: 'For mission-critical operations',
        monthlyPrice: 149900,
        perRequestPrice: 0.1,
        includedRequests: 5000000,
        features: ['All Professional features', 'Dedicated infrastructure', 'Custom data sources', '24/7 support', 'SLA 99.9%', 'On-premise option'],
        limits: { requestsPerMonth: 5000000, webhooks: 50, retentionDays: 365 }
      }
    ],
    documentation: '/docs/api/security-intelligence-feeds',
    changelog: [
      { version: '1.2.0', date: '2026-01-15', changes: ['Added WebSocket streaming support', 'New contributor source category', 'Improved geospatial filtering'] },
      { version: '1.1.0', date: '2025-11-01', changes: ['Added webhook notifications', 'Extended retention to 90 days', 'New confidence scoring model'] },
      { version: '1.0.0', date: '2025-06-15', changes: ['Initial release with REST API', 'OSINT and telemetry sources', 'Basic filtering and pagination'] }
    ],
    tags: ['intelligence', 'incidents', 'real-time', 'geospatial', 'osint'],
    createdAt: '2025-06-15T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z'
  },
  {
    id: 'geospatial-intelligence-api',
    name: 'Geospatial Intelligence API',
    category: 'Data Infrastructure',
    description: 'Coordinate-accurate incident, infrastructure, and boundary data with advanced spatial queries.',
    longDescription: 'The Geospatial Intelligence API provides programmatic access to WatchGrid\'s geospatial data layer including incident locations, infrastructure nodes, network routes, alert zones, administrative boundaries, and custom geometries. Supports spatial queries (intersects, within, distance), GeoJSON output, and vector tile delivery for map visualization. Data is sourced from verified contributors, partner organizations, and public authoritative datasets with full provenance tracking.',
    coverage: 'Kenya, Uganda, Tanzania, Rwanda',
    frequency: 'On-demand / Real-time updates',
    accessMethod: 'REST API, Vector Tiles (MVT), GeoJSON',
    licensing: 'Per-request / Volume',
    reliability: '99.9%',
    status: 'Available',
    endpoints: [
      {
        id: 'geo-incidents',
        productId: 'geospatial-intelligence-api',
        method: 'GET',
        path: '/v1/geo/incidents',
        description: 'Query incidents with spatial filters',
        parameters: [
          { name: 'intersects', in: 'query', required: false, type: 'string', description: 'GeoJSON geometry to intersect with' },
          { name: 'within', in: 'query', required: false, type: 'string', description: 'GeoJSON geometry to search within' },
          { name: 'distance', in: 'query', required: false, type: 'string', description: 'Distance filter (lat,lon,radius_km)', example: '-1.29,36.82,50' },
          { name: 'bbox', in: 'query', required: false, type: 'string', description: 'Bounding box (minLon,minLat,maxLon,maxLat)' },
          { name: 'format', in: 'query', required: false, type: 'string', description: 'Output format', enum: ['geojson', 'json'], example: 'geojson' }
        ],
        responses: [
          { status: 200, description: 'GeoJSON FeatureCollection or JSON array' },
          { status: 400, description: 'Invalid geometry or parameters' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 500, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/geo/incidents?distance=-1.29,36.82,50&format=geojson"', description: 'Incidents within 50km of Nairobi' }
        ]
      },
      {
        id: 'geo-infrastructure',
        productId: 'geospatial-intelligence-api',
        method: 'GET',
        path: '/v1/geo/infrastructure',
        description: 'Query infrastructure nodes, routes, and zones',
        parameters: [
          { name: 'type', in: 'query', required: false, type: 'string', description: 'Infrastructure type filter', enum: ['node', 'route', 'zone', 'boundary'] },
          { name: 'status', in: 'query', required: false, type: 'string', description: 'Operational status filter', enum: ['operational', 'degraded', 'offline', 'planned'] },
          { name: 'format', in: 'query', required: false, type: 'string', enum: ['geojson', 'json', 'mvt'] }
        ],
        responses: [
          { status: 200, description: 'GeoJSON FeatureCollection or Mapbox Vector Tiles' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 500, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/geo/infrastructure?type=node&status=operational"', description: 'Operational nodes' }
        ]
      },
      {
        id: 'geo-tiles',
        productId: 'geospatial-intelligence-api',
        method: 'GET',
        path: '/v1/tiles/{layer}/{z}/{x}/{y}.mvt',
        description: 'Vector tiles for map visualization',
        parameters: [
          { name: 'layer', in: 'path', required: true, type: 'string', description: 'Layer name', enum: ['incidents', 'infrastructure', 'zones', 'boundaries'] },
          { name: 'z', in: 'path', required: true, type: 'integer', description: 'Zoom level (0-16)' },
          { name: 'x', in: 'path', required: true, type: 'integer', description: 'Tile X coordinate' },
          { name: 'y', in: 'path', required: true, type: 'integer', description: 'Tile Y coordinate' }
        ],
        responses: [
          { status: 200, description: 'Mapbox Vector Tile (application/vnd.mapbox-vector-tile)' },
          { status: 404, description: 'Tile not found or layer invalid' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 2000, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/tiles/incidents/10/512/345.mvt"', description: 'Incident vector tile' }
        ]
      }
    ],
    schemas: [
      {
        name: 'GeoIncident',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            type: { type: 'string', const: 'Feature' },
            geometry: { type: 'object', properties: { type: { type: 'string', enum: ['Point'] }, coordinates: { type: 'array', items: { type: 'number' } } } },
            properties: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                severity: { type: 'string', enum: ['critical', 'warning', 'routine'] },
                title: { type: 'string' },
                source: { type: 'string' },
                confidence: { type: 'integer' },
                timestamp: { type: 'string', format: 'date-time' }
              }
            }
          },
          required: ['type', 'geometry', 'properties']
        },
        description: 'GeoJSON Feature for incidents'
      }
    ],
    pricing: [
      {
        name: 'Pay-per-request',
        description: 'Flexible usage-based pricing',
        monthlyPrice: 0,
        perRequestPrice: 2,
        features: ['REST API', 'GeoJSON output', 'Spatial queries', 'Vector tiles'],
        limits: { requestsPerMonth: 1000000 }
      },
      {
        name: 'Volume',
        description: 'High-volume discounted pricing',
        monthlyPrice: 50000,
        perRequestPrice: 0.5,
        features: ['All Pay-per-request features', 'Priority processing', 'Higher rate limits', 'Batch export'],
        limits: { requestsPerMonth: 10000000 }
      }
    ],
    documentation: '/docs/api/geospatial-intelligence',
    changelog: [
      { version: '1.3.0', date: '2026-02-01', changes: ['Added vector tile (MVT) support', 'New boundary layer', 'Improved spatial index performance'] },
      { version: '1.2.0', date: '2025-12-01', changes: ['Distance-based queries', 'GeoJSON output format', 'Administrative boundaries'] },
      { version: '1.0.0', date: '2025-08-15', changes: ['Initial release', 'Point and polygon queries', 'Infrastructure layers'] }
    ],
    tags: ['geospatial', 'gis', 'vector-tiles', 'spatial-queries', 'geojson'],
    createdAt: '2025-08-15T00:00:00Z',
    updatedAt: '2026-02-01T00:00:00Z'
  },
  {
    id: 'incident-data-aggregation',
    name: 'Incident Data Aggregation',
    category: 'Data Infrastructure',
    description: 'Multi-source incident aggregation with deduplication, correlation, and unified schema.',
    longDescription: 'The Incident Data Aggregation service combines incident data from multiple sources (OSINT, government feeds, partner APIs, contributor submissions) into a unified, deduplicated stream. Uses entity resolution and temporal correlation to identify related events across sources. Provides confidence-weighted aggregation with source attribution preserved. Output available as real-time stream, batch exports, or scheduled reports.',
    coverage: 'Multi-source (global with East Africa focus)',
    frequency: 'Continuous / Configurable batch windows',
    accessMethod: 'Webhook, REST API, S3/Blob export',
    licensing: 'Enterprise',
    reliability: '99.0%+',
    status: 'Beta',
    endpoints: [
      {
        id: 'ida-stream',
        productId: 'incident-data-aggregation',
        method: 'GET',
        path: '/v1/aggregation/stream',
        description: 'Server-Sent Events stream of aggregated incidents',
        parameters: [
          { name: 'sources', in: 'query', required: false, type: 'string', description: 'Comma-separated source IDs' },
          { name: 'dedupWindow', in: 'query', required: false, type: 'integer', description: 'Deduplication window in minutes', example: '60' }
        ],
        responses: [
          { status: 200, description: 'SSE stream of incident events' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 10, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" -N "https://api.watchgrid.ke/v1/aggregation/stream"', description: 'Connect to SSE stream' }
        ]
      },
      {
        id: 'ida-batch',
        productId: 'incident-data-aggregation',
        method: 'POST',
        path: '/v1/aggregation/export',
        description: 'Request batch export of aggregated incidents',
        parameters: [
          { name: 'startDate', in: 'body', required: true, type: 'string', description: 'ISO 8601 start date' },
          { name: 'endDate', in: 'body', required: true, type: 'string', description: 'ISO 8601 end date' },
          { name: 'format', in: 'body', required: false, type: 'string', enum: ['json', 'csv', 'parquet'], example: 'parquet' },
          { name: 'delivery', in: 'body', required: false, type: 'string', enum: ['webhook', 's3', 'download'], example: 'webhook' }
        ],
        responses: [
          { status: 202, description: 'Export job queued' },
          { status: 400, description: 'Invalid date range or parameters' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 5, window: 'hour', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -X POST -H "Authorization: Bearer wg_live_abc123" -H "Content-Type: application/json" -d \'{"startDate": "2026-01-01", "endDate": "2026-01-31", "format": "parquet", "delivery": "webhook"}\' "https://api.watchgrid.ke/v1/aggregation/export"', description: 'Request monthly export' }
        ]
      }
    ],
    schemas: [
      {
        name: 'AggregatedIncident',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            sourceIncidents: { type: 'array', items: { type: 'object', properties: { sourceId: { type: 'string' }, sourceIncidentId: { type: 'string' }, confidence: { type: 'number' } } } },
            unifiedSeverity: { type: 'string', enum: ['critical', 'warning', 'routine'] },
            location: { type: 'string' },
            coordinates: { type: 'array', items: { type: 'number' } },
            aggregatedConfidence: { type: 'number' },
            firstReported: { type: 'string', format: 'date-time' },
            lastUpdated: { type: 'string', format: 'date-time' },
            sourceCount: { type: 'integer' }
          }
        },
        description: 'Deduplicated, correlated incident with multi-source attribution'
      }
    ],
    pricing: [
      {
        name: 'Enterprise',
        description: 'Full aggregation pipeline access',
        monthlyPrice: 250000,
        features: ['Real-time SSE stream', 'Batch exports', 'Custom deduplication rules', 'Source management', 'SLA 99%'],
        limits: { exportsPerMonth: 100, streamConnections: 5 }
      }
    ],
    documentation: '/docs/api/incident-aggregation',
    changelog: [
      { version: '0.9.0', date: '2026-01-10', changes: ['Beta release', 'SSE streaming', 'Batch export to Parquet', 'Custom dedup windows'] }
    ],
    tags: ['aggregation', 'deduplication', 'multi-source', 'correlation', 'enterprise'],
    createdAt: '2025-12-01T00:00:00Z',
    updatedAt: '2026-01-10T00:00:00Z'
  },
  {
    id: 'infrastructure-monitoring',
    name: 'Infrastructure Monitoring',
    category: 'Operations',
    description: 'Real-time node health, latency, throughput, and uptime metrics for WatchGrid infrastructure.',
    longDescription: 'The Infrastructure Monitoring product provides observability into WatchGrid\'s data ingestion and processing infrastructure. Metrics include node-level health (CPU, memory, disk, network), feed-specific latency and throughput, validation queue depths, and contributor settlement status. Available as real-time dashboard, Prometheus metrics endpoint, and Grafana dashboards. Alerting webhooks available for threshold breaches.',
    coverage: 'WatchGrid nodes (global)',
    frequency: '30-second intervals / Real-time',
    accessMethod: 'Dashboard, Prometheus, REST API, Webhook alerts',
    licensing: 'Included with API',
    reliability: '99.8%',
    status: 'Available',
    endpoints: [
      {
        id: 'im-nodes',
        productId: 'infrastructure-monitoring',
        method: 'GET',
        path: '/v1/monitoring/nodes',
        description: 'List all infrastructure nodes with current health',
        parameters: [
          { name: 'status', in: 'query', required: false, type: 'string', enum: ['operational', 'degraded', 'offline'] }
        ],
        responses: [
          { status: 200, description: 'Array of node health objects' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 100, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/monitoring/nodes"', description: 'All node health' }
        ]
      },
      {
        id: 'im-metrics',
        productId: 'infrastructure-monitoring',
        method: 'GET',
        path: '/v1/monitoring/metrics',
        description: 'Query time-series metrics',
        parameters: [
          { name: 'metric', in: 'query', required: true, type: 'string', enum: ['latency', 'throughput', 'uptime', 'queue_depth', 'error_rate'] },
          { name: 'nodeId', in: 'query', required: false, type: 'string' },
          { name: 'start', in: 'query', required: true, type: 'string', description: 'ISO 8601 start time' },
          { name: 'end', in: 'query', required: true, type: 'string', description: 'ISO 8601 end time' },
          { name: 'interval', in: 'query', required: false, type: 'string', enum: ['30s', '1m', '5m', '1h'], example: '5m' }
        ],
        responses: [
          { status: 200, description: 'Time-series data points' },
          { status: 400, description: 'Invalid metric or time range' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 200, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/monitoring/metrics?metric=latency&start=2026-01-15T00:00:00Z&end=2026-01-15T01:00:00Z&interval=5m"', description: 'Latency metrics for last hour' }
        ]
      },
      {
        id: 'im-prometheus',
        productId: 'infrastructure-monitoring',
        method: 'GET',
        path: '/v1/monitoring/prometheus',
        description: 'Prometheus metrics endpoint',
        parameters: [],
        responses: [
          { status: 200, description: 'Prometheus text format metrics' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 10, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -H "Authorization: Bearer wg_live_abc123" "https://api.watchgrid.ke/v1/monitoring/prometheus"', description: 'Scrape Prometheus metrics' }
        ]
      }
    ],
    schemas: [
      {
        name: 'NodeHealth',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            nodeId: { type: 'string' },
            status: { type: 'string', enum: ['operational', 'degraded', 'offline'] },
            latency: { type: 'number' },
            throughput: { type: 'number' },
            uptime: { type: 'number' },
            cpu: { type: 'number' },
            memory: { type: 'number' },
            disk: { type: 'number' },
            lastHeartbeat: { type: 'string', format: 'date-time' }
          }
        },
        description: 'Infrastructure node health snapshot'
      }
    ],
    pricing: [
      {
        name: 'Included',
        description: 'Available with any API subscription',
        monthlyPrice: 0,
        features: ['Dashboard', 'REST API', 'Prometheus endpoint', 'Webhook alerts'],
        limits: {}
      }
    ],
    documentation: '/docs/api/infrastructure-monitoring',
    changelog: [
      { version: '2.0.0', date: '2026-01-01', changes: ['Prometheus endpoint', 'Grafana dashboard templates', 'Webhook alerting', '30s granularity'] },
      { version: '1.0.0', date: '2025-07-15', changes: ['Initial release', 'Node health API', 'Basic dashboard'] }
    ],
    tags: ['monitoring', 'observability', 'prometheus', 'grafana', 'infrastructure'],
    createdAt: '2025-07-15T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'risk-analytics-engine',
    name: 'Risk Analytics Engine',
    category: 'Intelligence',
    description: 'Configurable risk scoring, trend analysis, and predictive modeling for security operations.',
    longDescription: 'The Risk Analytics Engine applies statistical models and machine learning to security intelligence data to produce risk scores, trend forecasts, and anomaly detection. Configurable for specific regions, sectors, or threat types. Outputs include risk heatmaps, time-series forecasts, correlation matrices, and automated alerts. Models are retrained weekly with new data. Explainability features show feature importance for each prediction.',
    coverage: 'Configurable regions (global)',
    frequency: 'Daily / Weekly / On-demand',
    accessMethod: 'Platform UI, REST API, Scheduled reports',
    licensing: 'Enterprise',
    reliability: 'N/A (model-dependent)',
    status: 'Development',
    endpoints: [
      {
        id: 'rae-score',
        productId: 'risk-analytics-engine',
        method: 'POST',
        path: '/v1/analytics/risk-score',
        description: 'Calculate risk score for a location or region',
        parameters: [
          { name: 'geometry', in: 'body', required: true, type: 'object', description: 'GeoJSON geometry to score' },
          { name: 'model', in: 'body', required: false, type: 'string', enum: ['general', 'terrorism', 'crime', 'civil_unrest', 'infrastructure'], example: 'general' },
          { name: 'horizon', in: 'body', required: false, type: 'string', enum: ['7d', '30d', '90d'], example: '30d' }
        ],
        responses: [
          { status: 200, description: 'Risk score with contributing factors' },
          { status: 400, description: 'Invalid geometry or parameters' },
          { status: 401, description: 'Invalid or missing API key' },
          { status: 503, description: 'Model unavailable' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 50, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -X POST -H "Authorization: Bearer wg_live_abc123" -H "Content-Type: application/json" -d \'{"geometry": {"type": "Point", "coordinates": [36.82, -1.29]}, "model": "general", "horizon": "30d"}\' "https://api.watchgrid.ke/v1/analytics/risk-score"', description: 'Risk score for Nairobi' }
        ]
      },
      {
        id: 'rae-forecast',
        productId: 'risk-analytics-engine',
        method: 'POST',
        path: '/v1/analytics/forecast',
        description: 'Generate risk forecast for a region',
        parameters: [
          { name: 'geometry', in: 'body', required: true, type: 'object' },
          { name: 'periods', in: 'body', required: false, type: 'integer', example: 12 },
          { name: 'frequency', in: 'body', required: false, type: 'string', enum: ['daily', 'weekly'], example: 'weekly' }
        ],
        responses: [
          { status: 200, description: 'Time-series forecast with confidence intervals' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 20, window: 'minute', scope: 'per_key' },
        examples: []
      }
    ],
    schemas: [
      {
        name: 'RiskScore',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            score: { type: 'number', minimum: 0, maximum: 100 },
            level: { type: 'string', enum: ['very_low', 'low', 'moderate', 'high', 'very_high'] },
            factors: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, weight: { type: 'number' }, value: { type: 'number' } } } },
            model: { type: 'string' },
            horizon: { type: 'string' },
            generatedAt: { type: 'string', format: 'date-time' }
          }
        },
        description: 'Risk score with explainable factors'
      }
    ],
    pricing: [
      {
        name: 'Enterprise',
        description: 'Custom model deployment',
        monthlyPrice: 500000,
        features: ['Custom models', 'Private training data', 'On-premise option', 'Model explainability', 'SLA'],
        limits: { predictionsPerMonth: 100000 }
      }
    ],
    documentation: '/docs/api/risk-analytics',
    changelog: [
      { version: '0.5.0', date: '2026-02-15', changes: ['Alpha release', 'General risk model', 'Point and polygon scoring', '7/30/90 day horizons'] }
    ],
    tags: ['analytics', 'machine-learning', 'predictive', 'risk-scoring', 'forecasting'],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-02-15T00:00:00Z'
  },
  {
    id: 'data-enrichment-pipeline',
    name: 'Data Enrichment Pipeline',
    category: 'Data Infrastructure',
    description: 'Contextual enrichment for third-party security data with entity resolution and geospatial tagging.',
    longDescription: 'The Data Enrichment Pipeline accepts raw security data (incident reports, threat indicators, entity lists) and enriches it with WatchGrid\'s intelligence layer. Enrichment includes: geospatial tagging (admin boundaries, infrastructure proximity), entity resolution (organization, person, vehicle matching), threat intelligence correlation (known actors, TTPs), temporal context (historical patterns, seasonality), and source credibility scoring. Available as synchronous API for real-time enrichment or asynchronous batch processing.',
    coverage: 'Global sources',
    frequency: 'Batch / Stream (configurable)',
    accessMethod: 'REST API, Async batch, Webhook callbacks',
    licensing: 'Per-enrichment',
    reliability: '99.5%+',
    status: 'Beta',
    endpoints: [
      {
        id: 'dep-enrich',
        productId: 'data-enrichment-pipeline',
        method: 'POST',
        path: '/v1/enrichment/enrich',
        description: 'Synchronously enrich a single record or small batch',
        parameters: [
          { name: 'records', in: 'body', required: true, type: 'array', description: 'Records to enrich (max 100)' },
          { name: 'enrichments', in: 'body', required: false, type: 'array', enum: ['geospatial', 'entity', 'threat_intel', 'temporal', 'credibility'], example: ['geospatial', 'entity'] },
          { name: 'options', in: 'body', required: false, type: 'object', description: 'Enrichment options' }
        ],
        responses: [
          { status: 200, description: 'Enriched records with enrichment metadata' },
          { status: 400, description: 'Invalid records or too many records' },
          { status: 401, description: 'Invalid or missing API key' },
          { status: 429, description: 'Rate limit exceeded' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 200, window: 'minute', scope: 'per_key' },
        examples: [
          { language: 'curl', code: 'curl -X POST -H "Authorization: Bearer wg_live_abc123" -H "Content-Type: application/json" -d \'{"records": [{"text": "Incident near JKIA", "lat": -1.32, "lon": 36.92}], "enrichments": ["geospatial", "entity"]}\' "https://api.watchgrid.ke/v1/enrichment/enrich"', description: 'Enrich single record' }
        ]
      },
      {
        id: 'dep-batch',
        productId: 'data-enrichment-pipeline',
        method: 'POST',
        path: '/v1/enrichment/batch',
        description: 'Submit async batch enrichment job',
        parameters: [
          { name: 'inputUrl', in: 'body', required: true, type: 'string', description: 'S3/Blob URL to input file (JSONL, CSV)' },
          { name: 'enrichments', in: 'body', required: true, type: 'array' },
          { name: 'outputUrl', in: 'body', required: true, type: 'string', description: 'S3/Blob URL for output' },
          { name: 'callbackUrl', in: 'body', required: false, type: 'string', description: 'Webhook on completion' }
        ],
        responses: [
          { status: 202, description: 'Batch job queued' },
          { status: 400, description: 'Invalid input/output URLs' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 5, window: 'hour', scope: 'per_key' },
        examples: []
      },
      {
        id: 'dep-status',
        productId: 'data-enrichment-pipeline',
        method: 'GET',
        path: '/v1/enrichment/jobs/{jobId}',
        description: 'Check batch job status',
        parameters: [
          { name: 'jobId', in: 'path', required: true, type: 'string' }
        ],
        responses: [
          { status: 200, description: 'Job status and progress' },
          { status: 404, description: 'Job not found' },
          { status: 401, description: 'Invalid or missing API key' }
        ],
        authentication: 'api_key',
        rateLimit: { requests: 100, window: 'minute', scope: 'per_key' },
        examples: []
      }
    ],
    schemas: [
      {
        name: 'EnrichedRecord',
        version: '1.0.0',
        format: 'json',
        schema: {
          type: 'object',
          properties: {
            originalRecord: { type: 'object' },
            enrichments: {
              type: 'object',
              properties: {
                geospatial: { type: 'object', properties: { admin1: { type: 'string' }, admin2: { type: 'string' }, nearestInfrastructure: { type: 'array', items: { type: 'string' } }, distanceToBorder: { type: 'number' } } },
                entity: { type: 'object', properties: { organizations: { type: 'array', items: { type: 'string' } }, persons: { type: 'array', items: { type: 'string' } }, vehicles: { type: 'array', items: { type: 'string' } } } },
                threatIntel: { type: 'object', properties: { matchedActors: { type: 'array', items: { type: 'string' } }, ttps: { type: 'array', items: { type: 'string' } }, malwareFamilies: { type: 'array', items: { type: 'string' } } } },
                temporal: { type: 'object', properties: { hourOfDay: { type: 'number' }, dayOfWeek: { type: 'number' }, seasonalPattern: { type: 'string' } } },
                credibility: { type: 'object', properties: { sourceScore: { type: 'number' }, corroborationCount: { type: 'integer' }, confidence: { type: 'number' } } }
              }
            }
          }
        },
        description: 'Input record with enrichment results'
      }
    ],
    pricing: [
      {
        name: 'Pay-per-enrichment',
        description: 'Per-record enrichment pricing',
        monthlyPrice: 0,
        perRequestPrice: 5,
        features: ['All enrichment types', 'Sync and async', 'Webhook callbacks'],
        limits: { recordsPerMonth: 1000000 }
      },
      {
        name: 'Volume',
        description: 'High-volume discount',
        monthlyPrice: 100000,
        perRequestPrice: 1,
        features: ['All Pay-per-enrichment features', 'Priority queue', 'Custom enrichment rules'],
        limits: { recordsPerMonth: 10000000 }
      }
    ],
    documentation: '/docs/api/data-enrichment',
    changelog: [
      { version: '0.8.0', date: '2026-01-20', changes: ['Beta release', 'Geospatial and entity enrichment', 'Threat intel correlation', 'Async batch processing'] }
    ],
    tags: ['enrichment', 'entity-resolution', 'geospatial', 'threat-intel', 'batch-processing'],
    createdAt: '2025-12-15T00:00:00Z',
    updatedAt: '2026-01-20T00:00:00Z'
  }
]

export function getDataProductById(id: DataProductId): DataProduct | undefined {
  return DATA_PRODUCTS.find(p => p.id === id)
}

export function getDataProductsByCategory(category: DataProductCategory): DataProduct[] {
  return DATA_PRODUCTS.filter(p => p.category === category)
}

export function getAvailableDataProducts(): DataProduct[] {
  return DATA_PRODUCTS.filter(p => p.status === 'Available')
}
