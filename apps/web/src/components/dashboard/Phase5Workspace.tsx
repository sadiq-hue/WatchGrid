'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '@/lib/api'
import { Bell, Plug, Workflow, RefreshCw, Plus, Trash2, CheckCircle2, XCircle, Send, Play, ShieldAlert } from 'lucide-react'

interface Phase5WorkspaceProps {
  organizationId: string
  accessToken: string | null
  canManage: boolean
}

interface NotificationTemplate { id: string; name: string; channel: string; subject: string | null; body: string; classification: string; createdAt: string }
interface NotificationDelivery { id: string; channel: string; recipient: string; subject: string | null; status: string; createdAt: string; acknowledgedAt: string | null }
interface Integration { id: string; name: string; integrationType: string; status: string; lastTestedAt: string | null; lastError: string | null }
interface Playbook { id: string; name: string; status: string; riskTier: number; version: number; createdAt: string; definition?: { steps?: { id: string; action: string; description?: string }[] }; stepUpAuthRequired: boolean }
interface Execution { id: string; actionType: string; target: string | null; status: string; createdAt: string; approvedBy: string | null; approvedAt: string | null; secondApprovedBy: string | null; secondApprovedAt: string | null; requiresSecondApproval: boolean; result: Record<string, unknown> | null; error: string | null }

type Tab = 'notifications' | 'integrations' | 'playbooks'

export function Phase5Workspace({ organizationId, accessToken, canManage }: Phase5WorkspaceProps) {
  const [tab, setTab] = useState<Tab>('notifications')

  return (
    <div className="h-full overflow-y-auto bg-[#102a45] pt-[90px] px-4 pb-8 space-y-4">
      <h2 className="text-lg font-bold text-[#E6EDF3] font-mono uppercase tracking-wide">Operations</h2>
      <div className="flex items-center gap-2 border-b border-slate-700 pb-2">
        <button onClick={() => setTab('notifications')} className={`flex items-center gap-1.5 px-4 py-2 rounded text-sm font-mono uppercase ${tab === 'notifications' ? 'bg-[#26C6DA] text-[#080D14]' : 'text-[#8B9BAA] hover:text-[#E6EDF3] hover:bg-[#1A2530]'}`}><Bell className="w-4 h-4" /> Notifications</button>
        <button onClick={() => setTab('integrations')} className={`flex items-center gap-1.5 px-4 py-2 rounded text-sm font-mono uppercase ${tab === 'integrations' ? 'bg-[#26C6DA] text-[#080D14]' : 'text-[#8B9BAA] hover:text-[#E6EDF3] hover:bg-[#1A2530]'}`}><Plug className="w-4 h-4" /> Integrations</button>
        <button onClick={() => setTab('playbooks')} className={`flex items-center gap-1.5 px-4 py-2 rounded text-sm font-mono uppercase ${tab === 'playbooks' ? 'bg-[#26C6DA] text-[#080D14]' : 'text-[#8B9BAA] hover:text-[#E6EDF3] hover:bg-[#1A2530]'}`}><Workflow className="w-4 h-4" /> Playbooks</button>
      </div>
      {tab === 'notifications' && <NotificationsTab organizationId={organizationId} accessToken={accessToken} canManage={canManage} />}
      {tab === 'integrations' && <IntegrationsTab organizationId={organizationId} accessToken={accessToken} canManage={canManage} />}
      {tab === 'playbooks' && <PlaybooksTab organizationId={organizationId} accessToken={accessToken} canManage={canManage} />}
    </div>
  )
}

