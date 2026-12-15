// EVERY FIELD clampSpec CHANGES, official card by official card: the joined spec (the drawing's measures, as the game's load
// door hands them over) against clampSpec of it. Static: no sim, no flight. Scratch, never lands.
// node tools/_scratch_clamp_table.js [--only=a,b] [--json out.json]
'use strict';
const fs=require('fs'),C=require('./flight_core.js'),LB=require('./_load_build.js'),{D}=require('./_bake_joined.js').loadPanel();
const arg=n=>{const a=process.argv.find(x=>x.startsWith('--'+n+'='));return a?a.slice(n.length+3):null},only=arg('only')?arg('only').split(','):null;
const cl=o=>JSON.parse(JSON.stringify(o)),isO=v=>v&&typeof v==='object';
function leaves(o,p,out){if(!isO(o)){out[p]=o;return out}for(const k of Object.keys(o)){if(k[0]==='_')continue;leaves(o[k],p?p+(Array.isArray(o)?'['+k+']':'.'+k):k,out)}return out}
const rows=[];let opened=0;
for(const a of D.ARCHETYPES){if(only&&!only.includes(a.key))continue;
  try{const s0=D.designBake(a.sel,a.over),full=LB.gameSpecFull({v:s0.v,birth:1,spec:s0}),s=C.genMigrateSpec(cl(full.spec)),n=C.genNormaliseSpec(cl(s)),A=leaves(cl(s),'',{}),N=leaves(cl(n),'',{}),B=leaves(cl(C.clampSpec(cl(s))),'',{});opened++;let k=0;
    for(const p of Object.keys(A)){const x=A[p],y=B[p];if(x==null||x===y)continue;
      // a measure the clamp moved; a dropped or renamed token is listed apart (kind), never lost
      const num=typeof x==='number'&&typeof y==='number';if(num&&Math.abs(x-y)<1e-9)continue;
      const kind=num?'cut':y===undefined?'dropped':'changed',alias=!(p in N)||N[p]!==x;
      rows.push({card:a.key,field:p,drawn:x,flown:y===undefined?null:y,kind,by:num&&x?+(100*(y-x)/Math.abs(x)).toFixed(1):null,normalise:alias});k++}
    console.log('== '+a.key+' big '+!!C.genBig(s)+': '+k+' field(s), errors '+(full.errors||[]).length);
    for(const r of rows.filter(r=>r.card===a.key))console.log('   '+r.kind.padEnd(8)+r.field.padEnd(34)+JSON.stringify(r.drawn).slice(0,40)+' -> '+JSON.stringify(r.flown).slice(0,40)+(r.by!=null?'  ('+r.by+' %)':'')+(r.normalise?'  [by genNormaliseSpec, not the limits]':''));
  }catch(e){console.log('== '+a.key+' THREW '+String(e&&e.message||e).slice(0,300))}}
const cut=rows.filter(r=>r.kind==='cut'&&!r.normalise),by={};for(const r of cut)(by[r.field]=by[r.field]||[]).push(r.card+' '+(+r.drawn).toFixed(3)+'>'+(+r.flown).toFixed(3));
console.log('\nBY FIELD, the measures cut ('+cut.length+' on '+new Set(cut.map(r=>r.card)).size+' of '+opened+' cards):');for(const f of Object.keys(by).sort((a,b)=>by[b].length-by[a].length))console.log('  '+f.padEnd(34)+by[f].length+': '+by[f].join(', '));
if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(rows,null,1));
console.log('TABLE DONE '+opened);process.exit(0)
