const T=__dirname+'/';const C=require(T+'flight_core.js'),IN=require(T+'island_node.js'),fs=require('fs');
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')}),a=W.aerodromes.find(q=>q.id==='mn_strip'),R=C.siteRunway(a),s=C.siteOf('mn_strip');
console.log('keys',Object.keys(a).join(),'| site.pattern',!!(s&&s.pattern),'R',JSON.stringify(R).slice(0,400));
for(const o of [{half:5.5},{half:5.5,Rg:5.3},{half:5.5,Rg:5.3,solid:()=>Infinity},{half:5.5,Rg:5.3,solid:(x,z)=>Math.abs((x-R.end0.x)*R.dx+(z-R.end0.z)*R.dz-45)<3.5?0:9}]){const P=C.sitePattern(a,s||null,o);
 console.log(JSON.stringify(o),P.nodes.filter(n=>/^(l|d|hold)/.test(n.id)).map(n=>n.id+' '+((n.x-R.end0.x)*R.dx+(n.z-R.end0.z)*R.dz).toFixed(1)).join('  '));}
