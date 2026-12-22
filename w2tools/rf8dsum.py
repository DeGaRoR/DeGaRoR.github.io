#!/usr/bin/env python3
# hp2sum.py <outdir> (<head line> | final | --reds): summary.txt for reds-full8d-2, one row per gate (its own GATE lines), FAIL rows word for word; --reds prints the base plan "NN jobs G1,G2"
import sys, os, re
O, arg = sys.argv[1], sys.argv[2]; final = arg == 'final'; reds = arg == '--reds'
ID = 'reds-full8d-2'; REF = '8dec759d69ab53a0ca2d5745bd10ef3e4429c302'; BASE = ''
lines = [l.rstrip('\n') for l in open(f'{O}/reds-full8d-2.txt') if l.strip() and not l.startswith('#')]
oom = {}
if os.path.exists(f'{O}/oom.txt'):
    for l in open(f'{O}/oom.txt'):
        a = l.split()
        if len(a) == 2: oom[int(a[0])] = int(a[1])
def rd(p): return open(p, errors='replace').read() if os.path.exists(p) else None
def sections(txt):
    out, cur = {}, None
    for l in (txt or '').split('\n'):
        m = re.match(r'^=== (\S+) ===$', l)
        if m: cur = m.group(1); out.setdefault(cur, []); continue
        if cur: out[cur].append(l)
    return out
def verdict(txt, g): return re.findall(r'^GATE ' + re.escape(g) + r': (.*)$', txt or '', re.M)
MULTI = set()
def fold(v):
    if not v: return None
    if any('FAIL' in x for x in v): return 'FAIL'
    if all(x.startswith('PASS') for x in v): return 'PASS'
    if any(x.strip() == 'PASS' for x in v): MULTI.add(True); return 'PASS'
    return 'OTHER'
def failrows(txt, g): return [l for l in sections(txt).get(g, []) if re.match(r'^\s*FAIL\s', l)]
def reason(txt, g, i):
    sec = '\n'.join(sections(txt).get(g, []))
    if re.search(r'^CAP:', txt, re.M) or 'ETIMEDOUT' in sec: return 'CUT'
    if oom.get(i, 0) > 0: return 'OOM? (the box counted %d memory kill(s) during this line)' % oom[i]
    if re.search(r'unknown gate|no such gate|not a gate', txt, re.I): return 'ENV (no such gate on this ref)'
    if 'SKIPPED' in sec or re.search(r'\bskip', sec, re.I): return 'SKIP'
    if re.search(r'Error|threw|THROW', sec): return 'THROW'
    return 'no GATE line'
rows, body, cnt, red = [], [], {'PASS': 0, 'FAIL': 0, 'NO VERDICT': 0, 'OTHER': 0}, []
for i, cmd in enumerate(lines, 1):
    txt = rd(f'{O}/L{i:02d}.log'); gs = re.findall(r'--only=(\S+)', cmd)
    if not gs:
        rows.append(f'line {i:02d} ({cmd.split("#")[0].strip()[:70]}): ' + ('not run yet' if txt is None else ' | '.join(l for l in txt.strip().split('\n')[1:] if l.strip())[-200:])); continue
    jobs = (re.findall(r'--jobs=(\d+)', cmd) or ['1'])[0]
    if txt is not None: body.append(f'== L{i:02d}.log: {txt.split(chr(10))[0][:220]} -> {txt.strip().split(chr(10))[-1]}' + (f'   [box memory kills during the line: {oom[i]}]' if oom.get(i) else ''))
    lred = []
    for g in gs[0].split(','):
        v = verdict(txt, g); rr = rd(f'{O}/L{i:02d}_rerun_{g}.log'); rv = verdict(rr, g)
        cell = ((f'{len(v)}x ' if len(v) > 1 else '') + ' / '.join(v)) if v else ('NO VERDICT (%s)' % reason(txt, g, i) if txt is not None else 'not run yet')
        if rr is not None: cell += '  | alone again --jobs=1: ' + (' / '.join(rv) if rv else 'NO VERDICT (%s)' % reason(rr, g, -1))
        rows.append(f'L{i:02d} {g:<16} {cell}')
        if txt is not None:
            f = fold(v) or fold(rv); cnt[f if f in ('PASS', 'FAIL', 'OTHER') else 'NO VERDICT'] += 1
            if f == 'FAIL': lred.append(g); red.append((i, g))
        for src, t in (('', txt), (' (alone again)', rr)):
            fl = failrows(t, g)
            if fl: body.append(f'  {g}{src} FAIL rows, word for word:'); body += ['      ' + l for l in fl]
    if reds and lred: print(f'{i:02d} {jobs} {",".join(lred)}')
if reds: sys.exit(0)
cmp = []
if final:
    for i, g in red:
        mine = failrows(rd(f'{O}/L{i:02d}.log'), g) + failrows(rd(f'{O}/L{i:02d}_rerun_{g}.log'), g)
        b = rd(f'{O}/B{i:02d}.log'); bv = verdict(b, g); brows = failrows(b, g); bset = {l.strip() for l in brows}
        cmp.append(f'-- {g} (L{i:02d}): ours {" / ".join(verdict(rd(f"{O}/L{i:02d}.log"), g)) or "-"}; base {" / ".join(bv) if bv else ("NO VERDICT (%s)" % reason(b, g, -1) if b is not None else "not run")} (B{i:02d}.log)')
        cmp.append(f'   our rows ({len(mine)}):'); cmp += ['      ' + l for l in mine] or ['      (no FAIL rows; see the GATE line)']
        cmp.append(f'   base rows ({len(brows)}):'); cmp += ['      ' + l for l in brows] or ['      (none)']
        new = [l for l in mine if l.strip() not in bset]
        cmp.append(f'   our rows NOT word for word on the base ({len(new)}):'); cmp += ['      ' + l for l in new] or ['      none']
with open(f'{O}/summary.txt', 'w') as w:
    head = f'REDS FULL 2 DONE  PASS {cnt["PASS"]} / FAIL {cnt["FAIL"]} / NO VERDICT {cnt["NO VERDICT"]}' + (f' / OTHER {cnt["OTHER"]}' if cnt['OTHER'] else '') if final else arg
    w.write(head + '\n')
    w.write(f'{ID} (* A0 REDS, the fresh full count of master): ref {REF} (origin/master after hotfix 2, BUILT: no build); list full8d/reds-full8d-2.txt from claude/reds-full-jobs 3dfee2d61, every line from flyDiy/ in order, alone on the box\n')
    w.write('tools/run_gates_long.js is made by line 1; never committed\n')
    w.write('verdicts from each gate\'s own GATE lines only; no GATE line = NO VERDICT (reason); a gate with no GATE line, or killed for memory, ran once more alone --jobs=1 (both shown)\n\n')
    w.write('\n'.join(rows) + '\n')
    mg = [r.split()[1] for r in rows if re.match(r'^L\d+ +\S+ +\dx ', r) and 'FAIL' not in r]
    if mg: w.write('note: ' + ', '.join(mg) + ' print two GATE lines, one of information and one "PASS", none FAIL: counted PASS\n')
    w.write('\n' + '\n'.join(body) + '\n')
    w.write(f'\ncounts so far: PASS {cnt["PASS"]} / FAIL {cnt["FAIL"]} / NO VERDICT {cnt["NO VERDICT"]}' + (f' / OTHER {cnt["OTHER"]}' if cnt['OTHER'] else '') + '\n')
    if final: w.write(f'\nREDS FULL 2 DONE  PASS {cnt["PASS"]} / FAIL {cnt["FAIL"]} / NO VERDICT {cnt["NO VERDICT"]}\n')
