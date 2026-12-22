// PROBES ONLY (Deform, WS-505): the bench check's time (genLoadStatic, as app.js loadStatic calls it: buildGen not counted),
// the median of N runs per card, and its verdict. node benchtime.js <core> <N> <build json>...
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..');process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
const C=require(path.resolve(process.argv[2])),LB=require(T+'/_load_build.js'),N=+process.argv[3]||3;
for(const f of process.argv.slice(4)){
  if(!fs.existsSync(f)){console.log(f+' | not in this tree');continue;}
  const def=C.buildGen(LB.loadBuild(f).spec),S=def.spec||{},cfg={material:(S.fuselage&&S.fuselage.material)||undefined,wingMaterial:C.genSurfKey(S,'wing',0)};
  const ms=[];let st=null;for(let i=0;i<N;i++){const t=process.hrtime.bigint();st=C.genLoadStatic(def,cfg);ms.push(Number(process.hrtime.bigint()-t)/1e6);}
  ms.sort((a,b)=>a-b);console.log('TIME '+path.basename(f).padEnd(44)+' median '+ms[N>>1].toFixed(0)+' ms (min '+ms[0].toFixed(0)+', max '+ms[N-1].toFixed(0)+') | '+st.verdict+(st.breakAt!=null?' at '+st.breakAt+' g':''));
}
