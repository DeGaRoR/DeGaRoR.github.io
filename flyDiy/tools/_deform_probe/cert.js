// WS-371: every certificate case of one build, its largest pull / push, members over 1e6 N (impossible). node cert.js <build> [CORE=path]
'use strict';const B=process.argv[2]||'builds/candidates/pc6_drafting_2026-11-11.json',{C,d0}=require('./lib.js')(B);
const t=Date.now(),Cc=C.genCertify(d0,{world:null}),nb=d0.beams.length;
console.log('== '+B+' core '+(process.env.CORE||'tree')+' PHYSICS_V '+(typeof PHYSICS_V!=='undefined'?PHYSICS_V:C.PHYSICS_V)+' certified in '+((Date.now()-t)/1000).toFixed(0)+' s, substeps '+d0.params.substeps+'/'+(d0.params.substepsTrue||'same'));
for(const k in Cc.cases){const x=Cc.cases[k];let mt=0,mc=0,bad=0;for(let i=0;i<nb;i++){mt=Math.max(mt,x.t[i]);mc=Math.max(mc,x.c[i]);if(!(x.t[i]<1e6)||!(x.c[i]<1e6))bad++;}
 console.log('  '+k.padEnd(14)+' pull '+(mt/1e3).toFixed(1).padStart(12)+' kN  push '+(mc/1e3).toFixed(1).padStart(10)+' kN'+(bad?'  IMPOSSIBLE on '+bad+' members':''));}
let bad=0;for(let i=0;i<nb;i++)if(!(Cc.Ft[i]<1e6))bad++;console.log('  ENVELOPE: '+bad+' of '+nb+' members over 1e6 N; flown g '+Cc.flownNz+' reached '+Cc.flownReached+' drop g '+Cc.dropNz);
