import re,os,sys,glob
D='/tmp/claude-0/s/877877209957/scratchpad/ft5'; O=sys.argv[1]
SKIP={'BENCHTIME':'SKIPPED-TIMING (a performance.now() limit: "performance.now() - t0 < 6")','PHONETAP':'SKIPPED-BROWSER (page_rig.js)','GARAGETAPS':'SKIPPED-BROWSER (spawns plane_shot.js: headless Chrome)','PILOTPAGE':'SKIPPED-BROWSER (tour_real.js)','SOFTGPU':'SKIPPED-BROWSER (soft_still: headless Chrome)'}
lines=[l.rstrip('\n') for l in open(D+'/list.txt') if l.strip() and not l.startswith('#')]
rows=[];done=0;P=F=N=0
def sect(txt,gid):
    m=re.search(r'^=== '+re.escape(gid)+r'(/\d+)? ===$(.*?)(?=^=== |\Z)',txt,re.M|re.S)
    out=[]
    for mm in re.finditer(r'^=== '+re.escape(gid)+r'(/\d+)? ===$(.*?)(?=^=== |^─|\Z)',txt,re.M|re.S): out.append(mm.group(2))
    return '\n'.join(out)
def verdict(txt,gid):
    g=re.findall(r'^GATE '+re.escape(gid)+r':\s*(PASS|FAIL)[^\n]*',txt,re.M)
    full=re.findall(r'^(GATE '+re.escape(gid)+r':\s*(?:PASS|FAIL)[^\n]*)',txt,re.M)
    s=sect(txt,gid); fails=[x.strip() for x in re.findall(r'^\s+FAIL[^\n]*',s,re.M)]
    srow=re.findall(r'^'+re.escape(gid)+r'\s+(PASS|FAIL|CUT|THROW|NO VERDICT|TIMEOUT)[^\n]*',txt,re.M)
    if not g: return 'NO VERDICT',full,fails,srow
    return ('FAIL' if 'FAIL' in g else 'PASS'),full,fails,srow
for k,l in enumerate(lines):
    n='%02d'%k; lg=D+'/l%s.log'%n
    if not os.path.exists(lg): continue
    ended=os.path.exists(D+'/l%s.end'%n)
    if ended: done+=1
    txt=open(lg,errors='replace').read()
    m=re.search(r'--only=([A-Z0-9,-]+)',l)
    if m:
        for gid in m.group(1).split(','):
            if gid in SKIP: rows.append((gid,SKIP[gid],[],'')); continue
            if not ended: rows.append((gid,'RUNNING' ,[],'')); continue
            v,full,fails,srow=verdict(txt,gid); note=''
            rr=D+'/l%s_rerun_%s.log'%(n,gid)
            if os.path.exists(rr):
                v2,full2,fails2,srow2=verdict(open(rr,errors='replace').read(),gid)
                note=' [first run: NO VERDICT (no GATE line; '+(srow[0][:60] if srow else 'no summary row')+'); re-run alone --jobs=1: '+v2+']'
                v,full,fails=v2,full2,fails2
            rows.append((gid,v+note,fails,'; '.join(full)[:200]))
    elif 'DERIVED' in l:
        for mm in re.finditer(r'^## DERIVED (list:\d+)\n(.*?)^## exit (\d+)',txt,re.M|re.S):
            body=mm.group(2); g=re.findall(r'^GATE DERIVED[^\n]*',body,re.M); fails=[x.strip() for x in re.findall(r'^\s*FAIL[^\n]*',body,re.M)]
            v='NO VERDICT (exit '+mm.group(3)+', no GATE line)' if not g else ('FAIL' if 'FAIL' in g[-1] else 'PASS')
            rows.append(('DERIVED '+mm.group(1),v,fails,g[-1] if g else ''))
        if not ended: rows.append(('DERIVED (8 planes)','RUNNING',[],''))
for r in rows:
    if r[1].startswith('PASS'): P+=1
    elif r[1].startswith('FAIL'): F+=1
    elif r[1].startswith('NO VERDICT'): N+=1
sk=sum(1 for r in rows if r[1].startswith('SKIPPED'))
allend=done==len(lines)
hdr=('REDS FULL TIP 5 DONE' if allend else 'IN PROGRESS (%d of %d lines done)'%(done,len(lines)))+' - PASS %d / FAIL %d / NO VERDICT %d / SKIPPED %d (by [CLOUD] WORKER-9; ref 88761dc5ad6603124e130cdbaa07d5c7babbafe1, NOT built)'%(P,F,N,sk)
o=[hdr,'','One row per gate: its own GATE line; every FAIL row word for word below it. Skipped by this runner\'s node-only rule: BENCHTIME (timing), PHONETAP, GARAGETAPS, PILOTPAGE, SOFTGPU (browser) - taken out of their lines; they need a PC session.','']
for gid,v,fails,full in rows:
    o.append('%-16s %s'%(gid,v)+(('   | '+full) if full and v.startswith('FAIL') else ''))
    for f in fails: o.append('    '+f)
open(O,'w').write('\n'.join(o)+'\n')
print(hdr)
