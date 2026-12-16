// PROBE ONLY. node _p_finals.js sweep <cards> | node _p_finals.js fly <card> <from> <to> | node _p_finals.js ground <strip>
const path=require('path'),fs=require('fs');const T=__dirname,r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),J=r('_load_build.js'),L=r('_taxiclear_lib.js');
const CARD={cub:'cub_2026-09-20_corrected.json',c172:'cessna172r_2026-11-08.json',jodel:'jodel_2026-09-20_corrected.json',stol:'cessna_stol_2026-12-07.json'};
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const day=(k,d)=>W.setDay&&W.setDay({wind:{kts:k,dirDeg:d,gust:0,refH:10,breeze:0}});day(0,0);
const A=W.aerodromes,by=id=>A.find(q=>q.id===id),defOf=k=>C.buildGen(J.loadBuild(path.join(T,'..','builds',CARD[k]||k)).spec);
const g=(x,z)=>Math.max(W.terrainH(x,z),W.waterH?W.waterH(x,z):-1e9),cn=(x,z)=>W.canopyH?W.canopyH(x,z,20):0;
const [mode,a1,a2,a3]=process.argv.slice(2);
function seat(def,from){const sim=C.makeSim(def,W);sim.reset(0);if(sim.stance)sim.stance();const s=C.siteOf(from.id);if(s&&s.stand)C.placeAtStand(sim,from,s.stand);return [sim,s];}
if(mode==='ground'){const a=by(a1),R=C.siteRunway(a);console.log(a.id,a.name,'elev',a.elev,'len',a.len,'altiport',!!a.altiport);
 for(const [n,e,sg] of [['before end0',R.end0,-1],['past end1',{x:R.end0.x+R.dx*R.len,z:R.end0.z+R.dz*R.len},1]]){const o=[];for(let d=0;d<=4000;d+=200){const x=e.x+sg*R.dx*d,z=e.z+sg*R.dz*d;o.push(d+':'+(g(x,z)-a.elev).toFixed(0)+'+'+cn(x,z).toFixed(0));}console.log(n+' (m out : ground over the strip + trees) '+o.join(' '));}
 console.log('by bearing off the runway (deg), at 400 800 1200 1600 2000 3000 m');for(let b=0;b<360;b+=20){const c=Math.cos(b*Math.PI/180),s=Math.sin(b*Math.PI/180),ux=R.dx*c+R.dz*s,uz=R.dz*c-R.dx*s;console.log(String(b).padStart(4)+' '+[400,800,1200,1600,2000,3000].map(d=>(g(R.cx+ux*d,R.cz+uz*d)-a.elev).toFixed(0).padStart(5)).join(' '));}}
else if(mode==='sweep'){for(const key of a1.split(',')){const def=defOf(key),H=by('HOME'),[sim]=seat(def,H);for(let i=0;i<120;i++)sim.step(1/60);
 const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});console.log('== '+key);
 for(const a of A){if(a.water||a.kind==='water'||a.surface===4)continue;const seen={};
  for(const [kt,dg] of [[0,0],[8,0],[8,90],[8,180],[8,270]]){day(kt,dg);for(let b=0;b<8;b++){try{if(a.id!=='HOME')ap.setRoute(H,a);const th=b*Math.PI/4,q=ap.finalFrom(a,a.x+10000*Math.cos(th),a.z+10000*Math.sin(th));if(!q)continue;
   const k=q.way+'/'+Math.round(q.dIaf/50)+'/'+q.gs.toFixed(3);if(seen[k]){seen[k].n++;continue;}let w=1e9,wd=0,wt=1e9;
   for(let d=100;d<=q.dIaf;d+=25){const x=q.aim[0]-q.u[0]*d,z=q.aim[1]-q.u[1]*d,y=q.aimY+d*q.gs,c=y-g(x,z);if(c<w){w=c;wd=d;}wt=Math.min(wt,c-cn(x,z));}
   seen[k]={n:1,kt,dg,s:'way '+q.way+' gs '+q.gs.toFixed(3)+' final '+q.dIaf.toFixed(0)+' m | lowest over the ground '+w.toFixed(0)+' m, '+wd+' m out; over the trees '+wt.toFixed(0)+(w<0?'  <<< INTO THE GROUND':wt<0?'  << into the trees':w<15?'  < under 15 m':''),why:q.why};
  }catch(e){seen.err={n:1,s:'threw '+e.message};}}}
  for(const k in seen)console.log(key+' '+a.id+' '+Math.round(a.len)+' m '+seen[k].s+' | '+seen[k].n+' of 40'+(seen[k].why?' | '+JSON.stringify(seen[k].why).slice(0,120):''));}
 day(0,0);}}
