'use client'

import { useDeferredValue, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  History,
  IdCard,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { apiRequest } from '@/lib/api'

type ReviewStatus = 'pending' | 'active' | 'suspended' | 'declined' | 'closed'
type Decision = 'approve' | 'decline' | 'suspend'
type OrganizationTypeFilter = 'all' | 'intelligence_customer' | 'enterprise' | 'security_provider' | 'data_partner'

interface AccessApplication {
  id: string
  legalName: string
  tradingName?: string | null
  organizationType: string
  status: ReviewStatus
  registrationNumber?: string | null
  intendedUse?: string | null
  requestedAccessScope: string[]
  reviewNote?: string | null
  reviewedAt?: string | null
  submittedAt: string
  defaultCurrency?: string
  timezone?: string
  applicantUserId?: string | null
  applicantName?: string | null
  applicantEmail?: string | null
  applicantPhone?: string | null
  reviewerName?: string | null
  reviewerEmail?: string | null
  history?: Array<{ id: string; action: string; occurredAt: string; metadata: Record<string, unknown> }>
}

const statusOptions: Array<{ value: ReviewStatus | 'all'; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'active', label: 'Approved' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'declined', label: 'Declined' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All records' },
]

export default function AccessReviewsPage() {
  const { memberships, accessToken, user } = useAuth()
  const internal = memberships.find((membership) => membership.organization_type === 'internal' && membership.organization_status === 'active')
  const canReview = Boolean(internal && (internal.role === 'owner' || internal.role === 'admin' || internal.permissions.includes('organizations:review') || internal.permissions.includes('organization:*')))
  const [status, setStatus] = useState<ReviewStatus | 'all'>('pending')
  const [organizationType, setOrganizationType] = useState<OrganizationTypeFilter>('all')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [applications, setApplications] = useState<AccessApplication[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [selected, setSelected] = useState<AccessApplication | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [decision, setDecision] = useState<Decision | null>(null)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    if (!accessToken || !canReview) return
    let cancelled = false
    const query = new URLSearchParams({ status, organizationType, limit: '100' })
    if (deferredSearch.trim()) query.set('search', deferredSearch.trim())
    setLoading(true)
    apiRequest<{ applications: AccessApplication[]; counts: Record<string, number> }>(`/api/v1/organizations/access-reviews?${query}`, {}, accessToken)
      .then((response) => {
        if (cancelled) return
        setApplications(response.applications)
        setCounts(response.counts)
        setSelected((current) => response.applications.find((item) => item.id === current?.id) ?? response.applications[0] ?? null)
        setError(null)
      })
      .catch((reason) => { if (!cancelled) setError(reason instanceof Error ? reason.message : 'Unable to load access reviews') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [accessToken, canReview, deferredSearch, organizationType, refreshVersion, status])

  async function selectApplication(application: AccessApplication) {
    setSelected(application)
    if (!accessToken) return
    setDetailLoading(true)
    try {
      const response = await apiRequest<{ application: AccessApplication }>(`/api/v1/organizations/access-reviews/${application.id}`, {}, accessToken)
      setSelected(response.application)
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load application details')
    } finally {
      setDetailLoading(false)
    }
  }

  async function submitDecision() {
    if (!decision || !selected || !accessToken || reason.trim().length < 10) return
    setSaving(true)
    setError(null)
    try {
      await apiRequest(`/api/v1/organizations/access-reviews/${selected.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason: reason.trim() }),
      }, accessToken)
      setDecision(null)
      setReason('')
      setRefreshVersion((value) => value + 1)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to record access decision')
    } finally {
      setSaving(false)
    }
  }

  if (!canReview) {
    return <main className="admin-denied"><ShieldAlert /><span>INTERNAL CONTROL PLANE</span><h1>Review permission required</h1><p>An active internal membership with organization review authority is required.</p><Link href="/command">Return to Command Room</Link></main>
  }

  return (
    <main className="review-shell">
      <header className="review-header">
        <Link href="/admin" className="review-brand"><span className="admin-brand-mark">WG</span><span><strong>WATCHGRID</strong><small>ACCESS GOVERNANCE</small></span></Link>
        <div className="review-breadcrumb"><Link href="/admin"><ArrowLeft /> Administration</Link><span>/</span><strong>Access reviews</strong></div>
        <div className="review-operator"><span>AUTHORIZED REVIEWER</span><strong>{user?.fullName}</strong><small>{internal?.legal_name}</small></div>
      </header>

      <section className="review-intro">
        <div><span>IDENTITY & TENANT GOVERNANCE</span><h1>Command access decisions</h1><p>Verify organizational legitimacy, intended use, and requested scope before changing platform eligibility.</p></div>
        <div className="review-assurance"><LockKeyhole /><div><strong>Audited decision boundary</strong><span>Every approval, denial, and suspension records the reviewer, reason, and state transition.</span></div></div>
      </section>

      <section className="review-metrics" aria-label="Access review metrics">
        <ReviewMetric label="PENDING DECISION" value={counts.pending ?? 0} tone="warning" detail="Require reviewer action" />
        <ReviewMetric label="ACTIVE ACCESS" value={counts.active ?? 0} tone="success" detail="Approved organizations" />
        <ReviewMetric label="SUSPENDED" value={counts.suspended ?? 0} tone="warning" detail="Access currently blocked" />
        <ReviewMetric label="DECLINED" value={counts.declined ?? 0} tone="danger" detail="Applications not approved" />
      </section>

      {error && <div className="review-error" role="alert"><AlertTriangle /><div><strong>Review workspace error</strong><span>{error}</span></div><button onClick={() => setRefreshVersion((value) => value + 1)}>Retry</button></div>}

      <section className="review-workbench">
        <aside className="review-queue">
          <header><div><span>REVIEW QUEUE</span><strong>{applications.length} visible records</strong></div><button onClick={() => setRefreshVersion((value) => value + 1)} aria-label="Refresh review queue"><RefreshCw className={loading ? 'spin' : ''} /></button></header>
          <div className="review-status-tabs" role="tablist" aria-label="Application status">
            {statusOptions.map((option) => <button key={option.value} role="tab" aria-selected={status === option.value} onClick={() => setStatus(option.value)} className={status === option.value ? 'active' : ''}>{option.label}<span>{option.value === 'all' ? Object.values(counts).reduce((sum, count) => sum + count, 0) : counts[option.value] ?? 0}</span></button>)}
          </div>
          <div className="review-filters">
            <label className="review-search"><Search /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search organization or applicant" /></label>
            <label><span>ORGANIZATION TYPE</span><select value={organizationType} onChange={(event) => setOrganizationType(event.target.value as OrganizationTypeFilter)}><option value="all">All organization types</option><option value="intelligence_customer">Intelligence customer</option><option value="enterprise">Enterprise</option><option value="security_provider">Security provider</option><option value="data_partner">Data partner</option></select></label>
          </div>
          <div className="review-queue-list">
            {loading && <div className="review-queue-state"><RefreshCw className="spin" /><strong>Loading review queue</strong></div>}
            {!loading && applications.length === 0 && <div className="review-queue-state"><ShieldCheck /><strong>No matching applications</strong><span>Change the filters or return when a new application is submitted.</span></div>}
            {!loading && applications.map((application) => (
              <button key={application.id} onClick={() => void selectApplication(application)} className={selected?.id === application.id ? 'active' : ''}>
                <div><strong>{application.legalName}</strong><StatusBadge status={application.status} /></div>
                <span>{application.applicantEmail || 'Applicant email not supplied'}</span>
                <footer><span>{formatLabel(application.organizationType)}</span><time dateTime={application.submittedAt}>{formatAge(application.submittedAt)}</time></footer>
              </button>
            ))}
          </div>
        </aside>

        <section className="review-detail">
          {!selected ? <div className="review-no-selection"><ClipboardCheck /><h2>Select an application</h2><p>Choose a record from the review queue to inspect identity, intended use, scope, and decision history.</p></div> : (
            <div className={detailLoading ? 'review-detail-inner loading' : 'review-detail-inner'}>
              <header className="review-detail-header">
                <div className="review-org-mark"><Building2 /></div>
                <div><span>{formatLabel(selected.organizationType)}</span><h2>{selected.legalName}</h2><code>{selected.id}</code></div>
                <StatusBadge status={selected.status} />
              </header>

              <div className="review-detail-grid">
                <DetailCard title="Primary applicant" icon={UserRound}>
                  <Detail icon={UserRound} label="Full name" value={selected.applicantName || 'Not supplied'} />
                  <Detail icon={Mail} label="Email address" value={selected.applicantEmail || 'Not supplied'} />
                  <Detail icon={Phone} label="Phone number" value={selected.applicantPhone || 'Not supplied'} />
                </DetailCard>
                <DetailCard title="Organization record" icon={IdCard}>
                  <Detail icon={CalendarDays} label="Submitted" value={new Date(selected.submittedAt).toLocaleString()} />
                  <Detail icon={IdCard} label="Registration number" value={selected.registrationNumber || 'Not supplied'} />
                  <Detail icon={Clock3} label="Timezone" value={selected.timezone || 'Africa/Nairobi'} />
                </DetailCard>
              </div>

              <section className="review-evidence-block">
                <header><FileCheck2 /><div><span>DECLARED INTENDED USE</span><strong>Operational purpose statement</strong></div></header>
                <p>{selected.intendedUse || 'No intended use was supplied during registration. Approval must not proceed until the reviewer obtains and records a sufficiently specific operational purpose.'}</p>
              </section>

              <section className="review-scope-block">
                <div><KeyRound /><span>REQUESTED ACCESS SCOPE</span></div>
                <div>{selected.requestedAccessScope?.length > 0 ? selected.requestedAccessScope.map((scope) => <span key={scope}>{formatLabel(scope)}</span>) : <em>No access scope supplied</em>}</div>
              </section>

              {selected.reviewNote && <section className="review-last-decision"><History /><div><span>LAST RECORDED DECISION</span><p>{selected.reviewNote}</p><small>{selected.reviewerName || selected.reviewerEmail || 'Unknown reviewer'} · {selected.reviewedAt ? new Date(selected.reviewedAt).toLocaleString() : 'Time not recorded'}</small></div></section>}

              <section className="review-decision-bar">
                <div><ShieldCheck /><p><strong>Reviewer decision</strong><span>Confirm evidence and record a specific reason before changing organization-wide access.</span></p></div>
                <div>
                  {['pending', 'suspended', 'declined'].includes(selected.status) && <button className="approve" onClick={() => setDecision('approve')}><Check /> Approve access</button>}
                  {['pending', 'suspended'].includes(selected.status) && <button className="decline" onClick={() => setDecision('decline')}><X /> Decline</button>}
                  {selected.status === 'active' && <button className="suspend" onClick={() => setDecision('suspend')}><AlertTriangle /> Suspend access</button>}
                </div>
              </section>

              <section className="review-history">
                <header><History /><div><span>ACCOUNTABILITY LEDGER</span><h3>Review history</h3></div></header>
                {!selected.history?.length ? <div className="review-history-empty">No prior access-review decisions are recorded for this organization.</div> : selected.history.map((event) => <article key={event.id}><i /><div><strong>{formatLabel(event.action)}</strong><span>Review state transition committed to the audit ledger</span></div><time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time></article>)}
              </section>
            </div>
          )}
        </section>
      </section>

      {decision && selected && <DecisionDialog decision={decision} selected={selected} reason={reason} saving={saving} onReasonChange={setReason} onCancel={() => { setDecision(null); setReason('') }} onConfirm={() => void submitDecision()} />}
    </main>
  )
}

function ReviewMetric({ label, value, tone, detail }: { label: string; value: number; tone: 'success' | 'warning' | 'danger'; detail: string }) {
  return <article className={`review-metric ${tone}`}><span>{label}</span><strong>{value}</strong><p>{detail}</p></article>
}

function StatusBadge({ status }: { status: ReviewStatus }) {
  return <span className={`review-status ${status}`}>{status.toUpperCase()}</span>
}

function DetailCard({ title, icon: Icon, children }: { title: string; icon: typeof UserRound; children: React.ReactNode }) {
  return <section className="review-detail-card"><header><Icon /><span>{title}</span></header><div>{children}</div></section>
}

function Detail({ icon: Icon, label, value }: { icon: typeof UserRound; label: string; value: string }) {
  return <div className="review-detail-row"><Icon /><div><span>{label}</span><strong>{value}</strong></div></div>
}

function DecisionDialog({ decision, selected, reason, saving, onReasonChange, onCancel, onConfirm }: { decision: Decision; selected: AccessApplication; reason: string; saving: boolean; onReasonChange: (value: string) => void; onCancel: () => void; onConfirm: () => void }) {
  const consequence = decision === 'approve' ? 'grants the organization access to its approved workspace and scope' : decision === 'suspend' ? 'immediately revokes organization-wide protected workspace access' : 'records that this application did not satisfy the access requirements'
  return <div className="review-modal-backdrop" role="presentation"><section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-decision-title"><header className={decision}><div>{decision === 'approve' ? <Check /> : decision === 'suspend' ? <AlertTriangle /> : <X />}</div><span>ACCESS GOVERNANCE DECISION</span><h2 id="review-decision-title">{formatLabel(decision)} {selected.legalName}</h2><p>This action {consequence}. The reviewer identity, reason, and state transition will be retained.</p></header><div className="review-modal-body"><div className="review-modal-context"><span>ORGANIZATION</span><strong>{selected.legalName}</strong><span>CURRENT STATUS</span><StatusBadge status={selected.status} /></div><label htmlFor="review-reason">Reviewer rationale <span>REQUIRED</span></label><textarea id="review-reason" autoFocus value={reason} onChange={(event) => onReasonChange(event.target.value)} rows={6} placeholder="Record verification performed, evidence considered, scope conditions, or the specific reason for denial or suspension." /><small>{reason.trim().length}/10 minimum characters</small></div><footer><button disabled={saving} onClick={onCancel}>Cancel</button><button className={decision} disabled={saving || reason.trim().length < 10} onClick={onConfirm}>{saving ? <><RefreshCw className="spin" /> Recording decision</> : `Confirm ${decision}`}</button></footer></section></div>
}

function formatLabel(value: string) {
  return value.replaceAll('_', ' ').replaceAll('.', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatAge(value: string) {
  const hours = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 3_600_000))
  if (hours < 1) return 'Submitted <1h ago'
  if (hours < 24) return `Submitted ${hours}h ago`
  return `Submitted ${Math.floor(hours / 24)}d ago`
}
