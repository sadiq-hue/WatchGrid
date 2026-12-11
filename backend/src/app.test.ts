import assert from 'node:assert/strict'
import test from 'node:test'
import { createApp } from './app.js'

test('browser lifecycle preflights allow PATCH and DELETE only for configured origins', async () => {
  const app = createApp()
  try {
    for (const method of ['PATCH', 'DELETE']) {
      const response = await app.inject({ method: 'OPTIONS', url: '/api/v1/intelligence/assets/example', headers: {
        origin: 'http://127.0.0.1:3000', 'access-control-request-method': method,
        'access-control-request-headers': 'authorization,content-type',
      } })
      assert.equal(response.statusCode, 204)
      assert.equal(response.headers['access-control-allow-origin'], 'http://127.0.0.1:3000')
      assert.ok(String(response.headers['access-control-allow-methods']).includes(method))
    }
    const denied = await app.inject({ method: 'OPTIONS', url: '/api/v1/intelligence/assets/example', headers: {
      origin: 'https://untrusted.example', 'access-control-request-method': 'PATCH',
    } })
    assert.equal(denied.headers['access-control-allow-origin'], undefined)
  } finally { await app.close() }
})

test('liveness does not depend on external services', async () => {
  const app = createApp()
  const response = await app.inject({ method: 'GET', url: '/health/live' })

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json(), { status: 'ok' })
  await app.close()
})

test('service root describes the API instead of returning 404', async () => {
  const app = createApp()
  const response = await app.inject({ method: 'GET', url: '/' })

  assert.equal(response.statusCode, 200)
  assert.equal(response.json().service, 'WatchGrid API')
  assert.equal(response.json().apiBase, '/api/v1')
  await app.close()
})

test('protected organization routes reject anonymous requests', async () => {
  const app = createApp()
  const response = await app.inject({ method: 'GET', url: '/api/v1/organizations' })

  assert.equal(response.statusCode, 401)
  assert.equal(response.json().error, 'unauthorized')
  await app.close()
})

test('intelligence routes reject anonymous requests', async () => {
  const app = createApp()
  const response = await app.inject({
    method: 'GET',
    url: '/api/v1/intelligence/sources?organizationId=00000000-0000-4000-8000-000000000000',
  })

  assert.equal(response.statusCode, 401)
  assert.equal(response.json().error, 'unauthorized')
  await app.close()
})

test('incident mutation and evidence routes reject anonymous requests', async () => {
  const app = createApp()
  const [incidentResponse, evidenceResponse] = await Promise.all([
    app.inject({ method: 'POST', url: '/api/v1/intelligence/incidents', payload: {} }),
    app.inject({ method: 'POST', url: '/api/v1/evidence/uploads', payload: {} }),
  ])
  assert.equal(incidentResponse.statusCode, 401)
  assert.equal(evidenceResponse.statusCode, 401)
  await app.close()
})

test('access review routes reject anonymous requests', async () => {
  const app = createApp()
  const [reviewResponse, overviewResponse, directoryResponse] = await Promise.all([
    app.inject({ method: 'GET', url: '/api/v1/organizations/access-reviews?status=pending' }),
    app.inject({ method: 'GET', url: '/api/v1/organizations/admin/overview' }),
    app.inject({ method: 'GET', url: '/api/v1/organizations/admin/directory' }),
  ])
  assert.equal(reviewResponse.statusCode, 401)
  assert.equal(overviewResponse.statusCode, 401)
  assert.equal(directoryResponse.statusCode, 401)
  await app.close()
})

test('OpenAPI documentation and metrics are available', async () => {
  const app = createApp()
  const [documentation, metrics] = await Promise.all([
    app.inject({ method: 'GET', url: '/docs/json' }),
    app.inject({ method: 'GET', url: '/metrics' }),
  ])
  assert.equal(documentation.statusCode, 200)
  assert.equal(documentation.json().info.title, 'WatchGrid Command API')
  assert.equal(metrics.statusCode, 200)
  await app.close()
})
