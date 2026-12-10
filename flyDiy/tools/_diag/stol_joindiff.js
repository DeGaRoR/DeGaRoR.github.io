// usage: node stol_joindiff.js <tree>/flyDiy : the fields where a joined build differs from GATE STOL's stored spec (read only)
const path=require('path'),fs=require('fs'),zlib=require('zlib');
const T=path.join(process.argv[2],'tools');
const C=require(path.join(T,'flight_core.js'));
const FP=require(path.join(T,'_stol_fp.js'));
const FIX=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(T,'fixtures','stol_baseline.json.gz'))));
const LB=require(path.join(T,'_load_build.js')),BJ=require(path.join(T,'_bake_joined.js'));BJ.loadPanel();
const diff=(a,b,p,o)=>{if(a===b)return;if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))diff(a[k],b[k],p+'.'+k,o);return;}o.push(p+': stored '+JSON.stringify(b)+' -> joined '+JSON.stringify(a));};
for(const k of ['metal','cub']){const t0=Date.now(),B=FIX.builds[k];
  const J=(B.load.validated?LB.loadValidated(B.load.validated):LB.loadBuild(B.load.file)).spec;
  for(const w of J.wings||[]){if(w&&w.stol===null)delete w.stol;if(w&&w.tipShape===null)delete w.tipShape;}
  if(J.tail)for(const q of ['ctl','stabUp','stabDn'])if(J.tail[q]===null)delete J.tail[q];
  for(const D of [FP.STOL_ROW_DEFAULTS,FP.HULL_ROW_OFF,C.GEN_CAGE_ROW_NEUTRAL||{}])for(const r of Object.keys(D))if(J.cage&&J.cage[r]===D[r])delete J.cage[r];
  const J2=JSON.parse(JSON.stringify(J)),o=[];diff(J2,B.spec,'',o);
  console.log('JOINDIFF '+k+': '+(JSON.stringify(J2)===JSON.stringify(B.spec)?'SAME':'DIFFERS')+', '+o.length+' fields, '+((Date.now()-t0)/1000).toFixed(0)+' s');
  for(const l of o.slice(0,40))console.log('  '+l.slice(0,300));}
