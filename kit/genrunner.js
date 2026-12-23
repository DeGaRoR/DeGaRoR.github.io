// node genrunner.js <job.json>  {id, ref, refName, build:bool, from, cmds:[string], out, skipped:{ID:reason}}
// cmds run from the repo root of the job's worktree; verdicts only from each gate's own GATE line
const fs=require('fs'),path=require('path'),os=require('os'),{spawnSync}=require('child_process');
const job=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const W='/workspace/worker6',ID=job.id,REPO='/workspace/DeGaRoR.github.io';
const WT='/workspace/wt-'+ID,LOG=W+'/logs-'+ID,OUT=W+'/out-'+ID,OD=OUT+'/ci/'+(job.outDir||ID),OUTB=job.out||('claude/ci-results-'+ID);
const {parseLog,merge}=require('./summarize.js');const now=()=>new Date().toISOString().replace(/\.\d+Z/,'Z');
const RES=+process.env.RESUME||0;fs.mkdirSync(LOG,{recursive:true});const RUN=LOG+'/run.log';if(!RES)fs.writeFileSync(RUN,'');
const meta=[`job ${ID} from ${job.from}`,`ref ${job.ref} (${job.refName||''})${job.build?' [build]':''}`,`worker WORKER-6, nproc ${os.cpus().length}, node ${process.version}`,`start ${now()}`];
const sh=(c,cwd,o={})=>spawnSync('bash',['-c',c],{cwd,encoding:'utf8',...o});
function step(tag,cmd,cwd){const f=`${LOG}/${tag}.log`;const t0=now();fs.appendFileSync(RUN,`\n##### ${tag} (${t0}): cd ${cwd} && ${cmd}\n`);const fd=fs.openSync(f,'w');const r=spawnSync('bash',['-c',cmd],{cwd,stdio:['ignore',fd,fd]});fs.closeSync(fd);
  const st=r.status==null?'signal '+r.signal:r.status;fs.appendFileSync(RUN,fs.readFileSync(f,'utf8')+`\n##### ${tag} exit ${st} (${now()})\n`);meta.push(`${tag}: ${t0} -> ${now()} exit ${st}: ${cmd}`);return st;}
// out repo: an orphan branch holding ci/<id>/ only (or the existing remote branch)
sh(`rm -rf ${OUT} && mkdir -p ${OUT} && cd ${OUT} && git init -q && git remote add origin https://github.com/DeGaRoR/DeGaRoR.github.io && git config user.name Claude && git config user.email noreply@anthropic.com && (git fetch -q origin ${OUTB} 2>/dev/null && git checkout -q -b ${OUTB} FETCH_HEAD || git checkout -q --orphan ${OUTB})`,'/');
fs.mkdirSync(OD,{recursive:true});
if(RES&&fs.existsSync(OD+'/meta.txt')){const old=fs.readFileSync(OD+'/meta.txt','utf8').trim().split('\n');meta.length=0;old.forEach(x=>meta.push(x));}
if(RES)meta.push(`RESUME ${now()}: ${process.env.WHY||'resume'}; the worktree ${WT} kept as it was (its built files included), HEAD checked again; batches before ${RES} not rerun, batch ${RES} rerun whole`);
const order=[];if(!job.raw)for(const c of job.cmds){const m=/--only=(\S+)/.exec(c);if(m)for(const id of m[1].split(','))if(!order.includes(id))order.push(id);}
if(!job.raw)for(const id of Object.keys(job.skipped||{}))if(!order.includes(id))order.push(id);
if(job.note&&!RES)meta.push('NOTE: '+job.note);
let head='RUNNING '+ID;
function rows(){const res=new Map();for(const f of fs.readdirSync(LOG).sort())if(/^G\d+\.log$/.test(f))for(const [k,v] of parseLog(fs.readFileSync(LOG+'/'+f,'utf8')))res.set(k,{v,f});
  const c={PASS:0,FAIL:0,'NO VERDICT':0,SKIPPED:0,SKIP:0,pending:0};const out=[],red=[],fails=[];
  for(const id of order){if(job.skipped&&job.skipped[id]){c.SKIPPED++;out.push(`${id} SKIPPED ${job.skipped[id]}`);continue;}
    const r=res.get(id);if(!r){c.pending++;out.push(`${id} (not run yet)`);continue;}const m=merge(r.v);c[m.v]++;
    let first='';if(m.v==='FAIL'){const fr=r.v.flatMap(s=>s.rows);first=fr.length?' | '+fr[0].trim()+(fr.length>1?` (+${fr.length-1} more FAIL rows in ${r.f})`:''):' | (no FAIL-shaped row; see '+r.f+')';}
    if(m.v==='NO VERDICT')first=' | '+m.reason;if(m.v==='FAIL'||m.v==='NO VERDICT'){fails.push(`--- ${id}: ${m.v}${m.reason?' ('+m.reason+')':''}`);r.v.forEach((s2,i)=>{if(r.v.length>1)fails.push(`   shard ${i}: ${s2.gateLine||'no GATE line: '+s2.reason}`);else if(s2.gateLine)fails.push('   '+s2.gateLine);if(s2.rows.length)s2.rows.forEach(l=>fails.push('    '+l));else if(s2.verdict!=='PASS'&&s2.verdict!=='SKIP'){fails.push('    (no FAIL-shaped row; the last lines:)');s2.tail.forEach(l=>fails.push('      '+l));}});}if(m.v==='FAIL'||m.v==='NO VERDICT')red.push(id);
    out.push(`${id} ${m.v}${r.v.length>1?' ['+r.v.length+' shards: '+r.v.map(s=>s.verdict||'none').join(',')+']':''}${first}`);}
  return {c,out,red,fails};}
