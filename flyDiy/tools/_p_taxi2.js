// PROBE ONLY. node _p_taxi.js <card file> <from> <to> <kt/deg> : parked at the stand, flown by the pilot only until it lifts off, gives up or 900 s pass.
// What it says, each phase with its place on the strip, and when the propeller strikes
const path=require('path'),fs=require('fs');const T=__dirname,r=f=>require(path.join(T,f));const C=r('flight_core.js'),IN=r('island_node.js'),J=r('_load_build.js'),L=r('_taxiclear_lib.js');
const [card,fr,to,wd]=process.argv.slice(2),[kt,dg]=wd.split('/').map(Number);
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const day=(k,d)=>W.setDay&&W.setDay({wind:{kts:k,dirDeg:d,gust:0,refH:10,breeze:0}});day(0,0);const by=id=>W.aerodromes.find(q=>q.id===id),H=by(fr),a=by(to);
const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(W)).concat(L.registryObstacles(W));L.intoWorld(C,W,SH.filter(s=>Math.hypot(s.x-H.x,s.z-H.z)-(s.r||0)<700+H.len/2),0,0,Infinity);
const def=C.buildGen(J.loadBuild(path.join(T,'..','builds',card)).spec),sim=C.makeSim(def,W);sim.reset(0);if(sim.stance)sim.stance();const s=C.siteOf(H.id);if(s&&s.stand)C.placeAtStand(sim,H,s.stand);for(let i=0;i<600;i++)sim.step(1/60);
const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});ap.setRoute(H,a);day(kt,dg);ap.departFrom(H,a,s);const R=C.siteRunway(H);console.log('TAXI '+card+' '+fr+' > '+to+' '+wd+' strip '+H.len+' x '+H.wid);
const TMAX=+(process.env.TMAX||900);let lo=99,ac0=0;let ph='',nv=0,strike=false,t=0,why=TMAX+' s';for(;t<TMAX;t+=1/60){ap.update(1/60);sim.step(1/60);const c=sim.cgPos(),v=sim.cgVel(),D=sim.damage?sim.damage():{},al=(c[0]-R.end0.x)*R.dx+(c[2]-R.end0.z)*R.dz,ac=(c[0]-R.cx)*R.nx+(c[2]-R.cz)*R.nz,n=ap.dbg||{};lo=Math.min(lo,(n.th||0)*57.3);ac0=ac;
 const pl=' along '+al.toFixed(1)+' across '+ac.toFixed(1)+' speed '+Math.hypot(v[0],v[2]).toFixed(2)+' hdg-off '+((n.e||0)*57.3).toFixed(0)+' pitch '+((n.th||0)*57.3).toFixed(1)+' thr '+(sim.ctl.thr||0).toFixed(2)+' dr '+(sim.ctl.dr||0).toFixed(2)+' br '+JSON.stringify([sim.ctl.brake,sim.ctl.brL,sim.ctl.brR].map(x=>x==null?null:+(+x).toFixed(2)))+' de '+(sim.ctl.de||0).toFixed(2);
 if(ap.phase!==ph){ph=ap.phase;console.log('PHASE '+ph+' t '+t.toFixed(0)+pl);}
 const V=ap.report.verdicts||[];for(;nv<V.length;nv++)console.log('SAID t '+t.toFixed(0)+' '+V[nv].code+': '+String(V[nv].note).slice(0,200));nv=Math.min(nv,V.length);
 if(D.propStrike&&!strike){strike=true;console.log('PROP STRIKE t '+t.toFixed(1)+' '+ph+pl);}
 if((ph==='LINEUP')&&Math.round(t*60)%120===0&&t<420)console.log('  t '+t.toFixed(0)+pl);
 if(ph==='LIFTOFF'||ph==='CLIMB'){why='LIFTED OFF';break;}if(ph==='STOPPED'&&t>60){why='GAVE UP';break;}if(D.crashed||D.over){why='BROKEN';break;}}
console.log('RESULT '+card+' '+fr+' > '+to+' '+wd+': '+why+' t '+t.toFixed(0)+' prop strike '+strike+' lowest pitch '+lo.toFixed(1)+' across '+ac0.toFixed(1)+' broken '+(((sim.damage&&sim.damage())||{}).breaks??'?'));
