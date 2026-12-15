// PROBE ONLY: node _p_w11.js <toolsdir> <card key> <strip id>: HOME > strip with the game's pilot; every second from 60 s before the end, and what broke it.
const path=require('path'),fs=require('fs');const T=path.resolve(process.argv[2]),r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),L=r('_taxiclear_lib.js'),J=r('_load_build.js');
const CARD={c172:'cessna172r_2026-11-08.json',cub:'cub_2026-09-20_corrected.json',jodel:'jodel_2026-09-20_corrected.json',stol:'cessna_stol_2026-12-07.json'}[process.argv[3]];
const WI=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI)),IX=L.index(SH),land=WI.aerodromes.filter(q=>!q.water&&q.kind!=='water');
if(process.env.SOLIDS!=='0')L.intoWorld(C,WI,SH.filter(s=>land.some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);
if(WI.setDay)WI.setDay({wind:{kts:0,dirDeg:0,gust:0,refH:10,breeze:0}});
const def=C.buildGen(J.loadBuild(path.join(T,'..','builds',CARD)).spec),H=WI.aerodromes.find(q=>q.id==='HOME'),a=WI.aerodromes.find(q=>q.id===process.argv[4]),s=C.siteOf('HOME');
const sim=C.makeSim(def,WI);sim.reset(0);if(sim.stance)sim.stance();C.placeAtStand(sim,H,s.stand);for(let i=0;i<600;i++)sim.step(1/60);
const ap=C.makePilot(sim,def,WI,{style:'normal',profile:'expert'});ap.setRoute(H,a);ap.departFrom(H,a,s);
const R=C.siteRunway(a),B=[];let t=0,why='time',ph='';const said=new Set();
console.log('strip '+a.id+' '+(a.name||'')+' len '+R.len.toFixed(0)+' half '+R.half.toFixed(1)+' y '+(a.y??a.h??0)+' oneWay '+JSON.stringify(a.oneWay||a.land||a.landing||null));
for(;t<1500;t+=1/60){ap.update(1/60);sim.step(1/60);const cg=sim.cgPos(),v=sim.cgVel(),D=sim.damage?sim.damage():{};
 if(ap.phase!==ph){ph=ap.phase;console.log('PHASE '+ph+' t '+t.toFixed(0)+' agl '+(cg[1]-WI.terrainH(cg[0],cg[2])).toFixed(0));}
 for(const e of (ap.report&&(ap.report.events||ap.report.said)||[])){const k=JSON.stringify(e).slice(0,170);if(!said.has(k)){said.add(k);console.log('SAID '+k);}}
 if(Math.round(t*60)%60===0){const n=IX.nearest(cg[0],cg[2],40),al=(cg[0]-R.end0.x)*R.dx+(cg[2]-R.end0.z)*R.dz,ac=(cg[0]-R.cx)*R.nx+(cg[2]-R.cz)*R.nz;
  B.push('t '+t.toFixed(0)+' '+ap.phase+' along '+al.toFixed(0)+' across '+ac.toFixed(0)+' y '+cg[1].toFixed(1)+' ground '+WI.terrainH(cg[0],cg[2]).toFixed(1)+' V '+Math.hypot(...v).toFixed(1)+' vs '+v[1].toFixed(1)+' thr '+(sim.ctl.thr||0).toFixed(2)+' near '+(n?(n.s.tag||'')+' '+n.s.id+' '+n.d.toFixed(1)+' m top '+(n.s.top||0):'-'));if(B.length>75)B.shift();}
 if(D.over||D.crashed){why='BROKEN '+JSON.stringify({over:D.over,crashed:D.crashed,firstBreak:D.firstBreak,firstYield:D.firstYield,n:(D.broken||[]).length,hit:D.hit||D.obstacle||D.cause||null});break;}
 if((ap.phase==='STOPPED'&&t>60)||ap.phase==='ABORT'){why=ap.phase;break;}}
console.log(B.join('\n'));console.log('END '+process.argv[3]+' '+a.id+' '+why+' at '+t.toFixed(1)+' s; outcome '+JSON.stringify(ap.report.outcome||null)+' landing '+JSON.stringify(ap.report.landing||null).slice(0,200));
