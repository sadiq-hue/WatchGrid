'use client'

import { useEffect, useState } from 'react'
import { Archive, ArrowRight, Check, ChevronDown, ChevronUp, Crosshair, Database, FileText, Layers3, LayoutDashboard, LockKeyhole, Map as MapIcon, Pencil, Radio, Save, ShieldAlert, TerminalSquare, LogOut, User, Clock, MapPin, AlertTriangle, Eye, Download, Link as LinkIcon, Filter, MoreHorizontal, Star, Flag, MessageSquare, Calendar, Hash, ExternalLink, RefreshCw, X, Workflow } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/auth/AuthProvider'
import { IntelligenceMap } from '@/components/map/IntelligenceMap'
import { MapLegend } from '@/components/map/MapLegend'
import { LayerManager } from '@/components/map/LayerManager'
import { IntelligenceSidebar } from '@/components/intelligence/IntelligenceSidebar'
import { OperationalStatusBar } from '@/components/dashboard/OperationalStatusBar'
import { OperationalClock } from '@/components/dashboard/OperationalClock'
import { COMMAND_INCIDENTS, severityOrder, statusOrder, type Incident } from '@/data/command-incidents'
import { useCommandData, type AssetMutation, type CommandAsset, type CommandSource, type CommandWatchArea, type WatchAreaMutation } from '@/hooks/useCommandData'
import { IncidentWorkspace } from '@/components/dashboard/IncidentWorkspace'
import { AssetWorkspace } from '@/components/dashboard/AssetWorkspace'
import { CaseWorkspace } from '@/components/dashboard/CaseWorkspace'
import { Phase5Workspace } from '@/components/dashboard/Phase5Workspace'
import { useMapLayers } from '@/hooks/useMapLayers'

type View = 'map' | 'incidents' | 'assets' | 'ingestion' | 'cases' | 'phase5'
type SortField = 'logged' | 'severity' | 'location' | 'confidence'
type SortOrder = 'asc' | 'desc'

