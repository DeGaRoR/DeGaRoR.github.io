// EVERY MEASURE clampSpec CUTS on what will be offered: the official planes' files (the Beaver first) and generated designs.
// The joined spec (the drawing's measures, as the game's load door hands them over) against clampSpec of it. Static: no flight.
// node tools/_scratch_clamp_table.js [--only=<list n>,..] [--gen=12] [--json=out.json]      (scratch, never lands)
'use strict';
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),C=require('./flight_core.js'),LB=require('./_load_build.js');require('./_bake_joined.js').loadPanel();const NP=require('./_new_plane.js');
const arg=n=>{const a=process.argv.find(x=>x.startsWith('--'+n+'='));return a?a.slice(n.length+3):null},only=arg('only')?arg('only').split(',').map(Number):null;
const cl=o=>JSON.parse(JSON.stringify(o)),isO=v=>v&&typeof v==='object';
function leaves(o,p,out){if(!isO(o)){out[p]=o;return out}for(const k of Object.keys(o)){if(k[0]==='_')continue;leaves(o[k],p?p+(Array.isArray(o)?'['+k+']':'.'+k):k,out)}return out}
// the order the user reads it in: what changes the flight most first
const RANK=[/^fuselage\.tailArm$/,/^cabin\.(h|len|halfW)$/,/^(fuel\.litres|energy\.vessels.*capacity)$/,/^(wings?|wing2)\b/,/^tail\./,/^gear\./,/./],rank=f=>RANK.findIndex(r=>r.test(f));
const P=JSON.parse(fs.readFileSync(path.join(R,'builds/lists/plane_lists.json'))).planes,O=JSON.parse(fs.readFileSync(path.join(R,'builds/lists/official_planes.json'))).rows;
const jobs=O.slice().sort((a,b)=>(b===102)-(a===102)).map(n=>P.find(p=>p.n===n)).filter(p=>p&&p.file&&(!only||only.includes(p.n))).map(p=>({id:p.n+' '+p.name,open:()=>LB.loadBuild(p.file).spec}));
if(!only){const seen=new Set(),N=+(arg('gen')||12);for(let i=1;i<=400&&seen.size<N;i++){const ch=NP.complete(NP.randomChoices(i*7919)).choices,k=[ch.class,ch.engines,ch.wing].join();if(seen.has(k))continue;seen.add(k);jobs.push({id:'generated '+i*7919,open:()=>{const s=NP.bake(ch).spec;return LB.gameSpecFull({v:s.v,birth:1,spec:s}).spec}})}}
const rows=[];let ok=0;
for(const j of jobs){try{const s=C.genMigrateSpec(cl(j.open())),N=leaves(cl(C.genNormaliseSpec(cl(s))),'',{}),A=leaves(cl(s),'',{}),B=leaves(cl(C.clampSpec(cl(s))),'',{});ok++;const mine=[];
  for(const f of Object.keys(A)){const x=A[f],y=B[f];if(typeof x!=='number'||typeof y!=='number'||Math.abs(x-y)<1e-6||N[f]!==x)continue;mine.push({plane:j.id,field:f,drawn:x,flown:y,by:x?+(100*(y-x)/Math.abs(x)).toFixed(1):null})}
  mine.sort((a,b)=>rank(a.field)-rank(b.field)||Math.abs(b.by||0)-Math.abs(a.by||0));rows.push(...mine);console.log('== '+j.id+': '+mine.length+' cut');for(const r of mine)console.log('   '+r.field.padEnd(36)+(+r.drawn).toFixed(3)+' -> '+(+r.flown).toFixed(3)+'  '+r.by+' %')}
 catch(e){console.log('== '+j.id+' THREW '+String(e&&e.message||e).slice(0,300))}}
const by={};for(const r of rows)(by[r.field]=by[r.field]||[]).push(r.plane+' '+(+r.drawn).toFixed(2)+'>'+(+r.flown).toFixed(2));
console.log('\nBY FIELD ('+rows.length+' cuts, '+new Set(rows.map(r=>r.plane)).size+' of '+ok+' aeroplanes):');for(const f of Object.keys(by).sort((a,b)=>rank(a)-rank(b)||by[b].length-by[a].length))console.log('  '+f.padEnd(36)+by[f].length+': '+by[f].join('; '));
if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(rows,null,1));console.log('TABLE DONE '+ok+' of '+jobs.length);process.exit(0)
