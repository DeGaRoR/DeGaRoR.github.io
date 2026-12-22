# ci/deform-w4-fleetroot/fleetroot_table.py - summary.txt from the probe's rows.  usage: python3 fleetroot_table.py <rows.jsonl> <keys.txt>
import sys, json
rows = {}
for l in open(sys.argv[1]):
    r = json.loads(l); rows[r['i']] = r
KEYS = [(int(l.split(' ', 1)[0]), l.split(' ', 1)[1].strip()) for l in open(sys.argv[2]) if l.strip()]
f = lambda x, d=2: '-' if x is None else ('%.*f' % (d, x))
R = [rows[i] for i, k in KEYS if i in rows]
ok = [r for r in R if 'error' not in r]
pc6 = lambda r: 'pc6' in r['key'].lower()
def flagA1(r): return bool(r['A'].get('raisedNoDrawn'))
def flagA2(r): m = r['A'].get('mode'); return bool(m and m['empennage'] and m['hz'] < 2.5)
def flagB(r): b = r['B'].get('first'); return bool(b and b['g'] < 1.5 * r['limit'])
def windTie(r): return max([t['sWind'] for fn in r['C']['fins'] for t in fn['ties']] or [0])
def windCut(r): return max([fn['cut']['windShare'] for fn in r['C']['fins'] if fn.get('cut') and fn['cut'].get('windShare') is not None] or [0])
def flagCw(r): return windTie(r) > 1 or windCut(r) > 1
def dropsBefore(r): return [d for d in r['C']['drops'] if d['finShare'] > d['bellyShare'] and d['finShare'] > 0]
def flagCd(r): return bool(dropsBefore(r)) and bool(r['C']['belly'])
nA1 = sum(map(flagA1, ok)); nA2 = sum(map(flagA2, ok)); nB = sum(map(flagB, ok)); nCw = sum(map(flagCw, ok)); nCd = sum(map(flagCd, ok))
def short(r):
    m = r['A'].get('mode') or {}; b = r['B'].get('first') or {}
    db = dropsBefore(r); dmax = max(r['C']['drops'], key=lambda d: d['finShare']) if r['C']['drops'] else None
    return '%s: lowest %s Hz%s, first wing cap %s g (limit %s), wind cut %s of Mu, drop fin root %s vs belly %s%s' % (
        r.get('name') or r['key'], f(m.get('hz')), ' (empennage)' if m.get('empennage') else '', f(b.get('g')), r['limit'], f(windCut(r)),
        f(dmax['finShare'] if dmax else None), f(dmax['bellyShare'] if dmax else None), ' (' + dmax['name'] + ')' if dmax else '')
p6 = [r for r in ok if pc6(r)]
line1 = 'DONE deform-w4-fleetroot (probe only) on master 8dec759d6: %d builds; (A) raised stab without drawn %d, empennage lowest mode < 2.5 Hz %d; (B) first wing cap < 1.5 x limit %d; (C) fin root over cap in the 25 m/s parked wind %d, in a drop before the belly %d; PC-6s and the Bee: %s; the Bee: NOT FOUND on master (no build named Bee in builds/lists/plane_lists.json, builds/, tools/fixtures/, bugReports/) - not added' % (
    len(ok), nA1, nA2, nB, nCw, nCd, '; '.join(short(r) for r in p6))
if len(ok) != len(KEYS): line1 = line1.replace('DONE', 'PARTIAL (%d of %d)' % (len(ok), len(KEYS)), 1)
print(line1); print()
print('master 8dec759d69ab53a0ca2d5745bd10ef3e4429c302; the builds: keys63.txt (the 63 of certfix / certconv\'s first push). Errors: %s.' % (', '.join(r['key'] + ': ' + r['error'].split('\n')[0] for r in R if 'error' in r) or 'none'))
print('The rules (tags, pins, loads) are written at the top of fleetroot_probe.js; repeated in short under each table.')
dmx = [(max(d['finShare'] for d in r['C']['drops']), r) for r in ok if r['C']['drops']]
over1 = [r for v, r in dmx if v >= 1]
tb = [r for r in ok if flagA1(r) and r['A'].get('type') == 'twinBoom']
print('FLEET NOTES: fin root in a drop at or over its own cap (share >= 1): %d builds%s; the largest fin-root drop share %s (%s); the largest 25 m/s cut share %s (%s); largest 25 m/s tie share %s (%s). Of the %d raised-stab-without-drawn builds, %d are twin booms (their TPT is the pod\'s: 61_gen_frame.js builds twin booms on their own branch, so the cone rule\'s 2905 test does not describe their stab; listed for completeness).' % (
    len(over1), (' (' + ', '.join(r['key'] for r in over1) + ')') if over1 else '', f(max(dmx, key=lambda x: x[0])[0], 3) if dmx else '-', max(dmx, key=lambda x: x[0])[1]['key'] if dmx else '-',
    f(max(windCut(r) for r in ok), 3), max(ok, key=windCut)['key'], f(max(windTie(r) for r in ok), 3), max(ok, key=windTie)['key'], nA1, len(tb)))
