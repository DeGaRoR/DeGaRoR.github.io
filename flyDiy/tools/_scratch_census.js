// SCRATCH, never for master (Pilot, 10 Dec 2026). CORE=<flight_core file> swaps the core.
{const p=require('path'),M=require('module'),o=M._resolveFilename;if(process.env.CORE)M._resolveFilename=function(r,...a){const f=o.call(this,r,...a);return f.split(p.sep).join('/').endsWith('/flyDiy/tools/flight_core.js')?p.resolve(process.env.CORE):f;};}
// CORE=.. node -r ./swap.js census.js <tag> : what the planner decides (no flight), every land strip, 6 planes, 5 places x 2 facings, 3 winds -> C_<tag>.json
const T=__dirname+'/',fs=require('fs');const C=require(T+'flight_core.js'),IN=require(T+'island_node.js'),J=require(T+'_load_build.js');
const F={cub:'builds/cub_2026-09-20_corrected.json',jodel:'builds/jodel_2026-09-20_corrected.json',pc6:'builds/candidates/pc6_drafting_2026-11-11.json',stearman:'builds/candidates/stearman_2026-10.json',dc3:'builds/candidates/dc3_2026-10.json'};
const out={},W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')}),HOME=W.aerodromes.find(a=>a.id==='HOME'),w2=W.aerodromes.find(a=>a.id==='w2');
const codes=ap=>((ap.report&&ap.report.verdicts)||[]).map(v=>v.code).join(',');
for(const k of Object.keys(F)){const spec=k==='user'?C.genMigrateSpec(JSON.parse(fs.readFileSync('./spec.json','utf8'))):J.loadBuild(F[k]).spec,d=C.buildGen(spec),sim=C.makeSim(d,W);
 for(const [wn,w] of [['calm',{kts:0,dirDeg:0,gust:0,refH:10,breeze:0}],['250/8',{kts:8,dirDeg:250,gust:0,refH:10,breeze:0}],['070/8',{kts:8,dirDeg:70,gust:0,refH:10,breeze:0}]]){W.setDay({wind:w});
  for(const a of W.aerodromes.filter(a=>!a.water&&a.surface!==4)){const u=[Math.cos(a.hdg),Math.sin(a.hdg)];
   for(const s of [-0.45,-0.25,0,0.25,0.45])for(const f of [1,-1]){sim.reset(0);if(sim.stance)sim.stance();C.placeAtLineup(sim,a,{x:a.x+u[0]*s*a.len,z:a.z+u[1]*s*a.len,hdg:a.hdg+(f<0?Math.PI:0)},W,d.refs);sim.ctl.brake=1;for(let i=0;i<6;i++)sim.step(1/60);
    const ap=C.makePilot(sim,d,W,{style:'normal',profile:'expert'});const to=a.id==='HOME'?w2:HOME;ap.setRoute(a,to);ap.departFrom(a,to);for(let i=0;i<3;i++){ap.update(1/60);sim.step(1/60);}
    const t=ap.takeoffDir,g=ap.taxiTgt?((ap.taxiTgt[0]-a.x)*u[0]+(ap.taxiTgt[1]-a.z)*u[1]):ap.pivSpot?((ap.pivSpot.x-a.x)*u[0]+(ap.pivSpot.z-a.z)*u[1]):null;
    out[[k,wn,a.id,s,f].join('|')]={ph:ap.phase,w:t?(t[0]*u[0]+t[1]*u[1]>0?1:-1):0,turn:g==null?null:Math.round(g),path:ap.path?Math.round(ap.path.len||(ap.path.pts&&ap.path.pts.length)||1):0,c:codes(ap),o:(ap.report&&ap.report.outcome)||null};}}}
 console.log(process.argv[2],k,Object.keys(out).length);}
fs.writeFileSync('./C_'+process.argv[2]+'.json',JSON.stringify(out));
