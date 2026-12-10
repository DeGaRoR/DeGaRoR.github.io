// node landprobe.js <probe_new|probe_master> <plane> <strip> <wind x,z> <stand 0|1> : one circuit, what stops it after landing. Run from a flyDiy/ folder.
const path=require('path');const [which,key,strip,wind,stand]=process.argv.slice(2);const P=require('./'+which+'.js');
const A=[key,'--world','jolene','--from',strip,'--to',strip,'--wind',wind,'--max','1200'];if(stand==='1')A.push('--stand');if(stand==='1'&&which==='probe_new')A.push('--taxi-in');
const o=P.parseArgs(A);let hit=null,ro=null,lastP='',gap=9;
o.probeEvery=true;o.probe=(ap,sim,t)=>{const D=sim.damage?sim.damage():null,E=sim.eng||null;
 const st=()=>'t '+t.toFixed(2)+' '+ap.phase+' thr '+sim.ctl.thr.toFixed(2)+' brake '+(sim.ctl.brake||0).toFixed(2)+' V '+Math.hypot(...sim.cgVel()).toFixed(2)+' wheels '+sim.wheelsOnGround()+' engines '+JSON.stringify(E&&E.map?E.map(e=>({run:e.running,seized:e.seized,key:e.key})):E);
 if(D&&D.propStrike&&!hit){hit=t;const p=sim.cgPos();console.log('PROPELLER STRUCK '+JSON.stringify(D.propAt)+' noseAt '+JSON.stringify(D.noseAt)+' | '+st()+' at '+p.map(q=>+q.toFixed(1)))}
 if(ap.phase!==lastP){console.log(st());lastP=ap.phase;if(ap.phase==='ROLLOUT')ro=t}
 if(ro!=null&&t>ro+45){console.log('END '+st()+' struck '+(hit==null?'NO':hit.toFixed(2)+' s')+' breaks '+(D&&D.breaks)+' yields '+(D&&D.yields));process.exit(0)}};
const r=P.runTrace(o);console.log('flight ended '+r.outcome+' at '+r.t+' struck '+hit);
