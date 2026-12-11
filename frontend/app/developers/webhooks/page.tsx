'use client'

import { useState } from 'react'
import { Plus, Trash2, Eye, Edit, Bell, Check, X, Loader2, Shield, Globe, Repeat, Clock, Download, Filter, Search, AlertTriangle, Info, ExternalLink } from 'lucide-react'
import Link from 'next/link'

const mockWebhooks = [
  {
    id: 'wh_01H8X9Y2Z3',
    name: 'Incident Alerts - Slack',
    url: 'https://hooks.slack.com/services/REDACTED/REDACTED/REDACTED',
    events: ['incident.created', 'incident.updated', 'incident.critical'],
    secret: 'whsec_REDACTED',
    status: 'active',
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    createdAt: '2025-11-15T10:00:00Z',
    lastTriggeredAt: '2026-01-15T14:32:00Z',
    deliveryStats: { total: 1247, successful: 1240, failed: 7, avgLatency: 245 }
  },
  {
    id: 'wh_01H8X9Y2Z4',
    name: 'Data Pipeline - Internal',
    url: 'https://data-pipeline.company.internal/webhook/watchgrid',
    events: ['incident.created', 'source.status_changed', 'ingestion.batch_complete'],
    secret: 'whsec_ghi789jkl012',
    status: 'active',
    retryPolicy: { maxRetries: 5, backoffMs: 2000 },
    createdAt: '2025-12-01T10:00:00Z',
    lastTriggeredAt: '2026-01-15T13:45:00Z',
    deliveryStats: { total: 892, successful: 885, failed: 7, avgLatency: 156 }
  },
  {
    id: 'wh_01H8X9Y2Z5',
    name: 'Legacy Webhook (Paused)',
    url: 'https://old-system.example.com/webhook',
    events: ['incident.created'],
    secret: 'whsec_old456',
    status: 'paused',
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    createdAt: '2025-08-15T10:00:00Z',
    lastTriggeredAt: '2025-12-20T08:00:00Z',
    deliveryStats: { total: 45, successful: 42, failed: 3, avgLatency: 512 }
  }
]

const availableEvents = [
  { id: 'incident.created', category: 'Incidents', description: 'New incident created' },
  { id: 'incident.updated', category: 'Incidents', description: 'Incident updated (status, confidence, etc.)' },
  { id: 'incident.critical', category: 'Incidents', description: 'Critical severity incident created' },
  { id: 'incident.resolved', category: 'Incidents', description: 'Incident marked as resolved' },
  { id: 'source.status_changed', category: 'Sources', description: 'Source status changed (operational/degraded/offline)' },
  { id: 'source.new', category: 'Sources', description: 'New intelligence source registered' },
  { id: 'ingestion.batch_complete', category: 'Ingestion', description: 'Batch ingestion job completed' },
  { id: 'ingestion.validation_failed', category: 'Ingestion', description: 'Validation queue has failed records' },
  { id: 'enrichment.job_complete', category: 'Enrichment', description: 'Async enrichment job completed' },
  { id: 'enrichment.job_failed', category: 'Enrichment', description: 'Async enrichment job failed' },
  { id: 'analytics.risk_alert', category: 'Analytics', description: 'Risk score threshold exceeded' },
  { id: 'analytics.forecast_ready', category: 'Analytics', description: 'Risk forecast generated' }
]

