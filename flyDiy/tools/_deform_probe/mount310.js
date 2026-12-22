// PROBES ONLY (Deform, WS-505): why the bench check breaks the Baron's #310 at 2.2 g and the rig does not -
// the member's force in the static solve (true box kTrue vs the flight box k) and in the dynamic rig, against its limits.
// node mount310.js <core> <build json> [beam]
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..');process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
const C=require(path.resolve(process.argv[2])),LB=require(T+'/_load_build.js');
const def=C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(process.argv[3],'utf8'))).spec)),S=def.spec||{};
const cfg={material:(S.fuselage&&S.fuselage.material)||undefined,wingMaterial:C.genSurfKey(S,'wing',0)};
const st=C.genLoadStatic(def,cfg),bi=process.argv[4]!=null?+process.argv[4]:(st.breakFirst?st.breakFirst.bi:310),b=def.beams[bi];
const kN=x=>(x/1e3).toFixed(1)+' kN';
console.log('member #'+bi+' cls '+b.cls+' seam '+(b.seam||'-')+' L0 '+(b.L0||0).toFixed(3)+' m; k '+b.k.toExponential(3)+(b.kTrue!=null?' kTrue '+b.kTrue.toExponential(3)+' (softened x'+(b.kTrue/b.k).toFixed(1)+')':' (not softened)'));
console.log('softened members: '+def.beams.filter(x=>x.kTrue!=null).length+' of '+def.beams.length+'; substeps '+(def.params.substeps)+' true '+(def.params.substepsTrue));
const b0=C.genCertBench(def,0),sub=(def.params&&(def.params.substepsTrue||def.params.substeps))||24;
for(const [nm,kOf] of [['true box (kTrue, the bench)',x=>x.kTrue!=null?x.kTrue:x.k],['flight box (k)',x=>x.k]]){
  let Sy=null;const sys=()=>Sy||(Sy=C.genCertSystem(def,{kOf,sub,pinned:b0.pinned,pos:b0.pos}));
  const row=[];for(const nz of [0,1,2.2,3.8,5.7]){const bc=nz===0?b0:C.genCertBench(def,nz),o=C.genCertForces(sys,bc.F);row.push(nz+' g '+(o?kN(o[bi]):'-'));}
  console.log('STATIC '+nm+': '+row.join(', '));
}
// the dynamic rig (no damage, no cert): the member's force as the bags go on
const sim=C.makeSim(Object.assign({},def,{cert:null,params:Object.assign({},def.params,{damage:false})}),null);sim.reset(0);
const rig=C.makeLoadTest(sim,def,{material:cfg.material,wingMaterial:cfg.wingMaterial});
const sb=sim.beams[bi];console.log('RIG sim member k '+sb.k.toExponential(3)+(sb.kTrue!=null?' (kTrue '+sb.kTrue.toExponential(3)+')':''));
let mark=[1,2.2,3.8,5.7],peak=0,n=0;const out=[];
while(!rig.state.done&&n<60*600){rig.step(1/60);n++;const f=sb.k*sb.strain*sb.L0;if(Math.abs(f)>Math.abs(peak))peak=f;
  const g=rig.state.nz!=null?rig.state.nz:rig.state.n;while(mark.length&&g>=mark[0]){out.push(mark[0]+' g '+kN(f));mark.shift();}}
console.log('RIG dynamic: '+out.join(', ')+'; peak '+kN(peak)+'; state keys '+Object.keys(rig.state).join(','));
const DS=C.makeSim(Object.assign({},def,{cert:null,params:Object.assign({},def.params,{damage:true})}),null),d=DS.beams[bi];
console.log('LIMITS own fy0 '+kN(d.fy0)+' fu '+kN(d.fu)+' fc0 '+kN(d.fc0)+' etu '+d.etu+' ecu '+d.ecu);
