#!/usr/bin/env python3
# reads the shards' JSON lines, writes the summary body (stdout). Usage: summarize.py <final 0|1> cc_0.jsonl cc_1.jsonl ...
import json, sys
final = sys.argv[1] == '1'
rows = []
for p in sys.argv[2:]:
    for ln in open(p):
        ln = ln.strip()
        if ln: rows.append(json.loads(ln))
rows.sort(key=lambda r: r['i'])
ok = [r for r in rows if 'error' not in r]
err = [r for r in rows if 'error' in r]
withbad = [r for r in ok if r['bad']]
withgov = [r for r in ok if r['badGoverning'] > 0]
def flag(r):
    f = []
    if r.get('validated'): f.append('VALIDATED(LB.VALIDATED ' + r['validated'] + ')')
    if r.get('realFigures'): f.append('REAL-FIGURES row (' + r['realFigures'].strip() + ')')
    if r.get('archae'): f.append('ARCHAEOPTERYX')
    if r.get('pc6'): f.append('PC-6')
    return ' '.join(f)
vset = [r for r in withgov if r.get('validated') or r.get('realFigures') or r.get('archae') or r.get('pc6')]
vnames = sorted(set((r.get('name') or r['file']) + ' [' + r['key'] + ']' for r in vset))
first = ('DONE' if final else 'PARTIAL') + ' deform-w4-certconv (probe only) on master 8dec759d6: %d builds; any case conv >= 1e-3: %d; any such case governing a member: %d; validated set with one: %s' % (
    len(ok), len(withbad), len(withgov), ', '.join(vnames) if vnames else 'none')
print(first)
print()
print('Builds attempted: %d (loaded and certified: %d; not loaded / errors: %d).' % (len(rows), len(ok), len(err)))
print()
print('== SORTED (most members governed by a case with conv >= 1e-3 first) ==')
for r in sorted(ok, key=lambda r: (-r['badGoverning'], -len(r['bad']), r['i'])):
    if not r['bad'] and not r['soft']: continue
    print('%4d governed | %s | %s | nb %s | limit %s g | verdict %s%s' % (r['badGoverning'], r.get('name') or '', r['key'], r.get('nb'), r.get('limit'), r.get('verdict'), ('  ** ' + flag(r)) if flag(r) else ''))
    for p in sorted(r['bad'], key=lambda p: -(p['governs'] or 0)):
        print('       conv>=1e-3: %-12s conv %.4g m iters %s max|u| %.4g m |r|max %.4g N governs %s' % (p['name'], p['conv'], p['iters'], p['umax'] or 0, p['rmax'] or 0, p['governs']))
    for p in r['soft']:
        print('       1e-6<conv<1e-3: %-12s conv %.4g m iters %s max|u| %.4g m governs %s' % (p['name'], p['conv'], p['iters'], p['umax'] or 0, p['governs']))
print()
print('== BUILDS WITH EVERY STATIC CASE CONVERGED (conv <= 1e-6) ==')
for r in ok:
    if not r['bad'] and not r['soft']:
        print('   %s | %s | limit %s g | verdict %s%s' % (r.get('name') or '', r['key'], r.get('limit'), r.get('verdict'), ('  ** ' + flag(r)) if flag(r) else ''))
print()
print('== NOT LOADED / ERRORS (each with its reason, word for word) ==')
for r in err:
    print('   %s (from %s): %s' % (r['key'], '; '.join(r['from']), r['error']))
