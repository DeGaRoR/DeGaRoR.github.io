# ci/deform-w4-certfix/table/certfix_table.py - builds table/summary.txt from the two sides' probe rows.
# usage: python3 certfix_table.py <card.jsonl> <master.jsonl> <envCardDir> <envMasterDir> <certconv_results.jsonl> <keys63.txt>
# An envelope MOVED: Ft or Fc, card vs master, |card - master| > 10 % of master (master >= 1 N); a member whose master
# value is < 1 N and whose card value is >= 1 N is counted as moved ("from 0"). The 3 largest are by |card - master| in kN.
import sys, json, os
cardF, mastF, envC, envM, ccF, keysF = sys.argv[1:7]
rd = lambda f: {r['i']: r for r in map(json.loads, open(f))} if os.path.exists(f) else {}
CA, MA = rd(cardF), rd(mastF)
CC = {r['i']: r for r in map(json.loads, open(ccF))}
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
def isval(cc):
    k = (cc['key'] + ' ' + str(cc.get('name'))).lower()
    return bool(cc.get('validated') or cc.get('realFigures') or cc.get('archae') or cc.get('pc6') or 'cub' in k or 'jodel' in k or 'cessna172' in k or 'c172' in k)
def g(r): return r.get('brokeAt') if r and r.get('brokeAt') is not None else None
rows = []
for i, key in KEYS:
    c, m, cc = CA.get(i), MA.get(i), CC.get(i, {})
    rows.append(dict(i=i, key=key, c=c, m=m, cc=cc, val=isval(cc)))
def dg(R):
    if not (R['c'] and R['m']) or g(R['c']) is None or g(R['m']) is None: return None
    return g(R['c']) - g(R['m'])
def line(R):
    i, c, m, cc = R['i'], R['c'], R['m'], R['cc']
    out = ['%s | %s%s' % (R['key'], cc.get('name') or (c or m or {}).get('name'), (' | VALIDATED SET: ' + ', '.join(x for x in [('LB.VALIDATED ' + cc['validated']) if cc.get('validated') else '', cc.get('realFigures') or '', 'Archaeopteryx' if cc.get('archae') else '', 'PC-6' if cc.get('pc6') else ''] if x)) if R['val'] else '')]
    for lab, r in (('master', m), ('card  ', c)):
        if not r: out.append('   %s: NOT RUN YET' % lab); continue
        if r.get('error'): out.append('   %s: ERROR %s' % (lab, r['error'].split('\n')[0])); continue
        fb = r.get('firstBreak') or {}
        out.append('   %s: limit %s g | %s | first %s | cert %d ms | destroy %d ms' % (lab, r['limit'], r['verdict'], ('beam %s %s %s/%s' % (fb.get('beam'), fb.get('tags'), fb.get('cls'), fb.get('how'))) if fb else '-', r['certMs'], r['destroyMs']))
    if m and not m.get('error'):
        b = bad(m)
        out.append('   BEFORE (master) cases with conv >= 1e-3: %d%s' % (len(b), (' [' + '; '.join('%s conv %s it %d' % (p['name'], f(p['conv'], 4), p['iters']) for p in b) + ']') if b else ''))
    if c and not c.get('error'):
        u = c.get('unconv') or {}
        out.append('   AFTER (card) cert.unconv: %d%s' % (len(u), (' [' + '; '.join('%s conv %s res %s it %d' % (k, f(v['conv'], 4), '%.3g' % v['res'] if v.get('res') is not None else '-', v['iters']) for k, v in u.items()) + ']') if u else ''))
        acc = [p for p in c.get('puts', []) if not p.get('nul') and not (p['conv'] < 1e-3) and p['name'] not in u]
        if acc: out.append('   card cases kept by res < 1e-4 with conv >= 1e-3: ' + '; '.join('%s conv %s res %.3g it %d' % (p['name'], f(p['conv'], 4), p['res'], p['iters']) for p in acc))
        its = [p['iters'] for p in c.get('puts', []) if not p.get('nul')]
        if its: out.append('   card solve rounds: max %d, cases past 60 rounds %d' % (max(its), sum(1 for x in its if x > 60)))
    E = envmoves(R['i']) if (c and m) else None
    if E is None: pass
    elif 'err' in E: out.append('   envelopes: ' + E['err'])
    else:
        out.append('   envelopes moved > 10 %%: %d of %d members (of them moved by >= 1 kN: %d)' % (E['n'], E['nb'], E['big']))
        for d, b, kind, a, z, gm, gc, tg in E['top']:
            out.append('      beam %d %s %s %s -> %s kN (%s) governing %s -> %s' % (b, tg, kind, f(a / 1000, 3), f(z / 1000, 3), ('%+.0f %%' % ((z - a) / a * 100)) if a >= 1 else 'from 0', gm, gc))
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
print('%s deform-w4-certfix table (probe only): %d builds; unconverged before %d builds / cert.unconv after %d builds; destroy g moved > 10 %% on %d; limit g changed on %d; validated set: %s' % ('DONE' if complete else 'PARTIAL (%d of %d builds both sides)' % (len(done), len(KEYS)), len(done), nb, na, ndm, nlc, vline))
print()
print('card claude/deform-certconv-wip 575b381341bc369fe985e64e0285c280fe904195 vs master 8dec759d69ab53a0ca2d5745bd10ef3e4429c302.')
print('BOTH sides were RE-RUN here with the same probe (certfix_probe.js) on the same machine, 2 card + 2 master shards at once on 4 cores, UTC 22:29:04 -> 22:54:54 / 23:02:04 / 23:03:05 / 23:09:12 (times are under that load; the last card shard ran its last builds with fewer neighbours); certconv\'s data gives only the build set (the 63 builds certified in its first push 65b0db19) and the validated-set flags, and is used as a cross-check of the master side below.')
print('BEFORE = master: static cases whose put() solve ended at conv >= 1e-3 (the bench\'s test). AFTER = card: the names in cert.unconv (conv, res, iters as the certificate records them). Destroy g = genFicheDestroy brokeAt. Envelope move: see certfix_table.py header.')
print()
# cross-check against certconv
mis = []
for R in done:
    cc = R['cc']
    if not cc or cc.get('error'): continue
    if cc.get('limit') != R['m']['limit'] or cc.get('verdict') != R['m']['verdict'] or len(cc.get('bad', [])) != len(bad(R['m'])): mis.append('%s: certconv limit %s %s bad %d / here %s %s bad %d' % (R['key'], cc.get('limit'), cc.get('verdict'), len(cc.get('bad', [])), R['m']['limit'], R['m']['verdict'], len(bad(R['m']))))
