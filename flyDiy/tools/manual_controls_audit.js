'use strict';
// Read-only physics/input audit. No production code modifications.
// node tools/manual_controls_audit.js [cub|metal|jodel] [--static]
const fs=require('fs'), path=require('path'), cp=require('child_process');
const L=require('./_treecrash_lib.js'), C=L.core(), A=require('../src/viewer/input.js');
const key=process.argv[2]||'cub', dir=path.join(__dirname,'../reports/evidence/MANUAL-CONTROLS-2026-11-27');
fs.mkdirSync(dir,{recursive:true});
const def=L.defOf(key,{elastic:true}), sim=C.makeSim(def,null); sim.reset(0);
const D=180/Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function solve(M,b){const a=M.map((r,i)=>[...r,b[i]]), n=b.length; for(let k=0;k<n;k++){let p=k;for(let j=k+1;j<n;j++)if(Math.abs(a[j][k])>Math.abs(a[p][k]))p=j;[a[k],a[p]]=[a[p],a[k]];if(Math.abs(a[k][k])<1e-12)throw Error('singular');const v=a[k][k];for(let j=k;j<=n;j++)a[k][j]/=v;for(let i=0;i<n;i++)if(i!==k){const v=a[i][k];for(let j=k;j<=n;j++)a[i][j]-=v*a[k][j];}}return a.map(r=>r[n]);}
function rigid(s){const cg=s.cgPos(), cv=s.cgVel(), I=[[0,0,0],[0,0,0],[0,0,0]], H=[0,0,0]; for(let i=0;i<s.n;i++){const r=[0,1,2].map(k=>s.p[3*i+k]-cg[k]), v=[0,1,2].map(k=>s.v[3*i+k]-cv[k]), h=cross(r,v), rr=dot(r,r);for(let j=0;j<3;j++){H[j]+=s.m[i]*h[j];for(let k=0;k<3;k++)I[j][k]+=s.m[i]*((j===k?rr:0)-r[j]*r[k]);}}return {I,w:solve(I,H),cg,cv};}
const rest=Array.from(sim.p), cg0=sim.cgPos(), W=sim.totalM*9.81;
function pose(theta){const cs=Math.cos(theta),sn=Math.sin(theta);for(let i=0;i<sim.n;i++){const x=rest[3*i]-cg0[0],y=rest[3*i+1]-cg0[1];sim.p[3*i]=cs*x+sn*y;sim.p[3*i+1]=-sn*x+cs*y+1000;sim.p[3*i+2]=rest[3*i+2]-cg0[2];}}
// Six-variable straight-and-level trim: pitch rotation, sideslip, elevator, aileron, rudder, throttle.
function evaluate(x,V,flap=0,omega){pose(x[0]);Object.assign(sim.ctl,{de:x[2],da:x[3],dr:x[4],thr:x[5],flap,brake:0});const vel=[-V*Math.cos(x[1]),0,V*Math.sin(x[1])];const r=sim.probe(vel,true,omega);return {r,res:[r.Fx/W,(r.Fy-W)/W,r.Fz/W,r.pitchUp/(W*4),r.rollLeft/(W*5),r.yawLeft/(W*4)]};}
function trim(V,flap){sim.reset(0);let x=[.02,0,0,0,0,.6];let e;for(let it=0;it<22;it++){e=evaluate(x,V,flap);if(Math.max(...e.res.map(Math.abs))<1e-7)break;const h=1e-4,J=Array.from({length:6},()=>[]);for(let k=0;k<6;k++){const y=x.slice();y[k]+=h;const f=evaluate(y,V,flap).res;for(let j=0;j<6;j++)J[j][k]=(f[j]-e.res[j])/h;}const dx=solve(J,e.res.map(v=>-v));const fac=Math.min(1,...dx.map((v,k)=>(k<2?.08:.25)/Math.max(1e-12,Math.abs(v))));x=x.map((v,k)=>v+fac*dx[k]);}e=evaluate(x,V,flap);return {V,flap,x,residual:e.res,maxResidual:Math.max(...e.res.map(Math.abs)),valid:Math.max(...e.res.map(Math.abs))<1e-5&&x.slice(2,5).every(v=>Math.abs(v)<1)&&x[5]>0&&x[5]<1};}
function staticMeasure(t){const {x,V,flap}=t; evaluate(x,V,flap); const R=rigid(sim);const h=.001;const derivatives={};for(const [name,ix] of [['elevator',2],['aileron',3],['rudder',4],['pitchRotation',0],['sideslip',1]]){const a=x.slice(),b=x.slice();a[ix]+=h;b[ix]-=h;const ra=evaluate(a,V,flap).r,rb=evaluate(b,V,flap).r;derivatives[name]={};for(const k of ['Fx','Fy','Fz','pitchUp','rollLeft','yawLeft'])derivatives[name][k]=(ra[k]-rb[k])/(2*h);}
 const damping={};for(const [name,axis] of [['roll',0],['yaw',1],['pitch',2]]){const om=[0,0,0];om[axis]=h;const ra=evaluate(x,V,flap,om).r;om[axis]=-h;const rb=evaluate(x,V,flap,om).r;const torque=axis===0?'rollLeft':axis===1?'yawLeft':'pitchUp',sgn=axis===2?-1:1;const slope=sgn*(ra[torque]-rb[torque])/(2*h);damping[name]={NmPerRadS:slope,diagonalInertia:R.I[axis][axis],localTimeConstant:-R.I[axis][axis]/slope};}
return {...t,mass:sim.totalM,inertiaWorld:R.I,derivatives,damping};}
function sample(t){const r=rigid(sim),[aft,up,right]=sim.axes();return {t,pitch:Math.asin(clamp(-aft[1],-1,1))*D,bank:Math.atan2(-right[1],up[1])*D,p:dot(r.w,aft)*D,q:-dot(r.w,right.map(v=>-v))*D,r:dot(r.w,up)*D,V:Math.hypot(...r.cv),vs:r.cv[1],alpha:sim.out.alpha*D,de:sim.ctl.de,da:sim.ctl.da,dr:sim.ctl.dr,thr:sim.ctl.thr,bad:sim.stats().bad};}
function settle(t){
 sim.reset(0);evaluate(t.x,t.V,t.flap);let th0=sample(0).pitch/D,ei=t.x[2],ai=t.x[3],ri=t.x[4],ti=t.x[5];let history=[];
 for(let n=0;n<90*60;n++){const r=sample(n/60),[aft,up,right]=sim.axes(),vel=sim.cgVel(),beta=-dot(vel,right)/r.V,th=r.pitch/D,q=r.q/D,p=r.p/D,yaw=r.r/D;
 th0=clamp(th0-.08*(r.vs/t.V)/60,-.3,.3);const target=th0-.6*r.vs/t.V,err=target-th;
 ei=clamp(ei+.18*err/60,-.7,.7);ai=clamp(ai-.1*(r.bank/D)/60,-.3,.3);ri=clamp(ri+.3*beta/60,-.4,.4);ti=clamp(ti+.025*(t.V-r.V)/60,0,1);
 Object.assign(sim.ctl,{de:clamp(ei+.9*err-.45*q,-1,1),da:clamp(ai-.7*r.bank/D+.12*p,-1,1),dr:clamp(ri+1.0*beta-.4*yaw,-1,1),thr:clamp(ti+.10*(t.V-r.V),0,1)});
 sim.step(1/60);if(n>=85*60&&n%6===0)history.push(sample(n/60));if(sim.stats().bad)throw Error('settle diverged');
 }
 const state=sample(90),snap=sim.snap();if(Math.abs(state.dr)>.95||Math.abs(state.V-t.V)>.2||Math.abs(state.vs)>.1||Math.abs(state.q)>.1||Math.abs(state.r)>.1)throw Error('Invalid settled fixture: '+JSON.stringify(state));const residual={speedError:state.V-t.V,vs:state.vs,q:state.q,p:state.p,r:state.r,bank:state.bank};console.log('SETTLED',JSON.stringify(residual));return {snap,state,residual,history,ctl:{...sim.ctl}};
}
function dynamic(t,axis,raw,expo,duration=12,pulse=.5,frame=1/60,subMul=1,perturb){sim.reset(0);if(t.settled){if(!sim.unsnap(t.settled.snap))throw Error('restore failed');}else evaluate(t.x,t.V,t.flap);if(perturb){const cg=sim.cgPos(),om=perturb;for(let i=0;i<sim.n;i++){const r=[0,1,2].map(k=>sim.p[3*i+k]-cg[k]),dv=cross(om,r);for(let k=0;k<3;k++)sim.v[3*i+k]+=dv[k];}}
const rows=[sample(0)], idx=axis==='pitch'?2:axis==='roll'?3:4,ctl=axis==='pitch'?'de':axis==='roll'?'da':'dr',act=A.ACTIONS.find(a=>a.id===axis),b={lo:-1,hi:1,dead:.04,expo,gain:1};const cmd=A.mapBinding(b,raw,act);for(let n=0;n<Math.round(duration/frame);n++){sim.ctl[ctl]=(t.settled?t.settled.ctl[ctl]:t.x[idx])+(n*frame<pulse?cmd:0); if(subMul===1)sim.step(frame);else sim.step(frame,Math.round((def.params.substeps||24)*subMul));if(n%Math.max(1,Math.round(.05/frame))===0||n===Math.round(duration/frame)-1)rows.push(sample((n+1)*frame));if(sim.stats().bad)break;}
return {axis,raw,expo,command:cmd,pulse,frame,rows};}
function inputs(){const out={curves:[],takeovers:[],trimWheel:[],keyboard:[]};const act=A.ACTIONS.find(a=>a.id==='pitch');for(const raw of [0,.02,.04,.05,.1,.2,.5,1])out.curves.push({raw,linear:A.mapBinding({dead:.04,expo:0},raw,act),expo05:A.mapBinding({dead:.04,expo:.5},raw,act),expo07:A.mapBinding({dead:.04,expo:.7},raw,act)});for(const hz of [30,60,120]){const I=A.make({}),pad=x=>[{id:'audit',axes:[x],buttons:[]}];I.setBinding('pitch',{dev:'audit#0',type:'axis',index:0,dead:.04,expo:0});I.update(1/hz,pad(0));I.press('ArrowDown',true);I.update(.1,pad(0));I.press('ArrowDown',false);for(let j=0;j<hz;j++)I.update(1/hz,pad(0));for(let j=1;j<=hz;j++)I.update(1/hz,pad(.6*j/hz));out.takeovers.push({hz,raw:.6,out:I.axis('pitch'),owner:I.state().actions.pitch.owner});
const T=A.make({});T.setBinding('trimPitch',{dev:'audit#0',type:'axis',index:0,dead:0});T.update(1/hz,pad(0));for(let j=1;j<=hz;j++)T.update(1/hz,pad(.6*j/hz));out.trimWheel.push({hz,raw:.6,trim:T.trim()});const K=A.make({});K.press('ArrowDown',true);for(let j=0;j<Math.round(.1*hz);j++)K.update(1/hz,[]);out.keyboard.push({hz,seconds:Math.round(.1*hz)/hz,out:K.axis('pitch')});}
return out;}
const result={revision:cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),key,source:L.BUILDS[key],notes:'ISA sea-level air; no wind/ground; intact elastic structure; game load chain; six-variable powered trim; open-loop controls; frozen initial trim after release.',input:inputs(),params:{elevTau:def.params.elevTau,ailTau:def.params.ailTau,rudTau:def.params.rudTau,downwash:def.params.downwash,gen:def.params.gen},static:[],runs:[]};
for(const [label,V,flap] of [['approach',def.params.ap.VAppr,def.params.flaps.ldg],['cruise',def.params.ap.VCruise,0],['fast',def.params.ap.VCruise*1.2,0]]){if(process.argv.includes('--cruise')&&label!=='cruise')continue;const t=trim(V,flap);const st=staticMeasure(t);st.label=label;
 st.controlSweep=[];for(const u of [-1,-.5,-.35,-.2,-.1,-.02,0,.02,.1,.2,.35,.5,1]){const xp=t.x.slice();xp[2]+=u;const ep=evaluate(xp,V,flap).r.pitchUp;const xr=t.x.slice();xr[3]+=u;const er=evaluate(xr,V,flap).r.rollLeft;st.controlSweep.push({delta:u,pitchNm:ep,rollLeftNm:er});}
result.static.push(st);console.log('STATIC',label,JSON.stringify(st));if(!t.valid||process.argv.includes('--static'))continue;t.settled=settle(t);st.settled={state:t.settled.state,residual:t.settled.residual,history:t.settled.history};
for(const axis of ['pitch','roll'])for(const [raw,expo] of [[0,0],[.1,0],[.1,.5],[.1,.7],[.2,0],[-.1,0]]){const r=dynamic(t,axis,raw,expo);r.condition=label;result.runs.push(r);console.log('RUN',label,axis,raw,expo,'peak pitch',Math.max(...r.rows.map(x=>x.pitch)),'bad',r.rows.some(x=>x.bad));}
if(label==='cruise'){
 const cases=[['long-baseline','pitch',0,0,60,.5],['long-pitch','pitch',.1,0,60,.5],['long-pitch-expo05','pitch',.1,.5,60,.5],['trim-002','pitch',.0592,0,20,20],['trim-0002','pitch',.04192,0,20,20]];
 for(const [name,axis,raw,expo,dur,pulse] of cases){const r=dynamic(t,axis,raw,expo,dur,pulse);r.name=name;r.condition=label;result.runs.push(r);console.log('EXTRA',name);}
 for(const [axis,omega] of [['pitch',[0,0,-5/D]],['roll',[-5/D,0,0]],['yaw',[0,5/D,0]]]){const r=dynamic(t,axis,0,0,12,0,1/60,1,omega);r.name='rate-'+axis;r.condition=label;result.runs.push(r);}
 for(const frame of [1/30,1/120]){const r=dynamic(t,'pitch',.1,0,12,.5,frame);r.name='frame-'+Math.round(1/frame);r.condition=label;result.runs.push(r);}
 {const r=dynamic(t,'pitch',.1,0,12,.5,1/60,2);r.name='substeps-double';r.condition=label;result.runs.push(r);}
}
fs.writeFileSync(path.join(dir,key+'.json'),JSON.stringify(result,null,2));}
fs.writeFileSync(path.join(dir,key+'.json'),JSON.stringify(result,null,2));console.log('SAVED',path.join(dir,key+'.json'));
