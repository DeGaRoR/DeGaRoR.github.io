// PROBE ONLY. node _p_trunks.js : the trees' true places beside w11 and w17 - the world's own list, the record's, and how near the strip a drawn tree may stand
const path=require('path'),fs=require('fs');const T=__dirname,r=f=>require(path.join(T,f));const C=r('flight_core.js'),IN=r('island_node.js');
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});const PM=W.premises;
const rec=(PM&&PM.overlay&&PM.overlay.records&&PM.overlay.records.trees)||[];console.log('world.trees '+W.trees.length+' record trees '+rec.length);
for(const id of ['w11','w17','mn_strip','w4']){const a=W.aerodromes.find(q=>q.id===id),R=C.siteRunway(a),hw=a.wid/2,AL=(x,z)=>[(x-R.end0.x)*R.dx+(z-R.end0.z)*R.dz,(x-R.cx)*R.nx+(z-R.cz)*R.nz];
 for(const [n,L] of [['world',W.trees],['record',rec]]){const q=[];for(const t of L){const p=AL(t.x,t.z);if(p[0]>-20&&p[0]<a.len+20&&Math.abs(p[1])<40)q.push([Math.abs(p[1])-hw,p[0],p[1],t.s,t.h]);}q.sort((u,v)=>u[0]-v[0]);
  console.log('TREES '+id+' '+n+': '+q.length+' within 40 m of the line; nearest to the edge: '+q.slice(0,10).map(u=>u[0].toFixed(1)+' m (along '+u[1].toFixed(0)+', across '+u[2].toFixed(1)+')').join(' | '));}
 const o=[];for(const sd of [-1,1]){let lo=1e9,at=0;for(let l=0;l<=a.len;l+=2)for(let d=0;d<30;d+=0.25){const x=R.end0.x+R.dx*l+R.nx*sd*(hw+d),z=R.end0.z+R.dz*l+R.nz*sd*(hw+d);if(!(PM.treePaveAt&&PM.treePaveAt(x,z))){if(d<lo){lo=d;at=l;}break;}}o.push('side '+sd+': '+lo+' m past the edge (along '+at+')');}console.log('MAY STAND '+id+' '+a.wid+' m wide: '+o.join(', '));}
