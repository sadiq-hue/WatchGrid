// Connector plugin interface and registry for Phase 2 ingestion gateway

export interface ConnectorConfig {
  provider: string
  url?: string
  method?: 'GET' | 'POST'
  headers?: Record<string, string>
  query?: Record<string, string>
  body?: unknown
  pagination?: {
    type: 'cursor' | 'offset' | 'page'
    cursorPath?: string
    offsetParam?: string
    pageParam?: string
    pageSize?: number
    maxPages?: number
  }
  auth?: {
    type: 'none' | 'bearer' | 'api_key' | 'basic'
    tokenRef?: string
    headerName?: string
  }
  rateLimit?: {
    requestsPerMinute: number
    burstSize?: number
  }
  redaction?: {
    fields: string[]
    replacement?: string
  }
  validation?: {
    requiredFields: string[]
    schema?: Record<string, unknown>
  }
}

export interface NormalizedObservation {
  externalId: string
  type: string
  title: string
  summary?: string
  occurredAt: string
  observedAt?: string
  location?: { type: 'Point'; coordinates: [number, number] }
  locationLabel?: string
  sourceConfidence?: number
  systemConfidence?: number
  severity?: 'low' | 'medium' | 'high' | 'critical'
  attributes?: Record<string, unknown>
  metadata?: Record<string, unknown>
}

export interface FetchResult {
  observations: NormalizedObservation[]
  cursor?: string
  etag?: string
  lastModified?: string
  rawPayload: unknown
  statusCode: number
  headers: Record<string, string>
}

export interface ConnectorPlugin {
  name: string
  fetch(connector: {
    id: string
    configuration: ConnectorConfig
    cursorState: Record<string, unknown>
  }, context: {
    timeoutMs: number
    signal: AbortSignal
    credentials?: Record<string, string>
  }): Promise<FetchResult>
  validate?(payload: unknown): { valid: boolean; errors: string[] }
  normalize?(raw: unknown): NormalizedObservation[]
}

const registry = new Map<string, ConnectorPlugin>()

export function registerPlugin(plugin: ConnectorPlugin): void {
  registry.set(plugin.name, plugin)
}

export function getPlugin(name: string): ConnectorPlugin | undefined {
  return registry.get(name)
}

export function listPlugins(): string[] {
  return Array.from(registry.keys())
}

// Generic REST polling plugin
export const restPlugin: ConnectorPlugin = {
  name: 'rest',
  async fetch(connector, context) {
    const config = connector.configuration
    const url = new URL(config.url!)
    if (config.query) {
      for (const [k, v] of Object.entries(config.query)) url.searchParams.set(k, v)
    }
    if (connector.cursorState.cursor && config.pagination?.cursorPath) {
      url.searchParams.set(config.pagination.cursorPath, String(connector.cursorState.cursor))
    }

    const headers: Record<string, string> = { 'Accept': 'application/json', ...(config.headers ?? {}) }
    if (config.auth?.type === 'bearer' && context.credentials?.token) {
      headers['Authorization'] = `Bearer ${context.credentials.token}`
    } else if (config.auth?.type === 'api_key' && context.credentials?.apiKey) {
      headers[config.auth.headerName ?? 'X-API-Key'] = context.credentials.apiKey
    }

    const response = await fetch(url.toString(), {
      method: config.method ?? 'GET',
      headers,
      body: config.body ? JSON.stringify(config.body) : undefined,
      signal: context.signal,
    })

    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)

    const raw = await response.json()
    const observations = config.provider ? [] : (Array.isArray(raw) ? raw : (raw as any).items ?? (raw as any).results ?? (raw as any).data ?? [])
    const normalized: NormalizedObservation[] = observations.map((item: any) => ({
      externalId: String(item.id ?? item.externalId ?? item.external_id ?? Math.random()),
      type: item.type ?? item.observation_type ?? 'event',
      title: item.title ?? item.name ?? 'Untitled',
      summary: item.summary ?? item.description,
      occurredAt: item.occurredAt ?? item.occurred_at ?? item.date ?? new Date().toISOString(),
      observedAt: item.observedAt ?? item.observed_at,
      location: item.location ?? (item.latitude && item.longitude ? { type: 'Point', coordinates: [item.longitude, item.latitude] } : undefined),
      locationLabel: item.locationLabel ?? item.location_label,
      sourceConfidence: item.sourceConfidence ?? item.source_confidence,
      systemConfidence: item.systemConfidence ?? item.system_confidence,
      severity: item.severity,
      attributes: item.attributes,
      metadata: item.metadata,
    }))

    return {
      observations: normalized,
      cursor: (raw as any).nextCursor ?? (raw as any).next_cursor ?? (raw as any).cursor,
      etag: response.headers.get('etag') ?? undefined,
      lastModified: response.headers.get('last-modified') ?? undefined,
      rawPayload: raw,
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
    }
  },
  validate(payload) {
    if (!payload) return { valid: false, errors: ['Empty payload'] }
    return { valid: true, errors: [] }
  },
}