print('CROSS-CHECK master side vs certconv (limit, verdict, count of conv >= 1e-3 cases): %d of %d builds the same%s' % (len(done) - len(mis), len(done), ('; differ: ' + ' | '.join(mis)) if mis else ''))
print()
tm = sum(R['m']['certMs'] for R in done); tc = sum(R['c']['certMs'] for R in done)
nbC = sum(len(bad(R['m'])) for R in done); naC = sum(len(R['c'].get('unconv') or {}) for R in done)
r05 = sum(1 for R in done for v in (R['c'].get('unconv') or {}).values() if v.get('res') is not None and v['res'] >= 0.5)
keep = sum(1 for R in done for p in R['c'].get('puts', []) if not p.get('nul') and not (p['conv'] < 1e-3) and p['name'] not in (R['c'].get('unconv') or {}))
its = [p['iters'] for R in done for p in R['c'].get('puts', []) if not p.get('nul')]
print('FLEET (the %d builds): cases with conv >= 1e-3 before %d / names in cert.unconv after %d (of them res >= 0.5: %d); card cases kept by res < 1e-4 while conv >= 1e-3: %d; card solve rounds max %d, solves past 60 rounds %d of %d; certificate time summed master %.0f s / card %.0f s' % (len(done), nbC, naC, r05, keep, max(its), sum(1 for x in its if x > 60), len(its), tm / 1000, tc / 1000))
print()
print('== THE VALIDATED SET (by name first) ==')
for R in sorted(vs, key=lambda R: (R['cc'].get('name') or R['key']).lower()): print(line(R)); print()
print('== THE TABLE: all builds, sorted by the destroy-g move (largest |move| first; no number last) ==')
srt = sorted(rows, key=lambda R: (dg(R) is None, -abs(dg(R) or 0)))
for R in srt: print(line(R)); print()
