import { database, transaction } from './database.js'
import { createHash } from 'node:crypto'

interface IncidentRow {
  id: string
  title: string
  severity: string
  confidence: number
  occurred_at: string
  location: string | null
  status: string
  owner_organization_id: string
}

interface AssetRow {
  id: string
  name: string
  asset_type: string
  criticality: string
  geometry: string | null
}

interface WatchAreaRow {
  id: string
  name: string
  geometry: string
  minimum_severity: string
  minimum_confidence: number
  alert_threshold_score: number
}

const CRITICALITY_WEIGHTS: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }
const SEVERITY_WEIGHTS: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }

export async function correlateIncident(incidentId: string, organizationId: string): Promise<{
  riskScore: number
  riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }>
  assetExposures: Array<{ assetId: string; assetName: string; distanceMeters: number; exposureScore: number }>
  watchIntersections: Array<{ watchAreaId: string; watchAreaName: string; intersectionType: string; riskContribution: number }>
  isDuplicate: boolean
  duplicateOf: string | null
}> {
  const riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }> = []
  const assetExposures: Array<{ assetId: string; assetName: string; distanceMeters: number; exposureScore: number }> = []
  const watchIntersections: Array<{ watchAreaId: string; watchAreaName: string; intersectionType: string; riskContribution: number }> = []

  const incident = await database.query<IncidentRow>(`
    SELECT id, title, severity, confidence::float, occurred_at, ST_AsText(location::geometry) as location, status, owner_organization_id
    FROM intelligence.incidents WHERE id = $1 AND owner_organization_id = $2
  `, [incidentId, organizationId])

  if (incident.rows.length === 0) throw new Error('Incident not found')
  const inc = incident.rows[0]

  // 1. Base severity contribution
  const severityWeight = SEVERITY_WEIGHTS[inc.severity] ?? 2
  const severityContribution = severityWeight * 10
  riskFactors.push({ factor: 'severity', weight: severityWeight, contribution: severityContribution, detail: `Incident severity: ${inc.severity}` })

  // 2. Confidence contribution
  const confidenceContribution = (inc.confidence ?? 0.5) * 15
  riskFactors.push({ factor: 'confidence', weight: inc.confidence ?? 0.5, contribution: confidenceContribution, detail: `Source confidence: ${Math.round((inc.confidence ?? 0.5) * 100)}%` })

  // 3. Asset proximity exposure
  if (inc.location) {
    const assets = await database.query<AssetRow>(`
      SELECT a.id, a.name, a.asset_type, a.criticality,
        ST_AsText(a.geometry::geometry) as geometry
      FROM intelligence.assets a
      WHERE a.owner_organization_id = $1 AND a.is_active = true AND a.geometry IS NOT NULL
    `, [organizationId])

    for (const asset of assets.rows) {
      const distResult = await database.query<{ distance: number }>(`
        SELECT ST_Distance(
          ST_SetSRID(ST_GeomFromText($1), 4326)::geography,
          ST_SetSRID(ST_GeomFromText($2), 4326)::geography
        ) as distance
      `, [inc.location, asset.geometry])

      const distance = distResult.rows[0]?.distance ?? Infinity
      if (distance <= 10000) { // within 10km
        const criticalityWeight = CRITICALITY_WEIGHTS[asset.criticality] ?? 2
        const proximityFactor = Math.max(0, 1 - distance / 10000)
        const exposureScore = Math.round(criticalityWeight * proximityFactor * 10 * 100) / 100

        assetExposures.push({ assetId: asset.id, assetName: asset.name, distanceMeters: Math.round(distance), exposureScore })

        await transaction(async (client) => {
          await client.query(`
            INSERT INTO intelligence.asset_exposures (asset_id, incident_id, distance_meters, exposure_score, exposure_factors)
            VALUES ($1, $2, $3, $4, $5::jsonb)
            ON CONFLICT (asset_id, incident_id) DO UPDATE SET
              distance_meters = EXCLUDED.distance_meters,
              exposure_score = EXCLUDED.exposure_score,
              exposure_factors = EXCLUDED.exposure_factors,
              evaluated_at = now()
          `, [asset.id, incidentId, Math.round(distance), exposureScore, JSON.stringify([
            { factor: 'criticality', weight: criticalityWeight, detail: `Asset criticality: ${asset.criticality}` },
            { factor: 'proximity', weight: proximityFactor, detail: `Distance: ${Math.round(distance)}m` },
          ])])
        })

        const exposureContribution = exposureScore * 2
        riskFactors.push({ factor: 'asset_exposure', weight: criticalityWeight, contribution: exposureContribution, detail: `${asset.name} (${asset.criticality}) at ${Math.round(distance)}m` })
      }
    }
  }

  // 4. Watch area intersections
  if (inc.location) {
    const watchAreas = await database.query<WatchAreaRow>(`
      SELECT id, name, ST_AsText(geometry::geometry) as geometry, minimum_severity, minimum_confidence::float, alert_threshold_score::float
      FROM intelligence.watch_areas
      WHERE owner_organization_id = $1 AND is_active = true
    `, [organizationId])

    for (const wa of watchAreas.rows) {
      const intersects = await database.query<{ intersects: boolean; distance: number }>(`
        SELECT ST_Intersects(ST_SetSRID(ST_GeomFromText($1), 4326)::geography, ST_SetSRID(ST_GeomFromText($2), 4326)::geography) as intersects,
          ST_Distance(ST_SetSRID(ST_GeomFromText($1), 4326)::geography, ST_SetSRID(ST_GeomFromText($2), 4326)::geography) as distance
      `, [inc.location, wa.geometry])

      const isIntersect = intersects.rows[0]?.intersects ?? false
      const distance = intersects.rows[0]?.distance ?? Infinity

      if (isIntersect || distance <= 1000) {
        const severityOk = SEVERITY_WEIGHTS[inc.severity] >= SEVERITY_WEIGHTS[wa.minimum_severity]
        const confidenceOk = (inc.confidence ?? 0.5) >= wa.minimum_confidence
        if (severityOk && confidenceOk) {
          const riskContribution = severityWeight * 5
          watchIntersections.push({ watchAreaId: wa.id, watchAreaName: wa.name, intersectionType: isIntersect ? 'intersects' : 'within_distance', riskContribution })

          await transaction(async (client) => {
            await client.query(`
              INSERT INTO intelligence.incident_watch_intersections (incident_id, watch_area_id, intersection_type, distance_meters, risk_contribution)
              VALUES ($1, $2, $3, $4, $5)
              ON CONFLICT (incident_id, watch_area_id) DO UPDATE SET
                intersection_type = EXCLUDED.intersection_type,
                distance_meters = EXCLUDED.distance_meters,
                risk_contribution = EXCLUDED.risk_contribution,
                evaluated_at = now()
            `, [incidentId, wa.id, isIntersect ? 'intersects' : 'within_distance', Math.round(distance), riskContribution])
          })

          riskFactors.push({ factor: 'watch_area', weight: 1, contribution: riskContribution, detail: `Watch area: ${wa.name}` })
        }
      }
    }
  }

  // 5. Time decay (recent incidents are more relevant)
  const occurredAt = new Date(inc.occurred_at).getTime()
  const ageHours = (Date.now() - occurredAt) / 3600000
  const timeDecay = Math.max(0, 1 - ageHours / 168) // decay over 7 days
  const timeContribution = timeDecay * 10
  riskFactors.push({ factor: 'recency', weight: timeDecay, contribution: timeContribution, detail: `Age: ${Math.round(ageHours)}h` })

  // 6. Duplicate detection
  let isDuplicate = false
  let duplicateOf: string | null = null
  const similar = await database.query<{ id: string; title: string }>(`
    SELECT id, title FROM intelligence.incidents
    WHERE owner_organization_id = $1 AND id != $2 AND is_duplicate = false
      AND title ILIKE $3
      AND occurred_at BETWEEN $4::timestamptz - interval '24 hours' AND $4::timestamptz + interval '24 hours'
    LIMIT 5
  `, [organizationId, incidentId, `%${inc.title.slice(0, 30)}%`, inc.occurred_at])

  if (similar.rows.length > 0) {
    isDuplicate = true
    duplicateOf = similar.rows[0].id
    riskFactors.push({ factor: 'duplicate', weight: 0.5, contribution: -5, detail: `Possible duplicate of: ${similar.rows[0].title}` })
  }

  // Calculate final risk score
  const totalContribution = riskFactors.reduce((sum, f) => sum + f.contribution, 0)
  const riskScore = Math.min(100, Math.max(0, Math.round(totalContribution * 100) / 100))

  // Update incident with risk score
  await transaction(async (client) => {
    await client.query(`
      UPDATE intelligence.incidents SET
        risk_score = $1, risk_factors = $2::jsonb, correlated_at = now(),
        is_duplicate = $3, duplicate_of = $4
      WHERE id = $5
    `, [riskScore, JSON.stringify(riskFactors), isDuplicate, duplicateOf, incidentId])

    // Update watch area alert counts
    for (const wi of watchIntersections) {
      await client.query(`
        UPDATE intelligence.watch_areas SET alert_count = alert_count + 1, last_alert_at = now()
        WHERE id = $1
      `, [wi.watchAreaId])
    }
  })

  // Write audit
  await transaction(async (client) => {
    await client.query(`
      INSERT INTO audit.activity_log (actor_user_id, organization_id, action, entity_schema, entity_table, entity_id, after_data, metadata)
      VALUES (NULL, $1, 'intelligence.incident_correlated', 'intelligence', 'incidents', $2, $3::jsonb, $4::jsonb)
    `, [organizationId, incidentId, JSON.stringify({ riskScore, riskFactors }), JSON.stringify({ assetExposures: assetExposures.length, watchIntersections: watchIntersections.length })])
  })

  return { riskScore, riskFactors, assetExposures, watchIntersections, isDuplicate, duplicateOf }
}

export async function correlateAllIncidents(organizationId: string): Promise<{ processed: number; errors: number }> {
  const incidents = await database.query<{ id: string }>(`
    SELECT id FROM intelligence.incidents
    WHERE owner_organization_id = $1 AND status NOT IN ('closed', 'false_positive', 'duplicate', 'archived')
    ORDER BY occurred_at DESC
  `, [organizationId])

  let processed = 0
  let errors = 0
  for (const inc of incidents.rows) {
    try {
      await correlateIncident(inc.id, organizationId)
      processed++
    } catch (e) {
      errors++
      console.error('Correlation failed for incident', inc.id, e)
    }
  }
  return { processed, errors }
}
