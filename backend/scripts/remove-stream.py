p = 'backend/src/modules/intelligence/index.ts'
s = open(p).read()

start = s.index("  app.log.info('[INTELLIGENCE] from-observations registered, about to register stream...')")
# Find the end of the stream route handler
end_marker = "  })\n\n  app.post('/connectors/:id/sync'"
end = s.index(end_marker, start) + len("  })\n\n")

# Remove from start to end
s = s[:start] + s[end:]
open(p, 'w').write(s)
print('done')

