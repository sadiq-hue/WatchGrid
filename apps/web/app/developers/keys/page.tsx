'use client'

import { useState } from 'react'
import { Key, Plus, Trash2, Eye, Copy, AlertTriangle, Check, X, Clock, Shield, Download, Filter, Search } from 'lucide-react'
import Link from 'next/link'

const mockKeys = [
  {
    id: 'key_01H8X9Y2Z3',
    name: 'Production API Key',
    prefix: 'wg_live_',
    scopes: ['security-intelligence-feeds', 'geospatial-intelligence-api', 'infrastructure-monitoring'],
    rateLimit: { requests: 1000, window: 'minute' },
    status: 'active',
    lastUsedAt: '2026-01-15T14:32:00Z',
    createdAt: '2025-11-01T10:00:00Z',
    expiresAt: null
  },
  {
    id: 'key_01H8X9Y2Z4',
    name: 'Development Key',
    prefix: 'wg_test_',
    scopes: ['security-intelligence-feeds'],
    rateLimit: { requests: 100, window: 'minute' },
    status: 'active',
    lastUsedAt: '2026-01-15T10:15:00Z',
    createdAt: '2025-12-01T10:00:00Z',
    expiresAt: '2026-06-01T00:00:00Z'
  },
  {
    id: 'key_01H8X9Y2Z5',
    name: 'Legacy Key (Revoked)',
    prefix: 'wg_live_',
    scopes: ['security-intelligence-feeds', 'geospatial-intelligence-api'],
    rateLimit: { requests: 500, window: 'minute' },
    status: 'revoked',
    lastUsedAt: '2025-12-20T08:00:00Z',
    createdAt: '2025-08-15T10:00:00Z',
    expiresAt: null
  }
]