export default function CommandPage() {
  const router = useRouter()
  const mapLayers = useMapLayers()
  const { user, memberships, accessToken, loading: authLoading, authenticated, logout } = useAuth()
  const [view, setView] = useState<View>('map')
  const [showDropdown, setShowDropdown] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [selectedFeature, setSelectedFeature] = useState<Record<string, unknown> | null>(null)
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>()

  // Refresh data when switching to incidents tab
  const handleViewChange = (newView: View) => {
    if (newView === 'incidents') {
      command.refresh()
    }
    setView(newView)
  }
  const commandMembership = memberships.find((membership) =>
    membership.organization_status === 'active' && membership.organization_type === 'intelligence_customer',
  ) ?? memberships.find((membership) =>
    membership.organization_status === 'active' && ['internal', 'security_provider'].includes(membership.organization_type),
  )
  const internalMembership = memberships.find((membership) => membership.organization_type === 'internal' && membership.organization_status === 'active')
  const canReviewOrganizations = Boolean(internalMembership && (internalMembership.role === 'owner' || internalMembership.role === 'admin' || internalMembership.permissions.includes('organizations:review') || internalMembership.permissions.includes('organization:*')))
  const canManageIntelligence = Boolean(commandMembership && (commandMembership.role === 'owner' || commandMembership.role === 'admin' || commandMembership.permissions.includes('intelligence:manage') || commandMembership.permissions.includes('organization:*')))
  const canOperate = Boolean(commandMembership && (['owner', 'admin', 'analyst', 'operator'].includes(commandMembership.role) || commandMembership.permissions.includes('incidents:operate') || commandMembership.permissions.includes('organization:*')))
  const command = useCommandData(commandMembership?.organization_id, accessToken)
  const demoFallback = process.env.NEXT_PUBLIC_COMMAND_DEMO_FALLBACK === 'true'
  const incidents = command.incidents.length > 0 ? command.incidents : demoFallback ? COMMAND_INCIDENTS : []

  useEffect(() => {
    mapLayers.setLayer('tactical', true)
    mapLayers.setLayer('infrastructure', true)
  }, [])
  useEffect(() => {
    setSelectedFeature((current) => {
      if (!current || !['incident', 'asset', 'watch_area', 'observation'].includes(String(current.kind))) return current
      return command.features.features.find((feature) => feature.id === current.id)?.properties ?? null
    })
  }, [command.features])

  useEffect(() => {
    if (!authLoading && !authenticated) router.replace('/auth/login')
  }, [authLoading, authenticated, router])

  async function handleLogout() {
    await logout()
    router.replace('/')
  }

  function handleFeatureSelect(type: string, data: Record<string, unknown>) {
    setSelectedFeature({ ...data, kind: type })
    setSidebarOpen(true)
  }

  function handleFeatureDeselect() {
    setSidebarOpen(false)
  }

  function handleSidebarClose() {
    setSidebarOpen(false)
  }

  if (authLoading || !authenticated) {
    return (
      <main className="command-shell relative h-screen w-full overflow-hidden flex items-center justify-center">
        <RefreshCw className="w-6 h-6 text-[#26C6DA] spin" aria-label="Loading authenticated session" />
      </main>
    )
  }

  return (
    <main className="command-shell relative h-screen w-full overflow-hidden">
      {view === 'map' && (
        <>
          <div className="absolute inset-0 z-0">
            <IntelligenceMap
              onFeatureSelect={handleFeatureSelect}
              onFeatureDeselect={handleFeatureDeselect}
              operationalFeatures={command.features}
              focusedFeatureId={selectedIncidentId}
              layerState={mapLayers.layers}
            />
          </div>

          <LayerManager controller={mapLayers} />

          <MapLegend
            isDemoMode={demoFallback}
            streamConnected={command.streamConnected}
            lastUpdated={command.lastUpdated}
            featureCount={command.features.features.length}
          />

          {sidebarOpen && selectedFeature && <aside className="absolute right-0 top-[90px] bottom-14 z-10 w-full max-w-sm overflow-y-auto border border-slate-500 bg-[#102a45] p-5 text-white">
            <button aria-label="Close feature details" className="float-right" onClick={handleSidebarClose}><X /></button>
            <p className="text-xs uppercase text-amber-300">{String(selectedFeature.kind)} / {demoFallback ? 'DEMO LAYERS ENABLED' : 'API operational data'}</p>
            <h2 className="my-3 text-xl font-bold">{String(selectedFeature.title ?? selectedFeature.name ?? 'Map context')}</h2>
            <p className="mb-3 text-xs text-slate-400">
              {selectedFeature.kind === 'incident' ? 'An incident detected by the intelligence pipeline. Click "Open incident dossier" to investigate, assign, and record decisions.' :
               selectedFeature.kind === 'asset' ? 'A protected asset registered by your organization. Its location appears on the map so operators can see what is nearby during incidents.' :
               selectedFeature.kind === 'watch_area' ? 'A monitored zone. Events inside this area are flagged for attention based on severity and confidence thresholds.' :
               selectedFeature.kind === 'observation' ? 'A single intelligence observation from an ingested source. Multiple observations may be correlated into an incident.' :
               'Geographic reference data for orientation.'}
            </p>
            {['id', 'status', 'severity', 'criticality', 'summary', 'version', 'sourceCode', 'observedAt', 'isSimulated'].filter((key) => selectedFeature[key] != null).map((key) => <p key={key} className="mb-3 break-words text-sm"><strong>{key}: </strong>{String(selectedFeature[key])}</p>)}
            {selectedFeature.kind === 'incident' && <button className="mt-4 border p-2" onClick={() => { setSelectedIncidentId(String(selectedFeature.id)); handleViewChange('incidents') }}>Open incident dossier</button>}
          </aside>}
          <div className="absolute bottom-0 inset-x-0 z-10 bg-[#102a45] p-3 text-xs text-white" role="status">
            {demoFallback ? 'DEMO LAYERS ENABLED / ' : ''}{command.streamConnected ? 'Event stream connected' : command.streamError ?? 'Connecting event stream'} / Public feeds refresh every 30 seconds / Snapshot {command.lastUpdated ? new Date(command.lastUpdated).toLocaleTimeString() : 'not loaded'}
            {command.error && <span className="text-red-300"> / Snapshot error: {command.error}</span>}
          </div>
        </>
      )}

      {view === 'incidents' && commandMembership && accessToken && (
        <IncidentWorkspace incidents={command.incidents} organizationId={commandMembership.organization_id} accessToken={accessToken}
          canOperate={canOperate} loading={command.loading} error={command.error} refresh={command.refresh} lastUpdated={command.lastUpdated}
          selectedId={selectedIncidentId} onLocate={(id) => { const feature = command.features.features.find((item) => item.id === id); if (feature) { setSelectedFeature(feature.properties); setSidebarOpen(true) } mapLayers.setLayer('tactical', true); setSelectedIncidentId(id); setView('map') }} />
      )}

      {view === 'cases' && commandMembership && accessToken && (
        <CaseWorkspace organizationId={commandMembership.organization_id} accessToken={accessToken} canManage={canManageIntelligence} onChanged={command.refresh} />
      )}

      {view === 'phase5' && commandMembership && accessToken && (
        <Phase5Workspace organizationId={commandMembership.organization_id} accessToken={accessToken} canManage={canManageIntelligence} />
      )}

      {view === 'assets' && commandMembership && accessToken && (
        <AssetWorkspace organizationId={commandMembership.organization_id} accessToken={accessToken} canManage={canManageIntelligence} lastUpdated={command.lastUpdated} onChanged={command.refresh} />
      )}

      <header className="absolute top-0 left-0 right-0 z-10 w-full h-[74px] bg-[#101923] border-b border-[#263746]">
        <div className="flex items-center justify-between h-full px-2 sm:px-6 lg:px-8 gap-2">
          {/* LEFT SECTION — BRAND IDENTITY */}
          <div className="flex items-center gap-4 flex-shrink-0">
            <button className="command-brand flex items-center gap-3 bg-transparent border-0 text-[#E6EDF3]" onClick={() => window.location.href = '/'}>
              <MapIcon className="w-6 h-6 text-[#26C6DA] flex-shrink-0" />
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="font-bold text-lg tracking-wide text-[#E6EDF3]">WATCHGRID</span>
                <span className="font-mono text-[10px] text-[#8B9BAA] uppercase tracking-wider">COMMAND ROOM</span>
              </div>
            </button>
            <span className={`hidden xl:inline-flex font-mono text-[10px] px-2 py-1 rounded border ${
              command.streamConnected ? 'text-[#42B883] border-[#42B883]/40' : command.error ? 'text-[#E05252] border-[#E05252]/40' : 'text-[#F0B44C] border-[#F0B44C]/40'
            }`}>
              {command.error ? 'SNAPSHOT ERROR' : command.streamConnected ? 'LIVE EVENTS' : command.streamError ? 'RECONNECTING' : 'CONNECTING'}
            </span>
          </div>

          {/* CENTER SECTION — NAVIGATION */}
          <nav className="flex items-center justify-center gap-0 sm:gap-3 lg:gap-8 flex-1 overflow-x-auto" aria-label="Main navigation">
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs uppercase transition-colors whitespace-nowrap ${
                view === 'assets'
                  ? 'bg-[#F0B44C] text-[#080D14] shadow-[0_0_8px_rgba(240,180,76,0.35)]'
                  : 'bg-transparent text-[#8B9BAA] hover:bg-[#1A2530] hover:text-[#E6EDF3]'
              }`}
              onClick={() => handleViewChange('assets')}
              aria-current={view === 'assets' ? 'page' : undefined}
            >
              <Database className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>ASSETS</span>
            </button>
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs uppercase transition-colors whitespace-nowrap ${
                view === 'map'
                  ? 'bg-[#26C6DA] text-[#080D14] shadow-[0_0_8px_rgba(38,198,218,0.35)]'
                  : 'bg-transparent text-[#8B9BAA] hover:bg-[#1A2530] hover:text-[#E6EDF3]'
              }`}
              onClick={() => handleViewChange('map')}
              aria-current={view === 'map' ? 'page' : undefined}
            >
              <MapIcon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>MAP</span>
            </button>
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs uppercase transition-colors whitespace-nowrap ${
                view === 'incidents'
                  ? 'bg-[#E05252] text-white shadow-[0_0_8px_rgba(224,82,82,0.35)]'
                  : 'bg-transparent text-[#8B9BAA] hover:bg-[#1A2530] hover:text-[#E6EDF3]'
              }`}
              onClick={() => handleViewChange('incidents')}
              aria-current={view === 'incidents' ? 'page' : undefined}
            >
              <ShieldAlert className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>INCIDENTS</span>
            </button>
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs uppercase transition-colors whitespace-nowrap ${
                view === 'cases'
                  ? 'bg-[#E5A93B] text-[#080D14] shadow-[0_0_8px_rgba(229,169,59,0.35)]'
                  : 'bg-transparent text-[#8B9BAA] hover:bg-[#1A2530] hover:text-[#E6EDF3]'
              }`}
              onClick={() => handleViewChange('cases')}
              aria-current={view === 'cases' ? 'page' : undefined}
            >
              <FileText className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>CASES</span>
            </button>
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs uppercase transition-colors whitespace-nowrap ${
                view === 'phase5'
                  ? 'bg-[#26C6DA] text-[#080D14] shadow-[0_0_8px_rgba(38,198,218,0.35)]'
                  : 'bg-transparent text-[#8B9BAA] hover:bg-[#1A2530] hover:text-[#E6EDF3]'
              }`}
              onClick={() => handleViewChange('phase5')}
              aria-current={view === 'phase5' ? 'page' : undefined}
            >
              <Workflow className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>OPS</span>
            </button>
          </nav>

          {/* RIGHT SECTION — OPERATOR INFORMATION */}
          <div className="flex items-center gap-6 lg:gap-8 flex-shrink-0 justify-end">
            {/* Operator Group */}
            <div className="hidden md:flex flex-col items-end gap-1">
              <span className="font-mono text-[10px] text-[#8B9BAA] uppercase tracking-wider">OPERATOR</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-[#E6EDF3] font-medium">{user?.fullName || 'Operator'}</span>
                <button
                  className="flex items-center gap-1.5 p-1.5 rounded bg-[#1A2530] border border-[#263746] hover:bg-[#263746] transition-colors"
                  onClick={() => setShowDropdown(!showDropdown)}
                  aria-expanded={showDropdown}
                  aria-haspopup="true"
                >
                  <User className="w-4 h-4 text-[#26C6DA]" aria-hidden="true" />
                </button>
                {showDropdown && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-[#121E2A] border border-[#263746] rounded-lg overflow-hidden z-20 shadow-lg">
                    <div className="p-3 border-b border-[#263746]">
                      <p className="font-mono text-sm text-[#E6EDF3]">{user?.fullName}</p>
                      <p className="font-mono text-xs text-[#8B9BAA]">{user?.email}</p>
                      <p className="font-mono text-xs text-[#8B9BAA]">{memberships[0]?.legal_name}</p>
                    </div>
                    {canReviewOrganizations && <Link href="/admin" className="w-full flex items-center gap-2 px-3 py-2 font-mono text-xs text-[#26C6DA] hover:bg-[#1A2530]"><LayoutDashboard size={14} aria-hidden="true" /> ADMIN CONTROL PLANE</Link>}
                    {canReviewOrganizations && <Link href="/access-reviews" className="w-full flex items-center gap-2 px-3 py-2 font-mono text-xs text-[#26C6DA] hover:bg-[#1A2530]"><ShieldAlert size={14} aria-hidden="true" /> ACCESS REVIEWS</Link>}
                    <button
                      className="w-full flex items-center gap-2 px-3 py-2 text-left font-mono text-xs text-[#E05252] hover:bg-[#1A2530]"
                      onClick={handleLogout}
                    >
                      <LogOut size={14} aria-hidden="true" /> SIGN OUT
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Time & Date Group */}
            <div className="hidden lg:flex flex-col items-end gap-0.5">
              <OperationalClock showDate />
            </div>

            {/* Mobile Operator/Time Fallback */}
            <div className="hidden sm:flex lg:hidden flex-col items-end gap-1">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#26C6DA]" aria-hidden="true" />
                <span className="font-mono text-sm text-[#E6EDF3]">{user?.fullName || 'Operator'}</span>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <OperationalClock showDate />
              </div>
            </div>
          </div>
        </div>
      </header>
    </main>
  )
}


function IngestionHub({ sources, loading, error, onRefresh }: { sources: CommandSource[]; loading: boolean; error: string | null; onRefresh: () => void }) {
  const nodes = sources.map((source) => {
    const connector = source.connectors[0]
    const degraded = source.status === 'degraded' || Boolean(connector?.consecutiveFailures)
    const offline = !connector?.enabled
    return {
      id: source.id,
      region: 'GLOBAL',
      type: source.sourceType,
      feed: source.code,
      lastPing: connector?.lastSuccessAt ? new Date(connector.lastSuccessAt).toLocaleTimeString() : 'NEVER',
      status: offline ? 'offline' : degraded ? 'degraded' : 'nominal',
      latency: 0,
      throughput: 0,
      uptime: offline ? 0 : degraded ? 95 : 100,
      alerts: connector?.consecutiveFailures ?? 0,
      details: source,
    }
  })
  const [activeNode, setActiveNode] = useState<string>('')
  const selectedNode = nodes.find((node) => node.id === activeNode) ?? nodes[0]

  useEffect(() => {
    if (!activeNode && nodes[0]) setActiveNode(nodes[0].id)
  }, [activeNode, nodes])

  return (
    <section className="ingestion-view h-full flex flex-col bg-[#080D14] pt-[74px] overflow-y-auto">
      <div className="p-6 border-b border-[#263746] bg-[#121E2A]">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="font-mono text-xs text-[#26C6DA] uppercase tracking-wider mb-1">03 // SYSTEM DIAGNOSTICS</p>
            <h1 className="font-bold text-2xl text-[#E6EDF3]">Ingestion Hub &amp; Developer Terminal</h1>
             <p className="text-[#A8B8C8] mt-1">Monitor source intake, validate payload quality, and review contributor settlement.</p>
          </div>
           <div className="flex items-center gap-2">
              <span className="font-mono text-xs px-2 py-1 rounded bg-[#42B883]/30 text-[#42B883] border border-[#42B883]/30">LIVE SOURCE HEALTH</span>
              {error && <span className="font-mono text-xs px-2 py-1 rounded bg-[#E05252]/30 text-[#E05252] border border-[#E05252]/30">DEGRADED</span>}
           </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="font-mono text-xs text-[#8B9BAA]">WINDOW</span>
          <select defaultValue="24h" className="px-3 py-1.5 bg-[#080D14] border border-[#263746] rounded text-sm text-[#E6EDF3] focus:border-[#26C6DA] focus:outline-none">
            <option value="1h">Last Hour</option>
            <option value="6h">Last 6 Hours</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
          </select>
          <button onClick={onRefresh} className="px-3 py-1.5 bg-[#26C6DA] text-[#080D14] font-mono text-xs rounded hover:bg-[#26C6DA]/80 transition-colors">REFRESH</button>
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-[#080D14]">
        <div className="grid grid-cols-4 gap-4 p-6 border-b border-[#263746] bg-[#121E2A]">
          <MetricCard label="SOURCE AVAILABILITY" value={loading ? '—' : `${nodes.filter((node) => node.status === 'nominal').length}/${nodes.length}`} unit="healthy" trend="live" trendUp={true} status={error ? 'DEGRADED' : 'CURRENT'} statusColor={error ? 'var(--wg-danger)' : 'var(--wg-success)'} />
          <MetricCard label="ENABLED FEEDS" value={String(nodes.filter((node) => node.status !== 'offline').length)} unit="connectors" trend="catalog" trendUp={true} status="ACTIVE" statusColor="var(--wg-accent)" />
          <MetricCard label="DEGRADED FEEDS" value={String(nodes.filter((node) => node.status === 'degraded').length)} unit="sources" trend="failures" trendUp={false} status="REVIEW" statusColor="var(--wg-accent)" />
          <MetricCard label="OFFLINE FEEDS" value={String(nodes.filter((node) => node.status === 'offline').length)} unit="sources" trend="disabled" trendUp={false} status="VISIBLE" statusColor="var(--wg-danger)" />
        </div>

        <div className="flex-1 flex bg-[#080D14] min-h-0">
          <div className="w-96 flex-shrink-0 border-r border-[#263746] bg-[#121E2A] flex flex-col h-full">
            <div className="p-4 border-b border-[#263746] bg-[#1A2530] flex items-center justify-between">
              <h2 className="font-bold text-sm text-[#E6EDF3]">SOURCE NODE HEALTH</h2>
              <span className="font-mono text-xs text-[#8B9BAA]">NODE HEARTBEAT</span>
            </div>
            <div className="flex-1 overflow-y-auto overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#1A2530] text-left">
                    <th className="p-3 font-mono text-xs text-[#8B9BAA] uppercase">NODE ID</th>
                    <th className="p-3 font-mono text-xs text-[#8B9BAA] uppercase">FEED</th>
                    <th className="p-3 font-mono text-xs text-[#8B9BAA] uppercase">LATENCY</th>
                    <th className="p-3 font-mono text-xs text-[#8B9BAA] uppercase">THROUGHPUT</th>
                    <th className="p-3 font-mono text-xs text-[#8B9BAA] uppercase">UPTIME</th>
                    <th className="p-3 font-mono text-xs text-[#8B9BAA] uppercase">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {nodes.map(node => (
                    <tr key={node.id} className={`border-t border-[#263746] hover:bg-[#1A2530] cursor-pointer ${activeNode === node.id ? 'bg-[#1A2530]' : ''}`} onClick={() => setActiveNode(node.id)}>
                      <td className="p-3 font-mono text-[#E6EDF3]">{node.id}</td>
                      <td className="p-3 text-[#8B9BAA]">{node.feed}</td>
                      <td className="p-3 font-mono text-[#E6EDF3]">{node.latency > 0 ? `${node.latency}ms` : 'OFFLINE'}</td>
                      <td className="p-3 font-mono text-[#E6EDF3]">{node.throughput}/min</td>
                      <td className="p-3 font-mono text-[#E6EDF3]">{node.uptime}%</td>
                      <td className="p-3">
                         <span className={`font-mono text-xs px-2 py-1 rounded border ${
                           node.status === 'nominal' ? 'bg-[#42B883]/30 text-[#42B883] border-[#42B883]/30' :
                           node.status === 'degraded' ? 'bg-[#F0B44C]/30 text-[#F0B44C] border-[#F0B44C]/30' :
                           'bg-[#E05252]/30 text-[#E05252] border-[#E05252]/30'
                         }`}>
                          {node.status.toUpperCase()}
                        </span>
                        {node.alerts > 0 && <span className="ml-1 font-mono text-xs text-[#E05252]">({node.alerts})</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex-1 p-6 overflow-y-auto bg-[#080D14]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-sm text-[#E6EDF3]">PAYLOAD INSPECTOR</h2>
              <span className="font-mono text-xs text-[#8B9BAA]">{activeNode}</span>
            </div>
            <div className="bg-[#080D14] border border-[#263746] rounded p-4 font-mono text-xs text-[#A8B8C8] overflow-auto max-h-[60vh]">
              <pre>{selectedNode ? JSON.stringify({
                source_id: selectedNode.id,
                source_code: selectedNode.feed,
                source_type: selectedNode.type,
                operational_status: selectedNode.status,
                last_success_at: selectedNode.details.connectors[0]?.lastSuccessAt ?? null,
                last_error: selectedNode.details.connectors[0]?.lastError ?? null,
                consecutive_failures: selectedNode.alerts,
                next_run_at: selectedNode.details.connectors[0]?.nextRunAt ?? null,
                last_observation_at: selectedNode.details.lastObservationAt ?? null,
                freshness_sla: selectedNode.details.freshnessSla ?? null,
              }, null, 2) : JSON.stringify({ status: loading ? 'loading' : 'no_sources', error }, null, 2)}</pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function AssetWatchHub({ assets, watchAreas, loading, error: loadError, canManage, onCreateAsset, onUpdateAsset, onArchiveAsset, onCreateWatchArea, onUpdateWatchArea, onArchiveWatchArea }: {
  assets: CommandAsset[]
  watchAreas: CommandWatchArea[]
  loading: boolean
  error: string | null
  canManage: boolean
  onCreateAsset: (input: AssetMutation) => Promise<void>
  onUpdateAsset: (asset: CommandAsset, input: AssetMutation) => Promise<void>
  onArchiveAsset: (asset: CommandAsset, reason: string) => Promise<void>
  onCreateWatchArea: (input: WatchAreaMutation) => Promise<void>
  onUpdateWatchArea: (watchArea: CommandWatchArea, input: WatchAreaMutation) => Promise<void>
  onArchiveWatchArea: (watchArea: CommandWatchArea, reason: string) => Promise<void>
}) {
  const [kind, setKind] = useState<'asset' | 'watch'>('asset')
  const [name, setName] = useState('')
  const [latitude, setLatitude] = useState('-1.2921')
  const [longitude, setLongitude] = useState('36.8219')
  const [assetType, setAssetType] = useState('facility')
  const [criticality, setCriticality] = useState('high')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('command-room')
  const [minimumSeverity, setMinimumSeverity] = useState('medium')
  const [minimumConfidence, setMinimumConfidence] = useState('0.6')
  const [eventTypes, setEventTypes] = useState('security, hazard')
  const [radius, setRadius] = useState('0.02')
  const [editingAsset, setEditingAsset] = useState<CommandAsset | null>(null)
  const [editingWatchArea, setEditingWatchArea] = useState<CommandWatchArea | null>(null)
  const [pending, setPending] = useState<'asset' | 'watch' | null>(null)
  const [error, setError] = useState<string | null>(null)

  function resetForm(nextKind = kind) {
    setKind(nextKind)
    setName('')
    setDescription('')
    setAssetType('facility')
    setCriticality('high')
    setTags('command-room')
    setMinimumSeverity('medium')
    setMinimumConfidence('0.6')
    setEventTypes('security, hazard')
    setRadius('0.02')
    setEditingAsset(null)
    setEditingWatchArea(null)
    setError(null)
  }

  function geometryCenter(geometry: CommandAsset['geometry'] | CommandWatchArea['geometry']): [number, number] | null {
    if (!geometry) return null
    if (geometry.type === 'Point') return geometry.coordinates
    if (geometry.type === 'Polygon') {
      const ring = geometry.coordinates[0]
      if (!ring?.length) return null
      const points = ring.slice(0, -1)
      return [points.reduce((sum, point) => sum + point[0], 0) / points.length, points.reduce((sum, point) => sum + point[1], 0) / points.length]
    }
    return null
  }

  function editAsset(asset: CommandAsset) {
    resetForm('asset')
    setEditingAsset(asset)
    setName(asset.name)
    setDescription(asset.description ?? '')
    setAssetType(asset.assetType)
    setCriticality(asset.criticality)
    setTags(asset.tags.join(', '))
    const center = geometryCenter(asset.geometry)
    if (center) { setLongitude(String(center[0])); setLatitude(String(center[1])) }
  }

  function editWatchArea(area: CommandWatchArea) {
    resetForm('watch')
    setEditingWatchArea(area)
    setName(area.name)
    setMinimumSeverity(area.minimumSeverity)
    setMinimumConfidence(String(area.minimumConfidence))
    setEventTypes(area.eventTypes.join(', '))
    const center = geometryCenter(area.geometry)
    if (center) {
      setLongitude(String(center[0])); setLatitude(String(center[1]))
      if (area.geometry.type === 'Polygon') setRadius(String(Math.abs((area.geometry.coordinates[0]?.[0]?.[0] ?? center[0]) - center[0])))
    }
  }

  async function save() {
    if (!canManage) return setError('Your membership is read-only. Intelligence management permission is required.')
    if (name.trim().length < 2) return setError('Name must contain at least two characters.')
    setPending(kind)
    setError(null)
    try {
      const lat = Number(latitude)
      const lon = Number(longitude)
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) throw new Error('Coordinates must be valid WGS84 values')
      if (kind === 'asset') {
        const input: AssetMutation = {
          name: name.trim(), assetType, description: description.trim() || undefined, criticality,
          geometry: { type: 'Point', coordinates: [lon, lat] },
          tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean), isActive: true,
        }
        if (editingAsset) await onUpdateAsset(editingAsset, input)
        else await onCreateAsset(input)
      } else {
        const d = Number(radius)
        const confidence = Number(minimumConfidence)
        if (!Number.isFinite(d) || d <= 0 || d > 5) throw new Error('Watch-area radius must be greater than 0 and no more than 5 degrees')
        if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error('Minimum confidence must be between 0 and 1')
        const input: WatchAreaMutation = {
          name: name.trim(), minimumSeverity, minimumConfidence: confidence,
          eventTypes: eventTypes.split(',').map((event) => event.trim()).filter(Boolean), isActive: true,
          geometry: { type: 'Polygon', coordinates: [[[lon-d,lat-d],[lon+d,lat-d],[lon+d,lat+d],[lon-d,lat+d],[lon-d,lat-d]]] },
        }
        if (editingWatchArea) await onUpdateWatchArea(editingWatchArea, input)
        else await onCreateWatchArea(input)
      }
      resetForm(kind)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save operational record')
    } finally {
      setPending(null)
    }
  }

  async function archive(record: CommandAsset | CommandWatchArea, recordKind: 'asset' | 'watch') {
    const reason = window.prompt(`Record the reason for archiving ${record.name}:`)
    if (!reason || reason.trim().length < 3) return
    setPending(recordKind)
    setError(null)
    try {
      if (recordKind === 'asset') await onArchiveAsset(record as CommandAsset, reason.trim())
      else await onArchiveWatchArea(record as CommandWatchArea, reason.trim())
      resetForm(recordKind)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to archive operational record')
    } finally {
      setPending(null)
    }
  }

  return (
    <section className="h-full overflow-y-auto bg-[#080D14] pt-[74px] text-[#E6EDF3]">
      <div className="max-w-7xl mx-auto p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div><p className="font-mono text-xs text-[#26C6DA]">TENANT OPERATIONAL CONTEXT</p><h1 className="text-2xl font-bold">Assets & Watch Areas</h1><p className="mt-2 text-sm text-[#8B9BAA]">Versioned tenant records are rendered on the live map and retained in the audit ledger.</p></div>
          <div className="text-right"><div className="font-mono text-xs text-[#8B9BAA]">{assets.length} ASSETS / {watchAreas.length} WATCH AREAS</div><span className={`mt-2 inline-flex border px-2 py-1 font-mono text-[9px] ${canManage ? 'border-[#42B883] text-[#42B883]' : 'border-[#F0B44C] text-[#F0B44C]'}`}>{canManage ? 'MANAGEMENT ENABLED' : 'READ ONLY'}</span></div>
        </div>
        {loadError && <div className="mb-5 border border-[#E05252] bg-[#E05252]/10 p-3 text-sm text-[#E05252]">Unable to load operational context: {loadError}</div>}
        <div className="grid lg:grid-cols-[360px_1fr] gap-6">
          <div className="bg-[#121E2A] border border-[#263746] rounded p-5 h-fit">
            <div className="grid grid-cols-2 border border-[#263746] mb-5"><button onClick={() => resetForm('asset')} className={`py-2 font-mono text-xs ${kind === 'asset' ? 'bg-[#F0B44C] text-[#080D14]' : 'text-[#8B9BAA]'}`}>ASSET</button><button onClick={() => resetForm('watch')} className={`py-2 font-mono text-xs ${kind === 'watch' ? 'bg-[#26C6DA] text-[#080D14]' : 'text-[#8B9BAA]'}`}>WATCH AREA</button></div>
            <div className="flex items-center justify-between mb-4"><h2 className="font-mono text-sm text-[#F0B44C]">{editingAsset || editingWatchArea ? 'EDIT OPERATIONAL CONTEXT' : 'REGISTER OPERATIONAL CONTEXT'}</h2>{(editingAsset || editingWatchArea) && <button onClick={() => resetForm(kind)} className="text-[#8B9BAA]" aria-label="Cancel editing"><X size={16} /></button>}</div>
            <label className="block text-xs text-[#8B9BAA] mb-1">NAME</label>
            <input value={name} onChange={(event) => setName(event.target.value)} className="w-full mb-3 px-3 py-2 bg-[#080D14] border border-[#263746] rounded" placeholder="Facility or watch-area name" />
            {kind === 'asset' ? <><div className="grid grid-cols-2 gap-3 mb-3"><div><label className="block text-xs text-[#8B9BAA] mb-1">ASSET TYPE</label><select value={assetType} onChange={(event) => setAssetType(event.target.value)} className="w-full px-3 py-2 bg-[#080D14] border border-[#263746] text-sm"><option value="facility">Facility</option><option value="person">Person</option><option value="fleet">Fleet</option><option value="route">Route</option><option value="device">Device</option><option value="network">Network</option><option value="supplier">Supplier</option><option value="service">Service</option><option value="cyber_asset">Cyber asset</option><option value="other">Other</option></select></div><div><label className="block text-xs text-[#8B9BAA] mb-1">CRITICALITY</label><select value={criticality} onChange={(event) => setCriticality(event.target.value)} className="w-full px-3 py-2 bg-[#080D14] border border-[#263746] text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div></div><label className="block text-xs text-[#8B9BAA] mb-1">DESCRIPTION</label><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className="w-full mb-3 px-3 py-2 bg-[#080D14] border border-[#263746] text-sm" /><label className="block text-xs text-[#8B9BAA] mb-1">TAGS (COMMA SEPARATED)</label><input value={tags} onChange={(event) => setTags(event.target.value)} className="w-full mb-3 px-3 py-2 bg-[#080D14] border border-[#263746] text-sm" /></> : <><div className="grid grid-cols-2 gap-3 mb-3"><div><label className="block text-xs text-[#8B9BAA] mb-1">MIN SEVERITY</label><select value={minimumSeverity} onChange={(event) => setMinimumSeverity(event.target.value)} className="w-full px-3 py-2 bg-[#080D14] border border-[#263746] text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div><div><label className="block text-xs text-[#8B9BAA] mb-1">MIN CONFIDENCE</label><input type="number" min="0" max="1" step="0.05" value={minimumConfidence} onChange={(event) => setMinimumConfidence(event.target.value)} className="w-full px-3 py-2 bg-[#080D14] border border-[#263746] font-mono text-sm" /></div></div><label className="block text-xs text-[#8B9BAA] mb-1">EVENT TYPES</label><input value={eventTypes} onChange={(event) => setEventTypes(event.target.value)} className="w-full mb-3 px-3 py-2 bg-[#080D14] border border-[#263746] text-sm" /><label className="block text-xs text-[#8B9BAA] mb-1">RADIUS (DEGREES)</label><input type="number" min="0.001" max="5" step="0.001" value={radius} onChange={(event) => setRadius(event.target.value)} className="w-full mb-3 px-3 py-2 bg-[#080D14] border border-[#263746] font-mono text-sm" /></>}
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs text-[#8B9BAA] mb-1">LATITUDE</label><input value={latitude} onChange={(event) => setLatitude(event.target.value)} className="w-full px-3 py-2 bg-[#080D14] border border-[#263746] rounded font-mono" /></div>
              <div><label className="block text-xs text-[#8B9BAA] mb-1">LONGITUDE</label><input value={longitude} onChange={(event) => setLongitude(event.target.value)} className="w-full px-3 py-2 bg-[#080D14] border border-[#263746] rounded font-mono" /></div>
            </div>
            {error && <p className="text-xs text-[#E05252] mt-3">{error}</p>}
            <button disabled={Boolean(pending) || !canManage} onClick={() => void save()} className={`mt-4 w-full px-3 py-2.5 disabled:opacity-40 text-[#080D14] font-mono text-xs flex items-center justify-center gap-2 ${kind === 'asset' ? 'bg-[#F0B44C]' : 'bg-[#26C6DA]'}`}><Save size={14} />{pending ? 'SAVING' : editingAsset || editingWatchArea ? 'SAVE VERSIONED CHANGES' : kind === 'asset' ? 'ADD ASSET' : 'ADD WATCH AREA'}</button>
          </div>
          <div className="grid xl:grid-cols-2 gap-6">
            <div className="bg-[#121E2A] border border-[#263746] rounded overflow-hidden"><h2 className="p-4 border-b border-[#263746] font-mono text-sm">PROTECTED ASSETS</h2>{loading ? <p className="p-6 text-sm text-[#8B9BAA]">Loading tenant assets...</p> : assets.length === 0 ? <p className="p-6 text-sm text-[#8B9BAA]">No active tenant assets registered.</p> : assets.map((asset) => <div key={asset.id} className="p-4 border-b border-[#263746]/60"><div className="flex justify-between gap-3"><div><p className="font-semibold">{asset.name}</p><p className="font-mono text-xs text-[#8B9BAA]">{asset.assetType.toUpperCase()} / VERSION {asset.version}</p></div><span className="font-mono text-xs text-[#F0B44C]">{asset.criticality.toUpperCase()}</span></div>{asset.description && <p className="mt-2 text-xs text-[#A8B8C8]">{asset.description}</p>}<div className="mt-3 flex justify-end gap-2"><button disabled={!canManage} onClick={() => editAsset(asset)} className="border border-[#263746] px-2 py-1 text-[#26C6DA] disabled:opacity-30" aria-label={`Edit ${asset.name}`}><Pencil size={13} /></button><button disabled={!canManage} onClick={() => void archive(asset, 'asset')} className="border border-[#263746] px-2 py-1 text-[#E05252] disabled:opacity-30" aria-label={`Archive ${asset.name}`}><Archive size={13} /></button></div></div>)}</div>
            <div className="bg-[#121E2A] border border-[#263746] rounded overflow-hidden"><h2 className="p-4 border-b border-[#263746] font-mono text-sm">WATCH AREAS</h2>{loading ? <p className="p-6 text-sm text-[#8B9BAA]">Loading watch areas...</p> : watchAreas.length === 0 ? <p className="p-6 text-sm text-[#8B9BAA]">No active tenant watch areas registered.</p> : watchAreas.map((area) => <div key={area.id} className="p-4 border-b border-[#263746]/60"><div className="flex justify-between gap-3"><div><p className="font-semibold">{area.name}</p><p className="font-mono text-xs text-[#8B9BAA]">MIN CONFIDENCE {Math.round(area.minimumConfidence * 100)}% / V{area.version}</p></div><span className="font-mono text-xs text-[#26C6DA]">{area.minimumSeverity.toUpperCase()}</span></div><p className="mt-2 text-xs text-[#A8B8C8]">{area.eventTypes.join(', ') || 'All event types'}</p><div className="mt-3 flex justify-end gap-2"><button disabled={!canManage} onClick={() => editWatchArea(area)} className="border border-[#263746] px-2 py-1 text-[#26C6DA] disabled:opacity-30" aria-label={`Edit ${area.name}`}><Pencil size={13} /></button><button disabled={!canManage} onClick={() => void archive(area, 'watch')} className="border border-[#263746] px-2 py-1 text-[#E05252] disabled:opacity-30" aria-label={`Archive ${area.name}`}><Archive size={13} /></button></div></div>)}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

function MetricCard({ label, value, unit, trend, trendUp, status, statusColor }: any) {
  return (
    <div className="bg-[#080D14] border border-[#263746] rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-[10px] text-[#8B9BAA] uppercase">{label}</span>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded" style={{ backgroundColor: `color-mix(in srgb, ${statusColor} 12%, transparent)`, color: statusColor }}>
          {status}
        </span>
      </div>
      <div className="mb-3">
        <span className="font-bold text-3xl text-[#E6EDF3]">{value}</span>
        <span className="font-mono text-sm text-[#8B9BAA] ml-2">{unit}</span>
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#A8B8C8]">12 / 12 nodes responding</span>
        <span className="font-mono" style={{ color: trendUp ? 'var(--wg-success)' : 'var(--wg-accent)' }}>
          {trendUp ? '▲' : '▼'} {trend}
        </span>
      </div>
    </div>
  )
}
