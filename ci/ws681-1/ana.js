const fs=require('fs'),path=require('path');const dir=process.argv[2],mode=process.argv[3];const L=[];const p=(...a)=>L.push(a.join(' '));
for(const c of ['c172','cub','dc3']){const S={};for(const s of ['ma','br_fp1','br_fp0']){const f=path.join(dir,`${c}_${s}_${mode}.json`);if(fs.existsSync(f))S[s]=JSON.parse(fs.readFileSync(f));}
 if(!S.br_fp1)continue;const sc=S.br_fp1.scn;p(`== ${c} (${S.br_fp1.card}); Vso ${S.br_fp1.vso.toFixed(2)} m/s; scenarios: (a) sink ${sc.a?sc.a.sink:'-'} m/s at Vso forward ${sc.aNote||''}; (b) 7 m/s down, 18 forward; (c) ${sc.c?(sc.c.gap>1?'drop '+sc.c.gap+' m':'flat drop '+sc.c.sink+' m/s, no forward speed'):'-'}`);
 for(const k of ['none','a','b','c']){const r=S.br_fp1.runs[k];if(!r)continue;const e=r.end;
  const ms=['ma','br_fp1','br_fp0'].map(s=>S[s]&&S[s].runs[k]?S[s].runs[k].msMed.toFixed(2):'-').join(' / ');
  const same=['ma','br_fp0'].map(s=>S[s]&&S[s].runs[k]?(S[s].runs[k].pHash===r.pHash&&JSON.stringify(S[s].runs[k].end)===JSON.stringify(e)?'same':'DIFFERS'):'-');
  let line=`  ${k==='none'?'no impact':'('+k+')'}: impact y${r.atImpact.yields} b${r.atImpact.breaks}${r.atImpact.crashed?' crashed':''}; after 60 s y${e.yields} b${e.breaks} (${e.broken.length} broken, ${e.yielded.length} yielded members), V ${r.V.toFixed(2)} m/s; median ms master / branch / branch flatPost:false ${ms}; end state branch vs master ${same[0]}, vs flatPost:false ${same[1]}`;
  if(r.frames){const F=r.frames,pc=x=>(100*x/F.n).toFixed(0)+'%';line+=`\n      frames: armed ${pc(F.armed)} (${Object.entries(F.armedWhy).map(([t,n])=>t+' '+pc(n)).join(', ')||'-'}), postLive ${pc(F.postLive)} (${Object.entries(F.postLiveWhy).filter(x=>x[1]).map(([t,n])=>(t==='sup'?'nSup && (armed || breaks)':t)+' '+pc(n)).join(', ')||'-'}), occRec ${pc(F.occRec)}, the flat pass ran ${pc(F.flatPass)}`;
   for(const s of ['ma','br_fp0']){const q=S[s]&&S[s].runs[k]&&S[s].runs[k].frames;if(q&&(q.armed!==F.armed||q.postLive!==F.postLive||q.flatPass!==F.flatPass))line+=`\n      ${s}: armed ${q.armed} postLive ${q.postLive} flat ${q.flatPass}`;}}
  p(line);}}
console.log(L.join('\n'));
