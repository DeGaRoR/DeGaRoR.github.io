# ci/deform-w4-tailgust/tailgust_table.py - the per-build table, P (6bd15909f) vs T (275d762ee), from tailgust_probe.js rows.
# usage: python3 -I tailgust_table.py <P.jsonl> <T.jsonl> <envP> <envT> <validated26.txt> <keys63.txt> <certfix3 results_P.jsonl>
# The certfix columns first (helper 23's names, certfix3's columns.txt; "master" there is P here, "R" is T), then this job's.
# RULES: envelope moved = certfix_table.py's (|T - P| > 10 % of P, P >= 1 N; P < 1 N and T >= 1 N = "from 0"). destroy g moved =
# |T - P| > 10 % of P (or the verdict changed). A tie's cap UP = its certificate cap (fu or fc0 of the damage-on sim with the cert)
# on T greater than on P by more than 1e-6 relative. Governs = the member's Ft or Fc envelope governed (byT / byC) by the case set.
import sys, json, os
pF, tF, envP, envT, vF, keysF, c3F = sys.argv[1:8]
rd = lambda f: {r['i']: r for r in map(json.loads, open(f))} if os.path.exists(f) else {}
P, T, C3 = rd(pF), rd(tF), rd(c3F)
VALD = {}
for _l in open(vF):
    _p = [x.strip() for x in _l.split('|')]; VALD[_p[0]] = (_p[1], _p[2][len('VALIDATED SET:'):].strip() if len(_p) > 2 else '')
KEYS = [(int(l.split(' ', 1)[0]), l.split(' ', 1)[1].strip()) for l in open(keysF) if l.strip()]
f = lambda x, d=2: '-' if x is None else ('%.*f' % (d, x))
g = lambda r: r.get('brokeAt') if r else None
def ok(r): return r and not r.get('error')
def envmoves(i):
    pp, pt = os.path.join(envP, '%d.json' % i), os.path.join(envT, '%d.json' % i)
    if not (os.path.exists(pp) and os.path.exists(pt)): return None
    m, c = json.load(open(pp)), json.load(open(pt))
    if len(c['Ft']) != len(m['Ft']): return {'err': 'member count differs'}
    mv, mem, big = [], set(), set()
    for kind, by in (('Ft', 'byT'), ('Fc', 'byC')):
        for b in range(len(c[kind])):
            a, z = m[kind][b], c[kind][b]
            if (a >= 1 and abs(z - a) > 0.1 * a) or (a < 1 and z >= 1):
                mem.add(b)
                if abs(z - a) >= 1000: big.add(b)
                gm = m['names'][m[by][b]] if m[by][b] >= 0 and a > 0 else '-'
                gc = c['names'][c[by][b]] if c[by][b] >= 0 and z > 0 else '-'
                mv.append((abs(z - a), b, kind, a, z, gm, gc, m['tags'][b]))
    mv.sort(reverse=True)
    return {'n': len(mem), 'big': len(big), 'top': mv[:3], 'nb': len(c['Ft'])}
def gmov(p, t):
    a, b = g(p), g(t)
    if a is None and b is None: return p['verdict'] != t['verdict']
    if a is None or b is None: return True
    return abs(b - a) > 0.1 * a
def capsUp(p, t, k):
    pm = {x['bi']: x for x in p.get(k, [])}; n = 0; best = None
    for x in t.get(k, []):
        y = pm.get(x['bi'])
        if not y: continue
        for cap in ('cfu', 'cfc0'):
            if x[cap] > y[cap] * (1 + 1e-6):
                n += 1; r = x[cap] / y[cap]
                if not best or r > best[0]: best = (r, x['tags'], cap, y[cap], x[cap], x['gT'] if cap == 'cfu' else x['gC'])
                break
    return n, len(t.get(k, [])), best
