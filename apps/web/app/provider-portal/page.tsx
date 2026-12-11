'use client'

import { useState } from 'react'
import { Icon, preloadIcons } from '@/components/ui/Icon'
import { SAMPLE_PROVIDERS, SAMPLE_LISTINGS, SAMPLE_REQUESTS, SAMPLE_QUOTATIONS, SAMPLE_ASSIGNMENTS, getProviderById, getListingsByProvider, getQuotationsByRequest, getAssignmentsByProvider, type ProviderProfile, type ServiceListing, type Quotation, type Assignment } from '@/data/marketplace'
import { VERIFICATION_STATUS_LABELS } from '@/types/marketplace'
import Link from 'next/link'
import { useAuth } from '@/auth/AuthProvider'
import { getMembershipForTypes } from '@/auth/access'
import { SignOutButton } from '@/auth/SignOutButton'

const providerId = 'PROV-001'
const provider = getProviderById(providerId)
const listings = getListingsByProvider(providerId)
const assignments = getAssignmentsByProvider(providerId)

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: 'BarChart3' },
  { id: 'services', label: 'My Services', icon: 'Layers' },
  { id: 'requests', label: 'Requests', icon: 'Inbox' },
  { id: 'quotations', label: 'Quotations', icon: 'Send' },
  { id: 'assignments', label: 'Assignments', icon: 'Users' },
  { id: 'verification', label: 'Verification', icon: 'BadgeCheck' },
  { id: 'personnel', label: 'Personnel', icon: 'UserPlus' },
  { id: 'reports', label: 'Reports', icon: 'FileText' },
  { id: 'settings', label: 'Settings', icon: 'Settings' }
]

