# ci/deform-w4-certfix3/certfix3_table.py - helper 23's certfix_table.py (ci/deform-w4-certfix/table/) with its columns and wording kept;
# 'card' is side R (cae68bbb2) here, master is master 8dec759d6 re-run HERE with certfix3_probe_master.js. Changes: the validated
# set comes from validated26.txt (helper 23's own list, copied from its summary.txt) instead of certconv's results; the header
# lines name R; ADDED COLUMNS after the certfix ones: 'R load-stepped cases' and 'cert key'; the certconv cross-check is replaced
# by a cross-check against helper 23's master rows (h23_results_master.jsonl).
# usage: python3 -I certfix3_table.py <R.jsonl> <master.jsonl> <envRDir> <envMasterDir> <validated26.txt> <keys63.txt> <h23_results_master.jsonl>
# An envelope MOVED: Ft or Fc, card vs master, |card - master| > 10 % of master (master >= 1 N); a member whose master
# value is < 1 N and whose card value is >= 1 N is counted as moved ("from 0"). The 3 largest are by |card - master| in kN.
import sys, json, os
cardF, mastF, envC, envM, ccF, keysF, h23F = sys.argv[1:8]
rd = lambda f: {r['i']: r for r in map(json.loads, open(f))} if os.path.exists(f) else {}
CA, MA = rd(cardF), rd(mastF)
VALD = {}
for _l in open(ccF):
    _p = [x.strip() for x in _l.split('|')]; VALD[_p[0]] = (_p[1], _p[2][len('VALIDATED SET:'):].strip() if len(_p) > 2 else '')
H23 = {r['i']: r for r in map(json.loads, open(h23F))}
CC = {}
KEYS = [(int(l.split(' ', 1)[0]), l.split(' ', 1)[1].strip()) for l in open(keysF) if l.strip()]
f = lambda x, d=2: '-' if x is None else ('%.*f' % (d, x))
def bad(r): return [p for p in r.get('puts', []) if not p.get('nul') and not (p['conv'] < 1e-3)]
def envmoves(i):
    pc, pm = os.path.join(envC, '%d.json' % i), os.path.join(envM, '%d.json' % i)
    if not (os.path.exists(pc) and os.path.exists(pm)): return None
    c, m = json.load(open(pc)), json.load(open(pm))
    if len(c['Ft']) != len(m['Ft']): return {'err': 'member count differs %d / %d' % (len(c['Ft']), len(m['Ft']))}
    mv, members, big = [], set(), set()
    for kind, by in (('Ft', 'byT'), ('Fc', 'byC')):
        for b in range(len(c[kind])):
            a, z = m[kind][b], c[kind][b]
            moved = (a >= 1 and abs(z - a) > 0.1 * a) or (a < 1 and z >= 1)
            if moved:
                members.add(b)
                if abs(z - a) >= 1000: big.add(b)
                gm = m['names'][m[by][b]] if m[by][b] >= 0 and a > 0 else '-'
                gc = c['names'][c[by][b]] if c[by][b] >= 0 and z > 0 else '-'
                mv.append((abs(z - a), b, kind, a, z, gm, gc, m['tags'][b]))
    mv.sort(reverse=True)
    return {'n': len(members), 'big': len(big), 'top': mv[:3], 'nb': len(c['Ft'])}
def isval(cc): return cc.get('key') in VALD
def g(r): return r.get('brokeAt') if r and r.get('brokeAt') is not None else None
rows = []
for i, key in KEYS:
    c, m, cc = CA.get(i), MA.get(i), CC.get(i, {})
    cc = {'key': key, 'name': VALD[key][0] if key in VALD else None}
    rows.append(dict(i=i, key=key, c=c, m=m, cc=cc, val=isval(cc)))
def dg(R):
    if not (R['c'] and R['m']) or g(R['c']) is None or g(R['m']) is None: return None
    return g(R['c']) - g(R['m'])
