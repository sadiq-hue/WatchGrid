export type ProviderName = 'gdelt' | 'cisa_kev' | 'nvd' | 'noaa' | 'gdacs' | 'usgs' | 'acled'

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
  occurredAt?: string
  observedAt: string
  expiresAt?: string
  longitude?: number
  latitude?: number
  geometry?: Record<string, unknown>
  locationLabel?: string
  sourceConfidence?: number
  severity?: 'low' | 'medium' | 'high' | 'critical'
  attributes: Record<string, unknown>
  raw: unknown
  canonicalUrl?: string
  publishedAt?: string
  language?: string
}

export interface FetchResult {
  observations: NormalizedObservation[]
  cursorState?: Record<string, unknown>
  etag?: string | null
  lastModified?: string | null
  notModified?: boolean
  metadata?: Record<string, unknown>
}

export interface RequestContext {
  signal: AbortSignal
  headers: Record<string, string>
}
