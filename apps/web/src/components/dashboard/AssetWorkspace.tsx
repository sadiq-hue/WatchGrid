'use client'

import { useEffect, useState } from 'react'
import { assetInputSchema, watchAreaInputSchema, type GeoJsonGeometry } from '@watchgrid/contracts'
import { apiRequest } from '@/lib/api'
import { LocationPicker } from './LocationPicker'
import {
  AlertTriangle,
  Archive,
  Building2,
  CheckCircle2,
  Clock3,
  Eye,
  History,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'

interface RecordItem {
  id: string; name: string; version: number; isActive: boolean; geometry?: GeoJsonGeometry | null
  assetType?: string; criticality?: string; description?: string; tags?: string[]
  operatingHours?: Record<string, unknown>; metadata?: Record<string, unknown>
  eventTypes?: string[]; minimumSeverity?: string; minimumConfidence?: number
  notificationPolicy?: Record<string, unknown>; validUntil?: string | null
}
const empty = { name: '', assetType: 'facility', criticality: 'medium', description: '', tags: '',
  operatingHours: '{}', metadata: '{}', eventTypes: '', minimumSeverity: 'medium', minimumConfidence: '0.6', notificationPolicy: '{}', validUntil: '',
  geometry: '{"type":"Point","coordinates":[36.8219,-1.2921]}' }

const assetTypeDescriptions: Record<string, string> = {
  facility: 'Building, compound, or fixed site',
  person: 'Individual under protection',
  fleet: 'Vehicles or equipment that move',
  route: 'Road, corridor, or path',
  device: 'Sensor, camera, or IoT device',
  network: 'IT or communications infrastructure',
  supplier: 'Third-party service provider',
  service: 'Service you deliver',
  cyber_asset: 'Digital system or application',
  other: 'Anything else you track',
}

async function geocodePlace(placeName: string, accessToken: string, near?: string): Promise<Array<{ lat: number; lon: number; displayName: string }>> {
  if (!placeName.trim() || placeName.trim().length < 3) return []
  try {
    let url = '/api/v1/geocode?q=' + encodeURIComponent(placeName)
    if (near) url += '&near=' + encodeURIComponent(near)
    const response = await apiRequest<{ results: Array<{ displayName: string; lat: number; lon: number; type: string; importance: number }> }>(url, {}, accessToken)
    if (!response.results || response.results.length === 0) return []
    return response.results.map((r) => ({ lat: r.lat, lon: r.lon, displayName: r.displayName }))
  } catch {
    return []
  }
}

const CRITICALITY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  critical: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-300' },
  high: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-300' },
  medium: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-300' },
  low: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-300' },
}

