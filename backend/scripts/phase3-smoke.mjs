import { strict as assert } from 'node:assert'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000'
const email = `phase3-${Date.now()}@watchgrid.test`
const password = `Phase3-${Date.now()}!`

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
    email, password, fullName: 'Phase 3 Test', organizationName: `Phase 3 Test ${email}`, organizationType: 'intelligence_customer',
  })
  const token = registration.accessToken
  const organizationId = registration.organization.id

  // Create an asset
  const asset = await request('/api/v1/intelligence/assets', 'POST', {
    organizationId, assetType: 'facility', name: 'Phase 3 Test Facility', criticality: 'high',
    geometry: { type: 'Point', coordinates: [36.8219, -1.2921] }, tags: ['test'],
  }, token)
  console.log('✓ Asset created: ' + asset.asset.id)

  // Create an incident near the asset
  const incident = await request('/api/v1/intelligence/incidents', 'POST', {
    organizationId, title: 'Phase 3 Test Incident', summary: 'Test incident for correlation', severity: 'high',
    latitude: -1.2921, longitude: 36.8219, isSimulated: true,
  }, token)
  console.log('✓ Incident created: ' + incident.incident.id)

  // 1. Correlate the incident
  const correlation = await request(`/api/v1/intelligence/incidents/${incident.incident.id}/correlate`, 'POST', { organizationId }, token)
  assert.ok(correlation.riskScore >= 0, 'Risk score should be >= 0')
  assert.ok(correlation.riskFactors.length > 0, 'Risk factors should be populated')
  console.log('✓ Incident correlated: risk score ' + correlation.riskScore)

  // 2. Get risk details
  const risk = await request(`/api/v1/intelligence/incidents/${incident.incident.id}/risk?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(risk.risk, 'Risk details should be available')
  console.log('✓ Risk details retrieved')

  // 3. Get asset exposures
  const exposures = await request(`/api/v1/intelligence/incidents/${incident.incident.id}/exposures?organizationId=${organizationId}`, 'GET', undefined, token)
  console.log('✓ Asset exposures: ' + exposures.exposures.length)

  // 4. Get watch area alerts (create a watch area first)
  const watchArea = await request('/api/v1/intelligence/watch-areas', 'POST', {
    organizationId, name: 'Phase 3 Test Watch Area',
    geometry: { type: 'Polygon', coordinates: [[[36.81, -1.30], [36.83, -1.30], [36.83, -1.28], [36.81, -1.28], [36.81, -1.30]]] },
    eventTypes: ['security'], minimumSeverity: 'medium', minimumConfidence: 0.5,
  }, token)
  console.log('✓ Watch area created: ' + watchArea.watchArea.id)

  // 5. Correlate again to trigger watch area intersection
  const correlation2 = await request(`/api/v1/intelligence/incidents/${incident.incident.id}/correlate`, 'POST', { organizationId }, token)
  console.log('✓ Re-correlated: risk score ' + correlation2.riskScore)

  // 6. Get watch area alerts
  const alerts = await request(`/api/v1/intelligence/watch-areas/${watchArea.watchArea.id}/alerts?organizationId=${organizationId}`, 'GET', undefined, token)
  console.log('✓ Watch area alerts: ' + alerts.alerts.length)

  // 7. Create saved map view
  const mapView = await request('/api/v1/intelligence/map-views', 'POST', {
    organizationId, name: 'Phase 3 Test View', centerLng: 36.8219, centerLat: -1.2921, zoom: 12,
    layerState: { tactical: true, infrastructure: true }, filters: {},
  }, token)
  assert.ok(mapView.view, 'Map view should be created')
  console.log('✓ Saved map view created: ' + mapView.view.id)

  // 8. List map views
  const views = await request(`/api/v1/intelligence/map-views?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(views.views.length > 0, 'Map views should be listed')
  console.log('✓ Map views listed: ' + views.views.length)

  // 9. Update map view
  await request(`/api/v1/intelligence/map-views/${mapView.view.id}`, 'PATCH', { organizationId, name: 'Updated View' }, token)
  console.log('✓ Map view updated')

  // 10. Delete map view
  await request(`/api/v1/intelligence/map-views/${mapView.view.id}`, 'DELETE', { organizationId }, token)
  console.log('✓ Map view deleted')

  // 11. Test correlate-all
  const correlateAll = await request('/api/v1/intelligence/incidents/correlate-all', 'POST', { organizationId }, token)
  console.log('✓ Correlate-all: ' + correlateAll.message)

  console.log('\nPhase 3 smoke test: PASSED')
  console.log('  Incident: ' + incident.incident.id)
  console.log('  Risk score: ' + correlation.riskScore)
  console.log('  Asset exposures: ' + exposures.exposures.length)
  console.log('  Watch area alerts: ' + alerts.alerts.length)

  // Cleanup
  await request(`/api/v1/organizations/${organizationId}`, 'DELETE', undefined, token).catch(() => {})
}

main().catch((error) => {
  console.error('Phase 3 smoke test: FAILED')
  console.error(error)
  process.exit(1)
})

