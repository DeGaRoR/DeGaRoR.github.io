const fs=require('fs');const F=fs.readFileSync(process.argv[2],'utf8').split('\n').filter(l=>l.startsWith('S2 ')).map(l=>JSON.parse(l.slice(3)));
const out=[];const p=s=>out.push(s);
p(`metal trunk-2.5 piece #12 (pc ${F[0].piece}, ${F[0].n} nodes, ${F[0].M} kg), frames f${F[0].f}..f${F[F.length-1].f} (t ${F[0].t}..${F[F.length-1].t} s), ${F.length} frames, each printed by the probe right after the frame's WD.step.`);
const a=F[0],b=F[F.length-1];p(`centre of mass: t12 ${a.xc.join(', ')} -> t15 ${b.xc.join(', ')}; net move (mm): ${[0,1,2].map(j=>((b.xc[j]-a.xc[j])*1000).toFixed(2)).join(', ')}`);
// sign analysis
const ser={vcx:F.map(f=>f.vc[0]),vcy:F.map(f=>f.vc[1]),vcz:F.map(f=>f.vc[2]),omx:F.map(f=>f.om[0]),omy:F.map(f=>f.om[1]),omz:F.map(f=>f.om[2])};
const T=F.map(f=>f.t);
for(const [k,s] of Object.entries(ser)){const zc=[];for(let i=1;i<s.length;i++)if(Math.sign(s[i])!==Math.sign(s[i-1])&&s[i]!==0)zc.push(i);
 // half-cycle peaks between crossings
 const seg=[0,...zc,s.length];const pk=[];for(let j=0;j<seg.length-1;j++){let m=0,at=seg[j];for(let i=seg[j];i<seg[j+1];i++)if(Math.abs(s[i])>Math.abs(m)){m=s[i];at=i;}pk.push({t:T[at],v:m});}
 const per=zc.length>2?2*(T[zc[zc.length-1]]-T[zc[0]])/(zc.length-1):null;
 const mean=s.reduce((x,y)=>x+y,0)/s.length;
 p(`${k}: mean ${mean.toExponential(3)}, ${zc.length} sign changes, mean full period (2 x mean crossing gap) ${per==null?'-':per.toFixed(3)+' s'}; half-cycle peaks: ${pk.map(z=>z.t.toFixed(2)+':'+z.v.toFixed(4)).join(' ')}`);
 // per-cycle decay: |peak| ratio of same-sign peaks two apart
 const r=[];for(let j=2;j<pk.length-1;j++)r.push(Math.abs(pk[j].v)/Math.abs(pk[j-2].v));
 if(r.length)p(`   same-sign peak ratios (peak j / peak j-2, interior peaks only): ${r.map(x=>x.toFixed(2)).join(' ')}; median ${r.slice().sort((x,y)=>x-y)[Math.floor(r.length/2)].toFixed(2)}`);}
const om=F.map(f=>Math.hypot(...f.om));p(`|omega| (rad/s): min ${Math.min(...om).toFixed(4)} max ${Math.max(...om).toFixed(4)} mean ${(om.reduce((x,y)=>x+y,0)/om.length).toFixed(4)}; first second ${(om.slice(0,60).reduce((x,y)=>x+y,0)/60).toFixed(4)}, last second ${(om.slice(-60).reduce((x,y)=>x+y,0)/60).toFixed(4)}`);
const vm=F.map(f=>Math.hypot(...f.vc));p(`|v_cm| (m/s): first second mean ${(vm.slice(0,60).reduce((x,y)=>x+y,0)/60).toFixed(4)}, last second ${(vm.slice(-60).reduce((x,y)=>x+y,0)/60).toFixed(4)}`);
// contacts
const cs=new Map();for(const f of F)for(const c of f.cont){let o=cs.get(c.id);if(!o)cs.set(c.id,o={n:0,vh:0,vy:0,maxh:0});o.n++;const h=Math.hypot(c.v[0],c.v[2]);o.vh+=h;o.maxh=Math.max(o.maxh,h);o.vy+=Math.abs(c.v[1]);}
p(`contact nodes (contact-sphere bottom < 1 cm over the ground, the check's height without its wheel term): `+[...cs].map(([id,o])=>`${id} in ${o.n}/${F.length} frames, mean |v_horizontal| ${(o.vh/o.n).toFixed(4)} m/s (max ${o.maxh.toFixed(4)}), mean |v_y| ${(o.vy/o.n).toFixed(4)}`).join('; '));
// contact positions: net horizontal travel can't be read (positions of nodes not printed) -> use integral of v
const disp=new Map();for(let i=1;i<F.length;i++){const dt=F[i].t-F[i-1].t;for(const c of F[i].cont){const o=disp.get(c.id)||[0,0];o[0]+=c.v[0]*dt;o[1]+=c.v[2]*dt;disp.set(c.id,o);}}
p(`contact nodes' horizontal displacement, integrated from their printed velocity over the frames they are in contact (mm, x,z): `+[...disp].map(([id,o])=>`${id} ${(o[0]*1000).toFixed(2)},${(o[1]*1000).toFixed(2)}`).join('; '));
console.log(out.join('\n'));
// per-frame table
const tab=['f | t | v_cm x,y,z (m/s) | omega x,y,z (rad/s) | '+F[0].pick.map(z=>z.id).join(' ')+' (v x,y,z m/s) | contact nodes id:v x,y,z (y_contact m)'];
for(const f of F)tab.push(`${f.f} | ${f.t} | ${f.vc.join(',')} | ${f.om.join(',')} | ${f.pick.map(z=>z.v.join(',')).join(' ')} | ${f.cont.map(c=>c.id+':'+c.v.join(',')+'('+c.y+')').join(' ')}`);
fs.writeFileSync(process.argv[3],tab.join('\n')+'\n');
