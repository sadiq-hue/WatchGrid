import pg from 'pg'
const apiUrl = 'http://127.0.0.1:4000'
const email = `obs-${Date.now()}@watchgrid.test`
const password = `Test12345678!`
async function req(path, method = 'GET', body, token) {
  const r = await fetch(apiUrl + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(method + ' ' + path + ': ' + r.status + ' ' + JSON.stringify(j))
  return j
}
const reg = await req('/api/v1/auth/register', 'POST', { email, password, fullName: 'Obs Tester', organizationName: 'Obs Org', organizationType: 'intelligence_customer' })
const t = reg.accessToken; const o = reg.organization.id
const pool = new pg.Pool({ connectionString: 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid' })
await pool.query("UPDATE core.organizations SET status='active' WHERE id=$1", [o])

// Create manual observation
const obs = await req('/api/v1/intelligence/observations', 'POST', { organizationId: o, title: 'Manual sighting of suspicious vehicle', summary: 'White van observed near facility', observationType: 'manual_report', severity: 'medium', latitude: -1.2921, longitude: 36.8219, locationLabel: 'Nairobi facility', sourceConfidence: 0.8 }, t)
console.log('observation created:', obs.observation.id)

// Create incident
const inc = await req('/api/v1/intelligence/incidents', 'POST', { organizationId: o, title: 'Suspicious vehicle incident', severity: 'medium', isSimulated: true }, t)
const iid = inc.incident.id
console.log('incident created:', iid)

// Link observation to incident
const link = await req('/api/v1/intelligence/incidents/' + iid + '/observations', 'POST', { organizationId: o, observationId: obs.observation.id, relationship: 'supports', analystNote: 'Manual report corroborates incident' }, t)
console.log('linked:', link.linked)

// Verify signals appear
const detail = await req('/api/v1/intelligence/incidents/' + iid, 'GET', undefined, t)  // need orgId
// Actually the endpoint uses query param
const detail2 = await req('/api/v1/intelligence/incidents/' + iid + '?organizationId=' + o, 'GET', undefined, t)
console.log('signals:', JSON.stringify(detail2.incident.signals))

// Unlink
const unlinked = await req('/api/v1/intelligence/incidents/' + iid + '/observations/' + obs.observation.id + '?organizationId=' + o, 'DELETE', undefined, t)
console.log('unlinked:', unlinked.unlinked)

await pool.end()
console.log('MANUAL OBSERVATION TEST PASSED')
EOF
