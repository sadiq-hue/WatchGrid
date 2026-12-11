'use client'

import { useState, useMemo } from 'react'
import { ChevronRight, ChevronDown, ExternalLink, Copy, Code2, BookOpen, TerminalSquare, Shield, Globe, Download, Search, ArrowRight } from 'lucide-react'
import Link from 'next/link'

interface DocNavigationItem {
  id: string
  title: string
  description: string
}

const docsStructure: Record<string, DocNavigationItem[]> = {
  'Getting Started': [
    { id: 'introduction', title: 'Introduction', description: 'Overview of WatchGrid data infrastructure' },
    { id: 'authentication', title: 'Authentication', description: 'API keys, scopes, and rate limits' },
    { id: 'quickstart', title: 'Quick Start', description: 'Make your first API call in 5 minutes' },
    { id: 'errors', title: 'Error Handling', description: 'Error codes, retry logic, and best practices' },
    { id: 'versioning', title: 'API Versioning', description: 'Version lifecycle and migration guide' }
  ],
  'Data Products': [
    { id: 'security-intelligence-feeds', title: 'Security Intelligence Feeds', description: 'Real-time incident feeds with filtering' },
    { id: 'geospatial-intelligence', title: 'Geospatial Intelligence API', description: 'Spatial queries, GeoJSON, and vector tiles' },
    { id: 'incident-aggregation', title: 'Incident Data Aggregation', description: 'Multi-source deduplication and correlation' },
    { id: 'infrastructure-monitoring', title: 'Infrastructure Monitoring', description: 'Node health, metrics, and Prometheus' },
    { id: 'risk-analytics', title: 'Risk Analytics Engine', description: 'Risk scoring and forecasting' },
    { id: 'data-enrichment', title: 'Data Enrichment Pipeline', description: 'Entity resolution and geospatial tagging' }
  ],
  'Guides': [
    { id: 'webhooks', title: 'Webhooks Guide', description: 'Real-time event notifications' },
    { id: 'sdks', title: 'SDKs & Libraries', description: 'JavaScript, Python, Go, and OpenAPI' },
    { id: 'rate-limits', title: 'Rate Limits', description: 'Understanding and optimizing limits' },
    { id: 'pagination', title: 'Pagination', description: 'Cursor-based pagination patterns' },
    { id: 'filtering', title: 'Advanced Filtering', description: 'Spatial, temporal, and attribute filters' },
    { id: 'batch-processing', title: 'Batch Processing', description: 'Async jobs and large data exports' }
  ],
  'Reference': [
    { id: 'endpoints', title: 'Endpoint Reference', description: 'Complete API endpoint documentation' },
    { id: 'schemas', title: 'Data Schemas', description: 'JSON schemas for all data types' },
    { id: 'parameters', title: 'Common Parameters', description: 'Shared query parameters and formats' },
    { id: 'headers', title: 'Response Headers', description: 'Rate limit, pagination, and metadata headers' },
    { id: 'status-codes', title: 'HTTP Status Codes', description: 'Complete status code reference' }
  ],
  'Security & Compliance': [
    { id: 'data-protection', title: 'Data Protection', description: 'Privacy, retention, and DPA compliance' },
    { id: 'audit-logging', title: 'Audit Logging', description: 'Access logs and compliance reporting' },
    { id: 'incident-response', title: 'Incident Response', description: 'Security incident procedures' }
  ]
}

