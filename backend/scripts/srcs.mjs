import pg from 'pg'
const c = new pg.Client({ connectionString: 'postgresql://watchgrid:watchgrid@127.0.0.1:5433/watchgrid' })
await c.connect()
const r = await c.query("SELECT id, code, name, source_type, status FROM intelligence.sources WHERE source_type IN ('contributor','internal','partner') LIMIT 10")
console.log(JSON.stringify(r.rows, null, 2))
await c.end()
EOF