def line(i, key):
    p, t = P.get(i), T.get(i)
    out = ['%s | %s%s' % (key, (VALD.get(key) or [None])[0] or (p or t or {}).get('name'), (' | VALIDATED SET: ' + VALD[key][1]) if key in VALD else '')]
    for lab, r in (('P', p), ('T', t)):
        if not r: out.append('   %s: NOT RUN YET' % lab); continue
        if r.get('error'): out.append('   %s: ERROR %s' % (lab, r['error'].split('\n')[0])); continue
        fb = r.get('firstBreak') or {}
        out.append('   %s: limit %s g | %s | first %s | cert %d ms | destroy %d ms' % (lab, r['limit'], r['verdict'], ('beam %s %s %s/%s' % (fb.get('beam'), fb.get('tags'), fb.get('cls'), fb.get('how'))) if fb else '-', r['certMs'], r['destroyMs']))
    if not (ok(p) and ok(t)): return '\n'.join(out)
    for lab, r in (('P', p), ('T', t)):
        u = r.get('unconv') or {}
        out.append('   %s cert.unconv: %d%s' % (lab, len(u), (' [' + '; '.join('%s conv %s res %s it %d' % (k, f(v['conv'], 4), '%.3g' % v['res'] if v.get('res') is not None else '-', v['iters']) for k, v in u.items()) + ']') if u else ''))
    E = envmoves(i)
    if E and 'err' not in E:
        out.append('   envelopes moved > 10 %%: %d of %d members (of them moved by >= 1 kN: %d)' % (E['n'], E['nb'], E['big']))
        for d, b, kind, a, z, gm, gc, tg in E['top']:
            out.append('      beam %d %s %s %s -> %s kN (%s) governing %s -> %s' % (b, tg, kind, f(a / 1000, 3), f(z / 1000, 3), ('%+.0f %%' % ((z - a) / a * 100)) if a >= 1 else 'from 0', gm, gc))
    d = (g(t) - g(p)) if g(t) is not None and g(p) is not None else None
    out.append('   destroy g move: %s; limit g %s' % (('%+.2f g' % d) if d is not None else '- (%s / %s)' % (p['verdict'], t['verdict']), 'same' if t['limit'] == p['limit'] else 'CHANGED %s -> %s' % (p['limit'], t['limit'])))
    st = [x for x in t.get('puts', []) if not x.get('nul') and x.get('steps')]
    out.append('   T load-stepped cases: %d%s' % (len(st), (' [' + '; '.join('%s %s' % (x['name'], 'kept' if x.get('stepsKept') else 'first answer stands') for x in st) + ']') if st else ''))
    out.append('   cert key: P %s / T %s' % (p.get('certKey'), t.get('certKey')))
    # tailgust's own
    gp = t.get('gustP') or {}; gi = t.get('gustInc') or {}
    s, fi = gp.get('stab'), gp.get('fin')
    out.append('   TAIL GUST (T): stab %s | fin %s' % (
        ('mu %.2f K %.3f a %.2f/rad S %.2f m2; lift increment up %+.0f N / down %+.0f N' % (s['mu'], s['K'], s['slope'], s['S'], (gi.get('gustStabUp') or {'inc': [0, float('nan')]})['inc'][1], (gi.get('gustStabDn') or {'inc': [0, float('nan')]})['inc'][1])) if s else 'no case (no wing / stab strips)',
        ('mu %.2f K %.3f a %.2f/rad S %.2f m2 l_t %.2f m k_z %.2f m, side gust %.2f m/s; side-force increment R %+.0f N / L %+.0f N' % (fi['mu'], fi['K'], fi['slope'], fi['S'], fi['lt'], fi['kz'], fi['side'], (gi.get('gustFinR') or {'inc': [0, 0, float('nan')]})['inc'][2], (gi.get('gustFinL') or {'inc': [0, 0, float('nan')]})['inc'][2])) if fi else 'no case (no fin strips)'))
    G = t['govGust']
    out.append('   tail gust governs %d members%s%s' % (G['n'], (' (' + ', '.join('%s %d' % kv for kv in sorted(G['per'].items())) + ')') if G['per'] else '', (': ' + ' | '.join(G['mem'][:6])) if G['mem'] else ''))
    for k, lab in (('finTies', 'fin-root'), ('stabTies', 'stab-root')):
        n, nt, best = capsUp(p, t, k)
        out.append('   %s ties: %d; cert caps up on %d%s' % (lab, nt, n, (' (largest x%.2f: %s %s %.2f -> %.2f kN, governed by %s)' % (best[0], best[1], 'fu' if best[2] == 'cfu' else 'fc0', best[3] / 1000, best[4] / 1000, best[5])) if best else ''))
    dp = {x['name']: x for x in p.get('drops', [])}
    dd = []
    for x in t.get('drops', []):
        y = dp.get(x['name'], {})
        dd.append('%s %s/%s -> %s/%s (cert caps %s -> %s)' % (x['name'], f(y.get('finShare'), 3), f(y.get('bellyShare'), 3), f(x['finShare'], 3), f(x['bellyShare'], 3), f(y.get('ratioCert'), 2), f(x.get('ratioCert'), 2)))
    out.append('   drops fin-root/belly share, own caps P -> T (fin/belly ratio on cert caps P -> T): ' + ('; '.join(dd) or 'no drop cases'))
    mp, mt = p['mass']['simCert'], t['mass']['simCert']
    out.append('   mass (damage-on sim with its cert): P %.3f kg / T %.3f kg (%s)' % (mp, mt, 'same' if abs(mt - mp) < 1e-9 else '%+.3f kg' % (mt - mp)))
    H = t['govHook']; hk = t.get('hook')
    out.append('   tow hook: refs.towHook %s%s; hook cases govern %d members%s' % (json.dumps(t.get('towHook')), (' (nodes %d, weak link tow %.0f N / winch %.0f N, towLineN %s)' % (len(hk['hk']), hk['weakT'], hk['weakW'], hk['LN'])) if hk else '', H['n'], (' (' + ', '.join('%s %d' % kv for kv in sorted(H['per'].items(), key=lambda kv: -kv[1])) + ')') if H['per'] else ''))
    return '\n'.join(out)
