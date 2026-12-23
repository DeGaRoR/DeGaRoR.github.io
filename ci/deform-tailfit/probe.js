// node probe.js <flyDiy dir> <build rel> <out.json> [members csv]
// Builds the def the game's way, certifies, reads the stamp and the sim caps, the per-case t/c, and the destroy fiche.
const path=require('path'), fs=require('fs'); const D=process.argv[2]; process.chdir(D);
const C=require(path.join(D,'tools/flight_core.js')), LB=require(path.join(D,'tools/_load_build.js'));
const file=process.argv[3], OUT=process.argv[4], MEM=(process.argv[5]||'').split(',').filter(Boolean).map(Number);
const T0=Date.now();
const def=C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(file,'utf8')))));
const nb=def.beams.length;
const cert=C.genCertify(def); const tCert=Date.now()-T0;
const K=C.GEN_CERT;
const tag=i=>{const b=def.beams[i]; return (def.nodes[b.a].tag||'?')+' - '+(def.nodes[b.b].tag||'?');};
// the sims: (a) damage on, the cert stamped at construction (def.cert); (b) damage on, no cert (the material's own);
// (c) the def as built (its own damage flag, no cert) - the glider_probe-like path
const mk=(withCert,dmg)=>{ const d=Object.assign({},def,{params:Object.assign({},def.params, dmg===undefined?{}:{damage:dmg})}); if(withCert) d.cert=cert; else delete d.cert; try{ const s=C.makeSim(d,null); s.reset(0); const dc=s.damageCaps(); return {ok:true, FY:dc.FY?Array.from(dc.FY):null, FC:dc.FC?Array.from(dc.FC):null, PHY:dc.PHY?Array.from(dc.PHY):null, KAP:dc.KAP?Array.from(dc.KAP):null, stamped: !!(s.cert&&s.cert())}; } catch(e){ return {ok:false, why:String(e&&e.stack||e).slice(0,400)}; } };
const sA=mk(true,true), sB=mk(false,true), sC=mk(false,undefined);
const pick=(arr,i)=>arr?arr[i]:null;
const tailJ=[]; for(let i=0;i<nb;i++){ const b=def.beams[i]; if(b.cls==='tail'&&b.seam) tailJ.push(i); }
const want=[...new Set([...MEM,...tailJ])];
const memb={};
for(const i of want){ const b=def.beams[i], fit=!!b.seam;
  const stampT=1.5*K.m*cert.Ft[i]*(fit?K.uFit:K.uMember), stampC=1.5*K.m*cert.Fc[i]*K.uMember;
  const cases={}; for(const n of cert.names){ const c=cert.cases[n]; if(c&&c.t) cases[n]=[c.t[i],c.c[i]]; }
  memb[i]={tags:tag(i), cls:b.cls, seam:b.seam, tens:!!b.tens, etu:b.etu, Ft:cert.Ft[i], Fc:cert.Fc[i], byT:cert.names[cert.byT[i]], byC:cert.names[cert.byC[i]],
    formulaT:stampT, formulaC:stampC, rule: fit?'joint: 1.5 F_l m uFit':'member: 1.5 F_l m uMember',
    simCert:{FY:pick(sA.FY,i),FC:pick(sA.FC,i),KAP:pick(sA.KAP,i),PHY:sA.PHY?sA.PHY.slice(i*4,i*4+4):null},
    simMat:{FY:pick(sB.FY,i),FC:pick(sB.FC,i),PHY:sB.PHY?sB.PHY.slice(i*4,i*4+4):null},
    simAsBuilt:{FY:pick(sC.FY,i),FC:pick(sC.FC,i)}, cases};
}
let destroy; const tD=Date.now(); try{ destroy=C.genFicheDestroy(def,{cert}); if(destroy&&destroy.firstBreak&&destroy.firstBreak.beam!=null) destroy.firstBreak.tags=tag(destroy.firstBreak.beam); if(destroy){ delete destroy.shape; destroy.brokenN=(destroy.broken||[]).length; destroy.broken=(destroy.broken||[]).slice(0,40).map(i=>[i,tag(i)]); destroy.yieldedN=(destroy.yielded||[]).length; delete destroy.yielded; } } catch(e){ destroy={throw:String(e&&e.stack||e).slice(0,500)}; }
const out={file, nb, nN:def.nodes.length, certKeys:Object.keys(cert), certV:cert.v, limit:cert.limit, m:cert.m, ms:cert.ms, unconv:cert.unconv||null, names:cert.names,
  K:{m:K.m,uFit:K.uFit,uMember:K.uMember,kappa:K.kappa,yTol:K.yTol}, floorBody: C.GEN_CERT_FLOOR&&C.GEN_CERT_FLOOR.body,
  damageAsBuilt: def.params&&def.params.damage, sims:{cert:{ok:sA.ok,why:sA.why,stamped:sA.stamped},mat:{ok:sB.ok,why:sB.why},asBuilt:{ok:sC.ok,why:sC.why,hasFY:!!(sC.FY)}},
  tailJoints:tailJ, members:memb, destroy, tCertMs:tCert, tDestroyMs:Date.now()-tD};
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('done', file, 'nb', nb, 'cert', tCert,'ms', 'destroy', out.tDestroyMs,'ms', 'verdict', destroy&&destroy.verdict, 'unconv', JSON.stringify(out.unconv), 'tailJ', tailJ.length);
