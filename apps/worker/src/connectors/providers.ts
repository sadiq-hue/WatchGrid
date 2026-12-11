import { createHash } from 'node:crypto'

export interface ConnectorRecord {
  id: string
  sourceId: string
  sourceCode: string
  sourceName: string
  apiBaseUrl: string
  connectorType: string
  configuration: Record<string, unknown>
  cursorState: Record<string, unknown>
  etag: string | null
  lastModified: string | null
}

export interface NormalizedObservation {
  externalId: string
  type: string
  title: string
  summary?: string
  occurredAt: string
  observedAt: string
  expiresAt?: string
  canonicalUrl?: string
  language?: string
  locationLabel?: string
  sourceConfidence?: number
  systemConfidence?: number
  severity?: 'low' | 'medium' | 'high' | 'critical'
  geometry?: { type: string; coordinates: unknown }
  longitude?: number
  latitude?: number
  attributes: Record<string, unknown>
  location?: { type: string; coordinates: unknown }
  raw: unknown
}

export interface FetchResult {
  observations: NormalizedObservation[]
  cursorState?: Record<string, unknown>
  etag?: string | null
  lastModified?: string | null
  metadata?: Record<string, unknown>
  notModified?: boolean
  rawPayload?: unknown
  statusCode?: number
  headers?: Record<string, string>
}

export interface RequestContext {
  signal: AbortSignal
  headers: Record<string, string>
}

const KENYA_BOUNDS = { minLon: 33.9, minLat: -4.7, maxLon: 41.9, maxLat: 4.7 }

function isInKenya(lat: number, lon: number): boolean {
  return lon >= KENYA_BOUNDS.minLon && lon <= KENYA_BOUNDS.maxLon &&
         lat >= KENYA_BOUNDS.minLat && lat <= KENYA_BOUNDS.maxLat
}

function redactFields(payload: unknown, fields: string[], replacement: string): unknown {
  if (!payload || typeof payload !== 'object') return payload
  if (Array.isArray(payload)) return payload.map(item => redactFields(item, fields, replacement))
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (fields.includes(key)) {
      result[key] = replacement
    } else if (typeof value === 'object' && value !== null) {
      result[key] = redactFields(value, fields, replacement)
    } else {
      result[key] = value
    }
  }
  return result
}