both = [(i, k) for i, k in KEYS if ok(P.get(i)) and ok(T.get(i))]
nG = sum(1 for i, k in both if T[i]['govGust']['n'] > 0)
nF = sum(1 for i, k in both if capsUp(P[i], T[i], 'finTies')[0] > 0); nS = sum(1 for i, k in both if capsUp(P[i], T[i], 'stabTies')[0] > 0)
nD = sum(1 for i, k in both if gmov(P[i], T[i])); nL = sum(1 for i, k in both if P[i]['limit'] != T[i]['limit'])
nM = [k for i, k in both if abs(T[i]['mass']['simCert'] - P[i]['mass']['simCert']) > 1e-9]
nH = sum(1 for i, k in both if T[i].get('towHook') is not None); nHg = sum(1 for i, k in both if T[i]['govHook']['n'] > 0)
hc = {}
for i, k in both:
    for c, n in T[i]['govHook']['per'].items(): hc[c] = hc.get(c, 0) + n
print('TG_TABLE %s (probe only): %d builds; tail gust governs members on %d; fin-root caps up on %d, stab-root caps up on %d; destroy g moved > 10 %% on %d; limit g changed on %d; mass: %s; tow hook on %d builds, hook cases govern members on %d%s; cert time summed P %.0f s / T %.0f s; cert.unconv P %d builds / T %d builds' % (
    'DONE' if len(both) == len(KEYS) else 'PARTIAL (%d of %d)' % (len(both), len(KEYS)), len(both), nG, nF, nS, nD, nL, 'caps only' if not nM else 'moves on %d (%s)' % (len(nM), ', '.join(nM)), nH, nHg,
    (' (most: %s, %d members fleet-wide)' % max(hc.items(), key=lambda kv: kv[1])) if hc else '', sum(P[i]['certMs'] for i, k in both) / 1000, sum(T[i]['certMs'] for i, k in both) / 1000,
    sum(1 for i, k in both if P[i].get('unconv')), sum(1 for i, k in both if T[i].get('unconv'))))
# cross-check P here vs certfix3's P rows (the same SHA)
mis = []; nchk = 0
for i, k in both:
    c = C3.get(i)
    if not c: continue
    nchk += 1
    if c.get('limit') != P[i]['limit'] or c.get('verdict') != P[i]['verdict'] or c.get('brokeAt') != P[i].get('brokeAt') or sorted((c.get('unconv') or {}).keys()) != sorted((P[i].get('unconv') or {}).keys()) or c.get('certKey') != P[i].get('certKey'):
        mis.append('%s: certfix3 %s %s %s / here %s %s %s' % (k, c.get('limit'), c.get('verdict'), c.get('certKey'), P[i]['limit'], P[i]['verdict'], P[i].get('certKey')))
print('CROSS-CHECK P here vs certfix3\'s P rows (limit, verdict, brokeAt, cert.unconv names, cert key): %d of %d the same%s' % (nchk - len(mis), nchk, ('; differ: ' + ' | '.join(mis)) if mis else ''))
print()
vs = [(i, k) for i, k in both if k in VALD]
print('== THE VALIDATED SET ==')
for i, k in sorted(vs, key=lambda x: (VALD[x[1]][0] or '').lower()): print(line(i, k)); print()
print('== ALL BUILDS (keys63 order) ==')
for i, k in KEYS: print(line(i, k)); print()
