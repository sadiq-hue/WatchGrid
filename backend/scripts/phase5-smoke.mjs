import pg from 'pg'
const apiUrl = 'http://127.0.0.1:4000'
const email = `p5-${Date.now()}@watchgrid.test`
const password = `P5-${Date.now()}!`
async function request(path, method = 'GET', body, token) {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${JSON.stringify(result)}`)
  return result
}
const reg = await request('/api/v1/auth/register', 'POST', { email, password, fullName: 'P5 Test', organizationName: `P5 Org ${email}`, organizationType: 'intelligence_customer' })
const token = reg.accessToken
const orgId = reg.organization.id
const pool = new pg.Pool({ connectionString: 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid' })
await pool.query("UPDATE core.organizations SET status='active' WHERE id=$1", [orgId])

const tpl = await request('/api/v1/notifications/templates', 'POST', { organizationId: orgId, name: 'Alert Template', channel: 'email', subject: 'Alert', body: 'Incident {{title}}' }, token)
console.log('template created:', tpl.template.id)

const del = await request('/api/v1/notifications/send', 'POST', { organizationId: orgId, channel: 'email', recipient: 'ops@example.com', subject: 'Test', body: 'Hello', idempotencyKey: 'key-1' }, token)
console.log('delivery:', del.delivery.id, del.delivery.status)

const del2 = await request('/api/v1/notifications/send', 'POST', { organizationId: orgId, channel: 'email', recipient: 'ops@example.com', subject: 'Test', body: 'Hello', idempotencyKey: 'key-1' }, token)
console.log('dedup:', del2.deduplicated)

const integ = await request('/api/v1/integrations', 'POST', { organizationId: orgId, name: 'Webhook Out', integrationType: 'webhook_outbound', config: { url: 'https://example.com/hook' } }, token)
console.log('integration:', integ.integration.id)
const test = await request(`/api/v1/integrations/${integ.integration.id}/test`, 'POST', { organizationId: orgId }, token)
console.log('integration test:', test.result)

const pb = await request('/api/v1/playbooks', 'POST', { organizationId: orgId, name: 'Notify Playbook', definition: { steps: [] }, riskTier: 1 }, token)
console.log('playbook:', pb.playbook.id)
await request(`/api/v1/playbooks/${pb.playbook.id}/publish`, 'POST', { organizationId: orgId }, token)
console.log('published')

const exec = await request('/api/v1/playbooks/executions', 'POST', { organizationId: orgId, playbookId: pb.playbook.id, actionType: 'notify', target: 'team', input: {} }, token)
console.log('execution:', exec.execution.id)
await request(`/api/v1/playbooks/executions/${exec.execution.id}/approve`, 'POST', { organizationId: orgId }, token)
console.log('approved')

const dlist = await request(`/api/v1/notifications/deliveries?organizationId=${orgId}`, 'GET', undefined, token)
console.log('deliveries:', dlist.deliveries.length)

await pool.end()
console.log('PHASE5 OK')

