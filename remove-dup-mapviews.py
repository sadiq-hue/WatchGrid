p = 'apps/api/src/modules/intelligence/index.ts'
s = open(p).read()

# Find the second set of map-views endpoints
start = s.index("  app.get('/map-views', async (request) => {", s.index("  app.get('/map-views', async (request) => {") + 1)
# Find the end (next endpoint after the second map-views delete)
end = s.index("  app.post('/incidents/from-observations'", start)

# Remove from start to end
s = s[:start] + s[end:]
open(p, 'w').write(s)
print('done')
