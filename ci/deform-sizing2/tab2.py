# tab2.py - deform-sizing2 tables -> tables.txt
import json, os
B = ['pa28_cherokee_2026-12-04', 'spitfire_wip_2026-12-04', 'dc3_2026-10', 'camel_2026-10', 'archaeopteryx_2026-11-10', 'lazair_2026-12-04', 'chinook_stol_2026-12-04', 'cub']
def ld(p):
    try: return json.load(open(p))
    except Exception as e: return {'err': str(e)}
def g(x): return None if x is None else round(x, 2)
def mem(m): return '%s [%s/%s] beam %d%s fu %.2f/%.2f kN stamped/phys%s' % (m['tags'], m['cls'], m['seam'] or '-', m['beam'], (' SIZED r %.2f' % m['sized']) if m['sized'] else ' unsized', m['fuStamped'], m['fuPhys'], ('' if m['fcStamped'] is None else ', fc0 %.2f/%.2f' % (m['fcStamped'], m['fcPhys'])))
out = []; P = out.append; below = []; moved = {'sized': 0, 'unsized': 0, 'same member': 0}; k1cmp = []
def gat(s):  # the g the verdict reads (brokeAt, else breakAt)
    return s.get('brokeAt') if s.get('brokeAt') is not None else s.get('breakAt')
for n in B:
    A = ld('out/%s.json' % n); K = ld('out/k1_%s.json' % n)
    P('=' * 110); P(n + (' (CONTROL)' if n == 'cub' else ''))
    if 'err' in A: P('  ERROR ' + A['err']); continue
    P('  sized members %d (map), rounds %s' % (len(json.load(open('out/map_%s.json' % n))), A['rounds']))
    for tag, R in [('', A), ('k unchanged: ', K)]:
        if 'err' in R: P('  %sERROR %s' % (tag, R['err'])); continue
        for s in ['unsized', 'sized']:
            if tag and s == 'unsized': continue
            x = R[s]
            P('  %s%-8s %-18s ult %.2f (limit %s) | yieldAt %s breakAt %s brokeAt %s brokeKey %s seam %s | broken %d | replica %s' % (tag, s, x.get('verdict'), x['ult'], x.get('limit'), g(x.get('yieldAt')), g(x.get('breakAt')), g(x.get('brokeAt')), x.get('brokeKey'), x.get('brokeSeam'), x['nBroken'], 'same' if x['replica']['same'] else 'DIFFERS ' + str(x['replica'].get('verdict'))))
            if x['firstBreak']: P('      firstBreak: %s, how %s' % (mem(x['firstBreak']), x['firstBreak']['how']))
            P('      first 5 broken (order, t s): ' + '; '.join('%s %s/%s%s t%.2f' % (m['tags'], m['cls'], m['seam'] or '-', ' r%.2f' % m['sized'] if m['sized'] else '', m['t']) for m in x['first5']))
            v = gat(x)
            if v is not None and v < x['ult']: below.append('%s%s %s (%.2f g < ult %.2f)' % (tag, n, s, v, x['ult']))
            if v is None and 'BROKE' in (x.get('verdict') or ''): P('      (verdict %s: no break g recorded)' % x.get('verdict'))
    if 'err' not in A and n != 'cub':
        u, s = A['unsized']['firstBreak'], A['sized']['firstBreak']
        if u and s: moved['same member' if u['beam'] == s['beam'] else ('sized' if s['sized'] else 'unsized')] += 1
    if 'err' not in K and 'err' not in A:
        a, b, c = gat(A['unsized']), gat(A['sized']), gat(K['sized'])
        k1cmp.append((n, a, b, c))
P('=' * 110)
P('BELOW cert.ult: ' + (', '.join(below) or 'none'))
P('first break of the sized side (7, vs the unsized side): ' + ', '.join('%s %d' % kv for kv in moved.items()))
P('destroy g: build | unsized | sized | sized, k unchanged')
for n, a, b, c in k1cmp: P('  %-28s %6s %6s %6s' % (n, g(a), g(b), g(c)))
open('tables.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
