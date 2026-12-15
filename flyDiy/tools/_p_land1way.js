// which way each aeroplane would LAND each one-way strip (arriving from HOME, 1 kt from 131 and calm), both ways' scores and reasons
const fs=require('fs'),path=require('path'),T=__dirname+'/';process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
const src=fs.readFileSync(T+'flight_core.js','utf8'),k='ap.dirWhy = sc.why[sc.k];';if(src.split(k).length!==2)throw new Error('hook');
fs.writeFileSync(T+'_p_core.js',src.replace(k,k+' globalThis.__sc = { score: sc.score.slice(), why: sc.why.slice(), M: M.dir.map(D => D.u.slice()) };'));
const C=require(T+'_p_core.js'),IN=require(T+'island_node.js'),J=require(T+'_load_build.js');
for(const f of ['builds/cessna172r_2026-11-08.json','builds/cub_2026-09-20_corrected.json','builds/jodel_2026-09-20_corrected.json','builds/cessna_stol_2026-12-07.json','builds/candidates/pc6_drafting_2026-11-11.json']){
 if(!fs.existsSync(f)){console.log('no file',f);continue;}
 const def=C.buildGen(J.loadBuild(f).spec);
 for(const kts of [0,1]){const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')});W.setDay({wind:{kts,dirDeg:131,gust:0,refH:10,breeze:0}});
  const H=W.aerodromes.find(q=>q.id==='HOME'),sim=C.makeSim(def,W);sim.reset(0);C.placeAtLineup(sim,H,{x:H.x,z:H.z,hdg:H.hdg},W,def.refs);
  const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});
  for(const a of W.aerodromes.filter(q=>typeof q.landHdg==='number'&&q.id!=='HOME')){globalThis.__sc=null;ap.setRoute(H,a);try{ap.landWayFrom(a,H.x,H.z,"land");}catch(e){console.log(a.id,String(e).slice(0,120));continue;}
   const s=globalThis.__sc,L=[Math.cos(a.landHdg),Math.sin(a.landHdg)];if(!s){console.log(a.id,'no model');continue;}
   const n=s.M.findIndex(d=>d[0]*L[0]+d[1]*L[1]>0),o=1-n,ok=s.score[n]>=s.score[o];
   console.log(ok?'ok   ':'WRONG',f.split('/').pop().slice(0,12),kts+'kt',a.id,a.altiport?'altiport':'','| named',s.score[n].toFixed(0),'['+s.why[n]+'] | against',s.score[o].toFixed(0),'['+s.why[o]+']');}}}
