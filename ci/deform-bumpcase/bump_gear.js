// bump_gear.js - deform-bumpcase supplement: on this side the LS4's beam 477 is TOWH-S2TR (fus), not the gear fitting gliders-p2 broke
// (its 477: cls gear, seam fitting, caps 3.97 / 2.13 kN, on side 93c618a69). This lists every gear-class member's Ft/Fc with the bump
// case off and on (same method as bump_chk.js), and the members whose cap is within 0.15 kN of 3.97 / 2.13.  node bump_gear.js <file>
const path=require('path');const R=process.cwd();const C=require(path.join(R,'tools/flight_core.js'));const LB=require(path.join(R,'tools/_load_build.js'));
const f=process.argv[2]||'builds/candidates/ls4_2026-11.json';
const def=C.buildGen(LB.loadBuild(path.join(R,f)).spec);
const B0=C.GEN_CERT.bump; C.GEN_CERT.bump=null; const a=C.genCertify(def); C.GEN_CERT.bump=B0; const b=C.genCertify(def);
const k=x=>(x/1e3).toFixed(2), tag=bm=>def.nodes[bm.a].tag+'-'+def.nodes[bm.b].tag;
console.log(path.basename(f),'beams',def.beams.length,'converged?',JSON.stringify({a:a.converged,b:b.converged,aw:a.warn||a.unconverged||null,bw:b.warn||b.unconverged||null}));
def.beams.forEach((bm,i)=>{ if(bm.cls!=='gear') return; console.log(' gear',i,tag(bm),bm.seam||'-','Ft',k(a.Ft[i]),'->',k(b.Ft[i]),'Fc',k(a.Fc[i]),'->',k(b.Fc[i]),'by',b.names[b.byT[i]],'/',b.names[b.byC[i]]); });
def.beams.forEach((bm,i)=>{ if(Math.abs(b.Ft[i]/1e3-3.97)<0.15||Math.abs(b.Fc[i]/1e3-2.13)<0.15) console.log(' near 3.97/2.13:',i,tag(bm),bm.cls,bm.seam||'-','Ft',k(b.Ft[i]),'Fc',k(b.Fc[i]),'by',b.names[b.byT[i]],'/',b.names[b.byC[i]]); });
console.log(' result keys:',Object.keys(b).join(','));
