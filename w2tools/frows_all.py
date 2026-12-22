#!/usr/bin/env python3
# frows_all.py <log>: every gate's FAIL rows with the lines that follow each (its detail), per gate section
import sys, re
t = open(sys.argv[1], errors='replace').read().split('\n'); secs, cur = {}, None
for l in t:
    m = re.match(r'^=== (\S+) ===$', l)
    if m: cur = m.group(1); secs.setdefault(cur, []); continue
    if cur: secs[cur].append(l)
print('\nFAIL rows with their detail (the lines after each up to the next ok/FAIL row), per gate:')
any_ = False
for g, sec in secs.items():
    out, i = [], 0
    while i < len(sec):
        if re.match(r'^\s*FAIL\s', sec[i]):
            out.append(sec[i].rstrip()); j = i + 1
            while j < len(sec) and not re.match(r'^\s*(FAIL|ok|PASS)\s', sec[j]) and not sec[j].startswith('GATE ') and sec[j].strip() and (sec[j].startswith('    ') or sec[j].lstrip().startswith(('{', '[', '"', '}', ']'))):
                out.append('    | ' + sec[j].rstrip()); j += 1
            i = j
        else: i += 1
    if out: any_ = True; print(f'  {g}:'); print('\n'.join('    ' + l for l in out))
if not any_: print('  none')
