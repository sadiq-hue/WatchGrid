import pg from 'pg'

const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid'
const pool = new pg.Pool({ connectionString: databaseUrl })
const organizationA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const organizationB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

try {
  await pool.query(`INSERT INTO core.organizations (id, organization_type, legal_name, status)
    VALUES ($1, 'intelligence_customer', 'RLS Verification A', 'active'),
      ($2, 'intelligence_customer', 'RLS Verification B', 'active')
    ON CONFLICT (id) DO NOTHING`, [organizationA, organizationB])
  await pool.query(`INSERT INTO intelligence.assets (owner_organization_id, asset_type, name)
    VALUES ($1, 'facility', 'RLS A'), ($2, 'facility', 'RLS B')`, [organizationA, organizationB])
  await pool.query(`INSERT INTO intelligence.watch_areas (owner_organization_id, name, geometry)
    VALUES ($1, 'RLS Area A', ST_SetSRID(ST_MakePoint(36.8,-1.2),4326)::geography),
      ($2, 'RLS Area B', ST_SetSRID(ST_MakePoint(37.0,-1.4),4326)::geography)`, [organizationA, organizationB])

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`SELECT set_config('app.organization_id', $1, true)`, [organizationA])
    await client.query('SET LOCAL ROLE watchgrid_tenant_runtime')
    const visible = await client.query(`SELECT name FROM intelligence.assets WHERE name IN ('RLS A', 'RLS B') ORDER BY name`)
    if (visible.rows.length !== 1 || visible.rows[0].name !== 'RLS A') {
      throw new Error(`Tenant RLS failed: ${JSON.stringify(visible.rows)}`)
    }
    const forbidden = await client.query(`UPDATE intelligence.assets SET description = 'cross-tenant' WHERE name = 'RLS B'`)
    if (forbidden.rowCount !== 0) throw new Error('Tenant RLS allowed a cross-tenant update')
    const visibleAreas = await client.query(`SELECT name FROM intelligence.watch_areas WHERE name IN ('RLS Area A','RLS Area B') ORDER BY name`)
    if (visibleAreas.rows.length !== 1 || visibleAreas.rows[0].name !== 'RLS Area A') {
      throw new Error(`Watch-area tenant RLS failed: ${JSON.stringify(visibleAreas.rows)}`)
    }
    const forbiddenArea = await client.query(`UPDATE intelligence.watch_areas SET minimum_confidence=0.9 WHERE name='RLS Area B'`)
    if (forbiddenArea.rowCount !== 0) throw new Error('Tenant RLS allowed a cross-tenant watch-area update')
    await client.query('ROLLBACK')
  } finally {
    client.release()
  }
  console.log('Tenant RLS verification passed')
} finally {
  await pool.query(`DELETE FROM intelligence.assets WHERE owner_organization_id IN ($1, $2)`, [organizationA, organizationB]).catch(() => undefined)
  await pool.query(`DELETE FROM core.organizations WHERE id IN ($1, $2)`, [organizationA, organizationB]).catch(() => undefined)
  await pool.end()
}

