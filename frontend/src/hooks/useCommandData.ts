'use client'

import { useEffect, useState } from 'react'
import type { FeatureCollection, Geometry } from 'geojson'
import type { CommandAsset as ContractCommandAsset, CommandIncident, CommandSource as ContractCommandSource, CommandWatchArea as ContractCommandWatchArea, GeoJsonGeometry } from '@watchgrid/contracts'
import { API_URL, apiRequest } from '@/lib/api'
import { useAuth } from '@/auth/AuthProvider'
import type { Incident } from '@/data/command-incidents'

type ApiIncident = Omit<CommandIncident, 'geometry'> & {
  geometry?: { type: string; coordinates?: number[] } | null
}

export type CommandSource = ContractCommandSource
export type CommandAsset = ContractCommandAsset
export type CommandWatchArea = ContractCommandWatchArea
export interface AssetMutation { name: string; assetType: string; description?: string; criticality: string; geometry?: GeoJsonGeometry; tags: string[]; isActive?: boolean }
export interface WatchAreaMutation { name: string; geometry: GeoJsonGeometry; eventTypes: string[]; minimumSeverity: string; minimumConfidence: number; isActive?: boolean }

function displayStatus(status: string): Incident['status'] {
  if (['closed', 'resolved', 'archived', 'false_positive', 'duplicate'].includes(status)) return 'ARCHIVED'
  if (['confirmed', 'acknowledged', 'investigating', 'contained', 'monitoring'].includes(status)) return 'CONFIRMED'
  if (status === 'triaged') return 'ESCALATED'
  return 'PENDING VALIDATION'
}

function displaySeverity(severity: ApiIncident['severity']): Pick<Incident, 'severity' | 'color'> {
  if (severity === 'critical') return { severity: 'CRITICAL', color: 'critical' }
  if (severity === 'high' || severity === 'medium') return { severity: 'WARNING', color: 'warning' }
  return { severity: 'ROUTINE', color: 'routine' }
}

function toIncident(incident: ApiIncident): Incident {
  const point = incident.geometry?.type === 'Point' ? incident.geometry.coordinates : undefined
  return {
    id: `INC-${String(incident.incidentNumber).padStart(6, '0')}`,
    apiId: incident.id,
    version: incident.version,
    tenantOwned: incident.tenantOwned,
    isSimulated: incident.isSimulated,
    location: incident.locationLabel || 'Location not specified',
    ...displaySeverity(incident.severity),
    note: incident.summary,
    logged: incident.lastObservedAt,
    coordinates: { lat: Number(point?.[1] ?? 0), lon: Number(point?.[0] ?? 0) },
    source: 'WATCHGRID COMMAND API',
    confidence: incident.confidence,
    status: displayStatus(incident.status),
    tags: incident.tags ?? [],
    relatedIds: [],
    signals: [],
    timeline: [],
  }
}

