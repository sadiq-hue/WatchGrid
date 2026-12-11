'use client'

import { useDeferredValue, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  Database,
  FileCheck2,
  Gauge,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  RadioTower,
  RefreshCw,
  ScrollText,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { apiRequest } from '@/lib/api'

interface AdminOverview {
  generatedAt: string
  organizations: { total: number; active: number; pending: number; suspended: number }
  identities: { users: number; activeUsers: number; activeMembers: number; lockedAccounts: number; accountsWithFailures: number }
  reviews: { pending: number; oldestPendingHours: number | null; reviewedLastSevenDays: number }
  sources: { active: number; degraded: number; enabledConnectors: number; failingConnectors: number; lastSuccessAt: string | null }
  organizationBreakdown: Array<{ type: string; status: string; count: number }>
  recentActivity: Array<{
    id: string
    action: string
    entityTable: string
    entityId: string
    occurredAt: string
    actorName?: string | null
    actorEmail?: string | null
    organizationName?: string | null
  }>
  pendingApplications: Array<{
    id: string
    legalName: string
    organizationType: string
    submittedAt: string
    applicantName?: string | null
    applicantEmail?: string | null
    requestedAccessScope: string[]
  }>
}

interface Readiness { status: string; checks: { database: boolean } }
interface DirectoryOrganization {
  id: string
  legalName: string
  organizationType: string
  status: string
  createdAt: string
  reviewedAt?: string | null
  memberCount: number
  activeMemberCount: number
  ownerId?: string | null
  ownerName?: string | null
  ownerEmail?: string | null
  ownerStatus?: string | null
  ownerLastLoginAt?: string | null
}

export default function AdminPage() {
  const router = useRouter()
  const { user, memberships, accessToken, logout } = useAuth()
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [directory, setDirectory] = useState<DirectoryOrganization[]>([])
  const [readiness, setReadiness] = useState<Readiness | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [directorySearch, setDirectorySearch] = useState('')
  const [directoryStatus, setDirectoryStatus] = useState('all')
  const deferredDirectorySearch = useDeferredValue(directorySearch)
  const internal = memberships.find((membership) => membership.organization_type === 'internal' && membership.organization_status === 'active')
  const canReview = Boolean(internal && (
    internal.role === 'owner'
    || internal.role === 'admin'
    || internal.permissions.includes('organizations:review')
    || internal.permissions.includes('organization:*')
  ))

  async function loadOverview(background = false) {
    if (!accessToken || !canReview) return
    background ? setRefreshing(true) : setLoading(true)
    try {
      const [overviewResponse, readinessResponse, directoryResponse] = await Promise.all([
        apiRequest<AdminOverview>('/api/v1/organizations/admin/overview', {}, accessToken),
        apiRequest<Readiness>('/health/ready'),
        apiRequest<{ organizations: DirectoryOrganization[] }>('/api/v1/organizations/admin/directory?limit=100', {}, accessToken),
      ])
      setOverview(overviewResponse)
      setReadiness(readinessResponse)
      setDirectory(directoryResponse.organizations)
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The control-plane overview could not be loaded.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void loadOverview()
  }, [accessToken, canReview])

  async function handleLogout() {
    await logout()
    router.replace('/auth/login')
  }

  if (!canReview) {
    return (
      <main className="admin-denied">
        <ShieldAlert />
        <span>INTERNAL CONTROL PLANE</span>
        <h1>Administrative permission required</h1>
        <p>This workspace requires an active internal membership with organization review authority.</p>
        <Link href="/command">Return to Command Room</Link>
      </main>
    )
  }

  const organizationTypes = Array.from(new Set(overview?.organizationBreakdown.map((entry) => entry.type) ?? []))
  const visibleOrganizations = directory.filter((organization) => {
    const query = deferredDirectorySearch.trim().toLowerCase()
    const matchesSearch = !query || `${organization.legalName} ${organization.ownerName ?? ''} ${organization.ownerEmail ?? ''}`.toLowerCase().includes(query)
    return matchesSearch && (directoryStatus === 'all' || organization.status === directoryStatus)
  })

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <Link href="/admin" className="admin-brand" aria-label="WatchGrid administration home">
          <span className="admin-brand-mark">WG</span>
          <span><strong>WATCHGRID</strong><small>CONTROL PLANE</small></span>
        </Link>
        <div className="admin-header-status">
          <StatusDot healthy={readiness?.status === 'ok'} />
          <span>{readiness?.status === 'ok' ? 'SYSTEMS OPERATIONAL' : 'STATUS UNCONFIRMED'}</span>
        </div>
        <div className="admin-operator">
          <div><span>PLATFORM ADMINISTRATOR</span><strong>{user?.fullName}</strong></div>
          <button onClick={() => void handleLogout()} aria-label="Sign out"><LogOut /></button>
        </div>
      </header>

      <div className="admin-frame">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-context">
            <span>ACTIVE TENANT</span>
            <strong>{internal?.legal_name}</strong>
            <small>{internal?.role.toUpperCase()} / INTERNAL</small>
          </div>
          <nav aria-label="Administration navigation">
            <a href="#overview" className="active"><LayoutDashboard /> Overview</a>
            <a href="#reviews"><FileCheck2 /> Access governance</a>
            <a href="#organizations"><Building2 /> Organizations</a>
            <a href="#platform"><RadioTower /> Platform health</a>
            <a href="#audit"><ScrollText /> Audit evidence</a>
          </nav>
          <div className="admin-sidebar-links">
            <Link href="/access-reviews"><ShieldCheck /> Review workspace <ArrowRight /></Link>
            <Link href="/command"><Gauge /> Command Room <ArrowRight /></Link>
          </div>
          <div className="admin-sidebar-boundary"><LockKeyhole /><p><strong>Restricted workspace</strong><span>All administrative decisions are attributed and retained in the audit ledger.</span></p></div>
        </aside>

        <section className="admin-content">
          <div className="admin-titlebar" id="overview">
            <div><span>INTERNAL OPERATIONS / ADMINISTRATION</span><h1>Platform oversight</h1><p>Identity, access, organization, and intelligence-feed posture in one accountable workspace.</p></div>
            <button onClick={() => void loadOverview(true)} disabled={refreshing || loading}><RefreshCw className={refreshing ? 'spin' : ''} /> {refreshing ? 'Refreshing' : 'Refresh data'}</button>
          </div>

          {error && <div className="admin-error" role="alert"><AlertTriangle /><div><strong>Control-plane data unavailable</strong><span>{error}</span></div><button onClick={() => void loadOverview()}>Retry</button></div>}

          {loading ? <AdminLoading /> : overview && (
            <>
              <section className="admin-metric-grid" aria-label="Administrative metrics">
                <MetricCard icon={FileCheck2} label="Awaiting review" value={overview.reviews.pending} detail={overview.reviews.oldestPendingHours === null ? 'Queue is clear' : `Oldest item ${formatHours(overview.reviews.oldestPendingHours)}`} tone={overview.reviews.pending > 0 ? 'warning' : 'success'} />
                <MetricCard icon={Building2} label="Active organizations" value={overview.organizations.active} detail={`${overview.organizations.total} registered tenants`} tone="neutral" />
                <MetricCard icon={Users} label="Active identities" value={overview.identities.activeUsers} detail={`${overview.identities.activeMembers} users hold memberships`} tone="neutral" />
                <MetricCard icon={RadioTower} label="Feed connectors" value={overview.sources.enabledConnectors} detail={overview.sources.failingConnectors > 0 ? `${overview.sources.failingConnectors} require attention` : 'No connector failures'} tone={overview.sources.failingConnectors > 0 ? 'danger' : 'success'} />
              </section>

              <section className="admin-panel admin-review-panel" id="reviews">
                <PanelHeading eyebrow="ACCESS GOVERNANCE" title="Action-required queue" detail={`${overview.reviews.reviewedLastSevenDays} decisions recorded in the last seven days`} icon={ShieldCheck} action={<Link href="/access-reviews">Open review workspace <ArrowRight /></Link>} />
                {overview.pendingApplications.length === 0 ? (
                  <div className="admin-empty"><CheckCircle2 /><strong>Review queue clear</strong><span>No organization applications currently require an internal decision.</span></div>
                ) : (
                  <div className="admin-review-list">
                    {overview.pendingApplications.map((application) => (
                      <article key={application.id}>
                        <div className="admin-review-age"><Clock3 /><span>{formatAge(application.submittedAt)}</span></div>
                        <div className="admin-review-main"><strong>{application.legalName}</strong><span>{application.applicantName || 'Primary applicant not supplied'} · {application.applicantEmail || 'Email not supplied'}</span></div>
                        <span className="admin-type-badge">{formatLabel(application.organizationType)}</span>
                        <div className="admin-review-scope">{application.requestedAccessScope?.slice(0, 2).map((scope) => <span key={scope}>{formatLabel(scope)}</span>)}</div>
                        <Link href="/access-reviews" aria-label={`Review ${application.legalName}`}><ArrowRight /></Link>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <div className="admin-two-column">
                <section className="admin-panel" id="platform">
                  <PanelHeading eyebrow="PLATFORM ASSURANCE" title="Operational posture" detail="Live service and security indicators" icon={Activity} />
                  <div className="admin-health-grid">
                    <HealthRow label="API service" detail="Authentication and administration routes" healthy={readiness?.status === 'ok'} value={readiness?.status === 'ok' ? 'Available' : 'Unconfirmed'} icon={Server} />
                    <HealthRow label="Primary database" detail="PostgreSQL readiness probe" healthy={Boolean(readiness?.checks.database)} value={readiness?.checks.database ? 'Connected' : 'Unavailable'} icon={Database} />
                    <HealthRow label="Intelligence sources" detail={`${overview.sources.active} active / ${overview.sources.degraded} degraded`} healthy={overview.sources.degraded === 0} value={overview.sources.degraded === 0 ? 'Healthy' : 'Attention'} icon={RadioTower} />
                    <HealthRow label="Identity controls" detail={`${overview.identities.accountsWithFailures} accounts with recent failures`} healthy={overview.identities.lockedAccounts === 0} value={overview.identities.lockedAccounts === 0 ? 'No lockouts' : `${overview.identities.lockedAccounts} locked`} icon={LockKeyhole} />
                  </div>
                  <div className="admin-freshness"><span>LAST SUCCESSFUL FEED CONTACT</span><strong>{overview.sources.lastSuccessAt ? new Date(overview.sources.lastSuccessAt).toLocaleString() : 'No successful contact recorded'}</strong></div>
                </section>

                <section className="admin-panel" id="organizations">
                  <PanelHeading eyebrow="TENANT PORTFOLIO" title="Organization posture" detail="Status distribution by operating model" icon={Building2} />
                  <div className="admin-org-summary">
                    <div><strong>{overview.organizations.total}</strong><span>TOTAL</span></div>
                    <div><strong>{overview.organizations.pending}</strong><span>PENDING</span></div>
                    <div><strong>{overview.organizations.suspended}</strong><span>SUSPENDED</span></div>
                  </div>
                  <div className="admin-org-breakdown">
                    {organizationTypes.map((type) => {
                      const entries = overview.organizationBreakdown.filter((entry) => entry.type === type)
                      const total = entries.reduce((sum, entry) => sum + entry.count, 0)
                      const active = entries.find((entry) => entry.status === 'active')?.count ?? 0
                      return <div key={type}><div><strong>{formatLabel(type)}</strong><span>{active} active / {total} total</span></div><div className="admin-progress"><i style={{ width: `${total === 0 ? 0 : (active / total) * 100}%` }} /></div></div>
                    })}
                  </div>
                </section>
              </div>

              <section className="admin-panel admin-directory-panel">
                <PanelHeading eyebrow="ORGANIZATION DIRECTORY" title="Tenant administration" detail="Global organization and accountable-owner directory" icon={Building2} />
                <div className="admin-directory-tools">
                  <label><span>SEARCH DIRECTORY</span><input value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} placeholder="Organization, owner, or email" /></label>
                  <label><span>STATUS</span><select value={directoryStatus} onChange={(event) => setDirectoryStatus(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="suspended">Suspended</option><option value="declined">Declined</option><option value="closed">Closed</option></select></label>
                  <span>{visibleOrganizations.length} OF {directory.length} RECORDS</span>
                </div>
                <div className="admin-directory-table-wrap">
                  <table className="admin-directory-table">
                    <thead><tr><th>Organization</th><th>Operating model</th><th>Accountable owner</th><th>Members</th><th>Last owner access</th><th>Status</th></tr></thead>
                    <tbody>
                      {visibleOrganizations.map((organization) => (
                        <tr key={organization.id}>
                          <td><strong>{organization.legalName}</strong><code>{organization.id.slice(0, 12)}</code></td>
                          <td>{formatLabel(organization.organizationType)}</td>
                          <td><strong>{organization.ownerName || 'Owner not assigned'}</strong><span>{organization.ownerEmail || 'No owner email'}</span></td>
                          <td><strong>{organization.activeMemberCount}</strong><span>active / {organization.memberCount} total</span></td>
                          <td>{organization.ownerLastLoginAt ? formatAge(organization.ownerLastLoginAt).replace('waiting', 'ago') : 'Never recorded'}</td>
                          <td><span className={`admin-directory-status ${organization.status}`}>{organization.status.toUpperCase()}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {visibleOrganizations.length === 0 && <div className="admin-directory-empty">No organizations match the current directory filters.</div>}
                </div>
              </section>

              <section className="admin-panel" id="audit">
                <PanelHeading eyebrow="ACCOUNTABILITY LEDGER" title="Recent administrative activity" detail="Latest immutable security and organization events" icon={ScrollText} />
                <div className="admin-audit-list">
                  {overview.recentActivity.map((event) => (
                    <article key={event.id}>
                      <span className="admin-audit-marker"><Activity /></span>
                      <div><strong>{formatLabel(event.action)}</strong><span>{event.organizationName || formatLabel(event.entityTable)} · {event.actorName || event.actorEmail || 'System process'}</span></div>
                      <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time>
                      <code>{event.entityId.slice(0, 12)}</code>
                    </article>
                  ))}
                </div>
              </section>

              <footer className="admin-footer"><span>Snapshot generated {new Date(overview.generatedAt).toLocaleString()}</span><span>WatchGrid internal control plane · Kenya / EAT</span></footer>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

function MetricCard({ icon: Icon, label, value, detail, tone }: { icon: typeof FileCheck2; label: string; value: number; detail: string; tone: 'neutral' | 'success' | 'warning' | 'danger' }) {
  return <article className={`admin-metric-card ${tone}`}><div><span>{label}</span><Icon /></div><strong>{value.toLocaleString()}</strong><p>{detail}</p></article>
}

function PanelHeading({ eyebrow, title, detail, icon: Icon, action }: { eyebrow: string; title: string; detail: string; icon: typeof ShieldCheck; action?: React.ReactNode }) {
  return <header className="admin-panel-heading"><div className="admin-panel-icon"><Icon /></div><div><span>{eyebrow}</span><h2>{title}</h2><p>{detail}</p></div>{action && <div className="admin-panel-action">{action}</div>}</header>
}

function HealthRow({ label, detail, healthy, value, icon: Icon }: { label: string; detail: string; healthy: boolean; value: string; icon: typeof Server }) {
  return <div className="admin-health-row"><Icon /><div><strong>{label}</strong><span>{detail}</span></div><span className={healthy ? 'healthy' : 'attention'}><StatusDot healthy={healthy} /> {value}</span></div>
}

function StatusDot({ healthy }: { healthy: boolean }) {
  return <i className={`admin-status-dot ${healthy ? 'healthy' : 'attention'}`} aria-hidden="true" />
}

function AdminLoading() {
  return <div className="admin-loading"><RefreshCw className="spin" /><strong>Loading control-plane posture</strong><span>Collecting access, identity, organization, and connector status.</span></div>
}

function formatLabel(value: string) {
  return value.replaceAll('_', ' ').replaceAll('.', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatAge(value: string) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 3_600_000))
  if (hours < 1) return 'Under 1 hour'
  if (hours < 24) return `${hours}h waiting`
  return `${Math.floor(hours / 24)}d ${hours % 24}h waiting`
}

function formatHours(value: number) {
  if (value < 1) return 'under 1 hour'
  if (value < 24) return `${Math.floor(value)} hours`
  return `${Math.floor(value / 24)} days`
}