// Generic RSS/Atom parser plugin
export const rssPlugin: ConnectorPlugin = {
  name: 'rss',
  async fetch(connector, context) {
    const config = connector.configuration
    const response = await fetch(config.url!, { signal: context.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    const text = await response.text()
    const observations: NormalizedObservation[] = []
    // Simple RSS item extraction
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi
    let match
    while ((match = itemRegex.exec(text)) !== null) {
      const item = match[1]
      const title = item.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim() ?? 'Untitled'
      const link = item.match(/<link>(.*?)<\/link>/i)?.[1]?.trim()
      const pubDate = item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1]?.trim()
      const description = item.match(/<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/description>/i)?.[1]?.trim()
      const guid = item.match(/<guid[^>]*>(.*?)<\/guid>/i)?.[1]?.trim()
      observations.push({
        externalId: guid ?? link ?? title,
        type: 'news',
        title,
        summary: description,
        occurredAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        attributes: { link },
      })
    }
    // Atom entries
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi
    while ((match = entryRegex.exec(text)) !== null) {
      const entry = match[1]
      const title = entry.match(/<title[^>]*>(.*?)<\/title>/i)?.[1]?.trim() ?? 'Untitled'
      const link = entry.match(/<link[^>]*href="([^"]*)"/i)?.[1]?.trim()
      const updated = entry.match(/<updated>(.*?)<\/updated>/i)?.[1]?.trim()
      const summary = entry.match(/<summary[^>]*>(.*?)<\/summary>/i)?.[1]?.trim()
      const id = entry.match(/<id>(.*?)<\/id>/i)?.[1]?.trim()
      observations.push({
        externalId: id ?? link ?? title,
        type: 'news',
        title,
        summary,
        occurredAt: updated ? new Date(updated).toISOString() : new Date().toISOString(),
        attributes: { link },
      })
    }
    return {
      observations,
      rawPayload: text,
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
    }
  },
  validate(payload) {
    if (!payload || typeof payload !== 'string') return { valid: false, errors: ['Invalid RSS/Atom payload'] }
    return { valid: true, errors: [] }
  },
}

