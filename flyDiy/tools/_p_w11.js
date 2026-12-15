// node w11.js <toolsdir> <strip csv|all> : TAXICLEAR 11a's plans; per plane the tightest drawn/driven clearance, and the swept wing against the strip's end (minus = inside)
const path=require('path'),fs=require('fs');const T=path.resolve(process.argv[2]);const r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js'),L=r('_taxiclear_lib.js'),PT=r('pilot_trace.js');
const WI=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const SH=L.islandObstacles(C,'jolene','town').concat(L.treeTrunks(WI)).concat(L.registryObstacles(WI)),IX=L.index(SH);
const land=WI.aerodromes.filter(q=>!q.water&&q.kind!=='water');
L.intoWorld(C,WI,SH.filter(s=>land.some(q=>Math.hypot(s.x-q.x,s.z-q.z)-(s.r||0)<700+q.len/2)),0,0,Infinity);
const want=process.argv[3]==='all'?land:land.filter(a=>process.argv[3].split(',').includes(a.id));
for(const [key,name] of [['cessna172r_2026-11-08.json','C172'],['cub_2026-09-20_corrected.json','Cub'],['jodel_2026-09-20_corrected.json','Jodel']]){
 const sp=PT.specOf(path.join(T,'..','builds',key)).spec,def=C.buildGen(C.genMigrateSpec?C.genMigrateSpec(sp):sp),half=def.params.gen.span/2,Rg=C.groundRmin(def,0.85);
 for(const a of want){const b=land.find(q=>q.id!==a.id),ux=Math.cos(a.hdg),uz=Math.sin(a.hdg);let bad=0,n=0,none=0,wd=1e9,wv=1e9,we=-1e9,ws='';
  for(const sg of [1,-1])for(const dEnd of [15,25,33,45,60,90,150]){if(dEnd>a.len-20)continue;const s=sg*(a.len/2-dEnd);
   const q=L.planAt(C,WI,IX,def,a,b,{x:a.x+ux*s,z:a.z+uz*s,hdg:Math.atan2(sg*uz,sg*ux)});n++;
   if(!q.ids&&!q.disc){none++;continue;}
   const m=Math.min(q.drawn.d-L.MARGIN,q.driven.d,q.disc?q.disc.d-L.MARGIN:1e9);if(m<0)bad++;wd=Math.min(wd,q.drawn.d);wv=Math.min(wv,q.driven.d);if(q.disc)ws+=' '+q.disc.d.toFixed(1);}
  const P=C.sitePattern(a,C.siteOf(a.id)||null,C.patternOptsOf?L.patOptsOf(IX,{half,Rg}):{half}),R=C.siteRunway(a),lane=P.nodes.find(x=>x.id==='l0a');
  const U=[0,1].map(t=>{const nd=P.nodes.find(x=>x.id==='l'+t+'a'),E=t?R.end1:R.end0,sg=t?-1:1;return ((nd.x-E.x)*R.dx+(nd.z-E.z)*R.dz)*sg;}),ei=C.stripEndIn?[0,1].map(t=>C.stripEndIn(R,t,L.patOptsOf(IX,{half,Rg}).solid)):['?','?'];
  console.log(a.id.padEnd(9),String(Math.round(a.len)).padStart(5),name.padEnd(6),'bad',bad+'/'+n,'no path',none,'drawn',wd.toFixed(2),'driven',wv.toFixed(2),'| U-turn in',U.map(x=>x.toFixed(1)).join('/'),'solid in',ei.join('/'),'half',half.toFixed(1),'Rg',Rg.toFixed(1),ws?'disc'+ws:'');}}
