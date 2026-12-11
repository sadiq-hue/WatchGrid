'use client'

import { useEffect, useState } from 'react'
import { apiRequest } from '@/lib/api'
import type { Incident } from '@/data/command-incidents'

interface Detail {
  id: string; title: string; status: string; version: number; summary: string; severity?: string
  assignedAnalystId: string | null; allowedTransitions: string[]; isSimulated: boolean
  timeline: Array<{ id: string; description: string; actor: string; eventTime: string }>
  signals: Array<{ id: string; type: string; source: string }>
}
interface Props {
  incidents: Incident[]; organizationId: string; accessToken: string; canOperate: boolean
  lastUpdated: string | null; loading: boolean; error: string | null; refresh: () => void
  selectedId?: string; onLocate: (id: string) => void
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-400 border-red-500',
  high: 'bg-amber-500/20 text-amber-400 border-amber-500',
  medium: 'bg-blue-500/20 text-blue-400 border-blue-500',
  low: 'bg-green-500/20 text-green-400 border-green-500',
}

const STATUS_COLORS: Record<string, string> = {
  new: 'bg-slate-500/20 text-slate-300',
  triaged: 'bg-blue-500/20 text-blue-300',
  acknowledged: 'bg-amber-500/20 text-amber-300',
  investigating: 'bg-purple-500/20 text-purple-300',
  contained: 'bg-orange-500/20 text-orange-300',
  monitoring: 'bg-cyan-500/20 text-cyan-300',
  resolved: 'bg-green-500/20 text-green-300',
  closed: 'bg-slate-600/20 text-slate-400',
  false_positive: 'bg-gray-500/20 text-gray-400',
  duplicate: 'bg-gray-500/20 text-gray-400',
}

