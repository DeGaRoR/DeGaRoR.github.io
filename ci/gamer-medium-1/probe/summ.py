import sys, os, re, collections
sys.path.insert(0, os.path.dirname(__file__))
import cmp
SP = '/tmp/claude-0/s/252488231960/scratchpad'; W = SP + '/wtgm/flyDiy'; Q = SP + '/q'
B = cmp.parse(W + '/core.txt')
mp = Q + '/core_master.txt'; M = cmp.parse(mp) if os.path.exists(mp) else {}
mdone = os.path.exists(mp) and '──────── summary' in open(mp, errors='replace').read()
RR = {}
for g in ['STRIPINC', 'INSTANT', 'CLOUDSOFT', 'TREESHEETS']:
    f = W + '/core_rerun_' + g + '.txt'
    if os.path.exists(f): RR[g] = cmp.parse(f).get(g)
cnt = lambda D: collections.Counter(x['v'] for x in D.values())
cb, cm = cnt(B), cnt(M)
def lab(rows_b, rows_m, mv):
    out = []
    for r in rows_b: out.append((('both sides' if r in rows_m else 'branch only') if mv not in ('NOT RUN', None) else 'branch (master side not run)', r))
    for r in rows_m:
        if r not in rows_b: out.append(('master only', r))
    return out
red_b_only = [g for g, x in B.items() if x['v'] in ('FAIL', 'NO VERDICT') and M.get(g, {}).get('v') == 'PASS']
nomaster = [g for g, x in B.items() if x['v'] in ('FAIL', 'NO VERDICT') and g not in M]
first = ('DONE' if mdone else 'PARTIAL') + ' gamer-medium-1 on 2987fa673: GFX PASS; core PASS %d / FAIL %d / NO VERDICT %d of %d; red on the branch only (vs master dfbb58b97): %s' % (
    cb['PASS'], cb['FAIL'], cb['NO VERDICT'], len(B), (', '.join(red_b_only) or 'none') + ('' if mdone else ' so far (master core still running: %d of its gates in; not yet on master: %s)' % (len(M), ', '.join(nomaster) or 'none')))
L = [first, '',
     'master side: WORKER-4\'s run on dfbb58b97 (claude/ci-results-stone-master-1, ci/stone-master-1/core_master.txt), the owner\'s choice (dfbb58b97 contains this branch\'s base 30bc6dbc9). Master counts: PASS %d / FAIL %d / NO VERDICT %d of %d%s.' % (cm['PASS'], cm['FAIL'], cm['NO VERDICT'], len(M), '' if mdone else ' (master run not finished at this read)'),
     'core run: node tools/run_gates.js --jobs=2 (the core tier, 510 jobs, 459 gates) - first verdicts below are from it; the reruns (alone, --jobs=1) are listed after and do not replace them.', '',
     'RERUNS ALONE (node tools/run_gates.js --no-build --only=<gate> --jobs=1 --verbose, core_rerun_<gate>.txt), per WORKER-4: gates with no GATE line, and FAIL gates whose section shows a killed child/page:']
why = {'STRIPINC': 'no GATE line ((exit code null): kernel OOM kill 15:07:08Z, node, while PAVEXACT + STRIPINC ran)',
       'INSTANT': 'no GATE line ((exit code null): kernel OOM kills 13:02-13:09Z while CLOUDSOFT + INSTANT ran)',
       'CLOUDSOFT': 'FAIL with "the page run threw: ... a page call took over 150 s" while Chromium renderers were OOM-killed (12:52-13:09Z)',
       'TREESHEETS': 'FAIL with "the page run threw: ... a page call took over 150 s" while Chromium renderers were OOM-killed (12:52-13:00Z, beside CLOUDSOFT)'}
for g in ['STRIPINC', 'INSTANT', 'CLOUDSOFT', 'TREESHEETS']:
    r = RR.get(g)
    L.append('  %-11s first: %-10s rerun: %s   [%s]' % (g, B[g]['v'], ((r['v'] + ' - ' + ' / '.join(r['gl'])) if r and r['v'] != 'NO VERDICT' else 'NO VERDICT (run_gates timed it out at 1800.1 s, (exit code 130); no GATE ...: line)') if r else 'NOT FINISHED', why[g]))
    if r and r['rows']:
        for x in r['rows']: L.append('      rerun FAIL row: ' + x)
L += ['', 'GATE TABLE (branch | master), every gate not PASS on both sides:']
for g in sorted(set(B) | set(M)):
    bv, mv = B.get(g, {}).get('v', 'NOT RUN'), M.get(g, {}).get('v', 'NOT RUN' if mdone else 'not yet')
    if bv == 'PASS' and mv in ('PASS', 'not yet'): continue
    L.append('  %-18s %-11s | %s' % (g, bv, mv))
L += ['', 'EVERY GATE LINE, branch (core.txt), word for word:'] + ['  ' + x for g in B for x in B[g]['gl']]
L += ['', 'EVERY GATE LINE, master (core_master.txt at this read), word for word:'] + ['  ' + x for g in M for x in M[g]['gl']]
L += ['', 'FAIL ROWS, word for word (the leading [n.ns] dropped; labelled by row text against the same gate on master):']
for g in sorted(set(B) | set(M)):
    rb, rm = B.get(g, {}).get('rows', []), M.get(g, {}).get('rows', [])
    if not rb and not rm: continue
    mv = M.get(g, {}).get('v') if g in M else ('NOT RUN' if mdone else None)
    L.append('  == ' + g + ' (branch ' + B.get(g, {}).get('v', 'NOT RUN') + ', master ' + (M.get(g, {}).get('v') or ('NOT RUN' if mdone else 'not yet')) + ')')
    for t, r in lab(rb, rm, mv):
        if mv is None and t.startswith('branch'): t = 'branch (master not yet in)'
        L.append('    [' + t + '] ' + r)
open(sys.argv[1], 'w').write('\n'.join(L) + '\n')
print(first)
