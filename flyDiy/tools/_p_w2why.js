// node w2why.js : the C172 at w2 (TOUR's day, 1 kt from 131): the take-off way chosen from a stop facing each way, and the landing way scored
const W0=require('path').join(__dirname,'..')+'/';process.chdir(W0);const T=W0+'tools/',fs=require('fs');
const C=require(T+'flight_core.js'),IN=require(T+'island_node.js'),J=require(T+'_load_build.js');
for(const f of ['builds/cessna172r_2026-11-08.json','builds/cub_2026-09-20_corrected.json'])for(const kts of [1,8])for(const way of ['landHdg','takeoffHdg'])for(const back of [667,1091]){
 const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')});
 W.setDay({wind:{kts,dirDeg:kts===1?131:250,gust:0,refH:10,breeze:0}});
 const a=W.aerodromes.find(q=>q.id==='w2'),b=W.aerodromes.find(q=>q.id==='HOME'),h=a[way],u=[Math.cos(h),Math.sin(h)],s=-a.len/2+back;
 const def=C.buildGen(J.loadBuild(f).spec),sim=C.makeSim(def,W);sim.reset(0);if(sim.stance)sim.stance();
 C.placeAtLineup(sim,a,{x:a.x+u[0]*s,z:a.z+u[1]*s,hdg:h},W,def.refs);
 const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});ap.setRoute(a,b);ap.departFrom(a,b);ap.update(1/60);
 const td=ap.takeoffDir,t=[Math.cos(a.takeoffHdg),Math.sin(a.takeoffHdg)];
 console.log(f.split('/').pop().slice(0,12),kts+'kt','stopped facing',way,back+' m behind','| take-off dot(named way)',td?(td[0]*t[0]+td[1]*t[1]).toFixed(2):'-','phase',ap.phase,'why',ap.dirWhy);}
const a=C&&1;
