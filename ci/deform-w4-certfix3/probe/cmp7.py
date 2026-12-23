# ci/deform-w4-certfix3/cmp7.py - R vs P certificates from certfix3_probe.js rows and envelope files.
# usage: python3 -I cmp7.py results_R.jsonl results_P.jsonl env_R env_P keys63.txt
# A certificate DIFFERS when any of these differ between R and P:
#  - numbers (limit, ult, nCases, nPut, brokeAt, breakAt, yieldAt, every put's conv / res / iters, every unconv's conv / res / iters,
#    every member's Ft and Fc): beyond 1e-6 relative, i.e. |a-b| > 1e-6 * max(|a|,|b|) (two values both 0 or both null are equal);
#  - names (verdict, brokeKey, the case-name list, the unconv names, the put names in order, each member's governing case byT/byC by name,
#    the member tags): any difference.
# certKey and the timings (certMs, destroyMs, ms) are NOT part of the comparison; the key is reported apart.
import sys, json, os
RF, PF, ER, EP, KF = sys.argv[1:6]
rd = lambda f: {r['i']: r for r in map(json.loads, open(f))} if os.path.exists(f) else {}
RA, PA = rd(RF), rd(PF)
KEYS = [(int(l.split(' ', 1)[0]), l.split(' ', 1)[1].strip()) for l in open(KF) if l.strip()]
def rel(a, b):
    if a is None or b is None: return 0.0 if a == b else float('inf')
    if a == b: return 0.0
    return abs(a - b) / max(abs(a), abs(b))
TOL = 1e-6
def cmp_rows(r, p):
    d = []
    for k in ('limit', 'ult', 'nCases', 'nPut', 'brokeAt', 'breakAt', 'yieldAt'):
        x = rel(r.get(k), p.get(k))
        if x > TOL: d.append('%s %s / %s (rel %.3g)' % (k, r.get(k), p.get(k), x))
    for k in ('verdict', 'brokeKey', 'loadErrors'):
        if r.get(k) != p.get(k): d.append('%s %r / %r' % (k, r.get(k), p.get(k)))
    pr, pp = r.get('puts', []), p.get('puts', [])
    if [q['name'] for q in pr] != [q['name'] for q in pp]: d.append('put names/order differ')
    else:
        for a, b in zip(pr, pp):
            for k in ('conv', 'res', 'iters'):
                x = rel(a.get(k), b.get(k))
                if x > TOL: d.append('put %s %s %s / %s (rel %.3g)' % (a['name'], k, a.get(k), b.get(k), x))
    ur, up = r.get('unconv') or {}, p.get('unconv') or {}
    if sorted(ur) != sorted(up): d.append('unconv names %s / %s' % (sorted(ur), sorted(up)))
    else:
        for n in ur:
            for k in ('conv', 'res', 'iters'):
                x = rel(ur[n].get(k), up[n].get(k))
                if x > TOL: d.append('unconv %s %s %s / %s (rel %.3g)' % (n, k, ur[n].get(k), up[n].get(k), x))
    fb_r, fb_p = r.get('firstBreak') or {}, p.get('firstBreak') or {}
    if json.dumps(fb_r, sort_keys=True) != json.dumps(fb_p, sort_keys=True):
        # compare numerically key by key
        for k in sorted(set(fb_r) | set(fb_p)):
            a, b = fb_r.get(k), fb_p.get(k)
            if isinstance(a, (int, float)) and isinstance(b, (int, float)):
                if rel(a, b) > TOL: d.append('firstBreak.%s %s / %s' % (k, a, b))
            elif a != b: d.append('firstBreak.%s %r / %r' % (k, a, b))
    return d