const docContent: Record<string, string> = {
  introduction: `# Introduction

WatchGrid provides security intelligence and infrastructure data through a suite of REST APIs, WebSocket streams, and vector tile services. Our data infrastructure covers East Africa with expanding global coverage.

## Core Principles

- **Source Attribution**: Every data point includes source provenance and confidence scoring
- **Transparency**: Simulated, historical, and live data are clearly distinguished
- **Developer First**: RESTful design, comprehensive SDKs, and interactive documentation
- **Security**: API key authentication, HMAC webhook signatures, audit logging

## Data Products

| Product | Category | Access | Status |
|---------|----------|--------|--------|
| Security Intelligence Feeds | Data Infrastructure | REST, WebSocket, Webhook | Available |
| Geospatial Intelligence API | Data Infrastructure | REST, MVT, GeoJSON | Available |
| Incident Data Aggregation | Data Infrastructure | SSE, Batch Export | Beta |
| Infrastructure Monitoring | Operations | REST, Prometheus | Available |
| Risk Analytics Engine | Intelligence | REST | Development |
| Data Enrichment Pipeline | Data Infrastructure | REST, Async Batch | Beta

## Base URL

\`\`\`
https://api.watchgrid.ke/v1
\`\`\`

All endpoints are versioned. Current version: **v1**.

## Support

- Documentation: \`/docs\`
- Status Page: \`https://status.watchgrid.ke\`
- Email: \`developers@watchgrid.ke\`
- GitHub: \`https://github.com/watchgrid\`
`,
  authentication: `# Authentication

All WatchGrid API endpoints require authentication via API key.

## API Key Authentication

Include your API key in the \`Authorization\` header:

\`\`\`http
Authorization: Bearer wg_live_your_api_key_here
\`\`\`

### Key Format

- **Production**: \`wg_live_\` prefix
- **Test/Development**: \`wg_test_\` prefix

### Scopes

API keys can be scoped to specific data products:

| Scope | Products |
|-------|----------|
| \`security-intelligence-feeds\` | Incident feeds, sources |
| \`geospatial-intelligence-api\` | Spatial queries, vector tiles |
| \`incident-data-aggregation\` | Aggregation stream, batch export |
| \`infrastructure-monitoring\` | Node health, metrics, Prometheus |
| \`risk-analytics-engine\` | Risk scoring, forecasting |
| \`data-enrichment-pipeline\` | Sync/async enrichment |

## Rate Limits

Rate limits are enforced per API key and vary by tier:

| Tier | Requests/Minute | Requests/Day |
|------|-----------------|--------------|
| Developer (Free) | 100 | 10,000 |
| Professional | 1,000 | 500,000 |
| Enterprise | Custom | Custom |

### Rate Limit Headers

\`\`\`http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1705320000
Retry-After: 60
\`\`\`

## Error Responses

\`\`\`json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded. Try again in 60 seconds.",
    "retryAfter": 60
  }
}
\`\`\`
`,
  quickstart: `# Quick Start

Make your first API call in under 5 minutes.

## 1. Get an API Key

1. Sign in to the [Developer Portal](/auth/login)
2. Navigate to [API Keys](/developers/keys)
3. Click "Create API Key"
4. Select scopes (e.g., \`security-intelligence-feeds\`)
5. Copy your key (shown only once!)

## 2. Make Your First Request

\`\`\`bash
curl -H "Authorization: Bearer wg_live_your_key_here" \\
  "https://api.watchgrid.ke/v1/feeds/incidents?limit=5"
\`\`\`

## 3. Explore the Response

\`\`\`json
{
  "data": [
    {
      "id": "INC-2026-8942",
      "severity": "critical",
      "location": "Gilgil / Northern Corridor",
      "coordinates": [36.3, -0.5],
      "note": "Asset vector warning logged near logistics corridor",
      "source": "OSINT + Contributor",
      "confidence": 82,
      "status": "Under Verification",
      "timestamp": "2026-01-15T06:14:00+03:00"
    }
  ],
  "cursor": "abc123",
  "hasMore": true
}
\`\`\`

## 4. Next Steps

- [Browse all endpoints](/docs/reference/endpoints)
- [Set up webhooks](/docs/guides/webhooks)
- [Install an SDK](/docs/guides/sdks)
- [Monitor usage](/developers/usage)
`,
  errors: `# Error Handling

Understanding API errors and implementing robust error handling.

## HTTP Status Codes

| Code | Meaning | Action |
|------|---------|--------|
| 200 | Success | Process response |
| 400 | Bad Request | Fix request parameters |
| 401 | Unauthorized | Check API key |
| 403 | Forbidden | Insufficient scopes |
| 404 | Not Found | Check endpoint/path |
| 429 | Rate Limited | Wait and retry |
| 500 | Server Error | Retry with backoff |
| 503 | Unavailable | Retry with backoff |

## Error Response Format

\`\`\`json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid query parameter: 'severity' must be one of [critical, warning, routine]",
    "details": {
      "field": "severity",
      "allowedValues": ["critical", "warning", "routine"]
    }
  }
}
\`\`\`

## Common Error Codes

| Code | Description |
|------|-------------|
| \`INVALID_API_KEY\` | API key is malformed or revoked |
| \`INSUFFICIENT_SCOPES\` | Key lacks required scope |
| \`RATE_LIMIT_EXCEEDED\` | Too many requests |
| \`VALIDATION_ERROR\` | Request parameter invalid |
| \`SOURCE_UNAVAILABLE\` | Upstream data source down |
| \`INTERNAL_ERROR\` | Unexpected server error |

## Retry Logic

Implement exponential backoff with jitter:

\`\`\`javascript
async function fetchWithRetry(url, options, retries = 3) {
  for (let i = 0; i < retries; i++) {
    const response = await fetch(url, options)
    if (response.ok) return response
    if (response.status === 429) {
      const retryAfter = parseInt(response.headers.get('Retry-After') || '60')
      await new Promise(r => setTimeout(r, retryAfter * 1000))
      continue
    }
    if (response.status >= 500) {
      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000 + Math.random() * 1000))
      continue
    }
    throw new Error(await response.text())
  }
  throw new Error('Max retries exceeded')
}
\`\`\`
`,
  versioning: `# API Versioning

How WatchGrid manages API versions and migrations.

## Versioning Strategy

- **URL Versioning**: \`/v1/\`, \`/v2/\` in URL path
- **Semantic Versioning**: Major.Minor.Patch for schemas
- **Deprecation Policy**: 12 months notice for breaking changes

## Current Version

**v1** - Released 2025-06-15, stable

## Version Lifecycle

| Stage | Duration | Description |
|-------|----------|-------------|
| Beta | 3-6 months | New features, may change |
| Stable | 12+ months | Production ready |
| Deprecated | 12 months | Supported but not enhanced |
| Retired | - | No longer accessible |

## Migration Guide

When upgrading versions:

1. Review [changelog](/docs/changelog)
2. Test in development with new version
3. Update SDK if applicable
4. Deploy to staging
5. Monitor error rates
6. Switch production traffic

## Deprecation Headers

\`\`\`http
Sunset: Sat, 01 Jan 2027 00:00:00 GMT
Deprecation: true
Link: <https://api.watchgrid.ke/v2/>; rel="successor-version"
\`\`\`
`,
  webhooks: `# Webhooks Guide

Set up real-time event notifications for your applications.

## Overview

Webhooks deliver events to your HTTPS endpoint as they occur. Configure which events you want to receive.

## Creating a Webhook

\`\`\`bash
curl -X POST -H "Authorization: Bearer wg_live_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://your-app.com/webhook",
    "events": ["incident.created", "incident.critical"],
    "secret": "your-webhook-secret"
  }' \\
  "https://api.watchgrid.ke/v1/webhooks"
\`\`\`

## Event Types

| Event | Description |
|-------|-------------|
| \`incident.created\` | New incident created |
| \`incident.updated\` | Incident modified |
| \`incident.critical\` | Critical severity incident |
| \`incident.resolved\` | Incident resolved |
| \`source.status_changed\` | Source health changed |
| \`ingestion.batch_complete\` | Batch job finished |
| \`enrichment.job_complete\` | Enrichment job finished |
| \`analytics.risk_alert\` | Risk threshold exceeded |

## Payload Format

\`\`\`json
{
  "id": "evt_01H8X9Y2Z3",
  "type": "incident.created",
  "timestamp": "2026-01-15T14:32:00Z",
  "data": {
    "id": "INC-2026-8942",
    "severity": "critical",
    "location": "Gilgil / Northern Corridor"
  }
}
\`\`\`

## Signature Verification

\`\`\`javascript
const crypto = require('crypto')

function verifySignature(payload, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex')
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
}

// Usage
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-watchgrid-signature']
  if (!verifySignature(req.body, signature, process.env.WEBHOOK_SECRET)) {
    return res.status(401).send('Invalid signature')
  }
  // Process event
  res.status(200).send('OK')
})
\`\`\`

## Retry Policy

- Default: 3 retries with exponential backoff
- Configurable: max 10 retries, up to 5 min backoff
- Jitter applied to prevent thundering herd

## Testing

Use the [Developer Portal](/developers/webhooks) to send test events.
`,
  sdks: `# SDKs & Libraries

Official and community-supported client libraries.

## Official SDKs

### JavaScript / TypeScript

\`\`\`bash
npm install @watchgrid/sdk
\`\`\`

\`\`\`typescript
import { WatchGrid } from '@watchgrid/sdk'

const client = new WatchGrid({ apiKey: 'wg_live_your_key' })

// Get incidents
const incidents = await client.incidents.list({
  severity: 'critical',
  limit: 50
})

// Subscribe to real-time feed
for await (const incident of client.incidents.stream()) {
  console.log('New incident:', incident)
}
\`\`\`

### Python

\`\`\`bash
pip install watchgrid-sdk
\`\`\`

\`\`\`python
from watchgrid import WatchGrid

client = WatchGrid(api_key="wg_live_your_key")

# Sync requests
incidents = client.incidents.list(severity="critical", limit=50)

# Async streaming
async for incident in client.incidents.stream():
    print(f"New incident: {incident.id}")
\`\`\`

### Go

\`\`\`bash
go get github.com/watchgrid/go-sdk
\`\`\`

\`\`\`go
package main

import (
    "context"
    "fmt"
    "github.com/watchgrid/go-sdk"
)

func main() {
    client := watchgrid.NewClient("wg_live_your_key")
    
    incidents, err := client.Incidents.List(context.Background(), &watchgrid.ListOptions{
        Severity: "critical",
        Limit: 50,
    })
    if err != nil {
        panic(err)
    }
    fmt.Printf("Found %d incidents\n", len(incidents))
}
\`\`\`

## OpenAPI Specification

Generate clients for any language:

\`\`\`bash
# Download spec
curl -H "Authorization: Bearer wg_live_your_key" \\
  "https://api.watchgrid.ke/openapi.json" > watchgrid-api.json

# Generate with openapi-generator
openapi-generator generate -i watchgrid-api.json -g python -o ./python-client
\`\`\`

## Community Libraries

| Language | Library | Status |
|----------|---------|--------|
| Rust | \`watchgrid-rs\` | Community |
| Java | \`watchgrid-java\` | Community |
| .NET | \`WatchGrid.Client\` | Community |
| PHP | \`watchgrid/php-sdk\` | Community |

Want to contribute? See [CONTRIBUTING.md](https://github.com/watchgrid/sdks)
`,
  'rate-limits': `# Rate Limits

Understanding and optimizing API rate limits.

## Limits by Tier

| Tier | Requests/Minute | Requests/Day | Concurrent | Webhooks |
|------|-----------------|--------------|------------|----------|
| Developer | 100 | 10,000 | 5 | 2 |
| Professional | 1,000 | 500,000 | 20 | 10 |
| Enterprise | Custom | Custom | Custom | Custom |

## Per-Endpoint Limits

Some endpoints have stricter limits:

| Endpoint | Limit |
|----------|-------|
| \`/v1/feeds/incidents\` | 1,000/min |
| \`/v1/geo/incidents\` | 500/min |
| \`/v1/aggregation/stream\` | 10/min (connections) |
| \`/v1/enrichment/enrich\` | 200/min |
| \`/v1/webhooks\` | 10/min (writes) |

## Headers

\`\`\`http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1705320000
Retry-After: 60
\`\`\`

## Best Practices

1. **Cache responses** - Cache GET responses for 30-60 seconds
2. **Use pagination** - Fetch only what you need
3. **Batch requests** - Use batch endpoints where available
4. **Monitor usage** - Check \`/developers/usage\` regularly
4. **Implement backoff** - Exponential backoff on 429
`,
  pagination: `# Pagination

Cursor-based pagination for efficient large dataset retrieval.

## Cursor Pagination

All list endpoints support cursor-based pagination:

\`\`\`bash
# First page
curl "https://api.watchgrid.ke/v1/feeds/incidents?limit=100"

# Response includes cursor
{
  "data": [...],
  "cursor": "abc123def456",
  "hasMore": true
}

# Next page
curl "https://api.watchgrid.ke/v1/feeds/incidents?limit=100&cursor=abc123def456"
\`\`\`

## Parameters

| Parameter | Description |
|-----------|-------------|
| \`limit\` | Results per page (1-500, default 100) |
| \`cursor\` | Pagination cursor from previous response |

## Response Fields

\`\`\`json
{
  "data": [...],
  "cursor": "abc123def456",
  "hasMore": true
}
\`\`\`

## Best Practices

- Always use \`cursor\` for pagination (not offset)
- Store cursor for resume capability
- \`hasMore: false\` indicates last page
- Cursors expire after 24 hours
`,
  filtering: `# Advanced Filtering

Powerful filtering capabilities across all data products.

## Incident Feed Filters

\`\`\`bash
curl "https://api.watchgrid.ke/v1/feeds/incidents?severity=critical&source=osint&bbox=36.5,-1.5,37.5,-0.5&since=2026-01-15T00:00:00Z"
\`\`\`

## Available Filters

| Parameter | Type | Description |
|-----------|------|-------------|
| \`severity\` | enum | critical, warning, routine |
| \`source\` | enum | osint, telemetry, contributor, partner |
| \`bbox\` | string | minLon,minLat,maxLon,maxLat |
| \`since\` | ISO 8601 | Filter by timestamp |
| \`tags\` | array | Filter by tags |

## Geospatial Filters

\`\`\`bash
# Within distance
curl "https://api.watchgrid.ke/v1/geo/incidents?distance=-1.29,36.82,50"

# Intersects geometry
curl "https://api.watchgrid.ke/v1/geo/incidents?intersects={\"type\":\"Polygon\",\"coordinates\":[[...]]}"

# Within bounding box
curl "https://api.watchgrid.ke/v1/geo/incidents?bbox=36.5,-1.5,37.5,-0.5"
\`\`\`

## Geospatial Formats

- Input: GeoJSON, WKT, bounding box
- Output: GeoJSON (default), JSON, MVT vector tiles
`,
  'batch-processing': `# Batch Processing

Async processing for large datasets and enrichment jobs.

## Enrichment Batch Jobs

\`\`\`bash
# Submit job
curl -X POST -H "Authorization: Bearer wg_live_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "inputUrl": "s3://my-bucket/input.jsonl",
    "enrichments": ["geospatial", "entity", "threat_intel"],
    "outputUrl": "s3://my-bucket/output/",
    "callbackUrl": "https://my-app.com/webhook/enrichment-complete"
  }' \\
  "https://api.watchgrid.ke/v1/enrichment/batch"
\`\`\`

## Job Status

\`\`\`bash
curl -H "Authorization: Bearer wg_live_key" \\
  "https://api.watchgrid.ke/v1/enrichment/jobs/job_01H8X9Y2Z3"
\`\`\`

\`\`\`json
{
  "id": "job_01H8X9Y2Z3",
  "status": "processing",
  "progress": 65,
  "recordsProcessed": 65000,
  "recordsTotal": 100000,
  "startedAt": "2026-01-15T14:00:00Z",
  "estimatedCompletion": "2026-01-15T14:45:00Z"
}
\`\`\`

## Input Formats

| Format | Description |
|--------|-------------|
| JSONL | One JSON object per line |
| CSV | Comma-separated with headers |
| Parquet | Columnar format (recommended for large) |

## Output Formats

| Format | Use Case |
|--------|-----------|
| JSONL | Streaming processing |
| Parquet | Analytics, data lakes |
| CSV | Spreadsheet compatibility |

## Limits

- Max input: 100MB (JSONL/CSV), 500MB (Parquet)
- Max records: 10M per job
- Concurrent jobs: 3 (Professional), 10 (Enterprise)
`,
  endpoints: `# Endpoint Reference

Complete API endpoint documentation.

## Security Intelligence Feeds

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | \`/v1/feeds/incidents\` | List incidents with filters |
| GET | \`/v1/feeds/sources\` | List intelligence sources |
| POST | \`/v1/webhooks\` | Register webhook |

## Geospatial Intelligence

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | \`/v1/geo/incidents\` | Spatial incident queries |
| GET | \`/v1/geo/infrastructure\` | Infrastructure layers |
| GET | \`/v1/tiles/{layer}/{z}/{x}/{y}.mvt\` | Vector tiles |

## Incident Aggregation

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | \`/v1/aggregation/stream\` | SSE incident stream |
| POST | \`/v1/aggregation/export\` | Request batch export |

## Infrastructure Monitoring

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | \`/v1/monitoring/nodes\` | Node health |
| GET | \`/v1/monitoring/metrics\` | Time-series metrics |
| GET | \`/v1/monitoring/prometheus\` | Prometheus endpoint |

## Risk Analytics

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | \`/v1/analytics/risk-score\` | Calculate risk score |
| POST | \`/v1/analytics/forecast\` | Generate forecast |

## Data Enrichment

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | \`/v1/enrichment/enrich\` | Sync enrichment |
| POST | \`/v1/enrichment/batch\` | Async batch job |
| GET | \`/v1/enrichment/jobs/{id}\` | Job status |

## Webhooks

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | \`/v1/webhooks\` | Create webhook |
| GET | \`/v1/webhooks\` | List webhooks |
| GET | \`/v1/webhooks/{id}\` | Get webhook |
| DELETE | \`/v1/webhooks/{id}\` | Delete webhook |
| POST | \`/v1/webhooks/{id}/test\` | Test webhook |

## API Keys

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | \`/v1/keys\` | Create key |
| GET | \`/v1/keys\` | List keys |
| GET | \`/v1/keys/{id}\` | Get key details |
| DELETE | \`/v1/keys/{id}\` | Revoke key |
`,
  schemas: `# Data Schemas

JSON schemas for all data types.

## Incident

\`\`\`json
{
  "type": "object",
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "severity": { "type": "string", "enum": ["critical", "warning", "routine"] },
    "location": { "type": "string" },
    "coordinates": { "type": "array", "items": { "type": "number" }, "minItems": 2, "maxItems": 2 },
    "note": { "type": "string" },
    "source": { "type": "string" },
    "confidence": { "type": "integer", "minimum": 0, "maximum": 100 },
    "status": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "tags": { "type": "array", "items": { "type": "string" } }
  },
  "required": ["id", "severity", "location", "timestamp"]
}
\`\`\`

## Source

\`\`\`json
{
  "type": "object",
  "properties": {
    "id": { "type": "string" },
    "name": { "type": "string" },
    "category": { "type": "string", "enum": ["osint", "telemetry", "contributor", "partner"] },
    "status": { "type": "string", "enum": ["active", "degraded", "offline"] },
    "reliability": { "type": "number" },
    "lastUpdate": { "type": "string", "format": "date-time" },
    "coverage": { "type": "string" }
  }
}
\`\`\`

## Enriched Record

\`\`\`json
{
  "type": "object",
  "properties": {
    "originalRecord": { "type": "object" },
    "enrichments": {
      "type": "object",
      "properties": {
        "geospatial": {
          "type": "object",
          "properties": {
            "admin1": { "type": "string" },
            "admin2": { "type": "string" },
            "nearestInfrastructure": { "type": "array", "items": { "type": "string" } },
            "distanceToBorder": { "type": "number" }
          }
        },
        "entity": {
          "type": "object",
          "properties": {
            "organizations": { "type": "array", "items": { "type": "string" } },
            "persons": { "type": "array", "items": { "type": "string" } },
            "vehicles": { "type": "array", "items": { "type": "string" } }
          }
        },
        "threatIntel": {
          "type": "object",
          "properties": {
            "matchedActors": { "type": "array", "items": { "type": "string" } },
            "ttps": { "type": "array", "items": { "type": "string" } },
            "malwareFamilies": { "type": "array", "items": { "type": "string" } }
          }
        },
        "temporal": {
          "type": "object",
          "properties": {
            "hourOfDay": { "type": "number" },
            "dayOfWeek": { "type": "number" },
            "seasonalPattern": { "type": "string" }
          }
        },
        "credibility": {
          "type": "object",
          "properties": {
            "sourceScore": { "type": "number" },
            "corroborationCount": { "type": "integer" },
            "confidence": { "type": "number" }
          }
        }
      }
    }
  }
}
\`\`\`

## GeoJSON Feature

\`\`\`json
{
  "type": "object",
  "properties": {
    "type": { "type": "string", "const": "Feature" },
    "geometry": {
      "type": "object",
      "properties": {
        "type": { "type": "string", "enum": ["Point", "Polygon"] },
        "coordinates": { "type": "array" }
      }
    },
    "properties": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "severity": { "type": "string", "enum": ["critical", "warning", "routine"] },
        "title": { "type": "string" },
        "source": { "type": "string" },
        "confidence": { "type": "integer" },
        "timestamp": { "type": "string", "format": "date-time" }
      }
    }
  },
  "required": ["type", "geometry", "properties"]
}
\`\`\`
`,
  parameters: `# Common Parameters

Shared query parameters and formats across endpoints.

## Date/Time Format

All timestamps use **ISO 8601** format:

\`\`\`
2026-01-15T14:32:00Z
2026-01-15T14:32:00+03:00
\`\`\`

## Bounding Box

Format: \`minLon,minLat,maxLon,maxLat\`

\`\`\`
36.5,-1.5,37.5,-0.5
\`\`\`

## Distance Filter

Format: \`lat,lon,radiusKm\`

\`\`\`
-1.29,36.82,50
\`\`\`

## Geometry Input

Accepted formats for spatial queries:

| Format | Example |
|--------|---------|
| GeoJSON | \`{"type":"Point","coordinates":[36.82,-1.29]}\` |
| WKT | \`POINT(36.82 -1.29)\` |
| Bounding Box | \`36.5,-1.5,37.5,-0.5\` |

## Pagination

| Parameter | Type | Default | Max |
|-----------|------|---------|-----|
| \`limit\` | integer | 100 | 500 |
| \`cursor\` | string | - | - |

## Field Selection

\`\`\`
fields=id,severity,location,timestamp
\`\`\`

## Sorting

\`\`\`
sort=-timestamp  # Descending
sort=timestamp   # Ascending
\`\`\`
`,
  headers: `# Response Headers

Standard headers included in API responses.

## Rate Limit Headers

| Header | Description |
|--------|-------------|
| \`X-RateLimit-Limit\` | Maximum requests in window |
| \`X-RateLimit-Remaining\` | Requests remaining in window |
| \`X-RateLimit-Reset\` | Unix timestamp when window resets |
| \`Retry-After\` | Seconds until next request allowed (on 429) |

## Pagination Headers

| Header | Description |
|--------|-------------|
| \`Link\` | RFC 5988 pagination links |
| \`X-Cursor\` | Current pagination cursor |
| \`X-Has-More\` | Boolean: more results available |

## Request ID

| Header | Description |
|--------|-------------|
| \`X-Request-ID\` | Unique request identifier for debugging |

## Deprecation Headers

| Header | Description |
|--------|-------------|
| \`Sunset\` | RFC 8594 sunset date |
| \`Deprecation\` | Boolean: endpoint deprecated |
| \`Link\` | Successor version URL |

## Cache Headers

| Header | Description |
|--------|-------------|
| \`Cache-Control\` | Caching directives |
| \`ETag\` | Entity tag for conditional requests |
| \`Last-Modified\` | Last modification timestamp |

## Security Headers

| Header | Description |
|--------|-------------|
| \`X-Content-Type-Options\` | nosniff |
| \`X-Frame-Options\` | DENY |
| \`X-XSS-Protection\` | 1; mode=block |
| \`Strict-Transport-Security\` | HSTS policy |
`,
  'status-codes': `# HTTP Status Codes

Complete status code reference for WatchGrid API.

## Success Codes

| Code | Name | Description |
|------|------|-------------|
| 200 | OK | Request successful |
| 201 | Created | Resource created |
| 202 | Accepted | Request accepted for async processing |
| 204 | No Content | Success, no response body |

## Client Error Codes

| Code | Name | Description |
|------|------|-------------|
| 400 | Bad Request | Invalid request parameters |
| 401 | Unauthorized | Missing or invalid API key |
| 403 | Forbidden | Insufficient scopes or permissions |
| 404 | Not Found | Resource not found |
| 422 | Unprocessable Entity | Valid request, semantic error |
| 429 | Too Many Requests | Rate limit exceeded |

## Server Error Codes

| Code | Name | Description |
|------|------|-------------|
| 500 | Internal Server Error | Unexpected server error |
| 502 | Bad Gateway | Upstream service error |
| 503 | Service Unavailable | Temporary overload or maintenance |
| 504 | Gateway Timeout | Upstream timeout |

## Error Response Format

All errors follow consistent format:

\`\`\`json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "details": {}
  }
}
\`\`\`

## Common Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| \`INVALID_API_KEY\` | 401 | API key malformed or revoked |
| \`INSUFFICIENT_SCOPES\` | 403 | Key lacks required scope |
| \`RATE_LIMIT_EXCEEDED\` | 429 | Too many requests |
| \`VALIDATION_ERROR\` | 400 | Parameter validation failed |
| \`SOURCE_UNAVAILABLE\` | 503 | Upstream data source down |
| \`INTERNAL_ERROR\` | 500 | Unexpected server error |
| \`JOB_NOT_FOUND\` | 404 | Async job not found |
| \`WEBHOOK_DELIVERY_FAILED\` | N/A | Webhook delivery failed after retries |
`,
  'data-protection': `# Data Protection

Privacy, retention, and compliance information.

## Data Categories

| Category | Description | Retention |
|----------|-------------|-----------|
| Incident Data | Security events, locations, metadata | 365 days |
| Source Metadata | Source configs, health status | 365 days |
| API Logs | Request/response metadata | 90 days |
| Webhook Deliveries | Payloads, signatures, responses | 30 days |
| Enrichment Jobs | Input/output data | 7 days (output) |
| API Keys | Key metadata, usage stats | Duration of key + 90 days |

## Data Protection Act (Kenya, 2019) Compliance

- **Lawful Basis**: Legitimate interest (security intelligence)
- **Data Subject Rights**: Access, rectification, erasure, portability
- **Data Processing Agreements**: Available for enterprise
- **Cross-Border Transfers**: Standard contractual clauses
- **Breach Notification**: Within 72 hours per DPA

## Retention Policies

- **Incident Data**: Auto-expired after 365 days
- **API Logs**: Aggregated after 90 days, raw logs purged
- **Webhook Payloads**: Encrypted at rest, purged after 30 days
- **Enrichment Output**: Available for 7 days, then auto-deleted

## Access Control

- Role-based access (Owner, Admin, Developer, Viewer)
- Audit logs for all data access
- API key scoping limits data exposure
- Organization-level data isolation

## Compliance

- **Kenya DPA (2019)**: Compliant
- **ISO 27001**: Controls implemented
- **SOC 2 Type II**: In progress (enterprise)
- **GDPR**: Adequacy assessment for EU transfers
`,
  'audit-logging': `# Audit Logging

Access logs and compliance reporting.

## Logged Events

| Event Category | Examples |
|----------------|----------|
| Authentication | Login, API key creation, MFA changes |
| Data Access | Incident queries, exports, enrichment jobs |
| Configuration | Webhook changes, API key rotations, scope changes |
| Billing | Subscription changes, usage threshold alerts |
| Security | Failed logins, rate limit hits, suspicious activity |

## Log Format

\`\`\`json
{
  "timestamp": "2026-01-15T14:32:00Z",
  "eventId": "evt_01H8X9Y2Z3",
  "eventType": "api_key_created",
  "actor": {
    "type": "user",
    "id": "usr_01H8X9Y2Z3",
    "email": "dev@company.com"
  },
  "resource": {
    "type": "api_key",
    "id": "key_01H8X9Y2Z3"
  },
  "metadata": {
    "scopes": ["security-intelligence-feeds"],
    "ipAddress": "192.0.2.1"
  }
}
\`\`\`

## Accessing Audit Logs

- **Developer Portal**: \`/developers/audit\` (last 90 days)
- **API**: \`GET /v1/audit-logs\` (enterprise)
- **Export**: CSV, JSON, SIEM formats
- **Retention**: 365 days (enterprise: custom)

## SIEM Integration

- **Splunk**: HTTP Event Collector
- **Elastic**: Beats / Logstash
- **Datadog**: HTTP API
- **Custom**: Webhook delivery
`,
  'incident-response': `# Incident Response

Security incident procedures for WatchGrid platform.

## Severity Levels

| Level | Response Time | Escalation |
|-------|---------------|------------|
| SEV-1 (Critical) | 15 minutes | CTO, Security Lead, On-call |
| SEV-2 (High) | 1 hour | Security Lead, On-call |
| SEV-3 (Medium) | 4 hours | On-call Engineer |
| SEV-4 (Low) | Next business day | Team Lead |

## Incident Types

| Type | Description | Example |
|------|-------------|---------|
| Data Breach | Unauthorized data access | API key compromise |
| Service Outage | Platform unavailable | API returning 5xx |
| Data Integrity | Corrupted/incorrect data | Feed returning wrong coordinates |
| Abuse | Platform misuse | Scraping, credential stuffing |
| Dependency Failure | Upstream failure | Source feed down |

## Reporting Security Issues

**Email**: \`security@watchgrid.ke\`
**PGP**: \`https://watchgrid.ke/security.pgp\`
**Response**: Within 24 hours

## Responsible Disclosure

- No public disclosure until fix deployed
- Credit in security advisories (optional)
- Bug bounty: \`https://watchgrid.ke/bounty\`

## Post-Incident

- Root cause analysis within 5 business days
- Action items tracked to completion
- Customer notification per severity
- Lessons learned published (anonymized)
`
}

