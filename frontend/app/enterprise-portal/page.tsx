'use client'

import { useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Download,
  FileText,
  Inbox,
  LayoutDashboard,
  MapPin,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import {
  getAssignmentsByEnterprise,
  getEnterpriseById,
  getEnterpriseMetrics,
  getOperationalReportsByEnterprise,
  getServiceRequestsByEnterprise,
  type Assignment,
  type EnterpriseServiceRequest,
} from '@/data/enterprise'
import { useAuth } from '@/auth/AuthProvider'
import { getMembershipForTypes } from '@/auth/access'
import { SignOutButton } from '@/auth/SignOutButton'

type PortalSection = 'overview' | 'sites' | 'requests' | 'assignments' | 'reports' | 'billing'

const navigation: Array<{ id: PortalSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'sites', label: 'Protected sites', icon: Building2 },
  { id: 'requests', label: 'Service requests', icon: Inbox },
  { id: 'assignments', label: 'Assignments', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'billing', label: 'Billing', icon: CircleDollarSign },
]

const enterprise = getEnterpriseById('ENT-001')!
const assignments = getAssignmentsByEnterprise('ENT-001')
const serviceRequests = getServiceRequestsByEnterprise('ENT-001')
const reports = getOperationalReportsByEnterprise('ENT-001')
const metrics = getEnterpriseMetrics('ENT-001')!

const formatCurrency = (amount: number) => new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency: 'KES',
  maximumFractionDigits: 0,
}).format(amount)

const formatDate = (date: string) => new Intl.DateTimeFormat('en-KE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
}).format(new Date(date))

const humanize = (value: string) => value.replaceAll('_', ' ')

export default function EnterprisePortalPage() {
  const { user, memberships } = useAuth()
  const membership = getMembershipForTypes(memberships, ['enterprise'])
  const organizationName = membership?.legal_name ?? 'Enterprise workspace'
  const [section, setSection] = useState<PortalSection>('overview')
  const [mobileNavigation, setMobileNavigation] = useState(false)
  const openRequests = serviceRequests.filter((request) => !['completed', 'cancelled'].includes(request.status))
  const activeAssignments = assignments.filter((assignment) => ['assigned', 'in_progress'].includes(assignment.status))
  const unreadReports = reports.filter((report) => report.status === 'ready')

  function openSection(nextSection: PortalSection) {
    setSection(nextSection)
    setMobileNavigation(false)
  }

  return (
    <main className="enterprise-workspace">
      <aside className={`enterprise-rail ${mobileNavigation ? 'open' : ''}`}>
        <div className="enterprise-rail-brand">
          <div className="enterprise-mark">WG</div>
          <div>
            <strong>WatchGrid</strong>
            <span>Enterprise operations</span>
          </div>
          <button type="button" className="enterprise-mobile-close" onClick={() => setMobileNavigation(false)} aria-label="Close navigation"><X /></button>
        </div>

        <div className="enterprise-account-card">
          <div className="enterprise-account-avatar">{organizationName.charAt(0)}</div>
          <div>
            <strong>{organizationName}</strong>
            <span>{membership?.role ?? 'enterprise member'}</span>
          </div>
          <span className={`enterprise-account-state ${membership?.organization_status}`}>{membership?.organization_status ?? 'pending'}</span>
        </div>

        <nav className="enterprise-navigation" aria-label="Enterprise workspace">
          <span className="enterprise-nav-label">Workspace</span>
          {navigation.map((item) => (
            <button key={item.id} type="button" className={section === item.id ? 'active' : ''} onClick={() => openSection(item.id)}>
              <item.icon />
              <span>{item.label}</span>
              {item.id === 'requests' && openRequests.length > 0 && <b>{openRequests.length}</b>}
              {item.id === 'assignments' && activeAssignments.length > 0 && <b>{activeAssignments.length}</b>}
            </button>
          ))}
        </nav>

        <div className="enterprise-rail-help">
          <ShieldCheck />
          <div><strong>Need security support?</strong><span>Browse verified providers or create a service request.</span></div>
          <Link href="/marketplace">Open marketplace <ArrowRight /></Link>
        </div>

        <div className="enterprise-rail-footer">
          <div><span>Signed in as</span><strong>{user?.email}</strong></div>
          <SignOutButton />
        </div>
      </aside>

      {mobileNavigation && <button className="enterprise-scrim" onClick={() => setMobileNavigation(false)} aria-label="Close navigation" />}

      <section className="enterprise-stage">
        <header className="enterprise-topbar">
          <button type="button" className="enterprise-menu-button" onClick={() => setMobileNavigation(true)} aria-label="Open navigation"><Menu /></button>
          <div className="enterprise-topbar-title">
            <span>Enterprise workspace</span>
            <strong>{navigation.find((item) => item.id === section)?.label}</strong>
          </div>
          <div className="enterprise-topbar-actions">
            <button type="button" className="enterprise-icon-button" aria-label="Search"><Search /></button>
            <button type="button" className="enterprise-icon-button has-alert" aria-label="Notifications"><Bell /></button>
            <Link href="/marketplace/request" className="enterprise-primary-action"><Plus /> New request</Link>
          </div>
        </header>

        <div className="enterprise-content">
          <div className="enterprise-preview-notice">
            <AlertTriangle />
            <span><strong>Workspace preview:</strong> operational records shown here are illustrative until enterprise requests and assignments are connected to the backend.</span>
          </div>

          {section === 'overview' && <Overview organizationName={organizationName} openRequests={openRequests} activeAssignments={activeAssignments} />}
          {section === 'sites' && <Sites />}
          {section === 'requests' && <Requests requests={serviceRequests} />}
          {section === 'assignments' && <Assignments assignments={assignments} />}
          {section === 'reports' && <Reports />}
          {section === 'billing' && <Billing />}
        </div>
      </section>
    </main>
  )
}

