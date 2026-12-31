// birdq-4 (FLIGHTQ base red): WHY THE BIRDMAN DECELERATES AT 6 m/s since WS-068 (00251b5d22, the pusher mount braced to a
// second ring). Flies part 4's fly() exactly, in the tree given, and logs the take-off roll every 0.5 s to 12 s: V, the
// acceleration, the thrust, the pitch, the pilot's controls, the wheels on the ground, the damage; then every finite scalar
// of sim.out at 7.5 s and the card's build figures (mass, nodes, beams, the engine's bearers), so two trees diff line by line.
//   node diag.js <flyDiy dir>
const path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
try { require(path.join(T, 'pilot_trace.js')).loadPanel(); } catch (e) { /* no panel */ }
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const f = (x, n = 2) => (typeof x === 'number' && isFinite(x)) ? x.toFixed(n) : String(x);
const Bd = LB.loadBuild(path.join(FD, 'tools/fixtures/test_copies/build_v10_birdman_2026-09-18.json'));
const def = C.buildGen(Bd.spec), W = C.makeWorld(), sim = C.makeSim(def, W); sim.reset(0);
// the build
const nodes = def.nodes || [], beams = def.beams || [];
let M = 0, cx = 0, cy = 0; for (const n of nodes) { const m = n.m || n.mass || 0; M += m; if (n.p) { cx += m * n.p[0]; cy += m * n.p[1]; } }
console.log('BUILD nodes ' + nodes.length + ' beams ' + beams.length + ' node mass ' + f(M, 1) + ' kg, CG x ' + f(cx / (M || 1), 3) + ' y ' + f(cy / (M || 1), 3));
const E = (def.refs && def.refs.engine) || [];
for (const e of E) {
  const bs = beams.filter(b => b.a === e || b.b === e);
  console.log('ENGINE node ' + e + ' ' + (nodes[e] && nodes[e].tag) + ' at ' + (nodes[e] && nodes[e].p || []).map(v => f(v, 3)).join(',') + ' bearers ' + bs.length + ': ' +
    bs.map(b => { const o = b.a === e ? b.b : b.a; return (nodes[o] && nodes[o].tag || o) + '@' + (nodes[o] && nodes[o].p || []).map(v => f(v, 2)).join(','); }).join(' | ').slice(0, 900));
}
const ps = Object.keys(def.params || {}).filter(k => typeof def.params[k] === 'number').sort();
console.log('PARAMS ' + ps.map(k => k + '=' + f(def.params[k], 4)).join(' ').slice(0, 2500));
for (let i = 0; i < 600; i++) sim.step(1 / 60);
const ap = C.makePilot(sim, def, W);
let lastV = 0, lastT = 0, dumped = false;
console.log('ROLL   t | phase | V | acc | thrust N | pitch deg | thr de dr brake | wheels | damage');
for (let s = 0; s < 12 * 60; s++) {
  ap.update(1 / 60); sim.step(1 / 60);
  const t = (s + 1) / 60, v = sim.cgVel ? sim.cgVel() : [0, 0, 0], V = Math.hypot(v[0], v[2]), o = sim.out || {};
  if (s % 30 === 29) {
    const ctl = sim.ctl || {}, d = sim.damage ? sim.damage() : null, wg = sim.wheelsOnGround ? sim.wheelsOnGround() : '-';
    const dm = d ? Object.keys(d).filter(k => d[k] && typeof d[k] !== 'object').map(k => k + '=' + d[k]).join(',') : '-';
    console.log('  ' + f(t, 1).padStart(4) + ' | ' + ap.phase + ' | ' + f(V) + ' | ' + f((V - lastV) / (t - lastT || 1)) + ' | ' + f(o.thrust, 0) + ' | ' +
      f((o.pitch || 0) * 180 / Math.PI, 1) + ' | ' + [ctl.thr, ctl.de, ctl.dr, ctl.brake].map(x => f(x, 2)).join(' ') + ' | ' + wg + ' | ' + (dm || '-'));
    lastV = V; lastT = t;
  }
  if (!dumped && t >= 7.5) {
    dumped = true;
    const ks = Object.keys(o).sort(), sc = [];
    for (const k of ks) { const x = o[k]; if (typeof x === 'number' && isFinite(x)) sc.push(k + '=' + f(x, 4)); else if (Array.isArray(x) && x.length && x.length <= 8 && x.every(y => typeof y === 'number')) sc.push(k + '=[' + x.map(y => f(y, 3)).join(',') + ']'); }
    console.log('OUT@7.5 ' + sc.join(' '));
  }
  if (sim.stats && sim.stats().bad) { console.log('BAD at ' + f(t, 1)); break; }
}
console.log('VERDICTS ' + (ap.report.verdicts || []).map(x => x.t + ' ' + x.code + (x.note ? ': ' + x.note : '')).join(' || ').slice(0, 900));
