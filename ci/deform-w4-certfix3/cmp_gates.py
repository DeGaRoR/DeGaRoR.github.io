# usage: python3 -I cmp_gates.py p_run.log master_run.log (cmp6.py of deform-w4-noseland with the labels P / master)
# Splits each run_gates log at its "=== GATE ===" headers, takes the gate's own "GATE <ID>" lines,
# and takes as "red rows" every line in the section that contains the word FAIL, REGRESSED or DIFFERS,
# or starts with "X " / " X" (PILOTMATRIX bad cells). Rows are compared first as exact text, then by name
# (the text with digits removed) so a row red on both sides with different numbers is shown as such.
import sys, re, collections
def parse(fn):
    G=collections.OrderedDict(); cur=None; summ=collections.OrderedDict(); insum=False
    for l in open(fn,encoding='utf-8',errors='replace'):
        l=l.rstrip('\n')
        if l.startswith('[run_gates]'): continue
        m=re.match(r'^=== (\S+) ===$',l)
        if m: cur=m.group(1); G.setdefault(cur,{'gate':[],'red':[],'skip':[],'rep':[]}); continue
        if l.startswith('──────── summary'): insum=True; cur=None; continue
        if insum:
            m=re.match(r'^(\S+)\s+(PASS|FAIL|[A-Z ]+?)\s+([0-9.]+ s.*)$',l)
            if m and m.group(1) not in ('total','wall'): summ[m.group(1)]=l
            continue
        if cur is None: continue
        if re.match(r'^GATE '+re.escape(cur)+r'\b',l): G[cur]['gate'].append(l); continue
        if re.search(r'SKIP',l): G[cur]['skip'].append(l)
        if re.search(r'\bREPORT\b',l): G[cur]['rep'].append(l.strip()); continue
        if re.search(r'\bFAIL\b|REGRESSED|DIFFERS',l) or re.match(r'^\s?X\s',l) or re.match(r'^ X\S',l):
            G[cur]['red'].append(l.strip())
    return G,summ
c,cs=parse(sys.argv[1]); m,ms=parse(sys.argv[2])
gates=list(dict.fromkeys(list(cs)+list(ms)))
name=lambda r: re.sub(r'[-+]?\d+(\.\d+)?','#',r)
print('== run_gates summary lines ==')
for g in gates: print(f'P:      {cs.get(g,"(missing)")}\nmaster: {ms.get(g,"(missing)")}')
print('\n== each gate\'s own GATE lines ==')
for g in gates:
    print(f'[{g}]'); 
    for s,D in (('P',c),('master',m)):
        for x in D.get(g,{}).get('gate',[]) or ['(no GATE line)']: print(f'  {s}: {x}')
        for x in D.get(g,{}).get('skip',[]): print(f'  {s} SKIP line: {x}')
print('\n== red rows that differ ==')
for g in gates:
    cr=c.get(g,{}).get('red',[]); mr=m.get(g,{}).get('red',[])
    co=[r for r in cr if r not in mr]; mo=[r for r in mr if r not in cr]
    same=len(cr)-len(co)
    if not co and not mo: print(f'[{g}] none ({same} red rows identical on both sides)'); continue
    mn={name(r) for r in mo}; cn={name(r) for r in co}
    print(f'[{g}] {same} red rows identical on both sides')
    for r in co: print(('  red on both, numbers differ - P:      ' if name(r) in mn else '  P only:      ')+r)
    for r in mo: print(('  red on both, numbers differ - master: ' if name(r) in cn else '  master only: ')+r)

print('\n== REPORT rows that differ once every "<number> ms" is masked (a timing alone is not listed); full text of both ==')
msk=lambda r: re.sub(r'[0-9.]+ ms','# ms',r)
for g in gates:
    cr=c.get(g,{}).get('rep',[]); mr=m.get(g,{}).get('rep',[])
    if not cr and not mr: continue
    ck=[msk(r) for r in cr]; mk=[msk(r) for r in mr]
    co=[r for r in cr if msk(r) not in mk]; mo=[r for r in mr if msk(r) not in ck]
    print(f'[{g}] P {len(cr)} REPORT rows, master {len(mr)}; equal up to timings {len(cr)-len(co)}')
    for r in co: print('  P:      '+r)
    for r in mo: print('  master: '+r)
