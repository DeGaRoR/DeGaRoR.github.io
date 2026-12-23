const S='/tmp/claude-0/s/107926742082/scratchpad/out/'; const L=k=>require(S+k+'.json');
const kn=x=>x==null?'-':(x/1000).toFixed(2), f2=x=>x==null?'-':(+x).toFixed(2);
const CASES=['gustStabUp','gustStabDn','gustFinR','gustFinL','elevUpD','elevUpDuL','elevUpDuR','elevDownD','elevDownDuL','elevDownDuR','rudRA','rudLA','pullA','pullD','negC','pullAq','pullDq','rollR','rollL','hookAhead','hookUp','hookDown','hookSideR','hookSideL','winch30','winch60','winch75','flown','flownElev','flownRud','flownElevF','drop','dropNoseUp','dropOne','drop473'];
const out=[]; const p=s=>out.push(s);
const A={card:L('card_A'),mast:L('mast_A')};
const M=[535,536,581,582];
const cap=s=>[...new Set(M.map(i=>kn(A[s].members[i].simCert.FY)))].join('/');
const capC=s=>[...new Set(M.map(i=>kn(A[s].members[i].simCert.FC)))].join('/');
const setBy=[...new Set(M.map(i=>A.card.members[i].byT+'(t)/'+A.card.members[i].byC+'(c)'))].join(', ');
const env=s=>M.map(i=>kn(A[s].members[i].Ft)+' ('+A[s].members[i].byT+')').filter((v,j,a)=>a.indexOf(v)===j).join(', ');
p(`DONE deform-tailfit: archaeopteryx 535/536/581/582 cap ${cap('mast')} -> ${cap('card')} kN, set by NO case: the members' own physics ceiling (fu, the material x section) caps the stamp on both sides. The certificate's tension envelope F_t fell from ${env('mast')} kN on master to ${env('card')} kN on the card, so the joint stamp 1.5 F_t m uFit went from 19.50-20.72 kN to 2.96-3.19 kN. Both are still above the 1.26 kN ceiling, so the sim holds 1.26 kN on both sides (compression ${capC('mast')} -> ${capC('card')} kN).`);
p('');
p('Sides: CARD = origin/claude/deform-tailgust-wip c4a525f10cb1fda85b824c989b511500a3365e66 (build 503d5aabf947, uncommitted); MASTER = origin/master 8dec759d69ab53a0ca2d5745bd10ef3e4429c302 (its committed build f78a66a730ee; the build changed nothing there).');
p('Builds: builds/archaeopteryx_2026-11-10.json, builds/candidates/ls4_2026-11.json, builds/candidates/sailPlane.json (the sailPlane build; plane_lists names it). Each def: buildGen(genMigrateSpec(LB.gameSpec(file))), cert = genCertify(def), one process each under --max-old-space-size=3000, one at a time.');
p('GEN_CERT (both sides): m '+A.card.K.m+', uFit '+A.card.K.uFit+', uMember '+A.card.K.uMember+', kappa (wing) '+A.card.K.kappa+', GEN_CERT_FLOOR.body '+A.card.floorBody+'.');
p('');
p('== 1) ARCHAEOPTERYX members 535 / 536 / 581 / 582 ==');
p('The stamping (src/core/30_solver.js certStamp, ~line 1042): fit = !!b.seam; b.fu = cap(1.5 m Ft (fit ? uFit : uMember) scat, fuP); b.fc0 = cap(1.5 m Fc uMember, fcP); cap(x, ph) = min(max(x, kap ph), ph). All four are cls tail, seam "fitting" -> the JOINT rule applies: 1.5 x F_t x m x uFit (= 1.575 F_t); compression always x uMember (1.81 F_c).');
for(const s of ['mast','card']){ p(''); p(`-- ${s==='card'?'CARD':'MASTER'} --`);
  p('beam | end tags (a - b) | cls/seam | Ft kN (case) | Fc kN (case) | formula 1.5 m Ft uFit | 1.5 m Fc uMember | physics fu / fc0 (PHY) | stamped sim FY / FC (KAP) | sim without cert FY / FC | sim as built (no cert) FY / FC');
  for(const i of M){ const m=A[s].members[i]; p(`${i} | ${m.tags} | ${m.cls}/${m.seam} | ${kn(m.Ft)} (${m.byT}) | ${kn(m.Fc)} (${m.byC}) | ${kn(m.formulaT)} | ${kn(m.formulaC)} | ${kn(m.simCert.PHY&&m.simCert.PHY[1])} / ${kn(m.simCert.PHY&&m.simCert.PHY[2])} | ${kn(m.simCert.FY)} / ${kn(m.simCert.FC)} (${m.simCert.KAP}) | ${kn(m.simMat.FY)} / ${kn(m.simMat.FC)} | ${kn(m.simAsBuilt.FY)} / ${kn(m.simAsBuilt.FC)}`); }
}
p('');
p('Reading: end tags HTL-S6TL (535), HTL-S6BL (536), HTR-S6TR (581), HTR-S6BR (582): 582 is HTR-S6BR itself, the other three its mirror / top twins. makeSim runs headless (makeSim(def, null)). The sims\' FY/FC EQUAL THE MATERIAL\'S OWN on both sides, cert or no cert: the stamp asks 2.96-3.19 kN tension / 3.87-4.05 kN compression, and the physics ceiling (fu = fy0 = 1.26 kN, fc0 = 1.31 kN) caps it. So the certificate\'s stamp and the material\'s caps are the same numbers here, because the stamp is clipped to the physics. (WORKER-10\'s glider_probe note, beam 46 fc0 349 N with def.cert undefined, is the no-cert path: for these four that path gives the same 1.26 / 1.31 kN.)');
const tbl=(o,idx,label)=>{ p(''); p(label); p('case | '+idx.map(i=>i+' t / c kN').join(' | '));
  const big={}; idx.forEach(i=>{ let b=null,v=-1; for(const n of CASES){ const tc=o.members[i].cases[n]; if(!tc) continue; const x=Math.max(Math.abs(tc[0]),Math.abs(tc[1])); if(x>v){v=x;b=n;} } big[i]=b; });
  for(const n of CASES){ if(!idx.some(i=>o.members[i].cases[n])) { p(n+' | (no such case on this side)'); continue; }
    p(n+' | '+idx.map(i=>{ const tc=o.members[i].cases[n]; return tc?kn(tc[0])+' / '+kn(tc[1])+(big[i]===n?' <MAX':''):'-'; }).join(' | ')); }
  p('largest listed case per member: '+idx.map(i=>i+' '+big[i]).join(', ')+' (the envelope over ALL cases: '+idx.map(i=>i+' t '+o.members[i].byT+', c '+o.members[i].byC).join('; ')+')');
};
tbl(A.card,M,'Per case (cert.cases[name].t / .c at each member, kN), CARD:');
tbl(A.mast,M,'Per case, MASTER:');
for(const [k,lab] of [['L','LS4'],['P','sailPlane']]){ const c=L('card_'+k), m=L('mast_'+k);
  p(''); p(`== 2) ${lab}: the 8 tail-class joints with the largest max(Ft, Fc) on the card (cls tail, seam fitting: ${c.tailJoints.filter(i=>c.members[i].seam==='fitting').length} such) ==`);
  const top=c.tailJoints.filter(i=>c.members[i].seam==='fitting').sort((a,b)=>Math.max(c.members[b].Ft,c.members[b].Fc)-Math.max(c.members[a].Ft,c.members[a].Fc)).slice(0,8);
  for(const [s,o] of [['CARD',c],['MASTER',m]]){ p(`-- ${s} --`); p('beam | tags | seam | Ft kN (case) | Fc kN (case) | formula T / C | physics fu / fc0 | stamped sim FY / FC | no-cert sim FY / FC');
    for(const i of top){ const x=o.members[i]; if(!x){p(i+' | (not a tail joint on this side)'); continue;} p(`${i} | ${x.tags} | ${x.seam} | ${kn(x.Ft)} (${x.byT}) | ${kn(x.Fc)} (${x.byC}) | ${kn(x.formulaT)} / ${kn(x.formulaC)} | ${kn(x.simCert.PHY&&x.simCert.PHY[1])} / ${kn(x.simCert.PHY&&x.simCert.PHY[2])} | ${kn(x.simCert.FY)} / ${kn(x.simCert.FC)} | ${kn(x.simMat.FY)} / ${kn(x.simMat.FC)}`); } }
  const same=top.every(i=>m.members[i]&&m.members[i].tags===c.members[i].tags); p('(master\'s beams at the same indices carry the same tags: '+same+')');
  tbl(c,top,`Per case, ${lab} CARD:`); tbl(m,top.filter(i=>m.members[i]),`Per case, ${lab} MASTER:`);
}
p(''); p('== 3) genFicheDestroy(def, {cert}) and cert.unconv, card vs master ==');
p('build | side | verdict | yieldAt g | breakAt (first break) g | brokeAt (a part lets go) g | brokeKey / seam | firstBreak beam (tags, how, cls) | broken members | unconv');
for(const [k,lab] of [['A','archaeopteryx'],['L','LS4'],['P','sailPlane']]) for(const s of ['mast','card']){ const o=L(s+'_'+k), d=o.destroy||{}; const fb=d.firstBreak;
  p(`${lab} | ${s==='card'?'CARD':'MASTER'} | ${d.verdict||JSON.stringify(d).slice(0,200)} | ${f2(d.yieldAt)} | ${f2(d.breakAt)} | ${f2(d.brokeAt)} | ${d.brokeKey} / ${d.brokeSeam} | ${fb?fb.beam+' ('+fb.tags+', '+fb.how+', '+fb.cls+')':'-'} | ${d.brokenN} | ${o.unconv?JSON.stringify(o.unconv):'none (no unconv key on the certificate)'}`); }
p('');
p('Archaeopteryx destroy: the card first kinks a wing member at 3.42 g (beam 118 WF - WR) against 6.02 g on master, and lets go at 5.70 g against 6.21 g. LS4 and sailPlane hardly move (3.32 -> 3.37 g, 6.02 -> 6.01 g).');
p('LS4 on MASTER: its tail joints carry runaway envelopes (elevUpDuL / elevUpDuR / rudRA up to 3638 kN at 314 / 360, 3234 kN at 352 / 398, 205 kN at 413 / 418). On the card the same joints read 2-16 kN. So the master LS4 tail stamps are all clipped to the physics; on the card some sit below it (413 / 418 FY 3.75 kN < fu 4.05).');
p('Archaeopteryx unconverged cases: none on either side (genCertify adds the unconv key only when a case does not converge; it is absent).');
p('Certificate case names, CARD only: '+A.card.names.filter(n=>!A.mast.names.includes(n)).join(' ')+'; MASTER only: '+(A.mast.names.filter(n=>!A.card.names.includes(n)).join(' ')||'none')+'.');
console.log(out.join('\n'));
