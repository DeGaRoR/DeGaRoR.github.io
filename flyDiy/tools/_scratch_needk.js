// SCRATCH, never for master (Pilot, 13 Dec 2026): NEED-K's set for the cloud. CORE=<flight_core file> swaps the core.
// node _scratch_needk.js <tag> [planes,..] : each plane at each pose flown until it lifts off, rejects, crashes or 480 s; one JSON line a flight
// (the first ROLL, the distance rolled to Vr, LIFT, the planner's run to Vr where the core records it, planned/measured, verdicts)
{const p=require('path'),M=require('module'),o=M._resolveFilename;if(process.env.CORE)M._resolveFilename=function(r,...a){const f=o.call(this,r,...a);return f.split(p.sep).join('/').endsWith('/flyDiy/tools/flight_core.js')?p.resolve(process.env.CORE):f;};}
process.env.FLYDIY_STALE_OK='1';
const T=__dirname+'/',fs=require('fs');const C=require(T+'flight_core.js'),IN=require(T+'island_node.js'),LB=require(T+'_load_build.js');
const nose=s=>{const[x]=s.axes();return Math.atan2(-x[2],-x[0]);};
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')}),HOME=W.aerodromes.find(a=>a.id==='HOME'),tag=process.argv[2];
const FILES={beaver_tile:'TILE',beaver_joined:'JOINED',cub:'builds/cub_2026-09-20_corrected.json',jodel:'builds/jodel_2026-09-20_corrected.json',pc6:'builds/candidates/pc6_drafting_2026-11-11.json',stearman:'builds/candidates/stearman_2026-10.json',dc3:'builds/candidates/dc3_2026-10.json'};
const specOf=k=>{const f=FILES[k.replace(/_mtow$/,'')];if(f==='TILE')return JSON.parse(fs.readFileSync(T+'tile_spec.json','utf8'));
 if(f==='JOINED'){require(T+'pilot_trace.js').loadPanel();const g=require(T+'_cage_design.js'),q=g.ARCHETYPES.find(x=>x.key==='beaver'),z=g.designBake(q.sel,q.over);return require(T+'_load_build.js').gameSpecFull({v:z.v,birth:1,spec:z}).spec;}
 return LB.loadBuild(f).spec;};
// MAX WEIGHT AS THE GAME LOADS IT (A0, 13 Dec; the MTOW is the card's designGross, the sheet's "max weight"): the seats filled, the baggage to its 60 kg, the bay's freight - the spec's own rows, never the structure's mass - up to the sheet's MTOW; the mass reached printed
const mtowDef=spec=>{const d=C.buildGen(spec),M=x=>x.nodes.reduce((a,n)=>a+n.m,0),m0=M(d),mt=d.parts&&+d.parts.designGross>0?+d.parts.designGross:null;if(!mt){console.error('no designGross on the card');return d;}
 const S2=JSON.parse(JSON.stringify(spec)),occ=Array(40).fill(1);S2.cabin=Object.assign({},S2.cabin,{pax:99,baggage:60,occupied:occ});const bay=!!(S2.cargo&&S2.cargo.len>0);if(bay)S2.cargo=Object.assign({},S2.cargo,{kg:Math.min(400,Math.max(0,mt-m0))});
 let d2=C.buildGen(S2),m2=M(d2),k=39;
 // over the MTOW: the freight comes off first, then the baggage, then a passenger at a time from the back (the 400 kg bay clamp is the spec's own, 60_gen_spec)
 for(let it=0;it<60&&m2>mt+0.5;it++){const over=m2-mt;if(bay&&S2.cargo.kg>0)S2.cargo.kg=Math.max(0,S2.cargo.kg-over);else if(S2.cabin.baggage>0)S2.cabin.baggage=Math.max(0,S2.cabin.baggage-over);else{while(k>0&&!occ[k])k--;if(k<=0)break;occ[k]=0;S2.cabin.pax=Math.max(0,S2.cabin.pax-0);} d2=C.buildGen(S2);m2=M(d2);}
 console.error('MTOW load: empty '+m0.toFixed(0)+' kg, loaded '+m2.toFixed(0)+' kg, MTOW '+mt.toFixed(0)+' (seats filled '+occ.slice(0,k+1).filter(Boolean).length+'/40 asked, baggage '+(+S2.cabin.baggage).toFixed(0)+', freight '+(bay?(+S2.cargo.kg).toFixed(0):'no bay')+')');return d2;};
