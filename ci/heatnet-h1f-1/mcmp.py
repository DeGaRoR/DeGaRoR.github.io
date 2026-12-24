#!/usr/bin/env python3
# mcmp.py: card (B*/R-*) vs master (M*.log) by FAIL row -> master.txt
import re, os, glob
src = open('/tmp/claude-0/s/242877779503/scratchpad/heat/hsum.py').read().split('results = {}')[0]
exec(src)
def rows_of(res):
    out = []
    for s, v, fr, _ in res:
        if v is None or re.search(r': (\d+ )?FAIL', v):
            out += [((('shard %s: ' % s) if s else '') + l.strip()) for l in fr]
    return out
card = {}; cw = {}
for i, b in enumerate(batches):
    r = parse(D + '/B%02d.log' % (i + 1))
    for g in b:
        if g in r: card[g] = r[g]; cw[g] = 'B%02d' % (i + 1)
for p in glob.glob(D + '/R-*.log'):
    g = os.path.basename(p)[2:-4]; r = parse(p)
    if g in r: card[g] = r[g]; cw[g] = 'R-' + g
mb = [l.split() for l in open(H + '/mbatches.txt') if l.strip()]
mas = {}; mw = {}; pend = []
for name, lst in mb:
    p = D + '/%s.log' % name; r = parse(p)
    for g in lst.split(','):
        if g in r: mas[g] = r[g]; mw[g] = name
        else: pend.append(g)
mrr = {}
for p in glob.glob(D + '/MR-*.log'):
    g = os.path.basename(p)[3:-4]; r = parse(p)
    if g in r: mrr[g] = (mas.get(g), mw.get(g)); mas[g] = r[g]; mw[g] = 'MR-' + g + ', alone --jobs=1; first run ' + (mw.get(g) or '?') + ': ' + (verdict(mrr[g][0]) if mrr[g][0] else 'none')
norm = lambda l: re.sub(r'\s+', ' ', l).strip()
mask = lambda l: re.sub(r'-?\d+(\.\d+)?', '#', re.sub(r'\b[0-9a-f]{8,}\b', 'H', norm(l)))
fails = [g for g in card if verdict(card[g]) == 'FAIL']
order = [g for b in batches for g in b if g in fails]
out = ['== card vs master 30bc6dbc9c454b9a806e1f44de43fb22984d394e (committed build, worktree wtm, HEAD checked), every card FAIL gate, same flags (--no-build --jobs=2)',
       '   row tags: NEW = on the card only; same = same row on master (word for word); same~ = same row, only numbers or hashes differ; only on master = red on master, not on the card']
tot = {'NEW': 0, 'same': 0, 'same~': 0, 'only on master': 0}; gl = []
for g in order:
    if g not in mas:
        out.append('%-18s card FAIL (%s) | master: %s' % (g, cw[g], 'NOT RUN YET' if g in pend else 'NO VERDICT (no section)')); continue
    mv = verdict(mas[g]); cr = rows_of(card[g]); mr = rows_of(mas[g])
    mn = [norm(x) for x in mr]; mm = [mask(x) for x in mr]; used = set(); tags = []
    for x in cr:
        if norm(x) in mn: t = 'same'; used.add(mn.index(norm(x)))
        elif mask(x) in mm: t = 'same~'; used.add(mm.index(mask(x)))
        else: t = 'NEW'
        tags.append((t, x)); tot[t] += 1
    only = [mr[i] for i in range(len(mr)) if i not in used]; tot['only on master'] += len(only)
    hasN = any(t == 'NEW' for t, _ in tags); hasS = any(t != 'NEW' for t, _ in tags)
    if mv == 'NO VERDICT': k = 'master NO VERDICT'
    elif mv == 'PASS': k = 'NEW (master PASS)'
    elif hasN: k = 'NEW+same' if hasS else 'NEW (master red otherwise)'
    else: k = 'same'
    if only and mv == 'FAIL': k += ' +only-on-master'
    gl.append((g, k))
    mline = ' | '.join((('shard %s: ' % s) if s else '') + (v or 'no GATE line') for s, v, _, _ in mas[g])
    out.append('%-18s gate: %-26s card FAIL (%s) | master %s (%s) %s' % (g, k, cw[g], mv, mw[g], mline))
    for t, x in tags: out.append('      %-15s %s' % (t, x[:300]))
    for x in only: out.append('      %-15s %s' % ('only on master', x[:300]))
summ = {}
for g, k in gl: summ.setdefault(k, []).append(g)
out.insert(2, '   rows: %d NEW, %d same, %d same~, %d only on master; gates: ' % (tot['NEW'], tot['same'], tot['same~'], tot['only on master']) + '; '.join('%s %d (%s)' % (k, len(v), ' '.join(v)) for k, v in summ.items()))
open(D + '/master.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[:3]))
