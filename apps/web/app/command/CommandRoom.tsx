'use client'

import { useState } from 'react'
import { ArrowRight, Check, Crosshair, Layers3, Map as MapIcon, Radio, ShieldAlert, TerminalSquare } from 'lucide-react'
import { INCIDENTS, SEVERITY_COLORS } from '@/data/incidents'
import { ALERT_ZONES, ZONE_STATUS_LABELS } from '@/data/alertZones'
import { INFRASTRUCTURE_NODES, NODE_STATUS_COLORS } from '@/data/infrastructureNodes'
import { NETWORK_ROUTES, ROUTE_STATUS_COLORS } from '@/data/networkRoutes'
import { CITIES } from '@/data/cities'
import { useMapLayers, useMapSelection, useMapData } from '@/hooks/useMapLayers'

type View = 'landing' | 'map' | 'incidents' | 'ingestion'
type Role = 'private' | 'public'

const feeds = ['Hyper-Local Risk Feeds', 'OSINT Synthesis Matrix', 'Contributor Clearinghouse']
const incidents = [
  { id: 'INC-2026-8942', location: 'Gilgil / Northern Corridor', severity: 'CRITICAL', note: 'Asset vector warning logged near logistics corridor.', color: 'critical', source: 'OSINT_PIPELINE_ALPHA', confidence: 82, status: 'PENDING VALIDATION', timestamp: '24 OCT 2026 / 06:14 EAT' },
  { id: 'INC-2026-8918', location: 'Mombasa / Port Zone', severity: 'WARNING', note: 'Perimeter event requires review of source confidence.', color: 'warning', source: 'CONTRIBUTOR_CLEARINGHOUSE', confidence: 54, status: 'CONFIRMED', timestamp: '23 OCT 2026 / 22:41 EAT' },
  { id: 'INC-2026-8871', location: 'Kampala / Eastern Link', severity: 'ROUTINE', note: 'Scheduled infrastructure observation remains open.', color: 'routine', source: 'TELEMETRY_GRID_UG', confidence: 92, status: 'ARCHIVED', timestamp: '22 OCT 2026 / 14:22 EAT' },
]

export function CommandRoom({ view, setView, layer, setLayer, activeIncident, setActiveIncident }: { view: View; setView: (v: View) => void; layer: string; setLayer: (v: string) => void; activeIncident: typeof incidents[number]; setActiveIncident: (v: typeof incidents[number]) => void }) {
  return <main className="command-shell"><header className="command-header"><button className="command-brand" onClick={() => setView('landing')}>WATCHGRID <span>COMMAND ROOM</span></button><nav><button className={view === 'map' ? 'active' : ''} onClick={() => setView('map')}><MapIcon /> 01 // Geospatial Map</button><button className={view === 'incidents' ? 'active' : ''} onClick={() => setView('incidents')}><ShieldAlert /> 02 // Incident Registry</button><button className={view === 'ingestion' ? 'active' : ''} onClick={() => setView('ingestion')}><TerminalSquare /> 03 // Ingestion Hub</button></nav><span className="command-clock">24 OCT 2026 / 14:32 EAT</span></header>{view === 'map' ? <MapView layer={layer} setLayer={setLayer} /> : view === 'incidents' ? <IncidentView active={activeIncident} setActive={setActiveIncident} /> : <IngestionView />}</main>
}

