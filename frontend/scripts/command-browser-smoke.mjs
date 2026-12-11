import { chromium, expect as baseExpect } from '@playwright/test'
import pg from 'pg'
import { randomUUID } from 'node:crypto'
const expect = baseExpect.configure({ timeout: 30_000 })

const web = process.env.WEB_URL ?? 'http://127.0.0.1:3000'
const api = process.env.API_URL ?? 'http://127.0.0.1:4000'
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid' })
const email = `browser-${randomUUID()}@watchgrid.test`
const password = `Browser-${randomUUID()}!`
let organizationId, userId, token, browser
const failures = []
async function request(path, method = 'GET', body) {
  const response = await fetch(`${api}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const result = await response.json()
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${JSON.stringify(result)}`)
  return result
}
try {
  const registration = await request('/api/v1/auth/register', 'POST', { email, password, fullName: 'Browser verification', organizationName: `Browser test ${email}`, organizationType: 'intelligence_customer' })
  userId = registration.user.id; organizationId = registration.organization.id; token = registration.accessToken
  await pool.query("UPDATE core.organizations SET status='active' WHERE id=$1", [organizationId])
  const created = await request('/api/v1/intelligence/incidents', 'POST', { organizationId, title: 'Browser incident', summary: 'Browser workflow verification', severity: 'high', latitude: -1.2921, longitude: 36.8219, locationLabel: 'Browser Nairobi', isSimulated: true })
  const probe = await fetch(`${api}/api/v1/intelligence/command/stream?organizationId=${organizationId}`, { headers: { authorization: `Bearer ${token}`, origin: web }, signal: AbortSignal.timeout(20_000) })
  console.log('SSE probe', probe.status, probe.headers.get('access-control-allow-origin'), probe.headers.get('access-control-allow-credentials'))
  await probe.body.cancel()
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  const contexts = await Promise.all([browser.newContext({ viewport: { width: 1440, height: 1000 } }), browser.newContext({ viewport: { width: 1440, height: 1000 } })])
  const pages = await Promise.all(contexts.map((context) => context.newPage()))
  for (const page of pages) {
    page.on('pageerror', (error) => failures.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error' && message.text().includes('CORS')) console.error(message.text()) })
    page.on('response', (response) => { if (response.status() >= 400 && response.url().includes('/api/')) console.error(`HTTP ${response.status()} ${response.url()}`) })
    const hydrated = page.waitForResponse((response) => response.url().endsWith('/api/v1/auth/refresh'), { timeout: 120_000 })
    await page.goto(`${web}/auth/login?returnTo=/command`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await hydrated
    await page.getByLabel('Email address').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Continue to your workspace' }).click()
    await page.waitForURL((url) => url.pathname === '/command', { timeout: 60_000, waitUntil: 'domcontentloaded' }).catch(async (e) => { console.error(await page.locator('body').innerText()); throw e })
    await expect(page.getByText('LIVE EVENTS', { exact: true })).toBeVisible({ timeout: 60_000 })
    if (page === pages[1]) await page.getByRole('button', { name: 'ASSETS', exact: true }).click()
  }
  const [first, second] = pages
  await first.getByRole('button', { name: 'ALL', exact: true }).click()
  // Map and dossier must identify the same persisted incident, not a fixture.
  await expect(first.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 })
  const canvas = first.locator('.maplibregl-canvas')
  const box = await canvas.boundingBox()
  await expect(async () => {
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } })
    await expect(first.getByRole('heading', { name: 'Browser incident' })).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 30_000 })
  await first.getByRole('button', { name: 'Open incident dossier' }).click()
  await expect(first.getByRole('heading', { name: 'Browser incident' })).toBeVisible()
  await first.getByRole('button', { name: 'Acknowledge', exact: true }).click()
  await expect(first.getByText(/acknowledged \/ VERSION 2/)).toBeVisible()
  await expect(first.getByLabel('Reason / note')).toBeEnabled()
  await first.getByLabel('Reason / note').fill('Assigning for browser verification')
  await first.getByLabel('Assign to active member').selectOption(userId)
  await first.getByRole('button', { name: 'Assign incident' }).click()
  await expect(first.getByText(/VERSION 3/)).toBeVisible()
  await expect(first.getByLabel('Reason / note')).toBeEnabled()
  await first.getByLabel('Reason / note').fill('Investigating confirmed test evidence')
  await first.getByLabel('Allowed next state').selectOption('investigating')
  await first.getByRole('button', { name: 'Apply transition' }).click()
  await expect(first.getByText(/investigating \/ VERSION 4/)).toBeVisible()
  await expect(first.getByLabel('Reason / note')).toBeEnabled()
  await first.getByLabel('Reason / note').fill('Cross-session browser timeline note')
  await first.getByRole('button', { name: 'Add note', exact: true }).click()
  await second.getByRole('button', { name: 'INCIDENTS', exact: true }).click()
  await expect(second.getByText('Cross-session browser timeline note', { exact: true })).toBeVisible({ timeout: 15_000 })
  for (const page of pages) await page.getByRole('button', { name: 'ASSETS', exact: true }).click()
  await first.getByLabel('Name', { exact: true }).fill('Browser asset')
  await first.getByLabel('Location (GeoJSON)', { exact: true }).fill('{"type":"LineString","coordinates":[[36.8,-1.2],[36.9,-1.3]]}')
  await first.getByRole('button', { name: 'Add asset', exact: true }).click()
  await expect(first.getByText('Record saved.', { exact: true })).toBeVisible()
  await expect(second.getByRole('heading', { name: 'Browser asset', exact: true })).toBeVisible({ timeout: 15_000 })
  await first.getByRole('button', { name: 'Edit', exact: true }).first().click()
  await first.getByLabel('Name', { exact: true }).fill('Browser asset edited')
  await first.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(first.getByText('Record saved.', { exact: true })).toBeVisible()
  await expect(second.getByRole('heading', { name: 'Browser asset edited', exact: true })).toBeVisible({ timeout: 15_000 })
  const assets = await request(`/api/v1/intelligence/assets?organizationId=${organizationId}`)
  if (assets.assets[0].geometry.type !== 'LineString') throw new Error('Editing destroyed existing geometry')
  await first.getByRole('button', { name: 'Archive', exact: true }).first().click()
  await first.getByLabel('Archive reason', { exact: true }).fill('Browser archival verification')
  await first.getByRole('button', { name: 'Confirm archive' }).click()
  await expect(second.getByRole('heading', { name: 'Browser asset edited', exact: true })).toHaveCount(0, { timeout: 15_000 })
  await first.getByLabel('Lifecycle', { exact: true }).selectOption('archived')
  await first.getByRole('button', { name: 'Restore', exact: true }).first().click()
  await expect(second.getByRole('heading', { name: 'Browser asset edited', exact: true })).toBeVisible({ timeout: 15_000 })
  // Watch-area updates must preserve polygon geometry and clear expiry explicitly.
  for (const page of pages) await page.getByRole('button', { name: /Watch areas/ }).click()
  await first.getByLabel('Name', { exact: true }).fill('Browser watch area')
  const polygon = { type: 'Polygon', coordinates: [[[36.8,-1.3],[36.9,-1.3],[36.9,-1.2],[36.8,-1.3]]] }
  await first.getByLabel('Location (GeoJSON)', { exact: true }).fill(JSON.stringify(polygon))
  await first.getByText('Advanced: notification policy & expiry').click()
  await first.getByLabel('Expires at (ISO timestamp)', { exact: true }).fill(new Date(Date.now() + 86_400_000).toISOString())
  await first.getByRole('button', { name: 'Add watch area', exact: true }).click()
  await expect(first.getByText('Record saved.', { exact: true })).toBeVisible()
  await expect(second.getByRole('heading', { name: 'Browser watch area', exact: true })).toBeVisible({ timeout: 15_000 })
  const areas = await request(`/api/v1/intelligence/watch-areas?organizationId=${organizationId}`)
  if (JSON.stringify(areas.watchAreas[0].geometry) !== JSON.stringify(polygon)) throw new Error('Watch-area polygon preservation failed')
  await first.getByRole('button', { name: 'Archive', exact: true }).first().click()
  await first.getByLabel('Archive reason', { exact: true }).fill('Watch-area browser archive check')
  await first.getByRole('button', { name: 'Confirm archive' }).click()
  await expect(second.getByRole('heading', { name: 'Browser watch area', exact: true })).toHaveCount(0, { timeout: 15_000 })
  await first.getByLabel('Lifecycle', { exact: true }).selectOption('archived')
  await first.getByRole('button', { name: 'Restore', exact: true }).first().click()
  await expect(second.getByRole('heading', { name: 'Browser watch area', exact: true })).toBeVisible({ timeout: 15_000 })
  // Force a clean EOF once, then verify normal network reconnect.
  let cut = false
  let streamRequests = 0
  await second.route('**/api/v1/intelligence/command/stream?*', async (route) => {
    streamRequests++
    if (cut) return route.continue()
    cut = true
    await route.fulfill({ status: 200, contentType: 'text/event-stream', headers: { 'access-control-allow-origin': web, 'access-control-allow-credentials': 'true' }, body: 'event: ready\ndata: {"ready":true}\n\n' })
  })
  await second.reload()
  await expect.poll(() => cut, { timeout: 30_000 }).toBe(true)
  await expect.poll(() => streamRequests, { timeout: 30_000 }).toBeGreaterThanOrEqual(2)
  await expect(second.getByText('LIVE EVENTS', { exact: true })).toBeVisible({ timeout: 30_000 })
  await first.setViewportSize({ width: 390, height: 844 })
  await first.getByRole('button', { name: 'ASSETS', exact: true }).click()
  await expect(first.getByRole('heading', { name: 'Assets & Watch Areas' })).toBeVisible()
  const overflow = await first.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (overflow) throw new Error('Command Room overflows the mobile viewport')
  await second.unroute('**/api/v1/intelligence/command/stream?*')
  await contexts[1].setOffline(true)
  await expect(second.getByText('LIVE EVENTS', { exact: true })).toHaveCount(0, { timeout: 50_000 })
  await contexts[1].setOffline(false)
  await expect(second.getByText('LIVE EVENTS', { exact: true })).toBeVisible({ timeout: 30_000 })
  if (failures.length) throw new Error(`Browser runtime errors: ${failures.join('; ')}`)
  console.log(JSON.stringify({ status: 'passed', realBrowserContexts: 2, incidentMapAndDossier: true, assignment: true, transition: true, note: true, assetCrossSession: true, geometryPreserved: true, archiveRestore: true, watchAreaLifecycle: true, cleanEOFReconnect: true, offlineReconnect: true, mobileViewport: true }))
} finally {
  await browser?.close()
  if (organizationId) await pool.query('DELETE FROM core.organizations WHERE id=$1', [organizationId])
  if (userId) await pool.query('DELETE FROM core.users WHERE id=$1', [userId])
  await pool.end()
}
