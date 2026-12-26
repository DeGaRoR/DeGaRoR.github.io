// deform-touch (A0 26 Dec, the user's "landings are the most likely to deform something"): does a NORMAL touchdown load a
// stamped member past its limit? The certificate stamped as the bench hands the flight, params.damageProbe on (nothing
// yields; each member's peak force over its stamped limit). Per card: parked 4 s (the spawn's peaks thrown away), then
// given the user's touchdown from that settled pose (no lift: a lift would add its own fall to the sink) - forward speed V along the nose and a sink s, every node alike - and 4 s
// stepped. The worst member's peak/limit and its tags per sink (0.5 .. 3 m/s), at V = the log's touchdown speed and at
// V = 0 (a straight drop, the certificate's own frame). Over 1.0 = it yields there. Run from flyDiy:
//   node touch.js <card.json> <V m/s>
const path = require('path'), C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const L = require(path.resolve('tools/_treecrash_lib.js'));
const f = process.argv[2], Vl = +process.argv[3] || 0;
const spec = LB.loadBuild(path.resolve(f)).spec, d0 = C.buildGen(spec);
const cert = C.genCertify(d0, { world: null });
const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true, damageProbe: true }), cert });
const F = L.flatWorld(0), sim = C.makeSim(d, F.W);
const tg = i => d0.nodes[i].tag || i;
const run = s => { for (let k = 0; k < Math.round(s * 60); k++) sim.step(1 / 60); };
console.log('CARD ' + path.basename(f) + ' "' + (spec.name || '') + '" | nb ' + sim.beams.length + ' | V ' + Vl);
for (const V of [Vl, 0]) for (const s of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0]) {
  sim.reset(0); C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  run(4);
  const PK = sim.damagePeak(); PK.t.fill(0); PK.c.fill(0);
  const A = sim.axes(), fx = -A[0][0], fz = -A[0][2], fl = Math.hypot(fx, fz) || 1;
  for (let i = 0; i < sim.n; i++) { sim.v[i * 3] = V * fx / fl; sim.v[i * 3 + 1] = -s; sim.v[i * 3 + 2] = V * fz / fl; }
  run(4);
  const rows = [];
  for (let bi = 0; bi < sim.beams.length; bi++) { const r = Math.max(PK.t[bi], PK.c[bi]); if (r > 0.5) rows.push([r, bi, PK.t[bi] >= PK.c[bi] ? 't' : 'c']); }
  rows.sort((a, b) => b[0] - a[0]);
  const over = rows.filter(x => x[0] >= 1).length;
  console.log('  V ' + String(V).padStart(4) + ' sink ' + s.toFixed(1) + ' | past 1.0: ' + String(over).padStart(3) + ' | ' +
    rows.slice(0, 3).map(([r, bi, k]) => { const b = sim.beams[bi]; return r.toFixed(2) + k + ' ' + tg(b.a) + '-' + tg(b.b) + ' ' + b.cls + (b.seam ? '/' + b.seam : ''); }).join(' ; '));
}
