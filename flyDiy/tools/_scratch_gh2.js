// SCRATCH, never for master (Pilot, 10 Dec 2026). CORE=<flight_core file> swaps the core.
{const p=require('path'),M=require('module'),o=M._resolveFilename;if(process.env.CORE)M._resolveFilename=function(r,...a){const f=o.call(this,r,...a);return f.split(p.sep).join('/').endsWith('/flyDiy/tools/flight_core.js')?p.resolve(process.env.CORE):f;};}
process.env.FLYDIY_STALE_OK='1';
// CORE=.. node -r ./swap.js gh2.js <tag> [HOME,w3] : the TILE's Beaver with the GAME's own start; a line every 2 s, every 0.1 s in the last 3 s before a propeller strike; what stands near it
process.env.FLYDIY_STALE_OK='1';const T=(__dirname+'/'),fs=require('fs');const C=require(T+'flight_core.js'),TR=require(T+'_tour_lib.js'),IN=require(T+'island_node.js');
const spec=JSON.parse(fs.readFileSync('tile_spec.json','utf8')),tag=process.argv[2],W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')});
for(const id of (process.argv[3]||'HOME,w3').split(',')){const A=W.aerodromes.find(x=>x.id===id),B=W.aerodromes.find(x=>x.id===(id==='w3'?'w15':'w3')),d=C.buildGen(JSON.parse(JSON.stringify(spec)));d.params=Object.assign({},d.params,{damage:true});if(!d.spec)d.spec=spec;
 const H=TR.gameHost(C,W,d,A,B,{});H.queueCmd({cmd:'start'});const buf=[];let ph='',mn=99,mnT=0,k=0,after=0;
 for(;k<300*60;k++){H.step();const s=H.sim,D=s.damage(),c=s.cgPos(),v=s.cgVel(),x=s.axes()[0],p=Math.asin(-x[1])*57.3,q=s.ctl;
  const L=(k/60).toFixed(2)+' '+(H.ap&&H.ap.phase)+' x '+c[0].toFixed(1)+' z '+c[2].toFixed(1)+' hdg '+(Math.atan2(-x[2],-x[0])*57.3).toFixed(0)+' v '+Math.hypot(v[0],v[2]).toFixed(2)+' pitch '+p.toFixed(1)+' thr '+q.thr.toFixed(2)+' de '+q.de.toFixed(2)+' dr '+q.dr.toFixed(2)+' br '+q.brake.toFixed(2)+' '+(q.brakeD||0).toFixed(2)+' tw '+(s.out.twState||[]).join('')+' '+(((s.out.twAng||[0])[0]||0)*57.3).toFixed(0)+' yields '+D.yields;
  if(p<mn){mn=p;mnT=k/60;}if(H.ap&&H.ap.phase!==ph){ph=H.ap.phase;console.log('  >',L);}else if(k%120===0)console.log('   ',L);
  if(k%6===0){buf.push(L);if(buf.length>30)buf.shift();}if(D.propStrike&&!after){after=k;console.log('*** PROPELLER STRIKE, the 3 s before it:');for(const b of buf)console.log('     ',b);}
  if((after&&k>after+120)||D.breaks||ph==='LIFTOFF'||(ph==='STOPPED'&&k>600))break;}
 const D=H.sim.damage();console.log(tag,id,'ENDS',(k/60).toFixed(1),ph,D.breaks?'BROKEN':D.propStrike?'PROPELLER STRIKE':'whole','| lowest nose',mn.toFixed(1),'deg at',mnT.toFixed(1),'s |',((H.ap&&H.ap.report&&H.ap.report.verdicts)||[]).map(v=>(+v.t).toFixed(0)+' '+v.code+': '+v.note).join(' | ').slice(0,900));}
