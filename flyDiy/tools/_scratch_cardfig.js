// scratch: the moved cards' figures on a tree.  node cardfig.js <flyDiy root> <out.json>
'use strict';
const path=require('path'),fs=require('fs'),[root,out]=process.argv.slice(2),T=path.join(root,'tools');
const BJ=require(path.join(T,'_bake_joined.js')),{D,C}=BJ.loadPanel(),r=(v,n)=>typeof v==='number'&&isFinite(v)?+v.toFixed(n):null,res={};
for(const k of ['c172','caravan','spitfire','vtail','da62','twinBush','beaver'])try{const b=BJ.bakeCard(k),d=C.buildGen(b.spec),s=C.genShakedown(d),S=d.spec,x=d.nodes.map(n=>n.x!=null?n.x:(n.p||n)[0]),y=d.nodes.map(n=>n.y!=null?n.y:(n.p||n)[1]);
res[k]={mass:r(s.mass,1),gross:r(d.parts.designGross,1),empty:r(d.parts.empty,1),len:r(Math.max(...x)-Math.min(...x),3),hgt:r(Math.max(...y)-Math.min(...y),3),margin:r(100*s.staticMargin,2),Vs:r(s.Vs,3),VsFlap:r(s.VsFlap,3),climb:r(s.climbRate,3),TORun:r(s.TORun,1),LD:r(s.LDbest||s.LD,2),tailArm:r(S.fuse.tailArm,3),cabH:r(S.cab.h,3),hX:r(S.tail.hX,3),CdS:r(d.params.CdS||(d.params.aero||{}).CdS,4)};console.log(k,JSON.stringify(res[k]))}catch(e){console.log(k,'THREW',String(e.stack).slice(0,300))}
fs.writeFileSync(out,JSON.stringify(res,null,1));console.log('FIG DONE');process.exit(0);
