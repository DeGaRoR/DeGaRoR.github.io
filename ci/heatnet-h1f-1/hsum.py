#!/usr/bin/env python3
# hsum.py [--final]: summary.txt for heatnet-h1f-1 from B*.log (and R*.log reruns, M*.log master)
import re, os, sys, glob
H = '/tmp/claude-0/s/242877779503/scratchpad/heat'; D = '/tmp/claude-0/s/242877779503/scratchpad/out4/ci/heatnet-h1f-1'
final = '--final' in sys.argv
batches = [l.strip().split(',') for l in open(H + '/batches.txt') if l.strip()]
WB = [l.strip() for l in open(H + '/withheld_browser.txt') if l.strip()]
WT = [l.strip() for l in open(H + '/withheld_timing.txt') if l.strip()]
scan = {l.split('\t')[0]: l.rstrip('\n').split('\t') for l in open(H + '/scan.tsv')}

def failrows(body):
    return [l for l in body if not re.match(r'\s*GATE [A-Z0-9_-]+:', l) and (re.search(r'\bFAIL\b', l) or re.match(r'\s*(Error|[A-Za-z]*Error)\b', l) or l.lstrip().startswith('! ') or l.lstrip().startswith('✗'))]

def parse(path):
    """-> {gate: [(shard or None, verdict, failrows)]}"""
    out = {}
    if not os.path.exists(path): return out
    lines = open(path, encoding='utf8', errors='replace').read().splitlines()
    secs = []; cur = None
    for l in lines:
        m = re.match(r'^=== ([A-Z0-9_-]+) ===', l)
        if m: cur = [m.group(1), []]; secs.append(cur); continue
        if l.startswith('──────── summary'): cur = None; continue
        if cur is not None: cur[1].append(l)
    for gid, sec in secs:
        shards = []; sh = None
        for l in sec:
            m = re.match(r'^--- shard (\d+/\d+)', l)
            if m: sh = [m.group(1), []]; shards.append(sh); continue
            if sh is not None: sh[1].append(l)
        parts = shards if shards else [[None, sec]]
        res = []
        for s, body in parts:
            g = [l.strip() for l in body if re.match(r'^GATE (' + re.escape(gid) + '|' + re.escape(gid.split('-')[0]) + r'): (\d+ )?(PASS|FAIL)\b', l.strip())]
            v = g[-1] if g else None
            fr = failrows(body) if (v is None or re.search(r': (\d+ )?FAIL', v)) else []
            if (v is None or re.search(r': (\d+ )?FAIL', v)) and not fr: fr = [l for l in body if re.search(r'differ|DIFFER|exit code null|SIGKILL|Error', l) and not re.match(r'\s*GATE ', l)][:40]
            res.append((s, v, fr, body))
        out[gid] = res
    return out

def verdict(res):
    if not res: return 'NO VERDICT'
    vs = [r[1] for r in res]
    if any(v is None for v in vs): return 'NO VERDICT'
    if any(re.search(r': (\d+ )?FAIL', v) for v in vs): return 'FAIL'
    return 'PASS'

results = {}; where = {}
done_batches = []
for i, b in enumerate(batches):
    p = D + '/B%02d.log' % (i + 1)
    if not os.path.exists(p): continue
    txt = open(p, encoding='utf8', errors='replace').read()
    ended = '### B%02d END' % (i + 1) in txt
    if ended: done_batches.append(i + 1)
    r = parse(p)
    for g in b:
        if g in r: results[g] = r[g]; where[g] = 'B%02d' % (i + 1)
        elif ended: results[g] = []; where[g] = 'B%02d (no section)' % (i + 1)
reruns = {}
for p in sorted(glob.glob(D + '/R-*.log')):
    g = os.path.basename(p)[2:-4]; r = parse(p)
    reruns[g] = r.get(g, [])

rows = []; cnt = {'PASS': 0, 'FAIL': 0, 'NO VERDICT': 0}
for b in batches:
    for g in b:
        if g not in results: continue
        v = verdict(results[g]); fin = v; note = ''
        if g in reruns:
            v2 = verdict(reruns[g]); note = '  [first run %s (%s); rerun alone --jobs=1: %s, its line: %s]' % (v, where[g], v2, ' | '.join((x[1] or 'no GATE line') for x in reruns[g]) or 'no section'); fin = v2
        cnt[fin] += 1
        rows.append((g, fin, where[g], note, results[g], reruns.get(g)))

nrun = sum(len(b) for b in batches)
head = ('DONE' if final else 'RUNNING') + ' heatnet-h1f-1 on 397e84bb596dc7c9c51543f513df11c1eb24c98d (claude/engines-heat-h1f-wip, built here once, build 1a391d645a42): %d PASS / %d FAIL / %d NO VERDICT / %d SKIPPED (%d SKIPPED-BROWSER, %d SKIPPED-TIMING)%s' % (
    cnt['PASS'], cnt['FAIL'], cnt['NO VERDICT'], len(WB) + len(WT), len(WB), len(WT), '' if final else ' - so far %d of %d gates, %d of %d batches' % (len(rows), nrun, len(done_batches), len(batches)))
out = [head, '', 'COUNTS: PASS %d, FAIL %d, NO VERDICT %d, SKIPPED-BROWSER %d, SKIPPED-TIMING %d (504 gate rows in run_gates.js, core + full tiers)' % (cnt['PASS'], cnt['FAIL'], cnt['NO VERDICT'], len(WB), len(WT)), '']
if os.path.exists(D + '/master.txt'): out += open(D + '/master.txt').read().splitlines() + ['']
out.append('== one line per gate (its own GATE line; per shard where sharded)')
for g, fin, w, note, res, rr in rows:
    gl = ' | '.join((('shard %s: ' % s) if s else '') + (v or 'NO VERDICT (no GATE line)') for s, v, _, _ in res) or 'NO VERDICT (no section printed: killed / cut)'
    out.append('%-22s %-10s %-5s %s%s' % (g, fin, w.split(' ')[0], gl, note))
    for s, v, fr, _ in (rr if rr is not None else res):
        if v is None or re.search(r': (\d+ )?FAIL', v or ''):
            for l in fr: out.append('      ' + l.strip()[:400])
out += ['', '== SKIPPED-BROWSER (withheld: node only, no Chrome / Playwright on this runner; reason = what the scan found in the gate file or what it requires/spawns)']
for g in WB: out.append('%-22s SKIPPED-BROWSER  %s' % (g, scan[g][4]))
out += ['', '== SKIPPED-TIMING (withheld: the verdict is a wall-clock limit)']
for g in WT: out.append('%-22s SKIPPED-TIMING   %s - "No long tests ... as fast as the bench check": every bench row\'s measured time' % (g, scan[g][2]))
if os.path.exists(D + '/chrome_watch.log'):
    out += ['', '== Chrome watchdog: a Chrome process seen during a run was killed:'] + open(D + '/chrome_watch.log').read().splitlines()
open(D + '/summary.txt', 'w').write('\n'.join(out) + '\n')
print(head)