const planes=(process.argv[3]||Object.keys(FILES).join(',')).split(',');
// [kts, dirDeg, field, s0 (fraction of the length from the centre), facing (+1 along hdg, -1 against), force take-off (+1 along, -1 against, 0 the site's)]
const CASES=process.env.CASES?JSON.parse(process.env.CASES):[
 [8,70,'w15',-0.25,-1,-1],[8,250,'w15',0,-1,0],[0,0,'w15',-0.25,-1,0],[0,0,'w15',0.25,1,0],[8,250,'w15',0.25,1,0],
 [0,0,'w12',0,1,0],[0,0,'w12',0,-1,0],[8,250,'w12',0,1,0],
 [0,0,'w13',0,1,0],[0,0,'w13',0,-1,0],
 [0,0,'w3',0.2,1,1],[0,0,'w1',0.2,1,0],[0,0,'w1',0.2,-1,0],
 [8,250,'w2',-0.25,-1,0]];
const only=process.env.ONLY?new RegExp(process.env.ONLY):null;
for(const pk of planes){
 const d0=(/_mtow$/.test(pk)?mtowDef:C.buildGen)(specOf(pk)),def=Object.assign({},d0,{params:Object.assign({},d0.params,{damage:true})}),A=def.params.ap;if(process.env.TWREF)A.taxiTWref=+process.env.TWREF;{const PR=def.params.prop||null;let M=0;for(const nd of def.nodes)M+=nd.m;console.error(pk,"mass",M.toFixed(0),"twRef",A.taxiTWref);}
 for(const [kts,dir,id,s0,f,force] of CASES){
  if(only&&!only.test(pk+':'+id))continue;
  if(/^dc3/.test(pk)&&!/^(w15|w2)$/.test(id))continue;   // (the DC-3 is not a 300 m strip aeroplane: Plateau and 02/20 only)
  W.setDay({wind:{kts,dirDeg:dir,gust:0,refH:10,breeze:0}});const a0=W.aerodromes.find(q=>q.id===id),a=force?Object.assign({},a0,{takeoffHdg:a0.hdg+(force<0?Math.PI:0)}):a0,u=[Math.cos(a.hdg),Math.sin(a.hdg)];
  const s=C.makeSim(def,W);s.reset(0);if(s.stance)s.stance();
  C.placeAtLineup(s,a,{x:a.x+u[0]*s0*a.len,z:a.z+u[1]*s0*a.len,hdg:a.hdg+(f<0?Math.PI:0)},W,def.refs);if(s.setEngine&&s.eng)for(let i=0;i<s.eng.length;i++)s.setEngine(i,{key:'both',running:true});for(let i=0;i<120;i++){s.ctl.brake=1;s.step(1/60);}
  const ap=C.makePilot(s,def,W,{style:'normal',profile:'expert'});ap._needK=[];ap.setRoute(a,HOME);ap.departFrom(a,HOME);let lp=null,ph=[],t=0,roll=null,lift=null,w=1,toVr=null,p0=null;
  const S=()=>{const c=s.cgPos();return(c[0]-a.x)*u[0]+(c[2]-a.z)*u[1];};
  for(;t<480*60;t++){ap.update(1/60);s.step(1/60);
   if(ap.phase!==lp){lp=ap.phase;ph.push((t/60).toFixed(0)+' '+lp);
    if(lp==='ROLL'&&!roll){w=Math.cos(nose(s)-a.hdg)>0?1:-1;p0=S();roll={t:(t/60).toFixed(0),ahead:Math.round(a.len/2-w*S())};}
    if(lp==='LIFTOFF'){lift={t:(t/60).toFixed(0),left:Math.round(a.len/2-w*S())};break;}
    if(lp==='STOPPED'||lp==='ABORT')break;}
   if(roll&&toVr===null&&s.out&&s.out.V>=(A.VRot||18))toVr=Math.round(Math.abs(S()-p0));
   if(s.damage&&s.damage().crashed)break;}
  const q=s.damage?s.damage():{},L=ap._needK,last=L.length?L[L.length-1]:null;
  const gs=(A.VRot||18)+((s.out&&s.out.windX)||0)*0+0;
  const planned=last?last.run:null;
  const vs=((ap.report&&ap.report.verdicts)||[]);
  console.log(JSON.stringify({tag,plane:pk,case:[kts,dir,id,s0,f,force].join('/'),mass:Math.round(s.totalM),roll:roll,toVr,lift,end:lp,t:+(t/60).toFixed(0),crashed:!!q.crashed,breaks:q.breaks||0,fb:q.firstBreak?[q.firstBreak.beam,q.firstBreak.cls,q.firstBreak.seam,q.firstBreak.how,+(+q.firstBreak.t).toFixed(1)]:null,brk:(q.broken||[]).slice(0,8).map(b=>b&&b.cls?b.cls+(b.beam!=null?b.beam:""):b),planned,margin:planned&&toVr?+(planned/toVr).toFixed(2):null,need:last,needN:L.length,verdicts:vs.map(v=>v.code).join(','),rej:vs.filter(v=>/reject|declin|weak/.test(v.code)).map(v=>String(v.note||v.text||'').slice(0,140)),ph:ph.join(' > ').slice(0,200)}));
 }}
