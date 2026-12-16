// PROBE ONLY. node _p_fill.js <strips,comma> : the page in node; every tree the game really plants within 40 m of each strip's line, at every preset's density,
// the woodland's and the premises' too (the fill's own walk, TREE_FILL.plants; GATE RWYTREES' page child)
(async()=>{const {openPage}=require('./_page_node.js'),C=require('./flight_core.js');const P=await openPage({quiet:true,storage:{}}),W=P.win;
await P.until(()=>W.BOOT&&W.BOOT.state==='gone',900000);W.document.getElementById('bGo').click();
const done=()=>{const Tr=W.FLYDIY_TRIPS,t=Tr&&Tr[Tr.length-1];return !!(t&&t.kind==='rollout'&&t.done&&W.BOOT.state==='gone');};
await P.until(()=>W.FLYDIY_TRIPS?done():(W.BOOT.state==='gone'&&W.BOOT.set==='rollout'),900000);await P.frames(30);
const w=W.FLIGHT_PROBE.world(),TH=w.treeHits,O=w.premises&&w.premises.overlay;console.log('world '+W.FLYDIY_WORLD+' rule '+w.rwyTrees()+' density now '+W.TREE_FILL.get()+' woodSolid '+w.woodSolid+' hit sets '+[...TH.keys()].slice(0,12).join(' '));
for(const id of process.argv[2].split(',')){const a=w.aerodromes.find(q=>q.id===id),R=C.siteRunway(a),AL=(x,z)=>[(x-R.end0.x)*R.dx+(z-R.end0.z)*R.dz,(x-R.cx)*R.nx+(z-R.cz)*R.nz];
 const r=a.len/2+80,row=(n,L)=>{const q=[];for(const p of L){const u=AL(p[0],p[1]);if(u[0]>-60&&u[0]<a.len+60&&Math.abs(u[1])<40)q.push([+u[0].toFixed(1),+u[1].toFixed(2),p[2]||0]);}q.sort((x,y)=>Math.abs(x[1])-Math.abs(y[1]));
  console.log('LIST '+id+' '+n+' '+JSON.stringify(q));for(const sd of [-1,1]){const s=q.filter(x=>x[1]*sd>0&&x[0]>=0&&x[0]<=a.len).slice(0,6);console.log('NEAR '+id+' '+n+' side '+sd+': '+(s.length?s.map(x=>Math.abs(x[1]).toFixed(1)+' m from the line, along '+x[0]).join(' | '):'none within 40 m'));}};
 for(const ng of [100,128,160,200]){W.TREE_FILL.set(ng);const p=W.TREE_FILL.plants(a.x-r,a.z-r,a.x+r,a.z+r),L=[];for(let i=0;i<p.length;i+=3)L.push([p[i],p[i+1],p[i+2]]);row('fill'+ng,L);}
 row('wood',w.trees.map(t=>[t.x,t.z,t.s]));if(O&&O.records)row('premises',O.records.trees.map(t=>O.frame.toWorld(t.x,t.z)));
 for(const key of TH.keys())if(!/^fill:/.test(key)){const A=TH.get(key),L=[];for(let i=0;i<A.length;i+=5)L.push([A[i],A[i+1],A[i+3]]);row('set:'+key,L);}}
console.log('errors '+JSON.stringify(P.errors.slice(0,3)));process.exit(0);})().catch(e=>{console.error(e);process.exit(2);});
