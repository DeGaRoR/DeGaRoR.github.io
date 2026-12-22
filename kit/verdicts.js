// node verdicts.js <gate log> ...  -> VERDICT <ID> <PASS|FAIL|NO VERDICT|SKIP> [| reason] and FAILROW <ID> <row> lines, from each gate's own GATE line
const fs=require('fs');const {parseLog,merge}=require('/workspace/worker6/summarize.js');
for(const f of process.argv.slice(2)){if(!fs.existsSync(f)){console.log('VERDICT (no log '+f+')');continue;}
  for(const [id,sh] of parseLog(fs.readFileSync(f,'utf8'))){const m=merge(sh);console.log(`VERDICT ${id} ${m.v}${sh.length>1?' ['+sh.length+' shards]':''}${m.reason?' | '+m.reason:''}  (${f.split('/').pop()})`);
    if(m.v!=='PASS'&&m.v!=='SKIP')sh.forEach(s=>s.rows.forEach(r=>console.log(`FAILROW ${id} ${r.trim()}`)));}}