export function AssetWorkspace({ organizationId, accessToken, canManage, lastUpdated, onChanged }: {
  organizationId: string; accessToken: string; canManage: boolean; lastUpdated: string | null; onChanged: () => void
}) {
  const [kind, setKind] = useState<'assets' | 'watch-areas'>('assets')
  const [records, setRecords] = useState<RecordItem[]>([])
  const [editing, setEditing] = useState<RecordItem | null>(null)
  const [form, setForm] = useState(empty)
  const [filter, setFilter] = useState('active')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [archive, setArchive] = useState<RecordItem | null>(null)
  const [reason, setReason] = useState('')
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [history, setHistory] = useState<Array<{ id: string; action: string; occurredAt: string; actorUserId?: string | null }> | null>(null)
  const [historyFor, setHistoryFor] = useState<RecordItem | null>(null)
  const [geocodeResult, setGeocodeResult] = useState<string | null>(null)
  const [geocodeResults, setGeocodeResults] = useState<Array<{ lat: number; lon: number; displayName: string }>>([])
  const [geocoding, setGeocoding] = useState(false)
  const [nameSuggestions, setNameSuggestions] = useState<Array<{ lat: number; lon: number; displayName: string }>>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [suggestionLoading, setSuggestionLoading] = useState(false)
  const [activeIncidents, setActiveIncidents] = useState<Record<string, number>>({})
  const [nearbyIncidents, setNearbyIncidents] = useState<Record<string, Array<{ id: string; title: string; severity: string }>>>({})
  const [showHelp, setShowHelp] = useState(false)
  const [manualLat, setManualLat] = useState('')
  const [manualLon, setManualLon] = useState('')
  const [showManualCoords, setShowManualCoords] = useState(false)
  const [showLocationPicker, setShowLocationPicker] = useState(false)

  useEffect(() => { setFilter('active'); setNotice(''); setError(null); setHistory(null); setHistoryFor(null); setGeocodeResult(null); setGeocodeResults([]); setShowSuggestions(false); setNameSuggestions([]) }, [kind])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    apiRequest<{ assets?: RecordItem[]; watchAreas?: RecordItem[]; nextCursor?: string | null }>(`/api/v1/intelligence/${kind}?organizationId=${organizationId}&isActive=all&limit=100`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) { setRecords(data.assets ?? data.watchAreas ?? []); setNextCursor(data.nextCursor ?? null) } })
      .catch((e) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load records') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [kind, organizationId, accessToken, lastUpdated, revision])

  useEffect(() => {
    if (kind !== 'assets' || !form.name.trim() || form.name.trim().length < 3) {
      setNameSuggestions([])
      setShowSuggestions(false)
      return
    }
    const timer = setTimeout(async () => {
      setSuggestionLoading(true)
      let near: string | undefined
      try {
        const g = JSON.parse(form.geometry)
        if (g?.type === 'Point' && Array.isArray(g.coordinates)) {
          near = `${g.coordinates[0]},${g.coordinates[1]}`
        }
      } catch { /* ignore */ }
      const results = await geocodePlace(form.name, accessToken, near)
      if (results.length > 0) {
        setNameSuggestions(results)
        setShowSuggestions(true)
      } else {
        setNameSuggestions([])
        setShowSuggestions(false)
      }
      setSuggestionLoading(false)
    }, 500)
    return () => clearTimeout(timer)
  }, [form.name, kind, accessToken])

  useEffect(() => {
    if (kind !== 'assets' || records.length === 0) return
    const controller = new AbortController()
    apiRequest<{ incidents: Array<{ id: string; title?: string; severity?: string; location?: { coordinates?: number[] }; geometry?: { type: string; coordinates?: number[] } }> }>(`/api/v1/intelligence/incidents?organizationId=${organizationId}&limit=100`, { signal: controller.signal }, accessToken)
      .then((data) => {
        if (controller.signal.aborted) return
        const counts: Record<string, number> = {}
        const nearby: Record<string, Array<{ id: string; title: string; severity: string }>> = {}
        for (const asset of records) {
          if (!asset.geometry || asset.geometry.type !== 'Point') continue
          const [aLon, aLat] = asset.geometry.coordinates as [number, number]
          const nearbyList: Array<{ id: string; title: string; severity: string }> = []
          for (const inc of data.incidents ?? []) {
            const coords = inc.geometry?.coordinates ?? inc.location?.coordinates
            if (!coords || coords.length < 2) continue
            const dist = Math.sqrt(Math.pow((coords[0] - aLon) * 111000 * Math.cos(aLat * Math.PI / 180), 2) + Math.pow((coords[1] - aLat) * 111000, 2))
            if (dist <= 5000) {
              nearbyList.push({ id: inc.id, title: inc.title ?? 'Untitled', severity: inc.severity ?? 'medium' })
            }
          }
          counts[asset.id] = nearbyList.length
          nearby[asset.id] = nearbyList
        }
        setActiveIncidents(counts)
        setNearbyIncidents(nearby)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [kind, records, organizationId, accessToken])

  function edit(item: RecordItem) {
    setEditing(item); setError(null); setNotice('')
    setForm({ ...empty, name: item.name, assetType: item.assetType ?? 'facility', criticality: item.criticality ?? 'medium',
      description: item.description ?? '', tags: item.tags?.join(', ') ?? '', operatingHours: JSON.stringify(item.operatingHours ?? {}, null, 2), metadata: JSON.stringify(item.metadata ?? {}, null, 2),
      eventTypes: item.eventTypes?.join(', ') ?? '', minimumSeverity: item.minimumSeverity ?? 'medium', minimumConfidence: String(item.minimumConfidence ?? 0.6),
      notificationPolicy: JSON.stringify(item.notificationPolicy ?? {}, null, 2), validUntil: item.validUntil ?? '', geometry: JSON.stringify(item.geometry ?? null, null, 2) })
  }

  async function loadMore() {
    if (!nextCursor || pending) return
    setPending(true)
    try {
      const data = await apiRequest<{ assets?: RecordItem[]; watchAreas?: RecordItem[]; nextCursor?: string | null }>(`/api/v1/intelligence/${kind}?organizationId=${organizationId}&isActive=all&limit=100&before=${encodeURIComponent(nextCursor)}`, {}, accessToken)
      setRecords((current) => [...current, ...(data.assets ?? data.watchAreas ?? [])])
      setNextCursor(data.nextCursor ?? null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load more records') }
    finally { setPending(false) }
  }

  async function loadHistory(item: RecordItem) {
    if (historyFor?.id === item.id) { setHistoryFor(null); setHistory(null); return }
    setHistoryFor(item); setHistory(null); setError(null)
    try {
      const data = await apiRequest<{ events: Array<{ id: string; action: string; occurredAt: string; actorUserId?: string | null }> }>(`/api/v1/intelligence/audit-events?organizationId=${organizationId}&entityId=${encodeURIComponent(item.id)}&limit=20`, {}, accessToken)
      setHistory(data.events)
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load record history') }
  }

  async function lookupLocation() {
    if (!form.name.trim()) { setError('Enter a place name first, then click "Find location".'); return }
    setGeocoding(true); setGeocodeResult(null); setGeocodeResults([]); setError(null); setShowSuggestions(false)
    let near: string | undefined
    try {
      const g = JSON.parse(form.geometry)
      if (g?.type === 'Point' && Array.isArray(g.coordinates)) {
        near = `${g.coordinates[0]},${g.coordinates[1]}`
      }
    } catch { /* ignore */ }
    const results = await geocodePlace(form.name, accessToken, near)
    if (results.length > 0) {
      const best = results[0]
      setForm({ ...form, geometry: JSON.stringify({ type: 'Point', coordinates: [best.lon, best.lat] }) })
      setGeocodeResult(`Found: ${best.displayName} (${best.lat.toFixed(4)}, ${best.lon.toFixed(4)})`)
      setGeocodeResults(results)
    } else {
      setError(`Could not find "${form.name}" in Kenya. Try searching for a nearby landmark or area (e.g., "Lower Kabete" or "Rolina Residence"), then adjust the coordinates manually. Or enter coordinates directly in the Location field.`)
    }
    setGeocoding(false)
  }

  function reload() { setRevision((value) => value + 1); onChanged() }

  async function mutate(item: RecordItem | null, action: 'save' | 'archive' | 'restore') {
    if (!canManage || pending) return
    setPending(true); setError(null); setNotice('')
    try {
      let body: Record<string, unknown> = { organizationId, version: item?.version }
      if (action === 'save') {
        const geometry = JSON.parse(form.geometry)
        const common = { organizationId, name: form.name, geometry, isActive: item?.isActive ?? true }
        const list = (value: string) => value.split(',').map((part) => part.trim()).filter(Boolean)
        const parsed = kind === 'assets' ? assetInputSchema.parse({ ...common, assetType: form.assetType, criticality: form.criticality,
          description: form.description, tags: list(form.tags), operatingHours: JSON.parse(form.operatingHours), metadata: JSON.parse(form.metadata) })
          : watchAreaInputSchema.parse({ ...common, minimumSeverity: form.minimumSeverity, minimumConfidence: Number(form.minimumConfidence), eventTypes: list(form.eventTypes),
            notificationPolicy: JSON.parse(form.notificationPolicy), validUntil: form.validUntil.trim() || null })
        body = { ...parsed, version: item?.version }
      } else if (action === 'archive') body.reason = reason.trim()
      else body.isActive = true
      await apiRequest(`/api/v1/intelligence/${kind}${item ? `/${item.id}` : ''}`, { method: action === 'archive' ? 'DELETE' : item ? 'PATCH' : 'POST', body: JSON.stringify(body) }, accessToken)
      setEditing(null); setForm(empty); setArchive(null); setReason(''); setNotice(`Record ${action === 'save' ? 'saved' : action === 'restore' ? 'restored' : 'archived'}.`); reload()
    } catch (e) { setError(e instanceof Error ? e.message : 'Operation failed') }
    finally { setPending(false) }
  }

  const field = 'w-full border border-slate-500 bg-slate-950 p-2 text-sm text-white'
  const button = 'border border-slate-400 px-3 py-2 text-sm disabled:opacity-40'
  const input = (key: keyof typeof empty, label: string, help?: string, multiline = false) => (
    <label className="block" key={key}>
      {label}{help && <span className="ml-2 text-xs text-slate-400">{help}</span>}
      {multiline
        ? <textarea aria-label={label} className={field} rows={3} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        : <input aria-label={label} className={field} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} onBlur={() => setTimeout(() => setShowSuggestions(false), 200)} />}
    </label>
  )

  return (
    <section className="h-full overflow-y-auto bg-[#102a45] pt-[90px] px-4 pb-8 text-slate-100">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Assets & Watch Areas</h1>
        <p className="mt-2 text-sm text-slate-300">
          {canManage
            ? 'Register the places, people, routes, and equipment your organization protects. These records appear on the command map and give every incident geographic context.'
            : 'Read-only view of protected assets and monitored areas. Management requires intelligence:manage permission.'}
        </p>
      </div>

      <div className="mb-6 border border-slate-600 bg-slate-900/50 p-4">
        <button onClick={() => setShowHelp(!showHelp)} className="flex items-center gap-2 text-sm text-amber-300 hover:text-amber-200">
          <span>{showHelp ? '▾' : '▸'}</span> What are assets and watch areas?
        </button>
        {showHelp && (
          <div className="mt-3 space-y-3 text-sm text-slate-300">
            <div><strong className="text-white">Assets</strong> are things your organization protects: buildings, vehicles, people, routes, equipment, or digital systems. Each asset has a location (point, line, or polygon) and a criticality level. When an incident appears on the map, operators can see which protected assets are nearby.</div>
            <div><strong className="text-white">Watch Areas</strong> are geographic zones you monitor for threats. Draw a polygon around a neighbourhood, corridor, or site perimeter. Set the minimum severity and confidence level that should trigger attention. Watch areas appear on the map as highlighted zones.</div>
            <div><strong className="text-white">Versioning:</strong> Every change creates a new version. If two operators edit the same record, the second save is rejected with a conflict — refresh and re-apply your changes.</div>
            <div><strong className="text-white">Archiving:</strong> Archived records leave the operational map but remain in the database for audit and can be restored at any time.</div>
          </div>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <button className={button} disabled={pending} aria-pressed={kind === 'assets'} onClick={() => { setKind('assets'); setEditing(null); setForm(empty); setRecords([]) }}>Assets ({records.filter(r => r.isActive).length})</button>
        <button className={button} disabled={pending} aria-pressed={kind === 'watch-areas'} onClick={() => { setKind('watch-areas'); setEditing(null); setForm(empty); setRecords([]) }}>Watch areas ({records.filter(r => r.isActive).length})</button>
        <button className={button} onClick={reload}>Refresh records</button>
      </div>
      {error && <p role="alert" className="mb-4 border border-red-400 p-3 whitespace-pre-wrap">{error}</p>}
      {notice && <p role="status" className="mb-4 text-green-300">{notice}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(280px,420px)_1fr]">
        <fieldset disabled={!canManage || pending} className="min-w-0 space-y-3 border border-slate-600 p-4 disabled:opacity-60">
          <legend className="text-lg font-bold">{editing ? `Edit: ${editing.name} (v${editing.version})` : kind === 'assets' ? 'Register new asset' : 'Register new watch area'}</legend>

          <div className="flex gap-2">
            <div className="flex-1 relative">
              {input('name', 'Name', kind === 'assets' ? 'Type a place name — suggestions appear as you type. Add area context for better results (e.g., "The Abode, Lower Kabete")' : 'e.g. "Kabete Monitoring Zone"')}
              {showSuggestions && nameSuggestions.length > 0 && (
                <div className="absolute z-10 mt-1 w-full border border-slate-500 bg-slate-900 shadow-lg max-h-48 overflow-y-auto">
                  {nameSuggestions.map((s, i) => (
                    <button key={i} type="button" className="block w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 border-b border-slate-700 last:border-b-0"
                      onClick={() => {
                        setForm({ ...form, name: s.displayName.split(',')[0].trim(), geometry: JSON.stringify({ type: 'Point', coordinates: [s.lon, s.lat] }) })
                        setGeocodeResult(`Selected: ${s.displayName} (${s.lat.toFixed(4)}, ${s.lon.toFixed(4)})`)
                        setShowSuggestions(false)
                        setNameSuggestions([])
                      }}>
                      <span className="block font-medium">{s.displayName.split(',')[0].trim()}</span>
                      <span className="block text-xs text-slate-400 truncate">{s.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
              {suggestionLoading && <p className="text-xs text-slate-400 mt-1">Searching for matching places...</p>}
            </div>
            <button type="button" className={`${button} self-end mb-0`} disabled={geocoding || !canManage || pending} onClick={() => void lookupLocation()}>
              {geocoding ? 'Searching...' : 'Find location'}
            </button>
          </div>
          {geocodeResult && (
            <div className="space-y-1">
              <p className="text-xs text-green-400">{geocodeResult}</p>
              <p className="text-xs text-slate-400">Geocoding may return the wrong location. Verify the coordinates match the actual site. You can edit them manually or search more specifically.</p>
            </div>
          )}
          {geocodeResults.length > 1 && (
            <div className="space-y-1">
              <p className="text-xs text-slate-400">Other matches (click to use):</p>
              {geocodeResults.slice(1).map((r, i) => (
                <button key={i} type="button" className="block w-full text-left text-xs text-blue-400 hover:text-blue-300 truncate" onClick={() => {
                  setForm({ ...form, geometry: JSON.stringify({ type: 'Point', coordinates: [r.lon, r.lat] }) })
                  setGeocodeResult(`Selected: ${r.displayName} (${r.lat.toFixed(4)}, ${r.lon.toFixed(4)})`)
                }}>
                  {r.displayName}
                </button>
              ))}
            </div>
          )}
          {form.geometry && (() => {
            try {
              const g = JSON.parse(form.geometry)
              if (g?.type === 'Point' && Array.isArray(g.coordinates)) {
                const [lon, lat] = g.coordinates
                if (Math.abs(lon - 36.8219) < 0.001 && Math.abs(lat + 1.2921) < 0.001) {
                  return <p className="text-xs text-amber-400">These are default placeholder coordinates (Nairobi center). Use "Find location" or enter the correct coordinates.</p>
                }
              }
              return null
            } catch { return null }
          })()}

          <div className="space-y-2">
            {input('geometry', 'Location (GeoJSON)', kind === 'assets'
              ? 'Enter coordinates as {"type":"Point","coordinates":[longitude,latitude]}. Or use "Find location" above.'
              : 'Draw the watch area boundary as a closed polygon. The first and last coordinate must be identical. Coordinates are [longitude, latitude].', true)}
            <div className="flex gap-2">
              <button type="button" className={`${button} text-xs`} onClick={() => setShowManualCoords(!showManualCoords)}>
                {showManualCoords ? 'Hide' : 'Enter coordinates manually'}
              </button>
              <button type="button" className={`${button} text-xs`} onClick={() => {
                const parts = form.name.split(/\s+/)
                if (parts.length > 1) {
                  const areaQuery = parts.slice(-2).join(' ')
                  geocodePlace(areaQuery, accessToken).then((results) => {
                    if (results.length > 0) {
                      setGeocodeResults(results)
                      setShowSuggestions(true)
                      setGeocodeResult(`Area match: ${results[0].displayName}`)
                    }
                  })
                }
              }}>
                Search nearby area
              </button>
              <button type="button" className={`${button} text-xs`} onClick={() => setShowLocationPicker(true)}>
                Pick on map
              </button>
            </div>
            {showManualCoords && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">Latitude (e.g., -1.2552)
                  <input className={field} value={manualLat} onChange={(e) => setManualLat(e.target.value)} placeholder="-1.2552" />
                </label>
                <label className="block">Longitude (e.g., 36.7248)
                  <input className={field} value={manualLon} onChange={(e) => setManualLon(e.target.value)} placeholder="36.7248" />
                </label>
                <button type="button" className={`${button} col-span-2`} onClick={() => {
                  const lat = parseFloat(manualLat)
                  const lon = parseFloat(manualLon)
                  if (!isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
                    setForm({ ...form, geometry: JSON.stringify({ type: 'Point', coordinates: [lon, lat] }) })
                    setGeocodeResult(`Manual: ${lat.toFixed(4)}, ${lon.toFixed(4)}`)
                    setShowManualCoords(false)
                  } else {
                    setError('Invalid coordinates. Latitude must be -90 to 90, longitude -180 to 180.')
                  }
                }}>
                  Apply coordinates
                </button>
              </div>
            )}
            <p className="text-xs text-slate-400">
              {kind === 'assets'
                ? 'Tip: If "Find location" can\'t find the exact place, search for a nearby landmark (e.g., "Lower Kabete" or "Rosehill Residence") to get approximate coordinates, then adjust manually using the coordinate fields above.'
                : 'Draw the watch area boundary as a closed polygon. The first and last coordinate must be identical. Coordinates are [longitude, latitude].'}
            </p>
          </div>

          {kind === 'assets' ? (
            <>
              <label className="block">Asset type
                <select className={field} value={form.assetType} onChange={(e) => setForm({ ...form, assetType: e.target.value })}>
                  {assetInputSchema.shape.assetType.options.map((value) => <option key={value} value={value}>{value} — {assetTypeDescriptions[value]}</option>)}
                </select>
                <span className="text-xs text-slate-400">What kind of thing is this?</span>
              </label>
              <label className="block">Criticality
                <select className={field} value={form.criticality} onChange={(e) => setForm({ ...form, criticality: e.target.value })}>
                  <option value="low">Low — minor impact if affected</option>
                  <option value="medium">Medium — moderate impact</option>
                  <option value="high">High — significant impact</option>
                  <option value="critical">Critical — severe impact if affected</option>
                </select>
                <span className="text-xs text-slate-400">How important is this asset to your operations?</span>
              </label>
              {input('description', 'Description (optional)', 'What should operators know about this asset?', true)}
              {input('tags', 'Tags (comma separated)', 'e.g. residential, 24-hour-guarding, client-ref-001')}
            </>
          ) : (
            <>
              {input('eventTypes', 'Event types (comma separated)', 'e.g. security, hazard, theft, fire')}
              <label className="block">Minimum severity to trigger
                <select className={field} value={form.minimumSeverity} onChange={(e) => setForm({ ...form, minimumSeverity: e.target.value })}>
                  <option value="low">Low and above</option>
                  <option value="medium">Medium and above</option>
                  <option value="high">High and above</option>
                  <option value="critical">Critical only</option>
                </select>
              </label>
              {input('minimumConfidence', 'Minimum confidence (0 to 1)', 'How certain must an event be? (0.6 = 60%)')}
            </>
          )}

          {kind === 'assets' ? (
            <details className="text-xs text-slate-400">
              <summary className="cursor-pointer text-slate-300">Advanced: operating hours & metadata (JSON)</summary>
              <div className="mt-2 space-y-2">
                {input('operatingHours', 'Operating hours (JSON)', 'e.g. {"mon":"08:00-17:00","tue":"08:00-17:00"}', true)}
                {input('metadata', 'Metadata (JSON)', 'Additional structured data', true)}
              </div>
            </details>
          ) : (
            <details className="text-xs text-slate-400">
              <summary className="cursor-pointer text-slate-300">Advanced: notification policy & expiry</summary>
              <div className="mt-2 space-y-2">
                {input('notificationPolicy', 'Notification policy (JSON)', 'Stored configuration only — active alerts are Phase 5', true)}
                {input('validUntil', 'Expires at (ISO timestamp)', 'Leave empty for no expiry')}
              </div>
            </details>
          )}

          <div className="flex gap-2 pt-2">
            <button className={button} onClick={() => void mutate(editing, 'save')}>{pending ? 'Saving...' : editing ? 'Save changes' : kind === 'assets' ? 'Add asset' : 'Add watch area'}</button>
            {editing && <button className={button} onClick={() => { setEditing(null); setForm(empty) }}>Cancel edit</button>}
          </div>
        </fieldset>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-3">
            <label className="block flex-1">Search records<input className={field} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, type, or tag" /></label>
            <label className="block">Lifecycle<select aria-label="Lifecycle" className={field} value={filter} onChange={(e) => setFilter(e.target.value)}><option value="active">Active only</option><option value="archived">Archived only</option><option value="all">All records</option></select></label>
          </div>
          {loading && <p role="status" className="text-slate-400">Loading records...</p>}
          {records.filter((record) => record.name.toLowerCase().includes(search.toLowerCase()) && (filter === 'all' || record.isActive === (filter === 'active'))).map((item) => <article key={item.id} className="mb-3 border border-slate-500 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{item.name}</h2>
                <p className="text-xs text-slate-400">
                  {item.assetType ?? 'watch area'} / Version {item.version} / {item.isActive ? 'ACTIVE' : 'ARCHIVED'} / {item.geometry?.type ?? 'No location'}
                </p>
                {item.description && <p className="mt-1 text-sm text-slate-300">{item.description}</p>}
                {item.tags && item.tags.length > 0 && <p className="mt-1 text-xs text-slate-400">Tags: {item.tags.join(', ')}</p>}
                {kind === 'assets' && (
                  <div className="mt-1">
                    {(activeIncidents[item.id] ?? 0) > 0 ? (
                      <div>
                        <p className="text-xs font-bold text-red-400">⚠ {activeIncidents[item.id]} active incident(s) within 5km</p>
                        {nearbyIncidents[item.id]?.map((inc) => (
                          <p key={inc.id} className="text-xs text-slate-400 ml-2">• {inc.title} ({inc.severity})</p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs font-bold text-green-400">✓ No active incidents nearby</p>
                    )}
                  </div>
                )}
              </div>
              <span className={`text-xs font-bold ${item.criticality === 'critical' ? 'text-red-400' : item.criticality === 'high' ? 'text-amber-400' : item.criticality === 'medium' ? 'text-blue-400' : 'text-green-400'}`}>
                {(item.criticality ?? item.minimumSeverity ?? '').toUpperCase()}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={button} disabled={!canManage || pending} onClick={() => edit(item)}>Edit</button>
              <button className={button} onClick={() => void loadHistory(item)}>{historyFor?.id === item.id ? 'Hide history' : 'History'}</button>
              {item.isActive
                ? <button className={button} disabled={!canManage || pending} onClick={() => { setArchive(item); setReason('') }}>Archive</button>
                : <button className={button} disabled={!canManage || pending} onClick={() => void mutate(item, 'restore')}>Restore</button>}
            </div>
            {historyFor?.id === item.id && <div className="mt-3 border border-slate-700 p-3 text-sm"><p className="mb-2 font-bold">Recent audit history</p>{!history && <p role="status">Loading history...</p>}{history?.length === 0 && <p>No audit events returned.</p>}{history?.map((event) => <p key={event.id}>{new Date(event.occurredAt).toLocaleString()} / {event.action}</p>)}</div>}
          </article>)}
          {!records.length && !loading && (
            <div className="border border-slate-600 p-8 text-center">
              <p className="text-lg text-slate-300">No {kind === 'assets' ? 'assets' : 'watch areas'} registered yet.</p>
              <p className="mt-2 text-sm text-slate-400">
                {kind === 'assets'
                  ? 'Register your first protected location to give incidents geographic context on the command map.'
                  : 'Draw a watch area polygon to monitor a zone for threats.'}
              </p>
            </div>
          )}
          {nextCursor && <button className={`${button} mt-2`} disabled={pending} onClick={() => void loadMore()}>{pending ? 'Loading...' : 'Load more records'}</button>}
        </div>
      </div>
    {archive && <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"><section role="dialog" aria-modal="true" aria-label="Archive record" className="w-full max-w-lg border border-slate-400 bg-slate-900 p-6"><h2>Archive {archive.name}</h2><p>The record leaves the operational map but remains available for restoration and audit.</p><label className="block my-3">Archive reason<textarea autoFocus className={field} value={reason} maxLength={2000} onChange={(e) => setReason(e.target.value)} /></label><div className="flex gap-3"><button className={button} disabled={pending} onClick={() => setArchive(null)}>Cancel</button><button className={button} disabled={pending || reason.trim().length < 3} onClick={() => void mutate(archive, 'archive')}>Confirm archive</button></div>{error && <p role="alert">{error}</p>}</section></div>}
    {showLocationPicker && (
      <LocationPicker
        latitude={(() => { try { const g = JSON.parse(form.geometry); return g?.coordinates?.[1] ?? -1.2921 } catch { return -1.2921 } })()}
        longitude={(() => { try { const g = JSON.parse(form.geometry); return g?.coordinates?.[0] ?? 36.8219 } catch { return 36.8219 } })()}
        onLocationChange={(lat, lon) => {
          setForm({ ...form, geometry: JSON.stringify({ type: 'Point', coordinates: [lon, lat] }) })
          setGeocodeResult(`Picked: ${lat.toFixed(6)}, ${lon.toFixed(6)}`)
          setShowLocationPicker(false)
        }}
        onClose={() => setShowLocationPicker(false)}
      />
    )}
  </section>
)
}