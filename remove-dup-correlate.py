p = 'apps/api/src/modules/intelligence/index.ts'
s = open(p).read()

# Find the first correlate-all endpoint
start = s.index("  app.post('/incidents/correlate-all', async (request) => {")
# Find the next endpoint after it
end = s.index("  app.get('/incidents/:id/risk', async (request) => {", start)

# Remove from start to end (the first correlate-all endpoint)
s = s[:start] + s[end:]
open(p, 'w').write(s)
print('done')