print('THE DROP COMPARISON compares SHARES of each member\'s own cap (a share > another = nearer its own break), not forces: a fin root at 0.24 against a belly at 0.16 breaks first in that drop if the drop grows, whatever the absolute kN.')
print()
order = lambda fl: sorted(ok, key=lambda r: (not fl(r), not pc6(r), r['key']))
print('== (A) TAILS (flagged first: a raised stab (stabY - TPT > 0.15 m) with no tail.drawn, or the lowest elastic mode on the empennage under 2.5 Hz) ==')
print('rule: stabY = the stab root\'s HF node y; TPT = the TPT node; stabOnFin = drawn && dy > 0.15 (61_gen_frame.js 2905); mode free (as ls4b); empennage = >= 4 of the 5 largest-amplitude nodes tagged HF/HR/HB/HTL/HTR/VF/VR/VX/FIN/TPT/TPB')
for r in order(lambda r: flagA1(r) or flagA2(r)):
    A = r['A']; m = A.get('mode') or {}
    fl = [x for x, c in (('RAISED-NO-DRAWN', flagA1(r)), ('EMPENNAGE<2.5Hz', flagA2(r))) if c]
    print('%s%s | %s | type %s stabH %s drawn %s | stabY - TPT %s m | stabOnFin %s | lowest elastic lambda %s 1/s2 = %s Hz (N %s, rigid %s) %s | top %s' % (
        ('[' + ' '.join(fl) + '] ') if fl else '', r['key'], r.get('name'), A.get('type'), f(A.get('stabH'), 3), A.get('drawn'), f(A.get('dy'), 3), A.get('stabOnFin'),
        f(m.get('lam'), 1), f(m.get('hz'), 2), m.get('N'), m.get('zero'), 'EMPENNAGE' if m.get('empennage') else 'not empennage', ' '.join(m.get('top', [])) or A.get('modeErr', '-')))
print()
print('== (B) WING ROOTS ON OWN CAPS (flagged first: the first wing member to its own cap under 1.5 x the design limit) ==')
print('rule: genCertBench at 1/2/3 g on genLoadStatic\'s system (the wing bench\'s pins), genCertForces; caps fu / fc0 of a damage-on sim with cert null; per g from 1 g and the highest converged of 3 / 2 g (conv < 1e-3; 3 g if neither); limit = the certificate\'s (genCertLim), ultimate = 1.5 x')
for r in order(flagB):
    B = r['B']; b = B.get('first') or {}
    cv = ' '.join('%dg %s/%d' % (c['nz'], 'ok' if c['conv'] is not None and c['conv'] < 1e-3 else 'NOT (conv %s)' % f(c['conv'], 4), c['iters']) for c in B['conv'])
    print('%s%s | %s | limit %s g, 1.5 x %s g | first wing cap: beam %s %s seam %s A %s mm2 %s kN/g cap %s kN at %s g eta %s | solves %s | per g from %s g' % (
        '[UNDER 1.5 x LIMIT] ' if flagB(r) else '', r['key'], r.get('name'), r['limit'], f(1.5 * r['limit']), b.get('bi'), b.get('tags'), b.get('seam'), f(b.get('A_mm2'), 1), f(b.get('kNg'), 3), f(b.get('cap_kN'), 2), f(b.get('g'), 2), f(b.get('eta'), 3), cv, B['pair']))
