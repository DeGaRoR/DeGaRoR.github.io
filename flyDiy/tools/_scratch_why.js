// scratch, never lands: the DC-3's touchdown over six winds, and the gear's own limit sink (A0's question on LIMITS-UP 1a)
//   node tools/_scratch_why.js out.json [12]
'use strict';
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),[out,arg]=process.argv.slice(2);
const C=require('./flight_core.js'),LB=require('./_load_build.js');for(const k of Object.keys(C))if(!(k in global))global[k]=C[k];
const P=JSON.parse(fs.readFileSync(path.join(R,'builds/lists/plane_lists.json'))).planes,res={};
for(const n of (arg||'12').split(',').map(Number)){const p=P.find(q=>q.n===n),spec=C.genMigrateSpec(LB.loadBuild(p.file).spec);
 const def0=C.buildGen(JSON.parse(JSON.stringify(spec)));const r=res[n]={name:p.name,limitSink:null,rows:[]};
 try{r.limitSink=+(C.genCertSink||global.genCertSink)(def0).toFixed(3)}catch(e){r.limitSink=String(e.message)}
 for(const w of [0,1,2,3,4,5]){const def=C.buildGen(JSON.parse(JSON.stringify(spec))),W=C.makeWorld();W.setWind(w?{base:[-w,0,0],gust:0}:null);const sim=C.makeSim(def,W);sim.reset(0);for(let i=0;i<600;i++)sim.step(1/60);const ap=C.makePilot(sim,def,W);let bad=false,nz=0,ph='',pk=0;
  for(let s=0;s<900*60;s++){ap.update(1/60);sim.step(1/60);if(sim.stats().bad){bad=true;break}if(ap.phase==='FLARE'||ap.phase==='ROLLOUT'){const g=Math.abs(sim.out.nz||0);if(g>pk)pk=g}if(ap.phase==='STOPPED'&&ap.t>5)break}
  const l=ap.report.landing;r.rows.push({wind:w,outcome:bad?'diverged':ap.report.outcome,sink:l&&+l.sink.toFixed(2),run:l&&+l.run.toFixed(0),V:l&&+l.V.toFixed(1),nzPeak:+pk.toFixed(2)});fs.writeFileSync(out,JSON.stringify(res,null,1));console.log(n,JSON.stringify(r.rows[r.rows.length-1]))}
 console.log(n,p.name,'limit sink',r.limitSink)}
console.log('WHY DONE');process.exit(0)
