// node loopprobe.js <plane> <strip> <wind x,z> [csv]: the whole loop (stand, off, landed, back to the stand), every propeller or engine event named. Run from a flyDiy/ folder.
const NOLAND=process.argv.includes('--no-landing-strike'),[key,strip,wind,csv]=process.argv.slice(2).filter(a=>a!=='--no-landing-strike'),P=require('./probe_new.js');
const A=[key,'--world','jolene','--from',strip,'--to',strip,'--wind',wind,'--max','1200','--stand','--taxi-in'];if(csv)A.push('--csv',csv);
const o=P.parseArgs(A);let last='',lastP='',n=0,gm=9;
// --no-landing-strike: the archetype c172's landing strike is master's own (A0, 10 Dec): the propeller's ground allowance is lifted from FLARE to the end of ROLLOUT only, the taxi out and back judged as ever
const C=require(require('path').resolve('tools/flight_core.js')),TS=C.GEN_DRIVE.turfS,T0=TS.slice();let off=false;
o.probeEvery=true;o.probe=(ap,sim,t)=>{if(NOLAND){const w=/^(FLARE|ROLLOUT)$/.test(ap.phase);if(w!==off){off=w;for(let i=0;i<TS.length;i++)TS[i]=w?1:T0[i];console.log('the landing strike '+(w?'left out':'counted again')+' at t '+t.toFixed(2))}}const D=sim.damage(),e=sim.eng[0],d=D.drive&&D.drive[0],p=sim.cgPos();
 const g=d&&Number.isFinite(d.gapMin)?d.gapMin:9;
 const s=JSON.stringify([D.propStrike,e.running,e.seized,d&&d.strike,d&&d.failed,d&&d.why,d&&+d.thrustK.toFixed(2),D.breaks]);
 const at=()=>'t '+t.toFixed(2)+' '+ap.phase+' thr '+sim.ctl.thr.toFixed(2)+' brake '+(sim.ctl.brake||0).toFixed(2)+' V '+Math.hypot(...sim.cgVel()).toFixed(2)+' at '+p[0].toFixed(1)+','+p[2].toFixed(1)+' least propeller clearance so far '+g.toFixed(3)+' m';
 if(last&&s!==last&&n++<40)console.log('EVENT '+at()+' '+s+' drive '+JSON.stringify(d).slice(0,400));last=s;
 if(ap.phase!==lastP){console.log(at());lastP=ap.phase}
 else if(g<gm-0.01&&g<0.12)console.log('LOW '+at());gm=Math.min(gm,g)};
const r=P.runTrace(o);console.log('LOOP '+key+' '+strip+' wind '+wind+': '+r.outcome+' at '+r.t+' s, events '+n+', state '+last+', least clearance '+gm.toFixed(3)+' m, taxi in '+JSON.stringify(r.taxiIn)+' verdicts '+JSON.stringify(r.verdicts));
