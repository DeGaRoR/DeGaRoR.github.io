// PROBE: TAXICLEAR 11c's own recipe (specOf + genMigrateSpec, the gate's solids), traced every second with the pivot's state. node _p_alti2.js <toolsdir> <label> [tMax]
const path=require('path'),fs=require('fs');process.env.FLYDIY_STALE_OK='1';const T=path.resolve(process.argv[2]),r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),L=r('_taxiclear_lib.js'),PT=r('pilot_trace.js'),LAB=process.argv[3],TM=+(process.argv[4]||150);
const WI=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI)),land=WI.aerodromes.filter(q=>!q.water&&q.kind!=='water');
L.intoWorld(C,WI,SH.filter(s=>land.some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);
const sp=PT.specOf(path.join(T,'..','builds','cub_2026-09-20_corrected.json')).spec,def=C.buildGen(C.genMigrateSpec?C.genMigrateSpec(sp):sp),tw=WI.aerodromes.find(q=>q.id==='tw_ski'),nv=WI.aerodromes.find(q=>q.id==='nv_strip');
const sim=L.placeAt(C,WI,def,{x:335.69,z:-7843.75,hdg:-1.05}),ap=C.makePilot(sim,def,WI,{style:'normal'});ap.departFrom(tw,nv);
const ux=Math.cos(tw.hdg),uz=Math.sin(tw.hdg),say=s=>console.log(LAB+' | '+s);let t=0,ph='',vn=0,air=false;
for(let k=0;k<60*TM&&!air;k++){ap.update(1/60);sim.step(1/60);t+=1/60;const cg=sim.cgPos(),v=sim.cgVel(),xa=sim.axes()[0],al=(cg[0]-tw.x)*ux+(cg[2]-tw.z)*uz,la=-(cg[0]-tw.x)*uz+(cg[2]-tw.z)*ux,c=sim.ctl;
 const V=ap.report.verdicts;for(;vn<V.length;vn++)say('t '+t.toFixed(1)+' SAID '+V[vn].code+': '+String(V[vn].note||'').slice(0,200));
 if(ap.phase!==ph||k%60===0){say('t '+t.toFixed(1)+' '+ap.phase+' along '+al.toFixed(1)+' across '+la.toFixed(1)+' nose '+((((Math.atan2(-xa[2],-xa[0])-tw.hdg)*57.3)+720)%360).toFixed(0)+' V '+Math.hypot(v[0],v[2]).toFixed(2)+' thr '+(c.thr||0).toFixed(2)+' dr '+(c.dr||0).toFixed(2)+' de '+(c.de||0).toFixed(2)+' brake '+(+c.brake||0).toFixed(2)+' D '+(+c.brakeD||0).toFixed(2));ph=ap.phase;}

 if(k===60*13||k===60*18||k===60*21||k===60*30){const H=(x,z)=>WI.terrainH(x,z),p=sim.p,n=p.length/3,nx=-xa[0],nz=-xa[2],nl=Math.hypot(nx,nz),fx=nx/nl,fz=nz/nl;
  say('  >> WHAT HOLDS IT at t '+t.toFixed(0)+' cg '+cg.map(q=>q.toFixed(2)).join(' ')+' thrust '+JSON.stringify(sim.out&&{T:sim.out.T,thrust:sim.out.thrust,rpm:sim.out.rpm,onG:sim.out.onG,tw:sim.out.twState,crr:sim.out.crr}));
  say('  ground along the nose, m from the CG: '+[-8,-6,-4,-2,0,1,2,3,4,6,8,12,16].map(d=>d+':'+(H(cg[0]+fx*d,cg[2]+fz*d)-H(cg[0],cg[2])).toFixed(2)).join(' '));
  for(const sd of [-1.2,1.2])say('  ... '+sd+' m to the side: '+[-2,-1,-.5,0,.5,1,1.5,2,3].map(d=>d+':'+(H(cg[0]+fx*d-fz*sd,cg[2]+fz*d+fx*sd)-H(cg[0],cg[2])).toFixed(2)).join(' '));
  try{say('  nodes inside an obstacle: '+JSON.stringify(L.nodesInside(C,WI,sim)).slice(0,400));}catch(e){say('  nodesInside threw '+e.message);}
  const nr=SH.map(q=>({d:Math.hypot(q.x-cg[0],q.z-cg[2])-(q.r||0),q})).filter(o=>o.d<9).sort((a,b)=>a.d-b.d).slice(0,12);
  for(const o of nr)say('  near '+o.d.toFixed(1)+' m '+(o.q.tag||'')+' '+JSON.stringify({x:+o.q.x.toFixed(2),z:+o.q.z.toFixed(2),r:o.q.r,box:o.q.box,disc:o.q.disc,top:o.q.top,raw:!!o.q.raw,name:o.q.name||o.q.kind||o.q.id})+' bearing off the nose '+((((Math.atan2(o.q.z-cg[2],o.q.x-cg[0])-Math.atan2(fz,fx))*57.3)+540)%360-180).toFixed(0));
  const lo=[];for(let i=0;i<n;i++){const h=p[3*i+1]-H(p[3*i],p[3*i+2]);if(h<0.12)lo.push(i+':'+h.toFixed(3)+'@'+((p[3*i]-cg[0])*fx+(p[3*i+2]-cg[2])*fz).toFixed(1)+','+(-(p[3*i]-cg[0])*fz+(p[3*i+2]-cg[2])*fx).toFixed(1));}say('  low nodes (height@ahead,side): '+lo.slice(0,30).join(' '));
  const ks=Object.keys(sim.out||{});if(k===60*13)say('  sim.out keys '+ks.join(' ').slice(0,600));}
 air=cg[1]-WI.terrainH(cg[0],cg[2])>30;const D=sim.damage?sim.damage():{};if(D.over||D.crashed){say('BROKEN');break;}}
say('END '+(air?'AIRBORNE':'NOT airborne')+' at '+t.toFixed(0)+' s');
