// PROBES ONLY (Deform, WS-505): the bench check's CAPPED re-solve on the Baron (genLoadStatic's break test, replayed):
// at each g, the first member's force, its rest length S.Lb, its strain e, and the members sitting at their caps.
// node capped310.js <core> <build json>
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..');process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
const C=require(path.resolve(process.argv[2])),LB=require(T+'/_load_build.js');
const def=C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(process.argv[3],'utf8'))).spec)),S0=def.spec||{};
const cfg={material:(S0.fuselage&&S0.fuselage.material)||undefined,wingMaterial:C.genSurfKey(S0,'wing',0)};
const st=C.genLoadStatic(def,cfg),FB=st.breakFirst;console.log('bench: '+st.verdict+' at '+st.breakAt+' first '+JSON.stringify(FB)+' why '+st.why);
const kT=b=>(b.kTrue!=null?b.kTrue:b.k),b0=C.genCertBench(def,0),sub=(def.params.substepsTrue||def.params.substeps)||24;
let Sy=null;const sys=()=>Sy||(Sy=C.genCertSystem(def,{kOf:kT,sub,pinned:b0.pinned,pos:b0.pos}));
const DS=C.makeSim(Object.assign({},def,{cert:null,params:Object.assign({},def.params,{damage:true})}),null),nb=DS.beams.length,cap=new Float64Array(nb*2);
DS.beams.forEach((b,bi)=>{cap[bi*2]=b.fy0>0&&isFinite(b.fy0)?b.fy0:Infinity;cap[bi*2+1]=b.fc0>0&&isFinite(b.fc0)?b.fc0:Infinity;});
const kN=x=>(x/1e3).toFixed(1);const nm=bi=>{const b=def.beams[bi];return '#'+bi+' '+(b.cls||'?')+' '+(def.nodes[b.a].tag||b.a)+'-'+(def.nodes[b.b].tag||b.b)+(b.seam?' '+b.seam:'');};
const free=C.genCertForces(sys,C.genCertBench(def,0).F);const S=Sy;
const low=[...Array(nb).keys()].filter(bi=>cap[bi*2]<Infinity).sort((a,b)=>cap[a*2]-cap[b*2]).slice(0,6);
console.log('weakest in tension: '+low.map(bi=>nm(bi)+' fy0 '+kN(cap[bi*2])).join('; '));
const watch=FB&&FB.bi>=0?FB.bi:310;
console.log('#'+watch+' S.Lb '+(S.Lb?S.Lb[watch]:'?')+' pre '+(def.beams[watch].pre||0)+' kTrue '+kT(def.beams[watch]).toExponential(3)+' caps '+kN(cap[watch*2])+'/'+kN(cap[watch*2+1]));
for(const nz of [1,1.5,2.2,3.8]){
  const bc=C.genCertBench(def,nz),out=C.genCertForces(sys,bc.F,cap),fr=C.genCertForces(sys,bc.F);
  if(!out){console.log(nz+' g: capped solve gave null');continue;}
  const x=i=>b0.pos[i]+out.U(i),b=DS.beams[watch],L0=S.Lb[watch]*(1-(def.beams[watch].pre||0));
  const L=Math.hypot(x(b.b*3)-x(b.a*3),x(b.b*3+1)-x(b.a*3+1),x(b.b*3+2)-x(b.a*3+2));
  const atCap=[...Array(nb).keys()].filter(bi=>out[bi]>=cap[bi*2]-1e-6||-out[bi]>=cap[bi*2+1]-1e-6);
  console.log(nz+' g: conv '+out.conv+' iters '+out.iters+'; #'+watch+' capped F '+kN(out[watch])+' kN (free '+kN(fr[watch])+'), L0 '+L0.toFixed(4)+' L '+L.toFixed(4)+' e '+((L-L0)/L0).toExponential(2)+'; at cap '+atCap.length+': '+atCap.slice(0,8).map(bi=>nm(bi)+' '+kN(out[bi])+' (free '+kN(fr[bi])+')').join('; '));
}
