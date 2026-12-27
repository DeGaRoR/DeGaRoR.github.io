// specvcage.js <card...> (run from flyDiy/, built core): leaves where the SAVED spec says a value and the game's load (the cage join) says another.
// Prints per card: path saved -> loaded. Ignores the cage block itself and float noise (< 1e-6 rel).
const path=require('path'),fs=require('fs');const J=require(path.resolve('tools/_load_build.js'));
const R=process.cwd()+'/';
function leaves(o,p,out){if(o&&typeof o==='object'&&!Array.isArray(o)){for(const k of Object.keys(o)){if(p===''&&k==='cage')continue;leaves(o[k],p?p+'.'+k:k,out);}}else out[p]=o;return out;}
const get=(o,p)=>p.split('.').reduce((a,k)=>a==null?undefined:a[k],o);
const same=(a,b)=>{if(typeof a==='number'&&typeof b==='number')return Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(a),Math.abs(b));return JSON.stringify(a)===JSON.stringify(b);};
const res={};
for(const f of process.argv.slice(2)){
  let raw;try{raw=JSON.parse(fs.readFileSync(R+f,'utf8'));}catch(e){res[f]={err:'read '+e.message};continue;}
  const saved=raw.spec||raw;let loaded;try{loaded=J.loadBuild(f,{}).spec;}catch(e){res[f]={err:e.message.slice(0,120)};continue;}
  const L=leaves(saved,'',{});const d=[];
  for(const p of Object.keys(L)){const a=L[p];if(a==null)continue;const b=get(loaded,p);if(!same(a,b))d.push([p,a,b]);}
  res[f]={n:d.length,d}; fs.appendFileSync(process.env.PART||"specvcage_part.jsonl", JSON.stringify({f,n:d.length,d})+"\n");
}
process.stdout.write(JSON.stringify(res));
