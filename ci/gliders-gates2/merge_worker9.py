import re,glob,os
S='/tmp/claude-0/s/877877209957/scratchpad/'
A=open(S+'gl_A.txt').read().split('\n')
rowsA={};order=[]
for l in A:
    m=re.match(r'^([A-Z0-9][A-Z0-9_-]+)\s{2,}(PASS|FAIL|SKIPPED-BROWSER|SKIPPED-TIMING|NO VERDICT)\b(.*)$',l)
    if m and m.group(1) not in rowsA:
        rowsA[m.group(1)]=(m.group(2),m.group(3).strip()); order.append(m.group(1))
# heads-1 FAIL blocks
blocksA={};cur=None
for l in A[A.index(next(x for x in A if x.startswith('-- TAKEOFF --'))):]:
    m=re.match(r'^-- (\S+) --$',l)
    if m: cur=m.group(1); blocksA[cur]=[]; continue
    if cur and l.strip(): blocksA[cur].append(l)
bc={}
for f,part in (('gl_B.txt','-b'),('gl_C.txt','-c')):
    for l in open(S+f):
        m=re.match(r'^B(\d+) (\S+) (.*)$',l.rstrip())
        if m: bc[m.group(2)]=(int(m.group(1)),part,m.group(3))
# FAIL rows from -b/-c logs
def rows_from_logs(g,b):
    out=[];on=False
    for l in open(S+'glm/b%02d.log'%b,errors='replace'):
        l=l.rstrip('\n')
        h=re.match(r'^=== (\S+?)(/\d+)? ===',l)
        if h: on=(h.group(1)==g); continue
        if on and re.match(r'^\s*(FAIL|REGRESSED)\b',l): out.append(l)
    return out
TIMING={'BENCHTIME','CREWLOAD','PREMISES','SHEETWORKER','WATERDAMP','ROCKMAP','AUDIOENG','MUDDEPOSIT'}
NODE_LATE={'UILAYER','LIVERYFRAME','GARAGEBUGS'}
table=[];fails=[];cnt={}
def add(k): cnt[k]=cnt.get(k,0)+1
def verd(txt):
    head=txt.split('|')[0]
    if txt.endswith('RERUN alone --jobs=1: PASS'): return 'PASS'
    m=re.match(r'^\d+ shards: (.*)$',head.strip())
    if m:
        vs=[x.strip() for x in m.group(1).split('/')]
        if any(x.startswith('FAIL') for x in vs): return 'FAIL'
        if all(x=='PASS' for x in vs): return 'PASS'
        return 'NO VERDICT'
    if head.startswith('PASS'): return 'PASS'
    if head.startswith('FAIL'): return 'FAIL'
    return 'NO VERDICT'
for g in order:
    if g in bc:
        b,part,txt=bc[g]; src='B%02d %s'%(b,part)
        v=verd(txt)
        first=txt.split('first failing line:',1)[1].strip() if 'first failing line:' in txt else ''
        note=txt if ('RERUN' in txt or 'shards' in txt.split('|')[0]) else ''
    else:
        v,first=rowsA[g]; src='B1-24 heads-1'; note=''
    if g in TIMING:
        if g=='BENCHTIME': cell='SKIPPED-TIMING'
        else: cell='SKIPPED-TIMING (ran anyway: %s; a wall-clock gate, not a cloud verdict)'%v; first=''
        add('SKIPPED-TIMING')
    elif g in NODE_LATE:
        cell='NOT RUN (a node gate; the helper left it as browser)'; first=''; add('NOT RUN')
    elif v=='SKIPPED-BROWSER':
        cell='SKIPPED-BROWSER'; add(v)
    else:
        cell=v; add(v)
        if v=='FAIL': fails.append((g,src))
    if note: cell+='  ['+note+']'
    table.append('%-22s %-14s %s%s'%(g,src,cell,('  | '+first) if first else ''))
diff=[]
for g in order:
    if g in bc and g in rowsA:
        vb=bc[g][2]; va=rowsA[g][0]
        vbv=verd(vb)
        if va!=vbv: diff.append('  %-14s heads-1 duplicate %s, garageids-2 %s %s%s'%(g,va,bc[g][1],vbv,' (timing gate)' if g in TIMING else ''))
tot=len(order)
head=('DONE — gliders-gates2 MERGED (WORKER-9, %s): ref 90ce109ec9fab932a2d54aa3a05487f70a892e36, build 85447622418c, %d gates: PASS %d / FAIL %d / NO VERDICT %d / SKIPPED-BROWSER %d / SKIPPED-TIMING %d / NOT RUN %d'
      %(os.environ['NOW'],tot,cnt.get('PASS',0),cnt.get('FAIL',0),cnt.get('NO VERDICT',0),cnt.get('SKIPPED-BROWSER',0),cnt.get('SKIPPED-TIMING',0),cnt.get('NOT RUN',0)))
L=[head,
'Sources: B1-B24 from heads-1 (this branch, card_b01..b24 logs); B25-B38 from garageids-2 part -b (claude/ci-results-gliders-gates2-b 72b51afc2); B39-B51 from garageids-2 part -c (claude/ci-results-gliders-gates2-c ddeca9418). Same ref and build on all three. heads-1 also ran B25-B51 (a duplicate, its logs are kept here); the verdicts for B25-B51 are the -b/-c ones, since those were the assigned parts.',
'Verdicts come only from each gate own GATE line (every shard). Re-runs alone at --jobs=1: PAVEXACT, COMPSTEPS (B21, heads-1: PASS) and PARKED (B39, -c: PASS); the first run of each was killed with no GATE line.',
'SKIPPED-TIMING: BENCHTIME was not run. The other 7 wall-clock gates (CREWLOAD PREMISES SHEETWORKER WATERDAMP ROCKMAP AUDIOENG MUDDEPOSIT) ran anyway in the parts; their results are shown but are not cloud verdicts and are not counted as PASS or FAIL.',
'NOT RUN: UILAYER, LIVERYFRAME, GARAGEBUGS are node gates (the first two only read plane_shot.js as text; GARAGEBUGS runs --only=node). heads-1 left them as SKIPPED-BROWSER, so they have no verdict on this ref. Ask if you want them run on 90ce109ec.',
'','FAIL (%d): %s'%(len(fails),' '.join(g for g,_ in fails)),'',
'Where the heads-1 duplicate and the -b/-c part disagree on B25-B51 (for information only):']+(diff or ['  none'])+['','== TABLE (gate, source, verdict, first failing line) ==']+table+['','== FAIL ROWS, word for word ==']
for g,src in fails:
    L.append('-- %s (%s) --'%(g,src))
    if src.startswith('B1-24'): L+=blocksA.get(g,['(no rows in heads-1 summary)'])
    else:
        r=rows_from_logs(g,int(src[1:3])); L+=r or ['(no FAIL row printed: GATE line only)']
L.append('');L.append('DONE')
open(S+'glm/summary.txt','w').write('\n'.join(L)+'\n')
print(head);print('\n'.join(diff))
