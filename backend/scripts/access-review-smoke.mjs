import pg from 'pg'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000'
const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid'
const pool = new pg.Pool({ connectionString: databaseUrl })
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
const reviewerEmail = `reviewer-${suffix}@watchgrid.test`
const applicantEmail = `applicant-${suffix}@watchgrid.test`
let reviewerUserId
let reviewerOrganizationId
let applicantUserId
let applicantOrganizationId

async function request(path, init = {}, token, expectedStatus = 200) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const payload = await response.json().catch(() => null)
  if (response.status !== expectedStatus) throw new Error(`${init.method ?? 'GET'} ${path} returned ${response.status}: ${JSON.stringify(payload)}`)
  return payload
}

try {
  const reviewer = await request('/api/v1/auth/register', {
    method: 'POST', body: JSON.stringify({ email: reviewerEmail, password: 'Access-Review-Smoke-Password!', fullName: 'Internal Access Reviewer', organizationName: `Internal Review ${suffix}`, organizationType: 'individual' }),
  }, undefined, 201)
  reviewerUserId = reviewer.user.id
  reviewerOrganizationId = reviewer.organization.id
  await pool.query(`UPDATE core.organizations SET organization_type='internal',status='active' WHERE id=$1`, [reviewerOrganizationId])

  const applicant = await request('/api/v1/auth/register', {
    method: 'POST', body: JSON.stringify({ email: applicantEmail, password: 'Access-Review-Smoke-Password!', fullName: 'Intelligence Applicant', organizationName: `Intelligence Applicant ${suffix}`, organizationType: 'intelligence_customer', intendedUse: 'Monitor authorized facilities and routes for verified security threats during staffed operations.', requestedAccessScope: ['command_room'] }),
  }, undefined, 201)
  applicantUserId = applicant.user.id
  applicantOrganizationId = applicant.organization.id

  await request('/api/v1/organizations/access-reviews?status=pending', {}, applicant.accessToken, 403)

  const queue = await request('/api/v1/organizations/access-reviews?status=pending&organizationType=intelligence_customer', {}, reviewer.accessToken)
  const queued = queue.applications.find((item) => item.id === applicantOrganizationId)
  if (!queued || queued.intendedUse?.length < 20 || queued.requestedAccessScope[0] !== 'command_room') throw new Error('Pending access application was not represented correctly')

  const approved = await request(`/api/v1/organizations/access-reviews/${applicantOrganizationId}/decision`, {
    method: 'POST', body: JSON.stringify({ decision: 'approve', reason: 'Organization identity, intended use, and Command Room scope verified for synthetic pilot access.' }),
  }, reviewer.accessToken)
  if (approved.application.status !== 'active') throw new Error('Approval did not activate the organization')

  const detail = await request(`/api/v1/organizations/access-reviews/${applicantOrganizationId}`, {}, reviewer.accessToken)
  if (detail.application.reviewerEmail !== reviewerEmail || !detail.application.history.some((event) => event.action === 'organization.access_review_approved')) {
    throw new Error('Reviewer identity or approval audit history is missing')
  }

  const suspended = await request(`/api/v1/organizations/access-reviews/${applicantOrganizationId}/decision`, {
    method: 'POST', body: JSON.stringify({ decision: 'suspend', reason: 'Synthetic suspension verifies immediate organization-wide access revocation and audit capture.' }),
  }, reviewer.accessToken)
  if (suspended.application.status !== 'suspended') throw new Error('Suspension did not update the organization')

  const audit = await pool.query(`SELECT action,actor_user_id,metadata FROM audit.activity_log
    WHERE organization_id=$1 AND action LIKE 'organization.access_review_%' ORDER BY occurred_at`, [applicantOrganizationId])
  if (audit.rows.length !== 2 || audit.rows.some((row) => row.actor_user_id !== reviewerUserId)) throw new Error('Access-review audit actor or event count is invalid')

  console.log(JSON.stringify({ status: 'passed', unauthorizedDenied: true, pendingListed: true, intendedUseVisible: true, approved: true, suspended: true, reviewerRecorded: true, auditEvents: audit.rows.length }))
} finally {
  if (applicantOrganizationId) await pool.query(`DELETE FROM core.organizations WHERE id=$1`, [applicantOrganizationId]).catch(() => undefined)
  if (reviewerOrganizationId) await pool.query(`DELETE FROM core.organizations WHERE id=$1`, [reviewerOrganizationId]).catch(() => undefined)
  if (applicantUserId) await pool.query(`DELETE FROM core.users WHERE id=$1`, [applicantUserId]).catch(() => undefined)
  if (reviewerUserId) await pool.query(`DELETE FROM core.users WHERE id=$1`, [reviewerUserId]).catch(() => undefined)
  await pool.end()
}

