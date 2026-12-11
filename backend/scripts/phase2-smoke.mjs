import { strict as assert } from 'node:assert'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000'
const email = `phase2-${Date.now()}@watchgrid.test`
const password = `Phase2-${Date.now()}!`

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
    email, password, fullName: 'Phase 2 Test', organizationName: `Phase 2 Test ${email}`, organizationType: 'intelligence_customer',
  })
  const token = registration.accessToken
  const organizationId = registration.organization.id

  // 1. Verify connectors exist
  const sources = await request(`/api/v1/intelligence/sources?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(sources.sources.length > 0, 'No sources configured')
  console.log('✓ ' + sources.sources.length + ' sources available')

  const source = sources.sources[0]

  // 2. Create or find a connector
  let connector
  try {
    connector = await request('/api/v1/connectors', 'POST', {
      organizationId, sourceId: source.id, connectorType: 'rest',
      configuration: { provider: 'rest', url: 'https://httpbin.org/json', method: 'GET', testRun: Date.now() }, enabled: true,
    }, token)
    console.log('✓ Connector created: ' + connector.connector.id)
  } catch (e) {
    const src = await request('/api/v1/intelligence/sources?organizationId=' + organizationId, 'GET', undefined, token)
    const existing = src.sources.find((s) => s.id === source.id)?.connectors?.[0]
    if (!existing) throw e
    connector = { connector: existing }
    console.log('✓ Using existing connector: ' + connector.connector.id)
  }

  // 3. Test connector
  const testResult = await request(`/api/v1/connectors/${connector.connector.id}/test`, 'POST', { organizationId }, token)
  assert.equal(testResult.status, 'queued', 'Connector test should be queued')
  console.log('✓ Connector test queued')

  // 4. Pause and resume
  await request(`/api/v1/connectors/${connector.connector.id}/pause`, 'POST', { organizationId }, token)
  console.log('✓ Connector paused')
  await request(`/api/v1/connectors/${connector.connector.id}/resume`, 'POST', { organizationId }, token)
  console.log('✓ Connector resumed')

  // 5. Webhook ingestion
  const receipt = await request('/api/v1/ingest/events', 'POST', {
    organizationId, sourceId: source.id, payload: { test: 'data', location: { latitude: -1.2921, longitude: 36.8219 } },
  }, token)
  assert.ok(receipt.receiptId, 'Ingestion receipt should be created')
  console.log('✓ Webhook ingestion accepted: ' + receipt.receiptId)

  // 6. Check receipt
  const receiptStatus = await request(`/api/v1/ingest/receipts/${receipt.receiptId}?organizationId=${organizationId}`, 'GET', undefined, token)
  assert.ok(receiptStatus.receipt, 'Receipt should be retrievable')
  console.log('✓ Ingestion receipt retrievable')

  // 7. CAP XML ingestion
  const capReceipt = await request('/api/v1/ingest/cap', 'POST', {
    organizationId, sourceId: source.id, payload: '<alert><identifier>test-cap-1</identifier><info><event>Test Alert</event><headline>Test CAP Alert</headline><severity>moderate</severity></info></alert>',
  }, token)
  assert.ok(capReceipt.receiptId, 'CAP ingestion receipt should be created')
  console.log('✓ CAP XML ingestion accepted: ' + capReceipt.receiptId)

  // 8. File drop presign
  const fileDrop = await request('/api/v1/ingest/files/presign', 'POST', {
    organizationId, sourceId: source.id, fileName: 'test.csv', contentType: 'text/csv', sizeBytes: 1024,
  }, token)
  assert.ok(fileDrop.fileDropId, 'File drop should be created')
  console.log('✓ File drop presigned: ' + fileDrop.fileDropId)

  // 9. Freshness check
  const freshness = await request(`/api/v1/sources/${source.id}/freshness`, 'POST', { organizationId }, token)
  assert.ok(freshness.status, 'Freshness check should return status')
  console.log('✓ Freshness check: ' + freshness.status)

  // 10. Replay
  const replay = await request(`/api/v1/connectors/${connector.connector.id}/replay`, 'POST', { organizationId }, token)
  assert.equal(replay.status, 'queued', 'Replay should be queued')
  console.log('✓ Replay queued')

  console.log('\nPhase 2 smoke test: PASSED')
  console.log('  Sources: ' + sources.sources.length)
  console.log('  Connectors: ' + connector.connector.id)
  console.log('  Webhook receipt: ' + receipt.receiptId)
  console.log('  CAP receipt: ' + capReceipt.receiptId)
  console.log('  File drop: ' + fileDrop.fileDropId)

  // Cleanup
  await request(`/api/v1/organizations/${organizationId}`, 'DELETE', undefined, token).catch(() => {})
}

main().catch((error) => {
  console.error('Phase 2 smoke test: FAILED')
  console.error(error)
  process.exit(1)
})

