// scratch, never lands: the official planes' figures on this tree, static then flown (the user, 16 Dec: the physics follows the drawing)
//   node tools/_scratch_lim.js static out.json      every official plane: mass, CG, margin, stall, climb, take-off run
//   node tools/_scratch_lim.js fly out.json 102,57  the test pilot's circuit to a full stop (landing roll, sink, speed)
//   node tools/_scratch_lim.js cmp m.json a.json    prints the moved planes' numbers (comma list, last line LIST=)
'use strict';
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),[mode,out,arg]=process.argv.slice(2);
if(mode==='cmp'){const m=JSON.parse(fs.readFileSync(out)),a=JSON.parse(fs.readFileSync(arg)),L=[];
 for(const k in a){const x=m[k]||{},y=a[k],d=Object.keys(y).filter(q=>typeof y[q]==='number'?Math.abs(y[q]-(x[q]||0))>1e-6*Math.max(1,Math.abs(y[q])):JSON.stringify(y[q])!==JSON.stringify(x[q]));if(d.length){L.push(k);console.log(k,y.name,d.map(q=>q+' '+x[q]+' -> '+y[q]).join('; '))}}
 console.log('LIST='+L.join(','));process.exit(0)}
const C=require('./flight_core.js'),LB=require('./_load_build.js');for(const k of Object.keys(C))if(!(k in global))global[k]=C[k];
const P=JSON.parse(fs.readFileSync(path.join(R,'builds/lists/plane_lists.json'))).planes,O=JSON.parse(fs.readFileSync(path.join(R,'builds/lists/official_planes.json'))).rows,only=arg?arg.split(',').map(Number):null,res={};
const r=(v,n)=>typeof v==='number'&&isFinite(v)?+v.toFixed(n):v==null?null:String(v),save=()=>fs.writeFileSync(out,JSON.stringify(res,null,1));
for(const n of (only||O)){const p=P.find(q=>q.n===n);if(!p||!p.file)continue;const t0=Date.now();
 try{const spec=C.genMigrateSpec(LB.loadBuild(p.file).spec),def=C.buildGen(JSON.parse(JSON.stringify(spec)));
  if(mode==='static'){const s=C.genShakedown(def),S=def.spec;res[n]={name:p.name,mass:r(s.mass,2),cgX:r(s.cgX,4),margin:r(100*s.staticMargin,2),cBar:r(s.cBar,3),Vs:r(s.Vs,3),VsFlap:r(s.VsFlap,3),climb:r(s.climbRate,3),TORun:r(s.TORun,1),LD:r(s.LDbest||s.LD,2),VAppr:r(def.params.ap.VAppr,2),tailArm:r(S.fuse.tailArm,4),cabH:r(S.cab.h,4),noseGap:r(S.cab.noseGap,4),hX:r(S.tail.hX,4),flapLdg:r(def.params.flaps?(def.params.flaps.ldg==null?1:def.params.flaps.ldg):null,3),flapless:String(!!(def.params.gen||{}).landsFlapless),partFlap:String((def.params.gen||{}).landsPartialFlap),deAppr:r((def.params.gen||{}).deAppr,4),nodes:def.nodes.length,substeps:def.params.substeps,noseOver:String(s.noseOver),onWheels:String(s.onWheels)}}
  else{const W=C.makeWorld(),sim=C.makeSim(def,W);sim.reset(0);for(let i=0;i<600;i++)sim.step(1/60);const ap=C.makePilot(sim,def,W),T=900;let t=0,bad=false,up=0,ph=[],last=null;
   for(let s=0;s<T*60;s++){ap.update(1/60);sim.step(1/60);t=s/60;if(ap.phase!==last){ph.push(ap.phase+'@'+t.toFixed(0));last=ap.phase}if(sim.stats().bad){bad=true;break}up=Math.max(up,ap.dbg.agl||0);if(ap.phase==='STOPPED'&&ap.t>5)break}
   const q=ap.report,l=q.landing,D=sim.damage&&sim.damage();res[n]={name:p.name,outcome:bad?'diverged':q.outcome||'gave up',t:r(t,0),phase:ap.phase,topAgl:r(up,0),run:l?r(l.run,1):null,sink:l?r(l.sink,2):null,V:l?r(l.V,2):null,pastAim:l?r(l.pastAim,1):null,off:l?r(l.offCentre,1):null,broken:D&&D.br?D.br.length:null,says:(q.verdicts||[]).map(v=>v.code).join(',').slice(0,200),phases:ph.join(' ').slice(0,300)}}
 }catch(e){res[n]={name:p.name,threw:String(e&&e.message||e).slice(0,300)}}
 save();console.log(n,JSON.stringify(res[n]),((Date.now()-t0)/1000).toFixed(0)+' s')}
console.log('LIM DONE '+Object.keys(res).length);process.exit(0)
