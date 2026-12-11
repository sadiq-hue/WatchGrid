p = 'apps/api/src/modules/intelligence/index.ts'
s = open(p).read()
start = s.index("  app.post('/incidents/:id/correlate', async (request) => {")
end = s.index("  app.post('/incidents/correlate-all', async (request) => {")
s = s[:start] + s[end:]
open(p, 'w').write(s)
print('done')
