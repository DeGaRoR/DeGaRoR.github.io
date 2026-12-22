// PROBES ONLY (Deform, 22 Dec): the Super Petrel LS's members over 1 MN after the bundle - which cases, which members.
// node tools/_deform_probe/petrel.js <core file> [plane list n, default 41]     (from flyDiy/)
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..'),FD=path.join(T,'..');process.chdir(FD);process.env.FLYDIY_STALE_OK='1';
const C=require(path.resolve(process.argv[2]||'tools/flight_core.js')),LB=require(T+'/_load_build.js');
const n=+(process.argv[3]||41),p=JSON.parse(fs.readFileSync('builds/lists/plane_lists.json','utf8')).planes.find(q=>q.n===n);
const def=C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(p.file,'utf8'))).spec));
const hydro=!!(def.parts&&def.parts.floats),t0=Date.now(),c=C.genCertify(def,{world:hydro?C.makeWorld():null});
console.log('== list '+n+' '+p.name+' ('+p.file+'), '+def.beams.length+' members, '+((Date.now()-t0)/1e3).toFixed(0)+' s; unsolved '+JSON.stringify(c.unsolved||[])+', retried '+JSON.stringify(c.retried||[])+', held '+(c.held?Array.from(c.held).filter(Boolean).length:0));
const nb=def.beams.length,tag=i=>{const b=def.beams[i];return (b.tag||'?')+'/'+(b.cls||'?')+' '+b.a+'-'+b.b};
const big=new Set();for(let i=0;i<nb;i++)if(c.Ft[i]>1e6||c.Fc[i]>1e6)big.add(i);
console.log('ENVELOPE over 1 MN: '+big.size);
const byTag={};for(const i of big){const k=(def.beams[i].tag||'?')+'/'+(def.beams[i].cls||'?');byTag[k]=(byTag[k]||0)+1;}console.log('by tag/class: '+JSON.stringify(byTag));
console.log('PER CASE (members over 1 MN in that case, its largest pull / push):');
for(const k in c.cases){const x=c.cases[k];if(!x||!x.t)continue;let nbad=0,mt=0,mc=0,wi=-1,wf=0;for(let i=0;i<nb;i++){const f=Math.max(x.t[i],x.c[i]);mt=Math.max(mt,x.t[i]);mc=Math.max(mc,x.c[i]);if(f>1e6)nbad++;if(f>wf){wf=f;wi=i;}}
 console.log('  '+k.padEnd(16)+String(nbad).padStart(5)+'  pull '+(mt/1e3).toFixed(0).padStart(8)+' kN  push '+(mc/1e3).toFixed(0).padStart(8)+' kN  worst '+(wi>=0?tag(wi):'-')+(x.unsolved?' UNSOLVED':'')+(x.retried?' retried':''));}
const top=[...big].sort((a,b)=>Math.max(c.Ft[b],c.Fc[b])-Math.max(c.Ft[a],c.Fc[a])).slice(0,15);
console.log('TOP members (Ft / Fc kN, the case that sets each):');
for(const i of top){let kt='',kc='',vt=0,vc=0;for(const k in c.cases){const x=c.cases[k];if(!x||!x.t)continue;if(x.t[i]>vt){vt=x.t[i];kt=k;}if(x.c[i]>vc){vc=x.c[i];kc=k;}}
 const b=def.beams[i],pa=def.nodes[b.a].p,pb=def.nodes[b.b].p;console.log('  #'+i+' '+tag(i)+'  Ft '+(c.Ft[i]/1e3).toFixed(0)+' ('+kt+')  Fc '+(c.Fc[i]/1e3).toFixed(0)+' ('+kc+')  at ['+pa.map(v=>v.toFixed(2))+'] -> ['+pb.map(v=>v.toFixed(2))+'] held '+(c.held?!!c.held[i]:'-'));}
