#!/usr/bin/env python3
# usage: eu_summ.py <R> : summary.txt for engunits-ab-3-b (step 3 on the branch, step 4 the reds on master), by-name compare of FAIL rows
import re,sys,os
R=sys.argv[1]
GL='COWL,ENGID,ENGDRAWN,JOIN,EDBUGS,PARTS,DESIGN,NACLAG,ENGCONFIG,FRAMES,JOINPARITY,GEOPARITY,SPECFIX,MOUNT,WINGSTRUCT,CARDS,ARCHETYPES,GARAGEBUGS,HISTORY,SAVE,BENCH,UISMOKE,PHONETAP,GARAGETAPS,GARAGEFIRST,SKINMAT,LIVERYREACH,BUILT'.split(',')
GRE=re.compile(r'^\s*GATE ([A-Z0-9-]+):\s*(?:\d+\s+)?(PASS|FAIL)\b.*$')
FRE=re.compile(r'^\s*(\[[0-9.]+s\]\s*)?(FAIL\b|! )')
BAD=re.compile(r'spawn error|ETIMEDOUT|heap out of memory|Killed|FATAL ERROR')
def read(p):
    sec='?'; G={}; F={}; B={}
    if not os.path.exists(p): return None
    for ln in open(p,errors='replace'):
        ln=ln.rstrip('\n'); m=re.match(r'^=== ([A-Z0-9-]+) ===',ln)
        if m: sec=m.group(1); continue
        m=GRE.match(ln)
        if m: G.setdefault(m.group(1),[]).append(ln.strip()); continue
        if FRE.match(ln) and not ln.lstrip().startswith('FAIL —'): F.setdefault(sec,[]).append(ln.strip())
        elif BAD.search(ln): B.setdefault(sec,[]).append(ln.strip())
    return G,F,B
def verdict(G,g):
    if g not in G: return 'NO VERDICT'
    return 'FAIL' if any(re.search(r': (\d+ )?FAIL',x) for x in G[g]) else 'PASS'
def name(row):
    r=re.sub(r'^(\[[0-9.]+s\]\s*)?(FAIL|!)\s+','',row).strip()
    r=re.split(r'  \(| — |  \[',r)[0]
    r=re.sub(r'-?\d+(\.\d+)?(e-?\d+)?','#',r)
    return re.sub(r'\s+',' ',r).strip()
out=[]; P=out.append
b=read(f'{R}/step3_gates.log'); m=read(f'{R}/step4_master.log')
P('engunits-ab-3-b on bb057c455 (claude/ci/engunits-ab-3); reds again on master 87f68efbb. Verdicts only from each gate\'s own "GATE X: PASS/FAIL" line.')
P('')
P('STEP 1 build: '+open(f'{R}/build.log').read().strip().splitlines()[-1])
P('STEP 2 stills (software GPU, SwiftShader), per part (stills/parts.txt):')
for ln in open(f'{R}/stills/parts.txt'): P('  '+ln.strip())
for log in ('st_lz_plain','st_lz_marks','ui_own','st_tandem','st_own'):
    p=f'{R}/stills/{log}.log'
    for ln in open(p,errors='replace'):
        if re.match(r'^\[\s*[0-9.]+ s\] (FAIL|PROBE)',ln): P(f'  {log}: '+ln.strip())
P('')
G,F,B=b
P('STEP 3 on the branch, 28 gates (--jobs=1 --verbose):')
cnt={'PASS':0,'FAIL':0,'NO VERDICT':0}
for g in GL:
    v=verdict(G,g); cnt[v]+=1
    P(f'  {g:<12} {" | ".join(G.get(g,[]) ) or "NO VERDICT (no GATE line)"}')
    for r in F.get(g,[]): P(f'      {r}')
    for r in B.get(g,[]): P(f'      {r}')
P(f'  step 3: PASS {cnt["PASS"]} / FAIL {cnt["FAIL"]} / NO VERDICT {cnt["NO VERDICT"]}')
reds=[g for g in GL if verdict(G,g)!='PASS']
P('')
if m is None: P('STEP 4: not run yet'); print('\n'.join(out)); sys.exit()
MG,MF,MB=m
P('STEP 4 the same gates on master 87f68efbb (clean checkout, its own built files, no build): '+','.join(reds))
for g in reds:
    P(f'  {g:<12} {" | ".join(MG.get(g,[])) or "NO VERDICT (no GATE line)"}')
    for r in MF.get(g,[]): P(f'      {r}')
    for r in MB.get(g,[]): P(f'      {r}')
P('')
P('BY NAME (FAIL row text before "  (", " — " or "  [", numbers as #): red on both / only on the branch / only on master')
tot={'both':0,'branch':0,'master':0}
for g in reds:
    bn={}; mn={}
    for r in F.get(g,[]): bn.setdefault(name(r),r)
    for r in MF.get(g,[]): mn.setdefault(name(r),r)
    P(f'  {g}: branch {verdict(G,g)}, master {verdict(MG,g)}')
    for k in bn:
        if k in mn: P(f'    BOTH         {bn[k]}'); tot['both']+=1
    for k in bn:
        if k not in mn: P(f'    ONLY BRANCH  {bn[k]}'); tot['branch']+=1
    for k in mn:
        if k not in bn: P(f'    ONLY MASTER  {mn[k]}'); tot['master']+=1
P(f'  rows: both {tot["both"]} / only on the branch {tot["branch"]} / only on master {tot["master"]}')
gpu=[g for g in GL if any('not on a real GPU' in r for r in F.get(g,[]))]
mg=[g for g in gpu if any('not on a real GPU' in r for r in MF.get(g,[]))]
if gpu: P(''); P('NOTE SKIPPED-BROWSER: '+','.join(gpu)+' need a real GPU; the page rig refused this machine\'s software GPU (SwiftShader) on the branch'+(' and on master ('+','.join(mg)+')' if mg else '')+': no verdict on the code itself from here.')
print('\n'.join(out))