// CAP XML parser plugin
export const capPlugin: ConnectorPlugin = {
  name: 'cap',
  async fetch(connector, context) {
    const config = connector.configuration
    const response = await fetch(config.url!, { signal: context.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    const text = await response.text()
    const observations: NormalizedObservation[] = []
    const alertRegex = /<alert>([\s\S]*?)<\/alert>/gi
    let match
    while ((match = alertRegex.exec(text)) !== null) {
      const alert = match[1]
      const identifier = alert.match(/<identifier>(.*?)<\/identifier>/i)?.[1]?.trim()
      const sender = alert.match(/<sender>(.*?)<\/sender>/i)?.[1]?.trim()
      const sent = alert.match(/<sent>(.*?)<\/sent>/i)?.[1]?.trim()
      const status = alert.match(/<status>(.*?)<\/status>/i)?.[1]?.trim()
      const msgType = alert.match(/<msgType>(.*?)<\/msgType>/i)?.[1]?.trim()
      const scope = alert.match(/<scope>(.*?)<\/scope>/i)?.[1]?.trim()
      // Extract info block
      const infoMatch = alert.match(/<info>([\s\S]*?)<\/info>/i)
      const info = infoMatch?.[1] ?? ''
      const category = info.match(/<category>(.*?)<\/category>/i)?.[1]?.trim()
      const event = info.match(/<event>(.*?)<\/event>/i)?.[1]?.trim()
      const urgency = info.match(/<urgency>(.*?)<\/urgency>/i)?.[1]?.trim()
      const severity = info.match(/<severity>(.*?)<\/severity>/i)?.[1]?.trim()
      const certainty = info.match(/<certainty>(.*?)<\/certainty>/i)?.[1]?.trim()
      const headline = info.match(/<headline>(.*?)<\/headline>/i)?.[1]?.trim()
      const description = info.match(/<description>(.*?)<\/description>/i)?.[1]?.trim()
      const instruction = info.match(/<instruction>(.*?)<\/instruction>/i)?.[1]?.trim()
      // Extract area polygon
      const areaMatch = info.match(/<area>([\s\S]*?)<\/area>/i)
      const areaDesc = areaMatch?.[1]?.match(/<areaDesc>(.*?)<\/areaDesc>/i)?.[1]?.trim()
      const polygonStr = areaMatch?.[1]?.match(/<polygon>(.*?)<\/polygon>/i)?.[1]?.trim()
      let location: { type: 'Point'; coordinates: [number, number] } | undefined
      if (polygonStr) {
        const coords = polygonStr.split(/\s+/).map(c => c.split(',').map(Number))
        if (coords.length > 0 && coords[0].length === 2) {
          const lats = coords.map(c => c[0])
          const lons = coords.map(c => c[1])
          const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2
          const centerLon = (Math.min(...lons) + Math.max(...lons)) / 2
          location = { type: 'Point', coordinates: [centerLon, centerLat] }
        }
      }
      observations.push({
        externalId: identifier ?? `cap-${Date.now()}`,
        type: 'alert',
        title: headline ?? event ?? 'CAP Alert',
        summary: description,
        occurredAt: sent ? new Date(sent).toISOString() : new Date().toISOString(),
        location,
        locationLabel: areaDesc,
        severity: (severity?.toLowerCase() as any) ?? 'medium',
        attributes: { sender, status, msgType, scope, category, event, urgency, certainty, instruction, polygon: polygonStr },
      })
    }
    return {
      observations,
      rawPayload: text,
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
    }
  },
  validate(payload) {
    if (!payload || typeof payload !== 'string') return { valid: false, errors: ['Invalid CAP payload'] }
    return { valid: true, errors: [] }
  },
}

// STIX/TAXII plugin (basic polling of TAXII collections)
export const taxiiPlugin: ConnectorPlugin = {
  name: 'taxii',
  async fetch(connector, context) {
    const config = connector.configuration
    const baseUrl = config.url!.replace(/\/$/, '')
    const collectionId = config.query?.collectionId
    const url = collectionId
      ? `${baseUrl}/collections/${collectionId}/objects/`
      : `${baseUrl}/collections/`
    const headers: Record<string, string> = { 'Accept': 'application/taxii+json;version=2.1', ...(config.headers ?? {}) }
    if (config.auth?.type === 'bearer' && context.credentials?.token) {
      headers['Authorization'] = `Bearer ${context.credentials.token}`
    }
    const response = await fetch(url, { headers, signal: context.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    const raw = await response.json()
    const objects = (raw as any).objects ?? []
    const observations: NormalizedObservation[] = objects.map((obj: any) => ({
      externalId: obj.id ?? `stix-${Date.now()}`,
      type: obj.type ?? 'indicator',
      title: obj.name ?? obj.id ?? 'STIX Object',
      summary: obj.description,
      occurredAt: obj.created ?? obj.modified ?? new Date().toISOString(),
      attributes: { stixType: obj.type, pattern: obj.pattern, labels: obj.labels },
      metadata: { stix: obj },
    }))
    return {
      observations,
      rawPayload: raw,
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
    }
  },
  validate(payload) {
    if (!payload || typeof payload !== 'object') return { valid: false, errors: ['Invalid STIX/TAXII payload'] }
    return { valid: true, errors: [] }
  },
}

// Register all plugins
registerPlugin(restPlugin)
registerPlugin(rssPlugin)
registerPlugin(capPlugin)
registerPlugin(taxiiPlugin)
