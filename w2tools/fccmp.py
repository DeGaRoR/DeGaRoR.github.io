#!/usr/bin/env python3
# fccmp.py <our log> <cand7-3 run.log>: FRAMECOST against a0-cand7-3's table (28eb53644): GATE lines; each FAIL row "same on cand7-3" / "NOT on cand7-3" (word for word), by name base->now where only the figures differ; cand7-3's rows not here; every "a -> b" line that differs
import sys, re
def sec(p):
    out, cur = [], None
    for l in open(p, errors='replace').read().split('\n'):
        m = re.match(r'^=== (\S+) ===$', l)
        if m: cur = m.group(1); continue
        if cur == 'FRAMECOST': out.append(l.rstrip())
    return out
a, b = sec(sys.argv[1]), sec(sys.argv[2])
ga = [l for l in a if l.startswith('GATE FRAMECOST')]; gb = [l for l in b if l.startswith('GATE FRAMECOST')]
fa = [l.strip() for l in a if re.match(r'^\s*FAIL\s', l)]; fb = [l.strip() for l in b if re.match(r'^\s*FAIL\s', l)]
key = lambda r: re.sub(r'-?\d+(\.\d+)?(e[-+]?\d+)?', '#', r)
bk = {}; [bk.setdefault(key(r), []).append(r) for r in fb]; bset = set(fb)
print('\nFRAMECOST against a0-cand7-3\'s table (claude/ci-results-a0-cand7-3 run.log, on 28eb53644; copied here as cand7-3_run.log):')
print('  here:     ' + (' / '.join(ga) or 'no GATE line')); print('  cand7-3:  ' + (' / '.join(gb) or 'no GATE line'))
print(f'  FAIL rows here ({len(fa)}):')
for r in fa:
    if r in bset: print('    same on cand7-3  | ' + r); bk.get(key(r), []).remove(r) if r in bk.get(key(r), []) else None
    elif bk.get(key(r)): o = bk[key(r)].pop(0); print('    MOVED vs cand7-3 | ' + o + '  ->  ' + r)
    else: print('    NOT on cand7-3   | ' + r)
left = [r for v in bk.values() for r in v]
print(f'  cand7-3 FAIL rows not here ({len(left)}):'); print('\n'.join('    ' + r for r in left) if left else '    none')
arrow = lambda s: {l.strip() for l in s if re.search(r'-?\d[\d.e+-]* -> -?\d', l) and 'SELF-TEST' not in l}
na, nb = arrow(a), arrow(b)
d = sorted(na - nb)
print(f'  every "a -> b" line here that is not word for word on cand7-3 ({len(d)}; FAIL rows included):'); print('\n'.join('    ' + l for l in d) if d else '    none')
