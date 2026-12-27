// deform-mount probe: a wing-engine card's mount, base vs variants. The flight's fingerprint (nodes, members, the mass,
// sum k, sum L0 - a lump flag changes none of them) and the damage probe (params.damageProbe: nothing yields, each
// member's peak over its limit): stamped - A the spawn 0-3 s, B settled 3-12 s, C a 1 m/s touchdown from rest 3 s;
// raw (no certificate) - B. The worst four per phase. Run from flyDiy: node mprobe.js <card.json>
const path = require('path'), C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const L = require(path.resolve('tools/_treecrash_lib.js'));
const f = process.argv[2];
const spec = LB.loadBuild(path.resolve(f)).spec, d0 = C.buildGen(spec);
let M = 0, K = 0, L0 = 0; for (const nd of d0.nodes) M += nd.m; for (const b of d0.beams) { K += b.k || 0; L0 += b.L0 || 0; }
const lump = (d0.parts && d0.parts.dmg && d0.parts.dmg.lump || []).length;
console.log('CARD ' + path.basename(f) + ' | FLIGHT n ' + d0.nodes.length + ' nb ' + d0.beams.length + ' m ' + M.toFixed(3) + ' k ' + K.toExponential(9) + ' L0 ' + L0.toFixed(6) + ' | lumped ' + lump);
const tg = i => d0.nodes[i].tag || i;
for (const stamped of [true, false]) {
  const cert = stamped ? C.genCertify(d0, { world: null }) : null;
  const d = Object.assign({}, d0, { params: Object.assign({}, d0.params, { damage: true, damageProbe: true }) });
  if (cert) d.cert = cert;
  const F = L.flatWorld(0), sim = C.makeSim(d, F.W); sim.reset(0);
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  const PK = sim.damagePeak();
  const worst = label => {
    const rows = [];
    for (let bi = 0; bi < sim.beams.length; bi++) { const r = Math.max(PK.t[bi], PK.c[bi]); if (r > 0.3) rows.push([r, bi, PK.t[bi] >= PK.c[bi] ? 't' : 'c']); }
    rows.sort((a, b) => b[0] - a[0]);
    console.log('  ' + (stamped ? 'stamped ' : 'raw     ') + label + ': past 1.0 ' + rows.filter(x => x[0] >= 1).length + ' | ' +
      rows.slice(0, 4).map(([r, bi, k]) => { const b = sim.beams[bi]; return r.toFixed(2) + k + ' ' + tg(b.a) + '-' + tg(b.b) + ' ' + b.cls + (b.seam ? '/' + b.seam : '') + ' lim ' + (+(k === 't' ? b.fyP : b.fcP)).toFixed(0); }).join(' ; '));
    PK.t.fill(0); PK.c.fill(0);
  };
  const run = s => { for (let k = 0; k < Math.round(s * 60); k++) sim.step(1 / 60); };
  run(3); if (stamped) worst('A spawn  '); else PK.t.fill(0), PK.c.fill(0);
  run(9); worst('B settled');
  if (stamped) { for (let i = 0; i < sim.n; i++) sim.v[i * 3 + 1] -= 1.0; run(3); worst('C 1 m/s  '); }
}
