p = 'backend/src/modules/intelligence/index.ts'
s = open(p).read()

start = s.index("  app.post('/incidents/:id/correlate', async (request) => {")
end = s.index("  app.post('/incidents/correlate-all', async (request) => {")

new_correlate = r'''  app.post('/incidents/:id/correlate', async (request) => {
    const { id } = resourceParamsSchema.parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'incidents:operate')
    const severityWeights: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }
    const criticalityWeights: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }

    const incident = await withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.incidents WHERE id = $1', [id])
      if (!current) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      return current
    })

    const sw = severityWeights[incident.severity] ?? 2
    const riskFactors: Array<{ factor: string; weight: number; contribution: number; detail: string }> = []

    // 1. Severity contribution (0-40)
    riskFactors.push({ factor: 'severity', weight: sw, contribution: sw * 10, detail: 'Incident severity: ' + incident.severity })

    // 2. Confidence contribution (0-15)
    const confidence = incident.confidence ?? 0.5
    riskFactors.push({ factor: 'confidence', weight: confidence, contribution: confidence * 15, detail: 'Source confidence: ' + Math.round(confidence * 100) + '%' })

    // 3. Asset proximity exposure (0-40)
    const assetExposures: Array<{ assetId: string; assetName: string; distanceMeters: number; exposureScore: number; criticality: string }> = []
    if (incident.location) {
      const assets = await withTenantContext(organizationId, async (client) => {
        const result = await client.query('SELECT a.id, a.name, a.asset_type, a.criticality, ST_Distance(a.geometry::geography, $2::geography) AS distance FROM intelligence.assets a WHERE a.owner_organization_id = $1 AND a.is_active = true AND a.geometry IS NOT NULL', [organizationId, incident.location])
        return result.rows
      })

      for (const asset of assets) {
        const distance = Number(asset.distance)
        if (distance <= 10000) {
          const cw = criticalityWeights[asset.criticality] ?? 2
          const proximityFactor = Math.max(0, 1 - distance / 10000)
          const exposureScore = Math.round(cw * proximityFactor * 10 * 100) / 100
          assetExposures.push({ assetId: asset.id, assetName: asset.name, distanceMeters: Math.round(distance), exposureScore, criticality: asset.criticality })

          await withTenantContext(organizationId, async (client) => {
            await client.query('INSERT INTO intelligence.asset_exposures (asset_id, incident_id, distance_meters, exposure_score, exposure_factors) VALUES ($1, $2, $3, $4, $5::jsonb) ON CONFLICT (asset_id, incident_id) DO UPDATE SET distance_meters = EXCLUDED.distance_meters, exposure_score = EXCLUDED.exposure_score, exposure_factors = EXCLUDED.exposure_factors, evaluated_at = now()', [asset.id, id, Math.round(distance), exposureScore, JSON.stringify([{ factor: 'criticality', weight: cw, detail: 'Asset criticality: ' + asset.criticality }, { factor: 'proximity', weight: proximityFactor, detail: 'Distance: ' + Math.round(distance) + 'm' }])])
          })

          riskFactors.push({ factor: 'asset_exposure', weight: cw, contribution: exposureScore * 2, detail: asset.name + ' (' + asset.criticality + ') at ' + Math.round(distance) + 'm' })
        }
      }
    }

    // 4. Watch area intersections
    const watchIntersections: Array<{ watchAreaId: string; watchAreaName: string; intersectionType: string; riskContribution: number }> = []
    if (incident.location) {
      const watchAreas = await withTenantContext(organizationId, async (client) => {
        const result = await client.query('SELECT id, name, ST_AsText(geometry::geometry) AS geometry, minimum_severity, minimum_confidence::float, alert_threshold_score::float FROM intelligence.watch_areas WHERE owner_organization_id = $1 AND is_active = true', [organizationId])
        return result.rows
      })

      for (const wa of watchAreas) {
        const intersects = await withTenantContext(organizationId, async (client) => {
          const result = await client.query('SELECT ST_Intersects(ST_SetSRID(ST_GeomFromText($1), 4326)::geography, ST_SetSRID(ST_GeomFromText($2), 4326)::geography) AS intersects, ST_Distance(ST_SetSRID(ST_GeomFromText($1), 4326)::geography, ST_SetSRID(ST_GeomFromText($2), 4326)::geography) AS distance', [incident.location, wa.geometry])
          return result.rows[0]
        })

        const isIntersect = intersects?.intersects ?? false
        const distance = intersects?.distance ?? Infinity
        if (isIntersect || distance <= 1000) {
          const severityOk = sw >= severityWeights[wa.minimum_severity]
          const confidenceOk = confidence >= wa.minimum_confidence
          if (severityOk && confidenceOk) {
            const riskContribution = sw * 5
            watchIntersections.push({ watchAreaId: wa.id, watchAreaName: wa.name, intersectionType: isIntersect ? 'intersects' : 'within_distance', riskContribution })

            await withTenantContext(organizationId, async (client) => {
              await client.query('INSERT INTO intelligence.incident_watch_intersections (incident_id, watch_area_id, intersection_type, distance_meters, risk_contribution) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (incident_id, watch_area_id) DO UPDATE SET intersection_type = EXCLUDED.intersection_type, distance_meters = EXCLUDED.distance_meters, risk_contribution = EXCLUDED.risk_contribution, evaluated_at = now()', [id, wa.id, isIntersect ? 'intersects' : 'within_distance', Math.round(distance), riskContribution])
              await client.query('UPDATE intelligence.watch_areas SET alert_count = alert_count + 1, last_alert_at = now() WHERE id = $1', [wa.id])
            })

            riskFactors.push({ factor: 'watch_area', weight: 1, contribution: riskContribution, detail: 'Watch area: ' + wa.name })
          }
        }
      }
    }

    // 5. Time decay (0-10)
    const occurredAt = new Date(incident.occurred_at).getTime()
    const ageHours = (Date.now() - occurredAt) / 3600000
    const timeDecay = Math.max(0, 1 - ageHours / 168)
    riskFactors.push({ factor: 'recency', weight: timeDecay, contribution: timeDecay * 10, detail: 'Age: ' + Math.round(ageHours) + 'h (decays over 7 days)' })

    // 6. Duplicate detection (-5)
    let isDuplicate = false
    let duplicateOf: string | null = null
    const similar = await withTenantContext(organizationId, async (client) => {
      const result = await client.query("SELECT id, title FROM intelligence.incidents WHERE owner_organization_id = $1 AND id != $2 AND is_duplicate = false AND title ILIKE $3 AND occurred_at BETWEEN $4::timestamptz - interval '24 hours' AND $4::timestamptz + interval '24 hours' LIMIT 5", [organizationId, id, '%' + incident.title.slice(0, 30) + '%', incident.occurred_at])
      return result.rows
    })

    if (similar.length > 0) {
      isDuplicate = true
      duplicateOf = similar[0].id
      riskFactors.push({ factor: 'duplicate', weight: 0.5, contribution: -5, detail: 'Possible duplicate of: ' + similar[0].title })
    }

    // Calculate final risk score
    const totalContribution = riskFactors.reduce((sum, f) => sum + f.contribution, 0)
    const riskScore = Math.min(100, Math.max(0, Math.round(totalContribution * 100) / 100))

    // Update incident with risk score and correlation data
    await withTenantContext(organizationId, async (client) => {
      await client.query('UPDATE intelligence.incidents SET risk_score = $1, risk_factors = $2::jsonb, correlated_at = now(), is_duplicate = $3, duplicate_of = $4 WHERE id = $5', [riskScore, JSON.stringify(riskFactors), isDuplicate, duplicateOf, id])
    })

    // Write audit
    await withTenantContext(organizationId, async (client) => {
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.incident_correlated', entitySchema: 'intelligence', entityTable: 'incidents', entityId: id, requestId: request.id, afterData: { riskScore, riskFactors, assetExposures: assetExposures.length, watchIntersections: watchIntersections.length } })
    })

    return { incidentId: id, riskScore, riskFactors, assetExposures, watchIntersections, isDuplicate, duplicateOf }
  })

'''

s = s[:start] + new_correlate + s[end:]
open(p, 'w').write(s)
print('done')

