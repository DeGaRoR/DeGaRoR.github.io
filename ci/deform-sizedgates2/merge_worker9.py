import re,os,glob
S='/tmp/claude-0/s/877877209957/scratchpad/'
B=[l.split() for l in open(S+'out_deform-sizedgates2/ci/deform-sizedgates2/batches.txt') if l.strip()]
TIMING={'BENCHTIME','CREWLOAD','PREMISES','SHEETWORKER','WATERDAMP','ROCKMAP','AUDIOENG','MUDDEPOSIT'}
VRE=re.compile(r'^GATE (\S+?):\s*(PASS\b.*|FAIL\b.*|\d+ FAIL\b.*)$')
def parse(path):
    secs={};cur=None;verd={};global foreign;foreign={}
    for l in open(path,errors='replace'):
        l=l.rstrip('\n')
        h=re.match(r'^=== (\S+?)(/\d+)? ===',l)
        if h: cur=h.group(1); secs.setdefault(cur,[]); continue
        m=VRE.match(l)
        if m:
            if cur is None or m.group(1)==cur: verd.setdefault(m.group(1),[]).append(m.group(2))
            else: foreign.setdefault(cur,[]).append(l)
        if cur and re.match(r'^\s*(FAIL|REGRESSED)\b',l): secs[cur].append(l)
    return verd,secs,dict(foreign)
def side(d):
    res={}
    for n,j,lst in B:
        p=S+'dsm/%s/b%s.log'%(d,n)
        if not os.path.exists(p): 
            for g in lst.split(','): res[g]=('MISSING',[],n)
            continue
        verd,secs,frn=parse(p)
        for g in lst.split(','):
            rr=S+'dsm/%s/b%s_rerun_%s.log'%(d,n,g); note=''
            v=verd.get(g); rows=secs.get(g,[])
            if os.path.exists(rr):
                v2,s2,f2=parse(rr)
                if v2.get(g): note=' (batch run: %s; re-run alone)'%('/'.join(v) if v else 'no GATE line'); v=v2[g]; rows=s2.get(g,[])
            if not v and os.path.exists(rr):
                v2,s2,f2=parse(rr); txt=open(rr,errors='replace').read()
                er=re.search(r'^(\w*Error: [^\n]*)',txt,re.M)
                why=('no own GATE line; its section prints '+' ; '.join(frn.get(g,[]))) if g in frn else ('no GATE line' if g in secs else 'absent')
                res[g]=('NO VERDICT',rows,n,why+' | re-run alone at --jobs=1: the same'+((', '+er.group(1)) if er else '')+(('; its section prints '+' ; '.join(f2[g])) if g in f2 else '; no GATE line'))
                continue
            if not v:
                if g in frn: res[g]=('NO VERDICT',rows,n,'no own GATE line; its section prints '+' ; '.join(frn[g]))
                elif g not in secs: res[g]=('ABSENT',rows,n,'no section and no GATE line in the batch log')
                else: res[g]=('NO VERDICT',rows,n,'no GATE line')
                continue
            st='FAIL' if any(x.startswith('FAIL') or re.match(r'\d+ FAIL',x) for x in v) else 'PASS'
            res[g]=(st,rows,n,' / '.join(v)+note)
    return res
F=side('F'); M=side('M')
fonly=[];both=[];monly=[];nv=[];tim=[];cnt={'F':{},'M':{}}
for n,j,lst in B:
    for g in lst.split(','):
        f=F[g];m=M[g]
        for k,x in (('F',f),('M',m)): cnt[k][x[0]]=cnt[k].get(x[0],0)+1
        if g in TIMING: tim.append('  %-14s F %s, M %s'%(g,'not run' if (g=='ROCKMAP' and f[0]!='PASS' and f[0]!='FAIL') else f[0],m[0])); continue
        if f[0] in('NO VERDICT','MISSING','ABSENT') or m[0] in('NO VERDICT','MISSING','ABSENT'): nv.append('  %-14s F %s, M %s (b%s)%s%s'%(g,f[0],m[0],n,(' | F: '+f[3]) if f[0]!='PASS' and f[0]!='FAIL' and len(f)>3 else '',(' | M: '+m[3]) if m[0] not in('PASS','FAIL') and len(m)>3 else ''))
        if f[0]=='FAIL' and m[0]!='FAIL': fonly.append(g)
        elif f[0]=='FAIL' and m[0]=='FAIL': both.append(g)
        elif m[0]=='FAIL': monly.append(g)
skipped=[l.strip() for l in open(S+'out_deform-sizedgates2/ci/deform-sizedgates2/skipped.txt') if l.strip()]
L=['DONE %d'%len(fonly),
 'deform-sizedgates2 (from * Deform), merged by [CLOUD] WORKER-9 %s. F = claude/deform-sizing-wip f47ab8bb0ade4718b7c1c1c33952873c22d0b3f2, M = master 9bc7a13a5c, each built (never committed). The CORE battery as %d node gates in 32 batches (batches.txt), --jobs=2 per batch, each gate read from its own GATE line (every shard); a gate killed or with no GATE line was re-run alone at --jobs=1 (re-run logs b*_rerun_*.log).'%(os.environ['NOW'],sum(len(l.split(',')) for _,_,l in B)),
 'F batches: 01-03 and 20-25 WORKER-9 (claude/ci-results-deform-sizedgates2), 04-19 baron-1 (-f, c68a6794e), 26-32 roster-cards (-f3, 0ae4f1527). M: all 32 batches (-m, c28f3a68d). F batch 25 was re-run whole on 26 Dec after the REDS lane; ROCKMAP was taken out of it (timing).',
 'Counts F: '+', '.join('%s %d'%(k,v) for k,v in sorted(cnt['F'].items()))+' | M: '+', '.join('%s %d'%(k,v) for k,v in sorted(cnt['M'].items()))+' (the timing gates are inside these counts but are not cloud verdicts, see below).',
 '','== F-ONLY REDS (%d): FAIL on F, not FAIL on M. Every FAIL row word for word =='%len(fonly)]
for g in fonly:
    f=F[g];m=M[g]
    L.append('-- %s (F b%s: GATE %s | M: %s) --'%(g,f[2],f[3],(m[3] if len(m)>3 else m[0])))
    L+=f[1] or ['  (no FAIL row printed: GATE line only)']
L+=['','== RED ON BOTH SIDES (%d), by name only =='%len(both),'  '+' '.join(both)]
L+=['','Extra, for the both-red gates: F FAIL rows with no word-for-word twin on M (numbers may just have moved):']
ex=0
for g in both:
    mr=set(r.strip() for r in M[g][1]); new=[r for r in F[g][1] if r.strip() not in mr]
    if new: ex+=1; L.append('-- %s --'%g); L+=new
if not ex: L.append('  none')
L+=['','Red on M only (%d): %s'%(len(monly),' '.join(monly) or 'none'),
 '','NO VERDICT / MISSING on a side:']+(nv or ['  none'])
L+=['','Timing gates (wall-clock limits; not cloud verdicts, not in the lists above):']+tim
L+=['','Skipped on both sides by this runner rule (node only, no timing):']+['  '+s for s in skipped]
L+=['','DONE']
open(S+'dsm/summary.txt','w').write('\n'.join(L)+'\n')
print('\n'.join(L[:5]));print('F-only',fonly);print('both',both);print('monly',monly);print('\n'.join(nv));print('\n'.join(tim))
