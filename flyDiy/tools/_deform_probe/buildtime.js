// PROBES ONLY (Deform, 22 Dec): BIPLANE's build-time ratio, measured fairly - stock and biplane builds INTERLEAVED on one
// machine, medians of N rounds, with GEN_RULES.tailStrength as the core has it and removed (WS-330's rule off).
// node tools/_deform_probe/buildtime.js <core file> [rounds 15]
'use strict';const path=require('path');const C=require(path.resolve(process.argv[2]));const N=+(process.argv[3]||15);
function bipSpec(){return { wings:[{position:'parasol',cabaneH:0.50,chord:1.4,span:9,taper:1.0,tip:'rounded'},{position:'low',chord:1.4,span:9,taper:1.0,tip:'rounded',stagger:0.35,
 controls:{aileron:{span:0.38,chord:0.22},flap:{type:'none',span:0.5,chord:0.2}}}],bracing:{type:'cantilever',interplane:'N',interplaneAt:0.62,wires:'both',cabane:'N'}};}
const R=C.GEN_RULES,had=Object.prototype.hasOwnProperty.call(R,'tailStrength'),ts=R.tailStrength;
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return b[b.length>>1]};const now=()=>Number(process.hrtime.bigint())/1e6;
for(let i=0;i<3;i++){C.buildGen();C.buildGen(bipSpec());}
const T={on:{s:[],b:[]},off:{s:[],b:[]}};
for(let r=0;r<N;r++)for(const m of (r%2?['off','on']:['on','off'])){if(m==='off')delete R.tailStrength;else if(had)R.tailStrength=ts;
 let t=now();C.buildGen();T[m].s.push(now()-t);t=now();C.buildGen(bipSpec());T[m].b.push(now()-t);}
if(had)R.tailStrength=ts;
for(const m of ['on','off']){const s=med(T[m].s),b=med(T[m].b);console.log(path.basename(process.argv[2])+' tailStrength '+(m==='on'?(had?JSON.stringify(ts):'(absent)'):'removed')+': stock '+s.toFixed(1)+' ms, biplane '+b.toFixed(1)+' ms, ratio '+(b/Math.max(s,20)).toFixed(2)+'x (floored at 20 ms; raw '+(b/s).toFixed(2)+'x), '+N+' rounds');}
