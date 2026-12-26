# ctab.py - deform-skiplough-gates B (FIX = this job, BASE = deform-skislope's logs) - was deform-skislope C: every core NODE gate, FIX vs BASE, from out/C_*_{fix,base}.log (+ A's logs for the 11 ski gates, SKISEL from A2):
# verdict per side from the gate's OWN 'GATE <ID>:' line(s) (no line = NO VERDICT: CUT when the run reached the 1800 s cut, else KILLED), the FIX-only FAIL rows,
# and the lines that differ (base vs fix, timings masked) -> ctable.txt
import re, glob, difflib
def parse(fn):
    S = {}; cur = None; summ = {}; insum = False
    for l in open(fn, errors='replace'):
        l = l.rstrip('\n')
        if l.startswith('──────── summary'): insum = True; cur = None; continue
        if insum:
            m = re.match(r'^(\S+)\s+(PASS|FAIL|SKIP|CUT\S*|\S+)\s+([\d.]+) s', l)
            if m: summ[m.group(1)] = (m.group(2), float(m.group(3)))
            continue
        m = re.match(r'^=== (\S+) ===$', l)
        if m: cur = m.group(1); S.setdefault(cur, []); continue
        if l.startswith('[run_gates]'): continue
        if cur: S[cur].append(l)
    return S, summ
mask = lambda l: re.sub(r'\d+(\.\d+)?\s?(s|ms|us|µs)\b', '<t>', l)
KILLRE = re.compile(r'exit null|SIGKILL|exit code null|ETIMEDOUT')
def verdict(g, L, summ):
    if not any(re.match(r'^GATE %s: ' % re.escape(g), x) for x in L) and summ.get(g, ('', 0))[1] >= 1790: return 'CUT (%.0f s)' % summ[g][1]
    if any(KILLRE.search(x) for x in L) and not any(re.match(r'^GATE %s: PASS' % re.escape(g), x) for x in L):
        return 'KILLED-CHILD (re-run)'
    v = [re.sub('^GATE %s: ' % re.escape(g), '', x) for x in L if re.match(r'^GATE %s: ' % re.escape(g), x)]
    if v: return ' / '.join(v)
    secs = summ.get(g, ('', 0))[1]
    if any('SIGKILL' in x or 'exit code null' in x for x in L) or True:
        return 'NO VERDICT (%s, %.0f s)' % ('CUT' if secs >= 1790 else 'KILLED' if any('null' in x for x in L) else 'no GATE line', secs)
F, B, FS, BS = {}, {}, {}, {}
import os
SL = '../deform-skislope/out/'   # BASE reused from deform-skislope (same master 9bc7a13a5)
FILES = {'fix': sorted(glob.glob('out/C_*_fix.log')) + ['out/A_fix.log', 'out/A2_SKISEL_fix.log'] + sorted(glob.glob('out/R*_fix.log')),
         'base': sorted(glob.glob(SL + 'C_*_base.log')) + [SL + 'A_base.log', SL + 'A2_SKISEL_base.log', SL + 'R1_base.log', SL + 'R2_base.log', 'out/A_base_mud.log', 'out/P_base_DMGGEAR.log', 'out/P_base_DERIVED.log', 'out/P3_base.log', 'out/P4_base_RWYTREES.log']}
for side, D, DS in (('fix', F, FS), ('base', B, BS)):
    for fn in FILES[side]:
        try: s, sm = parse(fn)
        except FileNotFoundError: continue
        a2 = os.path.dirname(fn) + '/A2_SKISEL_%s.log' % side
        if os.path.basename(fn).startswith('A_') and 'SKISEL' in s and os.path.exists(a2): s.pop('SKISEL')
        D.update(s); DS.update(sm)
gates = [l.split('\t')[0] for l in open('class_fix.txt') if '\tNODE' in l]
rows, reds, diffs, nov = [], [], [], []
for g in gates:
    if g not in F and g not in B: rows.append('%-18s NOT RUN YET' % g); continue
    vf, vb = verdict(g, F.get(g, []), FS), verdict(g, B.get(g, []), BS)
    bset = set(x.strip() for x in B.get(g, []))
    fo = [x.strip() for x in F.get(g, []) if re.match(r'\s*(FAIL|not ok|RED)\b', x) and x.strip() not in bset]
    f = [mask(x) for x in F.get(g, [])]; b = [mask(x) for x in B.get(g, [])]
    d = [x for x in difflib.unified_diff(b, f, lineterm='', n=0) if x[:1] in '+-' and not x.startswith(('+++', '---'))]
    nd = max(sum(1 for x in d if x[0] == '+'), sum(1 for x in d if x[0] == '-'))
    rows.append('%-18s fix %-28s base %-28s differ %d' % (g, vf[:28], vb[:28], nd))
    if fo and ('KILLED' in vf): fo = []
    if any(k in vf + vb for k in ('NO VERDICT', 'KILLED', 'CUT')): nov.append('%s (fix %s, base %s)' % (g, vf, vb))
    if fo: reds.append((g, fo))
    if nd: diffs.append((g, d))
done = [r for r in rows if 'NOT RUN YET' not in r]
fails_f = [r.split()[0] for r in done if re.search(r'fix (FAIL|.*/ FAIL)', r)]
fails_b = [r.split()[0] for r in done if re.search(r'base (FAIL|.*/ FAIL)', r)]
H = ['C: %d of %d core NODE gates run on both sides; FIX-only red rows: %d (in %d gates); gates with differing lines: %d; NO VERDICT: %d' % (len(done), len(gates), sum(len(x[1]) for x in reds), len(reds), len(diffs), len(nov)),
     'gates red on FIX: %s' % (' '.join(fails_f) or 'none'), 'gates red on BASE: %s' % (' '.join(fails_b) or 'none'),
     'NO VERDICT: %s' % ('; '.join(nov) or 'none'), '', 'FIX-ONLY RED ROWS (word for word):']
for g, fo in reds:
    for x in fo: H.append('  %s: %s' % (g, x))
H += ['', 'DIFFERING LINES (base -, fix +; timings masked):']
for g, d in diffs:
    H.append('  == %s (%d)' % (g, max(sum(1 for x in d if x[0] == '+'), sum(1 for x in d if x[0] == '-'))))
    H += ['    ' + x[:300] for x in d[:40]]
    if len(d) > 40: H.append('    ... %d more' % (len(d) - 40))
H += ['', 'PER GATE:'] + rows
open('ctable.txt', 'w').write('\n'.join(H) + '\n'); print('\n'.join(H[:6]))
