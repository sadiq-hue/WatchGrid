'use client'

import { useEffect, useState } from 'react'
import { apiRequest } from '@/lib/api'

interface Connector {
  id: string; connectorType: string; configuration: Record<string, unknown>
  enabled: boolean; circuitState: string; consecutiveFailures: number
  lastSuccessAt: string | null; lastError: string | null; nextRunAt: string | null
  createdAt: string
}

interface Source {
  id: string; code: string; name: string; status: string; lastObservationAt: string | null
  connectors: Connector[]
}

export function ConnectorManager({ organizationId, accessToken, canManage }: {
  organizationId: string; accessToken: string; canManage: boolean
}) {
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState({ sourceId: '', connectorType: 'rest', configuration: '{}' })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    apiRequest<{ sources: Source[] }>(`/api/v1/intelligence/sources?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setSources(data.sources ?? []) })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [organizationId, accessToken, revision])

  async function act(connectorId: string, action: 'test' | 'pause' | 'resume' | 'replay') {
    if (!canManage || pending) return
    setPending(connectorId); setError(null)
    try {
      const body = action === 'replay' ? { organizationId, fromRunId: undefined } : { organizationId }
      await apiRequest(`/api/v1/intelligence/connectors/${connectorId}/${action}`, { method: 'POST', body: JSON.stringify(body) }, accessToken)
      setRevision((v) => v + 1)
    } catch (e) { setError(e instanceof Error ? e.message : 'Action failed') }
    finally { setPending(null) }
  }

  async function createConnector() {
    if (!canManage || pending) return
    setPending('create'); setError(null)
    try {
      await apiRequest('/api/v1/intelligence/connectors', { method: 'POST', body: JSON.stringify({
        organizationId, sourceId: createForm.sourceId, connectorType: createForm.connectorType,
        configuration: JSON.parse(createForm.configuration), enabled: true,
      }) }, accessToken)
      setShowCreate(false)
      setCreateForm({ sourceId: '', connectorType: 'rest', configuration: '{}' })
      setRevision((v) => v + 1)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to create connector') }
    finally { setPending(null) }
  }

  const field = 'w-full border border-slate-500 bg-slate-950 p-2 text-sm text-white'
  const button = 'border border-slate-400 px-2 py-1 text-xs disabled:opacity-40'

  return (
    <section className="h-full overflow-y-auto bg-[#102a45] pt-[90px] px-4 pb-8 text-slate-100">
      <h1 className="text-2xl font-bold">Connector Management</h1>
      <p className="mt-2 text-sm text-slate-300">Manage ingestion connectors, monitor health, and trigger syncs.</p>

      {error && <p role="alert" className="mb-4 border border-red-400 p-3">{error}</p>}

      <div className="mb-4 flex gap-3">
        <button className={button} onClick={() => setRevision((v) => v + 1)}>Refresh</button>
        <button className={button} onClick={() => setShowCreate(!showCreate)}>{showCreate ? 'Cancel' : 'Add connector'}</button>
      </div>

      {showCreate && (
        <div className="mb-5 border border-slate-600 bg-slate-900/50 p-4 space-y-3">
          <h2 className="font-bold">Register new connector</h2>
          <label className="block">Source ID<input className={field} value={createForm.sourceId} onChange={(e) => setCreateForm({ ...createForm, sourceId: e.target.value })} placeholder="Source UUID" /></label>
          <label className="block">Connector type
            <select className={field} value={createForm.connectorType} onChange={(e) => setCreateForm({ ...createForm, connectorType: e.target.value })}>
              {['rest', 'rss', 'atom', 'csv', 'geojson', 'webhook', 'cap', 'taxii', 'object_storage', 'manual'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="block">Configuration (JSON)<textarea className={field} rows={4} value={createForm.configuration} onChange={(e) => setCreateForm({ ...createForm, configuration: e.target.value })} /></label>
          <button className={button} disabled={pending === 'create'} onClick={() => void createConnector()}>
            {pending === 'create' ? 'Creating...' : 'Create connector'}
          </button>
        </div>
      )}

      {loading && <p role="status">Loading connectors...</p>}

      {sources.map((source) => (
        <div key={source.id} className="mb-6 border border-slate-600 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-bold">{source.name}</h2>
              <p className="text-xs text-slate-400">{source.code} / {source.status} / {source.connectors.length} connector(s)</p>
              {source.lastObservationAt && <p className="text-xs text-slate-400">Last observation: {new Date(source.lastObservationAt).toLocaleString()}</p>}
            </div>
            <span className={`text-xs px-2 py-1 rounded ${source.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'}`}>{source.status.toUpperCase()}</span>
          </div>

          {source.connectors.length === 0 && <p className="text-sm text-slate-400">No connectors configured for this source.</p>}

          {source.connectors.map((conn) => (
            <div key={conn.id} className="mb-3 border border-slate-700 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{conn.connectorType.toUpperCase()}</p>
                  <p className="text-xs text-slate-400">ID: {conn.id.slice(0, 12)} / {conn.enabled ? 'ENABLED' : 'DISABLED'}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded ${conn.circuitState === 'closed' ? 'bg-green-500/20 text-green-400' : conn.circuitState === 'open' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                  {conn.circuitState.toUpperCase()}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-400">
                <span>Failures: {conn.consecutiveFailures}</span>
                <span>Last success: {conn.lastSuccessAt ? new Date(conn.lastSuccessAt).toLocaleString() : 'Never'}</span>
                {conn.lastError && <span className="col-span-2 text-red-400 truncate">Error: {conn.lastError}</span>}
                {conn.nextRunAt && <span>Next run: {new Date(conn.nextRunAt).toLocaleString()}</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={button} disabled={!canManage || pending === conn.id} onClick={() => void act(conn.id, 'test')}>{pending === conn.id ? '...' : 'Test'}</button>
                <button className={button} disabled={!canManage || pending === conn.id} onClick={() => void act(conn.id, 'replay')}>{pending === conn.id ? '...' : 'Replay'}</button>
                {conn.enabled
                  ? <button className={button} disabled={!canManage || pending === conn.id} onClick={() => void act(conn.id, 'pause')}>{pending === conn.id ? '...' : 'Pause'}</button>
                  : <button className={button} disabled={!canManage || pending === conn.id} onClick={() => void act(conn.id, 'resume')}>{pending === conn.id ? '...' : 'Resume'}</button>}
              </div>
            </div>
          ))}
        </div>
      ))}

      {!sources.length && !loading && <p className="text-slate-400">No data sources configured.</p>}
    </section>
  )
}
