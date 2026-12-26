// deform-standdiag (A0 26 Dec, the live standing yields): WHY a stamped plane yields at the spawn - the touchdown's
// overshoot against a stamp the static load stays under, or a stamp under the static load / a normal landing.
// The certificate stamped as the bench hands the flight, params.damageProbe on (nothing yields; every member's peak
// force over its stamped limit, tension and compression): phase A the first 3 s from the spawn (the drop onto the
// springs), phase B the settled 9 s after, phase C a touchdown at 1.0 m/s sink from the settled pose (every node's
// vertical speed set to -1.0), 3 s. Per phase the worst six members: tags, class, seam, peak/limit, the stamp and the
// certificate's envelope. Also the spawn's least wheel clearance. Run from flyDiy: node diag.js <card.json>
const path = require('path'), C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const L = require(path.resolve('tools/_treecrash_lib.js'));
const f = process.argv[2];
const spec = LB.loadBuild(path.resolve(f)).spec, d0 = C.buildGen(spec);
const cert = C.genCertify(d0, { world: null });
const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true, damageProbe: true }), cert });
const F = L.flatWorld(0), sim = C.makeSim(d, F.W); sim.reset(0);
C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
const n = d0.nodes, tg = i => n[i].tag || i;
let clr = Infinity; for (let i = 0; i < sim.n; i++) if (sim.r && sim.r[i] > 0) clr = Math.min(clr, sim.p[i * 3 + 1] - sim.r[i]);
const PK = sim.damagePeak();
const W = d0.nodes.reduce((a, x) => a + x.m * 9.81, 0);
function worst(label) {
  const rows = [];
  for (let bi = 0; bi < sim.beams.length; bi++) { const t = PK.t[bi], c = PK.c[bi], r = Math.max(t, c); if (r > 0.3) rows.push([r, bi, t >= c ? 't' : 'c']); }
  rows.sort((a, b) => b[0] - a[0]);
  console.log(label + ': ' + rows.filter(x => x[0] >= 1).length + ' members past 1.0; worst six:');
  for (const [r, bi, k] of rows.slice(0, 6)) { const b = sim.beams[bi];
    console.log('   ' + r.toFixed(2) + ' ' + k + ' ' + tg(b.a) + '-' + tg(b.b) + ' ' + b.cls + ' ' + (b.seam || 'member') + ' | stamp t ' + (+b.fyP).toFixed(0) + ' c ' + (+b.fcP).toFixed(0) +
      ' N | cert Ft ' + (+(cert.Ft[bi] || 0)).toFixed(0) + ' Fc ' + (+(cert.Fc[bi] || 0)).toFixed(0) + ' N (W ' + W.toFixed(0) + ' N)'); }
  PK.t.fill(0); PK.c.fill(0);
}
const run = s => { for (let k = 0; k < Math.round(s * 60); k++) sim.step(1 / 60); };
console.log('CARD ' + path.basename(f) + ' | nb ' + sim.beams.length + ' | spawn least wheel clearance ' + (clr * 100).toFixed(1) + ' cm | W ' + W.toFixed(0) + ' N | cert ' + !!(sim.cert && sim.cert()));
run(3); worst('A spawn drop 0-3 s');
run(9); worst('B settled 3-12 s');
for (let i = 0; i < sim.n; i++) sim.v[i * 3 + 1] -= 1.0;
run(3); worst('C touchdown 1.0 m/s sink');
