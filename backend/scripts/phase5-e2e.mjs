import pg from 'pg'
const apiUrl = 'http://127.0.0.1:4000'
const email = `e2e5-${Date.now()}@watchgrid.test`
const password = `Test12345678!`
async function req(path, method = 'GET', body, token) {
  const r = await fetch(apiUrl + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(method + ' ' + path + ': ' + r.status + ' ' + JSON.stringify(j))
  return j
}
const reg = await req('/api/v1/auth/register', 'POST', { email, password, fullName: 'E2E Tester', organizationName: 'E2E Org', organizationType: 'intelligence_customer' })
const t = reg.accessToken; const o = reg.organization.id
const pool = new pg.Pool({ connectionString: 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid' })
await pool.query("UPDATE core.organizations SET status='active' WHERE id=$1", [o])

let pass = 0, fail = 0
function check(label, cond) { if (cond) { pass++; console.log('  PASS:', label) } else { fail++; console.log('  FAIL:', label) } }

console.log('\n=== 1. Notification Templates ===')
const tpl = await req('/api/v1/notifications/templates', 'POST', { organizationId: o, name: 'Incident Alert', channel: 'email', subject: 'Alert: {{title}}', body: 'Incident {{title}} detected' }, t)
check('template created', !!tpl.template.id)
const tpls = await req('/api/v1/notifications/templates?organizationId=' + o, 'GET', undefined, t)
check('template listed', tpls.templates.length >= 1)

console.log('\n=== 2. Incident + Notify ===')
const inc = await req('/api/v1/intelligence/incidents', 'POST', { organizationId: o, title: 'E2E Incident', severity: 'high', isSimulated: true }, t)
const iid = inc.incident.id
const notify = await req('/api/v1/intelligence/incidents/' + iid + '/notify', 'POST', { organizationId: o, channel: 'email', recipients: ['ops@example.com', 'lead@example.com'], body: 'Alert body', idempotencyKey: 'e2e-notify-1' }, t)
check('notify delivery count', notify.deliveryIds.length === 2)
check('recipient preview', notify.preview.length === 2)
// idempotency
const notify2 = await req('/api/v1/intelligence/incidents/' + iid + '/notify', 'POST', { organizationId: o, channel: 'email', recipients: ['ops@example.com', 'lead@example.com'], body: 'Alert body', idempotencyKey: 'e2e-notify-1' }, t)
check('idempotency returns same deliveries', JSON.stringify(notify2.deliveryIds) === JSON.stringify(notify.deliveryIds))

console.log('\n=== 3. Notification Deliveries ===')
const dels = await req('/api/v1/notifications/deliveries?organizationId=' + o, 'GET', undefined, t)
check('deliveries listed', dels.deliveries.length >= 2)
// cancel a pending/queued one (all already sent in MVP, so test cancel on a fresh queued via direct insert? skip; test endpoint exists)
const directSend = await req('/api/v1/notifications/send', 'POST', { organizationId: o, channel: 'sms', recipient: '555-0100', body: 'SMS test' }, t)
check('direct send queued/sent', directSend.delivery.status === 'sent' || directSend.delivery.status === 'queued')

console.log('\n=== 4. Integrations ===')
const integ = await req('/api/v1/integrations', 'POST', { organizationId: o, name: 'Outbound Webhook', integrationType: 'webhook_outbound', config: { url: 'https://example.com/hook' } }, t)
check('integration created', !!integ.integration.id)
const integTest = await req('/api/v1/integrations/' + integ.integration.id + '/test', 'POST', { organizationId: o }, t)
check('integration test success', integTest.result.success === true)
const rotated = await req('/api/v1/integrations/' + integ.integration.id + '/rotate-secret', 'POST', { organizationId: o }, t)
check('secret rotated', !!rotated.integration.credentialsRef)

console.log('\n=== 5. Playbooks ===')
// Tier 0 (auto-execute)
const pb0 = await req('/api/v1/playbooks', 'POST', { organizationId: o, name: 'Tier0 Auto', definition: { steps: [{ action: 'notify' }] }, riskTier: 0 }, t)
await req('/api/v1/playbooks/' + pb0.playbook.id + '/publish', 'POST', { organizationId: o }, t)
const sim0 = await req('/api/v1/playbooks/' + pb0.playbook.id + '/simulate', 'POST', { organizationId: o, dryRun: true }, t)
check('simulate tier0', sim0.simulation.wouldExecute === true)
const ex0 = await req('/api/v1/playbooks/' + pb0.playbook.id + '/execute', 'POST', { organizationId: o, target: 'team', inputData: {} }, t)
check('tier0 auto-succeeds', ex0.execution.status === 'succeeded' && !ex0.requiresApproval)

// Tier 2 (requires approval)
const pb2 = await req('/api/v1/playbooks', 'POST', { organizationId: o, name: 'Tier2 Contain', definition: { steps: [] }, riskTier: 2 }, t)
await req('/api/v1/playbooks/' + pb2.playbook.id + '/publish', 'POST', { organizationId: o }, t)
const ex2 = await req('/api/v1/playbooks/' + pb2.playbook.id + '/execute', 'POST', { organizationId: o, target: 'asset-1', inputData: {} }, t)
check('tier2 awaits approval', ex2.execution.status === 'awaiting_approval' && ex2.requiresApproval === true)
// approve
const ap = await req('/api/v1/playbooks/executions/' + ex2.execution.id + '/approve', 'POST', { organizationId: o }, t)
check('approve sets approved', ap.execution.status === 'approved')
// reject path
const ex2b = await req('/api/v1/playbooks/' + pb2.playbook.id + '/execute', 'POST', { organizationId: o, target: 'asset-2', inputData: {} }, t)
const rej = await req('/api/v1/playbooks/executions/' + ex2b.execution.id + '/reject', 'POST', { organizationId: o, reason: 'not needed' }, t)
check('reject cancels', rej.execution.status === 'cancelled')

console.log('\n=== 6. Execution Lifecycle ===')
// retry
const retried = await req('/api/v1/playbooks/executions/' + ex2b.execution.id + '/retry', 'POST', { organizationId: o }, t)
check('retry resets to pending', retried.execution.status === 'pending')
// rollback on succeeded tier0
const rb = await req('/api/v1/playbooks/executions/' + ex0.execution.id + '/rollback', 'POST', { organizationId: o, reason: 'undo' }, t)
check('rollback succeeded', rb.execution.status === 'rolled_back')
// cancel
const ex0b = await req('/api/v1/playbooks/' + pb0.playbook.id + '/execute', 'POST', { organizationId: o, target: 'team', inputData: {} }, t)
// tier0 auto-succeeds, so cancel would fail (terminal). Test cancel on pending via retry? already pending ex2b retried -> pending, cancel it
const canc = await req('/api/v1/playbooks/executions/' + ex2b.execution.id + '/cancel', 'POST', { organizationId: o }, t)
check('cancel pending', canc.execution.status === 'cancelled')

console.log('\n=== 7. Kill Switch ===')
// create a few pending executions
await req('/api/v1/playbooks/' + pb2.playbook.id + '/execute', 'POST', { organizationId: o, target: 'a', inputData: {} }, t)
const ks = await req('/api/v1/playbooks/executions/kill-switch', 'POST', { organizationId: o, reason: 'emergency' }, t)
check('kill switch cancels', ks.cancelledCount >= 1)

console.log('\n=== 8. Audit / Outbox ===')
const execs = await req('/api/v1/playbooks/executions?organizationId=' + o, 'GET', undefined, t)
check('executions listed', execs.executions.length >= 1)

await pool.end()
console.log('\n=== RESULT ===')
console.log('Passed:', pass, 'Failed:', fail)
if (fail > 0) process.exit(1)
console.log('PHASE5 E2E: PASSED')

