# ci/deform-w4-skinshear/skinshear_table.py - the table and summary from the two sides' probe rows (B 275d762ee, F c4a525f10).
# usage: python3 skinshear_table.py <B.jsonl> <F.jsonl> <envB> <envF> <certconv cc jsonl ...> -- <keys74.txt> <out_dir>
# COLUMNS: certfix's table columns first, unchanged in name (BEFORE = B, AFTER = F here), then the job's own (columns.txt).
# A moved empty / wing kg: |F - B| > 0.005 kg. A member's A or billed kilos differ: any bit (a != b). Limit / destroy g moved:
# != (any change); "> 10 %" as certfix for the destroy g. Envelope move: certfix's rule (|F - B| > 10 % of B, B >= 1 N).
import sys, json, os
a = sys.argv[1:]; sep = a.index('--')
BF, FF, envB, envF = a[:4]; ccFs = a[4:sep]; keysF, OUTD = a[sep + 1:sep + 3]
rd = lambda f: {r['i']: r for r in map(json.loads, open(f))} if os.path.exists(f) else {}
B, F = rd(BF), rd(FF)
CC = {}
for f_ in ccFs:
    for r in map(json.loads, open(f_)): CC[r['i']] = r
KEYS = [(int(l.split(' ', 1)[0]), l.split(' ', 1)[1].strip()) for l in open(keysF) if l.strip()]
COLS = ['key', 'name', 'validated set', 'limit g (B | F)', 'destroy verdict (B | F)', 'first break (B | F)', 'cert ms (B | F)', 'destroy ms (B | F)',
        'BEFORE (B) cases with conv >= 1e-3', 'AFTER (F) cert.unconv', 'solve rounds max / past 60 (F)', 'envelopes moved > 10 %', 'destroy g move', 'limit g same',
        # the job's own
        'wing material (genSurfKey; skinShear on F)', 'composite (glass / carbon / dtube)', 'empty kg (B | F | F-B)', 'real empty kg (real_refs.js)',
        "wing row kg (B | F)", 'wing caps kg (B | F)', 'wing webs+chordwise kg (B | F)', 'wing skin kg (B | F)', 'wing root kg (B | F)', 'wing ribs kg (B | F)', 'wing other kg (B | F)',
        'wing kg/m2 (B | F)', 'bracing row kg (B | F)', 'members with A differing', 'members with billed kg differing', 'def sha256 same',
        'own-cap first wing member, g (B | F)', '4-s settled CG height m (B | F)', 'Vs m/s (B | F)', 'Vref m/s = VAppr (B | F)', 'TO roll m = TORun (B | F)']
f = lambda x, d=2: '-' if x is None else ('%.*f' % (d, x))
def bad(r): return [p for p in r.get('puts', []) if not p.get('nul') and not (p['conv'] < 1e-3)]
def isval(cc, key, name):
    k = (key + ' ' + str(name)).lower()
    return bool(cc.get('validated') or cc.get('realFigures') or cc.get('archae') or cc.get('pc6') or 'cub' in k or 'jodel' in k or 'cessna172' in k or 'c172' in k)
def env(d, i):
    p = os.path.join(d, '%d.json' % i); return json.load(open(p)) if os.path.exists(p) else None
def envmoves(eb, ef):
    if len(eb['Ft']) != len(ef['Ft']): return None
    n = big = 0
    for b in range(len(eb['Ft'])):
        mv = False
        for kind in ('Ft', 'Fc'):
            x, z = eb[kind][b], ef[kind][b]
            if (x >= 1 and abs(z - x) > 0.1 * x) or (x < 1 and z >= 1): mv = True; bg = abs(z - x) >= 1000
        if mv: n += 1
    return n
def fb(r):
    x = r.get('firstBreak') or {}
    return ('beam %s %s %s/%s' % (x.get('beam'), x.get('tags'), x.get('cls'), x.get('how'))) if x else '-'
