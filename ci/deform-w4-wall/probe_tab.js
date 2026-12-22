const J=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));const N=J.def.nodes,R=J.def.refs;
const wheel=new Set([...(R.mains||[]),R.tw].filter(x=>x!=null&&x>=0)),eng=new Set(R.engine||[]);
const adj=N.map(()=>[]);J.def.beams.forEach((b,i)=>{adj[b[0]].push(i);adj[b[1]].push(i);});
const cls=i=>wheel.has(i)?'WHEEL':eng.has(i)?'structure(engine)':adj[i].length?'structure':'skin-only';
const nm=i=>(N[i].tag||'?')+'#'+i;
const FR=new Map(J.FR.map(f=>[f.f,f]));
const byF=new Map();for(const L of J.LK){let o=byF.get(L.f);if(!o)byF.set(L.f,o={f:L.f,n:0,n1:0,max:0,L:[]});o.n++;if(L.d>0.01)o.n1++;if(L.d>o.max)o.max=L.d;o.L.push(L);}
const tested=839366, frames=J.FR.length;
console.log(`metal nosein, scheme inh: ${J.LK.length} leak place-frames past 1 mm over ${byF.size} of ${frames} measured frames (check's tested total ${tested})`);
// per-frame series (compact)
console.log('\nper frame (f = the study measure frame count, t = sim time s): leaks past 1 mm / past 1 cm / deepest cm');
console.log([...byF.values()].sort((a,b)=>a.f-b.f).map(o=>`f${o.f}(t${FR.get(o.f).t}) ${o.n}/${o.n1}/${(o.max*100).toFixed(2)}`).join('  '));
// overall dominant nodes
const domOf=L=>L.nodes.slice().sort((a,b)=>b[1]-a[1])[0];
const agg=(Ls)=>{const m=new Map();for(const L of Ls){for(const [i,w] of L.nodes){let o=m.get(i);if(!o)m.set(i,o={i,n:0,w:0,max:0});o.n++;o.w+=w;o.max=Math.max(o.max,L.d);}}return [...m.values()].sort((a,b)=>b.w-a.w);};
const secs=Ls=>{const m={};for(const L of Ls)m[L.sec+' > '+L.csec]=(m[L.sec+' > '+L.csec]||0)+1;return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
const nodeLine=(o,f)=>{const F=FR.get(f);const bk=F?adj[o.i].filter(b=>F.brk.includes(b)):[];return `${nm(o.i)} ${cls(o.i)} piece ${F&&F.pc?F.pc[o.i]:'-'} y ${F?F.y[o.i]:'-'} m, in ${o.n} leaks (summed weight ${o.w.toFixed(1)}), deepest ${(o.max*100).toFixed(2)} cm; members ${adj[o.i].length}, broken now ${bk.length}${bk.length?' ['+bk.map(b=>b+':'+nm(J.def.beams[b][0])+'-'+nm(J.def.beams[b][1])).join(', ')+']':''}`;};
const top=[...byF.values()].sort((a,b)=>b.n-a.n||b.max-a.max).slice(0,10);
console.log('\n=== the 10 worst frames (by leak place count past 1 mm) ===');
for(const o of top){const F=FR.get(o.f);console.log(`\nframe f${o.f} t=${F.t} s: ${o.n} places past 1 mm, ${o.n1} past 1 cm, deepest ${(o.max*100).toFixed(2)} cm; ${F.broken} members broken`);
 console.log('  wall section:layer > covering section:layer (count): '+secs(o.L).slice(0,6).map(([k,v])=>k+' ('+v+')').join('; '));
 const dp=o.L.slice().sort((a,b)=>b.d-a.d).slice(0,3);console.log('  deepest 3: '+dp.map(L=>`${(L.d*100).toFixed(2)} cm ${L.sec} v${L.v} rides ${L.nodes.map(([i,w])=>nm(i)+'('+w+')').join(' ')}; its covering tri ${L.csec} t${L.t} rides ${[...new Set(L.cov.map(x=>x[0]))].map(nm).join(' ')}`).join('\n             '));
 console.log('  nodes ridden by the leaking places (by summed weight, top 6):');for(const x of agg(o.L).slice(0,6))console.log('    '+nodeLine(x,o.f));}
const depth=[...byF.values()].sort((a,b)=>b.max-a.max).slice(0,10);
console.log('\n=== the 10 deepest frames (by deepest place) ===');console.log(depth.map(o=>`f${o.f} t${FR.get(o.f).t}: ${(o.max*100).toFixed(2)} cm (${o.n} past 1 mm, ${o.n1} past 1 cm)`).join('\n'));
console.log('\n=== all frames: nodes ridden by leaking places (summed weight, top 12), class at the last frame ===');
const lastF=J.FR[J.FR.length-1].f;for(const x of agg(J.LK).slice(0,12))console.log('  '+nodeLine(x,lastF));
const W=J.LK.filter(L=>L.nodes.some(([i])=>wheel.has(i)));console.log(`\nleak place-frames riding ANY wheel node (${[...wheel].map(nm).join(',')}): ${W.length} of ${J.LK.length}; riding a node with no member (skin-only): ${J.LK.filter(L=>L.nodes.some(([i])=>!adj[i].length)).length} (no node of this build lacks a member)`);
console.log('all frames by wall section > covering section: '+secs(J.LK).slice(0,10).map(([k,v])=>k+' ('+v+')').join('; '));
console.log('places riding a node on a different piece than the covering triangle (vp != cvp): '+J.LK.filter(L=>L.vp!==L.cvp).length);
