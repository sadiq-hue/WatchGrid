'use client'

import { useState, useMemo } from 'react'
import { ArrowRight, Code2, Database, Globe, BarChart3, Shield, TerminalSquare, ChevronDown, ChevronUp, Check, X, Copy, ExternalLink, Download, Key, TrendingUp, AlertTriangle, Info } from 'lucide-react'
import { DATA_PRODUCTS, getDataProductById, getDataProductsByCategory, getAvailableDataProducts, type APIEndpoint, type DataProduct, type DataProductCategory, type DataSchema } from '@/data/data-products'
import Link from 'next/link'

const categories: DataProductCategory[] = ['Data Infrastructure', 'Operations', 'Intelligence']

export default function DevelopersPage() {
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<DataProductCategory | 'all'>('all')
  const [expandedEndpoint, setExpandedEndpoint] = useState<string | null>(null)

  const products = useMemo(() => {
    if (selectedCategory === 'all') return DATA_PRODUCTS
    return getDataProductsByCategory(selectedCategory)
  }, [selectedCategory])

  const product = useMemo(() => selectedProduct ? getDataProductById(selectedProduct as any) : null, [selectedProduct])

  return (
    <main className="developers-shell">
      <header className="developers-header">
        <div className="header-content">
          <div>
            <h1>Developer Portal</h1>
            <p className="header-subtitle">API catalogue, documentation, keys, and usage monitoring for WatchGrid data infrastructure</p>
          </div>
          <div className="header-actions">
            <Link href="/auth/create" className="button button-primary"><Key /> Get API Key</Link>
            <Link href="/marketplace/request" className="button button-outline"><ArrowRight /> Request Access</Link>
          </div>
        </div>
      </header>

      <div className="developers-body">
        <aside className="developers-sidebar">
          <div className="sidebar-section">
            <h2 className="sidebar-title">Data Products</h2>
            <div className="category-filter">
              <button className={`category-btn ${selectedCategory === 'all' ? 'active' : ''}`} onClick={() => { setSelectedCategory('all'); setSelectedProduct(null); }}>All Products</button>
              {categories.map(cat => (
                <button key={cat} className={`category-btn ${selectedCategory === cat ? 'active' : ''}`} onClick={() => { setSelectedCategory(cat); setSelectedProduct(null); }}>
                  {cat}
                </button>
              ))}
            </div>
            <div className="product-list">
              {products.map(p => (
                <button
                  key={p.id}
                  className={`product-item ${selectedProduct === p.id ? 'selected' : ''}`}
                  onClick={() => setSelectedProduct(selectedProduct === p.id ? null : p.id)}
                >
                  <div className="product-info">
                    <strong>{p.name}</strong>
                    <span className="product-category">{p.category}</span>
                  </div>
                  <span className={`status-badge ${p.status.toLowerCase()}`}>{p.status}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sidebar-section">
            <h2 className="sidebar-title">Quick Links</h2>
            <nav className="quick-links">
              <Link href="/developers/docs?doc=authentication">Authentication</Link>
              <Link href="/developers/docs?doc=rate-limits">Rate Limits</Link>
              <Link href="/developers/docs?doc=webhooks">Webhooks</Link>
              <Link href="/developers/docs?doc=sdks">SDKs & Libraries</Link>
              <Link href="/developers/docs?doc=changelog">Changelog</Link>
              <Link href="/developers/docs?doc=support">Support</Link>
            </nav>
          </div>

          <div className="sidebar-section">
            <h2 className="sidebar-title">Resources</h2>
            <div className="resource-links">
              <Link href="/auth/create" className="resource-link"><Key /> Create API Key</Link>
              <Link href="/marketplace/request" className="resource-link"><ArrowRight /> Request Enterprise Access</Link>
              <a href="https://github.com/watchgrid" target="_blank" rel="noopener noreferrer" className="resource-link"><ExternalLink /> GitHub</a>
              <a href="https://status.watchgrid.ke" target="_blank" rel="noopener noreferrer" className="resource-link"><TrendingUp /> Status Page</a>
            </div>
          </div>
        </aside>

        <section className="developers-main">
          {product ? (
            <ProductDetail product={product} expandedEndpoint={expandedEndpoint} setExpandedEndpoint={setExpandedEndpoint} />
          ) : (
            <ProductCatalogue products={products} />
          )}
        </section>
      </div>

      <footer className="developers-footer">
        <p>WatchGrid Developer Portal · Independent Kenyan security technology company · Prototype · Review-only access</p>
        <div className="footer-links">
          <Link href="/">Landing</Link>
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/command">Command Room</Link>
          <Link href="/auth/login">Sign In</Link>
        </div>
      </footer>
    </main>
  )
}

function ProductCatalogue({ products }: { products: DataProduct[] }) {
  return (
    <div className="product-catalogue">
      <div className="catalogue-header">
        <h2>API Catalogue</h2>
        <p>{products.length} data product{products.length !== 1 ? 's' : ''} available</p>
      </div>
      <div className="catalogue-grid">
        {products.map(product => (
          <article key={product.id} className="catalogue-card">
            <div className="card-header">
              <div className="card-icon">{product.category === 'Data Infrastructure' ? <Database /> : product.category === 'Operations' ? <BarChart3 /> : <Shield />}</div>
              <span className={`status-badge ${product.status.toLowerCase()}`}>{product.status}</span>
            </div>
            <h3>{product.name}</h3>
            <p>{product.description}</p>
            <div className="card-meta">
              <span><Globe /> {product.coverage}</span>
              <span><TerminalSquare /> {product.frequency}</span>
              <span><Shield /> {product.reliability} reliability</span>
            </div>
            <div className="card-tags">
              {product.tags.slice(0, 4).map(tag => <span key={tag} className="tag">{tag}</span>)}
              {product.tags.length > 4 && <span className="tag more">+{product.tags.length - 4}</span>}
            </div>
            <div className="card-pricing">
              <span className="pricing-model">{product.pricing[0].monthlyPrice === 0 ? 'Free tier available' : `From KES ${product.pricing[0].monthlyPrice?.toLocaleString()}/mo`}</span>
            </div>
            <button className="button button-outline card-action">View Details <ArrowRight /></button>
          </article>
        ))}
      </div>

      <div className="catalogue-cta">
        <h3>Need a custom data solution?</h3>
        <p>Enterprise customers can request custom data feeds, dedicated infrastructure, and SLA-backed delivery.</p>
        <Link href="/marketplace/request" className="button button-primary"><ArrowRight /> Request Enterprise Access</Link>
      </div>
    </div>
  )
}

function ProductDetail({ product, expandedEndpoint, setExpandedEndpoint }: { product: DataProduct; expandedEndpoint: string | null; setExpandedEndpoint: (id: string | null) => void }) {
  return (
    <div className="product-detail">
      <div className="detail-header">
        <button className="back-btn" onClick={() => window.history.back()}><ArrowRight /> Back to Catalogue</button>
        <div className="detail-meta">
          <h2>{product.name}</h2>
          <div className="meta-row">
            <span className={`status-badge ${product.status.toLowerCase()}`}>{product.status}</span>
            <span className="category-badge">{product.category}</span>
            <span className="reliability">{product.reliability} reliability</span>
          </div>
        </div>
        <div className="detail-actions">
          <Link href={product.documentation} className="button button-primary" target="_blank" rel="noopener noreferrer"><ExternalLink /> Full Documentation</Link>
          <Link href="/auth/create" className="button button-outline"><Key /> Get API Key</Link>
        </div>
      </div>

      <div className="detail-description">
        <p>{product.longDescription}</p>
        <div className="detail-specs">
          <div className="spec"><strong>Coverage:</strong> {product.coverage}</div>
          <div className="spec"><strong>Update Frequency:</strong> {product.frequency}</div>
          <div className="spec"><strong>Access Method:</strong> {product.accessMethod}</div>
          <div className="spec"><strong>Licensing:</strong> {product.licensing}</div>
          <div className="spec"><strong>Reliability:</strong> {product.reliability}</div>
        </div>
      </div>

      <div className="detail-section">
        <h3>API Endpoints ({product.endpoints.length})</h3>
        <div className="endpoints-list">
          {product.endpoints.map(endpoint => (
            <EndpointCard key={endpoint.id} endpoint={endpoint} productId={product.id} expanded={expandedEndpoint === endpoint.id} onToggle={() => setExpandedEndpoint(expandedEndpoint === endpoint.id ? null : endpoint.id)} />
          ))}
        </div>
      </div>

      <div className="detail-section">
        <h3>Data Schemas ({product.schemas.length})</h3>
        <div className="schemas-grid">
          {product.schemas.map(schema => (
            <SchemaCard key={schema.name} schema={schema} />
          ))}
        </div>
      </div>

      <div className="detail-section">
        <h3>Pricing Tiers ({product.pricing.length})</h3>
        <div className="pricing-table">
          <table>
            <thead>
              <tr>
                <th>Tier</th>
                <th>Monthly</th>
                <th>Per Request</th>
                <th>Included</th>
                <th>Features</th>
              </tr>
            </thead>
            <tbody>
              {product.pricing.map(tier => (
                <tr key={tier.name}>
                  <td><strong>{tier.name}</strong></td>
                  <td>{tier.monthlyPrice ? `KES ${tier.monthlyPrice.toLocaleString()}` : 'Free'}</td>
                  <td>{tier.perRequestPrice ? `KES ${tier.perRequestPrice}/req` : '—'}</td>
                  <td>{tier.includedRequests ? `${tier.includedRequests.toLocaleString()} req/mo` : 'Unlimited'}</td>
                  <td><ul>{tier.features.map(f => <li key={f}>{f}</li>)}</ul></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="detail-section">
        <h3>Changelog</h3>
        <div className="changelog">
          {product.changelog.map(entry => (
            <div key={entry.version} className="changelog-entry">
              <div className="changelog-header">
                <strong>v{entry.version}</strong>
                <span>{new Date(entry.date).toLocaleDateString()}</span>
              </div>
              <ul>{entry.changes.map(c => <li key={c}>{c}</li>)}</ul>
            </div>
          ))}
        </div>
      </div>

      <div className="detail-section">
        <h3>Authentication & Rate Limits</h3>
        <div className="auth-info">
          <div className="auth-card">
            <h4><Shield /> Authentication</h4>
            <p>All API endpoints require authentication via API key. Include your key in the Authorization header:</p>
            <pre><code>Authorization: Bearer wg_live_your_api_key</code></pre>
            <p>API keys are scoped to your organization and can be configured with specific product permissions and rate limits.</p>
          </div>
          <div className="auth-card">
            <h4><Info /> Rate Limits</h4>
            <p>Rate limits are enforced per API key and vary by endpoint:</p>
            <ul>
              {product.endpoints.map(e => <li key={e.id}><strong>{e.method} {e.path}</strong>: {e.rateLimit.requests} requests/{e.rateLimit.window} ({e.rateLimit.scope})</li>)}
            </ul>
            <p>Exceeding limits returns HTTP 429 with Retry-After header. Enterprise tiers include higher limits.</p>
          </div>
          <div className="auth-card">
            <h4><TerminalSquare /> Webhooks</h4>
            <p>Register webhook endpoints to receive real-time notifications for events like incident creation, source status changes, and job completion.</p>
            <pre><code>{`POST /v1/webhooks\n{ "url": "https://yourapp.com/webhook", "events": ["incident.created"] }`}</code></pre>
            <p>Webhook payloads are signed with HMAC-SHA256 using your webhook secret for verification.</p>
          </div>
        </div>
      </div>

      <div className="detail-section">
        <h3>SDKs & Code Samples</h3>
        <div className="sdks-grid">
          <div className="sdk-card">
            <h4>JavaScript / TypeScript</h4>
            <p>Official npm package with TypeScript definitions</p>
            <pre><code>npm install @watchgrid/sdk</code></pre>
            <Link href="#" className="button button-outline">View on npm <ExternalLink /></Link>
          </div>
          <div className="sdk-card">
            <h4>Python</h4>
            <p>PyPI package with async support</p>
            <pre><code>pip install watchgrid-sdk</code></pre>
            <Link href="#" className="button button-outline">View on PyPI <ExternalLink /></Link>
          </div>
          <div className="sdk-card">
            <h4>Go</h4>
            <p>Go module with generated clients</p>
            <pre><code>go get github.com/watchgrid/go-sdk</code></pre>
            <Link href="#" className="button button-outline">View on GitHub <ExternalLink /></Link>
          </div>
          <div className="sdk-card">
            <h4>OpenAPI Spec</h4>
            <p>Generate clients for any language</p>
            <Link href="#" className="button button-primary"><Download /> Download OpenAPI 3.0 <ExternalLink /></Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function fallbackCopyTextToClipboard(text: string) {
  const textArea = document.createElement('textarea')
  textArea.value = text
  textArea.style.position = 'fixed'
  textArea.style.left = '-9999px'
  document.body.appendChild(textArea)
  textArea.focus()
  textArea.select()
  try {
    document.execCommand('copy')
  } catch (err) {
    console.error('Fallback copy failed:', err)
  }
  document.body.removeChild(textArea)
}

function EndpointCard({ endpoint, productId, expanded, onToggle }: { endpoint: APIEndpoint; productId: string; expanded: boolean; onToggle: () => void }) {
  return (
    <div className={`endpoint-card ${expanded ? 'expanded' : ''}`}>
      <div className="endpoint-header" onClick={onToggle}>
        <div className="endpoint-main">
          <span className={`method-badge ${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
          <code>{endpoint.path}</code>
          <span>{endpoint.description}</span>
        </div>
        <div className="endpoint-meta">
          <span className="auth-badge">{endpoint.authentication.replace('_', ' ')}</span>
          <span className="rate-badge">{endpoint.rateLimit.requests}/{endpoint.rateLimit.window}</span>
          {expanded ? <ChevronUp /> : <ChevronDown />}
        </div>
      </div>

      {expanded && (
        <div className="endpoint-expanded">
          <div className="expanded-section">
            <h4>Parameters</h4>
            {endpoint.parameters.length === 0 ? (
              <p className="empty-state">No parameters</p>
            ) : (
              <table>
                <thead><tr><th>Name</th><th>In</th><th>Required</th><th>Type</th><th>Description</th></tr></thead>
                <tbody>
                  {endpoint.parameters.map(p => (
                    <tr key={p.name}>
                      <td><code>{p.name}</code></td>
                      <td><span className="param-in">{p.in}</span></td>
                      <td>{p.required ? <Check size={14} aria-label="Required" /> : <X size={14} aria-label="Optional" />}</td>
                      <td><code>{p.type}</code></td>
                      <td>{p.description}{p.enum && <span> (enum: {p.enum.join(', ')})</span>}{p.example && <span> e.g. <code>{JSON.stringify(p.example)}</code></span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="expanded-section">
            <h4>Responses</h4>
            <table>
              <thead><tr><th>Status</th><th>Description</th></tr></thead>
              <tbody>
                {endpoint.responses.map(r => (
                  <tr key={r.status}>
                    <td><code>{r.status}</code></td>
                    <td>{r.description}{r.example && <pre><code>{JSON.stringify(r.example, null, 2)}</code></pre>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="expanded-section">
            <h4>Code Examples</h4>
             {endpoint.examples.map((ex, i) => (
               <div key={i} className="example-block">
                 <div className="example-header">
                   <span className="lang-badge">{ex.language}</span>
                   <span>{ex.description}</span>
                   <button className="copy-btn" onClick={() => {
                     const text = ex.code
                     if (navigator.clipboard && navigator.clipboard.writeText) {
                       navigator.clipboard.writeText(text).then(() => {
                         // Could show toast notification here
                       }).catch(() => {
                         fallbackCopyTextToClipboard(text)
                       })
                     } else {
                       fallbackCopyTextToClipboard(text)
                     }
                   }}><Copy /> Copy</button>
                 </div>
                 <pre><code>{ex.code}</code></pre>
               </div>
             ))}
          </div>
        </div>
      )}
    </div>
  )
}

function SchemaCard({ schema }: { schema: DataSchema }) {
  return (
    <div className="schema-card">
      <div className="schema-header">
        <h4>{schema.name} v{schema.version}</h4>
        <span className="format-badge">{schema.format.toUpperCase()}</span>
      </div>
      <p>{schema.description}</p>
      <details>
        <summary>View Schema</summary>
        <pre><code>{JSON.stringify(schema.schema, null, 2)}</code></pre>
      </details>
    </div>
  )
}
