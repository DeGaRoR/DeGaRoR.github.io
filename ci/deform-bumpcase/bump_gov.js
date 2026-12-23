// bump_gov.js - deform-bumpcase supplement to bump_chk.js (same method): the members bumpRoll governs, counted by class, and
// whether genCertify reports anything unconverged; GEN_CERT_HOOK.frame watches sim.stats().bad on every bumpRoll frame (a NaN/blow-up).  node bump_gov.js <file>
const path=require('path');const R=process.cwd();const C=require(path.join(R,'tools/flight_core.js'));const LB=require(path.join(R,'tools/_load_build.js'));
const f=process.argv[2];const def=C.buildGen(LB.loadBuild(path.join(R,f)).spec);
const BAD={frames:0,bad:0,first:null}; C.GEN_CERT_HOOK.frame=(nm,f,sim)=>{ if(nm!=='bumpRoll') return; BAD.frames++; if(sim.stats().bad){ BAD.bad++; if(BAD.first==null) BAD.first=f; } };
const B0=C.GEN_CERT.bump; C.GEN_CERT.bump=null; const a=C.genCertify(def); C.GEN_CERT.bump=B0; const b=C.genCertify(def);
const ci=b.names.indexOf('bumpRoll'), by={}, byUp={}; let n=0, up=0;
def.beams.forEach((bm,i)=>{ if(b.byT[i]===ci||b.byC[i]===ci){ n++; by[bm.cls]=(by[bm.cls]||0)+1; if(b.Ft[i]>a.Ft[i]*1.0001||b.Fc[i]>a.Fc[i]*1.0001){ up++; byUp[bm.cls]=(byUp[bm.cls]||0)+1; } } });
const flag=o=>Object.keys(o).filter(k=>/conv|warn|bad|fail/i.test(k)).map(k=>k+'='+JSON.stringify(o[k])).join(' ')||'-';
console.log(path.basename(f),'| governed',n,JSON.stringify(by),'| of them raised',up,JSON.stringify(byUp),'| bumpRoll case',JSON.stringify(b.cases&&b.cases.bumpRoll!==undefined?typeof b.cases.bumpRoll:null),'| bumpRoll frames',BAD.frames,'stats().bad',BAD.bad,(BAD.first!=null?'first at frame '+BAD.first:''),'| flags before:',flag(a),'after:',flag(b));
