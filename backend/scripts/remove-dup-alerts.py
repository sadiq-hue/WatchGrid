p = 'backend/src/modules/intelligence/index.ts'
s = open(p).read()

# Find the first watch-areas/:id/alerts endpoint
start = s.index("  app.get('/watch-areas/:id/alerts', async (request) => {")
# Find the next endpoint after it
end = s.index("  app.get('/map-views', async (request) => {", start)

# Remove from start to end
s = s[:start] + s[end:]
open(p, 'w').write(s)
print('done')

