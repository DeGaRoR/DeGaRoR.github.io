// PROBES ONLY (Deform, DMGSCAR): the metal Cessna's tail post in the drop - its height at rest, and per 5 frames of the drop
// the pitch (deg), the tail post's bottom, the three wheels' bottoms and the nose wheel's / mains' vertical speed.
'use strict';const path=require('path');process.chdir(path.join(__dirname,'..'));process.env.FLYDIY_STALE_OK='1';
const L=require('./_treecrash_lib.js');const key=process.argv[2]||'metal',sink=+(process.argv[3]||3.048);
const def=L.defOf(key),refs=def.refs,tag=t=>def.nodes.findIndex(n=>n.tag===t);
const TPB=tag('TPB'),A=refs.mains,NW=refs.tw,nf=refs.noseFrame;
const bot=(sim,i)=>sim.p[i*3+1]-(sim.r[i]-(def.nodes[i].so||0));
const pitch=sim=>{const a=(sim.p[nf[0]*3+1]+sim.p[nf[1]*3+1])/2,b=(sim.p[refs.tailMid[0]*3+1]+sim.p[refs.tailMid[1]*3+1])/2;const ax=(sim.p[nf[0]*3]-sim.p[refs.tailMid[0]*3]),az=(sim.p[nf[0]*3+2]-sim.p[refs.tailMid[0]*3+2]);return Math.atan2(a-b,Math.hypot(ax,az))*180/Math.PI;};
let rest=null;
L.hardLanding(key,{sink,frames:240,cert:true,onStart:(sim)=>{rest={TPB:bot(sim,TPB)-0.02,mains:A.map(i=>bot(sim,i)-0.02),nw:bot(sim,NW)-0.02,pitch:pitch(sim),gapTail:[...Array(sim.n).keys()].filter(i=>!A.includes(i)&&i!==NW).map(i=>[i,bot(sim,i)-0.02]).sort((x,y)=>x[1]-y[1]).slice(0,6).map(([i,y])=>(def.nodes[i].tag||i)+' '+(y*100).toFixed(1))};
  console.log('nose node m '+sim.m[NW].toFixed(2)+' kg, mains m '+A.map(i=>sim.m[i].toFixed(2)).join('/')+'; AT REST (before the drop): pitch '+rest.pitch.toFixed(2)+' deg (nose frame vs tail mid), TPB bottom '+(rest.TPB*100).toFixed(1)+' cm, mains '+rest.mains.map(y=>(y*100).toFixed(1)).join('/')+' cm, nose wheel '+(rest.nw*100).toFixed(1)+' cm; the lowest non-wheel nodes (cm): '+rest.gapTail.join(', '));},
  onFrame:(sim,f)=>{if(f%5===0||bot(sim,TPB)<0)console.log('f'+String(f).padStart(3)+' pitch '+pitch(sim).toFixed(2)+' TPB '+(bot(sim,TPB)*100).toFixed(1)+' mains '+A.map(i=>(bot(sim,i)*100).toFixed(1)).join('/')+' nw '+(bot(sim,NW)*100).toFixed(1)+' vy main '+sim.v[A[0]*3+1].toFixed(2)+' nw '+sim.v[NW*3+1].toFixed(2)+' nz '+sim.out.nz.toFixed(2));}});
