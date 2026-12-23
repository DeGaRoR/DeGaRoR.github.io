// node report2.js <results dir> <builds.tsv> <solver.js>
const fs=require('fs'), path=require('path'); const [O,TSV,SOL]=process.argv.slice(2);
const rows=fs.readFileSync(TSV,'utf8').trim().split('\n').map(l=>{const [file,st,list,name]=l.split('\t'); return {file,st,list,name,key:file.replace(/^builds\//,'').replace(/[\/ ]/g,'__').replace(/\.json$/,'')};});
const R=[]; for(const r of rows){ const p=path.join(O,'builds',r.key+'.json'); r.d=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):null; R.push(r); }
const ok=R.filter(r=>r.d), miss=R.filter(r=>!r.d);
const rr=x=>Math.max(x.rT,x.rC), gov=x=>x.rT>=x.rC?x.caseT+' (t)':x.caseC+' (c)', govCase=x=>x.rT>=x.rC?x.caseT:x.caseC;
const CL=c=>['tail','wing','fus','cabane','gear'].includes(c)?c:'other';
const med=a=>{ if(!a.length) return NaN; const s=a.slice().sort((x,y)=>x-y), n=s.length; return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2; };
const fx=x=>isFinite(x)?x.toFixed(2):'-';
const GRP=n=>{ for(const [g,re] of [['elevUpD*',/^elevUpD/],['elevDownD*',/^elevDownD/],['rud*',/^rud/],['flown*',/^flown/],['drop*',/^drop/],['pull*',/^pull/],['gust*',/^gust/],['hook*',/^hook/],['winch*',/^winch/],['roll*',/^roll/],['negC',/^negC/],['crash*',/^crash/],['impact*',/^impact/],['gyro*',/^gyro/],['torque/side',/^(torque|side)/],['ground g*',/^g[A-Z]/],['taxiRough',/^taxi/],['bench',/^bench/],['flapF',/^flapF/]]) if(re.test(n||'')) return g; return 'other: '+n; };
const out=[]; const p=s=>out.push(s);
const affected=ok.filter(r=>r.d.nUnder>0);
const allTail=[]; ok.forEach(r=>r.d.tailJ.forEach(t=>allTail.push({r,t,x:rr(t)})));
const tailWorstPer=ok.filter(r=>r.d.tailJ.length).map(r=>{ const w=r.d.tailJ.reduce((a,t)=>rr(t)>rr(a)?t:a); return {r,w,x:rr(w)}; }).sort((a,b)=>b.x-a.x);
const tw=tailWorstPer[0];
p(`DONE deform-underbuilt: ${affected.length} of ${ok.length} builds have under-built members; tail joints worst ${fx(tw.x)} (${tw.r.name}, ${tw.r.file}: beam ${tw.w.bi} ${tw.w.tags}, ${gov(tw.w)}), median ${fx(med(allTail.map(a=>a.x)))} over all ${allTail.length} tail joints (median of each build's worst ${fx(med(tailWorstPer.map(a=>a.x)))}).`);
p('');
p('Side: origin/claude/deform-tailgust-wip c4a525f10cb1fda85b824c989b511500a3365e66, built in place (build 503d5aabf947, uncommitted). Builds: every plane_lists row with a file, none matching /private/i ('+R.length+' rows); '+ok.length+' certified, '+miss.length+' without a result: '+(miss.map(r=>r.file+' ('+(r.st==='ok'?'no output':'file MISSING in the tree')+')').join('; ')||'none')+'.');
p('Per build: def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(file)))), cert = C.genCertify(def), one process at a time, each under --max-old-space-size=3000. The ceiling (PHY: fy0, fu, fc0, ty A per member) comes from C.makeSim(def + params.damage true, no cert).damageCaps().PHY, i.e. the physics BEFORE certStamp runs.');
p('');
p('The code used (src/core/30_solver.js, certStamp, at c4a525f10):');
const src=fs.readFileSync(SOL,'utf8').split('\n'); const i0=src.findIndex(l=>/function certStamp\(Cc\)/.test(l));
for(let i=i0;i<i0+24;i++){ if(/^\s*}\s*$/.test(src[i])&&i>i0+20) break; p('  '+(i+1)+': '+src[i]); }
p('Asked T = 1.5 x m x Ft x (seam ? uFit : uMember) x scat (as b.fu above; "fit = !!b.seam", so ANY seam takes uFit; every seam the tail joints carry is "fitting"); asked C = 1.5 x m x Fc x uMember (not for a tension-only member, b.tens). Ceiling T = fuP = PHY[bi*4+1], C = fcP = PHY[bi*4+2]. Under-built = asked / ceiling > 1, either way. scat as the code: (b.rgN || CMP[bi]) && PHY[bi*4+3] > 0 ? max(1, fyP / PHY[bi*4+3]) : 1, with CMP[bi] taken as "no seam, a material with GEN_CRASH[mat].scat > 0" (30_solver line ~942).');
const ex=ok.reduce((a,r)=>({gear:a.gear+r.d.excluded.gear,engine:a.engine+r.d.excluded.engine,inf:a.inf+r.d.excluded.noPhysics}),{gear:0,engine:0,inf:0});
p(`Excluded, as certStamp skips them: ${ex.gear} gear members (cls gear: gearStamp's or none), ${ex.engine} engine members (CERT_ENG: both ends ENG*/CGE*), ${ex.inf} with no physics (fyP not finite); over the ${ok.length} builds.`);
p('GEN_CERT: m '+ok[0].d.K.m+', uFit '+ok[0].d.K.uFit+', uMember '+ok[0].d.K.uMember+'. unconverged cases: '+(ok.filter(r=>r.d.unconv).map(r=>r.name+' '+Object.keys(r.d.unconv).join(',')).join('; ')||'none in any build'));
const line=r=>{ const d=r.d; if(!d) return `${r.name} | ${r.file} | NO RESULT`; const u=d.under.slice().sort((a,b)=>rr(b)-rr(a));
  const sh={}; u.forEach(x=>{const c=CL(x.cls); sh[c]=(sh[c]||0)+1;});
  return `${r.name} | ${r.file} | [${r.list}] | ${d.nUnder} under-built (t ${d.nT} / c ${d.nC}) of ${d.nb} | worst: ${u.slice(0,3).map(x=>x.bi+' '+x.tags+' '+x.cls+'/'+(x.seam||'-')+' '+fx(rr(x))+' '+gov(x)).join('; ')||'-'} | by class: ${Object.entries(sh).map(([k,v])=>k+' '+v).join(', ')||'-'}`; };
p(''); p('== 1) PER BUILD (plane_lists order): name | file | [list] | n under-built (tension / compression) of nb | worst 3 (beam, end tags, cls/seam, asked/ceiling, governing case (t|c)) | share by class ==');
R.forEach(r=>p(line(r)));
p(''); p('== 2) FLEET BY CLASS (a member counted once, at its worse direction) ==');
p('class | builds affected | members | median ratio | max ratio (build, beam) | governing cases');
for(const c of ['tail','wing','fus','cabane','gear','other']){ const ms=[]; ok.forEach(r=>r.d.under.forEach(x=>{ if(CL(x.cls)===c) ms.push({r,x}); }));
  if(!ms.length){ p(`${c} | 0 | 0 | - | - | -`); continue; }
  const bs=new Set(ms.map(m=>m.r.file)); const mx=ms.reduce((a,b)=>rr(b.x)>rr(a.x)?b:a); const cc={}; ms.forEach(m=>{const g=GRP(govCase(m.x)); cc[g]=(cc[g]||0)+1;});
  p(`${c} | ${bs.size} | ${ms.length} | ${fx(med(ms.map(m=>rr(m.x))))} | ${fx(rr(mx.x))} (${mx.r.name}, ${mx.x.bi} ${mx.x.tags}) | ${Object.entries(cc).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v).join(', ')}`); }
const otherCls=new Set(); ok.forEach(r=>r.d.under.forEach(x=>{ if(CL(x.cls)==='other') otherCls.add(x.cls); })); p('("other" holds cls: '+([...otherCls].join(', ')||'none')+')');
const isVal=r=>r.list==='reproduction'||/archaeopteryx|pc-?6|pilatus|porter/i.test(r.file+' '+r.name);
const isUser=r=>/^builds\/player\//.test(r.file)||/chinook_modified|dc-?3/i.test(r.file+' '+r.name);
p(''); p('== 3a) THE VALIDATED SET (the reproduction list = REAL-FIGURES\' types, + the Archaeopteryx + the PC-6) =='); R.filter(isVal).forEach(r=>p(line(r)));
p(''); p('== 3b) THE USER\'S OWN CARDS (builds/player/*, chinook_modified, the DC-3 study) =='); R.filter(r=>isUser(r)&&!isVal(r)).forEach(r=>p(line(r)));
p(''); p('== 4) TAIL JOINTS (cls tail, seam fitting, an end on an S* fuselage node): each build\'s worst, sorted ==');
p('ratio | build | file | beam | end tags | asked T / fuP kN | asked C / fcP kN | governing | tail joints in the build (under-built)');
tailWorstPer.forEach(({r,w,x})=>p(`${fx(x)} | ${r.name} | ${r.file} | ${w.bi} | ${w.tags} | ${(w.askT/1000).toFixed(2)} / ${(w.fuP/1000).toFixed(2)} | ${(w.askC/1000).toFixed(2)} / ${(w.fcP/1000).toFixed(2)} | ${gov(w)} | ${r.d.tailJ.length} (${r.d.tailJ.filter(t=>rr(t)>1).length})`));
p('builds with no such tail joint: '+(ok.filter(r=>!r.d.tailJ.length).map(r=>r.name).join(', ')||'none'));
p(''); p(`TOTALS: ${ok.length} builds certified; ${affected.length} with under-built members; ${ok.reduce((a,r)=>a+r.d.nUnder,0)} under-built members (t ${ok.reduce((a,r)=>a+r.d.nT,0)}, c ${ok.reduce((a,r)=>a+r.d.nC,0)}); ${allTail.length} tail joints, ${allTail.filter(a=>a.x>1).length} under-built.`);
console.log(out.join('\n'));