else if(mode==='fly'){const def=defOf(a1),H=by(a2),a=by(a3);const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(W)).concat(L.registryObstacles(W));
 L.intoWorld(C,W,SH.filter(s=>[H,a].some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);
 const [sim,s]=seat(def,H);for(let i=0;i<600;i++)sim.step(1/60);const ap=C.makePilot(sim,def,W,{style:'normal',profile:'expert'});ap.setRoute(H,a);if(process.argv[6]==='day'){day(8,250);console.log('WIND 8 kt / 250');}if(process.argv[6]==='away'){let bd=0,bv=1e9;for(const dg of [0,90,180,270]){day(8,dg);const q=ap.finalFrom(a,H.x,H.z),m=/wind (-?[\d.]+)/.exec(q&&q.why||'');if(m&&q.way*m[1]<bv){bv=q.way*m[1];bd=dg;}}day(8,bd);console.log('WIND 8 kt / '+bd+', along way 1: '+bv+' m/s');}{const q=ap.finalFrom(a,H.x,H.z);if(q)console.log('PICK way '+q.way+' | '+q.why);}ap.departFrom(H,a,s);
 const R=C.siteRunway(a),B=[];let t=0,ph='',why='time',nv=0;console.log('fly '+a1+' '+a2+' > '+a3);
 for(;t<2400;t+=1/60){ap.update(1/60);sim.step(1/60);const c=sim.cgPos(),v=sim.cgVel(),D=sim.damage?sim.damage():{};
  if(ap.phase!==ph){ph=ap.phase;console.log('PHASE '+ph+' t '+t.toFixed(0)+' agl '+(c[1]-g(c[0],c[2])).toFixed(0));if(ph==='FINAL'&&ap.plan)console.log('PLAN '+JSON.stringify({sAim:ap.plan.sAim,sFaf:ap.plan.sFaf,sIaf:ap.plan.sIaf,hC:ap.plan.hC,gs:ap.gs,appr:ap.appr,pat:ap.patGround},(k,x)=>typeof x==='number'?Math.round(x*1000)/1000:x));}
  const V=ap.report.verdicts||[];for(;nv<V.length;nv++)console.log('SAID t '+t.toFixed(0)+' '+JSON.stringify(V[nv]).slice(0,260));nv=Math.min(nv,V.length);
  if(Math.round(t*60)%300===0&&(['DOWNWIND','BASE','FINAL','FLARE','GOAROUND'].includes(ph))){B.push(1);const al=(c[0]-R.end0.x)*R.dx+(c[2]-R.end0.z)*R.dz,ac=(c[0]-R.cx)*R.nx+(c[2]-R.cz)*R.nz;console.log(' t '+t.toFixed(0)+' '+ph+' along '+al.toFixed(0)+' across '+ac.toFixed(0)+' over strip '+(c[1]-a.elev).toFixed(0)+' agl '+(c[1]-g(c[0],c[2])).toFixed(0)+' V '+Math.hypot(...v).toFixed(1)+' vs '+v[1].toFixed(1));}
  if(ph==='FINAL'){const gg=c[1]-g(c[0],c[2])-cn(c[0],c[2]),bw=ap.plan&&ap.plan.bowl,rr=bw?Math.hypot(c[0]-bw.x,c[2]-bw.z)-bw.R:0;if(bw&&!bw.done&&bw.n!=null){const M=global.BM||(global.BM={agl:1e9,wide:0,vmax:0,bank:0});if(gg<M.agl){M.agl=gg;M.at=Math.round(t);M.n=bw.n;}M.wide=Math.max(M.wide,Math.abs(rr));M.vmax=Math.max(M.vmax,Math.hypot(v[0],v[2]));}if(bw&&bw.done&&global.BM&&!global.BP){global.BP=1;console.log('END-CIRCLE R '+bw.R.toFixed(0)+' lowest '+BM.agl.toFixed(0)+' m over the ground and the trees (t '+BM.at+', turns left '+BM.n+'), widest '+BM.wide.toFixed(0)+' m off the circle, fastest '+BM.vmax.toFixed(1)+' m/s');}}
  if(D.over||D.crashed){why='BROKEN';break;}if((ph==='STOPPED'||ph==='ABORT')&&t>60){why=ph;break;}}
 const c=sim.cgPos();console.log('END '+a1+' '+a2+' > '+a3+' '+why+' t '+t.toFixed(0)+' s, '+Math.hypot(c[0]-a.x,c[2]-a.z).toFixed(0)+' m from '+a3+'; outcome '+JSON.stringify(ap.report.outcome||null)+' landing '+JSON.stringify(ap.report.landing||null).slice(0,240));}
