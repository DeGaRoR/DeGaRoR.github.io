// listrunner.js <cfg.json>: runs one README-style list (a0-hp / a0-cut lists) on one commit, one lane; config:
// {id, ref, refName, base, from, listSrc, lines, plan, bwt?, baseReuse?:[{branch, dir}]}; lines/plan from mkplan (the skips)
// pushes ci/<id>/ to claude/ci-results-<id> after every line; reruns a NO VERDICT gate alone --jobs=1; red gates once on the base,
// reusing a base log of the same gate on the same base commit from cfg.baseReuse branches where there is one.
const fs=require('fs'),path=require('path'),{spawnSync}=require('child_process');
const CFG=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));for(const k of ['lines','plan'])if(!require('path').isAbsolute(CFG[k]))CFG[k]=require('path').join(process.env.KITDIR||__dirname,CFG[k]);const W=process.env.KITDIR||__dirname,ID=CFG.id,WT='/workspace/wt-'+ID,LOG=W+'/logs-'+ID,OUT=W+'/out-'+ID,OD=OUT+'/ci/'+ID;
const REF=CFG.ref,BASE=CFG.base,BWT=CFG.bwt||('/workspace/wt-base-'+CFG.base+'-'+ID);
{const R=process.env.REPO||'/workspace/DeGaRoR.github.io',X=(c)=>spawnSync('bash',['-c',c],{encoding:'utf8'});if(!fs.existsSync(WT+'/flyDiy')){X(`cd ${R} && git fetch -q origin ${REF} && git worktree add -q --detach ${WT} ${REF}`);}if(!fs.existsSync(OUT+'/.git')){X(`mkdir -p ${OUT} && cd ${OUT} && git init -q && git remote add origin https://github.com/DeGaRoR/DeGaRoR.github.io && git config user.name Claude && git config user.email noreply@anthropic.com && (git fetch -q origin claude/ci-results-${ID} 2>/dev/null && git checkout -q -b claude/ci-results-${ID} FETCH_HEAD || git checkout -q --orphan claude/ci-results-${ID})`);}}
fs.mkdirSync(LOG,{recursive:true});fs.mkdirSync(OD,{recursive:true});
const {parseLog,merge}=require(W+'/summarize.js');
const lines=JSON.parse(fs.readFileSync(CFG.lines,'utf8')),plan=JSON.parse(fs.readFileSync(CFG.plan,'utf8'));
const now=()=>new Date().toISOString().replace(/\.\d+Z/,'Z');
const RUN=LOG+'/run.log';const ap=(f,s)=>fs.appendFileSync(f,s);
const meta=[`job ${ID} (from ${CFG.from}); list: ${CFG.listSrc} (README.txt = the rules)`,`ref ${REF} (${CFG.refName}, BUILT: no build step); base for the red gates ${BASE} (built as committed, HEAD checked)`,`worker ${CFG.worker||'WORKER-6'}, nproc ${require('os').cpus().length}, node ${process.version}; one lane: nothing ran beside it`,`SKIPPED (node-only worker; taken out of their lines, nothing else in the commands changed): `+Object.entries(plan.skipped).map(([k,v])=>k+' = '+v).join(' | '),`start ${now()}`];
let head='RUNNING';
const START=+process.env.START||1;
if(START>1){const old=fs.existsSync(OD+'/meta.txt')?fs.readFileSync(OD+'/meta.txt','utf8').trim().split('\n'):[];meta.length=0;old.forEach(x=>meta.push(x));meta.push(`RESTART ${now()}: ${process.env.WHY||'restart'}; resuming at L${START}`);}
function sh(cmd,cwd,logf){ap(RUN,`\n##### ${cmd}  (cwd ${cwd}) ${now()}\n`);const fd=fs.openSync(logf,'a');const r=spawnSync('bash',['-c',cmd],{cwd,stdio:['ignore',fd,fd],maxBuffer:1<<30});fs.closeSync(fd);ap(RUN,fs.readFileSync(logf,'utf8').slice(-0)); return r.status==null?('signal '+r.signal):r.status;}
function runLine(tag,cmd,cwd){const f=`${LOG}/${tag}.log`;fs.writeFileSync(f,'');const t0=now();ap(RUN,`\n##### ${tag} (${t0}): cd ${cwd} && ${cmd}\n`);
  const fd=fs.openSync(f,'a');const r=spawnSync('bash',['-c',cmd],{cwd,stdio:['ignore',fd,fd]});fs.closeSync(fd);
  const st=r.status==null?('signal '+r.signal):r.status;ap(RUN,fs.readFileSync(f,'utf8'));ap(RUN,`\n##### ${tag} exit ${st} (${now()})\n`);meta.push(`${tag}: ${t0} -> ${now()} exit ${st}: ${cmd}`);return st;}
