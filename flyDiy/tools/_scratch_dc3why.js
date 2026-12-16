// scratch: the DC-3's mass ledger on a tree.  node dc3why.js <flyDiy root> <out.json>
'use strict';
const path=require('path'),fs=require('fs'),[root,out]=process.argv.slice(2),T=path.join(root,'tools');
const C=require(path.join(T,'flight_core.js')),LB=require(path.join(T,'_load_build.js')),P=JSON.parse(fs.readFileSync(path.join(root,'builds/lists/plane_lists.json'))).planes.find(p=>p.n===12);
const d=C.buildGen(C.genMigrateSpec(LB.loadBuild(P.file).spec)),s=C.genShakedown(d),L=d.parts.ledger||{},S=d.spec,o={file:P.file,mass:s.mass,cgX:s.cgX,margin:s.staticMargin,tailArm:S.fuse.tailArm,cabH:S.cab.h,hX:S.tail.hX,vX:S.tail.vX,set:S.cab.x,prof:S.body&&S.body.sections?S.body.sections.map(q=>[q.x,q.yt,q.yb,q.w]):null,landWeight:d.params.ap&&d.params.ap.VAppr,led:{}};
for(const k in L)if(L[k]&&typeof L[k].mass==='number')o.led[k]=[+L[k].mass.toFixed(2),L[k].x!=null?+L[k].x.toFixed(3):null];
fs.writeFileSync(out,JSON.stringify(o,null,1));console.log('DC3',JSON.stringify(o).slice(0,1800));process.exit(0);
