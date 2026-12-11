import pg from 'pg'
import { createHash } from 'node:crypto'
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000'
const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid'
const pool = new pg.Pool({ connectionString: databaseUrl })
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`
const email = `phase1-${suffix}@watchgrid.test`
let userId
let organizationId
const evidenceKeys = []
let secondUserId
let secondOrganizationId

async function request(path, init = {}, token) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} failed (${response.status}): ${JSON.stringify(payload)}`)
  return payload
}

try {
  const registration = await request('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email, password: 'Phase1-Smoke-Test-Password!', fullName: 'Phase One Verification',
      organizationName: `Phase One ${suffix}`, organizationType: 'intelligence_customer',
    }),
  })
  userId = registration.user.id
  organizationId = registration.organization.id
  const token = registration.accessToken
  await pool.query(`UPDATE core.organizations SET status = 'active' WHERE id = $1`, [organizationId])

  const created = await request('/api/v1/intelligence/incidents', {
    method: 'POST',
    body: JSON.stringify({
      organizationId, title: 'Phase 1 verification incident',
      summary: 'Synthetic incident created by the Phase 1 end-to-end smoke test.',
      severity: 'high', confidence: 0.82, locationLabel: 'Nairobi test area',
      longitude: 36.8219, latitude: -1.2921, isSimulated: true, tags: ['exercise', 'phase1'],
    }),
  }, token)

  const incidentId = created.incident.id
  const listed = await request(`/api/v1/intelligence/incidents?organizationId=${organizationId}`, {}, token)
  if (!listed.incidents.some((incident) => incident.id === incidentId && incident.tenantOwned)) {
    throw new Error('Created incident was not returned by the tenant-scoped list')
  }

  const acknowledged = await request(`/api/v1/intelligence/incidents/${incidentId}/acknowledge`, {
    method: 'POST', body: JSON.stringify({ organizationId, version: created.incident.version }),
  }, token)
  if (acknowledged.incident.status !== 'acknowledged' || acknowledged.incident.version !== 2) {
    throw new Error(`Unexpected acknowledgement result: ${JSON.stringify(acknowledged)}`)
  }
  const staleWrite = await fetch(`${apiUrl}/api/v1/intelligence/incidents/${incidentId}/acknowledge`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ organizationId, version: created.incident.version }),
  })
  if (staleWrite.status !== 409) throw new Error(`Stale incident write returned ${staleWrite.status}`)

  const detail = await request(`/api/v1/intelligence/incidents/${incidentId}?organizationId=${organizationId}`, {}, token)
  if (detail.incident.timeline.length < 2) throw new Error('Incident timeline did not record create and acknowledge events')

  const asset = await request('/api/v1/intelligence/assets', {
    method: 'POST', body: JSON.stringify({ organizationId, assetType: 'facility', name: 'Phase 1 Facility', criticality: 'high', geometry: { type: 'Point', coordinates: [36.8219, -1.2921] }, tags: ['exercise'] }),
  }, token)
  const watchArea = await request('/api/v1/intelligence/watch-areas', {
    method: 'POST', body: JSON.stringify({ organizationId, name: 'Phase 1 Watch Area', geometry: { type: 'Polygon', coordinates: [[[36.80, -1.31], [36.84, -1.31], [36.84, -1.27], [36.80, -1.27], [36.80, -1.31]]] }, eventTypes: ['hazard', 'security'], minimumSeverity: 'medium' }),
  }, token)
  const [assets, watchAreas] = await Promise.all([
    request(`/api/v1/intelligence/assets?organizationId=${organizationId}`, {}, token),
    request(`/api/v1/intelligence/watch-areas?organizationId=${organizationId}`, {}, token),
  ])
  if (!assets.assets.some((item) => item.id === asset.asset.id) || !watchAreas.watchAreas.some((item) => item.id === watchArea.watchArea.id)) {
    throw new Error('Asset or watch-area create/read verification failed')
  }
  const snapshot = await request(`/api/v1/intelligence/command/snapshot?organizationId=${organizationId}`, {}, token)
  if (!snapshot.assets.some((item) => item.id === asset.asset.id)
    || !snapshot.watchAreas.some((item) => item.id === watchArea.watchArea.id)
    || !snapshot.map.features.some((feature) => feature.id === asset.asset.id && feature.properties.kind === 'asset')
    || !snapshot.map.features.some((feature) => feature.id === watchArea.watchArea.id && feature.properties.kind === 'watch_area')) {
    throw new Error('Asset or watch area was not included in the command snapshot and map')
  }
  const updatedAsset = await request(`/api/v1/intelligence/assets/${asset.asset.id}`, {
    method: 'PATCH', body: JSON.stringify({ organizationId, version: asset.asset.version, name: 'Phase 1 Facility Updated', criticality: 'critical' }),
  }, token)
  if (updatedAsset.asset.version !== 2 || updatedAsset.asset.name !== 'Phase 1 Facility Updated') throw new Error('Versioned asset update failed')
  const staleAssetWrite = await fetch(`${apiUrl}/api/v1/intelligence/assets/${asset.asset.id}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ organizationId, version: asset.asset.version, name: 'Stale Asset Write' }),
  })
  if (staleAssetWrite.status !== 409) throw new Error(`Stale asset write returned ${staleAssetWrite.status}`)
  const updatedWatchArea = await request(`/api/v1/intelligence/watch-areas/${watchArea.watchArea.id}`, {
    method: 'PATCH', body: JSON.stringify({ organizationId, version: watchArea.watchArea.version, minimumConfidence: 0.75 }),
  }, token)
  if (updatedWatchArea.watchArea.version !== 2 || updatedWatchArea.watchArea.minimumConfidence !== 0.75) throw new Error('Versioned watch-area update failed')
  const [boundedAssets, boundedWatchAreas] = await Promise.all([
    request(`/api/v1/intelligence/assets?organizationId=${organizationId}&bbox=36.80,-1.31,36.84,-1.27`, {}, token),
    request(`/api/v1/intelligence/watch-areas?organizationId=${organizationId}&bbox=36.80,-1.32,36.85,-1.26`, {}, token),
  ])
  if (!boundedAssets.assets.some((item) => item.id === asset.asset.id) || !boundedWatchAreas.watchAreas.some((item) => item.id === watchArea.watchArea.id)) {
    throw new Error('Geospatial asset or watch-area filtering failed')
  }

  const streamController = new AbortController()
  const stream = await fetch(`${apiUrl}/api/v1/intelligence/command/stream?organizationId=${organizationId}`, {
    headers: { authorization: `Bearer ${token}` }, signal: streamController.signal,
  })
  const streamChunk = await stream.body?.getReader().read()
  streamController.abort()
  if (!streamChunk?.value || !new TextDecoder().decode(streamChunk.value).includes(incidentId)) {
    throw new Error('Command stream replay did not include the tenant incident')
  }

  const secondRegistration = await request('/api/v1/auth/register', {
    method: 'POST', body: JSON.stringify({ email: `phase1-isolation-${suffix}@watchgrid.test`, password: 'Phase1-Smoke-Test-Password!', fullName: 'Phase One Isolation', organizationName: `Phase One Isolation ${suffix}`, organizationType: 'intelligence_customer' }),
  })
  secondUserId = secondRegistration.user.id
  secondOrganizationId = secondRegistration.organization.id
  await pool.query(`UPDATE core.organizations SET status='active' WHERE id=$1`, [secondOrganizationId])
  const isolatedList = await request(`/api/v1/intelligence/incidents?organizationId=${secondOrganizationId}`, {}, secondRegistration.accessToken)
  if (isolatedList.incidents.some((item) => item.id === incidentId)) throw new Error('Cross-tenant incident isolation failed')
  const [isolatedAssets, isolatedWatchAreas] = await Promise.all([
    request(`/api/v1/intelligence/assets?organizationId=${secondOrganizationId}`, {}, secondRegistration.accessToken),
    request(`/api/v1/intelligence/watch-areas?organizationId=${secondOrganizationId}`, {}, secondRegistration.accessToken),
  ])
  if (isolatedAssets.assets.some((item) => item.id === asset.asset.id) || isolatedWatchAreas.watchAreas.some((item) => item.id === watchArea.watchArea.id)) {
    throw new Error('Cross-tenant asset/watch-area isolation failed')
  }

  const evidenceBody = Buffer.from('WatchGrid Phase 1 synthetic evidence')
  const sha256 = createHash('sha256').update(evidenceBody).digest('hex')
  const upload = await request('/api/v1/evidence/uploads', {
    method: 'POST',
    body: JSON.stringify({ organizationId, incidentId, fileName: 'phase1-smoke.txt', mediaType: 'text/plain', byteSize: evidenceBody.length, sha256, evidenceType: 'document' }),
  }, token)
  evidenceKeys.push(`${organizationId}/${incidentId}/${upload.fileId}`)
  const put = await fetch(upload.uploadUrl, { method: 'PUT', headers: upload.requiredHeaders, body: evidenceBody })
  if (!put.ok) throw new Error(`Evidence upload failed with ${put.status}: ${await put.text()}`)
  const completed = await request(`/api/v1/evidence/${upload.fileId}/complete`, {
    method: 'POST', body: JSON.stringify({ organizationId }),
  }, token)
  if (completed.scanStatus !== 'clean') throw new Error('Clean evidence did not pass malware scanning')
  const download = await request(`/api/v1/evidence/${upload.fileId}/download?organizationId=${organizationId}`, {}, token)
  if (!download.downloadUrl) throw new Error('Clean evidence did not receive a download URL')

  const eicarBody = Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')
  const eicarSha256 = createHash('sha256').update(eicarBody).digest('hex')
  const eicarUpload = await request('/api/v1/evidence/uploads', {
    method: 'POST', body: JSON.stringify({ organizationId, incidentId, fileName: 'eicar-test.txt', mediaType: 'text/plain', byteSize: eicarBody.length, sha256: eicarSha256, evidenceType: 'document' }),
  }, token)
  evidenceKeys.push(`${organizationId}/${incidentId}/${eicarUpload.fileId}`)
  const eicarPut = await fetch(eicarUpload.uploadUrl, { method: 'PUT', headers: eicarUpload.requiredHeaders, body: eicarBody })
  if (!eicarPut.ok) throw new Error(`EICAR evidence upload failed with ${eicarPut.status}`)
  const malwareResponse = await fetch(`${apiUrl}/api/v1/evidence/${eicarUpload.fileId}/complete`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ organizationId }),
  })
  if (malwareResponse.status !== 422) throw new Error(`Malware evidence scan returned ${malwareResponse.status}`)
  const malwareStatus = await pool.query(`SELECT malware_scan_status FROM core.files WHERE id=$1`, [eicarUpload.fileId])
  if (malwareStatus.rows[0]?.malware_scan_status !== 'blocked') throw new Error('Detected malware was not persisted as blocked')

  const evidence = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM audit.activity_log WHERE organization_id = $1 AND entity_id = $2::text) AS audit_count,
      (SELECT count(*)::int FROM audit.outbox_events WHERE organization_id = $1 AND aggregate_id = $2::uuid) AS outbox_count
  `, [organizationId, incidentId])
  if (evidence.rows[0].audit_count < 2 || evidence.rows[0].outbox_count < 2) {
    throw new Error(`Missing audit/outbox evidence: ${JSON.stringify(evidence.rows[0])}`)
  }
  const audit = await request(`/api/v1/intelligence/audit-events?organizationId=${organizationId}&limit=100`, {}, token)
  if (!audit.events.some((event) => event.entityId === incidentId)) throw new Error('Authorized audit query did not return incident activity')

  await request(`/api/v1/intelligence/assets/${asset.asset.id}`, {
    method: 'DELETE', body: JSON.stringify({ organizationId, version: updatedAsset.asset.version, reason: 'Phase 1 lifecycle verification complete' }),
  }, token)
  await request(`/api/v1/intelligence/watch-areas/${watchArea.watchArea.id}`, {
    method: 'DELETE', body: JSON.stringify({ organizationId, version: updatedWatchArea.watchArea.version, reason: 'Phase 1 lifecycle verification complete' }),
  }, token)
  const [activeAssetsAfterArchive, allAssetsAfterArchive, activeWatchAreasAfterArchive] = await Promise.all([
    request(`/api/v1/intelligence/assets?organizationId=${organizationId}`, {}, token),
    request(`/api/v1/intelligence/assets?organizationId=${organizationId}&isActive=all`, {}, token),
    request(`/api/v1/intelligence/watch-areas?organizationId=${organizationId}`, {}, token),
  ])
  if (activeAssetsAfterArchive.assets.some((item) => item.id === asset.asset.id)
    || activeWatchAreasAfterArchive.watchAreas.some((item) => item.id === watchArea.watchArea.id)
    || !allAssetsAfterArchive.assets.some((item) => item.id === asset.asset.id && !item.isActive && item.version === 3)) {
    throw new Error('Asset/watch-area retention archive verification failed')
  }
  const lifecycleEvidence = await pool.query(`SELECT
    (SELECT count(*)::int FROM audit.activity_log WHERE organization_id=$1 AND entity_id IN ($2::text,$3::text)) AS audit_count,
    (SELECT count(*)::int FROM audit.outbox_events WHERE organization_id=$1 AND aggregate_id IN ($2::uuid,$3::uuid)) AS outbox_count`,
  [organizationId,asset.asset.id,watchArea.watchArea.id])
  if (lifecycleEvidence.rows[0].audit_count < 6 || lifecycleEvidence.rows[0].outbox_count < 6) {
    throw new Error(`Missing asset lifecycle audit/outbox evidence: ${JSON.stringify(lifecycleEvidence.rows[0])}`)
  }

  console.log(JSON.stringify({
    status: 'passed', organizationId, incidentId,
    timelineEvents: detail.incident.timeline.length,
    auditEvents: evidence.rows[0].audit_count,
    outboxEvents: evidence.rows[0].outbox_count,
    evidenceScan: completed.scanStatus,
    assets: assets.assets.length,
    watchAreas: watchAreas.watchAreas.length,
    crossTenantIsolation: true,
    staleWriteRejected: true,
    staleAssetWriteRejected: true,
    assetLifecycle: true,
    geospatialFilters: true,
    mapOperationalContext: true,
    streamReplay: true,
    malwareBlocked: true,
  }))
} finally {
  if (evidenceKeys.length) {
    const storage = new S3Client({ endpoint: 'http://127.0.0.1:9000', region: 'us-east-1', forcePathStyle: true, credentials: { accessKeyId: 'watchgrid', secretAccessKey: 'watchgrid-development-secret' } })
    for (const key of evidenceKeys) await storage.send(new DeleteObjectCommand({ Bucket: 'watchgrid-evidence', Key: key })).catch(() => undefined)
    storage.destroy()
  }
  if (organizationId) await pool.query(`DELETE FROM intelligence.incident_evidence ie USING core.files f WHERE ie.file_id=f.id AND f.organization_id=$1`, [organizationId]).catch(() => undefined)
  if (organizationId) await pool.query(`DELETE FROM core.organizations WHERE id = $1`, [organizationId]).catch(() => undefined)
  if (secondOrganizationId) await pool.query(`DELETE FROM core.organizations WHERE id = $1`, [secondOrganizationId]).catch(() => undefined)
  if (userId) await pool.query(`DELETE FROM core.users WHERE id = $1`, [userId]).catch(() => undefined)
  if (secondUserId) await pool.query(`DELETE FROM core.users WHERE id = $1`, [secondUserId]).catch(() => undefined)
  await pool.end()
}

