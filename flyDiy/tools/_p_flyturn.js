// FLOWN: node _p_flyturn.js <toolsdir> <legs|poses> <card key> <strip ids csv>. legs: HOME > strip > HOME (strip = HOME: a circuit, then leave for w3); poses: TAXICLEAR 11a's poses,
// flown from the stop. Every node of the airframe, on the ground until the take-off roll: its least distance to a solid (the census's footprints, only those not under the wing
// by height), and how far INSIDE the strip's usable end it stayed (minus = past it); the CG's nearest point to that end; where the turn began.
const path=require('path'),fs=require('fs');const T=path.resolve(process.argv[2]),r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),L=r('_taxiclear_lib.js'),J=r('_load_build.js');
const CARD={c172:'cessna172r_2026-11-08.json',cub:'cub_2026-09-20_corrected.json',jodel:'jodel_2026-09-20_corrected.json',stol:'cessna_stol_2026-12-07.json',pc6:'candidates/pc6_drafting_2026-11-11.json'}[process.argv[4]];
const WI=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI)),IX=L.index(SH),land=WI.aerodromes.filter(q=>!q.water&&q.kind!=='water');
L.intoWorld(C,WI,SH.filter(s=>land.some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);
if(WI.setDay)WI.setDay({wind:{kts:0,dirDeg:0,gust:0,refH:10,breeze:0}});
const def=C.buildGen(J.loadBuild(path.join(T,'..','builds',CARD)).spec),G={DEPART:1,TAXI:1,LINEUP:1,STOP:1,HOLD:1};
const what=s=>s?(s.tag||'')+' '+s.id:'-';
function solidEnd(R,t){ // the first solid across the middle half of the strip, 0 = the end itself (this script's own scan)
 const E=t?R.end1:R.end0,sg=t?-1:1;for(let s=60;s>=0;s-=.25)for(let v=-R.half/2;v<=R.half/2+1e-9;v+=R.half/4){const n=IX.nearest(E.x+R.dx*sg*s+R.nx*v,E.z+R.dz*sg*s+R.nz*v,2);if(n&&n.d<.1)return s;}return 0;}
function meter(sim,a){const R=C.siteRunway(a),e=[solidEnd(R,0),solidEnd(R,1)],m={d:Infinity,w:'-',ph:'',inn:[Infinity,Infinity],cg:[Infinity,Infinity],turn0:null,h0:null,e};
 m.step=(ph,t)=>{const p=sim.p,cg=sim.cgPos();const al=(x,z)=>{const s=(x-R.end0.x)*R.dx+(z-R.end0.z)*R.dz,v=Math.abs((x-R.cx)*R.nx+(z-R.cz)*R.nz);return [s,R.len-s,v];};
  const c=al(cg[0],cg[2]);if(c[2]>R.half+12)return;const ax=sim.axes()[0],h=Math.atan2(ax[2],ax[0]);if(m.h0===null)m.h0=h;const tr=Math.abs(Math.atan2(Math.sin(h-m.h0),Math.cos(h-m.h0)));
  if(m.turn0===null&&tr>.35)m.turn0=[Math.min(c[0]-e[0],c[1]-e[1]),t];for(const k of [0,1])m.cg[k]=Math.min(m.cg[k],c[k]-e[k]);
  for(let i=0;i<sim.n;i++){const x=p[i*3],y=p[i*3+1],z=p[i*3+2],q=al(x,z);for(const k of [0,1])m.inn[k]=Math.min(m.inn[k],q[k]-e[k]);const n=IX.nearest(x,z,12);if(n&&n.d<m.d&&y-((n.s.y0||0)+(n.s.top||0))<.3){m.d=n.d;m.w=what(n.s);m.ph=ph;}}};return m;}
function go(sim,a,b,tMax){const ap=C.makePilot(sim,def,WI,{style:'normal',profile:'expert'});ap.setRoute(a,b);ap.departFrom(a,b);const m=meter(sim,a),ph=[];let t=0,hit=0,hw='',air=false,bad=false;
 for(let k=0;k<60*tMax&&!air;k++){ap.update(1/60);sim.step(1/60);t+=1/60;if(ph[ph.length-1]!==ap.phase)ph.push(ap.phase);const D=sim.damage?sim.damage():null;if(D&&(D.over||D.crashed)){bad=true;break;}
  if(k%6===0){if(G[ap.phase])m.step(ap.phase,t);const q=L.nodesInside?L.nodesInside(C,WI,sim):{k:0};if(q.k){hit+=q.k;hw=q.what+' in '+ap.phase;}}
  const cg=sim.cgPos();air=ap.phase!=='ROLL'&&cg[1]-WI.terrainH(cg[0],cg[2])>30;if(ap.phase==='ABORT'||ap.phase==='STOPPED')break;}
 const f=x=>isFinite(x)?x.toFixed(1):'-';return {sim,ap,air,txt:(air?'AWAY':bad?'BROKEN':'NOT AWAY '+ap.phase)+' '+t.toFixed(0)+' s | solids '+(isFinite(m.d)?m.d.toFixed(2)+' m ('+m.w+' in '+m.ph+')':'none within 12 m')+' | airframe inside the usable ends '+m.inn.map(f).join('/')+' | CG '+m.cg.map(f).join('/')+' | solid ends '+m.e.join('/')+' | turn began '+(m.turn0?m.turn0[0].toFixed(1)+' m from an end at '+m.turn0[1].toFixed(0)+' s':'none')+' | contacts '+hit+(hw?' '+hw:'')+' | '+ph.join('>')};}
const H=WI.aerodromes.find(q=>q.id==='HOME');
for(const id of process.argv[5].split(',')){const a=WI.aerodromes.find(q=>q.id===id);if(!a){console.log(id,'none');continue;}
 if(process.argv[3]==='legs'){const s=C.siteOf('HOME'),sim=C.makeSim(def,WI);sim.reset(0);if(sim.stance)sim.stance();C.placeAtStand(sim,H,s.stand);for(let i=0;i<600;i++)sim.step(1/60);
  const ap=C.makePilot(sim,def,WI,{style:'normal',profile:'expert'});ap.setRoute(H,a);ap.departFrom(H,a,s);let t=0,bad=false;for(;t<1500;t+=1/60){ap.update(1/60);sim.step(1/60);const D=sim.damage?sim.damage():null;if(D&&(D.over||D.crashed)){bad=true;break;}if((ap.phase==='STOPPED'&&t>60)||ap.phase==='ABORT')break;}
  const R=C.siteRunway(a),cg=sim.cgPos(),al=(cg[0]-R.end0.x)*R.dx+(cg[2]-R.end0.z)*R.dz;
  console.log(process.argv[4],'landed HOME >',id,bad?'BROKEN':ap.phase,t.toFixed(0)+' s, stopped',al.toFixed(0)+' m from end0 of',R.len.toFixed(0));if(bad||ap.phase!=='STOPPED')continue;
  for(let i=0;i<300;i++){sim.ctl.brake=1;sim.step(1/60);}console.log('   then',id,'>',id==='HOME'?'w3':'HOME',go(sim,a,id==='HOME'?WI.aerodromes.find(q=>q.id==='w3'):H,420).txt);}
 else{const ux=Math.cos(a.hdg),uz=Math.sin(a.hdg);for(const sg of [1,-1])for(const dEnd of [15,25,33,45,60,90,150]){if(dEnd>a.len-20)continue;const s=sg*(a.len/2-dEnd),sim=L.placeAt?L.placeAt(C,WI,def,{x:a.x+ux*s,z:a.z+uz*s,hdg:Math.atan2(sg*uz,sg*ux)}):null;if(!sim){console.log('no placeAt');break;}
  if(sim.setEngine&&sim.eng)for(let i=0;i<sim.eng.length;i++)sim.setEngine(i,{key:'both',running:true});console.log(process.argv[4],id,'facing end'+(sg>0?1:0),dEnd+' m from it:',go(sim,a,H,240).txt);}}}
