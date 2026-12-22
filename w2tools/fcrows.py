#!/usr/bin/env python3
# fcrows.py <log> <out section file>: writes the whole FRAMECOST section in full; prints each FAIL row with the lines that follow it up to the next ok/FAIL row (its detail, JSON or not)
import sys, re
t = open(sys.argv[1], errors='replace').read().split('\n'); sec, cur = [], None
for l in t:
    m = re.match(r'^=== (\S+) ===$', l)
    if m: cur = m.group(1); continue
    if cur == 'FRAMECOST': sec.append(l)
open(sys.argv[2], 'w').write('\n'.join(sec) + '\n')
out, i, n = [], 0, 0
while i < len(sec):
    if re.match(r'^\s*FAIL\s', sec[i]):
        n += 1; out.append(sec[i].rstrip()); j = i + 1
        while j < len(sec) and not re.match(r'^\s*(FAIL|ok|PASS)\s', sec[j]) and not sec[j].startswith('GATE ') and sec[j].strip() and (sec[j].startswith('    ') or sec[j].lstrip().startswith(('{', '[', '"', '}', ']'))):
            out.append('    | ' + sec[j].rstrip()); j += 1
        i = j
    else: i += 1
print(f'\nFRAMECOST: the whole section in full is framecost_rows.txt ({len(sec)} lines); its FAIL rows ({n}) with the lines that follow each (detail):')
print('\n'.join('  ' + l for l in out) if out else '  none')
