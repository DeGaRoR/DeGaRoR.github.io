// node table.js <flyDiy root> <out.json> : the official cowl-less planes, each opened fresh (one process per plane, no cache)
const fs=require('fs'),path=require('path'),R=process.argv[2];process.env.FLYDIY_JOIN_NOCACHE='1';
const LB=require(path.join(R,'tools/_load_build.js')),J=JSON.parse(fs.readFileSync(path.join(R,'builds/lists/plane_lists.json'))).planes,o={};
for(const n of [8,9,21,53,54,85,102,104,107,121,122]){const p=J.find(q=>q.n===n),j=JSON.parse(fs.readFileSync(path.join(R,p.file))),s=JSON.parse(JSON.stringify(j.spec||j));
 for(const k in p.over||{})s[k]=Object.assign({},s[k],p.over[k]);
 const r=LB.gameSpecFull({v:s.v,spec:s});const c=s.cage||{};
 o[n]={name:p.name,saved:(s.engines||[]).map(e=>e.y),open:(r.spec.engines||[]).map(e=>e.y),errors:r.errors,own:+(c.cw_apOffY||0)+ +(c.cw_lidRise!=null?c.cw_lidRise:0.06)+ +(c.cw_faceRise!=null?c.cw_faceRise:0.018),spec:r.spec}}
fs.writeFileSync(process.argv[3],JSON.stringify(o));console.log('wrote',process.argv[3]);
