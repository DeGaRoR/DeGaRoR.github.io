// PROBE ONLY. node _p_nine.js one <card> <strip> <g|calm|kt/deg> : the game's own flight (_tour_lib gameHost) from a strip round its circuit and back to it, taxi in where it has a stand
//             node _p_nine.js all <i/n> [winds] : the share i of the 9 strips x 2 planes x winds
const path=require('path'),fs=require('fs'),cp=require('child_process');const T=__dirname,r=f=>require(path.join(T,f));
const CARDS={carbon:'candidates/carbon_cub_ss.json',stol:'cessna_stol_2026-12-07.json'},STRIPS=['w13','w16','tw_ski','w17','w6','HOME','w15','w9','w7'];
const a=process.argv.slice(2);
if(a[0]==='all'){const [i,n]=a[1].split('/').map(Number),W=(a[2]||'g,calm,8/70').split(','),J=[];for(const w of W)for(const s of (a[3]?a[3].split(','):STRIPS))for(const c in CARDS)J.push([c,s,w]);
 for(let k=i;k<J.length;k+=n){const o=cp.spawnSync(process.execPath,['--max-old-space-size=3500',__filename,'one',...J[k]],{encoding:'utf8',maxBuffer:1<<26});process.stdout.write('=== '+J[k].join(' ')+'\n'+(o.stdout||''));if(o.status)console.log('EXIT '+o.status+' '+String(o.stderr).slice(-600));}
 process.exit(0);}
const C=r('flight_core.js'),IN=r('island_node.js'),PT=r('pilot_trace.js'),TL=r('_tour_lib.js'),AP=r('_approach_lib.js');
const [,card,id,wd]=a;const {W}=TL.tourWorld(C,IN,fs,{});const S=W.aerodromes.find(q=>q.id===id);
const def=TL.defOf(C,PT,path.join(T,'..','builds',CARDS[card]||card));
let day;if(wd==='calm')day=null;else if(wd!=='g'){const [k,d]=wd.split('/').map(Number);day=TL.gameDay(C);day.wind=Object.assign({},day.wind,{kts:k,dirDeg:d});}
if(wd==='calm'&&W.setDay)W.setDay({wind:{kts:0,dirDeg:0,gust:0,refH:10,breeze:0}});
const H=TL.gameHost(C,W,def,S,S,day===undefined?{}:{day});const st=C.siteOf(id)&&C.siteOf(id).stand;if(st&&H.ap.setArriveSite)H.ap.setArriveSite(id,null,null);
console.log('DAY '+JSON.stringify(H.game.day&&H.game.day.wind)+' mass '+H.game.mass+' stand '+!!st+' mode '+(def.params.ap||{}).rolloutMode);
const R=C.siteRunway(S),al=c=>(c[0]-R.end0.x)*R.dx+(c[2]-R.end0.z)*R.dz,ac=c=>(c[0]-R.cx)*R.nx+(c[2]-R.cz)*R.nz;
let outAc=99;const TR=process.env.TRACE?process.env.TRACE.split(','):null;let ph='',nv=0,t=0,n=0,landed=false,air=false,last=null,minA={c:1e9},minB={c:1e9},br=0,ti=null,apO=null;const st0=H.step;
H.step=function(){const z=st0.apply(H,arguments),sim=H.sim,ap=H.ap;t+=1/60;n++;const c=sim.cgPos(),v=sim.cgVel(),D=sim.damage?sim.damage():{},ax=sim.axes()[0],hd=Math.atan2(-ax[2],-ax[0]),q=ap.dbg||{};if(ap!==apO){apO=ap;nv=0;}
 const pl=' t '+t.toFixed(0)+' along '+al(c).toFixed(0)+' across '+ac(c).toFixed(1)+' V '+Math.hypot(v[0],v[2]).toFixed(1)+' air '+((H.sim.out&&H.sim.out.V)||0).toFixed(1)+' vy '+v[1].toFixed(1)+' agl '+(c[1]-W.terrainH(c[0],c[2])).toFixed(0)+' hdg '+(((hd*57.3)%360+360)%360).toFixed(0)+' pitch '+((q.th||0)*57.3).toFixed(0);
 if(ap.phase!==ph){ph=ap.phase;console.log('PHASE '+ph+pl);if(ph==='ROLLOUT')landed=true;if(landed&&ph==='TAXI')ti=1;}
 const V=ap.report.verdicts||[];for(;nv<V.length;nv++)console.log('SAID'+pl+' | '+V[nv].code+': '+String(V[nv].note).slice(0,260));nv=Math.min(nv,V.length);
 if(!air&&ph==='ROLL'&&outAc===99&&(al(c)<-1||al(c)>S.len+1))outAc=ac(c);
 if(TR&&n%30===0&&TR.includes(ph))console.log('  tr '+ph+pl+' roll '+((q.ph||q.phi||0)*57.3).toFixed(0)+' brk '+(sim.ctl.brake||0).toFixed(2)+' bD '+(sim.ctl.brakeD||0).toFixed(2)+' slip '+((q.beta||0)*57.3).toFixed(1)+' ask '+((q.phC||0)*57.3).toFixed(1)+' eA '+((q.eA||0)*57.3).toFixed(1)+' eT '+((q.eT||0)*57.3).toFixed(1)+' thr '+(sim.ctl.thr||0).toFixed(2)+' de '+(sim.ctl.de||0).toFixed(2)+' da '+(sim.ctl.da||0).toFixed(2)+' dr '+(sim.ctl.dr||0).toFixed(2)+' flap '+(sim.ctl.flap||0).toFixed(2)+' wheels '+(sim.wheelsOnGround?sim.wheelsOnGround():'?'));
 if((D.breaks||0)>br){br=D.breaks;console.log('BREAK '+br+pl+' g '+(D.gPeak||0).toFixed(1));}
 if(n%6===0&&!/DEPART|TAXI|STOP|HOLD|LINEUP|ROLL/.test(ph)){const dO=Math.max(0,-al(c),al(c)-S.len);if(dO>25||landed===false&&ph!=='FLARE'&&dO>0){let lo=1e9,lx=0,lz=0;for(let i=0;i<sim.n;i++){const y=sim.p[i*3+1];if(y<lo){lo=y;lx=sim.p[i*3];lz=sim.p[i*3+2];}}const o=AP.obstTop(W,lx,lz),k=lo-o.h,m=/FINAL|FLARE|BASE/.test(ph)?minB:minA;if(k<m.c){m.c=k;m.s=pl+' over '+o.what+' '+ph;}}}
 last=pl;return z;};
