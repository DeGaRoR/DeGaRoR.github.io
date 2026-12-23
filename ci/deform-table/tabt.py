# tabt.py - deform-table: out/sz_<n>.jsonl (_size_probe, production settings) + out/d_<n>.json (sz2c replica, --map) -> tables.txt, rule.txt
import json, re, glob, os
REAL = {}
for l in open('real_empty.txt'):
    f = l.split()[0]; m = re.search(r'empty=([\d.]+)', l); REAL[f] = float(m.group(1)) if m else None
VAL = list(REAL.keys())
def load(p):
    try: return json.loads(open(p).readline())
    except Exception as e: return None
files = VAL + sorted('builds/player/' + os.path.basename(p) for p in glob.glob('/workspace/wt/lb/flyDiy/builds/player/*.json'))
T, R = [], []; P = T.append
tot = {'val': [0, 0, 0], 'user': [0, 0, 0]}; passed, failed, noconv, missing = [], [], [], []
def br(x): return 'none' if x is None else '%.2f' % x
for f in files:
    n = os.path.basename(f)[:-5]; s = load('out/sz_%s.jsonl' % n); d = load('out/d_%s.json' % n)
    grp = 'val' if f in VAL else 'user'
    if not s or not d or 'err' in (s or {}):
        missing.append(n); P('== %s [%s]: NO VERDICT (probe %s, destroy %s)%s' % (f, grp, 'ok' if s else 'missing', 'ok' if d else 'missing', ' err ' + s['err'] if s and 'err' in s else '')); R.append('%-45s NO VERDICT' % n); continue
    e0, e1 = s['empty0'], s['empty1']; tot[grp][0] += e0; tot[grp][1] += e1; tot[grp][2] += 1
    rd = s['rounds']; unders = [x['under'] for x in rd]
    rises = [x['k'] for i, x in enumerate(rd) if i > 0 and x['under'] > rd[i - 1]['under']]
    conv = s.get('stillUnder', 0) == 0
    if not conv: noconv.append('%s(%d%s)' % (n, s['stillUnder'], ', rises at round ' + ','.join(map(str, rises)) if rises else ''))
    ct = rd[-1]['certMs'] / rd[0]['certMs'] if rd[0]['certMs'] else 0
    U, Sz = d['unsized'], d['sized']
    P('== %s [%s]' % (f, 'validated' if grp == 'val' else 'user'))
    P('  empty %.2f -> %.2f kg (%+.2f, %+.2f %%); sized members %d; kgByClass %s' % (e0, e1, e1 - e0, 100 * (e1 - e0) / e0, s['sized'], s['kgByClass']))
    if grp == 'val' and REAL.get(f): re_ = REAL[f]; P('  REALBAND real empty %.0f kg: before %+.1f %%, after %+.1f %%%s' % (re_, 100 * (e0 - re_) / re_, 100 * (e1 - re_) / re_, '  <-- OVER REAL + 3 %' if (e1 - re_) / re_ > 0.03 else ''))
    P('  under per round %s%s; unconv per round %s; cert time round %d / round 0 x%.2f (probe total %.0f s)' % (unders, '  <-- RISES AGAIN at round ' + ','.join(map(str, rises)) if rises else '', [x['unconv'] for x in rd], rd[-1]['k'], ct, s['ms'] / 1e3))
    P('  stillUnder %d%s; atCap %s' % (s.get('stillUnder', 0), (' (worst 5 of the last round: %s)' % rd[-1].get('worst')) if not conv else '', s.get('atCap') or 'none'))
    for nm, x in (('unsized', U), ('sized', Sz)):
        fb = x['firstBreak']
        P('  %-7s ult %.2f | first member break %s g | verdict %s (lets go at %s) | first broken %s' % (nm, x['ult'], br(x.get('breakAt')), x['verdict'], br(x.get('brokeAt')),
          ('%s beam %d cls %s seam %s how %s map %s' % (fb['tags'], fb['beam'], fb['cls'], fb['seam'], fb['how'], fb['sized'] or 'x1')) if fb else 'none'))
    ult = Sz['ult']; b0, b1 = U.get('breakAt'), Sz.get('breakAt')
    inf = lambda v: 1e9 if v is None else v
    EPS = 1e-6   # float: the ramp lands on ult as 5.6999999999999
    ok = inf(b1) >= ult - EPS and (inf(b1) >= inf(b0) - EPS or inf(b0) < U['ult'] - EPS)
    line = '%-45s %s  sized first break %s vs ult %.2f; today %s (ult %.2f)' % (n, 'PASS' if ok else 'FAIL', br(b1), ult, br(b0), U['ult'])
    if not ok: line += '  <-- ' + ('below ult' if inf(b1) < ult - EPS else 'earlier than today (%.3f < %.3f)' % (inf(b1), inf(b0))); failed.append('%s (%s -> %s, ult %.2f)' % (n, br(b0), br(b1), ult))
    else: passed.append(n)
    R.append(line)
def g(k):
    e0, e1, c = tot[k]; return '+%.2f kg (%+.2f %%, %d builds)' % (e1 - e0, 100 * (e1 - e0) / e0 if e0 else 0, c)
head = 'DONE deform-table: rule PASS %d/%d, FAIL %s; validated %s, user %s; not converging %s%s' % (len(passed), len(files), ', '.join(failed) or 'none', g('val'), g('user'), ', '.join(noconv) or 'none', ('; NO VERDICT ' + ', '.join(missing)) if missing else '')
open('tables.txt', 'w').write(head + '\n\n' + '\n'.join(T) + '\n'); open('rule.txt', 'w').write(head + '\n\n' + '\n'.join(R) + '\n'); print(head); print('\n'.join(R))