export function useCommandData(organizationId: string | undefined, accessToken: string | null) {
  const { refresh: refreshSession } = useAuth()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [sources, setSources] = useState<CommandSource[]>([])
  const [assets, setAssets] = useState<CommandAsset[]>([])
  const [watchAreas, setWatchAreas] = useState<CommandWatchArea[]>([])
  const [features, setFeatures] = useState<FeatureCollection<Geometry>>({ type: 'FeatureCollection', features: [] })
  const [loading, setLoading] = useState(Boolean(organizationId))
  const [error, setError] = useState<string | null>(null)
  const [streamConnected, setStreamConnected] = useState(false)
  const [streamError, setStreamError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    setIncidents([]); setAssets([]); setWatchAreas([]); setSources([])
    setFeatures({ type: 'FeatureCollection', features: [] })
    setLastUpdated(null)
  }, [organizationId])

  // Public ingestion does not necessarily emit a tenant event. Bound its staleness.
  useEffect(() => {
    if (!organizationId || !accessToken) return
    const timer = setInterval(() => setRefreshVersion((value) => value + 1), 30_000)
    const refresh = () => setRefreshVersion((value) => value + 1)
    window.addEventListener('online', refresh)
    return () => { clearInterval(timer); window.removeEventListener('online', refresh) }
  }, [organizationId, accessToken])

  useEffect(() => {
    if (!organizationId || !accessToken) return
    let cancelled = false
    const query = `organizationId=${encodeURIComponent(organizationId)}`
    setLoading(true)
    apiRequest<{
      incidents: ApiIncident[]
      sources: CommandSource[]
      assets: CommandAsset[]
      watchAreas: CommandWatchArea[]
      map: FeatureCollection<Geometry>
    }>(`/api/v1/intelligence/command/snapshot?${query}`, {}, accessToken).then((snapshot) => {
      if (cancelled) return
      setIncidents(snapshot.incidents.map(toIncident))
      setSources(snapshot.sources)
      setAssets(snapshot.assets)
      setWatchAreas(snapshot.watchAreas)
      setFeatures(snapshot.map)
      setError(null)
      setLastUpdated(new Date().toISOString())
    }).catch((reason) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : 'Unable to load command data')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [organizationId, accessToken, refreshVersion])

  useEffect(() => {
    if (!organizationId || !accessToken) return
    const activeOrganizationId = organizationId
    const controller = new AbortController()
    let retry: ReturnType<typeof setTimeout> | undefined
    let cursor: string | undefined
    let attempts = 0
    let terminal = false
    setStreamConnected(false)

    async function connect() {
      try {
        const query = new URLSearchParams({ organizationId: activeOrganizationId })
        if (cursor) query.set('cursor', cursor)
        const response = await fetch(`${API_URL}/api/v1/intelligence/command/stream?${query}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: 'include',
          signal: controller.signal,
        })
        if (response.status === 401) {
          terminal = true
          await refreshSession()
          throw new Error('Session expired; refreshing authentication')
        }
        if (response.status === 403) { terminal = true; throw new Error('Live access denied; sign in again to refresh membership') }
        if (!response.ok || !response.body) throw new Error('Command stream unavailable')
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (!controller.signal.aborted) {
          let watchdog: ReturnType<typeof setTimeout> | undefined
          const { done, value } = await Promise.race([
            reader.read(),
            new Promise<never>((_, reject) => { watchdog = setTimeout(() => {
              void reader.cancel(); reject(new Error('Live stream heartbeat timed out'))
            }, 40_000) }),
          ]).finally(() => clearTimeout(watchdog))
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const blocks = buffer.split('\n\n')
          buffer = blocks.pop() ?? ''
          for (const block of blocks) {
            const data = block.split('\n').find((line) => line.startsWith('data: '))?.slice(6)
            if (!data) continue
            const event = JSON.parse(data)
            if (event.ready) {
              attempts = 0
              setStreamConnected(true); setStreamError(null)
              setRefreshVersion((value) => value + 1)
            }
            cursor = event.occurredAt ?? event.cursor ?? cursor
            if (['incident', 'asset', 'watch_area'].includes(event.aggregateType)) setRefreshVersion((value) => value + 1)
          }
        }
      } catch (reason) {
        if (!controller.signal.aborted) setStreamError(reason instanceof Error ? reason.message : 'Live connection interrupted')
      } finally {
        if (!controller.signal.aborted) {
          setStreamConnected(false)
          if (!terminal) retry = setTimeout(() => void connect(), Math.min(15_000, 1_000 * 2 ** attempts++))
        }
      }
    }
    void connect()
    return () => {
      controller.abort()
      if (retry) clearTimeout(retry)
    }
  }, [organizationId, accessToken])

  async function acknowledgeIncident(incident: Incident) {
    if (!organizationId || !accessToken || !incident.apiId || !incident.version) return
    await apiRequest(`/api/v1/intelligence/incidents/${incident.apiId}/acknowledge`, {
      method: 'POST', body: JSON.stringify({ organizationId, version: incident.version }),
    }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  async function createAsset(input: AssetMutation) {
    if (!organizationId || !accessToken) return
    await apiRequest('/api/v1/intelligence/assets', { method: 'POST', body: JSON.stringify({
      organizationId, ...input,
    }) }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  async function updateAsset(asset: CommandAsset, input: AssetMutation) {
    if (!organizationId || !accessToken) return
    await apiRequest(`/api/v1/intelligence/assets/${asset.id}`, { method: 'PATCH', body: JSON.stringify({
      organizationId, version: asset.version, ...input,
    }) }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  async function archiveAsset(asset: CommandAsset, reason: string) {
    if (!organizationId || !accessToken) return
    await apiRequest(`/api/v1/intelligence/assets/${asset.id}`, { method: 'DELETE', body: JSON.stringify({
      organizationId, version: asset.version, reason,
    }) }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  async function createWatchArea(input: WatchAreaMutation) {
    if (!organizationId || !accessToken) return
    await apiRequest('/api/v1/intelligence/watch-areas', { method: 'POST', body: JSON.stringify({
      organizationId, ...input,
    }) }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  async function updateWatchArea(watchArea: CommandWatchArea, input: WatchAreaMutation) {
    if (!organizationId || !accessToken) return
    await apiRequest(`/api/v1/intelligence/watch-areas/${watchArea.id}`, { method: 'PATCH', body: JSON.stringify({
      organizationId, version: watchArea.version, ...input,
    }) }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  async function archiveWatchArea(watchArea: CommandWatchArea, reason: string) {
    if (!organizationId || !accessToken) return
    await apiRequest(`/api/v1/intelligence/watch-areas/${watchArea.id}`, { method: 'DELETE', body: JSON.stringify({
      organizationId, version: watchArea.version, reason,
    }) }, accessToken)
    setRefreshVersion((value) => value + 1)
  }

  return { incidents, sources, assets, watchAreas, features, loading, error, streamConnected, streamError, lastUpdated, refresh: () => setRefreshVersion((value) => value + 1), acknowledgeIncident, createAsset, updateAsset, archiveAsset, createWatchArea, updateWatchArea, archiveWatchArea }
}
