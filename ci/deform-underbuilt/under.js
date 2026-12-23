// node under.js <flyDiy dir> <build rel> <out.json>
// Under-built members: certStamp's asked break (30_solver.js certStamp) over the physics ceiling it clips to.
const path=require('path'), fs=require('fs'); const D=process.argv[2]; process.chdir(D);
const C=require(path.join(D,'tools/flight_core.js')), LB=require(path.join(D,'tools/_load_build.js'));
const file=process.argv[3], OUT=process.argv[4]; const T0=Date.now();
const def=C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(file,'utf8')))));
const nb=def.beams.length; const cert=C.genCertify(def); const tCert=Date.now()-T0;
const K=C.GEN_CERT, m=K.m;
// the physics: a sim with damage on and NO certificate (certStamp not run), PHY = [fy0, fu, fc0, ty*A] per member
const d=Object.assign({},def,{params:Object.assign({},def.params,{damage:true})}); delete d.cert;
const sim=C.makeSim(d,null); sim.reset(0); const PHY=sim.damageCaps().PHY;
if(!PHY) throw new Error('no PHY (damage off?)');
const tag=i=>{const b=def.beams[i]; return [def.nodes[b.a].tag||'?', def.nodes[b.b].tag||'?'];};
const isEng=i=>/^(ENG|CGE)/.test(def.nodes[i].tag||'');
let exGear=0, exEng=0, exInf=0; const under=[], tailJ=[]; let nT=0,nC=0;
for(let bi=0;bi<nb;bi++){ const b=sim.beams[bi]; const fyP=PHY[bi*4], fuP=PHY[bi*4+1], fcP=PHY[bi*4+2];
  if(!(fyP<Infinity)){exInf++; continue;}
  if(isEng(b.a)&&isEng(b.b)){exEng++; continue;}
  if(b.cls==='gear'){exGear++; continue;}
  const fit=!!b.seam; const R=C.GEN_CRASH[b.mat];
  const cmp = !b.seam && R && R.scat>0;   // CMP[bi] as 30_solver sets it (non-seam member of a scattered material)
  const scat=(b.rgN||cmp)&&PHY[bi*4+3]>0?Math.max(1,fyP/PHY[bi*4+3]):1;
  const askT=1.5*m*cert.Ft[bi]*(fit?K.uFit:K.uMember)*scat, askC=b.tens?0:1.5*m*cert.Fc[bi]*K.uMember;
  const rT=askT/fuP, rC=b.tens?0:askC/fcP; const [ta,tb]=tag(bi);
  const row={bi,tags:ta+' - '+tb,cls:b.cls,seam:b.seam||null,rT:+rT.toFixed(4),rC:+rC.toFixed(4),askT:Math.round(askT),fuP:Math.round(fuP),askC:Math.round(askC),fcP:Math.round(fcP),caseT:cert.names[cert.byT[bi]],caseC:cert.names[cert.byC[bi]]};
  if(rT>1) nT++; if(rC>1) nC++;
  if(rT>1||rC>1) under.push(row);
  if(b.cls==='tail'&&b.seam==='fitting'&&(/^S/.test(ta)||/^S/.test(tb))) tailJ.push(row);
}
const out={file,nb,ms:tCert,certV:cert.v,unconv:cert.unconv||null,excluded:{gear:exGear,engine:exEng,noPhysics:exInf},nUnder:under.length,nT,nC,under,tailJ,K:{m,uFit:K.uFit,uMember:K.uMember}};
fs.writeFileSync(OUT,JSON.stringify(out));
console.log('done',file,'nb',nb,'cert',tCert,'ms','under',under.length,'(t',nT,'c',nC+')','tailJ',tailJ.length,'excl',JSON.stringify(out.excluded));
