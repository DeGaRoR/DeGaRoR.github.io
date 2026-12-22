const fs=require('fs');const [,,file,ref]=process.argv;const F=fs.readFileSync(file,'utf8').split('\n').filter(l=>l.startsWith('W3 ')).map(l=>JSON.parse(l.slice(3)));
const ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])))*180/Math.PI;
console.log(`##### ${ref}: metal nosein, scheme inh, frames f${F[0].f}..f${F[F.length-1].f} (t ${F[0].t}..${F[F.length-1].t} s) #####`);
console.log('\n(1) piece 1 at f13-f20:');let last='';for(const w of F.filter(w=>w.f>=13&&w.f<=20)){const p=w.pcs[1];const s=p?p.n+' nodes: '+(p.tags||[]).join(' '):'no piece 1';console.log(`  f${w.f} t${w.t}: `+(s===last?'(same '+p.n+' nodes as above)':s));last=s;}
console.log('\n(2) per frame: f | t | pieces | broken | angle PQ0-PQ1 | PQ1 step from the previous frame | PQ1 vs PQ1 at its first frame | PQ0 step | piece 0: n, det, sv1,sv2,sv3, sv3/sv1 | piece 1: n, det, sv1,sv2,sv3, sv3/sv1   (deg; G as nodeFrames builds it)');
let p1first=null,prev=null;const memb=w=>w.pcs[1]?(w.pcs[1].tags||[]).join(','):'';let m0=null;
const ok=w=>w&&w.pq1&&w.pcs[1]&&w.pcs[1].n>=3;
for(const w of F){if(ok(w)&&!p1first){p1first=w.pq1;m0=memb(w);}
 const st=ok(prev)&&ok(w)?ang(prev.pq1,w.pq1).toFixed(3):'-',s0=prev&&prev.pq0&&w.pq0?ang(prev.pq0,w.pq0).toFixed(3):'-',vf=p1first&&ok(w)?ang(p1first,w.pq1).toFixed(3):'-';
 const pp=k=>{const p=w.pcs[k];return p?`${p.n}, ${p.det<0?'NEG':'pos'} ${p.det}, ${p.sv.join(',')}, ${p.cond}`:'-';};
 console.log(`  ${w.f} | ${w.t} | ${w.nP} | ${w.broken} | ${w.pq01??'-'} | ${st} | ${vf} | ${s0} | ${pp(0)} | ${pp(1)}${w.pcs[1]&&memb(w)!==m0?'  [piece-1 membership changed vs its first frame]':''}`);prev=w;}
const P1=F.filter(ok);const neg=P1.filter(w=>w.pcs[1].det<0).length;const st=[];const st0=[];for(let i=1;i<F.length;i++)if(F[i].pq0&&F[i-1].pq0)st0.push(ang(F[i-1].pq0,F[i].pq0));for(let i=1;i<F.length;i++)if(ok(F[i])&&ok(F[i-1]))st.push(ang(F[i-1].pq1,F[i].pq1));
console.log(`\n  summary: piece 1 det<0 in ${neg} of ${P1.length} frames; piece 0 det<0 in ${F.filter(w=>w.pcs[0].det<0).length} of ${F.length}; min sv3/sv1 piece 1 ${Math.min(...P1.map(w=>w.pcs[1].cond)).toExponential(3)}; largest one-frame PQ1 step ${Math.max(...st).toFixed(3)} deg, median ${st.slice().sort((a,b)=>a-b)[Math.floor(st.length/2)].toFixed(3)} deg; angle PQ0-PQ1 over those frames ${Math.min(...P1.map(w=>w.pq01))}..${Math.max(...P1.map(w=>w.pq01))} deg; largest one-frame PQ0 step ${Math.max(...st0).toFixed(3)} deg, median ${st0.slice().sort((a,b)=>a-b)[Math.floor(st0.length/2)].toFixed(3)} deg (all stats over frames where piece 1 has >= 3 nodes; before that PQ[1] is not fitted - nodeFrames keeps a piece of < 3 nodes off the Horn fit)`);
console.log('\n(3) node turns NF.q vs PQ[1] (and vs PQ[0]): f | t | '+(F.find(w=>w.nodeVsPQ1)||{nodeVsPQ1:[]}).nodeVsPQ1.map(x=>x.id).join(' | '));
for(const w of F)if(w.nodeVsPQ1)console.log(`  ${w.f} | ${w.t} | `+w.nodeVsPQ1.map(x=>`pc${x.pc} brk${x.brk} vsPQ1 ${x.ang} vsPQ0 ${x.angPQ0}`).join(' | '));
console.log('\n(4) the covering triangles t1558-t1560 of the body cover group(s): held-from frame, and the biggest angle between its corners\' onNodes turns over 0-1 s');
const keys=[...new Set(F.flatMap(w=>w.tris.map(x=>x.gi+':'+x.t)))];
for(const k of keys){const S=F.map(w=>({w,x:w.tris.find(x=>x.gi+':'+x.t===k)})).filter(z=>z.x);const h=S.find(z=>z.x.held);const mx=S.reduce((a,z)=>z.x.maxAng>a.x.maxAng?z:a,S[0]);
 console.log(`  group ${k.split(':')[0]} t${k.split(':')[1]}: held from ${h?'f'+h.w.f+' (t '+h.w.t+' s)':'never (to 1 s)'}; corners' pieces (vp) at first ${S[0].x.vps.join(',')} / last ${S[S.length-1].x.vps.join(',')}; biggest corner-turn angle ${mx.x.maxAng} deg at f${mx.w.f} (t ${mx.w.t}); dead ${[...new Set(S.map(z=>z.x.dead))].join(',')}`);
 console.log('    per frame maxAng: '+S.map(z=>`f${z.w.f}:${z.x.maxAng}${z.x.held?'H':''}`).join(' '));}
