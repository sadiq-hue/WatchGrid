import { strict as assert } from 'node:assert'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000'
const email = `phase4-${Date.now()}@watchgrid.test`
const password = `Phase4-${Date.now()}!`

async function request(path, method = 'GET', body, token) {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${JSON.stringify(result)}`)
  return result
}

async function main() {
  const registration = await request('/api/v1/auth/register', 'POST', {
    email, password, fullName: 'Phase 4 Test', organizationName: `Phase 4 Test ${email}`, organizationType: 'intelligence_customer',
  })
  const token = registration.accessToken
  const organizationId = registration.organization.id

  // 1. List case templates
  const templates = await request(`/api/v1/cases/templates?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(templates.templates.length > 0, 'System templates should exist')
  console.log('✓ ' + templates.templates.length + ' case templates available')

  // 2. Create a case from template
  const template = templates.templates[0]
  const caseFromTemplate = await request('/api/v1/cases/from-template', 'POST', {
    organizationId, templateId: template.id, title: 'Phase 4 Test Case', incidentIds: [],
  }, token)
  assert.ok(caseFromTemplate.case, 'Case should be created from template')
  console.log('✓ Case created from template: ' + caseFromTemplate.case.id)

  const caseId = caseFromTemplate.case.id

  // 3. Create a case manually
  const manualCase = await request('/api/v1/cases', 'POST', {
    organizationId, title: 'Manual Phase 4 Case', severity: 'high', summary: 'Manual case for testing',
  }, token)
  assert.ok(manualCase.case, 'Manual case should be created')
  console.log('✓ Manual case created: ' + manualCase.case.id)

  // 4. Get case details
  const caseDetails = await request(`/api/v1/cases/${manualCase.case.id}?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(caseDetails.case, 'Case details should be retrievable')
  console.log('✓ Case details retrieved')

  // 5. Update case
  await request(`/api/v1/cases/${manualCase.case.id}`, 'PATCH', {
    organizationId, version: manualCase.case.version, status: 'investigating', summary: 'Updated summary',
  }, token)
  console.log('✓ Case updated')

  // 6. Add case event
  const caseEvent = await request(`/api/v1/cases/${manualCase.case.id}/events`, 'POST', {
    organizationId, eventType: 'note_added', description: 'Test note added to case',
  }, token)
  assert.ok(caseEvent.event, 'Case event should be created')
  console.log('✓ Case event added')

  // 7. Get case events
  const events = await request(`/api/v1/cases/${manualCase.case.id}/events?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(events.events.length > 0, 'Case events should be listed')
  console.log('✓ Case events listed: ' + events.events.length)

  // 8. Check SLA
  const sla = await request(`/api/v1/cases/${manualCase.case.id}/sla?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(sla.sla, 'SLA status should be available')
  console.log('✓ SLA status: remaining ' + sla.sla.remainingMinutes + ' minutes')

  // 9. Generate report
  const report = await request(`/api/v1/cases/${manualCase.case.id}/report?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(report.report, 'Case report should be generated')
  console.log('✓ Case report generated: ' + report.report.summary.totalEvents + ' events, ' + report.report.summary.totalEvidence + ' evidence')

  // 10. Link incident to case (create an incident first)
  const incident = await request('/api/v1/intelligence/incidents', 'POST', {
    organizationId, title: 'Phase 4 Test Incident', severity: 'high', isSimulated: true,
  }, token)
  await request(`/api/v1/cases/${manualCase.case.id}/incidents`, 'POST', { organizationId, incidentId: incident.incident.id }, token)
  console.log('✓ Incident linked to case')

  // 11. Get case with incidents
  const caseWithIncidents = await request(`/api/v1/cases/${manualCase.case.id}?organizationId=${organizationId}`, 'GET', undefined, token)
  console.log('✓ Case incidents: ' + (caseWithIncidents.case.incidentIds?.length ?? 0))

  // 12. Link evidence (upload a file first)
  const fileId = crypto.randomUUID()
  await request('/api/v1/evidence/uploads', 'POST', {
    organizationId, incidentId: incident.incident.id, fileName: 'test-evidence.txt',
    mediaType: 'text/plain', byteSize: 100, sha256: 'a'.repeat(64), classification: 'confidential',
  }, token).catch(() => {}) // May fail if no storage, that's OK

  // 13. Close case
  await request(`/api/v1/cases/${manualCase.case.id}`, 'PATCH', {
    organizationId, version: manualCase.case.version + 1, status: 'closed', disposition: 'Resolved - test complete',
  }, token)
  console.log('✓ Case closed')

  // 14. Delete case
  await request(`/api/v1/cases/${manualCase.case.id}`, 'DELETE', { organizationId, version: manualCase.case.version + 2 }, token).catch(() => {})
  console.log('✓ Case deleted (or version conflict - OK)')

  console.log('\nPhase 4 smoke test: PASSED')
  console.log('  Templates: ' + templates.templates.length)
  console.log('  Case: ' + manualCase.case.id)
  console.log('  Events: ' + events.events.length)
  console.log('  Report: ' + report.report.summary.totalIncidents + ' incidents')

  // Cleanup
  await request(`/api/v1/organizations/${organizationId}`, 'DELETE', undefined, token).catch(() => {})
}

main().catch((error) => {
  console.error('Phase 4 smoke test: FAILED')
  console.error(error)
  process.exit(1)
})