def line(R):
    i, c, m, cc = R['i'], R['c'], R['m'], R['cc']
    out = ['%s | %s%s' % (R['key'], cc.get('name') or (c or m or {}).get('name'), (' | VALIDATED SET: ' + VALD[R['key']][1]) if R['val'] else '')]
    for lab, r in (('master', m), ('R     ', c)):
        if not r: out.append('   %s: NOT RUN YET' % lab); continue
        if r.get('error'): out.append('   %s: ERROR %s' % (lab, r['error'].split('\n')[0])); continue
        fb = r.get('firstBreak') or {}
        out.append('   %s: limit %s g | %s | first %s | cert %d ms | destroy %d ms' % (lab, r['limit'], r['verdict'], ('beam %s %s %s/%s' % (fb.get('beam'), fb.get('tags'), fb.get('cls'), fb.get('how'))) if fb else '-', r['certMs'], r['destroyMs']))
    if m and not m.get('error'):
        b = bad(m)
        out.append('   BEFORE (master) cases with conv >= 1e-3: %d%s' % (len(b), (' [' + '; '.join('%s conv %s it %d' % (p['name'], f(p['conv'], 4), p['iters']) for p in b) + ']') if b else ''))
    if c and not c.get('error'):
        u = c.get('unconv') or {}
        out.append('   AFTER (R) cert.unconv: %d%s' % (len(u), (' [' + '; '.join('%s conv %s res %s it %d' % (k, f(v['conv'], 4), '%.3g' % v['res'] if v.get('res') is not None else '-', v['iters']) for k, v in u.items()) + ']') if u else ''))
        acc = [p for p in c.get('puts', []) if not p.get('nul') and not (p['conv'] < 1e-3) and p['name'] not in u]
        if acc: out.append('   R cases kept by res < 1e-4 with conv >= 1e-3: ' + '; '.join('%s conv %s res %.3g it %d' % (p['name'], f(p['conv'], 4), p['res'], p['iters']) for p in acc))
        its = [p['iters'] for p in c.get('puts', []) if not p.get('nul')]
        if its: out.append('   R solve rounds: max %d, cases past 60 rounds %d' % (max(its), sum(1 for x in its if x > 60)))
    E = envmoves(R['i']) if (c and m) else None
    if E is None: pass
    elif 'err' in E: out.append('   envelopes: ' + E['err'])
    else:
        out.append('   envelopes moved > 10 %%: %d of %d members (of them moved by >= 1 kN: %d)' % (E['n'], E['nb'], E['big']))
        for d, b, kind, a, z, gm, gc, tg in E['top']:
            out.append('      beam %d %s %s %s -> %s kN (%s) governing %s -> %s' % (b, tg, kind, f(a / 1000, 3), f(z / 1000, 3), ('%+.0f %%' % ((z - a) / a * 100)) if a >= 1 else 'from 0', gm, gc))
    if c and not c.get('error'):
        st = [p for p in c.get('puts', []) if not p.get('nul') and p.get('steps')]
        out.append('   R load-stepped cases: %d%s' % (len(st), (' [' + '; '.join('%s %s conv %s res %s it %d' % (p['name'], 'kept' if p.get('stepsKept') else 'first answer stands', f(p['conv'], 4), ('%.3g' % p['res']) if p.get('res') is not None else '-', p['iters']) for p in st) + ']') if st else ''))
        out.append('   cert key: master %s / R %s' % ((m or {}).get('certKey'), c.get('certKey')))
    d = dg(R)
    out.append('   destroy g move: %s; limit g %s' % (('%+.2f g' % d) if d is not None else '- (%s / %s)' % ((m or {}).get('verdict'), (c or {}).get('verdict')), 'same' if (c and m and c.get('limit') == m.get('limit')) else 'CHANGED %s -> %s' % ((m or {}).get('limit'), (c or {}).get('limit'))))
    return '\n'.join(out)
done = [R for R in rows if R['c'] and R['m'] and not R['c'].get('error') and not R['m'].get('error')]
nb = sum(1 for R in done if bad(R['m'])); na = sum(1 for R in done if R['c'].get('unconv'))
def gmov(R):
    a, b = g(R['m']), g(R['c'])
    if a is None and b is None: return R['m']['verdict'] != R['c']['verdict']
    if a is None or b is None: return True
    return abs(b - a) > 0.1 * a
ndm = sum(1 for R in done if gmov(R)); nlc = sum(1 for R in done if R['c']['limit'] != R['m']['limit'])
vs = [R for R in done if R['val']]
def vshort(R):
    d = dg(R); return '%s %s' % (R['cc'].get('name') or R['key'], ('%s -> %s g' % (f(g(R['m'])), f(g(R['c'])))) if d is not None else '%s->%s' % (R['m']['verdict'], R['c']['verdict']))
