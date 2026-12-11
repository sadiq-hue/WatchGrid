'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { ArrowRight, Check, FileText, LockKeyhole, ShieldAlert, Code2, Menu, X, UserCheck as UserCheckIcon, Users as UsersIcon, Shield as ShieldIcon, Wrench as WrenchIcon, Zap as ZapIcon, Briefcase as BriefcaseIcon } from 'lucide-react'
import { ExpandableRow } from '@/components/ui/ExpandableRow'
import { feeds, serviceCategories, dataProducts, incidents, footerLinks } from '@/data/landing'

// Service icon mapping component
function ServiceIcon({ name, size = 16 }: { name: string; size?: number }) {
  const icons: Record<string, React.ComponentType<{ size?: number }>> = {
    'UserCheck': UserCheckIcon,
    'Users': UsersIcon,
    'Shield': ShieldIcon,
    'Wrench': WrenchIcon,
    'Zap': ZapIcon,
    'Briefcase': BriefcaseIcon,
  }
  const Icon = icons[name] || ShieldIcon
  return <Icon size={size} />
}

type Role = 'individual' | 'corporate' | 'provider' | 'developer'

function Terminal() {
  return (
    <div className="terminal">
      <div className="terminal-top"><span><i /> OPERATIONAL STATUS</span><span>NODE / 04</span></div>
      <div className="terminal-title"><span>WatchGrid / Signal monitor</span><span className="pulse" /><b>Active</b></div>
      <div className="terminal-lines">
        <p><em>[SYSTEM]</em> Ingestion Engine Node Alpha: <strong>OPERATIONAL</strong></p>
        <p><em>[STREAM]</em> Security Data Pipeline: <strong>AVAILABLE</strong></p>
        <p><em>[GATEWAY]</em> Contributor Gateway: <strong>READY</strong></p>
        <p><em>[STATUS]</em> Platform services are available.</p>
      </div>
      <div className="terminal-bottom"><span>System state</span><strong>OPERATIONAL / KE-EAC</strong></div>
    </div>
  )
}

