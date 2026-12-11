'use client'

import { useState } from 'react'
import { Users, FileText, DollarSign, Star, CheckCircle, XCircle, Clock as ClockIcon, ArrowRight, Menu, X, Bell, Settings, BarChart3, Inbox, Send, Layers, MessageSquare, CreditCard, History, Download, Eye, MapPin, Calendar, ChevronUp, ChevronDown, ShieldCheck } from 'lucide-react'
import { SAMPLE_REQUESTS, SAMPLE_QUOTATIONS, SAMPLE_ASSIGNMENTS, SAMPLE_PROVIDERS, getQuotationsByRequest } from '@/data/marketplace'
import Link from 'next/link'
import { useAuth } from '@/auth/AuthProvider'
import { getMembershipForTypes } from '@/auth/access'
import { SignOutButton } from '@/auth/SignOutButton'

type PortalTab = 'dashboard' | 'requests' | 'quotations' | 'assignments' | 'messages' | 'billing' | 'history' | 'settings'

const navItems: Array<{ id: PortalTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'requests', label: 'My Requests', icon: Inbox },
  { id: 'quotations', label: 'Quotations', icon: Send },
  { id: 'assignments', label: 'Assignments', icon: Users },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings }
]

const customerId = 'CUST-001'
const customerRequests = SAMPLE_REQUESTS.filter(r => r.customerId === customerId)
const customerQuotes = SAMPLE_QUOTATIONS.filter(q => customerRequests.some(r => r.id === q.requestId))
const customerAssignments = SAMPLE_ASSIGNMENTS.filter(a => a.customerId === customerId)
const totalSpend = customerAssignments
  .filter(assignment => assignment.payment?.status === 'paid')
  .reduce((sum, assignment) => sum + (assignment.payment?.amount ?? 0), 0)
const outstandingBalance = customerAssignments
  .filter(assignment => assignment.payment && assignment.payment.status !== 'paid' && assignment.payment.status !== 'refunded')
  .reduce((sum, assignment) => sum + (assignment.payment?.amount ?? 0), 0)

const formatCurrency = (amount: number, currency = 'KES') => new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency,
  maximumFractionDigits: 0,
}).format(amount)

const getProviderName = (providerId: string) => {
  const provider = SAMPLE_PROVIDERS.find(candidate => candidate.id === providerId)
  return provider?.tradingName ?? provider?.companyName ?? 'Assigned security provider'
}

