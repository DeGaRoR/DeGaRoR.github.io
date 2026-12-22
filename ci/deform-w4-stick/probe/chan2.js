// reads CH lines; per piece: the fastest nodes (how often each is in the top 5, contact or not, adjacent by a member to a contact),
// per contact node: frames in contact, Fn stats and its sign changes about its mean, hold substeps, clamped share, flips/s
const fs = require('fs'); const [,, file, libdir, label] = process.argv;
const L = require(libdir + '/_treecrash_lib.js');
const F = fs.readFileSync(file, 'utf8').split('\n').filter(l => l.startsWith('CH ')).map(l => JSON.parse(l.slice(3)));
const by = {}; for (const r of F) (by[r.k + ' ' + r.piece] = by[r.k + ' ' + r.piece] || []).push(r);
for (const [key, R] of Object.entries(by)) {
  const k = R[0].k, def = L.defOf(k), adj = def.nodes.map(() => new Set()); for (const b of def.beams) { adj[b.a].add(b.b); adj[b.b].add(b.a); }
  const idx = id => +id.split('#')[1];
  const T = R[R.length - 1].t - R[0].t;
  console.log(`\n=== ${label}: ${key} (pc ${R[0].q}, ${R[0].n} nodes at t=12; ${R.length} frames, t ${R[0].t}..${R[R.length-1].t} s) ===`);
  const top = {}; for (const r of R) r.fast.forEach((x, j) => { const o = top[x.id] = top[x.id] || { n: 0, first: 0, c: 0, smax: 0, ssum: 0 }; o.n++; if (j === 0) o.first++; o.c += x.c; o.smax = Math.max(o.smax, x.s); o.ssum += x.s; });
  const contactIds = new Set(R.flatMap(r => r.cont.map(c => c.id)));
  console.log('fastest nodes (frames in the top 5 / as the fastest; frames it was a ground contact; mean/max speed m/s; a member to a contact node?):');
  for (const [id, o] of Object.entries(top).sort((a, b) => b[1].n - a[1].n).slice(0, 10)) { const nb = [...adj[idx(id)]].map(j => def.nodes[j].tag + '#' + j).filter(t => contactIds.has(t));
    console.log(`  ${id}: top5 ${o.n}, fastest ${o.first}; contact ${o.c}; speed mean ${(o.ssum / o.n).toFixed(4)} max ${o.smax.toFixed(4)}; members to contacts: ${nb.join(' ') || 'none'}`); }
  const mx = R.map(r => r.fast[0].s); console.log(`  the piece's fastest speed: mean ${(mx.reduce((a, b) => a + b, 0) / mx.length).toFixed(4)}, max ${Math.max(...mx).toFixed(4)}, last 1 s mean ${(mx.slice(-60).reduce((a, b) => a + b, 0) / 60).toFixed(4)} m/s`);
  console.log('contact nodes (in contact = the ground pass computed an Fn this frame):');
  for (const id of contactIds) { const rows = R.map(r => r.cont.find(c => c.id === id)).filter(Boolean);
    const fn = rows.map(c => c.fn), m = fn.reduce((a, b) => a + b, 0) / fn.length, sd = Math.sqrt(fn.reduce((a, b) => a + (b - m) ** 2, 0) / fn.length);
    let sc = 0; for (let i = 1; i < fn.length; i++) if (Math.sign(fn[i] - m) !== Math.sign(fn[i - 1] - m)) sc++;
    const vy = rows.map(c => c.vy); let vsc = 0; for (let i = 1; i < vy.length; i++) if (Math.sign(vy[i]) !== Math.sign(vy[i - 1])) vsc++;
    const nsub = rows.reduce((a, c) => a + c.nsub, 0), ncl = rows.reduce((a, c) => a + c.ncl, 0), fl = rows.length ? rows[rows.length - 1].flip - rows[0].flip : 0;
    const stF = rows.filter(c => c.st).length, clF = rows.filter(c => c.cl).length; let fflip = 0; for (let i = 1; i < rows.length; i++) if (rows[i].st && rows[i - 1].st && rows[i].cl !== rows[i - 1].cl) fflip++;
    const sp = rows.map(c => c.sp);
    console.log(`  ${id}: in contact ${rows.length}/${R.length} frames; Fn mean ${m.toFixed(1)} N, sd ${sd.toFixed(1)} (${(100 * sd / (m || 1)).toFixed(0)} %), min ${Math.min(...fn).toFixed(1)}, max ${Math.max(...fn).toFixed(1)}, crossings of its mean ${(sc / T).toFixed(1)}/s; v_y sign changes ${(vsc / T).toFixed(1)}/s; slide speed mean ${(sp.reduce((a, b) => a + b, 0) / sp.length).toFixed(4)} max ${Math.max(...sp).toFixed(4)} m/s` +
      (nsub || stF ? `; under 0.2 m/s (the stick law): in it ${stF} frames (${nsub} substeps), slid (Fm > 0.8 Fn) ${ncl} substeps, stuck ${nsub - ncl} (slid share ${(100 * ncl / (nsub || 1)).toFixed(1)} %), sliding at the frame's last substep in ${clF} frames; stick<->slide flips ${fl} over ${T.toFixed(2)} s = ${(fl / T).toFixed(1)}/s (substep), ${(fflip / T).toFixed(1)}/s (frame to frame)` : '; (no hold on this ref)')); }
}
