#!/usr/bin/env python3
# tr5sum.py <outdir> (<head> | final | --needbase): rg-treerows-5; A = run_A.log, B = run_B.log (+ rerun_<x>_<g>.log)
import sys, os, re
O, arg = sys.argv[1], sys.argv[2]
ID, A, B = 'rg-treerows-5', '5a1264c357137af6466e1c492ca6ba86ff76a152', 'b280efcf1eb879d69a120e79fcc52135c5207592'
GL = 'TREEWALK,FRAMECOST,WORLDRENDER,TREES,TREE,BIOME,STAND,COVER,COVERGROW,GREENGRASS,COMMITHYGIENE,RWYTREES'.split(',')
def rd(p): return open(p, errors='replace').read() if os.path.exists(p) else None
def sec(t, g):
    out, cur = [], None
    for l in (t or '').split('\n'):
        m = re.match(r'^=== (\S+) ===$', l)
        if m: cur = m.group(1); continue
        if cur == g: out.append(l)
    return out
def verdict(t, g): return re.findall(r'^GATE ' + re.escape(g) + r': (.*)$', t or '', re.M)
def fold(v):
    if not v: return None
    if any('FAIL' in x for x in v): return 'FAIL'
    if all(x.startswith('PASS') for x in v): return 'PASS'
    return 'OTHER'
def reason(t, g):
    s = '\n'.join(sec(t, g))
    if re.search(r'^CAP:', t, re.M) or 'ETIMEDOUT' in s: return 'CUT'
    if not sec(t, g) and re.search(r'unknown gate|no such gate', t, re.I): return 'ENV (no such gate on this ref)'
    if 'exit null' in s or 'SIGKILL' in s: return 'a child killed'
    if re.search(r'Error|threw|THROW', s): return 'THROW'
    return 'no GATE line'
def side(x):
    t = rd(f'{O}/run_{x}.log'); res = {}
    for g in GL:
        bl = (rd(f'{O}/blist.txt') or '').strip().split(',')
        if t is None or (x == 'B' and g not in bl):
            res[g] = dict(cell=None, f=None, t=None); continue
        rr = rd(f'{O}/rerun_{x}_{g}.log'); v = verdict(t, g); rv = verdict(rr, g)
        cell = (' / '.join(v)) if v else 'NO VERDICT (%s)' % reason(t, g)
        if rr is not None: cell += '  | alone again --jobs=1: ' + (' / '.join(rv) if rv else 'NO VERDICT (%s)' % reason(rr, g))
        res[g] = dict(cell=cell, f=(fold(rv) if rr is not None else fold(v)), t=(rr if rr is not None else t))
    return res
RA, RB = side('A'), side('B')
if arg == '--needbase': print(','.join(g for g in GL if RA[g]['f'] == 'FAIL' and g != 'FRAMECOST')); sys.exit(0)
c = {'PASS': 0, 'FAIL': 0, 'NO VERDICT': 0, 'OTHER': 0}
for g in GL:
    if RA[g]['cell'] is not None: c[RA[g]['f'] or 'NO VERDICT'] += 1
L = []
L.append((f'DONE {ID}  A: PASS {c["PASS"]} / FAIL {c["FAIL"]} / NO VERDICT {c["NO VERDICT"]}' + (f' / OTHER {c["OTHER"]}' if c['OTHER'] else '')) if arg == 'final' else arg)
L.append(f'{ID} (World - rocks & ground, TREE-ROWS final gates): A {A} (claude/tree-rows-1), B {B} (claude/tree-walk-2) only for gates red on A, FRAMECOST excepted; each built with build.js in its own checkout (not committed)')
L.append('verdicts from each gate\'s own GATE lines only; a gate with a killed child or no GATE line runs once more alone (--jobs=1)\n')
L.append('GATE lines:')
for g in GL: L.append(f'  {g:<14} A: {RA[g]["cell"] or "not run yet"}' + (f'   || B: {RB[g]["cell"]}' if RB[g]['cell'] is not None else ''))
for x, R in (('A', RA), ('B', RB)):
    t = R['TREEWALK']['t']
    if t is None: continue
    rows = [l.rstrip() for l in sec(t, 'TREEWALK') if re.match(r'^\s*(ok|FAIL)\s+(4|4b|5|5b)\s', l)]
    L.append(f'\nTREEWALK on {x}, the 4 / 4b / 5 (both) / 5b lines, word for word:'); L += rows or ['  (none found in its section)']
t = RA['FRAMECOST']['t']
if t is not None:
    s = sec(t, 'FRAMECOST')
    fr = [l.rstrip() for l in s if re.match(r'^\s*FAIL\s', l)]
    L.append(f'\nFRAMECOST on A, every RED row ({len(fr)}; "base -> now" as the gate prints it):'); L += fr or ['  none']
    fl = [l.rstrip() for l in s if 'fill after the stand opens' in l or 'fill-period frames' in l or 'the fill goes quiet within' in l]
    L.append('\nFRAMECOST on A, the fill after the stand opens, with its fill-period ok/FAIL lines (cub and cessna):'); L += fl or ['  (none found in its section)']
for x, R in (('A', RA), ('B', RB)):
    for g in GL:
        if R[g]['f'] == 'FAIL' and g != 'FRAMECOST':
            fr = [l.rstrip() for l in sec(R[g]['t'], g) if re.match(r'^\s*FAIL\s', l)]
            L.append(f'\n{g} on {x}, FAIL rows word for word:'); L += fr or ['  (no FAIL rows; see the GATE line)']
open(f'{O}/summary.txt', 'w').write('\n'.join(L) + '\n')