export default function WebhooksPage() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showTestModal, setShowTestModal] = useState<string | null>(null)
  const [newWebhook, setNewWebhook] = useState({ name: '', url: '', events: [] as string[], secret: '', maxRetries: 3, backoffMs: 1000 })
  const [testing, setTesting] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  const handleCreate = () => {
    if (!newWebhook.name.trim() || !newWebhook.url.trim() || newWebhook.events.length === 0) return
    setShowCreateModal(false)
    setNewWebhook({ name: '', url: '', events: [], secret: '', maxRetries: 3, backoffMs: 1000 })
  }

  const toggleEvent = (eventId: string) => {
    setNewWebhook(prev => ({
      ...prev,
      events: prev.events.includes(eventId) ? prev.events.filter(e => e !== eventId) : [...prev.events, eventId]
    }))
  }

  const testWebhook = async (webhookId: string) => {
    setTesting(webhookId)
    setTestResult(null)
    await new Promise(r => setTimeout(r, 2000))
    setTestResult({ success: true, message: 'Test payload delivered successfully (HTTP 200)' })
    setTesting(null)
  }

  const deleteWebhook = (webhookId: string) => {
    if (confirm('Delete this webhook? This action cannot be undone.')) {
      // In real app: call delete API
    }
  }

  const copySecret = (secret: string) => {
    navigator.clipboard.writeText(secret)
  }

  return (
    <main className="developers-shell">
      <header className="developers-header">
        <div className="header-content">
          <div>
            <h1>Webhooks</h1>
            <p className="header-subtitle">Configure real-time event notifications for your applications</p>
          </div>
          <button className="button button-primary" onClick={() => setShowCreateModal(true)}>
            <Plus /> Create Webhook
          </button>
        </div>
      </header>

      <div className="developers-body-single">
        <section className="webhooks-section">
          <div className="section-header">
            <h2>Your Webhooks</h2>
            <p>{mockWebhooks.length} webhook{mockWebhooks.length !== 1 ? 's' : ''} · {mockWebhooks.filter(w => w.status === 'active').length} active</p>
          </div>

          <div className="webhooks-list">
            {mockWebhooks.map(webhook => (
              <div key={webhook.id} className={`webhook-card ${webhook.status}`}>
                <div className="webhook-header">
                  <div className="webhook-info">
                    <h3>{webhook.name}</h3>
                    <div className="webhook-meta">
                      <span className={`status-badge ${webhook.status}`}>
                        {webhook.status === 'active' && <Check />}
                        {webhook.status.charAt(0).toUpperCase() + webhook.status.slice(1)}
                      </span>
                      <span className="url-display"><Globe /> {webhook.url}</span>
                    </div>
                  </div>
                  <div className="webhook-stats">
                    <div className="stat"><strong>{webhook.deliveryStats.successful}</strong><span>Successful</span></div>
                    <div className="stat"><strong>{webhook.deliveryStats.failed}</strong><span>Failed</span></div>
                    <div className="stat"><strong>{webhook.deliveryStats.avgLatency}ms</strong><span>Avg Latency</span></div>
                    <div className="stat"><strong>{new Date(webhook.lastTriggeredAt).toLocaleString()}</strong><span>Last Triggered</span></div>
                  </div>
                </div>

                <div className="webhook-details">
                  <div className="detail-row">
                    <h4>Subscribed Events ({webhook.events.length})</h4>
                    <div className="events-list">
                      {webhook.events.map(eventId => {
                        const event = availableEvents.find(e => e.id === eventId)
                        return (
                          <span key={eventId} className="event-badge">
                            {event ? event.id : eventId}
                          </span>
                        )
                      })}
                    </div>
                  </div>

                  <div className="detail-row">
                    <h4>Secret</h4>
                    <div className="secret-display">
                      <code>{webhook.secret}</code>
                      <button className="icon-btn" onClick={() => copySecret(webhook.secret)} title="Copy secret"><Shield /></button>
                    </div>
                    <small>Used to verify webhook signatures (HMAC-SHA256). Keep secure.</small>
                  </div>

                  <div className="detail-row">
                    <h4>Retry Policy</h4>
                    <div className="retry-policy">
                      <span>Max Retries: <strong>{webhook.retryPolicy.maxRetries}</strong></span>
                      <span>Backoff: <strong>{webhook.retryPolicy.backoffMs}ms</strong></span>
                    </div>
                  </div>

                  <div className="detail-row">
                    <h4>Delivery History (Last 10)</h4>
                    <div className="delivery-history">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="delivery-item success">
                          <span className="delivery-time">{new Date(Date.now() - i * 3600000).toLocaleTimeString()}</span>
                          <span className="delivery-event">incident.created</span>
                          <span className="delivery-status success"><Check /> 200 OK ({150 + i * 20}ms)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="webhook-actions">
                  <button className="button button-ghost" onClick={() => setShowTestModal(webhook.id)} disabled={testing === webhook.id}>
                    {testing === webhook.id ? <Loader2 /> : <Bell />} Test
                  </button>
                  <button className="button button-ghost" onClick={() => {}}>Edit</button>
                  <button className="button button-ghost danger" onClick={() => deleteWebhook(webhook.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="webhooks-section">
          <div className="section-header">
            <h2>Event Types</h2>
            <p>Available events you can subscribe to. Select multiple when creating a webhook.</p>
          </div>
          <div className="events-catalogue">
            {Object.entries(availableEvents.reduce((acc, e) => {
              if (!acc[e.category]) acc[e.category] = []
              acc[e.category].push(e)
              return acc
            }, {} as Record<string, typeof availableEvents>)).map(([category, events]) => (
              <div key={category} className="event-category">
                <h3>{category}</h3>
                <div className="events-grid">
                  {events.map(event => (
                    <div key={event.id} className="event-card">
                      <code>{event.id}</code>
                      <p>{event.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="webhooks-section">
          <div className="section-header">
            <h2>Webhook Security</h2>
          </div>
          <div className="security-grid">
            <div className="security-card">
              <Shield />
              <h3>Signature Verification</h3>
              <p>All webhook payloads are signed with HMAC-SHA256 using your webhook secret. Verify the signature to ensure the request came from WatchGrid.</p>
              <pre><code>{`const signature = req.headers['x-watchgrid-signature']
const expected = crypto
  .createHmac('sha256', WEBHOOK_SECRET)
  .update(JSON.stringify(req.body))
  .digest('hex')

if (signature !== expected) {
  return res.status(401).send('Invalid signature')
}`}</code></pre>
            </div>
            <div className="security-card">
              <Clock />
              <h3>Retry Policy</h3>
              <p>Failed deliveries are retried with exponential backoff. Configure max retries and initial backoff when creating the webhook.</p>
              <ul>
                <li>Default: 3 retries, 1s initial backoff</li>
                <li>Max retries: 10</li>
                <li>Max backoff: 300s (5 minutes)</li>
                <li>Jitter added to prevent thundering herd</li>
              </ul>
            </div>
            <div className="security-card">
              <Globe />
              <h3>IP Allowlist</h3>
              <p>Webhooks originate from these IP ranges. Configure your firewall accordingly.</p>
              <pre><code>{`192.0.2.0/24
198.51.100.0/24
203.0.113.0/24`}</code></pre>
              <p>These ranges are subject to change with 30 days notice.</p>
            </div>
            <div className="security-card">
              <AlertTriangle />
              <h3>Timeouts</h3>
              <p>Webhook endpoints must respond within 10 seconds. Longer responses are treated as failures and trigger retries.</p>
              <ul>
                <li>Connection timeout: 5s</li>
                <li>Response timeout: 10s</li>
                <li>Recommendation: Acknowledge immediately, process async</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="webhooks-section">
          <div className="section-header">
            <h2>Testing & Debugging</h2>
          </div>
          <div className="testing-grid">
            <div className="testing-card">
              <h3>Test Endpoint</h3>
              <p>Send a test payload to verify your endpoint configuration.</p>
              <pre><code>{`POST https://api.watchgrid.ke/v1/webhooks/{id}/test`}</code></pre>
              <button className="button button-primary">Send Test Event</button>
            </div>
            <div className="testing-card">
              <h3>Delivery Logs</h3>
              <p>View detailed delivery history with request/response payloads, timing, and error details.</p>
              <Link href="#" className="button button-outline">View Logs <ExternalLink /></Link>
            </div>
            <div className="testing-card">
              <h3>Local Development</h3>
              <p>Use ngrok or similar to test webhooks locally during development.</p>
              <pre><code>{`ngrok http 3000
# Use the https URL as webhook endpoint`}</code></pre>
            </div>
          </div>
        </section>
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create Webhook</h2>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}><X /></button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label>Webhook Name</label>
                <input type="text" value={newWebhook.name} onChange={e => setNewWebhook({...newWebhook, name: e.target.value})} placeholder="e.g., Production Alerts" required />
              </div>
              <div className="form-field">
                <label>Endpoint URL</label>
                <input type="url" value={newWebhook.url} onChange={e => setNewWebhook({...newWebhook, url: e.target.value})} placeholder="https://your-app.com/webhook" required />
                <small>Must be HTTPS. Response timeout: 10s.</small>
              </div>
              <div className="form-field">
                <label>Events (select at least one)</label>
                <div className="events-selector">
                  {Object.entries(availableEvents.reduce((acc, e) => {
                    if (!acc[e.category]) acc[e.category] = []
                    acc[e.category].push(e)
                    return acc
                  }, {} as Record<string, typeof availableEvents>)).map(([category, events]) => (
                    <div key={category} className="event-group">
                      <h4>{category}</h4>
                      <div className="event-checkboxes">
                        {events.map(event => (
                          <label key={event.id} className={`event-option ${newWebhook.events.includes(event.id) ? 'selected' : ''}`}>
                            <input
                              type="checkbox"
                              checked={newWebhook.events.includes(event.id)}
                              onChange={() => setNewWebhook({...newWebhook, events: newWebhook.events.includes(event.id) ? newWebhook.events.filter(e => e !== event.id) : [...newWebhook.events, event.id]})}
                            />
                            <span><code>{event.id}</code></span>
                            <small>{event.description}</small>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="form-field">
                <label>Secret (auto-generated if empty)</label>
                <input type="text" value={newWebhook.secret} onChange={e => setNewWebhook({...newWebhook, secret: e.target.value})} placeholder="Leave empty to auto-generate" />
                <small>Used for HMAC-SHA256 signature verification.</small>
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label>Max Retries</label>
                  <input type="number" min="0" max="10" value={newWebhook.maxRetries} onChange={e => setNewWebhook({...newWebhook, maxRetries: parseInt(e.target.value)})} />
                </div>
                <div className="form-field">
                  <label>Initial Backoff (ms)</label>
                  <input type="number" min="100" max="30000" value={newWebhook.backoffMs} onChange={e => setNewWebhook({...newWebhook, backoffMs: parseInt(e.target.value)})} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="button button-ghost" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="button button-primary" onClick={handleCreate} disabled={!newWebhook.name.trim() || !newWebhook.url.trim() || newWebhook.events.length === 0}>
                <Plus /> Create Webhook
              </button>
            </div>
          </div>
        </div>
      )}

      {showTestModal && testResult && (
        <div className="modal-overlay" onClick={() => { setShowTestModal(null); setTestResult(null); }}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Test Result</h2>
              <button className="modal-close" onClick={() => { setShowTestModal(null); setTestResult(null); }}><X /></button>
            </div>
            <div className="modal-body">
              <div className={`test-result ${testResult.success ? 'success' : 'error'}`}>
                {testResult.success ? <Check /> : <X />}
                <p>{testResult.message}</p>
              </div>
              <pre><code>{JSON.stringify({ event: 'incident.created', timestamp: new Date().toISOString(), data: { id: 'TEST-001', severity: 'critical' } }, null, 2)}</code></pre>
            </div>
            <div className="modal-footer">
              <button className="button button-primary" onClick={() => { setShowTestModal(null); setTestResult(null); }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