export default function ClientPortalPage() {
  const { user, memberships } = useAuth()
  const accountMembership = getMembershipForTypes(memberships, ['individual'])
  const organizationName = accountMembership?.legal_name ?? 'Individual Account'
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  function openTab(tab: PortalTab) {
    setActiveTab(tab)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className="client-portal-shell">
      <aside className={`portal-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="sidebar-logo">WATCHGRID</span>
            <span className="sidebar-badge">CLIENT PORTAL</span>
          </div>
          <button type="button" className="mobile-close" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation"><X /></button>
        </div>
        <nav className="sidebar-nav" role="tablist" aria-label="Client portal sections">
          {navItems.map(item => (
            <button
              key={item.id}
              role="tab"
              id={`tab-${item.id}`}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => openTab(item.id)}
              aria-selected={activeTab === item.id}
              aria-controls={`panel-${item.id}`}
              tabIndex={activeTab === item.id ? 0 : -1}
            >
              <item.icon size={18} aria-hidden="true" />
              <span>{item.label}</span>
              {item.id === 'requests' && customerRequests.filter(r => r.status === 'quotations_received').length > 0 && (
                <span className="nav-badge" aria-label={`${customerRequests.filter(r => r.status === 'quotations_received').length} quotes received`}>{customerRequests.filter(r => r.status === 'quotations_received').length}</span>
              )}
              {item.id === 'assignments' && customerAssignments.filter(a => a.status === 'in_progress').length > 0 && (
                <span className="nav-badge" aria-label={`${customerAssignments.filter(a => a.status === 'in_progress').length} active assignments`}>{customerAssignments.filter(a => a.status === 'in_progress').length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="customer-mini">
            <div className="mini-avatar">{organizationName.slice(0, 2).toUpperCase()}</div>
            <div>
              <strong>{organizationName}</strong>
              <span className="customer-type">{accountMembership?.role ?? 'Individual'}</span>
            </div>
          </div>
          <div className="sidebar-actions">
            <SignOutButton />
          </div>
        </div>
      </aside>

      {mobileMenuOpen && <button type="button" className="client-portal-scrim" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation" />}

      <header className="portal-header">
        <button type="button" className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation"><Menu /></button>
        <div className="header-title">
          <h1>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h1>
          <p>Client Portal — {organizationName}</p>
        </div>
        <div className="header-actions">
          <button type="button" className="icon-btn client-notification-button" title="Notifications" aria-label="Notifications"><Bell /><i /></button>
          <Link href="/marketplace" className="button button-ghost"><ArrowRight /> Marketplace</Link>
        </div>
      </header>

      <div className="portal-main">
        <div
          role="tabpanel"
          id="panel-dashboard"
          aria-labelledby="tab-dashboard"
          hidden={activeTab !== 'dashboard'}
        >
          {activeTab === 'dashboard' && <DashboardTab organizationName={organizationName} onNavigate={openTab} />}
        </div>
        <div
          role="tabpanel"
          id="panel-requests"
          aria-labelledby="tab-requests"
          hidden={activeTab !== 'requests'}
        >
          {activeTab === 'requests' && <RequestsTab />}
        </div>
        <div
          role="tabpanel"
          id="panel-quotations"
          aria-labelledby="tab-quotations"
          hidden={activeTab !== 'quotations'}
        >
          {activeTab === 'quotations' && <QuotationsTab />}
        </div>
        <div
          role="tabpanel"
          id="panel-assignments"
          aria-labelledby="tab-assignments"
          hidden={activeTab !== 'assignments'}
        >
          {activeTab === 'assignments' && <AssignmentsTab />}
        </div>
        <div
          role="tabpanel"
          id="panel-messages"
          aria-labelledby="tab-messages"
          hidden={activeTab !== 'messages'}
        >
          {activeTab === 'messages' && <MessagesTab />}
        </div>
        <div
          role="tabpanel"
          id="panel-billing"
          aria-labelledby="tab-billing"
          hidden={activeTab !== 'billing'}
        >
          {activeTab === 'billing' && <BillingTab />}
        </div>
        <div
          role="tabpanel"
          id="panel-history"
          aria-labelledby="tab-history"
          hidden={activeTab !== 'history'}
        >
          {activeTab === 'history' && <HistoryTab />}
        </div>
        <div
          role="tabpanel"
          id="panel-settings"
          aria-labelledby="tab-settings"
          hidden={activeTab !== 'settings'}
        >
          {activeTab === 'settings' && <SettingsTab organizationName={organizationName} fullName={user?.fullName ?? ''} email={user?.email ?? ''} />}
        </div>
      </div>
    </main>
  )
}

function DashboardTab({ organizationName, onNavigate }: { organizationName: string; onNavigate: (tab: PortalTab) => void }) {
  return (
    <div className="tab-content">
      <section className="client-overview-hero">
        <div>
          <span><ShieldCheck /> Client security workspace</span>
          <h2>Welcome back, {organizationName}</h2>
          <p>Track service requests, compare verified quotations, and follow active security assignments from one workspace.</p>
          <div>
            <Link href="/marketplace/request" className="button button-primary">New service request <ArrowRight /></Link>
            <Link href="/marketplace" className="button client-hero-secondary">Browse marketplace</Link>
          </div>
        </div>
        <aside>
          <span>Account overview</span>
          <strong>{customerAssignments.filter(a => a.status === 'in_progress' || a.status === 'scheduled').length}</strong>
          <small>active assignments</small>
          <p>{customerQuotes.filter(quote => quote.status === 'sent').length} quotations await review</p>
        </aside>
      </section>

      <div className="client-preview-notice"><ShieldCheck /><span><strong>Workspace preview:</strong> service records shown here are illustrative until client requests and assignments are connected to the backend.</span></div>

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-icon"><Inbox /></div>
          <div className="metric-info">
            <span className="metric-value">{customerRequests.length}</span>
            <span className="metric-label">Total Requests</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Send /></div>
          <div className="metric-info">
            <span className="metric-value">{customerQuotes.length}</span>
            <span className="metric-label">Quotations Received</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Users /></div>
          <div className="metric-info">
            <span className="metric-value">{customerAssignments.filter(a => a.status === 'in_progress' || a.status === 'scheduled').length}</span>
            <span className="metric-label">Active Assignments</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><CheckCircle /></div>
          <div className="metric-info">
            <span className="metric-value">{customerAssignments.filter(a => a.status === 'completed').length}</span>
            <span className="metric-label">Completed</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><DollarSign /></div>
          <div className="metric-info">
            <span className="metric-value">{formatCurrency(totalSpend)}</span>
            <span className="metric-label">Paid Spend</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon"><Star /></div>
          <div className="metric-info">
            <span className="metric-value">4.8</span>
            <span className="metric-label">Avg Provider Rating</span>
          </div>
        </div>
      </div>

      <div className="dashboard-sections">
        <div className="section-card">
          <div className="section-header">
            <h3>Recent Requests</h3>
            <button type="button" className="view-all" onClick={() => onNavigate('requests')}>View all</button>
          </div>
          <div className="request-list">
            {customerRequests.slice(0, 3).map(req => (
              <div key={req.id} className="request-row">
                <div className="req-info">
                  <strong>{req.title}</strong>
                  <span>{req.categoryId.replace('-', ' ')} · {req.eventDetails?.city}</span>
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
            <button type="button" className="view-all" onClick={() => onNavigate('assignments')}>View all</button>
          </div>
          <div className="assignment-list">
            {customerAssignments.filter(a => a.status === 'scheduled' || a.status === 'in_progress').slice(0, 3).map(asg => (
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
            {customerAssignments.filter(a => a.status === 'scheduled' || a.status === 'in_progress').length === 0 && <p className="empty-state">No upcoming assignments</p>}
          </div>
        </div>
      </div>

      <div className="section-card full-width">
        <div className="section-header">
          <h3>Quick Actions</h3>
        </div>
        <div className="quick-actions">
          <Link href="/marketplace/request" className="action-btn">
            <Send /> Submit New Request
          </Link>
          <Link href="/marketplace" className="action-btn">
            <Layers /> Browse Services
          </Link>
          <button type="button" className="action-btn" onClick={() => onNavigate('billing')}><CreditCard /> View Invoices</button>
          <button type="button" className="action-btn" onClick={() => onNavigate('history')}><History /> Service History</button>
        </div>
      </div>
    </div>
  )
}

function RequestsTab() {
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null)
  return (
    <div className="tab-content">
      <div className="tab-header">
        <h2>My Requests</h2>
        <Link href="/marketplace/request" className="button button-primary"><ArrowRight /> New Request</Link>
      </div>
      <div className="requests-list">
        {customerRequests.map(req => {
          const quotes = getQuotationsByRequest(req.id)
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
                    {quotes.length > 0 && <span className="quotes-badge">{quotes.length} quote{quotes.length !== 1 ? 's' : ''}</span>}
                  </div>
                </div>
                <div className="req-meta">
                  <span><MapPin /> {req.eventDetails?.venue}, {req.eventDetails?.city}</span>
                  <span><Calendar /> {new Date(req.eventDetails?.startDate || '').toLocaleDateString()}</span>
                  <span><Users /> {req.serviceRequirements?.personnelCount} personnel</span>
                  <span><DollarSign /> {req.budget?.min.toLocaleString()}-{req.budget?.max.toLocaleString()} {req.budget?.currency}</span>
                  <span className={`urgency-${req.urgency}`}>{req.urgency}</span>
                </div>
                <span className="expand-toggle">{expandedRequest === req.id ? <ChevronUp /> : <ChevronDown />}</span>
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
                  </div>
                  <div className="expanded-section">
                    <h4>Quotations Received ({quotes.length})</h4>
                    {quotes.length === 0 ? (
                      <p className="empty-state">No quotations received yet. Providers typically respond within 24-48 hours.</p>
                    ) : (
                      <div className="quotations-list">
                        {quotes.map(quo => (
                          <div key={quo.id} className="quotation-card">
                            <div className="quo-header">
                              <strong>{quo.providerName}</strong>
                              <span className={`status-badge ${quo.status}`}>{quo.status}</span>
                            </div>
                            <div className="quo-details">
                              <span><strong>Amount:</strong> {quo.pricing.amount.toLocaleString()} {quo.pricing.currency}</span>
                              <span><strong>Personnel:</strong> {quo.personnel.count}</span>
                              <span><strong>Expires:</strong> {new Date(quo.expiresAt).toLocaleDateString()}</span>
                            </div>
                            <div className="quo-breakdown">
                              {quo.pricing.breakdown.map((item, i) => (
                                <div key={i} className="breakdown-item">
                                  <span>{item.item}</span>
                                  <span>{item.quantity} × {item.unitPrice.toLocaleString()} = {item.total.toLocaleString()} {quo.pricing.currency}</span>
                                </div>
                              ))}
                            </div>
                            <div className="quo-actions">
                              {quo.status === 'sent' && (
                                <>
                                  <button className="button button-primary"><CheckCircle /> Accept</button>
                                  <button className="button button-outline"><XCircle /> Decline</button>
                                </>
                              )}
                              {quo.status === 'accepted' && <span className="accepted-badge"><CheckCircle /> Accepted — Assignment being scheduled</span>}
                              <button className="button button-ghost"><Eye /> View Details</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="expanded-section">
                    <h4>Request Timeline</h4>
                    <div className="timeline">
                      <div className="timeline-item"><span className="time">{new Date(req.submittedAt).toLocaleString()}</span><span>Request submitted</span></div>
                      {req.status !== 'submitted' && <div className="timeline-item"><span className="time">{new Date(req.updatedAt).toLocaleString()}</span><span>Status updated to {req.status.replace('_', ' ')}</span></div>}
                      {quotes.length > 0 && <div className="timeline-item"><span className="time">{new Date(quotes[0].submittedAt).toLocaleString()}</span><span>First quotation received from {quotes[0].providerName}</span></div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
           )
         })}
      </div>
    </div>
  )
}

function QuotationsTab() {
  return (
    <div className="tab-content">
      <h2>All Quotations</h2>
      <div className="quotations-table">
        <table>
          <thead>
            <tr>
              <th>Request</th>
              <th>Provider</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Submitted</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {customerQuotes.map(quo => {
              const req = SAMPLE_REQUESTS.find(r => r.id === quo.requestId)
              return (
                <tr key={quo.id}>
                  <td><strong>{req?.title || quo.requestId}</strong></td>
                  <td>{quo.providerName}</td>
                  <td>{quo.pricing.amount.toLocaleString()} {quo.pricing.currency}</td>
                  <td><span className={`status-badge ${quo.status}`}>{quo.status}</span></td>
                  <td>{new Date(quo.submittedAt).toLocaleDateString()}</td>
                  <td>{new Date(quo.expiresAt).toLocaleDateString()}</td>
                  <td>
                    <div className="action-btns">
                      <button className="icon-btn" title="View"><Eye /></button>
                      {quo.status === 'sent' && (
                        <>
                          <button className="icon-btn success" title="Accept"><CheckCircle /></button>
                          <button className="icon-btn danger" title="Decline"><XCircle /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {customerQuotes.length === 0 && <p className="empty-state">No quotations received yet</p>}
      </div>
    </div>
  )
}

function AssignmentsTab() {
  const [expandedAssignment, setExpandedAssignment] = useState<string | null>(null)
  return (
    <div className="tab-content">
      <h2>Assignments</h2>
      <div className="assignments-list">
        {customerAssignments.map(asg => (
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
                <span><Calendar /> {new Date(asg.scheduledStart).toLocaleDateString()}</span>
                <span><ClockIcon /> {new Date(asg.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                <span><Users /> {asg.personnel.length} personnel</span>
              </div>
              <span className="expand-toggle">{expandedAssignment === asg.id ? <ChevronUp /> : <ChevronDown />}</span>
            </div>

            {expandedAssignment === asg.id && (
              <div className="assignment-expanded">
                <div className="expanded-grid">
                    <div className="expanded-section">
                      <h4>Provider</h4>
                       <p><strong>{getProviderName(asg.providerId)}</strong></p>
                    <p>Team Leader: James Ochieng</p>
                    <p>Deputy: Mary Wambui</p>
                  </div>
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
                        <span>{new Date(cp.scheduledTime).toLocaleString()}</span>
                        <span>{cp.status}</span>
                      </div>
                    ))}
                  </div>
                  <div className="expanded-section">
                    <h4>Equipment</h4>
                    <ul>{asg.equipment.map(e => <li key={e}>{e}</li>)}</ul>
                  </div>
                  <div className="expanded-section">
                    <h4>Reports</h4>
                    {asg.reports.length > 0 ? (
                      <div className="reports-list">
                        {asg.reports.map(r => (
                          <div key={r.id} className="report-item">
                            <span><strong>{r.type}</strong>: {r.title}</span>
                            <span>{new Date(r.submittedAt).toLocaleString()}</span>
                            <button className="icon-btn"><Download /></button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="empty-state">No reports submitted yet</p>
                    )}
                    <button className="button button-outline"><FileText /> Request Report</button>
                  </div>
                </div>
                <div className="assignment-actions">
                  {asg.status === 'in_progress' && <button className="button button-primary"><CheckCircle /> Mark Complete</button>}
                  <button className="button button-outline"><MessageSquare /> Message Provider</button>
                  <button className="button button-outline"><Star /> Leave Feedback</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function MessagesTab() {
  return (
    <div className="tab-content">
      <h2>Messages</h2>
      <div className="messages-layout">
        <div className="messages-sidebar">
          {customerAssignments.filter(a => a.status === 'in_progress' || a.status === 'scheduled').map(asg => (
            <div key={asg.id} className="message-thread">
              <strong>{asg.title}</strong>
               <span>{getProviderName(asg.providerId)}</span>
              <small>Last: 2 hours ago</small>
            </div>
          ))}
          {customerAssignments.filter(a => a.status === 'in_progress' || a.status === 'scheduled').length === 0 && (
            <p className="empty-state">No active conversations</p>
          )}
        </div>
        <div className="messages-main">
          <p className="empty-state">Select a conversation to view messages</p>
        </div>
      </div>
    </div>
  )
}

function BillingTab() {
  const paidThisMonth = customerAssignments
    .filter(assignment => assignment.payment?.status === 'paid' && assignment.payment.paidAt && new Date(assignment.payment.paidAt).getMonth() === new Date().getMonth())
    .reduce((sum, assignment) => sum + (assignment.payment?.amount ?? 0), 0)

  return (
    <div className="tab-content">
      <h2>Billing & Invoices</h2>
      <div className="billing-summary">
        <div className="summary-card">
          <h3>Outstanding</h3>
          <div className="amount">{formatCurrency(outstandingBalance)}</div>
        </div>
        <div className="summary-card">
          <h3>Paid This Month</h3>
          <div className="amount">{formatCurrency(paidThisMonth)}</div>
        </div>
        <div className="summary-card">
          <h3>Total Paid</h3>
          <div className="amount">{formatCurrency(totalSpend)}</div>
        </div>
      </div>
      <div className="invoices-table">
        <table>
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Assignment</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Payment Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {customerAssignments.filter(a => a.payment).map(asg => (
              <tr key={asg.id}>
                <td>INV-{asg.id.slice(-6)}</td>
                <td>{asg.title}</td>
                <td>{asg.payment?.amount.toLocaleString()} {asg.payment?.currency}</td>
                <td><span className={`status-badge ${asg.payment?.status}`}>{asg.payment?.status}</span></td>
                <td>{asg.payment?.paidAt ? new Date(asg.payment.paidAt).toLocaleDateString() : '—'}</td>
                <td><div className="action-btns"><button className="icon-btn"><Eye /></button><button className="icon-btn"><Download /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function HistoryTab() {
  return (
    <div className="tab-content">
      <h2>Service History</h2>
      <div className="history-list">
        {customerAssignments.filter(a => a.status === 'completed').map(asg => (
          <div key={asg.id} className="history-item">
            <div className="history-main">
              <h3>{asg.title}</h3>
              <p>{asg.location.city}, {asg.location.country} · {new Date(asg.scheduledStart).toLocaleDateString()}</p>
            </div>
            <div className="history-meta">
              <span><Users /> {asg.personnel.length} personnel</span>
              <span><DollarSign /> {asg.payment?.amount.toLocaleString()} {asg.payment?.currency}</span>
              <span><Star /> {asg.feedback?.customerRating || 'Not rated'}</span>
            </div>
            <div className="history-actions">
              <button className="button button-ghost"><Eye /> View Details</button>
              {!asg.feedback?.customerRating && <button className="button button-primary"><Star /> Leave Feedback</button>}
            </div>
          </div>
        ))}
        {customerAssignments.filter(a => a.status === 'completed').length === 0 && <p className="empty-state">No completed assignments yet</p>}
      </div>
    </div>
  )
}

function SettingsTab({ organizationName, fullName, email }: { organizationName: string; fullName: string; email: string }) {
  const [saved, setSaved] = useState(false)

  return (
    <div className="tab-content">
      <h2>Settings</h2>
      <div className="settings-sections">
        <div className="settings-card">
          <h3>Profile</h3>
          <form className="settings-form" onSubmit={(event) => { event.preventDefault(); setSaved(true) }}>
            <div className="form-grid">
              <label><strong>Account</strong><input defaultValue={organizationName} /></label>
              <label><strong>Contact Name</strong><input defaultValue={fullName} /></label>
              <label><strong>Email</strong><input type="email" defaultValue={email} /></label>
              <label><strong>Phone</strong><input placeholder="Add phone number" /></label>
              <label className="wide"><strong>Address</strong><input placeholder="Add billing or service address" /></label>
            </div>
            <button type="submit" className="button button-primary">Save Changes</button>
            {saved && <span className="client-settings-saved" role="status"><CheckCircle /> Preferences saved for this session</span>}
          </form>
        </div>

        <div className="settings-card">
          <h3>Notifications</h3>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> New quotations</label>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> Assignment updates</label>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> Provider messages</label>
          <label className="toggle-row"><input type="checkbox" defaultChecked /> Invoice reminders</label>
          <label className="toggle-row"><input type="checkbox" /> Weekly summary</label>
        </div>

        <div className="settings-card">
          <h3>Security</h3>
          <button className="button button-outline">Change Password</button>
          <button className="button button-outline">Enable 2FA</button>
          <button className="button button-outline danger">Revoke All Sessions</button>
        </div>
      </div>
    </div>
  )
}