function MapView({ layer, setLayer }: { layer: string; setLayer: (v: string) => void }) {
  return (
    <section className="map-view">
      <div className="map-grid" />
      <div className="map-lines">
        <span className="route r1" />
        <span className="route r2" />
        <span className="route r3" />
        <span className="node n1">NBO HQ</span>
        <span className="node n2">KISUMU</span>
        <span className="node n3">MOMBASA</span>
      </div>
      <div className="map-label">EAST AFRICAN COORDINATION THEATER<br /><small>SIMULATED VECTOR / NO LIVE TRACKING</small></div>
      <div className="map-controls">
        <span className="panel-kicker">MAP LAYER CONFIGURATION</span>
        {['Satellite', 'Tactical Overlays', 'Infrastructure Grid'].map(x => (
          <button key={x} className={layer === x ? 'active' : ''} onClick={() => setLayer(x)}>
            <Layers3 /> {x}
          </button>
        ))}
      </div>
      <aside className="map-context">
        <p className="panel-kicker">THEATER CONTEXT / SAMPLE</p>
        <h2>East Africa coordination view</h2>
        <p>Representative coverage connects Nairobi, the Northern Corridor, and coastal logistics routes for review-only planning.</p>
        <div className="map-stats">
          <span><b>03</b> Active vectors</span>
          <span><b>04</b> Node markers</span>
          <span><b>14:32</b> Last sample EAT</span>
        </div>
        <div className="map-legend">
          <span><i className="legend-route" /> Coordination route</span>
          <span><i className="legend-node" /> Review node</span>
        </div>
      </aside>
      <div className="map-status">
        <span><Radio /> COVERAGE STATUS</span>
        <strong>QUALIFIED PREVIEW</strong>
        <small>Feed availability & coordinates require access review.</small>
      </div>
      <div className="crosshair">
        <Crosshair />
        <span>NAIROBI HQ NODE // TARGET SECTOR SAFE</span>
        <small>01°17&apos;S / 36°49&apos;E · {layer.toUpperCase()}</small>
      </div>
      <div className="critical-brief">
        <strong>[3 CRITICAL ALERTS ACTIVE]</strong>
        <span>Northern Corridor Asset Vector — Logged Security Warning near Gilgil</span>
      </div>
    </section>
  )
}