export function IncidentWorkspace({ incidents, organizationId, accessToken, canOperate, lastUpdated, loading, error, refresh, selectedId, onLocate }: Props) {
  const [selected, setSelected] = useState(selectedId ?? '')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [members, setMembers] = useState<Array<{ id: string; full_name: string; status: string }>>([])
  const [query, setQuery] = useState('')
  const [reason, setReason] = useState('')
  const [target, setTarget] = useState('')
  const [assignee, setAssignee] = useState('')
  const [pending, setPending] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [showCreate, setShowCreate] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [createForm, setCreateForm] = useState({ title: '', summary: '', severity: 'medium', locationLabel: '', latitude: '', longitude: '' })
  const [creating, setCreating] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [locationSuggestions, setLocationSuggestions] = useState<Array<{ lat: number; lon: number; displayName: string }>>([])
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false)
  const [locationSearching, setLocationSearching] = useState(false)
  const [risk, setRisk] = useState<{
    riskScore: number; riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }>
    assetExposures: Array<{ assetId: string; assetName: string; distanceMeters: number; exposureScore: number; criticality: string; assetType?: string }>
    watchIntersections: Array<{ watchAreaId: string; watchAreaName: string; intersectionType: string; riskContribution: number }>
    isDuplicate: boolean; duplicateOf: string | null
  } | null>(null)
  const active = incidents.find((item) => item.apiId === selected)
  const writable = canOperate && active?.tenantOwned && detail?.id === selected
  const field = 'w-full border border-slate-600 bg-slate-950 p-2 text-sm text-slate-100'
  const button = 'border border-slate-500 px-3 py-2 text-sm disabled:opacity-40'
  const sevColor = (s: string) => SEVERITY_COLORS[s] ?? 'bg-slate-500/20 text-slate-300 border-slate-500'
  const statusColor = (s: string) => STATUS_COLORS[s] ?? 'bg-slate-500/20 text-slate-300'

  useEffect(() => { if (selectedId) setSelected(selectedId) }, [selectedId])
  useEffect(() => { if (!selected && incidents[0]?.apiId) setSelected(incidents[0].apiId) }, [incidents, selected])
  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    setDetailLoading(true)
    apiRequest<{ incident: Detail }>(`/api/v1/intelligence/incidents/${selected}?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then(({ incident }) => { if (!controller.signal.aborted) setDetail(incident) })
      .catch((e) => { if (!controller.signal.aborted) { setDetail(null); setActionError(e.message) } })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false) })
    apiRequest<{ risk: { riskScore: number; riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }>; correlatedAt: string; isDuplicate: boolean; duplicateOf: string | null }; exposures: Array<{ assetId: string; assetName: string; distanceMeters: number; exposureScore: number; criticality: string }>; watchIntersections: Array<{ watchAreaId: string; watchAreaName: string; intersectionType: string; riskContribution: number }> }>(`/api/v1/intelligence/incidents/${selected}/risk?organizationId=${organizationId}`, {}, accessToken)
      .then((data) => { if (!controller.signal.aborted) { setRisk({ riskScore: Number(data.risk.riskScore), riskFactors: (data.risk.riskFactors ?? []).map((f: any) => ({ ...f, weight: Number(f.weight), contribution: Number(f.contribution) })), assetExposures: (data.exposures ?? []).map((e: any) => ({ ...e, distanceMeters: Number(e.distanceMeters), exposureScore: Number(e.exposureScore) })), watchIntersections: data.watchIntersections ?? [], isDuplicate: data.risk.isDuplicate, duplicateOf: data.risk.duplicateOf }) } })
      .catch(() => { if (!controller.signal.aborted) setRisk(null) })
    return () => controller.abort()
  }, [selected, organizationId, accessToken, lastUpdated, revision])
  useEffect(() => {
    if (!canOperate) return
    const controller = new AbortController()
    apiRequest<{ members: typeof members }>(`/api/v1/organizations/${organizationId}/members`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setMembers(data.members.filter((member) => member.status === 'active')) })
      .catch((e) => { if (!controller.signal.aborted) setActionError(`Assignee list unavailable: ${e.message}`) })
    return () => controller.abort()
  }, [organizationId, accessToken, canOperate])
  useEffect(() => {
    if (!showCreate || !createForm.locationLabel.trim() || createForm.locationLabel.trim().length < 3) {
      setLocationSuggestions([])
      setShowLocationSuggestions(false)
      return
    }
    const timer = setTimeout(async () => {
      setLocationSearching(true)
      try {
        const response = await apiRequest<{ results: Array<{ displayName: string; lat: number; lon: number }> }>(`/api/v1/geocode?q=${encodeURIComponent(createForm.locationLabel)}`, {}, accessToken)
        if (response.results && response.results.length > 0) {
          setLocationSuggestions(response.results.map((r) => ({ lat: r.lat, lon: r.lon, displayName: r.displayName })))
          setShowLocationSuggestions(true)
        } else {
          setLocationSuggestions([])
          setShowLocationSuggestions(false)
        }
      } catch {
        setLocationSuggestions([])
        setShowLocationSuggestions(false)
      } finally {
        setLocationSearching(false)
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [createForm.locationLabel, showCreate, accessToken])

  async function createIncident() {
    if (!canOperate || creating || createForm.title.trim().length < 2) return
    setCreating(true); setActionError(null)
    try {
      await apiRequest('/api/v1/intelligence/incidents', {
        method: 'POST', body: JSON.stringify({
          organizationId, title: createForm.title.trim(),
          summary: createForm.summary.trim() || undefined,
          severity: createForm.severity, locationLabel: createForm.locationLabel.trim() || undefined,
          latitude: createForm.latitude ? Number(createForm.latitude) : undefined,
          longitude: createForm.longitude ? Number(createForm.longitude) : undefined,
          isSimulated: false, tags: [],
        }),
      }, accessToken)
      setShowCreate(false)
      setCreateForm({ title: '', summary: '', severity: 'medium', locationLabel: '', latitude: '', longitude: '' })
      refresh()
    } catch (e) { setActionError(e instanceof Error ? e.message : 'Failed to create incident') }
    finally { setCreating(false) }
  }

  async function fetchFromSources() {
    if (!canOperate || fetching) return
    setFetching(true); setActionError(null)
    try {
      const sources = await apiRequest<{ sources: Array<{ id: string; connectors: Array<{ id: string }> }> }>(`/api/v1/intelligence/sources?organizationId=${organizationId}`, {}, accessToken)
      const connectorIds = (sources.sources ?? []).flatMap((s) => (s.connectors ?? []).map((c) => c.id))
      if (connectorIds.length === 0) {
        setActionError('No data sources are configured. Contact an administrator to set up connectors.')
        return
      }
      await Promise.all(connectorIds.map((cid) => apiRequest(`/api/v1/intelligence/connectors/${cid}/sync`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken).catch(() => {})))
      let attempts = 0
      const maxAttempts = 15
      while (attempts < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 2000))
        attempts++
        const snap = await apiRequest<{ map: { features: Array<{ properties: { kind: string } }> } }>(`/api/v1/intelligence/command/snapshot?organizationId=${organizationId}`, {}, accessToken).catch(() => null)
        if (snap && snap.map.features.length > 0) {
          try {
            await apiRequest('/api/v1/intelligence/incidents/from-observations', { method: 'POST', body: JSON.stringify({ organizationId, limit: 20 }) }, accessToken)
          } catch { /* may fail if no new observations */ }
          refresh()
          break
        }
      }
      if (attempts >= maxAttempts) {
        setActionError('Timed out waiting for source data. The worker may still be processing. Try refreshing in a moment.')
      }
    } catch (e) { setActionError(e instanceof Error ? e.message : 'Failed to trigger source sync') }
    finally { setFetching(false) }
  }

  async function act(action: 'acknowledge' | 'assign' | 'transition' | 'notes' | 'flag') {
    if (!writable || pending || !detail) return
    setPending(true); setActionError(null)
    const endpoint = action === 'flag' ? 'notes' : action
    try {
      await apiRequest(`/api/v1/intelligence/incidents/${selected}/${endpoint}`, {
        method: 'POST', body: JSON.stringify({ organizationId, version: detail.version,
          reason, status: target, assigneeId: assignee, note: action === 'flag' ? `[REVIEW REQUEST] ${reason}` : reason }),
      }, accessToken)
      setReason(''); setTarget(''); setRevision((value) => value + 1); refresh()
    } catch (e) { setActionError(e instanceof Error ? e.message : 'Decision failed. Refresh before retrying.') }
    finally { setPending(false) }
  }

  const filteredIncidents = incidents.filter((item) => `${item.id} ${item.note} ${item.location}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <section className="h-full overflow-y-auto bg-[#102a45] pt-[90px] px-4 pb-8 text-slate-100">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Incident Registry</h1>
        <p className="mt-2 text-sm text-slate-300">
          {canOperate
            ? 'Manage security incidents: investigate, assign, transition states, and record decisions. All actions are versioned and audited.'
            : 'Read-only view of incidents. Operational permissions required for actions.'}
        </p>
      </div>

      <div className="mb-4 border border-slate-600 bg-slate-900/50 p-3">
        <button onClick={() => setShowHelp(!showHelp)} className="flex items-center gap-2 text-sm text-amber-300 hover:text-amber-200">
          <span>{showHelp ? '▾' : '▸'}</span> How to use the Incident Registry
        </button>
        {showHelp && (
          <div className="mt-3 space-y-2 text-xs text-slate-400">
            <p><strong className="text-slate-200">Incidents</strong> are security events detected by the system or reported manually. Each has a severity, status, and location.</p>
            <p><strong className="text-slate-200">Click</strong> an incident in the list to view its full dossier, timeline, and take actions.</p>
            <p><strong className="text-slate-200">Create incident</strong> — manually log a new incident your team encounters. Type a location name for coordinate suggestions.</p>
            <p><strong className="text-slate-200">Fetch from sources</strong> — pulls data from connected feeds (ACLED, GDELT, USGS, etc.) and creates incidents from observations.</p>
            <p><strong className="text-slate-200">Actions:</strong> Acknowledge (mark as seen), Add note (record observations), Assign (delegate to analyst), Transition (change status), Request review (flag for supervisor).</p>
            <p><strong className="text-slate-200">Locate on map</strong> — shows the incident location on the Command Map.</p>
            <p><strong className="text-slate-200">Versioning:</strong> Every action increments the version. If the incident changed since you loaded it, your action is rejected — refresh and retry.</p>
          </div>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className={button} onClick={() => setShowCreate(!showCreate)}>{showCreate ? 'Cancel' : 'Create incident'}</button>
        <button className={button} disabled={fetching} onClick={() => void fetchFromSources()}>{fetching ? 'Fetching...' : 'Fetch from sources'}</button>
        <button className={button} onClick={refresh}>Refresh incidents</button>
        <span className="text-xs text-slate-400">{incidents.length} incidents / {filteredIncidents.length} matching</span>
      </div>

      {error && <p role="alert" className="mb-4 border border-red-400 p-3">{error} <button className="underline" onClick={() => { setRevision((value) => value + 1); refresh() }}>Reload</button></p>}
      {actionError && <p role="alert" className="mb-4 border border-red-400 p-3">{actionError}</p>}

      {showCreate && (
        <div className="mb-5 border border-slate-600 bg-slate-900/50 p-4 space-y-3">
          <h2 className="font-bold">Create new incident</h2>
          <p className="text-xs text-slate-400">Manual incident entry. For automatic ingestion, use "Fetch from sources" to pull from connected feeds.</p>
          <label className="block">Title (required)<input className={field} value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} placeholder="Brief incident title" /></label>
          <label className="block">Summary (optional)<textarea className={field} rows={2} value={createForm.summary} onChange={(e) => setCreateForm({ ...createForm, summary: e.target.value })} placeholder="What happened?" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">Severity
              <select className={field} value={createForm.severity} onChange={(e) => setCreateForm({ ...createForm, severity: e.target.value })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
              </select>
            </label>
            <div className="relative">
              <label className="block">Location label (optional)
                <input className={field} value={createForm.locationLabel} onChange={(e) => setCreateForm({ ...createForm, locationLabel: e.target.value })} placeholder="e.g., Nairobi CBD" />
              </label>
              {showLocationSuggestions && locationSuggestions.length > 0 && (
                <div className="absolute z-10 mt-1 w-full border border-slate-500 bg-slate-900 shadow-lg max-h-40 overflow-y-auto">
                  {locationSuggestions.map((s, i) => (
                    <button key={i} type="button" className="block w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 border-b border-slate-700 last:border-b-0"
                      onClick={() => {
                        setCreateForm({ ...createForm, locationLabel: s.displayName.split(',')[0].trim(), latitude: s.lat.toFixed(6), longitude: s.lon.toFixed(6) })
                        setShowLocationSuggestions(false)
                        setLocationSuggestions([])
                      }}>
                      <span className="block font-medium">{s.displayName.split(',')[0].trim()}</span>
                      <span className="block text-xs text-slate-400 truncate">{s.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
              {locationSearching && <p className="text-xs text-slate-400 mt-1">Searching for matching places...</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">Latitude (optional)<input className={field} value={createForm.latitude} onChange={(e) => setCreateForm({ ...createForm, latitude: e.target.value })} placeholder="e.g., -1.2921" /></label>
            <label className="block">Longitude (optional)<input className={field} value={createForm.longitude} onChange={(e) => setCreateForm({ ...createForm, longitude: e.target.value })} placeholder="e.g., 36.8219" /></label>
          </div>
          <p className="text-xs text-slate-400">Type a place name above to get coordinate suggestions, or enter coordinates manually.</p>
          <button className={button} disabled={creating || createForm.title.trim().length < 2} onClick={() => void createIncident()}>
            {creating ? 'Creating...' : 'Create incident'}
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-2">
          <label className="block">Search incidents<input className={`${field} my-2`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, location, or status" /></label>
          {loading && <p role="status" className="text-slate-400">Refreshing snapshot...</p>}
          {filteredIncidents.length === 0 && !loading && (
            <div className="border border-slate-600 p-8 text-center">
              <p className="text-slate-300">No incidents found.</p>
              <p className="mt-2 text-xs text-slate-400">Create one manually or click "Fetch from sources" to pull from connected feeds.</p>
            </div>
          )}
          {filteredIncidents.map((item) => {
            const sev = item.severity?.toLowerCase() ?? 'medium'
            return (
              <button key={item.id} aria-pressed={item.apiId === selected} className={`mb-2 w-full border p-3 text-left transition-colors ${item.apiId === selected ? 'border-amber-400 bg-slate-800' : 'border-slate-600 hover:bg-slate-800/50'}`} onClick={() => { setSelected(item.apiId ?? ''); setDetail(null); setReason(''); setTarget('') }}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm">{item.id}</strong>
                  <span className={`text-[10px] px-2 py-0.5 border rounded ${sevColor(sev)}`}>{sev.toUpperCase()}</span>
                </div>
                <p className="mt-1 text-xs text-slate-300 truncate">{item.location || 'No location'}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className={`text-[10px] px-2 py-0.5 rounded ${statusColor(item.status)}`}>{item.status?.toUpperCase() ?? 'NEW'}</span>
                  {item.isSimulated && <span className="text-[10px] text-slate-500">SIMULATED</span>}
                </div>
              </button>
            )
          })}
        </aside>
        <article className="min-w-0 border border-slate-600 p-5">
          {detailLoading && <p role="status">Loading latest dossier...</p>}
          {!selected && !detailLoading && <div className="flex flex-col items-center justify-center min-h-[300px] text-center"><p className="text-slate-400">Select an incident from the list to view its full dossier.</p><p className="mt-2 text-xs text-slate-500">Or create a new one or fetch from connected sources.</p></div>}
          {detail && detail.id === selected && (
            <>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xl font-bold">{detail.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">ID: {detail.id} / Version {detail.version}</p>
                </div>
                <span className={`text-xs px-3 py-1 border rounded ${sevColor(detail.severity ?? 'medium')}`}>{(detail.severity ?? 'MEDIUM').toUpperCase()}</span>
              </div>
              <div className="mb-4 flex flex-wrap gap-2">
                <span className={`text-xs px-2 py-1 rounded ${statusColor(detail.status)}`}>{detail.status?.toUpperCase()}</span>
                {detail.isSimulated && <span className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-400">SIMULATED</span>}
                {risk && (
                  <span className={`text-xs px-2 py-1 rounded font-bold ${risk.riskScore >= 70 ? 'bg-red-500/20 text-red-400' : risk.riskScore >= 40 ? 'bg-amber-500/20 text-amber-400' : 'bg-green-500/20 text-green-400'}`}>
                    RISK: {risk.riskScore}/100
                  </span>
                )}
                {risk?.isDuplicate && <span className="text-xs px-2 py-1 rounded bg-gray-500/20 text-gray-400">POSSIBLE DUPLICATE</span>}
              </div>

              {detail.summary && <p className="mb-4 whitespace-pre-wrap text-sm text-slate-300">{detail.summary}</p>}
              <div className="mb-4 flex flex-wrap gap-2">
                <button className={`${button} text-xs`} onClick={() => onLocate(detail.id)}>Locate on map</button>
                <button className={`${button} text-xs`} disabled={pending} onClick={async () => {
                  setPending(true); setActionError(null)
                  try {
                    const result = await apiRequest<{ riskScore: number; riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }> }>(`/api/v1/intelligence/incidents/${selected}/correlate`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken)
                    setRisk((prev) => prev ? { ...prev, riskScore: Number(result.riskScore), riskFactors: (result.riskFactors ?? []).map((f: any) => ({ ...f, weight: Number(f.weight), contribution: Number(f.contribution) })) } : { riskScore: Number(result.riskScore), riskFactors: (result.riskFactors ?? []).map((f: any) => ({ ...f, weight: Number(f.weight), contribution: Number(f.contribution) })), assetExposures: [], watchIntersections: [], isDuplicate: false, duplicateOf: null })
                    refresh()
                  } catch (e) { setActionError(e instanceof Error ? e.message : 'Correlation failed') }
                  finally { setPending(false) }
                }}>{pending ? 'Correlating...' : 'Correlate'}</button>
              </div>

              {risk && risk.riskFactors.length > 0 && (
                <div className="mb-4 border border-slate-700 p-3">
                  <h3 className="font-bold mb-2 text-sm">Risk factors</h3>
                  <div className="space-y-1">
                    {risk.riskFactors.map((f, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{f.detail}</span>
                        <span className={`font-mono ${f.contribution > 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {f.contribution > 0 ? '+' : ''}{f.contribution.toFixed(1)}
                        </span>
                      </div>
                    ))}
                    <div className="border-t border-slate-600 pt-1 flex items-center justify-between text-xs font-bold">
                      <span>Total risk score</span>
                      <span className={risk.riskScore >= 70 ? 'text-red-400' : risk.riskScore >= 40 ? 'text-amber-400' : 'text-green-400'}>
                        {risk.riskScore}/100
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {risk && risk.assetExposures.length > 0 && (
                <div className="mb-4">
                  <h3 className="font-bold mb-2">Nearby assets at risk</h3>
                  <p className="text-xs text-slate-400 mb-2">Critical infrastructure within 10km of the incident location. Exposure = criticality × proximity.</p>
                  {risk.assetExposures.map((exp) => (
                    <div key={exp.assetId} className="mb-2 border border-slate-700 p-3">
                      <div className="flex items-center justify-between">
                        <strong className="text-sm">{exp.assetName}</strong>
                        <span className={`text-xs font-bold ${exp.exposureScore > 5 ? 'text-red-400' : exp.exposureScore > 2 ? 'text-amber-400' : 'text-green-400'}`}>
                          Exposure: {Number(exp.exposureScore).toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{Math.round(Number(exp.distanceMeters))}m away · {exp.criticality} criticality{exp.assetType ? ` · ${exp.assetType}` : ''}</p>
                    </div>
                  ))}
                </div>
              )}

              {risk && risk.watchIntersections.length > 0 && (
                <div className="mb-4">
                  <h3 className="font-bold mb-2">Watch area intersections</h3>
                  {risk.watchIntersections.map((wi) => (
                    <div key={wi.watchAreaId} className="mb-2 border border-slate-700 p-3">
                      <div className="flex items-center justify-between">
                        <strong className="text-sm">{wi.watchAreaName}</strong>
                        <span className="text-xs text-amber-400">{wi.intersectionType}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">Risk contribution: {wi.riskContribution}</p>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="font-bold mb-2">Associated signals</h3>
              <p className="text-xs text-slate-400 mb-2">Observations linked to this incident from intelligence sources (sensors, feeds, manual reports).</p>
              {!detail.signals.length && <p className="text-sm text-slate-400 mb-4">No linked observations.</p>}
              {detail.signals.map((signal) => <p key={signal.id} className="text-sm text-slate-300 mb-1">{signal.type} · source: {signal.source}</p>)}

              <h3 className="font-bold mt-5 mb-2">Audit timeline</h3>
              {!detail.timeline.length && <p className="text-sm text-slate-400 mb-4">No timeline events recorded.</p>}
              {detail.timeline.map((event) => <div key={event.id} className="my-2 border-l-2 border-blue-400 pl-3"><p className="whitespace-pre-wrap text-sm">{event.description}</p><small className="text-slate-400">{event.actor} / {new Date(event.eventTime).toLocaleString()}</small></div>)}

              <fieldset disabled={!writable || pending} className="mt-6 space-y-3 border-t border-slate-500 pt-4 disabled:opacity-50">
                <legend className="font-bold">Operational decisions</legend>
                {!writable && <p className="text-xs text-slate-400">This record is read-only for your membership or is refreshing.</p>}
                <label className="block">Reason / note (required for actions)<textarea maxLength={2000} className={field} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} /></label>
                <div className="flex flex-wrap gap-2">
                  <button className={button} onClick={() => void act('acknowledge')}>Acknowledge</button>
                  <button className={button} disabled={reason.trim().length < 3} onClick={() => void act('notes')}>Add note</button>
                  <button className={button} disabled={reason.trim().length < 3} onClick={() => void act('flag')}>Request review</button>
                </div>
                <label className="block">Assign to active member
                  <select className={field} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                    <option value="">Select member</option>
                    {members.map((member) => <option key={member.id} value={member.id}>{member.full_name}{detail.assignedAnalystId === member.id ? ' (assigned)' : ''}</option>)}
                  </select>
                </label>
                <button className={button} disabled={!assignee || reason.trim().length < 3} onClick={() => void act('assign')}>Assign incident</button>
                <label className="block">Allowed next state
                  <select className={field} value={target} onChange={(e) => setTarget(e.target.value)}>
                    <option value="">Select state</option>
                    {detail.allowedTransitions.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <button className={button} disabled={!target || reason.trim().length < 3} onClick={() => void act('transition')}>Apply transition</button>
              </fieldset>
              <p className="mt-4 text-xs text-slate-400">Exports, report generation and case linking are not available in this workspace.</p>
            </>
          )}
        </article>
      </div>
    </section>
  )
}