function Overview({ organizationName, openRequests, activeAssignments }: {
  organizationName: string
  openRequests: EnterpriseServiceRequest[]
  activeAssignments: Assignment[]
}) {
  const nextCheckpoints = useMemo(() => activeAssignments
    .flatMap((assignment) => assignment.checkpoints
      .filter((checkpoint) => checkpoint.status === 'pending' || checkpoint.status === 'overdue')
      .map((checkpoint) => ({ checkpoint, assignment })))
    .sort((a, b) => new Date(a.checkpoint.scheduledTime).getTime() - new Date(b.checkpoint.scheduledTime).getTime())
    .slice(0, 4), [activeAssignments])

  return (
    <div className="enterprise-section-stack">
      <section className="enterprise-hero">
        <div className="enterprise-hero-copy">
          <span className="enterprise-eyebrow">Security operations brief</span>
          <h1>{organizationName}</h1>
          <p>One view of protected sites, active service teams, pending procurement, and operational evidence.</p>
          <div className="enterprise-hero-actions">
            <Link href="/marketplace/request" className="enterprise-primary-action"><Plus /> Request a service</Link>
            <Link href="/marketplace" className="enterprise-secondary-action">Find a provider <ArrowRight /></Link>
          </div>
        </div>
        <div className="enterprise-readiness">
          <div className="enterprise-readiness-ring"><span>{metrics.personnel.utilizationRate.toFixed(0)}%</span><small>coverage</small></div>
          <div><strong>Operational coverage</strong><span>{metrics.personnel.totalDeployed} personnel deployed across {metrics.sites.active} active sites</span></div>
        </div>
      </section>

      <section className="enterprise-kpi-grid">
        <Metric icon={Activity} label="Active assignments" value={activeAssignments.length.toString()} note={`${metrics.assignments.completionRate.toFixed(0)}% completion rate`} tone="blue" />
        <Metric icon={Building2} label="Protected sites" value={metrics.sites.active.toString()} note={`${metrics.sites.total} sites registered`} tone="green" />
        <Metric icon={Inbox} label="Open requests" value={openRequests.length.toString()} note="Awaiting review or quotation" tone="amber" />
        <Metric icon={CircleDollarSign} label="Quarter spend" value={formatCurrency(metrics.costs.total)} note={`${metrics.costs.budgetUtilization}% of budget`} tone="navy" />
      </section>

      <section className="enterprise-overview-grid">
        <div className="enterprise-panel enterprise-operations-panel">
          <PanelHeading eyebrow="Live operations" title="Active assignments" action="assignments" />
          <div className="enterprise-assignment-list">
            {activeAssignments.map((assignment) => {
              const site = enterprise.sites.find((candidate) => candidate.id === assignment.siteId)
              const onSite = assignment.personnel.filter((person) => person.status === 'on_site').length
              return (
                <article key={assignment.id} className="enterprise-assignment-row">
                  <span className={`enterprise-priority-dot ${assignment.priority}`} />
                  <div className="enterprise-row-main"><strong>{assignment.title}</strong><span><MapPin /> {site?.name ?? assignment.location.city}</span></div>
                  <div className="enterprise-row-people"><Users /><strong>{onSite}/{assignment.personnel.length}</strong><span>on site</span></div>
                  <span className={`enterprise-status ${assignment.status}`}>{humanize(assignment.status)}</span>
                  <ChevronRight />
                </article>
              )
            })}
          </div>
        </div>

        <div className="enterprise-panel enterprise-next-panel">
          <PanelHeading eyebrow="Today" title="Next checkpoints" />
          <div className="enterprise-timeline">
            {nextCheckpoints.length ? nextCheckpoints.map(({ checkpoint, assignment }) => (
              <article key={checkpoint.id} className={checkpoint.status === 'overdue' ? 'overdue' : ''}>
                <div className="enterprise-timeline-time"><Clock3 /><span>{new Date(checkpoint.scheduledTime).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}</span></div>
                <div><strong>{checkpoint.title}</strong><span>{assignment.title}</span></div>
              </article>
            )) : <EmptyLine text="No checkpoints require attention." />}
          </div>
        </div>
      </section>

      <section className="enterprise-overview-grid lower">
        <div className="enterprise-panel">
          <PanelHeading eyebrow="Portfolio" title="Site risk posture" action="sites" />
          <div className="enterprise-risk-list">
            {enterprise.sites.map((site) => (
              <article key={site.id}>
                <div className={`enterprise-risk-icon ${site.riskProfile.level}`}><Building2 /></div>
                <div><strong>{site.name}</strong><span>{site.city} · {humanize(site.type)}</span></div>
                <span className={`enterprise-risk-label ${site.riskProfile.level}`}>{site.riskProfile.level}</span>
              </article>
            ))}
          </div>
        </div>

        <div className="enterprise-panel enterprise-spend-panel">
          <PanelHeading eyebrow="Budget" title="Security spend" />
          <div className="enterprise-spend-total"><span>Current period</span><strong>{formatCurrency(metrics.costs.total)}</strong></div>
          <div className="enterprise-budget-track"><i style={{ width: `${metrics.costs.budgetUtilization}%` }} /></div>
          <div className="enterprise-budget-meta"><span>{metrics.costs.budgetUtilization}% utilized</span><span>{formatCurrency(metrics.costs.averagePerAssignment)} average / assignment</span></div>
          <div className="enterprise-category-spend">
            {Object.entries(metrics.costs.byCategory).map(([category, value]) => (
              <div key={category}><span>{humanize(category)}</span><strong>{formatCurrency(value)}</strong></div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

function Metric({ icon: Icon, label, value, note, tone }: { icon: typeof Activity; label: string; value: string; note: string; tone: string }) {
  return <article className={`enterprise-kpi ${tone}`}><div className="enterprise-kpi-icon"><Icon /></div><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function PanelHeading({ eyebrow, title }: { eyebrow: string; title: string; action?: PortalSection }) {
  return <header className="enterprise-panel-heading"><div><span>{eyebrow}</span><h2>{title}</h2></div><button type="button" aria-label={`View ${title}`}><ArrowRight /></button></header>
}

function Sites() {
  return (
    <SectionFrame eyebrow="Security footprint" title="Protected sites" description="Review risk posture, active teams, and security requirements across every location." action={<button className="enterprise-primary-action"><Plus /> Add site</button>}>
      <div className="enterprise-site-grid">
        {enterprise.sites.map((site) => (
          <article key={site.id} className="enterprise-site-card">
            <div className="enterprise-site-map"><MapPin /><span>{site.city}</span><b>{site.coordinates[1].toFixed(3)}, {site.coordinates[0].toFixed(3)}</b></div>
            <div className="enterprise-site-body">
              <div className="enterprise-site-title"><div><span>{humanize(site.type)}</span><h3>{site.name}</h3></div><span className={`enterprise-risk-label ${site.riskProfile.level}`}>{site.riskProfile.level} risk</span></div>
              <p>{site.address}</p>
              <div className="enterprise-site-stats"><div><strong>{site.activeAssignments.length}</strong><span>assignments</span></div><div><strong>{site.securityRequirements.personnelMin}-{site.securityRequirements.personnelMax}</strong><span>personnel</span></div><div><strong>{site.securityRequirements.categories.length}</strong><span>services</span></div></div>
              <footer><span>Assessed {formatDate(site.riskProfile.lastAssessment)}</span><button type="button">View site <ChevronRight /></button></footer>
            </div>
          </article>
        ))}
      </div>
    </SectionFrame>
  )
}

function Requests({ requests }: { requests: EnterpriseServiceRequest[] }) {
  return (
    <SectionFrame eyebrow="Procurement" title="Service requests" description="Track requirements from initial review through provider selection." action={<Link href="/marketplace/request" className="enterprise-primary-action"><Plus /> New request</Link>}>
      <div className="enterprise-table-card">
        <div className="enterprise-table-toolbar"><div className="enterprise-search"><Search /><input placeholder="Search requests" aria-label="Search requests" /></div><button type="button">All statuses</button></div>
        <div className="enterprise-request-list">
          {requests.map((request) => (
            <article key={request.id}>
              <div className={`enterprise-request-icon ${request.urgency}`}><Inbox /></div>
              <div className="enterprise-row-main"><span>{request.id} · {humanize(request.categoryId)}</span><strong>{request.title}</strong><small>{request.description}</small></div>
              <div className="enterprise-request-budget"><span>Budget</span><strong>{request.budget ? `${formatCurrency(request.budget.min)} – ${formatCurrency(request.budget.max)}` : 'Not set'}</strong></div>
              <div className="enterprise-request-quotes"><span>Quotations</span><strong>{request.quotations.length}</strong></div>
              <span className={`enterprise-status ${request.status}`}>{humanize(request.status)}</span>
              <button type="button" className="enterprise-row-action"><ChevronRight /></button>
            </article>
          ))}
        </div>
      </div>
    </SectionFrame>
  )
}

function Assignments({ assignments: assignmentRecords }: { assignments: Assignment[] }) {
  return (
    <SectionFrame eyebrow="Operations" title="Assignments" description="Monitor providers, deployment coverage, checkpoints, and delivery status.">
      <div className="enterprise-assignment-grid">
        {assignmentRecords.map((assignment) => {
          const completedCheckpoints = assignment.checkpoints.filter((checkpoint) => checkpoint.status === 'completed').length
          const progress = assignment.checkpoints.length ? (completedCheckpoints / assignment.checkpoints.length) * 100 : 0
          return (
            <article key={assignment.id} className="enterprise-assignment-card">
              <header><div><span>{assignment.id}</span><h3>{assignment.title}</h3></div><span className={`enterprise-status ${assignment.status}`}>{humanize(assignment.status)}</span></header>
              <p>{assignment.description}</p>
              <div className="enterprise-assignment-meta"><span><MapPin /> {assignment.location.city}</span><span><Users /> {assignment.personnel.length} personnel</span><span><CalendarDays /> {formatDate(assignment.scheduledEnd)}</span></div>
              <div className="enterprise-progress"><div><span>Checkpoint progress</span><strong>{completedCheckpoints}/{assignment.checkpoints.length}</strong></div><div className="enterprise-progress-track"><i style={{ width: `${progress}%` }} /></div></div>
              <footer><span className={`enterprise-priority ${assignment.priority}`}>{assignment.priority} priority</span><button type="button">Open assignment <ArrowRight /></button></footer>
            </article>
          )
        })}
      </div>
    </SectionFrame>
  )
}

function Reports() {
  return (
    <SectionFrame eyebrow="Evidence" title="Reports" description="Operational records, performance reviews, and site-security summaries." action={<button className="enterprise-secondary-action"><Plus /> Generate report</button>}>
      <div className="enterprise-report-grid">
        {reports.map((report) => (
          <article key={report.id} className="enterprise-report-card">
            <div className="enterprise-report-icon"><FileText /></div>
            <div><span>{humanize(report.type)} · {report.format.toUpperCase()}</span><h3>{report.title}</h3><p>{formatDate(report.period.start)} – {formatDate(report.period.end)}</p></div>
            <div className="enterprise-report-summary"><span>{report.summary.totalAssignments} assignments</span><span>{formatCurrency(report.summary.totalCost)}</span><span>{report.summary.incidentsCount} incidents</span></div>
            <footer><span className={`enterprise-status ${report.status}`}>{report.status}</span><button type="button" disabled={report.status !== 'ready'}><Download /> Download</button></footer>
          </article>
        ))}
      </div>
    </SectionFrame>
  )
}

function Billing() {
  const invoices = assignments.filter((assignment) => assignment.payment)
  const outstanding = invoices.filter((assignment) => assignment.payment?.status === 'pending' || assignment.payment?.status === 'partial')
  return (
    <SectionFrame eyebrow="Finance" title="Billing" description="See assignment charges, invoice status, and current security spend.">
      <div className="enterprise-billing-summary">
        <Metric icon={CircleDollarSign} label="Total billed" value={formatCurrency(invoices.reduce((total, assignment) => total + (assignment.payment?.amount ?? 0), 0))} note="Current assignment portfolio" tone="navy" />
        <Metric icon={CheckCircle2} label="Paid invoices" value={invoices.filter((assignment) => assignment.payment?.status === 'paid').length.toString()} note="Settled successfully" tone="green" />
        <Metric icon={Clock3} label="Outstanding" value={outstanding.length.toString()} note={outstanding.length ? 'Action may be required' : 'No overdue balance'} tone="amber" />
      </div>
      <div className="enterprise-table-card enterprise-invoices">
        <header><span>Assignment</span><span>Due date</span><span>Amount</span><span>Status</span><span /></header>
        {invoices.map((assignment) => (
          <article key={assignment.id}><div><strong>{assignment.title}</strong><span>{assignment.id}</span></div><span>{formatDate(assignment.payment!.dueDate)}</span><strong>{formatCurrency(assignment.payment!.amount)}</strong><span className={`enterprise-status ${assignment.payment!.status}`}>{assignment.payment!.status}</span><button type="button"><Download /></button></article>
        ))}
      </div>
    </SectionFrame>
  )
}

function SectionFrame({ eyebrow, title, description, action, children }: { eyebrow: string; title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return <section className="enterprise-section"><header className="enterprise-section-header"><div><span>{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</header>{children}</section>
}

function EmptyLine({ text }: { text: string }) {
  return <div className="enterprise-empty-line"><CheckCircle2 /><span>{text}</span></div>
}