export default function DocsPage() {
  const [selectedDoc, setSelectedDoc] = useState<string>('introduction')
  const [searchQuery, setSearchQuery] = useState('')

  const allDocs = Object.entries(docContent).flatMap(([id, content]) => {
    const section = Object.entries(docsStructure).find(([_, docs]) => docs.some(d => d.id === id))
    return { id, title: docsStructure[section?.[0] || '']?.find(d => d.id === id)?.title || id, section: section?.[0] }
  })

  const filteredDocs = useMemo(() => {
    if (!searchQuery) return allDocs
    return allDocs.filter(doc =>
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      docContent[doc.id]?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [searchQuery, allDocs])

  const currentContent = docContent[selectedDoc] || ''

  function renderMarkdown(content: string) {
    const lines = content.split('\n')
    const elements: React.ReactNode[] = []
    let inCodeBlock = false
    let codeBlockContent = ''
    let inList = false
    let listItems: string[] = []
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      
      // Handle code blocks
      if (line.startsWith('```')) {
        if (inCodeBlock) {
          elements.push(
            <pre key={i} className="code-block">
              <code>{codeBlockContent}</code>
            </pre>
          )
          inCodeBlock = false
          codeBlockContent = ''
        } else {
          inCodeBlock = true
          codeBlockContent = ''
        }
        continue
      }
      
      if (inCodeBlock) {
        codeBlockContent += line + '\n'
        continue
      }
      
      // Handle headings
      if (line.startsWith('### ')) {
        elements.push(<h3 key={i}>{line.slice(4)}</h3>)
        continue
      }
      if (line.startsWith('## ')) {
        elements.push(<h2 key={i}>{line.slice(3)}</h2>)
        continue
      }
      if (line.startsWith('# ')) {
        elements.push(<h1 key={i}>{line.slice(2)}</h1>)
        continue
      }
      
      // Handle tables
      if (line.startsWith('|') && line.endsWith('|')) {
        const cells = line.split('|').slice(1, -1).map(c => c.trim())
        const isHeader = i > 0 && lines[i-1].startsWith('|') && lines[i-1].includes('---')
        elements.push(
          <div key={i} className="table-row" role="row">
            {cells.map((cell, idx) => (
              <div key={idx} className={`table-cell ${isHeader ? 'header' : ''}`} role={isHeader ? 'columnheader' : 'cell'}>
                {cell}
              </div>
            ))}
          </div>
        )
        continue
      }
      
      // Handle lists
      if (line.startsWith('- ') || line.startsWith('* ')) {
        elements.push(<li key={i}>{line.slice(2)}</li>)
        continue
      }
      if (line.match(/^\d+\. /)) {
        elements.push(<li key={i}>{line.slice(line.indexOf(' ') + 1)}</li>)
        continue
      }
      
      // Handle empty lines
      if (line.trim() === '') {
        elements.push(<br key={i} />)
        continue
      }
      
      // Regular paragraph
      elements.push(<p key={i}>{line}</p>)
    }
    
    return elements
  }

  return (
    <main className="docs-shell">
      <header className="docs-header">
        <div className="header-content">
          <div>
            <h1>Documentation</h1>
            <p className="header-subtitle">Complete API reference, guides, and tutorials</p>
          </div>
          <div className="header-actions">
            <Link href="/developers" className="button button-ghost"><ArrowRight /> Developer Portal</Link>
            <Link href="/auth/create" className="button button-primary"><Code2 /> Get API Key</Link>
          </div>
        </div>
      </header>

      <div className="docs-body">
        <aside className="docs-sidebar">
          <div className="sidebar-search">
            <Search />
            <input
              type="text"
              placeholder="Search documentation..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
              <nav className="docs-nav">
                {Object.entries(docsStructure).map(([section, docs]) => (
                  <div key={section} className="nav-section">
                    <h3 className="nav-section-title">{section}</h3>
                    <ul>
                      {docs.map(doc => (
                        <li key={doc.id}>
                          <Link
                            href={`/developers/docs?doc=${doc.id}`}
                            className={`nav-link ${selectedDoc === doc.id ? 'active' : ''}`}
                          >
                            {doc.title}
                            <span className="nav-desc">{doc.description}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
        </aside>

        <section className="docs-main">
          <article className="doc-content">
            <div className="doc-header">
              <h1>{docsStructure[Object.entries(docsStructure).find(([_, docs]) => docs.some(d => d.id === selectedDoc))?.[0] || '']?.find(d => d.id === selectedDoc)?.title || selectedDoc}</h1>
              <div className="doc-meta">
                <span className="section-badge">
                  {Object.entries(docsStructure).find(([section, docs]) => docs.some(d => d.id === selectedDoc))?.[0] || 'Reference'}
                </span>
              </div>
            </div>
            <div className="doc-body">{renderMarkdown(currentContent)}</div>
          </article>
        </section>
      </div>
    </main>
  )
}
