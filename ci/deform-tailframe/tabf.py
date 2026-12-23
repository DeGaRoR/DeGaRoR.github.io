# tabf.py - deform-tailframe: out/<V>/sz_<card>.jsonl + d_<card>.json, out/rr_<A|B>_<card>.json -> tables.txt; deform-table's A numbers compared
import json, os
PL = ['ls4_2026-11', 'beaver_2026-12-04', 'dc3_2026-10', 'cessna172r_2026-11-08', 'pc6_drafting_2026-11-11', 'spitfire_wip_2026-12-04', 'cub_2026-09-20_corrected']
VN = {'A': 'as today', 'B': 'tailRootFrame=1', 'C': 'capfit=20', 'D': 'tailRootFrame=1 + capfit=20'}
def ld(p):
    try: return json.loads(open(p).readline())
    except Exception: return None
br = lambda x: 'none' if x is None else '%.2f' % x
out, head = [], {}; P = out.append; ls4 = {}; kg = {}; cap = {}
for n in PL:
    P('=' * 30 + ' ' + n)
    T = ld('../deform-table/out/sz_%s.jsonl' % n); TD = ld('../deform-table/out/d_%s.json' % n)
    for v in 'ABCD':
        s, d = ld('out/%s/sz_%s.jsonl' % (v, n)), ld('out/%s/d_%s.json' % (v, n))
        if not s or not d or 'err' in s: P(' %s (%s): NO VERDICT%s' % (v, VN[v], (' err ' + s['err']) if s and 'err' in s else '')); continue
        rd = s['rounds']; U, Z = d['unsized'], d['sized']
        rises = [x['k'] for i, x in enumerate(rd) if i and x['under'] > rd[i - 1]['under']]
        kg.setdefault(n, {})[v] = (s['empty0'], s['empty1']); cap.setdefault(v, 0); cap[v] += len(s.get('atCap') or [])
        if n.startswith('ls4'): ls4[v] = Z.get('breakAt'); ls4['n' + v] = len(s.get('atCap') or [])
        fb = lambda x: ('%s b%d %s %s %s map %s' % (x['firstBreak']['tags'], x['firstBreak']['beam'], x['firstBreak']['cls'], x['firstBreak']['seam'], x['firstBreak']['how'], x['firstBreak']['sized'] or 'x1')) if x.get('firstBreak') else 'none'
        P(' %s (%s): empty0 %.2f -> empty1 %.2f kg (%+.2f, %+.2f %%); sized %d; kgByClass %s' % (v, VN[v], s['empty0'], s['empty1'], s['empty1'] - s['empty0'], 100 * (s['empty1'] - s['empty0']) / s['empty0'], s['sized'], s['kgByClass']))
        P('    under per round %s%s; unconv per round %s; cert time last/round0 x%.2f (round0 %.0f s; probe %.0f s)' % ([x['under'] for x in rd], ('  <-- RISES at round ' + ','.join(map(str, rises))) if rises else '', [x['unconv'] for x in rd], rd[-1]['certMs'] / rd[0]['certMs'], rd[0]['certMs'] / 1e3, s['ms'] / 1e3))
        P('    stillUnder %d%s' % (s.get('stillUnder', 0), ('; worst of last round %s' % rd[-1].get('worst')) if s.get('stillUnder') else ''))
        P('    atCap %d %s' % (len(s.get('atCap') or []), s.get('atCap') or ''))
        for nm, x in (('unsized', U), ('sized', Z)):
            P('    %-7s ult %.2f | first break %s | %s (lets go %s) | first broken %s' % (nm, x['ult'], br(x.get('breakAt')), x['verdict'], br(x.get('brokeAt')), fb(x)))
        if v == 'A' and T and TD:
            same = abs(T['empty0'] - s['empty0']) < 1e-6 and abs(T['empty1'] - s['empty1']) < 1e-6 and [x['under'] for x in T['rounds']] == [x['under'] for x in rd] and TD['unsized'].get('breakAt') == U.get('breakAt') and TD['sized'].get('breakAt') == Z.get('breakAt')
            P('    vs deform-table (b94549179b): %s' % ('REPRODUCED (empty0/1, under per round, first breaks)' if same else 'DIFFERS: table empty %.2f->%.2f under %s breaks %s->%s' % (T['empty0'], T['empty1'], [x['under'] for x in T['rounds']], br(TD['unsized'].get('breakAt')), br(TD['sized'].get('breakAt')))))
            head.setdefault('repro', []).append(n + (' yes' if same else ' NO'))
    ra, rb = ld('out/rr_A_%s.json' % n), ld('out/rr_B_%s.json' % n)
    if ra and rb:
        P(' UNSIZED A vs B (rr.js): beams %d -> %d; members past 1: %d -> %d; unconv A %s | B %s' % (ra['nBeams'], rb['nBeams'], ra['over'], rb['over'], list((ra['unconv'] or {}).keys()) or 'none', ['%s(conv %.3f res %.2f)' % (k, x['conv'], x['res']) for k, x in (rb['unconv'] or {}).items()] or 'none'))
        da, db = ld('out/A/d_%s.json' % n), ld('out/B/d_%s.json' % n)
        if da and db: P('   destroy unsized: A %s first break %s (%s) | B %s first break %s (%s)' % (da['unsized']['verdict'], br(da['unsized'].get('breakAt')), da['unsized']['firstBreak'] and da['unsized']['firstBreak']['tags'], db['unsized']['verdict'], br(db['unsized'].get('breakAt')), db['unsized']['firstBreak'] and db['unsized']['firstBreak']['tags']))
        wa = {}; [wa.setdefault(m['tags'], []).append(m) for m in ra['members'] if m['watched']]
        wb = {}; [wb.setdefault(m['tags'], []).append(m) for m in rb['members'] if m['watched']]
        for t in sorted(set(wa) | set(wb)):
            f = lambda L: ' / '.join('r %.3f (Ft %.2f %s, Fc %.2f %s)' % (m['r'], m['Ft'], m['byT'], m['Fc'], m['byC']) for m in sorted(L, key=lambda m: -m['r'])[:2]) if L else 'absent'
            P('   %-9s max r A %s | B %s   [A: %s] [B: %s]' % (t, '%.3f' % max(m['r'] for m in wa[t]) if t in wa else '-', '%.3f' % max(m['r'] for m in wb[t]) if t in wb else '-', f(wa.get(t)), f(wb.get(t))))
kgs = '; '.join('%s %s' % (n.split('_')[0], '/'.join('%+.1f' % (kg[n][v][1] - kg[n][v][0]) if v in kg.get(n, {}) else '?' for v in 'ABCD')) for n in PL)
H = 'DONE deform-tailframe: LS4 first break A %s B %s C %s D %s (ult 7.95); atCap A %s B %s C %s D %s; kg A/B/C/D per plane: %s' % tuple([br(ls4.get(v)) for v in 'ABCD'] + [ls4.get('n' + v, '?') for v in 'ABCD'] + [kgs])
open('tables.txt', 'w').write(H + '\n(atCap counts are the LS4\'s; fleet atCap totals A/B/C/D: %s)\nA reproduces deform-table: %s\n\n' % ('/'.join(str(cap.get(v, '?')) for v in 'ABCD'), ', '.join(head.get('repro', []))) + '\n'.join(out) + '\n'); print(H)