function publish(progress,extra){
  const body=spawnSync('node',[W+'/summarize.js',LOG,CFG.plan],{encoding:'utf8'}).stdout;
  fs.writeFileSync(OD+'/summary.txt',head+'\n'+(extra||'')+body);
  for(const f of fs.readdirSync(LOG))if(f.endsWith('.log'))fs.copyFileSync(LOG+'/'+f,OD+'/'+f);
  fs.writeFileSync(OD+'/meta.txt',meta.join('\n')+'\n');
  spawnSync('bash',['-c',`git add -A ci && git commit -qm "ci ${ID}: ${progress.replace(/"/g,"'")}" && for i in 1 2 3 4 5; do git push -q origin claude/ci-results-${ID} && break; sleep $((i*4)); done`],{cwd:OUT,stdio:'inherit'});
  (fs.existsSync(W+'/status.sh')&&!CFG.noStatus)&&spawnSync(W+'/status.sh',[`${ID} (${CFG.from}; ref ${REF.slice(0,9)}, ${lines.length} lines, one lane)`,`${now()} ${progress}`],{stdio:'inherit'});}
const verdictOf=(f)=>{const m=parseLog(fs.readFileSync(f,'utf8'));return m;};
// ---- the lines
let stop=false;
if(START>1){ runLine('RS-L01',lines[0].cmd,WT+'/flyDiy'); const st=runLine('RS-L02',lines[1].cmd,WT+'/flyDiy');
  if(st!==0){head=`STOPPED ${ID}: WRONG HEAD after restart (${now()})`;stop=true;} else meta.push(`HEAD ${REF}, checked (after the restart, ${now()})`); }