def cmp_env(i):
    a, b = os.path.join(ER, '%d.json' % i), os.path.join(EP, '%d.json' % i)
    if not (os.path.exists(a) and os.path.exists(b)): return None, ['envelope file missing on %s' % ('R' if not os.path.exists(a) else 'P')], None
    R, P = json.load(open(a)), json.load(open(b))
    d, mem = [], []
    if R['names'] != P['names']: d.append('case-name list differs (%d / %d names)' % (len(R['names']), len(P['names'])))
    if len(R['Ft']) != len(P['Ft']): return (R.get('certKey'), P.get('certKey')), d + ['member count %d / %d' % (len(R['Ft']), len(P['Ft']))], None
    if R['tags'] != P['tags']: d.append('member tags differ')
    for b_ in range(len(R['Ft'])):
        why = []
        for kind, by in (('Ft', 'byT'), ('Fc', 'byC')):
            x = rel(R[kind][b_], P[kind][b_])
            if x > TOL: why.append('%s %.6g / %.6g N (rel %.3g)' % (kind, R[kind][b_], P[kind][b_], x))
            gr = R['names'][R[by][b_]] if R[by][b_] >= 0 else '-'
            gp = P['names'][P[by][b_]] if P[by][b_] >= 0 else '-'
            if gr != gp: why.append('%s %s / %s' % (by, gr, gp))
        if why: mem.append((max([rel(R[k][b_], P[k][b_]) for k in ('Ft', 'Fc')]), b_, R['tags'][b_], why))
    mem.sort(key=lambda t: -t[0] if t[0] != float('inf') else -1e300)
    return (R.get('certKey'), P.get('certKey')), d, (mem, len(R['Ft']))
f = lambda x, n=2: '-' if x is None else ('%.*f' % (n, x))
def col(r):
    if not r: return 'NOT RUN'
    if r.get('error'): return 'ERROR ' + r['error'].split('\n')[0]
    u = r.get('unconv') or {}
    us = '; '.join('%s conv %s res %s it %s' % (k, f(v.get('conv'), 4), ('%.3g' % v['res']) if v.get('res') is not None else '-', v.get('iters')) for k, v in u.items())
    return 'limit %s g | destroy %s g (%s) | cert.unconv %d%s | cert %d ms' % (r.get('limit'), f(r.get('brokeAt')), r.get('verdict'), len(u), (' [' + us + ']') if u else '', r.get('certMs', -1))
out, same, differ, keys_same, keys_diff, missing = [], 0, [], 0, 0, []
for i, key in KEYS:
    r, p = RA.get(i), PA.get(i)
    out.append('%d %s | %s' % (i, key, (r or p or {}).get('name')))
    out.append('   R: ' + col(r)); out.append('   P: ' + col(p))
    if not (r and p) or r.get('error') or p.get('error'):
        missing.append(key); out.append('   NOT COMPARED (missing or error on a side)'); continue
    d = cmp_rows(r, p)
    ks, de, em = cmp_env(i)
    d += de
    mems = []
    if em:
        mems, nb = em
        if mems: d.append('%d of %d members differ' % (len(mems), nb))
    out.append('   cert key: R %s / P %s (%s)' % (r.get('certKey'), p.get('certKey'), 'same' if r.get('certKey') == p.get('certKey') else 'differs'))
    if r.get('certKey') == p.get('certKey'): keys_same += 1
    else: keys_diff += 1
    if not d: same += 1; out.append('   CERTIFICATE: identical (beyond 1e-6 relative: nothing)')
    else:
        differ.append(key); out.append('   CERTIFICATE: DIFFERS - ' + ' | '.join(d[:20]) + (' | ... %d more' % (len(d) - 20) if len(d) > 20 else ''))
        for x, b_, tg, why in mems[:10]: out.append('      member %d %s: %s' % (b_, tg, '; '.join(why)))
n = len(KEYS) - len(missing)
print('RESULT: R vs P certificates identical except the key on %d of %d (compared %d; differ: %s; not compared: %s); cert key differs on %d, same on %d' % (same, len(KEYS), n, ', '.join(differ) or 'none', ', '.join(missing) or 'none', keys_diff, keys_same))
print()
print('\n'.join(out))
