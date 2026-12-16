// PROBE ONLY. node _p_circ.js <cards> <strips> <winds kt/deg,...> : started in the air 3 km short of the strip (from HOME's side), the circle down and the landing.
// Prints, for each: the nearest ground or tree to the aeroplane as a straight distance in any direction (its cg, less the half span printed beside it), turn by turn
// how wide of the planned circle, the least height under it, the touch, the sink across the slope, the damage.
const path=require('path'),fs=require('fs');const T=__dirname,r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),J=r('_load_build.js'),L=r('_taxiclear_lib.js');
const CARD={cub:'cub_2026-09-20_corrected.json',c172:'cessna172r_2026-11-08.json',jodel:'jodel_2026-09-20_corrected.json',stol:'cessna_stol_2026-12-07.json',beaver:'player/beaver_2026-12-04.json'};
const [cards,strips,winds]=process.argv.slice(2);
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const day=(k,d)=>W.setDay&&W.setDay({wind:{kts:k,dirDeg:d,gust:0,refH:10,breeze:0}});
const by=id=>W.aerodromes.find(q=>q.id===id),g=(x,z)=>Math.max(W.terrainH(x,z),W.waterH?W.waterH(x,z):-1e9),cn=(x,z)=>W.canopyH?W.canopyH(x,z,8):0;
const H=by('HOME');const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(W)).concat(L.registryObstacles(W));
L.intoWorld(C,W,SH.filter(s=>strips.split(',').map(by).some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);
// the nearest ground or tree in any direction: rings 8 m apart out to 400 m (stopped when the ring is past the nearest found), every ~8 m round
const near=c=>{let m=1e9,s=0,b=0;for(let r=0;r<=400&&r<m;r+=8){const n=Math.max(1,Math.round(2*Math.PI*r/8));for(let i=0;i<n;i++){const X=c[0]+r*Math.cos(2*Math.PI*i/n),Z=c[2]+r*Math.sin(2*Math.PI*i/n),h=g(X,Z)+cn(X,Z),e=Math.hypot(r,Math.max(0,c[1]-h));if(e<m){m=e;s=r;b=Math.round(c[1]-h);}}}return [m,s,b];};
for(const card of cards.split(','))for(const to of strips.split(','))for(const wd of winds.split(',')){
 const [kt,dg]=wd.split('/').map(Number),a=by(to),def=C.buildGen(J.loadBuild(path.join(T,'..','builds',CARD[card]||card)).spec),R=C.siteRunway(a);day(0,0);
 const sim=C.makeSim(def,W);sim.reset(0);const hd=Math.atan2(a.z-H.z,a.x-H.x),x0=a.x-3000*Math.cos(hd),z0=a.z-3000*Math.sin(hd);let top=-1e9;for(let d=0;d<=3500;d+=50)top=Math.max(top,g(x0+d*Math.cos(hd),z0+d*Math.sin(hd)));
 C.placeAtLineup(sim,H,{x:H.x,z:H.z,hdg:hd},W,def.refs);for(let i=0;i<60;i++)sim.step(1/60);
 const P=Float64Array.from(sim.p),cg0=sim.cgPos(),V0=(def.refs&&def.refs.VClimb||24)*1.15;sim.reset(0);let half=0;
 for(let i=0;i<sim.n;i++){sim.p[i*3]=P[i*3]-cg0[0]+x0;sim.p[i*3+1]=P[i*3+1]-cg0[1]+top+130;sim.p[i*3+2]=P[i*3+2]-cg0[2]+z0;sim.v[i*3]=Math.cos(hd)*V0;sim.v[i*3+1]=0;sim.v[i*3+2]=Math.sin(hd)*V0;
  half=Math.max(half,Math.abs(-(P[i*3]-cg0[0])*Math.sin(hd)+(P[i*3+2]-cg0[2])*Math.cos(hd)));}
 day(kt,dg);const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});ap.setRoute(H,a);ap.reEngage({phase:'CLIMB'});
 const win={d:1e9,s:''};let tl0=null,t=0,why='time',nd=1e9,nat=null,agl=1e9,ph='',last=null,touch=null,sh=[],turns={},vm=0,lf=null;const said=[];let nv=0;
 for(;t<1200;t+=1/60){ap.update(1/60);sim.step(1/60);const c=sim.cgPos(),v=sim.cgVel(),D=sim.damage?sim.damage():{},f=Math.round(t*60);if(ap.phase!==ph){ph=ap.phase;sh.push(ph+' '+t.toFixed(0));}
  const VV=ap.report.verdicts||[];for(;nv<VV.length;nv++)if(/bowl|unstab|go-around|strip|slope|trim|divert/.test(VV[nv].code))said.push(VV[nv].code+(/unstab|go-around|bowl-final/.test(VV[nv].code)?' ['+VV[nv].note+']':''));
  const b=ap.plan&&ap.plan.bowl;
  // the way in: from 1.5 km of the circle to the first turn, every second, 400 m to each side
  if(b&&b.n==null&&f%60===0&&Math.hypot(c[0]-b.x,c[2]-b.z)<1500){const q=near(c);if(q[0]<win.d){win.d=q[0];win.s='t '+t.toFixed(0)+', '+q[1]+' m to the side, '+q[2]+' m below, '+Math.hypot(c[0]-b.x,c[2]-b.z).toFixed(0)+' m from the centre';}}
  if(b&&b.n!=null&&!b.done&&ph==='FINAL'&&f%30===0){const w=Math.hypot(c[0]-b.x,c[2]-b.z)-b.R,k=b.n;const q=turns[k]||(turns[k]={out:-1e9,in:1e9,agl:1e9,near:1e9});q.out=Math.max(q.out,w);q.in=Math.min(q.in,w);
   const A=c[1]-g(c[0],c[2])-cn(c[0],c[2]);q.agl=Math.min(q.agl,A);agl=Math.min(agl,A);vm=Math.max(vm,Math.hypot(v[0],v[2]));
   const [m,ms,mb]=near(c);
   q.near=Math.min(q.near,m);if(m<nd){nd=m;nat='t '+t.toFixed(0)+', '+ms+' m to the side, '+mb+' m below, '+b.n+' turns left';}}
  if(b&&b.done&&lf==null&&ph==='FINAL'){lf=t;}
  if(ph==='FLARE'){const h=Math.hypot(v[0],v[2])||1e-9,ux=v[0]/h,uz=v[2]/h,gr=(g(c[0]+6*ux,c[2]+6*uz)-g(c[0]-6*ux,c[2]-6*uz))/12;last=((gr*h-v[1])/Math.sqrt(1+gr*gr)).toFixed(2)+' m/s across '+(100*gr).toFixed(0)+' %';}
  if(process.env.TRACE&&b&&(b.done||b.n===0)&&f%(ph==='FINAL'?(b.done?30:60):6)===0&&(tl0==null||t-tl0<6)){if(ph==='ROLLOUT'&&tl0==null)tl0=t;const h=a.hdg,q=ap.plan,ux=Math.cos(h),uz=Math.sin(h),al=(c[0]-a.x)*ux+(c[2]-a.z)*uz,cr=-(c[0]-a.x)*uz+(c[2]-a.z)*ux,n0=sim.nose?null:null,ct=ap.ctl||sim.ctl||{};
   console.log('TR '+ph+' t '+t.toFixed(1)+' along '+al.toFixed(0)+' across '+cr.toFixed(1)+' ground '+g(c[0],c[2]).toFixed(1)+' trees '+cn(c[0],c[2]).toFixed(0)+' height '+(c[1]-g(c[0],c[2])).toFixed(1)+' over the aim '+(c[1]-ap.altRef).toFixed(1)+' speed '+Math.hypot(v[0],v[2]).toFixed(1)+' vs '+v[1].toFixed(2)+' cross '+(-v[0]*uz+v[2]*ux).toFixed(2)+' thr '+(ct.thr!=null?(+ct.thr).toFixed(2):'?')+' ph '+((ap.dbg&&ap.dbg.ph||0)*57.3).toFixed(1)+' beta '+((ap.dbg&&ap.dbg.beta||0)*57.3).toFixed(1)+' airbeta '+((sim.out&&sim.out.beta||0)*57.3).toFixed(1)+' e '+((ap.dbg&&ap.dbg.e||0)*57.3).toFixed(1)+' ias '+((ap.dbg&&ap.dbg.V||0)).toFixed(1)+' de '+(+ct.de||0).toFixed(3)+' da '+(+ct.da||0).toFixed(3)+' dr '+(+ct.dr||0).toFixed(3)+' flap '+(ct.flap!=null?(+ct.flap).toFixed(2):'?'));}
  if(ph==='ROLLOUT'&&!touch)touch=last;
  if(D.over||D.crashed){why='BROKEN '+(D.reason||'');break;}if(ph==='STOPPED'||ph==='ABORT'){why=ph;break;}}
 const D=sim.damage?sim.damage():{},b=ap.plan&&ap.plan.bowl,ld=ap.report.landing||{};
 console.log('CIRC '+card+' > '+to+' wind '+wd+': '+why+' t '+t.toFixed(0)+' | '+(b?'R '+b.R.toFixed(0)+' planned clear '+b.clear.toFixed(0)+' m':'no circle')+' | NEAREST ground or tree '+nd.toFixed(0)+' m ('+nat+'), half span '+half.toFixed(1)+' | WAY IN nearest '+win.d.toFixed(0)+' m ('+win.s+') | least height '+agl.toFixed(0)+' | fastest '+vm.toFixed(0)+' m/s');
 console.log('   turns left: out / in of the circle, least height, nearest: '+Object.keys(turns).map(k=>k+': +'+turns[k].out.toFixed(0)+'/'+turns[k].in.toFixed(0)+', '+turns[k].agl.toFixed(0)+', '+turns[k].near.toFixed(0)).join(' | '));
 console.log('   touch '+touch+', '+JSON.stringify({off:ld.offCentre,sink:ld.sink,on:ld.onStrip,left:ld.stopLeft})+' yields '+D.yields+' breaks '+D.breaks+' prop '+D.propStrike+' | '+said.join(' ')+' | '+sh.slice(-8).join(' > '));
}