for(const L of lines){ if(stop)break; if(L.n<START)continue;
  const tag='L'+String(L.n).padStart(2,'0');
  if(!L.cmd){const kinds=[...new Set((/--only=(\S+)/.exec(L.orig)||['',''])[1].split(',').map(id=>/^SKIPPED-(\w+)/.exec(plan.skipped[id]||'')?.[1]||'?'))].join('+');meta.push(`${tag}: NOT RUN - ${L.note} (SKIPPED-${kinds}): ${L.orig}`);head=`RUNNING ${ID}: ${tag} skipped (${kinds.toLowerCase()}) ${now()}`;publish(`${tag} skipped (${kinds.toLowerCase()})`);continue;}
  head=`RUNNING ${ID}: ${tag} of L${String(lines.length).padStart(2,'0')} started ${now()}`;
  const st=runLine(tag,L.cmd,WT+'/flyDiy');
  if(L.n===2){ if(st!==0){head=/^signal/.test(String(st))?`STOPPED ${ID}: the worktree could not be made or entered (NOT a wrong head; see L02.log) (${now()})`:`STOPPED ${ID}: WRONG HEAD (${now()})`;stop=true;} else meta.push(`HEAD ${REF}, checked (${now()})`); }
  if(L.n===3&&st!==0){meta.push('run_gates_long.js NOT made (pattern missing): the gate lines would fail');}
  // reruns: NO VERDICT gates of this line, alone, --jobs=1
  if(/--only=/.test(L.cmd)){const ids=/--only=(\S+)/.exec(L.cmd)[1].split(',');const res=verdictOf(`${LOG}/${tag}.log`);
    for(const id of ids){const r=res.get(id);const v=r?merge(r).v:'NO VERDICT';if(v==='NO VERDICT'){head=`RUNNING ${ID}: rerun of ${id} alone (${tag} gave no verdict) ${now()}`;publish(`${tag} done; rerun ${id}`);
      runLine('R-'+id,`node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=${id}`,WT+'/flyDiy');}}}
  publish(`${tag} exit ${st}`);
}
// ---- the red gates on the base
if(!stop){
  const red=JSON.parse(fs.readFileSync(LOG+'/_state.json','utf8')).red;let extra='';
  if(red.length){
    const reused=new Map(),reuseSrc={};
    for(const R of (CFG.baseReuse||[])){const d=W+'/reuse-'+ID+'/'+R.branch.replace(/\//g,'_');spawnSync('bash',['-c',`rm -rf ${d} && mkdir -p ${d} && cd ${process.env.REPO||'/workspace/DeGaRoR.github.io'} && git fetch -q origin ${R.branch} 2>/dev/null && git archive FETCH_HEAD ${R.dir} 2>/dev/null | tar -x -C ${d} --strip-components=2 2>/dev/null; true`]);
      if(!fs.existsSync(d))continue;const mf=d+'/meta.txt';const mt=fs.existsSync(mf)?fs.readFileSync(mf,'utf8'):'';
      const hm=/base[^\n]*?HEAD ([0-9a-f]{40})[^\n]*?checked/.exec(mt);if(!hm||!hm[1].startsWith(BASE))continue;
      for(const f of fs.readdirSync(d))if((/^B-(jobs[12]|[A-Z0-9-]+)\.log$/.test(f)&&!/B-(head|make)\.log/.test(f))||/^base[\w.-]*\.log$/.test(f))for(const [k,v] of parseLog(fs.readFileSync(d+'/'+f,'utf8')))if(red.includes(k)&&!reused.has(k)){reused.set(k,v);reuseSrc[k]=R.branch+':'+R.dir+'/'+f;}}
    if(reused.size)meta.push(`base verdicts REUSED (same gate, same base ${BASE}, HEAD checked there): `+[...reused.keys()].map(k=>k+' from '+reuseSrc[k]).join(' | '));
    const toRun=red.filter(id=>!reused.has(id));
    head=`RUNNING ${ID}: the ${toRun.length} red gates on the base ${BASE} (${reused.size} reused) ${now()}`;publish('base run starts');
    const needBase=toRun.length>0;
    if(needBase)spawnSync('bash',['-c',`git -C ${process.env.REPO||'/workspace/DeGaRoR.github.io'} worktree add -q --detach ${BWT} ${BASE} 2>/dev/null || true`]);
    const hc=!needBase?0:runLine('B-head',`test "$(git rev-parse --short=9 HEAD)" = "${BASE}" && echo "HEAD checked" || { echo WRONG HEAD; exit 9; }`,BWT+'/flyDiy');
    if(hc===0){if(!needBase)meta.push(`base: every red gate's base log REUSED (named above); no base run needed`);else meta.push(`base HEAD ${spawnSync('git',['rev-parse','HEAD'],{cwd:BWT,encoding:'utf8'}).stdout.trim()}, checked (built as committed, no build)`);
      if(needBase)runLine('B-make',`node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"`,BWT+'/flyDiy');
      const j1=toRun.filter(id=>/--jobs=1/.test((lines.find(l=>l.n===plan.lineOf[id])||{}).cmd||'')),j2=toRun.filter(id=>!j1.includes(id));
      if(j2.length)runLine('B-jobs2',`node tools/run_gates_long.js --no-build --jobs=2 --verbose --only=${j2.join(',')}`,BWT+'/flyDiy');
      for(const id of j1)runLine('B-'+id,`node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=${id}`,BWT+'/flyDiy');
      const base=new Map(reused);for(const f of fs.readdirSync(LOG))if(/^B-(jobs2|[A-Z0-9-]+)\.log$/.test(f)&&!/B-(head|make)\.log/.test(f))for(const [k,v] of parseLog(fs.readFileSync(LOG+'/'+f,'utf8')))base.set(k,v);
      const br=new Map();for(const f of fs.readdirSync(LOG).sort())if(/^L\d+\.log$/.test(f))for(const [k,v] of parseLog(fs.readFileSync(LOG+'/'+f,'utf8')))br.set(k,v);
      const out=[`\n== the red gates on the base ${BASE} (built as committed, HEAD checked):`];const notOn=[];
      for(const id of red){const a=br.get(id)||[],b=base.get(id);const av=merge(a);const bv=b?merge(b):{v:'NOT RUN'};
        const ar=a.flatMap(s=>s.rows.map(x=>x.trim())),brr=b?b.flatMap(s=>s.rows.map(x=>x.trim())):[];const bs=new Set(brr);const nw=ar.filter(x=>!bs.has(x));const gone=brr.filter(x=>!new Set(ar).has(x));
        if(nw.length)notOn.push(id+' ('+nw.length+')');
        out.push(`--- ${id}: branch ${av.v}${av.reason?' ('+av.reason+')':''} | base ${bv.v}${bv.reason?' ('+bv.reason+')':''} | branch rows ${ar.length}, base rows ${brr.length}, NOT word for word on the base ${nw.length}, only on the base ${gone.length}`);
        out.push('  our rows:');ar.forEach(x=>out.push('    '+x));out.push('  the base rows:');brr.forEach(x=>out.push('    '+x));out.push('  NOT word for word on the base:');(nw.length?nw:['(none)']).forEach(x=>out.push('    '+x));}
      extra=out.join('\n')+'\n';fs.writeFileSync(LOG+'/_base.txt',extra);meta.push(`rows not word for word on the base: ${notOn.join(', ')||'none'}`);
      globalThis.NOTON=notOn;
    } else extra=(/^signal/.test(String(hc))?'\n== base: the base worktree could not be made (NOT a wrong head; see B-head.log), base run not done\n':'\n== base: WRONG HEAD, base run not done\n');
  }
  const body=spawnSync('node',[W+'/summarize.js',LOG,CFG.plan],{encoding:'utf8'}).stdout;const st=JSON.parse(fs.readFileSync(LOG+'/_state.json','utf8'));const c=st.cnt;
  head=`DONE ${ID} on ${REF.slice(0,9)}: PASS ${c.PASS} / FAIL ${c.FAIL} / NO VERDICT ${c['NO VERDICT']} / SKIPPED ${c.SKIPPED} (browser ${Object.values(plan.skipped).filter(v=>/^SKIPPED-BROWSER/.test(v)).length}, timing ${Object.values(plan.skipped).filter(v=>/^SKIPPED-TIMING/.test(v)).length})${c.SKIP?' / gate-own SKIP '+c.SKIP:''} of ${plan.order.length}; red: ${st.red.join(',')||'none'}; rows NOT word for word on the base ${BASE}: ${(globalThis.NOTON||[]).join(', ')||'none'}`;
  meta.push(`end ${now()}`);
  // the summary body goes after the base comparison; the comparison sits at the end
  fs.writeFileSync(OD+'/summary.txt','');publish('DONE','');
  fs.appendFileSync(OD+'/summary.txt',extra);
  spawnSync('bash',['-c',`git add -A ci && git commit -qm "ci ${ID}: DONE + base comparison" && for i in 1 2 3 4 5; do git push -q origin claude/ci-results-${ID} && break; sleep $((i*4)); done`],{cwd:OUT,stdio:'inherit'});
  fs.writeFileSync(W+'/DONE-'+ID,head+'\n');
}
if(!stop){ (!CFG.noStatus)&&fs.appendFileSync(W+'/finished.txt',`- ${ID}: ${head} -> claude/ci-results-${ID}\n`); (fs.existsSync(W+'/status.sh')&&!CFG.noStatus)&&spawnSync(W+'/status.sh',['none',`${now()} ${ID} finished`],{stdio:'inherit'}); }
else { (!CFG.noStatus)&&fs.appendFileSync(W+'/finished.txt',`- ${ID}: ${head} -> claude/ci-results-${ID}\n`); (fs.existsSync(W+'/status.sh')&&!CFG.noStatus)&&spawnSync(W+'/status.sh',['none',`${now()} ${ID} STOPPED (wrong head)`],{stdio:'inherit'}); }
