lines = open('apps/api/src/modules/intelligence/index.ts').read().splitlines()
start = None
end = None
for i, line in enumerate(lines):
    if "app.post('/incidents/:id/correlate'" in line:
        start = i
    if start is not None and "app.post('/incidents/correlate-all'" in line:
        end = i
        break
print('start:', start+1 if start else None, 'end:', end+1 if end else None)
