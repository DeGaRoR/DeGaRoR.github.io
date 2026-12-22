// node cmp.js <out.txt> <gates,comma> <label=log> ...  -> a table by check name: every FAIL row of any side, and whether it is red word for word on each side
const fs=require('fs');const {parseLog,merge}=require('/workspace/worker6/summarize.js');
const [out,gl,...sides]=process.argv.slice(2);const G=gl.split(',');
const S=sides.map(a=>{const i=a.indexOf('=');const lab=a.slice(0,i),f=a.slice(i+1);return {lab,f,res:fs.existsSync(f)?parseLog(fs.readFileSync(f,'utf8')):null};});
const L=[`== by check name: ${S.map(s=>s.lab+' ('+s.f.split('/').slice(-3).join('/')+(s.res?'':' MISSING')+')').join(' | ')}`];
for(const id of G){L.push(`--- ${id}: `+S.map(s=>{const r=s.res&&s.res.get(id);return s.lab+' '+(r?merge(r).v+(merge(r).reason?' ('+merge(r).reason+')':''):'not run');}).join(' | '));
  const sets=S.map(s=>{const r=s.res&&s.res.get(id);return new Set(r?r.flatMap(x=>x.rows.map(y=>y.trim())):[]);});const all=[...new Set(sets.flatMap(x=>[...x]))];
  if(!all.length){L.push('   (no FAIL row on any side)');continue;}
  L.push('   red on: '+S.map(s=>s.lab).join(' / ')+'  | row');
  for(const row of all)L.push('   '+sets.map(x=>x.has(row)?'YES':' - ').join(' / ')+'  | '+row);}
fs.writeFileSync(out,L.join('\n')+'\n');console.log(L.join('\n'));
