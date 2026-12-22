#!/usr/bin/env python3
# gsum.py <outdir> <list file> <title line> <head line|final>: one row per gate (its own GATE lines) for a job of lines L<NN>.log, every FAIL row word for word; final prints DONE/FAIL as the last word of stdout
import sys, os, re
O, L, title, arg = sys.argv[1:5]; final = arg == 'final'
lines = [l.rstrip('\n') for l in open(L) if l.strip() and not l.startswith('#')]
def rd(p): return open(p, errors='replace').read() if os.path.exists(p) else None
def sec(t, g):
    out, cur = [], None
    for l in (t or '').split('\n'):
        m = re.match(r'^=== (\S+) ===$', l)
        if m: cur = m.group(1); continue
        if cur == g: out.append(l)
    return out
def verdict(t, g): return re.findall(r'^GATE ' + re.escape(g) + r': (.*)$', t or '', re.M)
def fold(v):
    if not v: return None
    if any('FAIL' in x for x in v): return 'FAIL'
    if all(x.startswith('PASS') for x in v) or any(x.strip() == 'PASS' for x in v): return 'PASS'
    return 'OTHER'
def reason(t, g):
    s = '\n'.join(sec(t, g))
    if re.search(r'^CAP:', t, re.M) or 'ETIMEDOUT' in s or re.search(r'timed? ?out|1800', s, re.I): return 'CUT'
    if re.search(r'unknown gate|no such gate', t, re.I): return 'ENV (no such gate on this ref)'
    if re.search(r'Error|threw|THROW', s): return 'THROW'
    return 'no GATE line'
rows, body, cnt = [], [], {'PASS': 0, 'FAIL': 0, 'NO VERDICT': 0, 'OTHER': 0}
for i, cmd in enumerate(lines, 1):
    t = rd(f'{O}/L{i:02d}.log'); gs = re.findall(r'--only=(\S+)', cmd)
    if t is not None: body.append(f'== L{i:02d}.log: {t.split(chr(10))[0][:200]} -> {t.strip().split(chr(10))[-1]}')
    for g in (gs[0].split(',') if gs else []):
        v = verdict(t, g); rr = rd(f'{O}/L{i:02d}_rerun_{g}.log'); rv = verdict(rr, g)
        cell = (' / '.join(v)) if v else ('NO VERDICT (%s)' % reason(t, g) if t is not None else 'not run yet')
        if rr is not None: cell += '  | alone again --jobs=1: ' + (' / '.join(rv) if rv else 'NO VERDICT (%s)' % reason(rr, g))
        rows.append(f'L{i:02d} {g:<14} {cell}')
        if t is not None:
            f = fold(v) or fold(rv); cnt[f if f in ('PASS', 'FAIL', 'OTHER') else 'NO VERDICT'] += 1
        for src, tt in (('', t), (' (alone again)', rr)):
            fl = [l for l in sec(tt, g) if re.match(r'^\s*FAIL\s', l)]
            if fl: body.append(f'  {g}{src} FAIL rows, word for word:'); body += ['      ' + l for l in fl]
V = 'DONE' if cnt['FAIL'] == 0 and cnt['NO VERDICT'] == 0 and cnt['OTHER'] == 0 else 'FAIL'
with open(f'{O}/summary.txt', 'w') as w:
    w.write((f'{V}  PASS {cnt["PASS"]} / FAIL {cnt["FAIL"]} / NO VERDICT {cnt["NO VERDICT"]}' if final else arg) + '\n' + title + '\n')
    w.write('verdicts from each gate\'s own GATE lines only; no GATE line = NO VERDICT (reason), then once more alone --jobs=1 with the same runner\n\n')
    w.write('\n'.join(rows) + '\n\n' + '\n'.join(body) + '\n')
if final: print(V)
