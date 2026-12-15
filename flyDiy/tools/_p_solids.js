// what stands on (or within 0.25 m of) each land strip's last 60 m, by name, with its v (0 = the centreline) and how far in; + the nearest thing to the C172's path at w7
const path=require('path'),fs=require('fs'),T=__dirname;const r=f=>require(path.join(T,f));const C=r('flight_core.js'),IN=r('island_node.js'),L=r('_taxiclear_lib.js'),PT=r('pilot_trace.js');
const WI=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI)),IX=L.index(SH);
const nm=s=>JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k,v])=>typeof v!=='function'&&typeof v!=='object'))).slice(0,150);
for(const a of WI.aerodromes.filter(q=>!q.water&&q.kind!=='water')){const R=C.siteRunway(a),len=Math.hypot(R.end1.x-R.end0.x,R.end1.z-R.end0.z),hit=new Map();
 for(const t of [0,1]){const E=t?R.end1:R.end0,sg=t?-1:1;for(let s=0;s<=Math.min(60,len/3);s+=.5)for(let v=-R.half;v<=R.half+1e-9;v+=Math.min(.5,R.half)){const n=IX.nearest(E.x+R.dx*sg*s+R.nx*v,E.z+R.dz*sg*s+R.nz*v,2);
  if(n&&n.d<.25){const k=t+nm(n.s),h=hit.get(k)||{t,s0:s,s1:s,v0:v,v1:v,n:nm(n.s)};h.s0=Math.min(h.s0,s);h.s1=Math.max(h.s1,s);h.v0=Math.min(h.v0,v);h.v1=Math.max(h.v1,v);hit.set(k,h);}}}
 for(const h of hit.values())console.log(a.id,'len',Math.round(len),'half',R.half,'end',h.t,'in',h.s0+'..'+h.s1,'v',h.v0.toFixed(1)+'..'+h.v1.toFixed(1),h.n);}
const key='cessna172r_2026-11-08.json',sp=PT.specOf(path.join(T,'..','builds',key)).spec,def=C.buildGen(C.genMigrateSpec?C.genMigrateSpec(sp):sp),a=WI.aerodromes.find(q=>q.id==='w7');
for(const id of ['HOME','w2']){const b=WI.aerodromes.find(q=>q.id===id),ux=Math.cos(a.hdg),uz=Math.sin(a.hdg);for(const sg of [1,-1])for(const dEnd of [25,60,150]){const s=sg*(a.len/2-dEnd),q=L.planAt(C,WI,IX,def,a,b,{x:a.x+ux*s,z:a.z+uz*s,hdg:Math.atan2(sg*uz,sg*ux)});
 console.log('w7 to',id,'sg',sg,'dEnd',dEnd,'drawn',q.drawn.d.toFixed(2),'driven',q.driven.d.toFixed(2),'ids',JSON.stringify(q.ids||null).slice(0,120),'what',q.driven.s?nm(q.driven.s):Object.keys(q.driven).join());}}
