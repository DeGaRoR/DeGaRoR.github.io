// PROBES ONLY (Deform, DMGSCAR): which nodes touch the ground in the hard-landing drops (DMGSCAR's 'drop' / 'drop6').
// node tools/_deform_probe/scardrop.js [build key=metal] -> per case: the non-wheel nodes in the solver's contact (bottom
// under the ground), their tags, first frame and frames, and the scar record's slots (n + k = the nose)
'use strict';const path=require('path');process.chdir(path.join(__dirname,'..','..'));process.env.FLYDIY_STALE_OK='1';
const L=require('../_treecrash_lib.js');const key=process.argv[2]||'metal';
const def=L.defOf(key),refs=def.refs,n=def.nodes.length,wheel=new Set([...(refs.mains||[]),...(refs.tw!=null&&refs.tw>=0?[refs.tw]:[]),...(refs.nw!=null&&refs.nw>=0?[refs.nw]:[])]);
console.log('refs: '+JSON.stringify(Object.fromEntries(Object.entries(refs).filter(([k,v])=>typeof v==='number'||Array.isArray(v)).map(([k,v])=>[k,Array.isArray(v)?v.slice(0,8):v]))));
for(const [id,sink,frames] of [['drop',0.3048*10,240],['drop6',6,480]]){
  const seen=new Map(),slots=new Map();
  const o={cert:true,onFrame:(sim,f)=>{for(let i=0;i<n;i++){const y=sim.p[i*3+1]-(sim.r[i]-(def.nodes[i].so||0));if(y<0){const s=seen.get(i)||{first:f,frames:0,lo:0};s.frames++;s.lo=Math.min(s.lo,y);seen.set(i,s);}}
    const R=sim.damageScar&&sim.damageScar();if(R)for(let j=0;j<R.nt;j++){const s=R.touched[j];slots.set(s,(slots.get(s)||0)+1);}}};
  const r=L.hardLanding(key,Object.assign({sink,frames},o));const sim=L.lastRun.sim,D=sim.damage(),R=sim.damageScar();
  console.log('== '+key+' '+id+': crashed '+D.crashed+' breaks '+D.breaks+' reason '+D.reason+'; record hits '+(R&&R.hits)+', scar v '+(D.scar&&D.scar.v));
  for(const [i,s] of [...seen].sort((a,b)=>a[1].first-b[1].first))console.log('  IN GROUND node '+i+' '+(def.nodes[i].tag||'?')+(wheel.has(i)?' (wheel)':'')+' r '+sim.r[i].toFixed(3)+' so '+(def.nodes[i].so||0)+': first frame '+s.first+', '+s.frames+' frames, deepest '+(s.lo*100).toFixed(1)+' cm');
  for(const [s,c] of slots)console.log('  RECORD slot '+s+(s>=n?' (NOSE slot '+(s-n)+')':' node '+(def.nodes[s].tag||'?')+(wheel.has(s)?' (wheel)':''))+': '+c+' frames');
}
