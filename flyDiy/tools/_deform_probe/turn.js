// WS-370: A TURN ON ONE BRAKED WHEEL with the certificate on: each gear member's push against its certified limit (probed sim,
// nothing yields; read from 3 s on, rolling ~1 m/s), then the real sim says what bends. node turn.js <build> [...]
'use strict';const path=require('path');
for(const B of process.argv.slice(2)){try{const {C,W,H,d0}=require('./lib.js')(B);
const t0=Date.now(),cert=C.genCertify(d0,{world:null}),nm=i=>d0.nodes[d0.beams[i].a].tag+'-'+d0.nodes[d0.beams[i].b].tag;let mt=0;for(const x of cert.Ft)mt=Math.max(mt,x);
const mass=d0.nodes.reduce((a,n)=>a+(n.m||0),0);console.log('== '+path.basename(B)+' mass '+mass.toFixed(0)+' kg, certified in '+((Date.now()-t0)/1000).toFixed(0)+' s, largest certified pull '+(mt/1e3).toFixed(0)+' kN'+(mt>1e6?' IMPOSSIBLE':''));
const fly=(probe,side)=>{const def=Object.assign({},d0,{cert,params:Object.assign({},d0.params,{damage:true,damageProbe:probe})}),sim=C.makeSim(def,W);sim.reset(0);if(sim.stance)sim.stance();C.placeAtLineup(sim,H,{x:H.x,z:H.z,hdg:H.hdg},W,d0.refs);
 for(let i=0;i<sim.eng.length;i++)sim.setEngine(i,{key:'both',running:true});const hd=()=>{const a=sim.axes()[0];return Math.atan2(a[2],a[0]);};let h0=0,vT=0,thr=0.2;
 for(let f=1;f<=60*7;f++){const v=Math.hypot(...sim.cgVel());if(f===180){h0=hd();vT=v;if(probe){const P=sim.damagePeak();P.t.fill(0);P.c.fill(0);}}
  if(f<180){thr=Math.max(0,Math.min(1,thr+0.02*(1-v)));sim.ctl.thr=thr;}else{sim.ctl.thr=Math.max(0.35,thr);sim.ctl.brakeD=side;sim.ctl.dr=side;}sim.step(1/60);}
 return {sim,vT,turn:((hd()-h0)*180/Math.PI+540)%360-180};};
for(const side of [-1,1]){const p=fly(true,side),P=p.sim.damagePeak();const G=d0.beams.map((b,i)=>({i,b})).filter(o=>o.b.cls==='gear').map(o=>({i:o.i,r:P.c[o.i],lim:p.sim.beams[o.i].fcP})).filter(o=>isFinite(o.lim)&&o.lim>0).sort((a,b)=>b.r-a.r);
 const q=fly(false,side),D=q.sim.damage();
 console.log(' side '+side+': rolling '+p.vT.toFixed(2)+' m/s, turned '+p.turn.toFixed(0)+' deg | worst push/limit '+G.slice(0,3).map(o=>'#'+o.i+' '+nm(o.i)+' '+(o.r*o.lim/1e3).toFixed(1)+'/'+(o.lim/1e3).toFixed(1)+' kN='+o.r.toFixed(2)).join(', ')+' | real: bent '+D.members+' broken '+D.breaks+' set '+(100*(D.setMax||0)).toFixed(2)+' %');}
}catch(e){console.log('== '+B+' ERR '+String(e.stack).slice(0,300));}}
