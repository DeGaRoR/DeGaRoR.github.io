// SCRATCH, never for master (Pilot, 10 Dec 2026). CORE=<flight_core file> swaps the core.
{const p=require('path'),M=require('module'),o=M._resolveFilename;if(process.env.CORE)M._resolveFilename=function(r,...a){const f=o.call(this,r,...a);return f.split(p.sep).join('/').endsWith('/flyDiy/tools/flight_core.js')?p.resolve(process.env.CORE):f;};}
// CORE=<core> node -r ./swap.js short.js <tag> <plane...> : the three shortest strips each plane accepts, from where a landing stops
// (on the centreline, 3/4 along, facing on), both landing directions, the pilot's own take-off direction. Prints one line a case, writes S_<tag>_<plane>.json
const T=__dirname+'/',fs=require('fs');const C=require(T+'flight_core.js'),IN=require(T+'island_node.js'),J=require(T+'_load_build.js');
const F={cub:'builds/cub_2026-09-20_corrected.json',jodel:'builds/jodel_2026-09-20_corrected.json',pc6:'builds/candidates/pc6_drafting_2026-11-11.json'};
const D=180/Math.PI,wrap=a=>a-2*Math.PI*Math.round(a/2/Math.PI),nose=s=>{const[x]=s.axes();return Math.atan2(-x[2],-x[0]);};
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')});W.setDay&&W.setDay({wind:{kts:+(process.env.KTS||8),dirDeg:+(process.env.DIR||250),gust:0.15,refH:10,breeze:1}});
const HOME=W.aerodromes.find(a=>a.id==='HOME'),codes=ap=>((ap.report&&ap.report.verdicts)||[]).map(v=>v.code);
const stand=(def,a,x,z,h)=>{const s=C.makeSim(def,W);s.reset(0);if(s.stance)s.stance();C.placeAtLineup(s,a,{x,z,hdg:h},W,def.refs);if(s.setEngine&&s.eng)for(let i=0;i<s.eng.length;i++)s.setEngine(i,{key:'both',running:true});for(let i=0;i<120;i++){s.ctl.brake=1;s.step(1/60);}return s;};
const tag=process.argv[2];for(const k of process.argv.slice(3)){const spec=k==='user'?C.genMigrateSpec(JSON.parse(fs.readFileSync('./spec.json','utf8'))):J.loadBuild(F[k]).spec;const d=C.buildGen(spec),def=Object.assign({},d,{params:Object.assign({},d.params,{damage:true})});
 const L=W.aerodromes.filter(a=>!a.water&&a.surface!==4).sort((p,q)=>p.len-q.len),acc=[],no=[];
 for(const a of L){if(acc.length===3)break;const s=stand(def,HOME,HOME.x,HOME.z,HOME.hdg),ap=C.makePilot(s,def,W,{style:'normal',profile:'expert'});ap.setRoute(HOME,a);ap.departFrom(HOME,a);const q=codes(ap).filter(c=>/too-short|wrong-surface/.test(c));if(q.length||ap.phase==='STOPPED')no.push(a.id+':'+(q.join('/')||ap.phase));else acc.push(a);}
 console.log(tag,k,'TORun',d.params.ap.TORun,'accepts',acc.map(a=>a.id+' '+a.len.toFixed(0)).join(', '),'| refuses',no.join(' '));const out=[];
 for(const a0 of acc.filter(a=>!process.env.STRIPS||process.env.STRIPS.split(",").includes(a.id)))for(const dir of (process.env.WAYS||"1,-1").split(",").map(Number)){const a=Object.assign({},a0),u=[Math.cos(a.hdg),Math.sin(a.hdg)],s0=dir*a.len/4;const sim=stand(def,a,a.x+u[0]*s0,a.z+u[1]*s0,a.hdg+(dir<0?Math.PI:0));const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});ap.setRoute(a,HOME);ap.departFrom(a,HOME);
  const r={k,id:a.id,len:+a.len.toFixed(0),dir,track:[]};let lp=null,ph=[],t=0,done=0,tw=0,y0=null;const S=()=>{const c=sim.cgPos();return[(c[0]-a.x)*u[0]+(c[2]-a.z)*u[1],-(c[0]-a.x)*u[1]+(c[2]-a.z)*u[0],c[1]];};
  for(;t<300*60;t++){ap.update(1/60);sim.step(1/60);const[s,x,y]=S();if(ap.phase!==lp){lp=ap.phase;ph.push((t/60).toFixed(0)+' '+lp);}if(t%6===0)r.track.push([+(t/60).toFixed(1),+s.toFixed(1),+x.toFixed(2),+(nose(sim)*D).toFixed(1),lp]);
   if(lp==='ROLL'&&!r.roll){const w=Math.cos(nose(sim)-a.hdg)>0?1:-1;r.w=w;r.roll={t:+(t/60).toFixed(1),ahead:+(a.len/2-w*s).toFixed(1),off:+x.toFixed(2),deg:+(wrap(nose(sim)-a.hdg-(w<0?Math.PI:0))*D).toFixed(1)};y0=y-W.terrainH(sim.cgPos()[0],sim.cgPos()[2]);
     // the strip used since the nose last came within 12 deg of the take-off heading for the first time after the turn
     const i=r.track.findIndex(q=>0),h=a.hdg+(w<0?Math.PI:0);let j=r.track.length-1;while(j>0&&Math.abs(wrap(r.track[j][3]/D-h))<1.2)j--;r.used=+(w*(s-r.track[j][1])).toFixed(1);}
   if(r.roll&&!r.lift&&lp==='LIFTOFF'){r.lift={t:+(t/60).toFixed(1),left:+(a.len/2-r.w*s).toFixed(1),run:+((a.len/2-r.w*s)*-1+r.roll.ahead).toFixed(1)};}
   if(r.lift&&r.w*s>a.len/2&&r.over==null){const c=sim.cgPos();r.over=+(y-W.terrainH(c[0],c[2])-y0).toFixed(1);r.vEnd=+Math.hypot(sim.cgVel()[0],sim.cgVel()[2]).toFixed(1);}
   if(r.over!=null||lp==='STOPPED'||(r.roll&&lp==='ABORT')||(sim.damage&&sim.damage().crashed))break;}
  const q=sim.damage?sim.damage():{};r.end=lp;r.t=+(t/60).toFixed(1);r.crashed=!!q.crashed;r.breaks=q.breaks||0;r.codes=codes(ap);r.ph=ph.join(' > ');out.push(r);
  console.log(tag,k,a.id,r.len+' m','landed',dir>0?'+':'-','| ROLL',r.roll?`${r.roll.t} s off ${r.roll.off} m ${r.roll.deg} deg, ahead ${r.roll.ahead} m, used ${r.used} m`:'never','| LIFT',r.lift?`${r.lift.run} m, left ${r.lift.left} m`:'-','| over the end',r.over,'m above the ground, dir',r.w,'at',r.vEnd,'m/s | end',r.end,r.t,r.crashed?'CRASHED':'',r.breaks?'breaks '+r.breaks:'','|',r.codes.join(','),'|',r.ph.slice(0,160));}
 fs.writeFileSync(`./S3_${tag}_${k}_${process.env.KTS||8}_${process.env.DIR||250}_${process.env.STRIPS||"all"}.json`,JSON.stringify(out));}
