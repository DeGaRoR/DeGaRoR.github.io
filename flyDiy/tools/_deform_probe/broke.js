// PROBE, never to land (* Deform, WS-370 side find): WHAT BREAKS on the ground, certificate on. Three runs of 7 s from the
// line-up, engine on: 'park' (idle, brakes on), 'roll' (rolled to ~1 m/s, straight), 'turn' (rolled, then brakeD = dr = -1 as
// turn.js). Each break: its member, class, how, the time; the first break's; members bent.  node broke.js <build> [...]
'use strict';const path=require('path');
for(const B of process.argv.slice(2)){try{const {C,W,H,d0}=require('./lib.js')(B);
const cert=C.genCertify(d0,{world:null}),nm=i=>d0.nodes[d0.beams[i].a].tag+'-'+d0.nodes[d0.beams[i].b].tag+' ('+(d0.beams[i].cls||'?')+')';
console.log('== '+path.basename(B)+' nodes '+d0.nodes.length+' members '+d0.beams.length);
for(const mode of ['park','roll','turn']){const def=Object.assign({},d0,{cert,params:Object.assign({},d0.params,{damage:true})}),sim=C.makeSim(def,W);sim.reset(0);if(sim.stance)sim.stance();
 C.placeAtLineup(sim,H,{x:H.x,z:H.z,hdg:H.hdg},W,d0.refs);for(let i=0;i<sim.eng.length;i++)sim.setEngine(i,{key:'both',running:true});
 let thr=0.2,seen=0;const D=sim.damage(),log=[];
 for(let f=1;f<=60*7;f++){const v=Math.hypot(...sim.cgVel());
  if(mode==='park'){sim.ctl.thr=0;sim.ctl.brake=1;}
  else if(f<180||mode==='roll'){thr=Math.max(0,Math.min(1,thr+0.02*(1-v)));sim.ctl.thr=thr;}
  else{sim.ctl.thr=Math.max(0.35,thr);sim.ctl.brakeD=-1;sim.ctl.dr=-1;}
  sim.step(1/60);
  while(seen<D.broken.length){const bi=D.broken[seen++];log.push((f/60).toFixed(2)+'s #'+bi+' '+nm(bi)+' v '+v.toFixed(2));}}
 console.log(' '+mode+': broken '+D.broken.length+' bent '+D.members+' set '+((D.setMax||0)*100).toFixed(2)+' % crashed '+D.crashed+' '+(D.reason||'')+(D.firstBreak?' first '+JSON.stringify(D.firstBreak):''));
 for(const l of log.slice(0,24))console.log('   '+l);}
}catch(e){console.log('== '+B+' ERR '+String(e.stack).slice(0,300));}}