print()
print('== (C) THE FIN JUNCTION (flagged first: over cap in the 25 m/s parked wind - a root tie or the cut - or a drop loading the fin root to a larger share of its own cap than the belly) ==')
print('rule: root ties = members from a VF/VR/VX node on the fin\'s row 0 to a node not tagged VF/VR/VX/FIN/HF/HR/HB/HTL/HTR; cut = the fin cluster\'s dmg caps (Mu = 1.15 tu Acap d); belly = members with both ends tagged S1BL/S1BR/S2BL/S2BR; tail bench: all pinned but the tail tags and the last two rings; wind on spec.tail.Sv (else the VF/VR polygon), on the row nearest the polygon centroid; drops = cert.cases drop*, peak at limit over own cap')
for r in order(lambda r: flagCw(r) or flagCd(r)):
    Cc = r['C']; fl = [x for x, c in (('WIND-OVER-CAP', flagCw(r)), ('DROP-FIN-BEFORE-BELLY', flagCd(r))) if c]
    print('%s%s | %s | tail bench: last station %s, free nodes %s, 1 g conv %s' % (('[' + ' '.join(fl) + '] ') if fl else '', r['key'], r.get('name'), Cc['tailBench']['lastStation'], Cc['tailBench']['free'], f(Cc['tailBench']['g1conv'], 9)))
    if not Cc['fins']: print('   no fin found by the rule (no VF nodes)')
    for fn in Cc['fins']:
        t = fn['ties']; mx = lambda k: max([x[k] for x in t] or [0])
        caps = sorted(set('%.2f/%.2f' % (x['fu_kN'], x['fc0_kN']) for x in t))
        print('   fin z %s: %d root ties (row 0: %d nodes, y %s); their own caps fu/fc0 kN %s; seams %s' % (f(fn['z']), len(t), fn['nRow0'], f(fn['y0'], 3), ', '.join(caps), ','.join(sorted(set(str(x['seam']) for x in t)))))
        b1 = max(t, key=lambda x: x['s1g']) if t else None; bw = max(t, key=lambda x: x['sWind']) if t else None
        print('     (i) 1 g on the tail bench: largest share %s (%s, %s kN)' % (f(b1['s1g'], 4) if b1 else '-', b1['tags'] if b1 else '-', f(b1['F1g_kN'], 3) if b1 else '-'))
        cut = fn.get('cut')
        print('     (ii) 25 m/s: area %s m2 (Sv %s, polygon %s), F %s N on the row at y %s (centroid y %s), solve conv %s; largest tie share %s (%s, %s kN); cut %s' % (
            f(fn['Awind'], 3), f(fn['Sv'], 3), f(fn['area'], 3), f(fn['Fwind_N'], 1), f(fn['windRowY'], 3), f(fn['cy'], 3), f(fn['windConv'], 9), f(bw['sWind'], 4) if bw else '-', bw['tags'] if bw else '-', f(bw['Fwind_kN'], 3) if bw else '-',
            ('caps %s Acap %s d %s: Mu %s N.m (Mv %s, T %s); root moment %s N.m = %s of Mu' % (cut['mat'], cut['Acap'], f(cut['d'], 4), f(cut['Mu'], 0), f(cut['Mv'], 0), f(cut['T'], 0), f(cut['windM'], 1), f(cut['windShare'], 3))) if cut else 'none (no fin cluster with caps)'))
    print('   belly: %s' % ('%d members, own caps fu/fc0 kN %s' % (len(Cc['belly']), ', '.join('%s %.1f/%.1f' % (b['tags'], b['fu_kN'], b['fc0_kN']) for b in Cc['belly'])) if Cc['belly'] else 'NONE found by the rule (no S1B*/S2B* pair)'))
    for d in Cc['drops']:
        ratio = (d['bellyShare'] / d['finShare']) if d['finShare'] > 0 else None
        print('     (iii) %s: fin root largest share %s (%s; ties over 1 %% of cap: %d) | belly largest %s (%s) | fin-root reserve / belly reserve %s%s' % (
            d['name'], f(d['finShare'], 4), d['finTags'], d['finLoaded'], f(d['bellyShare'], 4), d['bellyTags'], f(ratio, 2), '  <- FIN ROOT BEFORE THE BELLY' if d['finShare'] > d['bellyShare'] and d['finShare'] > 0 and Cc['belly'] else ''))
print()
