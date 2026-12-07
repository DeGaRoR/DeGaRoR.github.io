// P1 measured: the r39 tree's record (243825a32) against this tree's (P1). Run from the jd49x tree's flyDiy.
//  - r_taxi_e's profile at offsets -8..+8 m: the biggest change over 0.5 m (a step), where the ground moved > 1 cm
//  - r39's crossing line N0 -> jd49 -> the pad: the profile, the biggest 0.5 m change, the grade
//  - the pad: its heights against the ground round it; its distance to 13/31's centreline
//  - the vehicles' graph: the joins on r39 (a drawn crossing with r_taxi_e, no T), the pickup (scenery life traffic on r39)
const path=require('path'),fs=require('fs'),{execSync}=require('child_process');const T=path.resolve('tools');
const C=require(path.join(T,'flight_core.js'));const IN=require(path.join(T,'island_node.js'));const VI=require(path.resolve('src/vehicle/vehicle_island.js'));
const after=fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8');
const before=execSync('git show 243825a32:flyDiy/tools/fixtures/island_jolene.json',{maxBuffer:1<<30}).toString();
const A=IN.islandWorld('jolene',{premises:before}),B=IN.islandWorld('jolene',{premises:after});
const rec=JSON.parse(after),te=rec.layers.roads.find(r=>r.id==='r_taxi_e'),r39=rec.layers.roads.find(r=>r.id==='r39');
const p0=te.pts[0],p1=te.pts[te.pts.length-1];
const prof=(W,a,b,off,ds=0.5)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,o=[];for(let s=0;s<=L+1e-6;s+=ds)o.push([s,a[0]+ux*s-uz*off,a[1]+uz*s+ux*off,W.terrainH(a[0]+ux*s-uz*off,a[1]+uz*s+ux*off)]);return o;};
const worst=P=>{let w=0,at=0;for(let k=1;k<P.length;k++){const d=Math.abs(P[k][3]-P[k-1][3]);if(d>w){w=d;at=P[k][0];}}return [w,at];};
// second difference: a step / kink beyond the grade
const kink=P=>{let w=0,at=0;for(let k=2;k<P.length;k++){const d=Math.abs(P[k][3]-2*P[k-1][3]+P[k-2][3]);if(d>w){w=d;at=P[k-1][0];}}return [w,at];};
console.log('r_taxi_e '+p0+' -> '+p1+': per offset, before / after: the biggest 0.5 m change (cm, at s) | the biggest kink (2nd difference, cm)');
let moved=[];
for(const off of [-8,-4,0,4,8]){const a=[p0,te.pts[1],p1];let PA=[],PB=[];
  for(let k=0;k+1<a.length;k++){const sa=prof(A,a[k],a[k+1],off),sb=prof(B,a[k],a[k+1],off);PA=PA.concat(sa);PB=PB.concat(sb);}
  PB.forEach((q,i)=>{if(Math.abs(q[3]-PA[i][3])>0.01)moved.push([off,q[1],q[2],PA[i][3],q[3]]);});
  const wa=worst(PA),wb=worst(PB),ka=kink(PA),kb=kink(PB);
  console.log('  off '+String(off).padStart(3)+': '+(wa[0]*100).toFixed(1)+' cm (s '+wa[1]+') / '+(wb[0]*100).toFixed(1)+' cm (s '+wb[1]+')   kink '+(ka[0]*100).toFixed(1)+' / '+(kb[0]*100).toFixed(1)+' cm (s '+kb[1]+')');}
console.log('  the ground moved > 1 cm at '+moved.length+' samples on r_taxi_e'+(moved.length?', the most '+(Math.max(...moved.map(m=>Math.abs(m[4]-m[3])))*100).toFixed(1)+' cm':''));
for(const m of moved.slice(0,12))console.log('    off '+m[0]+' ('+m[1].toFixed(1)+','+m[2].toFixed(1)+'): '+m[3].toFixed(3)+' -> '+m[4].toFixed(3));
const n=r39.pts.length,N0=r39.pts[n-2],J=[52.08,668.98],S1=r39.pts[n-1];
console.log('r39 across: N0 '+N0+' -> jd49 '+J+' -> pad '+S1+' (after), at offsets -1.5 / 0 / +1.5 m');
for(const off of [-1.5,0,1.5]){const P=prof(B,N0,S1,off);const w=worst(P),k=kink(P);console.log('  off '+off+': '+P.filter((q,i)=>i%12===0).map(q=>q[0].toFixed(0)+':'+q[3].toFixed(2)).join(' ')+'  | biggest 0.5 m change '+(w[0]*100).toFixed(1)+' cm (s '+w[1]+'), kink '+(k[0]*100).toFixed(1)+' cm (s '+k[1]+'), grade '+((P[P.length-1][3]-P[0][3])/P[P.length-1][0]*100).toFixed(1)+' %');}
// the pad
let ph=[];for(let k=0;k<16;k++){const t=k*Math.PI/8;for(const rr of [0,4,8.5]){ph.push(B.terrainH(S1[0]+rr*Math.cos(t),S1[1]+rr*Math.sin(t)));}}
let ring=[];for(let k=0;k<16;k++){const t=k*Math.PI/8;ring.push(B.terrainH(S1[0]+14*Math.cos(t),S1[1]+14*Math.sin(t)));}
console.log('pad: heights inside '+Math.min(...ph).toFixed(2)+'..'+Math.max(...ph).toFixed(2)+' m, the ring 14 m out '+Math.min(...ring).toFixed(2)+'..'+Math.max(...ring).toFixed(2)+' m; surface at the pad centre '+B.surface(S1[0],S1[1])+' (before '+A.surface(S1[0],S1[1])+')');
// 13/31
const H=C.siteOf('HOME');const I=VI.vehIslandFromWorld(B,{siteOf:C.siteOf,fieldName:C.fieldName,from:[H.stand.x,H.stand.z]});
const I0=VI.vehIslandFromWorld(A,{siteOf:C.siteOf,fieldName:C.fieldName,from:[H.stand.x,H.stand.z]});
const rw=I.spec.roads.find(r=>r.id==='rwy:HOME'),ra=rw.pts[0],rb=rw.pts[rw.pts.length-1],rl=Math.hypot(rb[0]-ra[0],rb[1]-ra[1]),d=[(rb[0]-ra[0])/rl,(rb[1]-ra[1])/rl];
const offR=p=>Math.abs((p[0]-ra[0])*d[1]-(p[1]-ra[1])*d[0]);
console.log('13/31: the pad centre '+offR(S1).toFixed(1)+' m off the centreline (its edge '+(offR(S1)-9).toFixed(1)+' m), jd49 '+offR(J).toFixed(1)+' m');
const jr=R=>R.report.joins.filter(q=>/r39/.test(q.a+' '+q.b)).map(q=>q.kind+' '+q.a+' x '+q.b+(q.d!=null?' at '+q.d+' m':'')+(q.x!=null?' ('+q.x.toFixed(1)+','+q.z.toFixed(1)+')':''));
console.log('vehicle joins on r39: before '+JSON.stringify(jr(I0))+' | after '+JSON.stringify(jr(I))+'; joins in all '+I0.report.joins.length+' -> '+I.report.joins.length);
let L=0;for(let k=1;k<r39.pts.length;k++)L+=Math.hypot(r39.pts[k][0]-r39.pts[k-1][0],r39.pts[k][1]-r39.pts[k-1][1]);
console.log('r39 waypoint length '+L.toFixed(0)+' m, w '+r39.w+', id has no taxi: the life traffic runs it (scenery_life trafficOf: > 150 m, < 13 m wide)');