const L=TL.flyLeg(C,W,H.sim,H.def,S,S,{host:H,first:true,tMax:+(process.env.TMAX||1500)});
const eS=H.sim.cgPos(),vS=H.sim.cgVel(),b0=br;let vm=0;if(/STOPPED/.test(H.ap.phase)&&!process.env.NOAFTER){for(let i=0;i<600;i++){H.step();const v=H.sim.cgVel();if(i>300)vm=Math.max(vm,Math.hypot(v[0],v[2]));}}const eA=H.sim.cgPos(),aft=Math.hypot(eA[0]-eS[0],eA[2]-eS[2]);console.log('AFTER stop at '+Math.hypot(vS[0],vS[2]).toFixed(1)+' m/s: went on '+aft.toFixed(1)+' m in 10 s, still '+vm.toFixed(1)+' m/s, along '+al(eA).toFixed(0)+' across '+ac(eA).toFixed(1)+' breaks +'+(br-b0));
if(minA.s)console.log('LEAST take-off/circuit '+minA.c.toFixed(1)+minA.s);if(minB.s)console.log('LEAST base/final '+minB.c.toFixed(1)+minB.s);
console.log('END '+L.phases[L.phases.length-1]+last);const ld=L.arr.landing,cg=H.sim.cgPos();
console.log('LEG '+TL.fmtLeg(L));
console.log('LANDING '+JSON.stringify(ld)+' stopped along '+al(cg).toFixed(0)+' of '+S.len.toFixed(0)+(st?' | taxi-in '+(ti?'taken':'NOT TAKEN')+', '+Math.hypot(cg[0]-st.x,cg[2]-st.z).toFixed(1)+' m from the stand':' | no stand: stops on the strip'));
const edge=(L.verdicts||[]).some(v=>/off the edge/.test(v));const F0=L.faults.filter(q=>!(q.k==='off-strip'&&/take-off/.test(q.note)&&edge&&Math.abs(outAc)<=S.wid/2));for(const q of L.faults)console.log('FAULT '+q.k+' t '+q.t+' '+String(q.note).slice(0,200)+(F0.includes(q)?'':' (the planned roll off the edge, '+outAc.toFixed(1)+' m across: not counted)'));L.faults=F0;const roll=aft>3;const offS=!(st&&ti)&&landed&&(Math.abs(ac(eA))>S.wid/2||al(eA)>S.len||al(eA)<0);const good=!roll&&!offS&&br===0&&landed&&ld&&ld.onStrip!==false&&!L.faults.length&&(!st||ti);console.log('RESULT '+card+' '+id+' '+wd+' '+(good?'OK':'FAIL')+' | '+(L.faults.map(f=>f.k).join(',')||(offS?'ENDS OFF THE STRIP '+al(eA).toFixed(0)+' along '+ac(eA).toFixed(1)+' across':roll?'rolls on '+aft.toFixed(0)+' m after the stop':landed?(st&&!ti?'no taxi-in':'-'):'never landed'))+' | t '+t.toFixed(0)+' | sink '+(ld?ld.sink:'-')+' off '+(ld?ld.offCentre:'-')+' run '+(ld?ld.run:'-')+' | breaks '+br+' yields '+(L.damage?L.damage.yields:'?'));
