// DEFORM DIAG (work branch, never to land): what but the wheels touches when the metal Cessna drops onto its wheels
'use strict';
const path = require('path'), L = require(path.join(__dirname, '..', '_treecrash_lib.js')); L.core();
const d = L.defOf('metal', { cert: true }), wh = new Set([].concat(d.refs.mains || [], d.refs.tw >= 0 ? [d.refs.tw] : []));
const cm = x => (100 * x).toFixed(1);
console.log('refs mains ' + JSON.stringify(d.refs.mains) + ' tw ' + d.refs.tw + ' pod ' + JSON.stringify(d.spec.pod || (d.spec.cargo && d.spec.cargo.pod) || null));
for (const sink of [1.5, 2.0, 2.5, 3.048, 4, 6]) {
  const low = new Map(), st = new Map(); let t0 = null, first = null, axMin = Infinity, y0 = null;
  const r = L.hardLanding('metal', { cert: true, sink, frames: sink > 5 ? 480 : 240,
    onStart: sim => { t0 = sim.t; y0 = sim.cgPos()[1]; for (let i = 0; i < sim.n; i++) st.set(i, sim.p[i*3+1]); },
    onFrame: sim => { const ax = sim.axes()[0], pitch = Math.asin(-ax[1]) * 57.2958;
      axMin = Math.min(axMin, sim.cgPos()[1] - y0);
      for (let i = 0; i < sim.n; i++) { if (wh.has(i)) continue; const y = sim.p[i*3+1] - (sim.r[i] - (d.nodes[i].so || 0));
        if (y < 0) { if (first === null) first = sim.t - t0; const o = low.get(i); if (!o || y < o.y) low.set(i, { y, t: sim.t - t0, pitch, n: (o ? o.n : 0) + 1 }); else o.n++; } } } });
  const D = r.dmg;
  console.log(`sink ${sink}: g ${r.gMax.toFixed(2)} yields ${D.yields} breaks ${D.breaks} crashed ${D.crashed} | the CG down ${cm(-axMin)} cm | first touch ${first === null ? 'none' : first.toFixed(3) + ' s'}`);
  for (const [i, o] of [...low].sort((a, b) => a[1].y - b[1].y).slice(0, 8)) { const nd = d.nodes[i];
    console.log(`    node ${i} ${nd.tag || '-'} at [${nd.p.map(x => x.toFixed(2)).join(', ')}] r ${nd.r || 0} m ${nd.m.toFixed(2)}: ${cm(o.y)} cm at ${o.t.toFixed(3)} s (pitch ${o.pitch.toFixed(1)}), ${o.n} frames; standing ${cm(st.get(i))} cm up`); }
}
console.log('DROP DONE');
