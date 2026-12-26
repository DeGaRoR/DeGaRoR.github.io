// GATE W15PRESET (W15-PRESET, A0 26 Dec: "a preset must never change where the pilot goes"). Brutus-3's campaign: at the
// Plateau (w15, from the stand) the C172 on the Gamer preset taxied 370 m west down the strip and never left in 420 s;
// on Retro it rolled from the east end in 43-75 s. The runway model's climb-out cone read what the PAGE had drawn - the
// viewer's forest fill (world.treeHits) and every record the page registered (houses, props, parked aeroplanes, traffic:
// what the preset streams) - so the take-off direction and the line-up moved with the preset. 43_pilot plans it on the
// COOKED set now (planWorld: the woodland's canopyH and the world's own 'settle' records).
//
// THE ROWS, every listed land strip of the island (jolene), the C172 placed on the strip as the game places it:
//   (a) THE SAME LINE-UP on the cooked world and on the cooked world + a heavy DRAWN set (the Gamer stand-in: 30 m boxes
//       tagged 'prop' and a wall of trunks on world.treeHits, 150-600 m past the end the plain run departs toward):
//       the roll begins within 5 m of the same point and runs the same way
//   (b) Plateau w15 FROM ITS STAND (the reported start): the same line-up point both ways
//   (c) THE GATE'S TEETH: the same clutter tagged 'settle' (cooked) turns at least one strip round - the drawn set is
//       strong enough to have moved the old planner, so (a) passing is the filter's doing, not a weak stand-in
//
// usage: node tools/_w15preset_check.js [--only=<aerodrome id>[,..]] [--show]
'use strict';
const path = require('path');
const T = __dirname;
const PT = require(path.join(T, 'pilot_trace.js'));
const C = require(path.join(T, 'flight_core.js'));
const argv = process.argv.slice(2);
const SHOW = argv.includes('--show');
const ONLY = (argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

let fails = 0, oks = 0;
const check = (ok, what, detail) => { if (ok) oks++; else fails++; console.log((ok ? '  ok ' : '  FAIL ') + what + (detail ? '  (' + detail + ')' : '')); };

// one start: the pilot until 4 s into its ROLL. -> { p0: [x, z] where the roll began, u: [ux, uz] its way, t } | { err }
const STOP = new Error('stop');
function rollOf(from, mod, stand) {
  let r = null, t0 = null;
  try {
    PT.runTrace({ key: 'c172', world: 'jolene', from, to: from, max: stand ? 300 : 150, quiet: true, stand: !!stand, worldMod: mod, probeEvery: true,
      probe: (ap, sim, t) => {
        const cg = sim.cgPos();
        if (t0 === null && ap.phase === 'ROLL') { t0 = t; r = { p0: [cg[0], cg[2]], t: Math.round(t) }; }
        else if (t0 !== null && t > t0 + 4) {
          const dx = cg[0] - r.p0[0], dz = cg[2] - r.p0[1], d = Math.hypot(dx, dz) || 1;
          r.u = [dx / d, dz / d]; throw STOP;
        }
      } });
  } catch (e) { if (e !== STOP) return { err: (e && e.message) || String(e) }; }
  return r && r.u ? r : { err: r ? 'rolled under 4 s' : 'never rolled' };
}

// the clutter past the end the plain roll runs toward: a field of 30 m boxes and a wall of 25 m trunks, 150-600 m out
function clutter(a, u, tag) {
  return W => {
    const OB = C.OBSTACLES, sh = OB.box(12, 12, 30, 1.0), trunks = [];
    const ex = a.x + u[0] * a.len / 2, ez = a.z + u[1] * a.len / 2, vx = -u[1], vz = u[0];
    for (let s = 150; s <= 600; s += 50) for (let c = -60; c <= 60; c += 20) {
      const x = ex + u[0] * s + vx * c, z = ez + u[1] * s + vz * c, y = W.terrainH(x, z);
      if (W.obstacles) W.obstacles.add({ x, z, yaw: 0, y0: y, shape: sh, tag });
      trunks.push(x + vx * 8, z + vz * 8, y, 0.4, y + 25);
    }
    if (tag !== 'settle' && W.treeHits) W.treeHits.set('w15preset-drawn', trunks);
    return W;
  };
}

const W0 = require(path.join(T, 'island_node.js')).islandWorld('jolene', { premises: require('fs').readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const strips = W0.aerodromes.filter(a => a.kind !== 'water' && a.kind !== 'meadow' && a.surface !== 4 && a.len > 0 && (!ONLY.length || ONLY.includes(a.id)));
console.log('W15PRESET: ' + strips.length + ' land strips of jolene, the C172 (the cooked world vs + a drawn set past the departure end)');
let turned = 0, tried = 0;
for (const a of strips) {
  const r0 = rollOf(a.id, null);
  if (r0.err) { console.log('  -- ' + a.id + ': no plain roll (' + r0.err + '), not judged'); continue; }
  const r1 = rollOf(a.id, clutter(a, r0.u, 'prop'));
  const same = !r1.err && Math.hypot(r1.p0[0] - r0.p0[0], r1.p0[1] - r0.p0[1]) <= 5 && (r1.u[0] * r0.u[0] + r1.u[1] * r0.u[1]) > 0.9;
  check(same, '(a) ' + a.id + ': the same line-up with a drawn set past its departure end',
    r1.err ? r1.err : 'roll at ' + r0.p0.map(Math.round) + ' vs ' + r1.p0.map(Math.round) + ', way ' + r0.u.map(v => v.toFixed(2)) + ' vs ' + r1.u.map(v => v.toFixed(2)));
  const r2 = rollOf(a.id, clutter(a, r0.u, 'settle')); tried++;
  const moved = r2.err || Math.hypot(r2.p0[0] - r0.p0[0], r2.p0[1] - r0.p0[1]) > 5 || (r2.u[0] * r0.u[0] + r2.u[1] * r0.u[1]) < 0.9;
  if (moved) turned++;
  if (SHOW) console.log('     ' + a.id + ' cooked clutter: ' + (r2.err || 'roll at ' + r2.p0.map(Math.round) + ' way ' + r2.u.map(v => v.toFixed(2))) + (moved ? ' (moved)' : ''));
}
// (b) the reported start: Plateau w15 from its stand
{ const a = W0.aerodromes.find(x => x.id === 'w15');
  if (a && (!ONLY.length || ONLY.includes('w15'))) {
    const s0 = rollOf('w15', null, true);
    const s1 = s0.err ? s0 : rollOf('w15', clutter(a, s0.u, 'prop'), true);
    check(!s0.err && !s1.err && Math.hypot(s1.p0[0] - s0.p0[0], s1.p0[1] - s0.p0[1]) <= 5,
      '(b) w15 from the stand (the Gamer report): the same line-up point with the drawn set', s0.err || s1.err || 'roll at ' + s0.p0.map(Math.round) + ' vs ' + s1.p0.map(Math.round) + ' (t ' + s0.t + ' / ' + s1.t + ' s)');
  } }
// (c) the teeth
check(!tried || turned > 0, '(c) the same clutter as COOKED solids moves the line-up on at least one strip (the drawn set would have moved the old planner)', turned + ' of ' + tried + ' moved');
console.log('W15PRESET: ' + oks + ' ok, ' + fails + ' failed');
console.log('GATE W15PRESET: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exitCode = fails ? 1 : 0;