export default function Page() {
  const [role, setRole] = useState<Role>('corporate')
  const [showForm, setShowForm] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [form, setForm] = useState({ organization: '', contact: '', email: '', phone: '', use: '', access: feeds[0].id as string, trigger: 'Risk feeds', agreeTerms: false })

  const copy = useMemo(() => {
    switch (role) {
      case 'individual':
        return {
          kicker: 'INDIVIDUALS & EVENT ORGANISERS / SECURITY SERVICES',
          title: 'Find qualified security professionals for your event or personal safety.',
          body: 'Browse verified providers, compare services, and request quotes for close protection, event security, and specialist services. Every provider is vetted for credentials and applicable licensing.',
        }
      case 'corporate':
        return {
          kicker: 'CORPORATE ORGANISATIONS / SECURITY INFRASTRUCTURE & SERVICES',
          title: 'Security Infrastructure & Services Ecosystem for enterprise operations.',
          body: 'Connect security intelligence, professional services, and operational coordination through one integrated platform. Access data feeds, manage multi-site security, and procure services with verified providers.',
        }
      case 'provider':
        return {
          kicker: 'SECURITY SERVICE PROVIDERS / MARKETPLACE PARTICIPATION',
          title: 'Join the WatchGrid marketplace to reach qualified customers.',
          body: 'List your services, manage bookings, and build your reputation with verified credentials. Access operational tools for assignment coordination, reporting, and provider collaboration.',
        }
      case 'developer':
        return {
          kicker: 'DEVELOPERS & DATA PARTNERS / API & INFRASTRUCTURE',
          title: 'Security data APIs, geospatial intelligence, and ingestion infrastructure.',
          body: 'Integrate real-time security feeds, incident data, and infrastructure metrics into your applications. Access developer tools, documentation, and sandbox environments for building security-aware solutions.',
        }
    }
  }, [role])

  function openForm() { setShowForm(true); setSubmitted(false); document.getElementById('access')?.scrollIntoView({ behavior: 'smooth' }) }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget as HTMLFormElement)
    const data = Object.fromEntries(formData.entries())
    
    // Validate required fields
    const requiredFields = ['organization', 'contact', 'email', 'phone', 'role', 'access', 'use', 'agreeTerms']
    const missing = requiredFields.filter(field => !data[field]?.toString().trim())
    if (missing.length > 0) return
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(data.email?.toString())) return
    
    // Validate phone format (E.164)
    const phoneRegex = /^\+[1-9]\d{1,14}$/
    if (!phoneRegex.test(data.phone?.toString())) return
    
    // Validate use length
    if (data.use?.toString().trim().length < 50) return
    
    // Validate agreeTerms
    if (data.agreeTerms !== 'on') return
    
    setSubmitted(true)
  }

  return (
    <main className="watchgrid-shell">
      {/* 1. OFFICIAL BANNER - Preserved */}
      <div className="official-banner">
        <Image className="banner-logo" src="/watchgrid-logo.png" alt="WatchGrid" width={1291} height={482} priority />
        <span>Security Infrastructure & Services Ecosystem // Kenya & East Africa</span>
        <span className="banner-note">Independent Kenyan technology company</span>
      </div>

      {/* 2. SITE HEADER - Preserved with expanded navigation */}
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#top" aria-label="WatchGrid home">
            <Image className="brand-logo" src="/watchgrid-logo-white.png" alt="WatchGrid" width={1291} height={482} priority />
            <span className="brand-badge">SECURE INTEL NODE // KE–EAC</span>
          </a>
          <nav className="desktop-nav">
            <a href="/marketplace?category=services">Security Services</a>
            <a href="/marketplace?category=infrastructure">Infrastructure</a>
            <a href="/command">Intelligence</a>
            <a href="/enterprise-portal">Enterprise</a>
            <a href="/developers">Developers</a>
            <a href="#access">Access</a>
          </nav>
          <div className="header-actions">
            <button className="header-button header-button-secondary" onClick={() => window.location.href = '/auth/login'}>
              View incident reports <ShieldAlert />
            </button>
            <button className="header-button" onClick={() => window.location.href = '/auth/login'}>
              Access command portal <ArrowRight />
            </button>
            <button className="mobile-menu-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}>
              {mobileMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="mobile-nav">
            <a href="/marketplace?category=services" onClick={() => setMobileMenuOpen(false)}>Security Services</a>
            <a href="/marketplace?category=infrastructure" onClick={() => setMobileMenuOpen(false)}>Infrastructure</a>
            <a href="/command" onClick={() => setMobileMenuOpen(false)}>Intelligence</a>
            <a href="/enterprise-portal" onClick={() => setMobileMenuOpen(false)}>Enterprise</a>
            <a href="/developers" onClick={() => setMobileMenuOpen(false)}>Developers</a>
            <a href="#access" onClick={() => setMobileMenuOpen(false)}>Access</a>
            <div className="mobile-nav-actions">
              <button className="header-button header-button-secondary" onClick={() => { window.location.href = '/auth/login'; setMobileMenuOpen(false); }}>View incident reports</button>
              <button className="header-button" onClick={() => { window.location.href = '/auth/login'; setMobileMenuOpen(false); }}>Access command portal</button>
            </div>
          </div>
        )}
      </header>

      {/* 3. HERO SECTION - Preserved layout, updated positioning */}
      <section className="hero" id="top">
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="kicker">{copy.kicker}</p>
            <div className="role-picker">
              <span>VIEW AS</span>
              <button className={role === 'individual' ? 'selected' : ''} onClick={() => setRole('individual')}>Individuals & Event Organisers</button>
              <button className={role === 'corporate' ? 'selected' : ''} onClick={() => setRole('corporate')}>Corporate Organisations</button>
              <button className={role === 'provider' ? 'selected' : ''} onClick={() => setRole('provider')}>Security Service Providers</button>
              <button className={role === 'developer' ? 'selected' : ''} onClick={() => setRole('developer')}>Developers & Data Partners</button>
            </div>
            <h1>{copy.title}</h1>
            <p className="hero-lede">{copy.body}</p>
            <div className="hero-actions">
              <button className="button button-primary" onClick={openForm}>Begin access review <ArrowRight /></button>
              <a className="button button-outline" href="/marketplace">Explore marketplace <FileText /></a>
            </div>
            <p className="hero-proof"><LockKeyhole /> Independent Kenyan technology company. Availability confirmed separately.</p>
          </div>
          <Terminal />
        </div>
      </section>

      {/* 4. INCIDENT PREVIEW */}
      <section className="incident-preview" id="incident-preview">
        <div className="section-heading">
          <div>
            <p className="section-label">INCIDENT OPERATIONS / SECURITY INTELLIGENCE</p>
            <h2>Active strategic log</h2>
          </div>
          <span className="status-tag"><i /> {incidents.length} records available in the registry</span>
        </div>
        <div className="incident-preview-grid">
          {incidents.map(item => (
            <button
              key={item.id}
              className={`incident-preview-card ${item.color}`}
              onClick={() => { window.location.href = '/command' }}
            >
              <span className="preview-severity">{item.severity}</span>
              <div className="preview-content">
                <strong>{item.id}</strong>
                <small>{item.location}</small>
                <small style={{ display: 'block', marginTop: '4px', color: '#876821', fontSize: '10px' }}>Source: {item.source} · Confidence: {item.confidence}% · {item.status}</small>
              </div>
              <span className="preview-note">{item.note}</span>
            </button>
          ))}
        </div>
        <div className="incident-preview-cta">
          <a href="/command" className="button button-primary">
            <ShieldAlert /> Open full incident registry <ArrowRight />
          </a>
          <p className="preview-disclaimer">Open the authenticated registry for full incident details and current record status.</p>
        </div>
      </section>

      {/* 5. INFRASTRUCTURE SECTION */}
      <section className="content-section" id="infrastructure">
        <div className="section-heading">
          <div>
            <p className="section-label">I. SECURITY DATA INFRASTRUCTURE</p>
            <h2>Data product registry</h2>
          </div>
          <span className="status-tag"><i /> Operational catalogue · availability and access methods shown</span>
        </div>

        <div className="feed-table">
          <div className="feed-head">
            <span>Data product</span>
            <span>Category</span>
            <span>Coverage</span>
            <span>Update frequency</span>
            <span>Access method</span>
            <span>Licensing</span>
            <span>Reliability</span>
            <span>Status</span>
          </div>
          {dataProducts.map((product, i) => (
            <ExpandableRow
              key={product.name}
              id={`infra-${product.name}`}
              summary={
                <>
                  <span className="feed-name">
                    <span className="row-index">{String(i + 1).padStart(2, '0')}</span>
                    <strong>{product.name}</strong>
                    <em>{product.category}</em>
                  </span>
                  <span className="feed-capability">{product.coverage}</span>
                  <span className="feed-capability">{product.frequency}</span>
                  <span className="feed-capability">{product.access}</span>
                  <span className="feed-capability">{product.licensing}</span>
                  <span className="feed-capability">{product.reliability}</span>
                  <span className="feed-protocol">
                    <b>{product.status}</b>
                  </span>
                </>
              }
              summaryClassName="feed-summary"
              contentClassName="feed-detail"
            >
              <div><span>Data source &amp; coverage</span><p>Geographic coverage: {product.coverage}. Update frequency: {product.frequency}. Access method: {product.access}.</p></div>
              <div><span>Licensing &amp; reliability</span><p>Licensing model: {product.licensing}. Target reliability: {product.reliability}. Current status: {product.status}.</p></div>
              <div><span>Delivery profile</span><p>Product responses include source, coverage, update frequency, access method, and current availability details.</p></div>
            </ExpandableRow>
          ))}
        </div>

        <div className="section-divider">
          <h3 className="section-title-h3">API Services &amp; Developer Access</h3>
          <div className="two-column" style={{ marginTop: 0, paddingTop: 0 }}>
            <div className="panel">
              <p className="panel-intro">REST and WebSocket APIs for integrating security intelligence into your applications.</p>
              <ul className="muted-list">
                <li>Security data feeds (REST + WebSocket)</li>
                <li>Geospatial intelligence API</li>
                <li>Incident data aggregation endpoints</li>
                <li>Infrastructure monitoring metrics</li>
                <li>Data enrichment pipeline</li>
                <li>Webhook delivery for real-time events</li>
              </ul>
              <a href="/developers" className="button button-outline button-inline-flex">
                <Code2 /> View developer portal <ArrowRight />
              </a>
            </div>
            <div className="panel landing-integration-panel">
              <p className="section-label">INTEGRATION PATHS</p>
              <h2>Built for operational workflows.</h2>
              <p className="panel-intro">Connect selected data products through documented APIs, webhooks, and enterprise integrations.</p>
              <a href="/developers/docs" className="text-button">Read integration guides <ArrowRight /></a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. SECURITY SERVICES MARKETPLACE */}
      <section className="content-section" id="services">
        <div className="section-heading">
          <div>
            <p className="section-label">II. SECURITY SERVICES MARKETPLACE</p>
            <h2>Professional security services — discover, compare, request</h2>
          </div>
          <span className="status-tag"><i /> Configurable categories · provider verification required · no fabricated ratings</span>
        </div>

        <div className="feed-table">
          <div className="feed-head">
            <span>Service category</span>
            <span>Description</span>
            <span>Included services</span>
            <span>Verification required</span>
            <span>Availability</span>
          </div>
          {serviceCategories.map((cat, i) => (
            <ExpandableRow
              key={cat.id}
              id={`service-${cat.id}`}
              summary={
                <>
                  <span className="feed-name">
                    <span className="row-index">{String(i + 1).padStart(2, '0')}</span>
                    <strong><ServiceIcon name={cat.icon} size={16} /> {cat.name}</strong>
                    <em>{cat.desc}</em>
                  </span>
                  <span className="feed-capability">{cat.services.length} service types</span>
                  <span className="feed-capability">PSRA licensing + credentials + insurance</span>
                  <span className="feed-capability">Subject to provider location &amp; verification</span>
                </>
              }
              summaryClassName="feed-summary"
              contentClassName="feed-detail"
            >
              <div><span>Included services</span><p>{cat.services.join(' · ')}</p></div>
              <div><span>Verification requirements</span><p>Company registration · Applicable PSRA licence · Professional credentials · Identity verification · Insurance (where applicable) · Service-specific authorisations</p></div>
              <div><span>Availability</span><p>Providers define service locations and availability. Not all services available in all regions. Customers browse by category and location.</p></div>
            </ExpandableRow>
          ))}
        </div>

        <div className="section-divider">
          <h3 className="section-title-h3">Customer Journey</h3>
          <div className="two-column" style={{ marginTop: 0, paddingTop: 0 }}>
            <div className="panel">
              <p className="panel-intro">Simple, structured flow from discovery to completed assignment.</p>
              <ol className="muted-list">
                <li>Browse services by category and location</li>
                <li>View provider profiles with verification status</li>
                <li>Compare available providers side-by-side</li>
                <li>Submit service requirements (event details, dates, personnel needs)</li>
                <li>Receive quotations from verified providers</li>
                <li>Review verification information and credentials</li>
                <li>Confirm assignment and manage booking</li>
                <li>Communicate securely with provider</li>
                <li>Complete assignment and leave feedback</li>
              </ol>
            </div>
            <div className="panel">
              <p className="panel-intro">Event security request captures essential details without exposing sensitive information.</p>
              <ul className="muted-list">
                <li>Event name, type, and venue</li>
                <li>Date, start/end time, estimated attendance</li>
                <li>Services required (from category list)</li>
                <li>Personnel requirements and specialisations</li>
                <li>Additional requirements (VIP, crowd profile, etc.)</li>
                <li>Contact information (kept private until assignment)</li>
              </ul>
              <p className="notice-box">
                <strong>Privacy:</strong> Sensitive event details are never publicly exposed. Provider communication occurs through the platform.
              </p>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '32px', textAlign: 'center' }}>
          <a href="/marketplace" className="button button-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            Browse all services <ArrowRight />
          </a>
        </div>
      </section>

      {/* 7. PROVIDER PORTAL PREVIEW */}
      <section className="content-section" id="providers">
        <div className="section-heading">
          <div>
            <p className="section-label">III. PROVIDER PORTAL</p>
            <h2>Dedicated experience for security companies and professionals</h2>
          </div>
          <span className="status-tag"><i /> Verification workflow · service management · assignment coordination</span>
        </div>

        <div className="two-column" style={{ marginTop: 0, paddingTop: 0 }}>
          <div className="panel">
            <p className="panel-intro">Security providers register, verify, and manage their marketplace presence.</p>
            <ul className="muted-list">
              <li>Company registration &amp; profile creation</li>
              <li>Verification document submission (PSRA licence, credentials, insurance)</li>
              <li>Service listing with locations, availability, and capabilities</li>
              <li>Indicative pricing or quotation preferences</li>
              <li>Request reception, quotation submission, acceptance/decline</li>
              <li>Booking management, customer communication, personnel coordination</li>
              <li>Assignment records, reporting, and operational tools</li>
            </ul>
          </div>
          <div className="panel">
            <p className="panel-intro">Clear verification statuses — no fabricated credentials.</p>
            <ul className="muted-list">
              <li><strong>Registered</strong> — Account created, verification not started</li>
              <li><strong>Submitted</strong> — Documents provided, under review</li>
              <li><strong>Pending Verification</strong> — Awaiting specific checks</li>
              <li><strong>Verified</strong> — All checks passed, active in marketplace</li>
              <li><strong>Suspended</strong> — Temporary hold, investigation, or expiry</li>
              <li><strong>Rejected</strong> — Did not meet requirements, reason provided</li>
            </ul>
            <p className="notice-box">
              Verification expiry tracking and renewal workflows built in. PSRA licensing status monitored where applicable.
            </p>
          </div>
        </div>

        <div className="muted-flex-center">
          <a href="/provider-portal" className="button button-primary button-inline-flex">
            Access provider portal <ArrowRight />
          </a>
        </div>
      </section>

      {/* 8. CLIENT & ENTERPRISE PORTALS */}
      <section className="content-section" id="enterprise">
        <div className="section-heading">
          <div>
            <p className="section-label">IV. CLIENT &amp; ENTERPRISE PORTALS</p>
            <h2>Individual, corporate, and enterprise experiences</h2>
          </div>
          <span className="status-tag"><i /> Role-based access · multi-site · procurement workflows</span>
        </div>

        <div className="two-column" style={{ marginTop: 0, paddingTop: 0 }}>
          <div className="panel">
            <h3 className="panel-title">Customer Portal</h3>
            <ul className="muted-list">
              <li>Profile &amp; preference management</li>
              <li>Service requests &amp; quotation history</li>
              <li>Active bookings &amp; assignment tracking</li>
              <li>Secure provider communication</li>
              <li>Service history &amp; receipts</li>
              <li>Feedback, ratings, and dispute initiation</li>
            </ul>
          </div>
          <div className="panel">
            <h3 className="panel-title">Enterprise Portal</h3>
            <ul className="muted-list">
              <li>Multi-location security management</li>
              <li>Consolidated service procurement</li>
              <li>Intelligence &amp; data subscriptions</li>
              <li>API integrations &amp; webhook management</li>
              <li>Risk assessments &amp; operational reporting</li>
              <li>Organisation-level RBAC &amp; audit logs</li>
              <li>Dedicated enterprise support channel</li>
            </ul>
          </div>
        </div>

        <div className="muted-flex-center">
          <a href="/enterprise-portal" className="button button-primary button-inline-flex">
            Access enterprise portal <ArrowRight />
          </a>
          <a href="/client-portal" className="button button-outline button-inline-flex">
            Access client portal <ArrowRight />
          </a>
        </div>
      </section>

      {/* 9. ACCESS SECTION */}
      <section className="access-section" id="access">
        <div className="access-intro">
          <p className="section-label">V. ACCESS REQUEST</p>
          <h2>Start with a qualified conversation.</h2>
          <p>
            Submitting this form records an interest for review; it does not issue credentials or guarantee availability.
            Select your role to see relevant fields.
          </p>
        </div>

        {!showForm ? (
          <div className="access-cta">
            <span>REQUEST PATH / 01</span>
            <strong>{role === 'individual' ? 'Individuals &amp; Event Organisers' : role === 'corporate' ? 'Corporate Organisations' : role === 'provider' ? 'Security Service Providers' : 'Developers &amp; Data Partners'}</strong>
            <button className="button button-primary" onClick={openForm}>Begin access review <ArrowRight /></button>
          </div>
        ) : submitted ? (
          <div className="received">
            <Check />
            <div>
              <p className="section-label">REQUEST RECEIVED / REVIEW STATE</p>
              <h3>{form.organization || 'Submitted'}</h3>
              <p>Your {form.trigger.toLowerCase()} request is recorded for review. Credential availability is confirmed separately.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="notice-box">
              <div className="notice-box-flex">
                <span>Security service provider?</span>
                <button className="button button-primary" onClick={() => { setRole('provider'); openForm(); }}>
                  Register as provider <ArrowRight />
                </button>
              </div>
            </div>
            <form className="request-form" onSubmit={submit} noValidate>
              <div className="form-grid">
                <label htmlFor="organization">
                  Organization <span className="required" aria-hidden="true">*</span>
                  <input id="organization" name="organization" value={form.organization} onChange={e => setForm({ ...form, organization: e.target.value })} required placeholder="Acme Security Solutions Ltd." aria-required="true" />
                </label>
                <label htmlFor="contact">
                  Contact name <span className="required" aria-hidden="true">*</span>
                  <input id="contact" name="contact" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} required placeholder="Jane Kamau" aria-required="true" />
                </label>
                <label htmlFor="email">
                  Email <span className="required" aria-hidden="true">*</span>
                  <input type="email" id="email" name="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required placeholder="jane.kamau@acmesecurity.ke" aria-required="true" />
                </label>
                <label htmlFor="phone">
                  Phone (E.164) <span className="required" aria-hidden="true">*</span>
                  <input type="tel" id="phone" name="phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required placeholder="+254 7XX XXX XXX" aria-required="true" pattern="^\+[1-9]\d{1,14}$" />
                </label>
                <label htmlFor="role-select">
                  Role <span className="required" aria-hidden="true">*</span>
                  <select id="role-select" name="role" value={role} onChange={e => setRole(e.target.value as Role)} required aria-required="true">
                    <option value="individual">Individuals &amp; Event Organisers</option>
                    <option value="corporate">Corporate Organisations</option>
                    <option value="provider">Security Service Providers</option>
                    <option value="developer">Developers &amp; Data Partners</option>
                  </select>
                </label>
                <label htmlFor="access">
                  Desired access <span className="required" aria-hidden="true">*</span>
                  <select id="access" name="access" value={form.access} onChange={e => setForm({ ...form, access: e.target.value })} required aria-required="true">
                    {feeds.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    <option value="marketplace-provider">Provider Marketplace Registration</option>
                    <option value="enterprise">Enterprise Security Solutions</option>
                  </select>
                </label>
                <label className="wide" htmlFor="use">
                  Intended use &amp; justification <span className="required" aria-hidden="true">*</span>
                  <textarea id="use" name="use" value={form.use} onChange={e => setForm({ ...form, use: e.target.value })} required rows={5} placeholder="Describe your operational context, the specific services or data you require, how it will be used, and any compliance requirements. Minimum 50 characters." aria-required="true" minLength={50} />
                </label>
                <label className="wide checkbox-field">
                  <input type="checkbox" id="agreeTerms" name="agreeTerms" checked={form.agreeTerms} onChange={e => setForm({ ...form, agreeTerms: e.target.checked })} required aria-required="true" />
                  <span>I acknowledge this access review process does not guarantee access, issue credentials, or constitute a binding agreement. WatchGrid is an independent Kenyan technology company, not a government platform.</span>
                </label>
              </div>
              <button className="button button-primary" type="submit">Submit request <ArrowRight /></button>
            </form>
          </>
        )}
      </section>

      {/* 10. FOOTER */}
      <footer className="site-footer">
        <div className="footer-brand">
          <Image className="footer-logo-image" src="/watchgrid-logo-white.png" alt="WatchGrid" width={1291} height={482} />
          <p>Independent Kenyan security technology company.<br />Security Infrastructure &amp; Services Ecosystem.<br />Formal data boundaries. Reviewable access.</p>
        </div>
        {Object.entries(footerLinks).map(([category, links]) => (
          <div key={category} className="footer-column">
            <h4 className="footer-column-title">{category}</h4>
            <ul className="footer-links">
              {links.map((link, i) => (
                <li key={i}><a href={link.href}>{link.label}</a></li>
              ))}
            </ul>
          </div>
        ))}
        <div className="footer-bottom">
          <span>© 2026 WatchGrid</span>
          <span>KE–EAC / NODE 04</span>
          <span>Operational platform</span>
        </div>
      </footer>
    </main>
  )
}