def wg(r, k): return (r.get('wing') or {}).get(k)
rows, notes = [], []
nA = nM = nG = nLD = nE = nOwn = 0; comp = []; bigE = (0, None)
for i, key in KEYS:
    b, fr, cc = B.get(i), F.get(i), CC.get(i, {})
    if not b or not fr: rows.append([key, '-', '-', 'NOT RUN (B %s, F %s)' % (bool(b), bool(fr))] + [''] * (len(COLS) - 4)); continue
    if b.get('error') or fr.get('error'): rows.append([key, b.get('name') or fr.get('name'), '', 'ERROR B: %s | F: %s' % ((b.get('error') or '-').split('\n')[0], (fr.get('error') or '-').split('\n')[0])] + [''] * (len(COLS) - 4)); continue
    eb, ef = env(envB, i), env(envF, i)
    dA = [k for k in range(len(eb['A'])) if eb['A'][k] != ef['A'][k]] if eb and ef and len(eb['A']) == len(ef['A']) else None
    dM = [k for k in range(len(eb['mem'])) if eb['mem'][k] != ef['mem'][k]] if eb and ef and len(eb['mem']) == len(ef['mem']) else None
    val = isval(cc, key, b.get('name')) or i >= 100
    vtxt = ('the user\'s own card (builds/player)' if i >= 100 else ', '.join(x for x in [('LB.VALIDATED ' + cc['validated']) if cc.get('validated') else '', cc.get('realFigures') or '', 'Archaeopteryx' if cc.get('archae') else '', 'PC-6' if cc.get('pc6') else ''] if x) or ('validated by name' if val else ''))
    gB, gF = b.get('brokeAt'), fr.get('brokeAt')
    dg = (gF - gB) if gB is not None and gF is not None else None
    u = fr.get('unconv') or {}
    its = [p['iters'] for p in fr.get('puts', []) if not p.get('nul')]
    em = envmoves(eb, ef) if eb and ef else None
    oc = lambda r: ('%s %s %.2f g' % (r['ownCaps']['first'][0]['tags'], r['ownCaps']['first'][0]['how'], r['ownCaps']['first'][0]['g'])) if r.get('ownCaps') and r['ownCaps']['first'] else '-'
    st = lambda r: f((r.get('settled') or {}).get('cgY'), 4)
    wkm = lambda r: (r['ledgerWings'] / r['Sw']) if r.get('ledgerWings') and r.get('Sw') else None
    other = lambda r: (wg(r, 'otherMem') or 0) + (wg(r, 'otherPt') or 0)
    row = [key, b.get('name'), vtxt, '%s | %s' % (b['limit'], fr['limit']), '%s | %s' % (b['verdict'], fr['verdict']), '%s | %s' % (fb(b), fb(fr)), '%d | %d' % (b['certMs'], fr['certMs']), '%d | %d' % (b['destroyMs'], fr['destroyMs']),
           str(len(bad(b))), str(len(u)) + ((' [' + ', '.join(u) + ']') if u else ''), '%s / %s' % (max(its) if its else '-', sum(1 for x in its if x > 60)), '-' if em is None else str(em),
           ('%+.2f g' % dg) if dg is not None else '-', 'same' if b['limit'] == fr['limit'] else 'CHANGED',
           '/'.join(fr['wingKey']) + ' (' + '/'.join('skinShear' if x else '-' for x in fr['skinShear']) + ')', 'yes' if fr['composite'] else 'no',
           '%s | %s | %+.3f' % (f(b['empty'], 3), f(fr['empty'], 3), fr['empty'] - b['empty']), f((fr.get('real') or {}).get('empty'), 0) if fr.get('real') else '-',
           '%s | %s' % (f(b['ledgerWings'], 3), f(fr['ledgerWings'], 3))] + ['%s | %s' % (f(wg(b, k), 3), f(wg(fr, k), 3)) for k in ('caps', 'chord', 'skin', 'root', 'ribs')] + ['%s | %s' % (f(other(b), 3), f(other(fr), 3)),
           '%s | %s' % (f(wkm(b), 2), f(wkm(fr), 2)), '%s | %s' % (f(b.get('ledgerBracing'), 3), f(fr.get('ledgerBracing'), 3)),
           '-' if dA is None else (str(len(dA)) + ((' [' + '; '.join('beam %d %s %.4g -> %.4g mm2' % (k, eb['tags'][k], eb['A'][k] * 1e6, ef['A'][k] * 1e6) for k in dA[:6]) + ']') if dA else '')),
           '-' if dM is None else str(len(dM)), 'yes' if b['defSha'] == fr['defSha'] else 'NO', '%s | %s' % (oc(b), oc(fr)), '%s | %s' % (st(b), st(fr)),
           '%s | %s' % (f(b['Vs'], 3), f(fr['Vs'], 3)), '%s | %s' % (f(b['VAppr'], 3), f(fr['VAppr'], 3)), '%s | %s' % (f(b['TORun'], 1), f(fr['TORun'], 1))]
    rows.append(row)
    if fr['composite']: comp.append((i, key, b, fr, dA, dM, val))
    if abs(fr['empty'] - b['empty']) > 0.005:
        nE += 1
        if abs(fr['empty'] - b['empty']) > abs(bigE[0]): bigE = (fr['empty'] - b['empty'], b.get('name') + ' (' + key + ')')
    if dA: nA += 1
    if b.get('limit') != fr.get('limit') or gB != gF: nLD += 1
    if oc(b) != oc(fr): nOwn += 1
os.makedirs(OUTD, exist_ok=True)
open(os.path.join(OUTD, 'columns.txt'), 'w').write('\n'.join('%2d %s' % (k + 1, c) for k, c in enumerate(COLS)) + '\n')
with open(os.path.join(OUTD, 'table.tsv'), 'w') as T: T.write('\t'.join(COLS) + '\n'); [T.write('\t'.join(str(x) for x in r) + '\n') for r in rows]
json.dump({'nComp': len(comp), 'comp': [(i, k, b.get('name')) for i, k, b, fr, dA, dM, v in comp], 'nE': nE, 'bigE': bigE, 'nA': nA, 'nOwn': nOwn, 'nLD': nLD, 'nRows': len(rows), 'done': sum(1 for i, k in KEYS if i in B and i in F)}, open(os.path.join(OUTD, 'counts.json'), 'w'), indent=1)
# readable blocks
with open(os.path.join(OUTD, 'table.txt'), 'w') as T:
    for grp, test in (('THE GLASS / CARBON BUILDS (wing billing material glass, carbon or dtube)', lambda r: r[15] == 'yes'), ('THE OTHER BUILDS (standard columns; expected identical)', lambda r: r[15] != 'yes')):
        T.write('== ' + grp + ' ==\n')
        for r in rows:
            if len(r) == len(COLS) and test(r) or (len(r) == len(COLS) and r[15] == '' and grp.startswith('THE OTHER')):
                T.write(r[0] + ' | ' + str(r[1]) + (' | ' + r[2] if r[2] else '') + '\n')
                for k in range(3, len(COLS)): T.write('   %s: %s\n' % (COLS[k], r[k]))
                T.write('\n')
print(json.dumps(json.load(open(os.path.join(OUTD, 'counts.json')))))