function rawSummary(){const L=[];job.cmds.forEach((c,i)=>{const f=`${LOG}/G${i+1}.log`;const st=(meta.find(m=>m.startsWith(`G${i+1}: `))||'').replace(/^G\d+: \S+ -> \S+ /,'');
    L.push(`G${i+1} ${fs.existsSync(f)?st||'(running)':'(not run yet)'}`);const GRE=new RegExp(job.grep||'^GATE \\S+: ');if(fs.existsSync(f))fs.readFileSync(f,'utf8').split('\n').filter(l=>GRE.test(l)).forEach(l=>L.push('   '+l));});
  if(job.skipped)for(const [k,v] of Object.entries(job.skipped))L.push(`${k} SKIPPED ${v}`);if(job.note)L.push('NOTE: '+job.note);return L.join('\n')+'\n(no run_gates verdicts: raw commands; the lines above are the commands\' own output lines matching '+(job.grep||'^GATE ')+')\n';}
function publish(progress){const {c,out,fails}=rows();
  if(job.collect)for(const c of job.collect){if(!fs.existsSync(c.dir))continue;fs.mkdirSync(OD+'/'+c.to,{recursive:true});for(const f of fs.readdirSync(c.dir))if(new RegExp(c.match||'.').test(f))fs.copyFileSync(c.dir+'/'+f,OD+'/'+c.to+'/'+f);}
  if(!order.length){fs.writeFileSync(OD+'/summary.txt',head+'\n'+rawSummary()+(job.collect?'files: '+job.collect.map(c=>c.to+'/ ('+(fs.existsSync(OD+'/'+c.to)?fs.readdirSync(OD+'/'+c.to).length:0)+' files, from '+c.dir+')').join(', ')+'\n':''));for(const f of fs.readdirSync(LOG))if(f.endsWith('.log'))fs.copyFileSync(LOG+'/'+f,OD+'/'+(f==='run.log'&&job.runLogAs?job.runLogAs:f));fs.writeFileSync(OD+'/meta.txt',meta.join('\n')+'\n');
    if(job.collect)for(const c of job.collect){if(!fs.existsSync(c.dir))continue;fs.mkdirSync(OD+'/'+c.to,{recursive:true});for(const f of fs.readdirSync(c.dir))if(new RegExp(c.match||'.').test(f)&&fs.statSync(c.dir+'/'+f).isFile())fs.copyFileSync(c.dir+'/'+f,OD+'/'+c.to+'/'+f);}
    sh(`git add -A ci && git commit -qm "ci ${ID}: ${progress.replace(/"/g,"'")}" && for i in 1 2 3 4 5; do git push -q origin HEAD:${OUTB} && break; sleep $((i*4)); done`,OUT,{stdio:'inherit'});
    spawnSync(W+'/status.sh',[`${ID} (${job.from}; ref ${job.ref.slice(0,9)})`,`${now()} ${ID}: ${progress}`],{stdio:'inherit'});return;}
  fs.writeFileSync(OD+'/summary.txt',head+'\n'+out.join('\n')+`\n\ntotals: PASS ${c.PASS} / FAIL ${c.FAIL} / NO VERDICT ${c['NO VERDICT']} / SKIPPED ${c.SKIPPED}${c.SKIP?' / gate-own SKIP '+c.SKIP:''}${c.pending?' / not run yet '+c.pending:''} of ${order.length}\n`+(fails.length?'\n== every FAIL / NO VERDICT row, word for word:\n'+fails.join('\n')+'\n':'')+(job.appendFile&&fs.existsSync(job.appendFile)?'\n'+fs.readFileSync(job.appendFile,'utf8'):''));
  if(job.failTail){const {red:rd}=rows();let blk='';for(const f of fs.readdirSync(LOG).sort())if(/^G\d+\.log$/.test(f)){const t=fs.readFileSync(LOG+'/'+f,'utf8');for(const id of rd){const m=new RegExp('^=== '+id+' ===$([\\s\\S]*?)(?=^=== |^──────── summary)','m').exec(t);if(m){const ls=m[1].replace(/\n+$/,'').split('\n');blk+=`\n== ${id}: its last ${job.failTail} lines (of ${ls.length}), verbatim, from ${f}:\n${ls.slice(-job.failTail).join('\n')}\n`;}}}if(blk)fs.appendFileSync(OD+'/summary.txt',blk);}
  if(job.fullRows){let blk='';for(const f of fs.readdirSync(LOG).sort())if(/^G\d+\.log$/.test(f)){const t=fs.readFileSync(LOG+'/'+f,'utf8');for(const id of (Array.isArray(job.fullRows)?job.fullRows:order)){const m=new RegExp('^=== '+id+' ===$([\\s\\S]*?)(?=^=== |^──────── summary)','m').exec(t);if(m)blk+=`\n== ${id}: its whole output, verbatim (every row, ok and FAIL), from ${f}:\n${m[1].replace(/^\n/,'')}`;}}if(blk)fs.appendFileSync(OD+'/summary.txt',blk);}
  if(job.logTxt)fs.copyFileSync(RUN,OD+'/log.txt');
  for(const f of fs.readdirSync(LOG))if(f.endsWith('.log'))fs.copyFileSync(LOG+'/'+f,OD+'/'+(f==='run.log'&&job.runLogAs?job.runLogAs:f));fs.writeFileSync(OD+'/meta.txt',meta.join('\n')+'\n');
  sh(`git add -A ci && git commit -qm "ci ${ID}: ${progress.replace(/"/g,"'")}" && for i in 1 2 3 4 5; do git push -q origin HEAD:${OUTB} && break; sleep $((i*4)); done`,OUT,{stdio:'inherit'});
  spawnSync(W+'/status.sh',[`${ID} (${job.from}; ref ${job.ref.slice(0,9)})`,`${now()} ${ID}: ${progress}`],{stdio:'inherit'});}