export default function APIKeysPage() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>([])
  const [newKeyExpiry, setNewKeyExpiry] = useState('')
  const [copySuccess, setCopySuccess] = useState<string | null>(null)

  const availableScopes = [
    'security-intelligence-feeds',
    'geospatial-intelligence-api',
    'incident-data-aggregation',
    'infrastructure-monitoring',
    'risk-analytics-engine',
    'data-enrichment-pipeline'
  ]

  const toggleScope = (scope: string) => {
    setNewKeyScopes(prev => prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope])
  }

  const handleCreate = () => {
    if (!newKeyName.trim() || newKeyScopes.length === 0) return
    setShowCreateModal(false)
    setNewKeyName('')
    setNewKeyScopes([])
    setNewKeyExpiry('')
  }

  const copyKey = (keyId: string) => {
    navigator.clipboard.writeText(`${keyId}_${keyId.slice(-8)}`)
    setCopySuccess(keyId)
    setTimeout(() => setCopySuccess(null), 2000)
  }

  const revokeKey = (keyId: string) => {
    if (confirm('Revoke this API key? This action cannot be undone.')) {
      // In real app: call revoke API
    }
  }

  return (
    <main className="developers-shell">
      <header className="developers-header">
        <div className="header-content">
          <div>
            <h1>API Keys</h1>
            <p className="header-subtitle">Manage your API keys, scopes, and rate limits</p>
          </div>
          <button className="button button-primary" onClick={() => setShowCreateModal(true)}>
            <Plus /> Create API Key
          </button>
        </div>
      </header>

      <div className="developers-body-single">
        <section className="keys-section">
          <div className="section-header">
            <h2>Your API Keys</h2>
            <p>{mockKeys.length} key{mockKeys.length !== 1 ? 's' : ''} · {mockKeys.filter(k => k.status === 'active').length} active</p>
          </div>

          <div className="keys-table">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Prefix</th>
                  <th>Scopes</th>
                  <th>Rate Limit</th>
                  <th>Status</th>
                  <th>Last Used</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {mockKeys.map(key => (
                  <tr key={key.id}>
                    <td>
                      <strong>{key.name}</strong>
                      <br />
                      <code className="key-id">{key.id}</code>
                    </td>
                    <td><code>{key.prefix}••••••••</code></td>
                    <td>
                      <div className="scopes-list">
                        {key.scopes.map(s => (
                          <span key={s} className="scope-badge">{s}</span>
                        ))}
                      </div>
                    </td>
                    <td>{key.rateLimit.requests.toLocaleString()} req/{key.rateLimit.window}</td>
                    <td>
                      <span className={`status-badge ${key.status}`}>
                        {key.status === 'active' && <Check />}
                        {key.status.charAt(0).toUpperCase() + key.status.slice(1)}
                      </span>
                    </td>
                    <td>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}</td>
                    <td>{new Date(key.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div className="action-btns">
                        <button className="icon-btn" onClick={() => copyKey(key.id)} title={copySuccess === key.id ? 'Copied!' : 'Copy full key'}>
                          {copySuccess === key.id ? <Check /> : <Copy />}
                        </button>
                        <button className="icon-btn" onClick={() => revokeKey(key.id)} title="Revoke" disabled={key.status !== 'active'}>
                          <Trash2 />
                        </button>
                        <Link href={`/developers/keys/${key.id}`} className="icon-btn" title="View Details"><Eye /></Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="keys-section">
          <div className="section-header">
            <h2>Security Best Practices</h2>
          </div>
          <div className="best-practices-grid">
            <div className="practice-card">
              <Shield />
              <h3>Rotate Keys Regularly</h3>
              <p>Rotate production keys every 90 days. Use the expiry feature to enforce rotation.</p>
            </div>
            <div className="practice-card">
              <Key />
              <h3>Use Minimum Scopes</h3>
              <p>Grant only the scopes your application needs. Separate keys for different environments.</p>
            </div>
            <div className="practice-card">
              <AlertTriangle />
              <h3>Never Commit Keys</h3>
              <p>Store keys in environment variables or secret managers. Never hardcode in source control.</p>
            </div>
            <div className="practice-card">
              <Clock />
              <h3>Monitor Usage</h3>
              <p>Review usage metrics weekly. Set up alerts for unusual activity or rate limit approaches.</p>
            </div>
          </div>
        </section>

        <section className="keys-section">
          <div className="section-header">
            <h2>Rate Limit Tiers</h2>
          </div>
          <div className="rate-limit-table">
            <table>
              <thead>
                <tr>
                  <th>Tier</th>
                  <th>Requests/Minute</th>
                  <th>Requests/Day</th>
                  <th>Concurrent Connections</th>
                  <th>Webhooks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Developer (Free)</strong></td>
                  <td>100</td>
                  <td>10,000</td>
                  <td>5</td>
                  <td>2</td>
                </tr>
                <tr>
                  <td><strong>Professional</strong></td>
                  <td>1,000</td>
                  <td>500,000</td>
                  <td>20</td>
                  <td>10</td>
                </tr>
                <tr>
                  <td><strong>Enterprise</strong></td>
                  <td>10,000+</td>
                  <td>Unlimited</td>
                  <td>100+</td>
                  <td>50+</td>
                </tr>
              </tbody>
            </table>
            <p className="rate-limit-note">Custom limits available for enterprise customers. Contact sales for dedicated infrastructure.</p>
          </div>
        </section>
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create New API Key</h2>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}><X /></button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label>Key Name</label>
                <input
                  type="text"
                  value={newKeyName}
                  onChange={e => setNewKeyName(e.target.value)}
                  placeholder="e.g., Production Web App"
                  required
                />
              </div>
              <div className="form-field">
                <label>Scopes (select at least one)</label>
                <div className="scopes-grid">
                  {availableScopes.map(scope => (
                    <label key={scope} className={`scope-option ${newKeyScopes.includes(scope) ? 'selected' : ''}`}>
                      <input
                        type="checkbox"
                        checked={newKeyScopes.includes(scope)}
                        onChange={() => toggleScope(scope)}
                      />
                      <span>{scope}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="form-field">
                <label>Expiry (optional)</label>
                <input
                  type="date"
                  value={newKeyExpiry}
                  onChange={e => setNewKeyExpiry(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                />
                <small>Leave blank for no expiry. Recommended: 90 days for production keys.</small>
              </div>
              <div className="form-field">
                <label>Rate Limit Tier</label>
                <select defaultValue="developer">
                  <option value="developer">Developer (100 req/min)</option>
                  <option value="professional">Professional (1,000 req/min)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="button button-ghost" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="button button-primary" onClick={handleCreate} disabled={!newKeyName.trim() || newKeyScopes.length === 0}>
                <Key /> Create Key
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}