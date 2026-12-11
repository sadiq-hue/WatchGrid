p = 'backend/src/modules/intelligence/index.ts'
s = open(p).read()
s = s.replace("  app.log.info('[INTELLIGENCE] Module loading...')\n", '')
s = s.replace("  app.log.info('[INTELLIGENCE] About to register stream route...')\n", '')
s = s.replace("  app.log.info('[INTELLIGENCE] Module function completing...')\n", '')
open(p, 'w').write(s)
print('done')