export default function ProviderPortalPage() {
  const { memberships } = useAuth()
  const accountMembership = getMembershipForTypes(memberships, ['security_provider'])
  const organizationName = accountMembership?.legal_name ?? provider?.companyName ?? 'Security Provider'
  const [activeTab, setActiveTab] = useState('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null)
  const [expandedAssignment, setExpandedAssignment] = useState<string | null>(null)

  if (!provider) return null

  const pendingQuotes = SAMPLE_QUOTATIONS.filter(q => q.status === 'sent' || q.status === 'viewed')
  const activeAssignments = assignments.filter(a => a.status === 'in_progress' || a.status === 'scheduled')

  return (
    <main className="provider-portal-shell">
      <aside className="portal-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="sidebar-logo">WATCHGRID</span>
            <span className="sidebar-badge">PROVIDER PORTAL</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenuOpen(false)}><Icon name="X" size={20} /></button>
        </div>
        <nav className="sidebar-nav" role="tablist" aria-label="Provider portal sections">
          {navItems.map(item => (
            <button
              key={item.id}
              role="tab"
              id={`tab-${item.id}`}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
              aria-selected={activeTab === item.id}
              aria-controls={`panel-${item.id}`}
              tabIndex={activeTab === item.id ? 0 : -1}
            >
              <Icon name={item.icon} size={18} aria-hidden="true" />
              <span>{item.label}</span>
              {item.id === 'requests' && SAMPLE_REQUESTS.filter(r => r.status === 'submitted' || r.status === 'under_review').length > 0 && (
                <span className="nav-badge" aria-label={`${SAMPLE_REQUESTS.filter(r => r.status === 'submitted' || r.status === 'under_review').length} new requests`}>{SAMPLE_REQUESTS.filter(r => r.status === 'submitted' || r.status === 'under_review').length}</span>
              )}
              {item.id === 'quotations' && pendingQuotes.length > 0 && (
                <span className="nav-badge" aria-label={`${pendingQuotes.length} pending quotations`}>{pendingQuotes.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="provider-mini">
            <div className="mini-avatar">{organizationName.charAt(0)}</div>
            <div>
              <strong>{organizationName}</strong>
              <span className={`verification-mini ${accountMembership?.organization_status}`}>{accountMembership?.organization_status.replace('_', ' ')}</span>
            </div>
          </div>
          <div className="sidebar-actions">
            <SignOutButton icon={false} />
          </div>
        </div>
      </aside>

      <header className="portal-header">
        <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)}><Icon name="Menu" size={20} /></button>
        <div className="header-title">
          <h1>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h1>
          <p>Provider Portal — {organizationName}</p>
        </div>
        <div className="header-actions">
          <button className="icon-btn" title="Notifications"><Icon name="Bell" size={20} /></button>
          <Link href="/marketplace" className="button button-ghost"><Icon name="ArrowRight" size={16} /> Marketplace</Link>
        </div>
      </header>

      <div className="portal-main">
        <div
          role="tabpanel"
          id="panel-dashboard"
          aria-labelledby="tab-dashboard"
          hidden={activeTab !== 'dashboard'}
        >
          {activeTab === 'dashboard' && (
            <DashboardTab provider={provider} listings={listings} assignments={assignments} pendingQuotes={pendingQuotes} activeAssignments={activeAssignments} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-services"
          aria-labelledby="tab-services"
          hidden={activeTab !== 'services'}
        >
          {activeTab === 'services' && (
            <ServicesTab provider={provider} listings={listings} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-requests"
          aria-labelledby="tab-requests"
          hidden={activeTab !== 'requests'}
        >
          {activeTab === 'requests' && (
            <RequestsTab provider={provider} expandedRequest={expandedRequest} setExpandedRequest={setExpandedRequest} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-quotations"
          aria-labelledby="tab-quotations"
          hidden={activeTab !== 'quotations'}
        >
          {activeTab === 'quotations' && (
            <QuotationsTab provider={provider} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-assignments"
          aria-labelledby="tab-assignments"
          hidden={activeTab !== 'assignments'}
        >
          {activeTab === 'assignments' && (
            <AssignmentsTab assignments={assignments} expandedAssignment={expandedAssignment} setExpandedAssignment={setExpandedAssignment} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-verification"
          aria-labelledby="tab-verification"
          hidden={activeTab !== 'verification'}
        >
          {activeTab === 'verification' && (
            <VerificationTab provider={provider} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-personnel"
          aria-labelledby="tab-personnel"
          hidden={activeTab !== 'personnel'}
        >
          {activeTab === 'personnel' && (
            <PersonnelTab provider={provider} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-reports"
          aria-labelledby="tab-reports"
          hidden={activeTab !== 'reports'}
        >
          {activeTab === 'reports' && (
            <ReportsTab provider={provider} />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-settings"
          aria-labelledby="tab-settings"
          hidden={activeTab !== 'settings'}
        >
          {activeTab === 'settings' && (
            <SettingsTab provider={provider} />
          )}
        </div>
      </div>
    </main>
  )
}

function DashboardTab({ provider, listings, assignments, pendingQuotes, activeAssignments }: { provider: ProviderProfile; listings: ServiceListing[]; assignments: Assignment[]; pendingQuotes: any[]; activeAssignments: Assignment[] }) {
  return (
    <div className="tab-content">
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-icon"><Icon name="BarChart3" size={24} /></div>
          <div className="metric-info">
            <span className="metric-value">{listings.length}</span>
            <span className="metric-label">Active Listings</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Icon name="Inbox" size={24} /></div>
          <div className="metric-info">
            <span className="metric-value">{SAMPLE_REQUESTS.filter(r => r.status === 'submitted' || r.status === 'under_review').length}</span>
            <span className="metric-label">New Requests</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Icon name="Send" size={24} /></div>
          <div className="metric-info">
            <span className="metric-value">{pendingQuotes.length}</span>
            <span className="metric-label">Pending Quotes</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Icon name="Users" size={24} /></div>
          <div className="metric-info">
            <span className="metric-value">{activeAssignments.length}</span>
            <span className="metric-label">Active Assignments</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Icon name="Award" size={24} /></div>
          <div className="metric-info">
            <span className="metric-value">{provider.rating?.average.toFixed(1) || '—'}</span>
            <span className="metric-label">Rating</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Icon name="CheckCircle" size={24} /></div>
          <div className="metric-info">
            <span className="metric-value">{provider.completedAssignments}</span>
            <span className="metric-label">Completed</span>
          </div>
        </div>
      </div>

      <div className="dashboard-sections">
        <div className="section-card">
          <div className="section-header">
            <h3>Recent Requests</h3>
            <Link href="#" className="view-all">View All</Link>
          </div>
          <div className="request-list">
            {SAMPLE_REQUESTS.slice(0, 3).map(req => (
              <div key={req.id} className="request-row">
                <div className="req-info">
                  <strong>{req.title}</strong>
                  <span>{req.categoryId.replace('-', ' ')} · {req.eventDetails?.city}, {req.eventDetails?.country}</span>
                </div>
                <div className="req-meta">
                  <span className={`status-badge ${req.status}`}>{req.status.replace('_', ' ')}</span>
                  <span className="date">{new Date(req.submittedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="section-card">
          <div className="section-header">
            <h3>Upcoming Assignments</h3>
            <Link href="#" className="view-all">View All</Link>
          </div>
          <div className="assignment-list">
            {activeAssignments.slice(0, 3).map(asg => (
              <div key={asg.id} className="assignment-row">
                <div className="asg-info">
                  <strong>{asg.title}</strong>
                  <span>{asg.location.city}, {asg.location.country}</span>
                </div>
                <div className="asg-meta">
                  <span className={`status-badge ${asg.status}`}>{asg.status.replace('_', ' ')}</span>
                  <span className="date">{new Date(asg.scheduledStart).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
            {activeAssignments.length === 0 && <p className="empty-state">No upcoming assignments</p>}
          </div>
        </div>
      </div>

      <div className="section-card full-width">
        <div className="section-header">
          <h3>Performance Overview</h3>
        </div>
        <div className="performance-grid">
          <div className="perf-item">
            <h4>Response Time</h4>
            <div className="perf-value">{provider.responseTimeHours}h avg</div>
          </div>
          <div className="perf-item">
            <h4>Acceptance Rate</h4>
            <div className="perf-value">{provider.acceptanceRate}%</div>
          </div>
          <div className="perf-item">
            <h4>Rating Breakdown</h4>
            <div className="rating-mini">
              {provider.rating && Object.entries(provider.rating.breakdown).map(([k, v]) => (
                <div key={k} className="mini-bar"><span>{k}</span><div className="bar"><div className="fill" style={{ width: `${(v/5)*100}%` }} /></div><span>{v.toFixed(1)}</span></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ServicesTab({ provider, listings }: { provider: ProviderProfile; listings: ServiceListing[] }) {
  const [expandedListing, setExpandedListing] = useState<string | null>(null)
  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>My Services</h2>
        <button className="button button-primary"><Icon name="Plus" size={16} /> Add Service</button>
      </div>
      <div className="services-table">
        <table>
          <thead>
            <tr>
              <th>Service</th>
              <th>Category</th>
              <th>Locations</th>
              <th>Pricing</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {listings.map(listing => (
              <tr key={listing.id} className={expandedListing === listing.id ? 'expanded' : ''}>
                <td>
                  <strong>{listing.name}</strong>
                  <small>{listing.description.slice(0, 80)}...</small>
                </td>
                <td>{listing.categoryId.replace('-', ' ')}</td>
                <td>{listing.locations.join(', ')}</td>
                <td>{listing.pricing.basePrice ? `${listing.pricing.basePrice.toLocaleString()} ${listing.pricing.currency}/${listing.pricing.model}` : 'Quote only'}</td>
                <td><span className={`status-badge ${listing.isActive ? 'active' : 'inactive'}`}>{listing.isActive ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <div className="action-btns">
                    <button className="icon-btn" onClick={() => setExpandedListing(expandedListing === listing.id ? null : listing.id)} title={expandedListing === listing.id ? 'Collapse' : 'Expand'}>{expandedListing === listing.id ? <Icon name="ChevronUp" size={16} /> : <Icon name="ChevronDown" size={16} />}</button>
                    <button className="icon-btn" title="Edit"><Icon name="Edit" size={16} /></button>
                    <button className="icon-btn danger" title="Delete"><Icon name="Trash2" size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RequestsTab({ provider, expandedRequest, setExpandedRequest }: { provider: ProviderProfile; expandedRequest: string | null; setExpandedRequest: (id: string | null) => void }) {
  return (
    <div className="tab-content">
      <h2>Incoming Requests</h2>
      <div className="requests-list">
        {SAMPLE_REQUESTS.map(req => {
          const isRelevant = req.categoryId === 'event-security' || req.categoryId === 'close-protection'
          const quotations = getQuotationsByRequest(req.id)
          const hasQuoted = quotations.some(q => q.providerId === provider.id)
          return (
            <div key={req.id} className={`request-card ${expandedRequest === req.id ? 'expanded' : ''}`}>
              <div className="request-header" onClick={() => setExpandedRequest(expandedRequest === req.id ? null : req.id)}>
                <div className="req-main">
                  <div>
                    <h3>{req.title}</h3>
                    <p>{req.description}</p>
                  </div>
              <div className="req-badges">
                <span className={`status-badge ${req.status}`}>{req.status.replace('_', ' ')}</span>
                <span className="category-badge">{req.categoryId.replace('-', ' ')}</span>
                {hasQuoted && <span className="quoted-badge"><Icon name="CheckCircle" size={14} /> Quoted</span>}
              </div>
                </div>
                <div className="req-meta">
                  <span><Icon name="MapPin" size={14} /> {req.eventDetails?.venue}, {req.eventDetails?.city}</span>
                  <span><Icon name="Calendar" size={14} /> {new Date(req.eventDetails?.startDate || '').toLocaleDateString()} - {new Date(req.eventDetails?.endDate || '').toLocaleDateString()}</span>
                  <span><Icon name="Users" size={14} /> {req.serviceRequirements?.personnelCount} personnel</span>
                  <span><Icon name="DollarSign" size={14} /> {req.budget?.min.toLocaleString()}-{req.budget?.max.toLocaleString()} {req.budget?.currency}/{req.budget?.type}</span>
                  <span className={`urgency-${req.urgency}`}>{req.urgency}</span>
                </div>
                <span className="expand-toggle">{expandedRequest === req.id ? <Icon name="ChevronUp" size={14} /> : <Icon name="ChevronDown" size={14} />}</span>
              </div>

              {expandedRequest === req.id && (
                <div className="request-expanded">
                  <div className="expanded-section">
                    <h4>Event Details</h4>
                    <p><strong>Name:</strong> {req.eventDetails?.name}</p>
                    <p><strong>Type:</strong> {req.eventDetails?.type}</p>
                    <p><strong>Venue:</strong> {req.eventDetails?.venue}, {req.eventDetails?.address}, {req.eventDetails?.city}</p>
                    <p><strong>Dates:</strong> {req.eventDetails?.startDate} to {req.eventDetails?.endDate}</p>
                    <p><strong>Time:</strong> {req.eventDetails?.startTime} - {req.eventDetails?.endTime}</p>
                    <p><strong>Attendance:</strong> {req.eventDetails?.estimatedAttendance} ({req.eventDetails?.vipCount} VIP)</p>
                    <p><strong>Crowd Profile:</strong> {req.eventDetails?.crowdProfile}</p>
                    <p><strong>Special Requirements:</strong> {req.eventDetails?.specialRequirements}</p>
                  </div>
                  <div className="expanded-section">
                    <h4>Service Requirements</h4>
                    <p><strong>Personnel:</strong> {req.serviceRequirements?.personnelCount}</p>
                    <p><strong>Specialisations:</strong> {req.serviceRequirements?.specialisations?.join(', ')}</p>
                    <p><strong>Certifications:</strong> {req.serviceRequirements?.certificationsRequired?.join(', ')}</p>
                    <p><strong>Equipment:</strong> {req.serviceRequirements?.equipmentRequired?.join(', ')}</p>
                    <p><strong>Shift Pattern:</strong> {req.serviceRequirements?.shiftPattern}</p>
                  </div>
                  <div className="expanded-section">
                    <h4>Budget & Urgency</h4>
                    <p><strong>Budget:</strong> {req.budget?.min.toLocaleString()} - {req.budget?.max.toLocaleString()} {req.budget?.currency} per {req.budget?.type}</p>
                    <p><strong>Urgency:</strong> {req.urgency}</p>
                  </div>
                  {hasQuoted ? (
                    <div className="expanded-section">
                      <h4>Your Quotations</h4>
                      {quotations.filter(q => q.providerId === provider.id).map(quo => (
                        <div key={quo.id} className="quotation-mini">
                          <span><strong>Amount:</strong> {quo.pricing.amount.toLocaleString()} {quo.pricing.currency}</span>
                          <span><strong>Status:</strong> {quo.status}</span>
                          <span><strong>Expires:</strong> {new Date(quo.expiresAt).toLocaleDateString()}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="expanded-actions">
                      <button className="button button-primary"><Icon name="ArrowRight" size={14} /> Submit Quotation</button>
                      <button className="button button-outline">Decline</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function QuotationsTab({ provider }: { provider: ProviderProfile }) {
  const providerQuotes = SAMPLE_QUOTATIONS.filter(q => q.providerId === provider.id)
  return (
    <div className="tab-content">
      <h2>My Quotations</h2>
      <div className="quotations-table">
        <table>
          <thead>
            <tr>
              <th>Request</th>
              <th>Category</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Submitted</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {providerQuotes.map(quo => {
              const req = SAMPLE_REQUESTS.find(r => r.id === quo.requestId)
              return (
                <tr key={quo.id}>
                  <td><strong>{req?.title || quo.requestId}</strong></td>
                  <td>{req?.categoryId.replace('-', ' ')}</td>
                  <td>{quo.pricing.amount.toLocaleString()} {quo.pricing.currency}</td>
                  <td><span className={`status-badge ${quo.status}`}>{quo.status}</span></td>
                  <td>{new Date(quo.submittedAt).toLocaleDateString()}</td>
                  <td>{new Date(quo.expiresAt).toLocaleDateString()}</td>
                  <td>
                    <div className="action-btns">
                      <button className="icon-btn" title="View"><Icon name="Eye" size={16} /></button>
                      {quo.status === 'sent' && <button className="icon-btn" title="Withdraw"><Icon name="XCircle" size={16} /></button>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {providerQuotes.length === 0 && <p className="empty-state">No quotations submitted yet</p>}
      </div>
    </div>
  )
}

function AssignmentsTab({ assignments, expandedAssignment, setExpandedAssignment }: { assignments: Assignment[]; expandedAssignment: string | null; setExpandedAssignment: (id: string | null) => void }) {
  return (
    <div className="tab-content">
      <h2>Assignments</h2>
      <div className="assignments-list">
        {assignments.map(asg => (
          <div key={asg.id} className={`assignment-card ${expandedAssignment === asg.id ? 'expanded' : ''}`}>
            <div className="assignment-header" onClick={() => setExpandedAssignment(expandedAssignment === asg.id ? null : asg.id)}>
              <div className="asg-main">
                <h3>{asg.title}</h3>
                <p>{asg.location.address}, {asg.location.city}</p>
              </div>
              <div className="asg-badges">
                <span className={`status-badge ${asg.status}`}>{asg.status.replace('_', ' ')}</span>
              </div>
              <div className="asg-meta">
                <span><Icon name="Calendar" size={14} /> {new Date(asg.scheduledStart).toLocaleDateString()}</span>
                <span><Icon name="Clock" size={14} /> {new Date(asg.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                <span><Icon name="Users" size={14} /> {asg.personnel.length} personnel</span>
              </div>
              <span className="expand-toggle">{expandedAssignment === asg.id ? <Icon name="ChevronUp" size={14} /> : <Icon name="ChevronDown" size={14} />}</span>
            </div>

            {expandedAssignment === asg.id && (
              <div className="assignment-expanded">
                <div className="expanded-grid">
                  <div className="expanded-section">
                    <h4>Personnel</h4>
                    {asg.personnel.map(p => (
                      <div key={p.id} className="personnel-row">
                        <strong>{p.name}</strong>
                        <span>{p.role}</span>
                        <span>{p.certifications.join(', ')}</span>
                      </div>
                    ))}
                  </div>
                  <div className="expanded-section">
                    <h4>Checkpoints</h4>
                    {asg.checkpoints.map(cp => (
                      <div key={cp.id} className={`checkpoint ${cp.status}`}>
                        <span>{cp.title}</span>
                        <span>{cp.scheduledTime}</span>
                        <span>{cp.status}</span>
                      </div>
                    ))}
                  </div>
                  <div className="expanded-section">
                    <h4>Equipment</h4>
                    <ul>{asg.equipment.map(e => <li key={e}>{e}</li>)}</ul>
                  </div>
                </div>
                <div className="assignment-actions">
                  {asg.status === 'scheduled' && <button className="button button-primary">Start Assignment</button>}
                  {asg.status === 'in_progress' && <button className="button button-primary">Complete Assignment</button>}
                  <button className="button button-outline">View Reports</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function VerificationTab({ provider }: { provider: ProviderProfile }) {
  const statusColors: Record<string, string> = {
    approved: '#42B883',
    pending: '#F0B44C',
    rejected: '#E05252',
    expired: '#E05252'
  }
  return (
    <div className="tab-content">
      <h2>Verification Status</h2>
      <div className="verification-overview">
        <div className="status-badge-large" style={{ borderColor: statusColors[provider.verificationStatus === 'verified' ? 'approved' : provider.verificationStatus], color: statusColors[provider.verificationStatus === 'verified' ? 'approved' : provider.verificationStatus] }}>
          <span className="status-icon">{provider.verificationStatus === 'verified' ? <Icon name="Verified" size={20} /> : provider.verificationStatus === 'rejected' ? <Icon name="XCircle" size={20} /> : <Icon name="Clock" size={20} />}</span>
          <div>
            <strong>{VERIFICATION_STATUS_LABELS[provider.verificationStatus]}</strong>
            <p>{provider.verificationStatus === 'verified' ? 'All verification checks passed. Provider is active in marketplace.' : 'Verification in progress or requires attention.'}</p>
          </div>
        </div>
      </div>

      <div className="verification-progress">
        <h3>Verification Steps</h3>
        <div className="progress-steps">
          {[
            { label: 'Company Registration', status: 'approved' as const },
            { label: 'PSRA Licence', status: 'approved' as const },
            { label: 'Professional Certifications', status: 'approved' as const },
            { label: 'Insurance Coverage', status: 'approved' as const },
            { label: 'Personnel Background Checks', status: 'approved' as const },
            { label: 'Identity Verification', status: 'approved' as const }
          ].map((step, i) => (
            <div key={i} className={`progress-step ${step.status}`}>
              <div className="step-indicator">{step.status === 'approved' ? <Icon name="CheckCircle" size={16} /> : step.status === 'pending' ? <Icon name="Clock" size={16} /> : <Icon name="XCircle" size={16} />}</div>
              <div className="step-info">
                <strong>{step.label}</strong>
                <span>{step.status === 'approved' ? 'Completed' : step.status === 'pending' ? 'Under Review' : 'Failed'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <h3>Documents</h3>
      <div className="documents-table">
        <table>
          <thead>
            <tr>
              <th>Document</th>
              <th>Type</th>
              <th>Status</th>
              <th>Submitted</th>
              <th>Reviewed</th>
              <th>Expiry</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {provider.verificationDocuments.map(doc => (
              <tr key={doc.id}>
                <td>{doc.name}</td>
                <td>{doc.type.replace('_', ' ')}</td>
                <td><span className={`doc-status ${doc.status}`}>{doc.status}</span></td>
                <td>{new Date(doc.submittedAt).toLocaleDateString()}</td>
                <td>{doc.reviewedAt ? new Date(doc.reviewedAt).toLocaleDateString() : '—'}</td>
                <td>{doc.expiryDate ? new Date(doc.expiryDate).toLocaleDateString() : '—'}</td>
                  <td>
                    <div className="action-btns">
                      <button className="icon-btn" title="View"><Icon name="Eye" size={16} /></button>
                      <button className="icon-btn" title="Download"><Icon name="Download" size={16} /></button>
                      {doc.status === 'rejected' && <button className="icon-btn" title="Resubmit"><Icon name="Upload" size={16} /></button>}
                    </div>
                  </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="upload-section">
        <h3>Upload New Document</h3>
        <form className="upload-form">
          <div className="form-row">
            <select className="select-input">
              <option value="">Select document type</option>
              <option value="company_registration">Company Registration</option>
              <option value="psra_licence">PSRA Licence</option>
              <option value="professional_certificate">Professional Certificate</option>
              <option value="identity">Identity Document</option>
              <option value="insurance">Insurance Policy</option>
              <option value="service_authorisation">Service Authorisation</option>
              <option value="other">Other</option>
            </select>
            <input type="file" className="file-input" accept=".pdf,.jpg,.png" />
            <button type="submit" className="button button-primary"><Icon name="Upload" size={16} /> Upload</button>
          </div>
        </form>
      </div>
    </div>
  )
}

function PersonnelTab({ provider }: { provider: ProviderProfile }) {
  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>Personnel Management</h2>
        <button className="button button-primary"><Icon name="UserPlus" size={16} /> Add Personnel</button>
      </div>
      <div className="personnel-table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Certifications</th>
              <th>PSRA Cert #</th>
              <th>Background Check</th>
              <th>Identity Verified</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {[
              { id: 'PER-001', name: 'James Ochieng', role: 'Team Leader', certifications: ['PSRA Event Security', 'PSRA Close Protection', 'Crowd Management', 'Advanced First Aid'], psraNumber: 'PSRA/IND/2020/00123', backgroundCheck: 'clear', backgroundDate: '2024-01-15', identityVerified: true, isActive: true },
              { id: 'PER-002', name: 'Mary Wambui', role: 'Deputy Team Leader', certifications: ['PSRA Close Protection', 'Advanced Driving', 'Tactical First Aid'], psraNumber: 'PSRA/IND/2021/00456', backgroundCheck: 'clear', backgroundDate: '2024-02-01', identityVerified: true, isActive: true }
            ].map(p => (
              <tr key={p.id}>
                <td><strong>{p.name}</strong></td>
                <td>{p.role}</td>
                <td>{p.certifications.join(', ')}</td>
                <td>{p.psraNumber}</td>
                <td><span className={`doc-status ${p.backgroundCheck}`}>{p.backgroundCheck}</span> <small>({new Date(p.backgroundDate).toLocaleDateString()})</small></td>
                <td>{p.identityVerified ? <Icon name="Verified" size={16} className="verified" /> : <Icon name="XCircle" size={16} className="not-verified" />}</td>
                <td><span className={`status-badge ${p.isActive ? 'active' : 'inactive'}`}>{p.isActive ? 'Active' : 'Inactive'}</span></td>
                <td><div className="action-btns"><button className="icon-btn" title="Edit"><Icon name="Edit" size={16} /></button><button className="icon-btn" title="View"><Icon name="Eye" size={16} /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ReportsTab({ provider }: { provider: ProviderProfile }) {
  return (
    <div className="tab-content">
      <h2>Reports & Analytics</h2>
      <div className="reports-grid">
        <div className="report-card">
          <h3>Assignment Performance</h3>
          <p>View completion rates, client feedback, and operational metrics.</p>
          <button className="button button-outline">Generate Report</button>
        </div>
        <div className="report-card">
          <h3>Financial Summary</h3>
          <p>Revenue, pending payments, and invoicing history.</p>
          <button className="button button-outline">Generate Report</button>
        </div>
        <div className="report-card">
          <h3>Personnel Utilisation</h3>
          <p>Staff deployment, availability, and certification tracking.</p>
          <button className="button button-outline">Generate Report</button>
        </div>
        <div className="report-card">
          <h3>Client Satisfaction</h3>
          <p>Ratings, reviews, and repeat business analysis.</p>
          <button className="button button-outline">Generate Report</button>
        </div>
      </div>
    </div>
  )
}

function SettingsTab({ provider }: { provider: ProviderProfile }) {
  return (
    <div className="tab-content">
      <h2>Settings</h2>
      <div className="settings-sections">
        <div className="settings-card">
          <h3>Company Profile</h3>
          <form className="settings-form">
            <div className="form-grid">
              <label><strong>Company Name</strong><input defaultValue={provider.companyName} /></label>
              <label><strong>Trading Name</strong><input defaultValue={provider.tradingName || ''} /></label>
              <label><strong>Registration Number</strong><input defaultValue={provider.registrationNumber} /></label>
              <label><strong>PSRA Licence</strong><input defaultValue={provider.psraLicenceNumber || ''} /></label>
              <label className="wide"><strong>Description</strong><textarea defaultValue={provider.description} rows={3} /></label>
              <label className="wide"><strong>Website</strong><input defaultValue={provider.website || ''} /></label>
              <label><strong>Employee Count</strong><input type="number" defaultValue={provider.employeeCount} /></label>
            </div>
            <button type="submit" className="button button-primary">Save Changes</button>
          </form>
        </div>

        <div className="settings-card">
          <h3>Contact Information</h3>
          <form className="settings-form">
            <div className="form-grid">
              <label><strong>Contact Person</strong><input defaultValue={provider.contactPerson.name} /></label>
              <label><strong>Role</strong><input defaultValue={provider.contactPerson.role} /></label>
              <label><strong>Email</strong><input type="email" defaultValue={provider.contactPerson.email} /></label>
              <label><strong>Phone</strong><input defaultValue={provider.contactPerson.phone} /></label>
            </div>
            <button type="submit" className="button button-primary">Save Changes</button>
          </form>
        </div>

        <div className="settings-card">
          <h3>Service Areas</h3>
          <div className="service-areas-edit">
            {provider.serviceAreas.map((area, i) => (
              <div key={i} className="area-tag">{area} <button className="remove-btn">×</button></div>
            ))}
            <input type="text" placeholder="Add service area" className="add-area-input" />
            <button className="button button-secondary">Add</button>
          </div>
        </div>

        <div className="settings-card">
          <h3>Notifications</h3>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> New service requests</label>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> Quotation responses</label>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> Assignment updates</label>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> Verification status changes</label>
          <label className="toggle-row"><input type="checkbox" /> Weekly performance summary</label>
        </div>
      </div>
    </div>
  )
}
