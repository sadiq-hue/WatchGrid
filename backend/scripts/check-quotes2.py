lines = open('frontend/src/components/dashboard/CaseWorkspace.tsx').read().splitlines()
for i in range(405, 415):
    line = lines[i]
    single = line.count("'")
    double = line.count('"')
    backtick = line.count('`')
    if single % 2 != 0 or double % 2 != 0 or backtick % 2 != 0:
        print(f'Line {i+1}: unbalanced quotes (single={single}, double={double}, backtick={backtick})')
        print(f'  {line[:120]}')
print('done')

