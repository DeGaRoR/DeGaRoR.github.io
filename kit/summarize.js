// node summarize.js <logdir> <meta-json>   -> prints the summary rows (no first line); reads L*.log and R*.log (reruns)
// verdicts ONLY from each gate's own "GATE <ID>: PASS|FAIL|SKIP" line, per shard
const fs=require('fs'),path=require('path');
const dir=process.argv[2];
function parseLog(txt){ // returns Map id -> {shards:[{lines,verdict,reason}]}
  const out=new Map();const blocks=txt.split(/^=== (\S+) ===$/m);
  for(let i=1;i<blocks.length;i+=2){const id=blocks[i];let body=blocks[i+1];const cut=body.indexOf('\n──────── summary ────────');if(cut>=0)body=body.slice(0,cut);
    const parts=body.split(/^--- shard \d+\/\d+ \([\d.]+ s\) ---$/m);const sh=parts.length>1?parts.slice(1):[parts[0]];
    out.set(id,sh.map(s=>{const re=new RegExp('^GATE '+id.replace(/[-]/g,'\\-')+': (PASS|FAIL|SKIP)\\b.*$','m');const m=re.exec(s);
      let reason=null;if(!m){ if(/\[spawn error\] ETIMEDOUT/.test(s))reason='CUT (runner timeout)';else if(/heap out of memory|ENOMEM|Allocation failed/i.test(s))reason='OOM';else if(/\(exit code null\)/.test(s))reason='KILLED (signal, no GATE line)';else if(/\(exit code 0\)/.test(s)||!/\(exit code/.test(s))reason='NO GATE LINE (exit 0)';else reason='THROW (no GATE line, '+(/\(exit code (\d+)\)/.exec(s)||[])[0]+')';}
      const rows=s.split('\n').filter(l=>/^\s*(\[[^\]]*\]\s*)?(FAIL|✗|✘|×|not ok|NOT OK)\b/.test(l)&&!/^GATE /.test(l)).map(l=>l.replace(/\s+$/,''));
      const ex=/\(exit code (\S+)\)/.exec(s);
      return {verdict:m?m[1]:null,gateLine:m?m[0]:null,reason,rows,exit:ex?ex[1]:'0',tail:s.trim().split('\n').slice(-6)};}));}
  return out;}
module.exports={parseLog,merge};
function merge(sh){ // gate verdict from shards
  if(sh.some(s=>!s.verdict))return {v:'NO VERDICT',reason:sh.filter(s=>!s.verdict).map(s=>s.reason).join('; ')};
  if(sh.some(s=>s.verdict==='FAIL'))return {v:'FAIL'};
  if(sh.every(s=>s.verdict==='SKIP'))return {v:'SKIP'};
  return {v:'PASS'};}
if(require.main===module){
  const plan=JSON.parse(fs.readFileSync(process.argv[3],'utf8')); // {order:[ids], skipped:{id:reason}, lineOf:{id:n}}
  const res=new Map(),rer=new Map();
  for(const f of fs.readdirSync(dir).sort()){const p=path.join(dir,f);if(/^L\d+\.log$/.test(f))for(const [k,v] of parseLog(fs.readFileSync(p,'utf8')))res.set(k,{sh:v,file:f});if(/^R-.*\.log$/.test(f))for(const [k,v] of parseLog(fs.readFileSync(p,'utf8')))rer.set(k,{sh:v,file:f});}
  const cnt={PASS:0,FAIL:0,'NO VERDICT':0,SKIPPED:0,SKIP:0,pending:0};const rows=[],fails=[];
  for(const id of plan.order){
    if(plan.skipped[id]){cnt.SKIPPED++;rows.push(`  ${id.padEnd(16)} | ${plan.skipped[id]}`);continue;}
    const r=res.get(id);if(!r){cnt.pending++;rows.push(`  ${id.padEnd(16)} | (not run yet, line ${plan.lineOf[id]})`);continue;}
    let m=merge(r.sh),txt=m.v+(m.reason?' ('+m.reason+')':'');const nsh=r.sh.length>1?` [${r.sh.length} shards]`:'';
    const R=rer.get(id);let final=m;
    if(R){const m2=merge(R.sh);txt+=` ; rerun alone --jobs=1: ${m2.v}${m2.reason?' ('+m2.reason+')':''}`;if(m.v==='NO VERDICT')final=m2;}
    cnt[final.v]++;
    const fr=r.sh.flatMap(s=>s.rows);rows.push(`  ${id.padEnd(16)} | ${txt}${nsh}${fr.length&&m.v==='FAIL'?' ('+fr.length+' FAIL rows)':''}   [${r.file}]`);
    for(const [tag,src] of [['',r],['rerun ',R]]){if(!src)continue;const mm=merge(src.sh);if(mm.v!=='FAIL'&&mm.v!=='NO VERDICT')continue;
      fails.push(`--- ${tag}${id}: ${mm.v}${mm.reason?' ('+mm.reason+')':''}`);
      src.sh.forEach((s,i)=>{if(src.sh.length>1)fails.push(`   shard ${i}: ${s.gateLine||'no GATE line: '+s.reason}`);else if(s.gateLine)fails.push('   '+s.gateLine);
        if(s.rows.length)s.rows.forEach(l=>fails.push('    '+l));else if(s.verdict!=='PASS'&&s.verdict!=='SKIP'){fails.push('    (no FAIL-shaped row; the last lines:)');s.tail.forEach(l=>fails.push('      '+l));}});}
  }
  console.log(`counts: PASS ${cnt.PASS} / FAIL ${cnt.FAIL} / NO VERDICT ${cnt['NO VERDICT']} / SKIP (gate's own) ${cnt.SKIP} / SKIPPED by this worker ${cnt.SKIPPED} / not run yet ${cnt.pending} of ${plan.order.length}`);
  console.log('\n== one row per gate (verdict from its own GATE line):');rows.forEach(r=>console.log(r));
  console.log('\n== every FAIL / NO VERDICT row, word for word:');fails.forEach(r=>console.log(r));
  fs.writeFileSync(path.join(dir,'_state.json'),JSON.stringify({cnt,red:plan.order.filter(id=>{const r=res.get(id);if(!r)return false;const R=rer.get(id);let m=merge(r.sh);if(m.v==='NO VERDICT'&&R)m=merge(R.sh);return m.v==='FAIL'||m.v==='NO VERDICT';})}));
}
