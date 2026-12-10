// SCRATCH, never for master (Pilot, 10 Dec 2026). CORE=<flight_core file> swaps the core.
{const p=require('path'),M=require('module'),o=M._resolveFilename;if(process.env.CORE)M._resolveFilename=function(r,...a){const f=o.call(this,r,...a);return f.split(p.sep).join('/').endsWith('/flyDiy/tools/flight_core.js')?p.resolve(process.env.CORE):f;};}
process.env.FLYDIY_STALE_OK='1';
// CORE=<core> node -r ./swap.js turnfar.js <tag> : the user's Beaver in the census poses whose turn point moved, flown until it lifts off, rejects or 480 s. p8 = p9 without the roll's own need:
// where p8 lifts off too, p9's longer roll-out to the turn buys nothing. Same wind as the census (no gust, no breeze)
const T=(__dirname+'/'),fs=require('fs');const C=require(T+'flight_core.js'),IN=require(T+'island_node.js');
const D=180/Math.PI,wrap=a=>a-2*Math.PI*Math.round(a/2/Math.PI),nose=s=>{const[x]=s.axes();return Math.atan2(-x[2],-x[0]);};
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')}),HOME=W.aerodromes.find(a=>a.id==='HOME'),tag=process.argv[2];
const d=C.buildGen(process.env.JOINED?(()=>{require(T+"pilot_trace.js").loadPanel();const g=require(T+"_cage_design.js"),q=g.ARCHETYPES.find(x=>x.key==="beaver"),z=g.designBake(q.sel,q.over);return require(T+"_load_build.js").gameSpecFull({v:z.v,birth:1,spec:z}).spec;})():process.env.BUILD?require(T+'_load_build.js').loadBuild(process.env.BUILD).spec:C.genMigrateSpec(JSON.parse(fs.readFileSync('tile_spec.json','utf8')))),def=Object.assign({},d,{params:Object.assign({},d.params,{damage:true})});
for(const [kts,dir,id,s0,f,force] of process.env.CASES?JSON.parse(process.env.CASES):[[0,0,'w7',0,-1],[0,0,'w15',-0.25,-1],[0,0,'w2',-0.25,-1],[8,250,'w7',0,1],[8,250,'w15',0,-1],[8,70,'w15',0.25,1],[8,70,'w7',0,-1]]){
 W.setDay({wind:{kts,dirDeg:dir,gust:0,refH:10,breeze:0}});const a0=W.aerodromes.find(q=>q.id===id),a=force?Object.assign({},a0,{takeoffHdg:a0.hdg+(force<0?Math.PI:0)}):a0,u=[Math.cos(a.hdg),Math.sin(a.hdg)],s=C.makeSim(def,W);s.reset(0);if(s.stance)s.stance();
 C.placeAtLineup(s,a,{x:a.x+u[0]*s0*a.len,z:a.z+u[1]*s0*a.len,hdg:a.hdg+(f<0?Math.PI:0)},W,def.refs);if(s.setEngine&&s.eng)for(let i=0;i<s.eng.length;i++)s.setEngine(i,{key:'both',running:true});for(let i=0;i<120;i++){s.ctl.brake=1;s.step(1/60);}
 const ap=C.makePilot(s,def,W,{style:'normal',profile:'expert'});ap.setRoute(a,HOME);ap.departFrom(a,HOME);let lp=null,ph=[],t=0,roll=null,lift=null,w=1;
 const S=()=>{const c=s.cgPos();return(c[0]-a.x)*u[0]+(c[2]-a.z)*u[1];};
 for(;t<480*60;t++){ap.update(1/60);s.step(1/60);if(ap.phase!==lp){lp=ap.phase;ph.push((t/60).toFixed(0)+' '+lp);
   if(lp==='ROLL'&&!roll){w=Math.cos(nose(s)-a.hdg)>0?1:-1;roll={t:(t/60).toFixed(0),ahead:(a.len/2-w*S()).toFixed(0)};}
   if(lp==='LIFTOFF'){lift={t:(t/60).toFixed(0),left:(a.len/2-w*S()).toFixed(0)};break;}
   if(lp==='STOPPED'||lp==='ABORT')break;}
  if(s.damage&&s.damage().crashed)break;}
 const q=s.damage?s.damage():{};const L=ap._need||[];for(const v of (ap.report&&ap.report.verdicts)||[])console.log('   said',(v.t||0).toFixed?(+v.t||0).toFixed(1):v.t,v.code,String(v.note||v.text||'').slice(0,200));console.log('   the planner asked (last)',JSON.stringify(L[L.length-1]),'| ROLL least to spare',JSON.stringify(ap._rollMin),'checks',ap._rollN||0);
 console.log(tag,kts+'/'+dir,id,s0,f,'| first ROLL',roll?roll.t+' s, '+roll.ahead+' m ahead':'never','| LIFT',lift?lift.t+' s, '+lift.left+' m left':'NO','| end',lp,(t/60).toFixed(0),q.crashed?'CRASHED':'','breaks',q.breaks||0,'|',((ap.report&&ap.report.verdicts)||[]).map(v=>v.code).join(','),'|',ph.join(' > ').slice(0,220));}