publish('started');
let ok=true;
if(!RES)step('S1-fetch',`git fetch -q origin master:refs/remotes/origin/master && git rev-parse origin/master && git fetch -q origin ${job.ref} && (git worktree remove --force ${WT} 2>/dev/null; git worktree add -q --detach ${WT} ${job.ref})`,REPO);
fs.writeFileSync(LOG+'/origin_master.txt',sh('git rev-parse origin/master',REPO).stdout);
const full=sh(`git rev-parse ${job.ref}^{commit}`,REPO).stdout.trim();
const HC=step(RES?'S2-head-resume':'S2-head',`test "$(git rev-parse HEAD)" = "${full}" && echo "HEAD ${full}, checked" || { echo WRONG HEAD; exit 9; }`,WT);if(HC!==0){ok=false;head=/^signal/.test(String(HC))?`STOPPED ${ID}: the worktree could not be made or entered (NOT a wrong head; see S2-head.log)`:`STOPPED ${ID}: WRONG HEAD`;}
else meta.push(`HEAD ${full}, checked`);
if(ok&&job.build&&!RES){const st=step('S3-build','node flyDiy/tools/build.js',WT);if(st!==0){ok=false;head=`STOPPED ${ID}: BUILD FAILED (exit ${st}), no gate run`;}}
publish(ok?'ready, gates next':head);
if(ok)job.cmds.forEach((c,i)=>{if(i+1<RES)return;const tag='G'+(i+1);head=`RUNNING ${ID}: batch ${i+1} of ${job.cmds.length} since ${now()}`;publish(`batch ${i+1} starts`);step(tag,c,WT);publish(`batch ${i+1} done`);});
let {c,red}=rows();let baseTxt='';
if(ok&&job.bases&&red.length){
  const br=new Map();for(const f of fs.readdirSync(LOG).sort())if(/^G\d+\.log$/.test(f))for(const [k,v] of parseLog(fs.readFileSync(LOG+'/'+f,'utf8')))br.set(k,v);
  const sides={};
  for(const b of job.bases){head=`RUNNING ${ID}: the red gates (${red.join(',')}) on ${b.name} since ${now()}`;publish(`reds on ${b.name}`);
    const bwt=`/workspace/wt-${ID}-${b.name}`;
    step(`B-${b.name}-fetch`,`git fetch -q origin master:refs/remotes/origin/master && git fetch -q origin ${b.ref} 2>/dev/null; git worktree remove --force ${bwt} 2>/dev/null; git worktree add -q --detach ${bwt} ${b.ref} && git -C ${bwt} rev-parse HEAD`,REPO);
    const sha=sh(`git -C ${bwt} rev-parse HEAD`,'/').stdout.trim();
    if(step(`B-${b.name}-head`,`test "$(git rev-parse HEAD)" = "$(git -C ${REPO} rev-parse ${b.ref}^{commit})" && echo "HEAD $(git rev-parse HEAD), checked" || { echo WRONG HEAD; exit 9; }`,bwt)!==0){sides[b.name]=null;continue;}
    meta.push(`base ${b.name}: HEAD ${sha}, checked (its committed build, no build step)`);
    step(`B-${b.name}`,`cd flyDiy && node tools/run_gates.js --no-build --jobs=${job.baseJobs||2} --verbose --only=${red.join(',')}`,bwt);
    sides[b.name]={sha,res:parseLog(fs.readFileSync(`${LOG}/B-${b.name}.log`,'utf8'))};}
  const T=[`\n== the red gates on ${job.bases.map(b=>b.name+' '+(sides[b.name]?sides[b.name].sha.slice(0,9):'(not run: WRONG HEAD)')).join(' and ')}, by check name:`];
  for(const id of red){const a=br.get(id)||[];const ar=a.flatMap(s=>s.rows.map(x=>x.trim()));
    T.push(`--- ${id}: branch ${merge(a).v}`+job.bases.map(b=>{const S=sides[b.name];if(!S)return ` | ${b.name}: not run`;const r=S.res.get(id);return ` | ${b.name}: ${r?merge(r).v+(merge(r).reason?' ('+merge(r).reason+')':''):'no block'}`;}).join(''));
    T.push(`   row | `+job.bases.map(b=>'red on '+b.name).join(' | '));
    for(const x of ar)T.push(`   ${x}  | `+job.bases.map(b=>{const S=sides[b.name];if(!S)return '?';const r=S.res.get(id);const set=new Set(r?r.flatMap(s=>s.rows.map(y=>y.trim())):[]);return set.has(x)?'YES (word for word)':'no';}).join(' | '));
    for(const b of job.bases){const S=sides[b.name];if(!S)continue;const r=S.res.get(id);const set=new Set(ar);const only=(r?r.flatMap(s=>s.rows.map(y=>y.trim())):[]).filter(y=>!set.has(y));if(only.length){T.push(`   rows red only on ${b.name}:`);only.forEach(y=>T.push('     '+y));}}}
  if(job.ask){const re=new RegExp(job.ask.re,'i');T.push(`\n== ${job.ask.q}`);
    const cnt=(rs)=>rs?[...rs.values()].flat().flatMap(s=>s.rows).filter(x=>re.test(x)):[];
    T.push(`   branch: ${cnt(br).length} such rows`);for(const b of job.bases){const S=sides[b.name];const xs=S?cnt(S.res):null;T.push(`   ${b.name}: ${xs?xs.length+' such rows':'not run'}`);(xs||[]).forEach(x=>T.push('     '+x.trim()));}}
  baseTxt=T.join('\n')+'\n';fs.writeFileSync(LOG+'/_bases.txt',baseTxt);}
meta.push('end '+now());
if(ok&&!order.length)head=`DONE ${ID} on ${full.slice(0,9)}: ${job.cmds.length} commands run (exit codes below)`;
else if(ok)head=`DONE ${ID} on ${full.slice(0,9)}: PASS ${c.PASS} / FAIL ${c.FAIL} / NO VERDICT ${c['NO VERDICT']}${c.SKIPPED?' / SKIPPED '+c.SKIPPED:''} of ${order.length}${red.length?'; red: '+red.join(','):''}`;
publish(ok&&c.FAIL===0&&c['NO VERDICT']===0&&c.pending===0?'DONE':(job.failWord?'FAIL':'DONE'));
if(baseTxt){fs.appendFileSync(OD+'/summary.txt',baseTxt);sh(`git add -A ci && git commit -qm "ci ${ID}: base table" && for i in 1 2 3 4 5; do git push -q origin HEAD:${OUTB} && break; sleep $((i*4)); done`,OUT,{stdio:'inherit'});}
fs.appendFileSync(W+'/finished.txt',`- ${ID}: ${head} -> ${OUTB}\n`);
spawnSync(W+'/status.sh',['none',`${now()} ${ID} finished`],{stdio:'inherit'});
