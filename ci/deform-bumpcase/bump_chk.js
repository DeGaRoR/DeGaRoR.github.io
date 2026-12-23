const path=require('path');const R=process.cwd();const C=require(path.join(R,'tools/flight_core.js'));const LB=require(path.join(R,'tools/_load_build.js'));
const f=process.argv[2], watch=(process.argv[3]||'').split(',').filter(Boolean).map(Number);
const def=C.buildGen(LB.loadBuild(path.join(R,f)).spec);
const B0=C.GEN_CERT.bump; C.GEN_CERT.bump=null; const a=C.genCertify(def); C.GEN_CERT.bump=B0; const b=C.genCertify(def);
const ci=b.names.indexOf('bumpRoll'); console.log(path.basename(f),'bumpRoll ms',b.ms.cases&&b.ms.cases.bumpRoll,'total s',(a.ms.total/1000).toFixed(1),'->',(b.ms.total/1000).toFixed(1));
const gov=[];def.beams.forEach((bm,i)=>{if(b.byT[i]===ci||b.byC[i]===ci)gov.push([i,def.nodes[bm.a].tag+'-'+def.nodes[bm.b].tag,bm.cls,+(a.Ft[i]/1e3).toFixed(2),+(b.Ft[i]/1e3).toFixed(2),+(a.Fc[i]/1e3).toFixed(2),+(b.Fc[i]/1e3).toFixed(2)]);});
gov.sort((x,y)=>Math.max(y[4]/(y[3]||1e-9),y[6]/(y[5]||1e-9))-Math.max(x[4]/(x[3]||1e-9),x[6]/(x[5]||1e-9)));
console.log(' governed by bumpRoll:',gov.length,'members; top (beam, tags, cls, Ft kN before->after, Fc before->after):');for(const g of gov.slice(0,6))console.log('  ',JSON.stringify(g));
for(const i of watch)console.log(' watch',i,def.nodes[def.beams[i].a].tag+'-'+def.nodes[def.beams[i].b].tag,def.beams[i].cls,'Ft',(a.Ft[i]/1e3).toFixed(2),'->',(b.Ft[i]/1e3).toFixed(2),'Fc',(a.Fc[i]/1e3).toFixed(2),'->',(b.Fc[i]/1e3).toFixed(2),'by',b.names[b.byT[i]],'/',b.names[b.byC[i]]);
