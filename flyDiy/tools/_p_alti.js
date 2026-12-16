// PROBE: TAXICLEAR 11c's Cub from the altiport apron, every 3 s. node _p_alti.js <toolsdir> <label> [tMax]
const path=require('path'),fs=require('fs');process.env.FLYDIY_STALE_OK='1';const T=path.resolve(process.argv[2]),r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),L=r('_taxiclear_lib.js'),J=r('_load_build.js'),LAB=process.argv[3],TM=+(process.argv[4]||300);
const WI=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
if(process.env.SOLIDS!=='0'){const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI)),land=WI.aerodromes.filter(q=>!q.water&&q.kind!=='water');L.intoWorld(C,WI,SH.filter(s=>land.some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);}
const def=C.buildGen(J.loadBuild(path.join(T,'..','builds','cub_2026-09-20_corrected.json')).spec),tw=WI.aerodromes.find(q=>q.id==='tw_ski'),nv=WI.aerodromes.find(q=>q.id==='nv_strip');
const sim=L.placeAt(C,WI,def,{x:335.69,z:-7843.75,hdg:-1.05}),ap=C.makePilot(sim,def,WI,{style:'normal'});ap.departFrom(tw,nv);
const ux=Math.cos(tw.hdg),uz=Math.sin(tw.hdg),say=s=>console.log(LAB+' | '+s);let t=0,ph='',vn=0,air=false;say('tw_ski len '+tw.len+' wid '+tw.wid+' hdg '+(tw.hdg*57.3).toFixed(0));
for(let k=0;k<60*TM&&!air;k++){ap.update(1/60);sim.step(1/60);t+=1/60;const cg=sim.cgPos(),v=sim.cgVel(),xa=sim.axes()[0],al=(cg[0]-tw.x)*ux+(cg[2]-tw.z)*uz,la=-(cg[0]-tw.x)*uz+(cg[2]-tw.z)*ux,c=sim.ctl;
 const V=ap.report.verdicts;for(;vn<V.length;vn++)say('t '+t.toFixed(1)+' SAID '+V[vn].code+': '+String(V[vn].note||'').slice(0,200));
 if(ap.phase!==ph||k%180===0){say('t '+t.toFixed(1)+' '+ap.phase+' along '+al.toFixed(1)+' across '+la.toFixed(1)+' nose '+((Math.atan2(-xa[2],-xa[0])-tw.hdg)*57.3).toFixed(0)+' V '+Math.hypot(v[0],v[2]).toFixed(2)+' thr '+(c.thr||0).toFixed(2)+' dr '+(c.dr||0).toFixed(2)+' brake '+[c.brake,c.brakeL,c.brakeR].map(x=>x==null?'-':(+x).toFixed(2)).join('/')+' ground '+WI.terrainH(cg[0],cg[2]).toFixed(2)+(ap.pivAt?' pivAt':'')+(ap.path?' path':''));ph=ap.phase;}
 air=cg[1]-WI.terrainH(cg[0],cg[2])>30;const D=sim.damage?sim.damage():{};if(D.over||D.crashed){say('BROKEN '+JSON.stringify(D.firstBreak));break;}}
say('END '+(air?'AIRBORNE':'NOT airborne')+' at '+t.toFixed(0)+' s');
