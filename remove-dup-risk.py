p = 'apps/api/src/modules/intelligence/index.ts'
s = open(p).read()

# Find the first risk endpoint (old one)
start = s.index("  app.get('/incidents/:id/risk', async (request) => {")
# Find the next endpoint after it
end = s.index("  app.get('/watch-areas/:id/alerts', async (request) => {", start)

# Remove from start to end
s = s[:start] + s[end:]
open(p, 'w').write(s)
print('done')
