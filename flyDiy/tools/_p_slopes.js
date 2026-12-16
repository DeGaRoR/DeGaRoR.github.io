const fs=require('fs'),T=__dirname+'/';const C=require(T+'flight_core.js'),IN=require(T+'island_node.js');
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(T+'fixtures/island_jolene.json','utf8')});
for(const a of W.aerodromes){if(a.water||a.kind==='water')continue;const R=C.siteRunway(a),o=[];for(let d=0;d<=R.len;d+=20)o.push(W.terrainH(R.end0.x+R.dx*d,R.end0.z+R.dz*d));
const g=(o[o.length-1]-o[0])/R.len;let m=0;for(let i=1;i<o.length;i++)m=Math.max(m,Math.abs(o[i]-o[i-1])/20);
if(Math.abs(g)>.03||a.altiport)console.log(a.id,a.name,'len',Math.round(a.len),'altiport',!!a.altiport,'landHdg',a.landHdg,'mean',(g*100).toFixed(1)+'%','max',(m*100).toFixed(0)+'%',o.map(h=>(h-o[0]).toFixed(0)).join(' '));}