function NotificationsTab({ organizationId, accessToken, canManage }: { organizationId: string; accessToken: string | null; canManage: boolean }) {
  const [templates, setTemplates] = useState<NotificationTemplate[]>([])
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ name: '', channel: 'email', subject: '', body: '', quietHoursStart: '', quietHoursEnd: '', timezone: 'UTC', fallbackChannel: '', escalationMinutes: '', rateLimitPerHour: '' })
  const [sendForm, setSendForm] = useState({ templateId: '', channel: 'email', recipient: '', subject: '', body: '' })

  const load = useCallback(async () => {
    if (!accessToken) return
    setLoading(true); setError(null)
    try {
      const [t, d] = await Promise.all([
        apiRequest<{ templates: NotificationTemplate[] }>(`/api/v1/notifications/templates?organizationId=${organizationId}`, {}, accessToken),
        apiRequest<{ deliveries: NotificationDelivery[] }>(`/api/v1/notifications/deliveries?organizationId=${organizationId}`, {}, accessToken),
      ])
      setTemplates(t.templates); setDeliveries(d.deliveries)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to load') }
    finally { setLoading(false) }
  }, [organizationId, accessToken])

  useEffect(() => { load() }, [load])

  async function createTemplate() {
    if (!accessToken || !canManage) return
    try {
      await apiRequest('/api/v1/notifications/templates', { method: 'POST', body: JSON.stringify({
        organizationId, name: form.name, channel: form.channel, subject: form.subject || undefined, body: form.body,
        quietHoursStart: form.quietHoursStart || undefined, quietHoursEnd: form.quietHoursEnd || undefined,
        timezone: form.timezone, fallbackChannel: form.fallbackChannel || undefined,
        escalationMinutes: form.escalationMinutes ? Number(form.escalationMinutes) : undefined,
        rateLimitPerHour: form.rateLimitPerHour ? Number(form.rateLimitPerHour) : undefined,
      }) }, accessToken)
      setForm({ name: '', channel: 'email', subject: '', body: '', quietHoursStart: '', quietHoursEnd: '', timezone: 'UTC', fallbackChannel: '', escalationMinutes: '', rateLimitPerHour: '' }); setShowCreate(false); load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Create failed') }
  }

  async function sendNotification() {
    if (!accessToken || !canManage) return
    try {
      await apiRequest('/api/v1/notifications/send', { method: 'POST', body: JSON.stringify({ organizationId, templateId: sendForm.templateId || undefined, channel: sendForm.channel, recipient: sendForm.recipient, subject: sendForm.subject || undefined, body: sendForm.body }) }, accessToken)
      setSendForm({ templateId: '', channel: 'email', recipient: '', subject: '', body: '' }); load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Send failed') }
  }

  async function acknowledge(id: string) {
    if (!accessToken || !canManage) return
    try { await apiRequest(`/api/v1/notifications/deliveries/${id}/acknowledge`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Ack failed') }
  }

  async function deleteTemplate(id: string) {
    if (!accessToken || !canManage) return
    if (!confirm('Delete this template?')) return
    try { await apiRequest(`/api/v1/notifications/templates/${id}`, { method: 'DELETE', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Delete failed') }
  }

  async function cancelDelivery(id: string) {
    if (!accessToken || !canManage) return
    try { await apiRequest(`/api/v1/notifications/deliveries/${id}/cancel`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Cancel failed') }
  }

  return (
    <div className="space-y-4">
      {error && <div className="text-red-400 text-xs">{error}</div>}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-mono uppercase text-[#E6EDF3]">Notification Templates</h3>
        {canManage && <button onClick={() => setShowCreate(!showCreate)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-[#1A2530] hover:bg-[#263746] text-[#E6EDF3]"><Plus className="w-3 h-3" /> New</button>}
      </div>
      {showCreate && (
        <div className="border border-slate-700 rounded p-3 space-y-2">
          <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Name" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          <select value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })} className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]">
            {['email','sms','webhook','teams','slack','pagerduty'].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="Subject" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          <textarea value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} placeholder="Body" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" rows={3} />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-[#8B9BAA]">Quiet Hours Start (HH:MM)</label>
              <input value={form.quietHoursStart} onChange={e => setForm({ ...form, quietHoursStart: e.target.value })} placeholder="22:00" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
            </div>
            <div>
              <label className="text-[10px] text-[#8B9BAA]">Quiet Hours End (HH:MM)</label>
              <input value={form.quietHoursEnd} onChange={e => setForm({ ...form, quietHoursEnd: e.target.value })} placeholder="06:00" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-[#8B9BAA]">Fallback Channel</label>
              <select value={form.fallbackChannel} onChange={e => setForm({ ...form, fallbackChannel: e.target.value })} className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]">
                <option value="">None</option>
                {['email','sms','webhook','teams','slack','pagerduty'].map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-[#8B9BAA]">Escalation (min)</label>
              <input value={form.escalationMinutes} onChange={e => setForm({ ...form, escalationMinutes: e.target.value })} placeholder="30" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
            </div>
          </div>
          <div>
            <label className="text-[10px] text-[#8B9BAA]">Rate Limit (per hour)</label>
            <input value={form.rateLimitPerHour} onChange={e => setForm({ ...form, rateLimitPerHour: e.target.value })} placeholder="100" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          </div>
          <div className="flex gap-2">
            <button onClick={createTemplate} className="text-xs px-3 py-1 rounded bg-[#26C6DA] text-[#080D14]">Create Template</button>
            <button onClick={() => setShowCreate(false)} className="text-xs px-3 py-1 rounded bg-[#1A2530] text-[#E6EDF3]">Cancel</button>
          </div>
        </div>
      )}
      <div className="space-y-1 max-h-40 overflow-y-auto">
        {templates.map(t => <div key={t.id} className="flex items-center justify-between border border-slate-700/50 rounded px-2 py-1.5 text-xs">
          <span className="text-[#E6EDF3]">{t.name}</span>
          <div className="flex items-center gap-2">
            <span className="text-[#8B9BAA] font-mono">{t.channel} · {t.classification}</span>
            {canManage && <button onClick={() => deleteTemplate(t.id)} className="text-red-400 hover:text-red-300"><Trash2 className="w-3 h-3" /></button>}
          </div>
        </div>)}
        {templates.length === 0 && <div className="text-xs text-[#8B9BAA] py-2 text-center">No templates yet. Click "New" to create a notification template.</div>}
      </div>

      <h3 className="text-sm font-mono uppercase text-[#E6EDF3] mt-4">Send Notification</h3>
      {canManage && (
        <div className="border border-slate-700 rounded p-3 space-y-2">
          <select value={sendForm.templateId} onChange={e => setSendForm({ ...sendForm, templateId: e.target.value })} className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]">
            <option value="">(no template)</option>
            {templates.map(t => <option key={t.id} value={t.id}>{t.name} ({t.channel})</option>)}
          </select>
          <select value={sendForm.channel} onChange={e => setSendForm({ ...sendForm, channel: e.target.value })} className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]">
            {['email','sms','webhook','teams','slack','pagerduty'].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <input value={sendForm.recipient} onChange={e => setSendForm({ ...sendForm, recipient: e.target.value })} placeholder="Recipient" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          <input value={sendForm.subject} onChange={e => setSendForm({ ...sendForm, subject: e.target.value })} placeholder="Subject" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          <textarea value={sendForm.body} onChange={e => setSendForm({ ...sendForm, body: e.target.value })} placeholder="Body" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" rows={2} />
          <button onClick={sendNotification} className="flex items-center gap-1 text-xs px-3 py-1 rounded bg-[#26C6DA] text-[#080D14]"><Send className="w-3 h-3" /> Send</button>
        </div>
      )}

      <div className="flex items-center justify-between mt-4">
        <h3 className="text-sm font-mono uppercase text-[#E6EDF3]">Deliveries</h3>
        <button onClick={load} disabled={loading} className="text-xs text-[#8B9BAA] hover:text-[#E6EDF3]"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>
      <div className="space-y-1 max-h-60 overflow-y-auto">
        {deliveries.map(d => (
          <div key={d.id} className="flex items-center justify-between border border-slate-700/50 rounded px-2 py-1.5 text-xs">
            <div className="flex-1 min-w-0">
              <span className="text-[#E6EDF3] truncate">{d.recipient}</span>
              <span className="text-[#8B9BAA] ml-2 font-mono">{d.channel}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`font-mono ${d.status === 'delivered' ? 'text-green-400' : d.status === 'failed' ? 'text-red-400' : d.status === 'cancelled' ? 'text-slate-500' : 'text-amber-400'}`}>{d.status}</span>
              {d.status === 'sent' && canManage && <button onClick={() => acknowledge(d.id)} className="text-green-400 hover:text-green-300" title="Acknowledge"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
              {(d.status === 'pending' || d.status === 'queued') && canManage && <button onClick={() => cancelDelivery(d.id)} className="text-red-400 hover:text-red-300" title="Cancel"><XCircle className="w-3.5 h-3.5" /></button>}
            </div>
          </div>
        ))}
        {deliveries.length === 0 && <div className="text-xs text-[#8B9BAA] py-2 text-center">No deliveries yet. Use "Send Notification" above to send one.</div>}
      </div>
    </div>
  )
}

function IntegrationsTab({ organizationId, accessToken, canManage }: { organizationId: string; accessToken: string | null; canManage: boolean }) {
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ name: '', integrationType: 'webhook_outbound', config: '{}' })

  const load = useCallback(async () => {
    if (!accessToken) return
    setLoading(true); setError(null)
    try {
      const r = await apiRequest<{ integrations: Integration[] }>(`/api/v1/integrations?organizationId=${organizationId}`, {}, accessToken)
      setIntegrations(r.integrations)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed') }
    finally { setLoading(false) }
  }, [organizationId, accessToken])

  useEffect(() => { load() }, [load])

  async function create() {
    if (!accessToken || !canManage) return
    try {
      let config = {}
      try { config = JSON.parse(form.config) } catch { /* ignore */ }
      await apiRequest('/api/v1/integrations', { method: 'POST', body: JSON.stringify({ organizationId, name: form.name, integrationType: form.integrationType, config }) }, accessToken)
      setForm({ name: '', integrationType: 'webhook_outbound', config: '{}' }); setShowCreate(false); load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Create failed') }
  }

  async function test(id: string) {
    if (!accessToken || !canManage) return
    try { await apiRequest(`/api/v1/integrations/${id}/test`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Test failed') }
  }

  async function rotate(id: string) {
    if (!accessToken || !canManage) return
    try { await apiRequest(`/api/v1/integrations/${id}/rotate-secret`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Rotate failed') }
  }

  return (
    <div className="space-y-4">
      {error && <div className="text-red-400 text-xs">{error}</div>}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-mono uppercase text-[#E6EDF3]">Integrations</h3>
        {canManage && <button onClick={() => setShowCreate(!showCreate)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-[#1A2530] hover:bg-[#263746] text-[#E6EDF3]"><Plus className="w-3 h-3" /> New</button>}
      </div>
      {showCreate && (
        <div className="border border-slate-700 rounded p-3 space-y-2">
          <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Name" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          <select value={form.integrationType} onChange={e => setForm({ ...form, integrationType: e.target.value })} className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]">
            {['webhook_outbound','sentinel','splunk','xsoar','servicenow','jira','email','sms','teams','slack','pagerduty','custom'].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <textarea value={form.config} onChange={e => setForm({ ...form, config: e.target.value })} placeholder='{"url":"..."}' className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3] font-mono" rows={3} />
          <button onClick={create} className="text-xs px-3 py-1 rounded bg-[#26C6DA] text-[#080D14]">Create</button>
        </div>
      )}
      <div className="space-y-1 max-h-80 overflow-y-auto">
        {integrations.map(i => (
          <div key={i.id} className="flex items-center justify-between border border-slate-700/50 rounded px-2 py-1.5 text-xs">
            <div className="flex-1 min-w-0">
              <span className="text-[#E6EDF3]">{i.name}</span>
              <span className="text-[#8B9BAA] ml-2 font-mono">{i.integrationType}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`font-mono ${i.status === 'active' ? 'text-green-400' : i.status === 'error' ? 'text-red-400' : 'text-amber-400'}`}>{i.status}</span>
              {canManage && <button onClick={() => test(i.id)} className="text-[#26C6DA] hover:text-[#E6EDF3]" title="Test"><Play className="w-3.5 h-3.5" /></button>}
              {canManage && <button onClick={() => rotate(i.id)} className="text-[#8B9BAA] hover:text-[#E6EDF3]" title="Rotate secret"><RefreshCw className="w-3.5 h-3.5" /></button>}
            </div>
          </div>
        ))}
        {integrations.length === 0 && <div className="text-xs text-[#8B9BAA] py-2 text-center">No integrations configured. Click "New" to add one (webhook, SIEM, ticketing system, etc.).</div>}
      </div>
    </div>
  )
}

function PlaybooksTab({ organizationId, accessToken, canManage }: { organizationId: string; accessToken: string | null; canManage: boolean }) {
  const [playbooks, setPlaybooks] = useState<Playbook[]>([])
  const [executions, setExecutions] = useState<Execution[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', riskTier: 0, stepUpAuthRequired: false })

  const load = useCallback(async () => {
    if (!accessToken) return
    setLoading(true); setError(null)
    try {
      const [p, e] = await Promise.all([
        apiRequest<{ playbooks: Playbook[] }>(`/api/v1/playbooks?organizationId=${organizationId}`, {}, accessToken),
        apiRequest<{ executions: Execution[] }>(`/api/v1/playbooks/executions?organizationId=${organizationId}`, {}, accessToken),
      ])
      setPlaybooks(p.playbooks); setExecutions(e.executions)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed') }
    finally { setLoading(false) }
  }, [organizationId, accessToken])

  useEffect(() => { load() }, [load])

  async function create() {
    if (!accessToken || !canManage) return
    try {
      await apiRequest('/api/v1/playbooks', { method: 'POST', body: JSON.stringify({ organizationId, name: form.name, description: form.description, definition: { steps: [{ id: 'step-1', action: 'notify', description: 'Send notification to team' }, { id: 'step-2', action: 'create_ticket', description: 'Create incident ticket' }] }, riskTier: form.riskTier, stepUpAuthRequired: form.stepUpAuthRequired }) }, accessToken)
      setForm({ name: '', description: '', riskTier: 0, stepUpAuthRequired: false }); setShowCreate(false); load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Create failed') }
  }

  async function publish(id: string) {
    if (!accessToken || !canManage) return
    try { await apiRequest(`/api/v1/playbooks/${id}/publish`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Publish failed') }
  }

  async function simulate(id: string) {
    if (!accessToken || !canManage) return
    try { const r = await apiRequest<{ simulation: { wouldExecute: boolean; message: string } }>(`/api/v1/playbooks/${id}/simulate`, { method: 'POST', body: JSON.stringify({ organizationId, dryRun: true }) }, accessToken); alert(r.simulation.message) }
    catch (e) { setError(e instanceof Error ? e.message : 'Simulate failed') }
  }

  async function execute(id: string) {
    if (!accessToken || !canManage) return
    const pb = playbooks.find(p => p.id === id)
    let stepUpToken: string | undefined
    if (pb?.stepUpAuthRequired) {
      const token = window.prompt('This playbook requires step-up authentication. Enter your MFA/token code:')
      if (!token) { setError('Execution cancelled: step-up token required'); return }
      stepUpToken = token
    }
    try { await apiRequest(`/api/v1/playbooks/${id}/execute`, { method: 'POST', body: JSON.stringify({ organizationId, target: 'manual', inputData: {}, stepUpToken }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Execute failed') }
  }

  async function approve(id: string) {
    if (!accessToken || !canManage) return
    try { await apiRequest(`/api/v1/playbooks/executions/${id}/approve`, { method: 'POST', body: JSON.stringify({ organizationId }) }, accessToken); load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Approve failed') }
  }

  return (
    <div className="space-y-4">
      {error && <div className="text-red-400 text-xs">{error}</div>}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-mono uppercase text-[#E6EDF3]">Playbooks</h3>
        {canManage && <button onClick={() => setShowCreate(!showCreate)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-[#1A2530] hover:bg-[#263746] text-[#E6EDF3]"><Plus className="w-3 h-3" /> New</button>}
      </div>
      {showCreate && (
        <div className="border border-slate-700 rounded p-3 space-y-2">
          <div>
            <label className="text-[10px] text-[#8B9BAA] uppercase font-mono">Playbook Name</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Isolate Compromised Host" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" />
          </div>
          <div>
            <label className="text-[10px] text-[#8B9BAA] uppercase font-mono">Description (what this playbook does)</label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe the trigger, actions, and expected outcome in plain language" className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]" rows={2} />
          </div>
          <div>
            <label className="text-[10px] text-[#8B9BAA] uppercase font-mono">Risk Tier (determines approval requirements)</label>
            <select value={form.riskTier} onChange={e => setForm({ ...form, riskTier: Number(e.target.value) })} className="w-full bg-[#0D1B2A] border border-slate-700 rounded px-2 py-1 text-xs text-[#E6EDF3]">
              <option value={0}>Tier 0 - Read/Enrich (auto-execute, no approval)</option>
              <option value={1}>Tier 1 - Notify/Create ticket (auto-execute, no approval)</option>
              <option value={2}>Tier 2 - Reversible containment (requires 1 approval)</option>
              <option value={3}>Tier 3 - Disruptive action (requires 2-person approval)</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#E6EDF3]">
            <input type="checkbox" checked={form.stepUpAuthRequired} onChange={e => setForm({ ...form, stepUpAuthRequired: e.target.checked })} />
            Require step-up authentication (MFA) before execution
          </label>
          <div className="flex gap-2">
            <button onClick={create} className="text-xs px-3 py-1 rounded bg-[#26C6DA] text-[#080D14]">Create Playbook</button>
            <button onClick={() => setShowCreate(false)} className="text-xs px-3 py-1 rounded bg-[#1A2530] text-[#E6EDF3]">Cancel</button>
          </div>
        </div>
      )}
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {playbooks.map(p => (
          <div key={p.id} className="flex items-center justify-between border border-slate-700/50 rounded px-2 py-1.5 text-xs">
            <div className="flex-1 min-w-0">
              <span className="text-[#E6EDF3]">{p.name}</span>
              <span className="text-[#8B9BAA] ml-2 font-mono">v{p.version} · tier {p.riskTier} · {(p.definition?.steps?.length ?? 0)} steps</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`font-mono ${p.status === 'published' ? 'text-green-400' : 'text-amber-400'}`}>{p.status}</span>
              {canManage && p.status !== 'published' && <button onClick={() => publish(p.id)} className="text-[#26C6DA] hover:text-[#E6EDF3]" title="Publish"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
              {canManage && <button onClick={() => simulate(p.id)} className="text-[#8B9BAA] hover:text-[#E6EDF3]" title="Simulate"><ShieldAlert className="w-3.5 h-3.5" /></button>}
              {canManage && p.status === 'published' && <button onClick={() => execute(p.id)} className="text-[#26C6DA] hover:text-[#E6EDF3]" title="Execute"><Play className="w-3.5 h-3.5" /></button>}
              {canManage && p.status !== 'published' && <span className="text-[10px] text-[#8B9BAA] italic">publish first</span>}
            </div>
          </div>
        ))}
        {playbooks.length === 0 && <div className="text-xs text-[#8B9BAA] py-4 text-center">No playbooks yet. Click "New" to create one. Playbooks automate security responses (e.g., isolate a host, block an IP, notify a team).</div>}
      </div>

      <div className="flex items-center justify-between mt-4">
        <h3 className="text-sm font-mono uppercase text-[#E6EDF3]">Executions</h3>
        <button onClick={load} disabled={loading} className="text-xs text-[#8B9BAA] hover:text-[#E6EDF3]"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>
      <div className="space-y-1 max-h-60 overflow-y-auto">
        {executions.map(e => (
          <div key={e.id} className="flex items-center justify-between border border-slate-700/50 rounded px-2 py-1.5 text-xs">
            <div className="flex-1 min-w-0">
              <span className="text-[#E6EDF3]">{e.actionType}</span>
              {e.target && <span className="text-[#8B9BAA] ml-2">{e.target}</span>}
              {e.requiresSecondApproval && <span className="ml-2 text-[#F0B44C] font-mono text-[10px]">2-PERSON</span>}
              {e.approvedBy && <span className="ml-2 text-[#8B9BAA] font-mono text-[10px]">1st:{e.approvedBy.slice(0,8)}</span>}
              {e.secondApprovedBy && <span className="ml-2 text-[#8B9BAA] font-mono text-[10px]">2nd:{e.secondApprovedBy.slice(0,8)}</span>}
              {e.error && <span className="ml-2 text-red-400 font-mono text-[10px]">{e.error}</span>}
            </div>
            <div className="flex items-center gap-2">
              <span className={`font-mono ${e.status === 'succeeded' || e.status === 'approved' ? 'text-green-400' : e.status === 'failed' || e.status === 'cancelled' ? 'text-red-400' : 'text-amber-400'}`}>{e.status}</span>
              {canManage && e.status === 'awaiting_approval' && !e.approvedBy && <button onClick={() => approve(e.id)} className="text-green-400 hover:text-green-300" title="First approve"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
              {canManage && e.status === 'awaiting_approval' && e.approvedBy && !e.secondApprovedBy && e.requiresSecondApproval && <button onClick={() => approve(e.id)} className="text-amber-400 hover:text-amber-300" title="Second approve"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
              {canManage && e.status === 'awaiting_approval' && (!e.requiresSecondApproval || e.secondApprovedBy) && e.approvedBy && <button onClick={() => approve(e.id)} className="text-green-400 hover:text-green-300" title="Final approve"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
            </div>
          </div>
        ))}
        {executions.length === 0 && <div className="text-xs text-[#8B9BAA] py-2 text-center">No executions yet. Publish a playbook, then click Execute.</div>}
      </div>
    </div>
  )
}
