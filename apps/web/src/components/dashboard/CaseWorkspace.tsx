'use client'

import { useEffect, useState } from 'react'
import { apiRequest } from '@/lib/api'
import { buildReportHtml, type CaseReport } from '@/lib/reportBuilder'

interface CaseItem {
  id: string; title: string; summary?: string; status: string; severity: string
  version: number; metadata: Record<string, unknown>
  incidentIds: string[]; slaDueAt?: string | null; slaBreached?: boolean
  createdAt: string; updatedAt: string
}

interface CaseEvent {
  id: string; caseId: string; eventType: string; description: string
  occurredAt: string
}

interface CaseTemplate {
  id: string; name: string; description: string; category: string
  defaultSeverity: string; slaHours: number; checklist: string[]; isSystem: boolean
}

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-slate-500/20 text-slate-300',
  investigating: 'bg-purple-500/20 text-purple-300',
  contained: 'bg-orange-500/20 text-orange-300',
  monitoring: 'bg-cyan-500/20 text-cyan-300',
  resolved: 'bg-green-500/20 text-green-300',
  closed: 'bg-slate-600/20 text-slate-400',
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'text-red-400', high: 'text-amber-400', medium: 'text-blue-400', low: 'text-green-400',
}

export function CaseWorkspace({ organizationId, accessToken, canManage, onChanged }: {
  organizationId: string; accessToken: string; canManage: boolean; onChanged: () => void
}) {
  const [cases, setCases] = useState<CaseItem[]>([])
  const [templates, setTemplates] = useState<CaseTemplate[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<CaseItem | null>(null)
  const [events, setEvents] = useState<CaseEvent[]>([])
  const [report, setReport] = useState<CaseReport | null>(null)
  const [caseEvidence, setCaseEvidence] = useState<Array<{ id: string; file_id: string; fileName: string; mediaType: string; byteSize: number; scanStatus: string; classification: string; tags: string[] }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [showTemplate, setShowTemplate] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [createForm, setCreateForm] = useState({ title: '', summary: '', severity: 'medium' })
  const [templateForm, setTemplateForm] = useState({ templateId: '', title: '' })
  const [selectedIncidentIds, setSelectedIncidentIds] = useState<string[]>([])
  const [availableIncidents, setAvailableIncidents] = useState<Array<{ id: string; title: string; severity: string }>>([])
  const [noteText, setNoteText] = useState('')
  const [showNoteInput, setShowNoteInput] = useState(false)
  const [generatingReport, setGeneratingReport] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [viewingFile, setViewingFile] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)

  const field = 'w-full border border-slate-600 bg-slate-950 p-2 text-sm text-slate-100'
  const button = 'border border-slate-400 px-3 py-2 text-sm disabled:opacity-40'

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    apiRequest<{ cases: CaseItem[] }>(`/api/v1/cases?organizationId=${organizationId}&status=${filter}&limit=100`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setCases(data.cases ?? []) })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })

  return () => controller.abort()
  }, [organizationId, accessToken, filter, revision])

  useEffect(() => {
    const controller = new AbortController()
    apiRequest<{ templates: CaseTemplate[] }>(`/api/v1/cases/templates?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setTemplates(data.templates ?? []) })
      .catch(() => {})

  return () => controller.abort()
  }, [organizationId, accessToken])

  useEffect(() => {
    const controller = new AbortController()
    apiRequest<{ incidents: Array<{ id: string; title: string; severity: string }> }>(`/api/v1/intelligence/incidents?organizationId=${organizationId}&limit=100`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setAvailableIncidents(data.incidents ?? []) })
      .catch(() => {})

  return () => controller.abort()
  }, [organizationId, accessToken])

  useEffect(() => {
    if (!selected) { setDetail(null); setEvents([]); setReport(null); setCaseEvidence([]); return }
    const controller = new AbortController()
    apiRequest<{ case: CaseItem }>(`/api/v1/cases/${selected}?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setDetail(data.case) })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message) })
    apiRequest<{ events: CaseEvent[] }>(`/api/v1/cases/${selected}/events?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setEvents(data.events ?? []) })
      .catch(() => {})
    apiRequest<{ report: CaseReport }>(`/api/v1/cases/${selected}/report?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setReport(data.report) })
      .catch(() => {})
    apiRequest<{ evidence: Array<{ id: string; file_id: string; fileName: string; mediaType: string; byteSize: number; scanStatus: string; classification: string; tags: string[] }> }>(`/api/v1/cases/${selected}/evidence?organizationId=${organizationId}`, { signal: controller.signal }, accessToken)
      .then((data) => { if (!controller.signal.aborted) setCaseEvidence(data.evidence ?? []) })
      .catch(() => {})

  return () => controller.abort()
  }, [selected, organizationId, accessToken, revision])

  async function createCase() {
    if (!canManage || pending || createForm.title.trim().length < 2) return
    setPending(true); setError(null)
    try {
      const newCase = await apiRequest<{ case: CaseItem }>('/api/v1/cases', { method: 'POST', body: JSON.stringify({ organizationId, title: createForm.title.trim(), summary: createForm.summary.trim() || undefined, severity: createForm.severity, metadata: {} }) }, accessToken)
      for (const incId of selectedIncidentIds) {
        await apiRequest(`/api/v1/cases/${newCase.case.id}/incidents`, { method: 'POST', body: JSON.stringify({ organizationId, incidentId: incId }) }, accessToken).catch(() => {})
      }
      setShowCreate(false)
      setCreateForm({ title: '', summary: '', severity: 'medium' })
      setSelectedIncidentIds([])
      setRevision((v) => v + 1)
      onChanged()
      setNotice('Case created successfully.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to create case') }
    finally { setPending(false) }
  }

  async function createFromTemplate() {
    if (!canManage || pending || !templateForm.templateId || !templateForm.title.trim()) return
    setPending(true); setError(null)
    try {
      await apiRequest('/api/v1/cases/from-template', { method: 'POST', body: JSON.stringify({ organizationId, templateId: templateForm.templateId, title: templateForm.title.trim(), incidentIds: selectedIncidentIds }) }, accessToken)
      setShowTemplate(false)
      setTemplateForm({ templateId: '', title: '' })
      setSelectedIncidentIds([])
      setRevision((v) => v + 1)
      onChanged()
      setNotice('Case created from template successfully.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to create case from template') }
    finally { setPending(false) }
  }

  async function updateCase(caseId: string, updates: Record<string, unknown>) {
    if (!canManage || pending) return
    const c = cases.find((x) => x.id === caseId)
    if (!c) return
    setPending(true); setError(null)
    try {
      await apiRequest(`/api/v1/cases/${caseId}`, { method: 'PATCH', body: JSON.stringify({ organizationId, version: c.version, ...updates }) }, accessToken)
      setRevision((v) => v + 1)
      onChanged()
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to update case') }
    finally { setPending(false) }
  }

  async function deleteCase(caseId: string) {
    if (!canManage || pending) return
    const c = cases.find((x) => x.id === caseId)
    if (!c) return
    setPending(true); setError(null)
    try {
      await apiRequest(`/api/v1/cases/${caseId}`, { method: 'DELETE', body: JSON.stringify({ organizationId, version: c.version }) }, accessToken)
      setSelected(null)
      setRevision((v) => v + 1)
      onChanged()
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to delete case') }
    finally { setPending(false) }
  }

  async function addCaseEvent(caseId: string, eventType: string, description: string) {
    if (!canManage || pending) return
    setPending(true); setError(null)
    try {
      await apiRequest(`/api/v1/cases/${caseId}/events`, { method: 'POST', body: JSON.stringify({ organizationId, eventType, description }) }, accessToken)
      setRevision((v) => v + 1)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to add event') }
    finally { setPending(false) }
  }

  async function viewFile(fileId: string) {
    setViewingFile(fileId)
    try {
      const result = await apiRequest<{ fileId: string; downloadUrl: string; expiresInSeconds: number }>(`/api/v1/evidence/${fileId}/download?organizationId=${organizationId}`, {}, accessToken)
      window.open(result.downloadUrl, '_blank')
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to get download URL') }
    finally { setViewingFile(null) }
  }

  const sevColor = (s: string) => SEVERITY_COLORS[s] ?? 'text-slate-400'
  const statusColor = (s: string) => STATUS_COLORS[s] ?? 'bg-slate-500/20 text-slate-300'

  const filteredCases = cases.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()) && (filter === 'all' || c.status === filter))

  return (
    <section className="h-full overflow-y-auto bg-[#102a45] pt-[90px] px-4 pb-8 text-slate-100">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Case Management</h1>
        <p className="mt-2 text-sm text-slate-300">
          {canManage
            ? 'Create, investigate, and resolve security cases. Link incidents, evidence, and track SLA deadlines.'
            : 'Read-only view of cases. Management requires intelligence:manage permission.'}
        </p>
      </div>

      <div className="mb-4 border border-slate-600 bg-slate-900/50 p-3">
        <button onClick={() => setShowHelp(!showHelp)} className="flex items-center gap-2 text-sm text-amber-300 hover:text-amber-200">
          <span>{showHelp ? '▾' : '▸'}</span> How to use Case Management
        </button>
        {showHelp && (
          <div className="mt-3 space-y-2 text-xs text-slate-400">
            <p><strong className="text-slate-200">Cases</strong> are investigations that group related incidents, evidence, and decisions into a single accountable record.</p>
            <p><strong className="text-slate-200">Templates</strong> provide pre-configured checklists for common scenarios (robbery, access breach, insider threat, fraud).</p>
            <p><strong className="text-slate-200">SLA</strong> — each case has a deadline based on severity. Critical: 8h, High: 24h, Medium: 48h, Low: 72h.</p>
            <p><strong className="text-slate-200">Evidence</strong> — upload files, classify them, and link to cases. All files are scanned for malware.</p>
            <p><strong className="text-slate-200">Report</strong> — generate a case summary with incidents, timeline, and evidence index. Print for court or professional use.</p>
          </div>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className={button} onClick={() => setShowCreate(!showCreate)}>{showCreate ? 'Cancel' : 'Create case'}</button>
        <button className={button} onClick={() => setShowTemplate(!showTemplate)}>{showTemplate ? 'Cancel' : 'From template'}</button>
        <button className={button} onClick={() => setRevision((v) => v + 1)}>Refresh</button>
        <span className="text-xs text-slate-400">{cases.length} cases / {filteredCases.length} matching</span>
      </div>

      {error && <p role="alert" className="mb-4 border border-red-400 p-3">{error}</p>}
      {notice && <p role="status" className="mb-4 text-green-300">{notice}</p>}

      {showCreate && (
        <div className="mb-5 border border-slate-600 bg-slate-900/50 p-4 space-y-3">
          <h2 className="font-bold">Create new case</h2>
          <label className="block">Title (required)<input className={field} value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} placeholder="Case title" /></label>
          <label className="block">Summary (optional)<textarea className={field} rows={2} value={createForm.summary} onChange={(e) => setCreateForm({ ...createForm, summary: e.target.value })} placeholder="Case summary" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">Severity
              <select className={field} value={createForm.severity} onChange={(e) => setCreateForm({ ...createForm, severity: e.target.value })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
              </select>
            </label>
          </div>
          {availableIncidents.length > 0 && (
            <div>
              <p className="text-xs text-slate-400 mb-1">Link incidents (optional):</p>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {availableIncidents.map((inc) => (
                  <label key={inc.id} className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={selectedIncidentIds.includes(inc.id)} onChange={(e) => {
                      if (e.target.checked) setSelectedIncidentIds([...selectedIncidentIds, inc.id])
                      else setSelectedIncidentIds(selectedIncidentIds.filter((id) => id !== inc.id))
                    }} />
                    {inc.title} ({inc.severity})
                  </label>
                ))}
              </div>
            </div>
          )}
          <button className={button} disabled={pending || createForm.title.trim().length < 2} onClick={() => void createCase()}>
            {pending ? 'Creating...' : 'Create case'}
          </button>
        </div>
      )}

      {showTemplate && (
        <div className="mb-5 border border-slate-600 bg-slate-900/50 p-4 space-y-3">
          <h2 className="font-bold">Create case from template</h2>
          <label className="block">Template
            <select className={field} value={templateForm.templateId} onChange={(e) => setTemplateForm({ ...templateForm, templateId: e.target.value })}>
              <option value="">Select a template</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.category}) — SLA: {t.slaHours}h</option>)}
            </select>
          </label>
          {templateForm.templateId && (
            <div className="text-xs text-slate-400">
              {templates.find((t) => t.id === templateForm.templateId)?.checklist?.map((item, i) => (
                <p key={i}>• {item}</p>
              ))}
            </div>
          )}
          <label className="block">Case title (required)<input className={field} value={templateForm.title} onChange={(e) => setTemplateForm({ ...templateForm, title: e.target.value })} placeholder="Case title" /></label>
          {availableIncidents.length > 0 && (
            <div>
              <p className="text-xs text-slate-400 mb-1">Link incidents (optional):</p>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {availableIncidents.map((inc) => (
                  <label key={inc.id} className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={selectedIncidentIds.includes(inc.id)} onChange={(e) => {
                      if (e.target.checked) setSelectedIncidentIds([...selectedIncidentIds, inc.id])
                      else setSelectedIncidentIds(selectedIncidentIds.filter((id) => id !== inc.id))
                    }} />
                    {inc.title} ({inc.severity})
                  </label>
                ))}
              </div>
            </div>
          )}
          <button className={button} disabled={pending || !templateForm.templateId || !templateForm.title.trim()} onClick={() => void createFromTemplate()}>
            {pending ? 'Creating...' : 'Create from template'}
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-2">
          <label className="block">Search cases<input className={`${field} my-2`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title or status" /></label>
          <label className="block">Status<select aria-label="Status" className={field} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All</option><option value="open">Open</option><option value="investigating">Investigating</option>
            <option value="contained">Contained</option><option value="monitoring">Monitoring</option>
            <option value="resolved">Resolved</option><option value="closed">Closed</option>
          </select></label>
          {loading && <p role="status" className="text-slate-400">Loading cases...</p>}
          {filteredCases.length === 0 && !loading && (
            <div className="border border-slate-600 p-6 text-center">
              <p className="text-slate-300">No cases found.</p>
              <p className="mt-2 text-xs text-slate-400">Create a case manually or from a template.</p>
            </div>
          )}
          {filteredCases.map((c) => (
            <button key={c.id} aria-pressed={c.id === selected} className={`mb-2 w-full border p-3 text-left transition-colors ${c.id === selected ? 'border-amber-400 bg-slate-800' : 'border-slate-600 hover:bg-slate-800/50'}`} onClick={() => setSelected(c.id)}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm truncate">{c.title}</strong>
                <span className={`text-[10px] px-2 py-0.5 border rounded ${sevColor(c.severity)}`}>{c.severity.toUpperCase()}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400 truncate">{c.id.slice(0, 12)}... / {c.incidentIds.length} incident(s)</p>
              <div className="mt-1 flex items-center gap-2">
                <span className={`text-[10px] px-2 py-0.5 rounded ${statusColor(c.status)}`}>{c.status.toUpperCase()}</span>
                {c.slaBreached && <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400">SLA BREACHED</span>}
                {c.slaDueAt && !c.slaBreached && <span className="text-[10px] text-slate-500">SLA: {new Date(c.slaDueAt).toLocaleString()}</span>}
              </div>
            </button>
          ))}
        </aside>
        <article className="min-w-0 border border-slate-600 p-5">
          {!selected && !loading && <div className="flex flex-col items-center justify-center min-h-[300px] text-center"><p className="text-slate-400">Select a case from the list to view its full details.</p><p className="mt-2 text-xs text-slate-500">Or create a new one or use a template.</p></div>}
          {detail && detail.id === selected && (
            <>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xl font-bold">{detail.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">ID: {detail.id} / Version {detail.version}</p>
                </div>
                <span className={`text-xs px-3 py-1 border rounded ${sevColor(detail.severity)}`}>{detail.severity.toUpperCase()}</span>
              </div>
              <div className="mb-4 flex flex-wrap gap-2">
                <span className={`text-xs px-2 py-1 rounded ${statusColor(detail.status)}`}>{detail.status.toUpperCase()}</span>
                {detail.slaDueAt && <span className={`text-xs px-2 py-1 rounded ${detail.slaBreached ? 'bg-red-500/20 text-red-400' : 'bg-slate-700 text-slate-400'}`}>SLA: {new Date(detail.slaDueAt).toLocaleString()}</span>}
              </div>
              {detail.summary && <p className="mb-4 whitespace-pre-wrap text-sm text-slate-300">{detail.summary}</p>}
              <div className="mb-4 flex flex-wrap gap-2">
                <button className={`${button} text-xs`} disabled={generatingReport} onClick={async () => {
                  setGeneratingReport(true); setReportError(null)
                  try {
                    const report = await apiRequest<{ report: CaseReport }>(`/api/v1/cases/${selected}/report?organizationId=${organizationId}`, {}, accessToken)
                    setReport(report.report)
                    // Auto-print the generated report without requiring a separate click
                    const printWindow = window.open('', '_blank')
                    if (printWindow) {
                      const reportHtml = buildReportHtml(report.report)
                      printWindow.document.write(reportHtml)
                      printWindow.document.close()
                      printWindow.focus()
                      printWindow.print()
                    }
                  } catch (e) { setReportError(e instanceof Error ? e.message : 'Failed to generate report') }
                  finally { setGeneratingReport(false) }
                }}>{generatingReport ? 'Generating...' : 'Generate report'}</button>
                <button className={`${button} text-xs`} onClick={() => setShowNoteInput(!showNoteInput)}>{showNoteInput ? 'Cancel note' : 'Add note'}</button>
                {showNoteInput && (
                  <div className="mb-3 space-y-2">
                    <textarea className={field} rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Enter your note..." />
                    <button className={button} disabled={pending || !noteText.trim()} onClick={async () => {
                      await addCaseEvent(selected!, 'note_added', noteText.trim())
                      setNoteText('')
                      setShowNoteInput(false)
                    }}>Save note</button>
                  </div>
                )}
                {detail.status !== 'closed' && (
                  <button className={`${button} text-xs`} onClick={() => void updateCase(selected, { status: 'closed', disposition: 'Resolved' })}>Close case</button>
                )}
                <button className={`${button} text-xs`} onClick={() => void deleteCase(selected)}>Delete case</button>
              </div>

              {reportError && <p className="text-xs text-red-400 mb-2">{reportError}</p>}
              {report && (
                <div className="mb-4 border border-slate-700 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold">Case report</h3>
                    <button className={`${button} text-xs`} onClick={() => {
                      const printWindow = window.open('', '_blank')
                      if (printWindow) {
                        const reportHtml = buildReportHtml(report)
                        printWindow.document.write(reportHtml)
                        printWindow.document.close()
                        printWindow.print()
                      }
                    }}>Print report</button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mb-3">
                    <span>Incidents: {report.summary.totalIncidents}</span>
                    <span>Events: {report.summary.totalEvents}</span>
                    <span>Evidence: {report.summary.totalEvidence}</span>
                    <span>Status: {report.summary.status}</span>
                  </div>
                  {report.incidents.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-bold text-slate-300 mb-1">Linked incidents:</p>
                      {report.incidents.map((inc) => <p key={inc.id} className="text-xs text-slate-400">• {inc.title} ({inc.severity}) — {inc.status}</p>)}
                    </div>
                  )}
                  {report.events.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-bold text-slate-300 mb-1">Timeline:</p>
                      {report.events.map((ev) => <p key={ev.id} className="text-xs text-slate-400">• {new Date(ev.occurredAt).toLocaleString()} — {ev.eventType}: {ev.description}</p>)}
                    </div>
                  )}
                  {report.evidence.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-slate-300 mb-1">Evidence:</p>
                      {report.evidence.map((ev) => <p key={ev.id} className="text-xs text-slate-400">• {ev.fileName} ({ev.mediaType}, {ev.byteSize} bytes) — {ev.scanStatus}</p>)}
                    </div>
                  )}
                </div>
              )}

              <div className="mb-4 border border-slate-700 p-4">
                <h3 className="font-bold mb-2">Upload evidence</h3>
                <p className="text-xs text-slate-400 mb-3">Upload a file and link it to this case. Files are scanned for malware before being accepted.</p>
                <input type="file" className="mb-3 text-sm" onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file || !selected) return
                  setUploading(true); setUploadError(null)
                  try {
                    // Compute SHA-256
                    const buffer = await file.arrayBuffer()
                    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
                    const hashArray = Array.from(new Uint8Array(hashBuffer))
                    const sha256 = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
                    // Convert file to base64 in chunks (avoids stack overflow for large files)
                    const uint8 = new Uint8Array(buffer)
                    let binary = ''
                    const chunkSize = 8192
                    for (let i = 0; i < uint8.length; i += chunkSize) {
                      binary += String.fromCharCode(...uint8.subarray(i, i + chunkSize))
                    }
                    const fileBase64 = btoa(binary)
                    // Upload via proxy (avoids CORS issues with object storage)
                    const proxyResult = await apiRequest<{ fileId: string; scanStatus: string; message: string }>('/api/v1/evidence/uploads/proxy', { method: 'POST', body: JSON.stringify({
                      organizationId, caseId: selected, fileName: file.name,
                      mediaType: file.type || 'application/octet-stream', byteSize: file.size, sha256,
                      classification: 'confidential', evidenceType: 'attachment',
                      fileData: fileBase64,
                    }) }, accessToken)
                    setNotice('Evidence uploaded and linked to case successfully.')
                    setRevision((v) => v + 1)
                  } catch (err) { setUploadError(err instanceof Error ? err.message : 'Upload failed') }
                  finally { setUploading(false); e.target.value = '' }
                }} disabled={uploading || !canManage} />
                {uploading && <p className="text-xs text-slate-400">Uploading and scanning...</p>}
                {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
              </div>

              {caseEvidence.length > 0 && (
                <div className="mb-4 border border-slate-700 p-4">
                  <h3 className="font-bold mb-2">Case evidence</h3>
                  <div className="space-y-2">
                    {caseEvidence.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between border border-slate-700 p-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{ev.fileName}</p>
                          <p className="text-xs text-slate-400">{ev.mediaType} / {ev.byteSize} bytes / {ev.scanStatus}</p>
                          {ev.tags && ev.tags.length > 0 && <p className="text-xs text-slate-400">Tags: {ev.tags.join(', ')}</p>}
                        </div>
                        <button className={`${button} text-xs`} disabled={viewingFile === ev.file_id} onClick={() => void viewFile(ev.file_id)}>
                          {viewingFile === ev.file_id ? 'Loading...' : 'View file'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <h3 className="font-bold mb-2">Linked incidents</h3>
              {!detail.incidentIds.length && <p className="text-sm text-slate-400 mb-4">No incidents linked to this case.</p>}
              {detail.incidentIds.map((incId) => <p key={incId} className="text-xs text-slate-400 mb-1">• {incId}</p>)}

              <h3 className="font-bold mt-5 mb-2">Case timeline</h3>
              {!events.length && <p className="text-sm text-slate-400 mb-4">No events recorded.</p>}
              {events.map((ev) => <div key={ev.id} className="my-2 border-l-2 border-blue-400 pl-3"><p className="whitespace-pre-wrap text-sm">{ev.description}</p><small className="text-slate-400">{ev.eventType} / {new Date(ev.occurredAt).toLocaleString()}</small></div>)}
            </>
          )}
        </article>
      </div>
    </section>
  )
}