export async function fetchProvider(
  connector: ConnectorRecord,
  context: RequestContext,
): Promise<FetchResult> {
  const provider = (connector.configuration.provider as string) ?? connector.connectorType
  const config = connector.configuration

  switch (provider) {
    case 'gdelt': {
      const query = (config.query as string) ?? '(security OR conflict OR protest OR attack) Kenya'
      const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&maxrecords=50&format=json&timespan=24h`
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const articles = raw.articles ?? []
      const observations: NormalizedObservation[] = articles
        .filter((a: any) => {
          // GDELT doesn't provide coordinates directly, so we include all and filter later
          return true
        })
        .map((a: any) => ({
          externalId: a.url ?? a.title,
          type: 'news',
          title: a.title ?? 'GDELT Article',
          summary: a.seendate,
          occurredAt: a.seendate ? new Date(a.seendate).toISOString() : new Date().toISOString(),
          observedAt: a.seendate ? new Date(a.seendate).toISOString() : new Date().toISOString(),
          attributes: { url: a.url, domain: a.domain, language: a.language, sourceCountry: a.sourcecountry },
          raw: a,
        }))
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }

    case 'cisa_kev': {
      const url = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const vulns = raw.vulnerabilities ?? []
      const observations: NormalizedObservation[] = vulns.slice(0, 50).map((v: any) => ({
        externalId: v.cveID,
        type: 'vulnerability',
        title: v.vulnerabilityName ?? v.cveID,
        summary: v.shortDescription,
        occurredAt: v.dateAdded ? new Date(v.dateAdded).toISOString() : new Date().toISOString(),
        observedAt: v.dateAdded ? new Date(v.dateAdded).toISOString() : new Date().toISOString(),
        severity: 'high' as const,
        attributes: { cveID: v.cveID, vendorProject: v.vendorProject, product: v.product, requiredAction: v.requiredAction },
        raw: v,
      }))
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }

    case 'nvd': {
      const url = 'https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=20'
      const headers: Record<string, string> = { 'Accept': 'application/json' }
      const response = await fetch(url, { headers, signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const vulns = raw.vulnerabilities ?? []
      const observations: NormalizedObservation[] = vulns.map((v: any) => {
        const cve = v.cve ?? {}
        const desc = (cve.descriptions ?? []).find((d: any) => d.lang === 'en')?.value ?? ''
        return {
          externalId: cve.id,
          type: 'vulnerability',
          title: cve.id ?? 'CVE',
          summary: desc.slice(0, 500),
          occurredAt: cve.published ?? new Date().toISOString(),
          observedAt: cve.published ?? new Date().toISOString(),
          severity: 'medium' as const,
          attributes: { cveId: cve.id, published: cve.published },
          raw: v,
        }
      })
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }

    case 'usgs': {
      const bbox = (config.bounding_box as any) ?? KENYA_BOUNDS
      const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=${bbox.min_lat}&maxlatitude=${bbox.max_lat}&minlongitude=${bbox.min_lon}&maxlongitude=${bbox.max_lon}&limit=50&orderby=time`
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const features = raw.features ?? []
      const observations: NormalizedObservation[] = features.map((f: any) => {
        const coords = f.geometry?.coordinates ?? []
        const props = f.properties ?? {}
        return {
          externalId: f.id,
          type: 'earthquake',
          title: props.title ?? 'USGS Earthquake',
          summary: `Magnitude ${props.mag}, Depth ${props.depth}km`,
          occurredAt: props.time ? new Date(props.time).toISOString() : new Date().toISOString(),
          observedAt: props.time ? new Date(props.time).toISOString() : new Date().toISOString(),
          location: coords.length >= 2 ? { type: 'Point', coordinates: [coords[0], coords[1]] } : undefined,
          longitude: coords[0],
          latitude: coords[1],
          severity: props.mag >= 6 ? 'critical' : props.mag >= 4 ? 'high' : 'medium' as const,
          attributes: { magnitude: props.mag, depth: props.depth, place: props.place },
          raw: f,
        }
      })
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }

    case 'rss': {
      const url = (config.url as string) ?? (config.feed_url as string) ?? ''
      if (!url) throw new Error('No RSS feed URL configured')
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const text = await response.text()
      const observations: NormalizedObservation[] = []
      // Parse RSS 2.0 items
      const itemRegex = /<item>([\s\S]*?)<\/item>/gi
      let match
      while ((match = itemRegex.exec(text)) !== null) {
        const item = match[1]
        const title = item.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim() ?? 'RSS Item'
        const link = item.match(/<link>(.*?)<\/link>/i)?.[1]?.trim()
        const pubDate = item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1]?.trim()
        const description = item.match(/<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/description>/i)?.[1]?.trim()
        // Extract geo coordinates if present
        const lat = item.match(/<geo:lat>(.*?)<\/geo:lat>/i)?.[1]?.trim() ?? item.match(/<lat>(.*?)<\/lat>/i)?.[1]?.trim()
        const lon = item.match(/<geo:long>(.*?)<\/geo:long>/i)?.[1]?.trim() ?? item.match(/<long>(.*?)<\/long>/i)?.[1]?.trim()
        const country = item.match(/<category>(.*?)<\/category>/i)?.[1]?.trim()
        if (lat && lon) {
          const la = parseFloat(lat), lo = parseFloat(lon)
          if (!isInKenya(la, lo)) continue
        }
        observations.push({
          externalId: link ?? title,
          type: 'news',
          title,
          summary: description?.replace(/<[^>]*>/g, '').slice(0, 500),
          occurredAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          observedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          location: lat && lon ? { type: 'Point', coordinates: [parseFloat(lon), parseFloat(lat)] } : undefined,
          longitude: lon ? parseFloat(lon) : undefined,
          latitude: lat ? parseFloat(lat) : undefined,
          locationLabel: country,
          attributes: { link, source: 'rss' },
          raw: item,
        })
      }
      // Parse Atom entries
      const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi
      while ((match = entryRegex.exec(text)) !== null) {
        const entry = match[1]
        const title = entry.match(/<title[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim() ?? 'Atom Entry'
        const link = entry.match(/<link[^>]*href="(.*?)"/i)?.[1]?.trim()
        const updated = entry.match(/<updated>(.*?)<\/updated>/i)?.[1]?.trim() ?? entry.match(/<published>(.*?)<\/published>/i)?.[1]?.trim()
        const summary = entry.match(/<summary[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/summary>/i)?.[1]?.trim() ?? entry.match(/<content[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/content>/i)?.[1]?.trim()
        const lat = entry.match(/<georss:point>(.*?)<\/georss:point>/i)?.[1]?.trim()?.split(' ')?.[0]
        const lon = entry.match(/<georss:point>(.*?)<\/georss:point>/i)?.[1]?.trim()?.split(' ')?.[1]
        if (lat && lon) {
          const la = parseFloat(lat), lo = parseFloat(lon)
          if (!isInKenya(la, lo)) continue
        }
        observations.push({
          externalId: link ?? title,
          type: 'news',
          title,
          summary: summary?.replace(/<[^>]*>/g, '').slice(0, 500),
          occurredAt: updated ? new Date(updated).toISOString() : new Date().toISOString(),
          observedAt: updated ? new Date(updated).toISOString() : new Date().toISOString(),
          location: lat && lon ? { type: 'Point', coordinates: [parseFloat(lon), parseFloat(lat)] } : undefined,
          longitude: lon ? parseFloat(lon) : undefined,
          latitude: lat ? parseFloat(lat) : undefined,
          attributes: { link, source: 'atom' },
          raw: entry,
        })
      }
      return { observations, rawPayload: text, statusCode: response.status, headers: {} }
    }

    case 'reliefweb': {
      try {
      const url = 'https://api.reliefweb.int/v2/reports?appname=watchgrid&limit=50&query[value]=Kenya&sort[]=date:desc'
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const items = raw.data ?? []
      const observations: NormalizedObservation[] = items.map((item: any) => {
        const fields = item.fields ?? {}
        const country = (fields.country ?? []).map((c: any) => c.name).join(', ')
        const location = fields.primary_country?.location
        return {
          externalId: item.id?.toString() ?? fields.title,
          type: 'humanitarian',
          title: fields.title ?? 'ReliefWeb Report',
          summary: (fields.body ?? '').replace(/<[^>]*>/g, '').slice(0, 500),
          occurredAt: fields.date?.created ? new Date(fields.date.created).toISOString() : new Date().toISOString(),
          observedAt: fields.date?.created ? new Date(fields.date.created).toISOString() : new Date().toISOString(),
          location: location ? { type: 'Point', coordinates: [location.lon, location.lat] } : undefined,
          longitude: location?.lon,
          latitude: location?.lat,
          locationLabel: country || 'Kenya',
          severity: 'medium' as const,
          attributes: { source: 'reliefweb', url: fields.url, disaster: (fields.disaster ?? []).map((d: any) => d.name).join(', ') },
          raw: item,
        }
      })
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
      } catch (e) {
        return { observations: [], rawPayload: null, statusCode: 0, headers: {}, metadata: { error: String(e) } }
      }
    }

    case 'who_don': {
      const url = 'https://www.who.int/api/news/diseaseoutbreaknews?$top=50&$orderby=PublicationDate desc'
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const items = raw.value ?? []
      const observations: NormalizedObservation[] = items
        .filter((item: any) => {
          const title = (item.Title ?? '').toLowerCase()
          const summary = (item.Summary ?? '').toLowerCase()
          return title.includes('kenya') || summary.includes('kenya') || title.includes('africa') || summary.includes('africa')
        })
        .map((item: any) => ({
          externalId: item.Id ?? item.Url,
          type: 'health',
          title: item.Title ?? 'WHO Disease Outbreak News',
          summary: (item.Summary ?? '').slice(0, 500),
          occurredAt: item.PublicationDate ? new Date(item.PublicationDate).toISOString() : new Date().toISOString(),
          observedAt: item.PublicationDate ? new Date(item.PublicationDate).toISOString() : new Date().toISOString(),
          severity: 'high' as const,
          attributes: { url: item.Url, source: 'who_don' },
          raw: item,
        }))
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }
    case 'gdacs': {
      const url = 'https://www.gdacs.org/xml/rss.xml'
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const text = await response.text() as any
      const observations: NormalizedObservation[] = []
      const itemRegex = /<item>([\s\S]*?)<\/item>/gi
      let match
      while ((match = itemRegex.exec(text)) !== null) {
        const item = match[1]
        const title = item.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim() ?? 'GDACS Alert'
        const link = item.match(/<link>(.*?)<\/link>/i)?.[1]?.trim()
        const pubDate = item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1]?.trim()
        const description = item.match(/<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/description>/i)?.[1]?.trim()
        // Extract coordinates from geo:lat/geo:long or point
        const lat = item.match(/<geo:lat>(.*?)<\/geo:lat>/i)?.[1]?.trim()
        const lon = item.match(/<geo:long>(.*?)<\/geo:long>/i)?.[1]?.trim()
        const country = item.match(/<gdacs:country>(.*?)<\/gdacs:country>/i)?.[1]?.trim()
        // Filter for Kenya
        if (country && !country.toLowerCase().includes('kenya')) continue
        if (lat && lon) {
          const la = parseFloat(lat), lo = parseFloat(lon)
          if (!isInKenya(la, lo)) continue
        }
        observations.push({
          externalId: link ?? title,
          type: 'disaster',
          title,
          summary: description,
          occurredAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          observedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          location: lat && lon ? { type: 'Point', coordinates: [parseFloat(lon), parseFloat(lat)] } : undefined,
          longitude: lon ? parseFloat(lon) : undefined,
          latitude: lat ? parseFloat(lat) : undefined,
          locationLabel: country,
          attributes: { link, country },
          raw: item,
        })
      }
      return { observations, rawPayload: text, statusCode: response.status, headers: {} }
    }

    case 'acled': {
      const email = process.env.ACLED_EMAIL
      const password = process.env.ACLED_PASSWORD
      if (!email || !password) throw new Error('ACLED credentials not configured')

      const tokenResponse = await fetch('https://acleddata.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'WatchGrid/1.0' },
        body: new URLSearchParams({
          username: email,
          password: password,
          grant_type: 'password',
          client_id: 'acled',
          scope: 'authenticated',
        }).toString(),
        signal: context.signal,
      })
      if (!tokenResponse.ok) throw new Error('ACLED auth failed: HTTP ' + tokenResponse.status)
      const tokenData = await tokenResponse.json() as any
      const accessToken = tokenData.access_token
      if (!accessToken) throw new Error('ACLED auth failed: no access token')

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      const today = new Date().toISOString().split('T')[0]
      const url = 'https://acleddata.com/api/acled/read?_format=json&country=Kenya&event_date=' + thirtyDaysAgo + '|' + today + '&event_date_where=BETWEEN&limit=50'
      const response = await fetch(url, {
        headers: { 'Authorization': 'Bearer ' + accessToken, 'Content-Type': 'application/json', 'User-Agent': 'WatchGrid/1.0' },
        signal: context.signal,
      })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const events = raw.data ?? []
      const observations: NormalizedObservation[] = events.map((e: any) => ({
        externalId: String(e.event_id_cnty ?? e.data_id),
        type: 'conflict',
        title: (e.event_type ?? 'Event') + ': ' + (e.location ?? e.admin1 ?? 'Kenya'),
        summary: e.notes ?? e.sub_event_type,
        occurredAt: e.event_date ? new Date(e.event_date).toISOString() : new Date().toISOString(),
        observedAt: e.event_date ? new Date(e.event_date).toISOString() : new Date().toISOString(),
        location: e.latitude && e.longitude ? { type: 'Point', coordinates: [parseFloat(e.longitude), parseFloat(e.latitude)] } : undefined,
        longitude: e.longitude ? parseFloat(e.longitude) : undefined,
        latitude: e.latitude ? parseFloat(e.latitude) : undefined,
        locationLabel: e.location ?? e.admin1 ?? 'Kenya',
        severity: (e.fatalities ?? 0) > 10 ? 'critical' : (e.fatalities ?? 0) > 0 ? 'high' : 'medium' as const,
        attributes: { eventType: e.event_type, subEventType: e.sub_event_type, actor1: e.actor1, actor2: e.actor2, fatalities: e.fatalities, country: e.country, admin1: e.admin1, admin2: e.admin2 },
        raw: e,
      }))
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }

    case 'noaa': {
      // NOAA alerts are US-only, skip for Kenya
      return { observations: [], rawPayload: null, statusCode: 200, headers: {} }
    }

    default: {
      // Generic REST fallback
      const url = (config.url as string) ?? ''
      if (!url) throw new Error('No URL configured')
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const raw = await response.json() as any
      const items = Array.isArray(raw) ? raw : raw.items ?? raw.results ?? raw.data ?? []
      const observations: NormalizedObservation[] = items.map((item: any) => ({
        externalId: String(item.id ?? item.externalId ?? item.external_id ?? Math.random()),
        type: item.type ?? item.observation_type ?? 'event',
        title: item.title ?? item.name ?? 'Untitled',
        summary: item.summary ?? item.description,
        occurredAt: item.occurredAt ?? item.occurred_at ?? item.date ?? new Date().toISOString(),
        observedAt: item.occurredAt ?? item.occurred_at ?? item.date ?? new Date().toISOString(),
        location: item.location ?? (item.latitude && item.longitude ? { type: 'Point', coordinates: [item.longitude, item.latitude] } : undefined),
        longitude: item.longitude,
        latitude: item.latitude,
        attributes: item.attributes ?? {},
        raw: item,
      })).filter((o: NormalizedObservation) => {
        if (o.latitude && o.longitude) return isInKenya(o.latitude, o.longitude)
        return false
      })
      return { observations, rawPayload: raw, statusCode: response.status, headers: {} }
    }
  }
}

export function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex')
}
