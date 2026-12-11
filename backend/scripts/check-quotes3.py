lines = open('frontend/src/components/dashboard/CaseWorkspace.tsx').read().splitlines()
for i in range(409, 418):
    line = lines[i]
    single = line.count(chr(39))
    double = line.count(chr(34))
    backtick = line.count(chr(96))
    if single % 2 != 0 or double % 2 != 0 or backtick % 2 != 0:
        print(f'Line {i+1}: unbalanced (single={single}, double={double}, backtick={backtick})')
        print(f'  {line[:120]}')
print('done')