function IncidentView({ active, setActive }: { active: typeof incidents[number]; setActive: (v: typeof incidents[number]) => void }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL')
  const filtered = incidents.filter(item => (filter === 'ALL' || item.severity === filter) && `${item.id} ${item.location} ${item.note}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <section className="incident-view">
      <aside className="incident-index">
        <div className="workspace-title">
          <p className="section-label">ACTIVE STRATEGIC LOG / 12 DEC 2026</p>
          <h1>Incident Registry</h1>
          <p className="registry-intro">Review-only event ledger for qualified security signals. No dispatch or live intelligence is represented.</p>
        </div>
        <div className="registry-metrics">
          <div><strong>{incidents.length}</strong><span>Open records</span></div>
          <div><strong>01</strong><span>Critical</span></div>
          <div><strong>0.78</strong><span>Max confidence</span></div>
        </div>
        <label className="registry-search">Search registry<input value={query} onChange={e => setQuery(e.target.value)} placeholder="ID, location, signal" /></label>
        <div className="registry-filters">
          {['ALL', 'CRITICAL', 'WARNING', 'ROUTINE'].map(x => (
            <button key={x} className={filter === x ? 'active' : ''} onClick={() => setFilter(x)}>
              {x}<span>{x === 'ALL' ? incidents.length : incidents.filter(item => item.severity === x).length}</span>
            </button>
          ))}
        </div>
        <div className="incident-list">
          {filtered.length ? filtered.map(item => (
            <button key={item.id} className={`incident-card ${item.color} ${active.id === item.id ? 'selected' : ''}`} onClick={() => setActive(item)}>
              <span>{item.severity}</span>
              <strong>{item.id}</strong>
              <small>{item.location}</small>
              <em>{item.note}</em>
            </button>
          )) : (
            <div className="registry-empty">No records match this query.<button onClick={() => { setQuery(''); setFilter('ALL') }}>Clear filters</button></div>
          )}
        </div>
      </aside>
      <article className="dossier">
        <div className="dossier-toolbar">
          <span>RECORD {filtered.findIndex(item => item.id === active.id) + 1} / {incidents.length}</span>
          <span>ACCESS: REVIEW ONLY</span>
        </div>
        <div className="dossier-head">
          <div>
            <p className="section-label">SECURITY CLASSIFICATION: RESTRICTED / SAMPLE RECORD</p>
            <h1>{active.id}</h1>
            <p>{active.location} / East Africa coordination theater</p>
          </div>
          <span className={`severity ${active.color}`}>{active.severity}</span>
        </div>
        <div className="dossier-section"><p className="section-label">INCIDENT NARRATIVE</p><p>{active.note}</p></div>
        <div className="dossier-section"><p className="section-label">SOURCE & CONFIDENCE</p><p>Source: {active.source} · Confidence: {active.confidence}% · Status: {active.status}</p></div>
        <div className="dossier-section"><p className="section-label">TIMESTAMP</p><p>{active.timestamp}</p></div>
      </article>
    </section>
  )
}

function IngestionView() {
  const rows = ['NOD-KE-041', 'NOD-UG-018', 'NOD-KE-027', 'NOD-TZ-011']
  const [activeNode, setActiveNode] = useState('NOD-KE-041')
  return (
    <section className="ingestion-view">
      <div className="ingestion-head">
        <div className="workspace-title">
          <p className="section-label">03 // SYSTEM DIAGNOSTICS / INGESTION CONTROL</p>
          <h1>Ingestion Hub &amp; Developer Terminal</h1>
          <p>Monitor representative source intake, validate payload quality, and review contributor settlement without implying a live connection.</p>
        </div>
        <div className="hub-state"><i /> SIMULATED ENVIRONMENT<strong>REVIEW-ONLY</strong></div>
      </div>
      <div className="hub-toolbar">
        <span>WINDOW / 24 HOURS</span>
        <button className="active">ALL CHANNELS</button>
        <button>OSINT</button>
        <button>TELEMETRY</button>
        <button>CONTRIBUTORS</button>
        <span className="toolbar-time">LAST SAMPLE / 14:32:08 EAT</span>
      </div>
      <div className="metric-grid">
        <div className="metric">
          <span>API INGESTION PULSE</span>
          <strong>98.4% <small>nominal</small></strong>
          <small>Representative uptime / 24h window</small>
          <div className="bars">{[4,7,5,8,6,9,7,8,10,8,9,11].map((h, i) => <i key={i} style={{ height: `${h * 5}px` }} />)}</div>
          <b className="metric-foot">12 / 12 nodes responding in sample</b>
        </div>
        <div className="metric">
          <span>FEED VOLUME BREAKDOWN</span>
          <strong>12,840 <small>events</small></strong>
          <small>OSINT 62% · Telemetry 24% · Contributors 14%</small>
          <div className="volume-bar"><i /><b /><em /></div>
          <b className="metric-foot">+4.8% against prior sample window</b>
        </div>
        <div className="metric">
          <span>VALIDATION QUEUE</span>
          <strong>04 <small>records</small></strong>
          <small>Three reviewed · one awaiting source confirmation</small>
          <div className="queue-state"><i /><i /><i /><i className="pending" /></div>
          <b className="metric-foot">No credential or feed access issued</b>
        </div>
      </div>
      <div className="hub-columns">
        <div className="node-panel">
          <div className="table-title"><h2>Source node health</h2><span>NODE HEARTBEAT / SAMPLE</span></div>
          <table>
            <thead><tr><th>NODE ID</th><th>FEED</th><th>LATENCY</th><th>THROUGHPUT</th><th>UPTIME</th><th>STATUS</th></tr></thead>
            <tbody>{rows.map(id => (
              <tr key={id} className={activeNode === id ? 'active' : ''} onClick={() => setActiveNode(id)}>
                <td>{id}</td><td>Displayed Feed</td><td>42ms</td><td>1,240/min</td><td>99.8%</td><td><span className="status-ok">OPERATIONAL</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="payload-panel">
          <div className="table-title"><h2>Payload inspector</h2><span>{activeNode}</span></div>
          <pre>{`{ "node": "${activeNode}", "status": "nominal", "latency": 42, "throughput": 1240 }`}</pre>
        </div>
      </div>
    </section>
  )
}
