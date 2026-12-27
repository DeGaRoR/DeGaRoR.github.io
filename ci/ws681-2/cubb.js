// cubb.js <FD> : the Cub after (b), which member arms the load pass in the 60 s roll (the first over ARM_FRAC each armed frame)
'use strict';const path=require('path'),T=path.resolve(process.argv[2],'tools');process.env.FLYDIY_CORE=process.env.WS_CORE;const seen={};let cur=false;
globalThis.__WS={term:null,mem:null,frame(ar){if(cur&&ar&&this.mem){const k=this.mem[0];if(!seen[k])seen[k]={n:0,m:this.mem};seen[k].n++;}this.term=null;this.mem=null;}};
const TL=require(path.join(T,'_treecrash_lib.js')),C=TL.core();{const real=require.resolve(path.join(T,'flight_core.js')),doc=require.resolve(process.env.FLYDIY_CORE);require.cache[real]=require.cache[doc];}
const {loadBuild}=require(path.join(T,'_load_build.js'));const def=C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(process.argv[2],'builds/cub_2026-09-20.json')).spec));C.genCertAttach(def);
const {W,strip}=TL.flatWorld(0),sim=C.makeSim(def,W);sim.reset(0);if(sim.stance)sim.stance();C.placeAtAerodrome(sim,Object.assign({},strip,{elev:0,spawn:0}),null,()=>0,def.refs);
for(let f=0;f<240;f++)sim.step(1/60);for(let i=0;i<sim.n;i++){sim.p[i*3+1]+=0.02;sim.v[i*3]=18*Math.cos(strip.hdg);sim.v[i*3+1]=-7;sim.v[i*3+2]=18*Math.sin(strip.hdg);}
Object.assign(sim.ctl,{thr:0,brake:0});for(let f=0;f<300;f++)sim.step(1/60);Object.assign(sim.ctl,{thr:0.2,de:0,da:0,dr:0,brake:0});if(sim.setEngine&&sim.eng)for(let i=0;i<sim.eng.length;i++)sim.setEngine(i,{key:'both',running:true});
cur=true;for(let f=0;f<3600;f++)sim.step(1/60);cur=false;const B=sim.beams,tag=bi=>def.nodes[B[bi].a].tag+'-'+def.nodes[B[bi].b].tag;
for(const [k,v] of Object.entries(seen).sort((a,b)=>b[1].n-a[1].n)){const m=v.m;console.log(`member #${k} ${m[1]} ${tag(+k)}: first over half its cap on ${v.n} of 3600 frames; at its first: Fs ${m[2].toFixed(1)} N, FY ${m[3].toFixed(1)}, FC ${m[4].toFixed(1)} (ratio ${(m[2]>0?m[2]/m[3]:-m[2]/m[4]).toFixed(3)}), broken ${m[5]}, yielded ${m[6]}, k ${m[7].toExponential(3)}`);}
