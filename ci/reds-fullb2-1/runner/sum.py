import re,glob,os,sys
F=os.environ['BASE']+'/rf'; O=sys.argv[1]
BROWSER={'DMGGLASS':'playwright (chromium)','FLOATDUP':'spawns Chrome (--headless, CDP)','IMPSHARE':"require('./page_rig.js')",'GARAGEBUGS':'spawns tools/plane_shot.js, which launches Chrome'}
lines=[l.rstrip('\n') for l in open(F+'/lines.txt')]
ids=[]; 
for l in lines:
    for m in re.findall(r'--only=([A-Z0-9,\-]+)',l): ids+=m.split(',')
def blocks(t):
    p=re.split(r'^=== ([A-Z0-9\-]+)(?:/\d+)? ===\s*$',t,flags=re.M); out={}
    for k in range(1,len(p),2): out[p[k]]=out.get(p[k],'')+p[k+1]
    return out
V={}; FR={}; NOTE={}
ended=set(re.findall(r'^(L\d\d) (?:END|SKIPPED)',open(F+'/progress.txt').read(),re.M)) if os.path.exists(F+'/progress.txt') else set()
done=[f for f in sorted(glob.glob(F+'/out/L[0-9][0-9].log')) if os.path.basename(f)[:3] in ended]
for f in done:
    t=open(f,errors='replace').read(); b=blocks(t)
    for g,txt in b.items():
        v=re.findall(r'^GATE '+re.escape(g)+r'(?: \[shard [^\]]*\])?: ((?:PASS|FAIL|NO VERDICT|SKIP).*)$',txt,re.M)
        V.setdefault(g,[]).extend(v); FR.setdefault(g,[]).extend(l.strip() for l in txt.splitlines() if re.match(r'^\s*FAIL\b',l))
        if re.search(r'exit null|SIGKILL',txt): NOTE[g]='a child killed (exit null / SIGKILL) - OOM'
RR={}
for f in sorted(glob.glob(F+'/out/L*_rerun_*.log')):
    g=f.rsplit('_rerun_',1)[1][:-4]; t=open(f,errors='replace').read()
    RR[g]=('/'.join(re.findall(r'^GATE '+re.escape(g)+r'(?: \[shard [^\]]*\])?: ((?:PASS|FAIL|NO VERDICT).*)$',t,re.M)) or 'no GATE line', [l.strip() for l in t.splitlines() if re.match(r'^\s*FAIL\b',l)], os.path.basename(f))
nl=sum(1 for l in lines if l.strip() and not l.startswith('#')); nd=len(done)
cnt={'PASS':0,'FAIL':0,'NO VERDICT':0,'SKIPPED-BROWSER':0,'PENDING':0}; rows=[]
for g in ids:
    if g in BROWSER: cnt['SKIPPED-BROWSER']+=1; rows.append((g,'SKIPPED-BROWSER',BROWSER[g])); continue
    v=V.get(g,[])
    if g in RR: fin=RR[g][0]
    else: fin='/'.join(v)
    if not v and g not in RR: 
        dn=set(os.path.basename(f)[:3] for f in done); ran=any(l.split(' ',1)[0] in dn and re.search(r'--only=([A-Z0-9,\-]*,)?'+re.escape(g)+r'(,|\s|$)',l) for l in open(F+'/lines_as_run.txt'))
        st='PENDING' if not ran else 'NO VERDICT'; cnt[st]+=1; rows.append((g,st,'' if st=='PENDING' else 'no GATE line')); continue
    if not fin or fin=='no GATE line': cnt['NO VERDICT']+=1; rows.append((g,'NO VERDICT',(NOTE.get(g,'no GATE line'))+(' ; rerun alone: '+RR[g][0] if g in RR else ''))); continue
    k='PASS' if all(x.startswith('PASS') for x in fin.split('/')) else 'FAIL'; cnt[k]+=1
    rows.append((g,k,('batch: '+'/'.join(v)+' ; rerun alone ('+RR[g][2]+'): '+RR[g][0]) if g in RR else fin))
# DERIVED
der=[]
for f in done:
    t=open(f,errors='replace').read()
    for m in re.finditer(r'^## DERIVED (list:\d+)\n(.*?)^## exit (\d+)',t,re.M|re.S):
        gl=re.findall(r'^GATE [A-Z]+[^:]*: (.*)$',m.group(2),re.M); fr=[l.strip() for l in m.group(2).splitlines() if re.match(r'^\s*FAIL\b',l)]
        der.append((m.group(1),gl,m.group(3),fr))
dp=sum(1 for d in der if d[1] and all(x.startswith('PASS') for x in d[1])); dfl=sum(1 for d in der if d[1] and not all(x.startswith('PASS') for x in d[1])); dnv=sum(1 for d in der if not d[1])
alldone=os.path.exists(F+'/ALLDONE')
head=(os.environ['DONE_TITLE'] if alldone else 'RUNNING '+os.environ['ID'])+f": {cnt['PASS']} PASS / {cnt['FAIL']} FAIL / {cnt['NO VERDICT']} NO VERDICT / {cnt['SKIPPED-BROWSER']} SKIPPED-BROWSER"+(f" / {cnt['PENDING']} PENDING" if cnt['PENDING'] else '')+f" of {len(ids)} run_gates gates; DERIVED planes {dp} PASS / {dfl} FAIL / {dnv} NO VERDICT of {len(der)} run (10 listed); lines {nd} of {nl}"
o=[head,'',
'ref '+os.environ['REF']+' ('+os.environ.get('REFNOTE','')+'), HEAD checked before every line. List: '+os.environ.get('LISTNOTE','')+', every line in order from flyDiy/, one lane, nothing beside it. Runner: WORKER-7 (cloud, 4 CPUs / 15 GB, node only).',
'SKIPPED-BROWSER (this runner is node only: no Chrome here): '+', '.join(f'{k} ({v})' for k,v in BROWSER.items())+' - taken out of their --only lists, every other id run as written (lines_as_run.txt beside lines.txt). Not skipped, checked node-only: SPLAT (Chrome only with --gpu), LIVERYFRAME (reads plane_shot.js as text), GLLOSS (a mocked rig).',
'OOM or no GATE line -> run once more alone (--jobs=1), both runs reported.','',
'== one row per gate: id | verdict | its GATE line(s) (per shard joined by /)']
for g,k,d in rows: o.append(f'  {g:<18} | {k:<15} | {d[:400]}')
o.append('\n== DERIVED (tools/_derived_check.js --planes list:N, one process each)')
for n,gl,ex,fr in der: o.append(f"  {n:<9} | exit {ex} | {'/'.join(gl) or 'no GATE line'}")
o.append('\n== every FAIL row, word for word, by gate')
for g,k,d in rows:
    if k=='FAIL' or (k=='NO VERDICT' and FR.get(g)):
        fr=FR.get(g,[]); 
        o.append(f'-- {g} ({d[:200]})'); o+= ['   '+x for x in fr] if fr else ['   (no FAIL row printed; see its GATE line)']
        if g in RR and RR[g][1]: o.append('   rerun alone:'); o+=['   '+x for x in RR[g][1]]
for n,gl,ex,fr in der:
    if fr: o.append(f'-- DERIVED {n}'); o+=['   '+x for x in fr]
open(O+'/summary.txt','w').write('\n'.join(o)+'\n'); print(head)