vline = '%d of them; destroy g moved > 10 %% on %d (%s); cert.unconv after on %d%s' % (len(vs), sum(1 for R in vs if gmov(R)), ', '.join(vshort(R) for R in vs if gmov(R)) or 'none', sum(1 for R in vs if R['c'].get('unconv')), (' (' + ', '.join('%s: %s' % (R['cc'].get('name') or R['key'], ','.join(R['c']['unconv']) if len(R['c']['unconv']) <= 3 else '%d cases' % len(R['c']['unconv'])) for R in vs if R['c'].get('unconv')) + ')') if any(R['c'].get('unconv') for R in vs) else '')
complete = len(done) == len(KEYS)
nst = sum(1 for R in done for p in R['c'].get('puts', []) if not p.get('nul') and p.get('steps')); nstk = sum(1 for R in done for p in R['c'].get('puts', []) if not p.get('nul') and p.get('steps') and p.get('stepsKept')); nstb = sum(1 for R in done if any(p.get('steps') for p in R['c'].get('puts', []) if not p.get('nul')))
naC0 = sum(len(R['c'].get('unconv') or {}) for R in done)
print('R_TABLE %s (probe only): %d builds; unconverged before (master) %d builds / cert.unconv on R %d builds (%d cases); load-stepped cases on R %d on %d builds (kept %d); destroy g moved > 10 %% on %d; limit g changed on %d; cert time summed master %.0f s / R %.0f s; validated set: %s' % ('DONE' if complete else 'PARTIAL (%d of %d builds both sides)' % (len(done), len(KEYS)), len(done), nb, na, naC0, nst, nstb, nstk, ndm, nlc, sum(R['m']['certMs'] for R in done) / 1000, sum(R['c']['certMs'] for R in done) / 1000, vline))
print()
print('R = cae68bbb23ec80615e435eb9044ac4510b42423b (claude/deform-certconv2-wip, round 3) vs master 8dec759d69ab53a0ca2d5745bd10ef3e4429c302.')
print('Both sides run HERE with the certfix3 probe (helper 23\'s certfix_probe.js + the cert key + the load-step mark), one process a side on 4 cores. Load differed: R (and P) from 00:00Z beside the gate battery (2 jobs), master from 00:24Z beside R, P and the battery; the container restarted at ~00:50Z, killing every run; each probe resumed at 00:52Z on the builds it had not finished (R 15, P 13, master 32), the three alone. Cert times are therefore comparable only roughly (meta.txt has the windows).')
print('BEFORE = master: static cases whose put() solve ended at conv >= 1e-3 (the bench\'s test). AFTER = R: the names in cert.unconv (conv, res, iters as the certificate records them). Destroy g = genFicheDestroy brokeAt. Envelope move: see certfix_table.py header. ADDED: R load-stepped cases = put() cases whose answer carries the core\'s steps = 5 mark (kept = the five steps did better, else the first answer stands); cert key = genCertKey(def).')
print()
# cross-check against helper 23's master rows (22 Dec run)
mis = []
for R in done:
    h = H23.get(R['i'])
    if not h: mis.append('%s: not in helper 23' % R['key']); continue
    if h.get('limit') != R['m']['limit'] or h.get('verdict') != R['m']['verdict'] or len(bad(h)) != len(bad(R['m'])): mis.append('%s: helper 23 limit %s %s bad %d / here %s %s bad %d' % (R['key'], h.get('limit'), h.get('verdict'), len(bad(h)), R['m']['limit'], R['m']['verdict'], len(bad(R['m']))))
print('CROSS-CHECK master here vs helper 23 master rows (limit, verdict, count of conv >= 1e-3 cases): %d of %d builds the same%s' % (len(done) - len(mis), len(done), ('; differ: ' + ' | '.join(mis)) if mis else ''))
print()
tm = sum(R['m']['certMs'] for R in done); tc = sum(R['c']['certMs'] for R in done)
nbC = sum(len(bad(R['m'])) for R in done); naC = sum(len(R['c'].get('unconv') or {}) for R in done)
r05 = sum(1 for R in done for v in (R['c'].get('unconv') or {}).values() if v.get('res') is not None and v['res'] >= 0.5)
keep = sum(1 for R in done for p in R['c'].get('puts', []) if not p.get('nul') and not (p['conv'] < 1e-3) and p['name'] not in (R['c'].get('unconv') or {}))
its = [p['iters'] for R in done for p in R['c'].get('puts', []) if not p.get('nul')]
print('FLEET (the %d builds): cases with conv >= 1e-3 before %d / names in cert.unconv after %d (of them res >= 0.5: %d); R cases kept by res < 1e-4 while conv >= 1e-3: %d; R solve rounds max %d, solves past 60 rounds %d of %d; certificate time summed master %.0f s / R %.0f s' % (len(done), nbC, naC, r05, keep, max(its), sum(1 for x in its if x > 60), len(its), tm / 1000, tc / 1000))
print()
print('== THE VALIDATED SET (by name first) ==')
for R in sorted(vs, key=lambda R: (R['cc'].get('name') or R['key']).lower()): print(line(R)); print()
print('== THE TABLE: all builds, sorted by the destroy-g move (largest |move| first; no number last) ==')
srt = sorted(rows, key=lambda R: (dg(R) is None, -abs(dg(R) or 0)))
for R in srt: print(line(R)); print()
