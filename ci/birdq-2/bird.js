// birdq-1 (FLIGHTQ base red, REDS 31 Dec): flies the gate's Birdman exactly as _flightq_check.js part 4's fly() does, in the
// tree given, and says whether it got into the air. For git bisect run: exit 0 = it flew (the gate's premise holds, "good"),
// 1 = it never left the ground ("bad"), 125 = this commit cannot be judged (load / build error).
//   node bird.js <flyDiy dir>
const path = require('path');
const FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
let C, LB;
try {
  try { require(path.join(T, 'pilot_trace.js')).loadPanel(); } catch (e) { /* older trees: no panel */ }
  C = require(path.join(T, 'flight_core.js')); LB = require(path.join(T, '_load_build.js'));
} catch (e) { console.log('SKIP load: ' + String(e && e.message || e).slice(0, 200)); process.exit(125); }
const t0 = Date.now();
let R, airT = 0, maxAgl = 0, simT = 0;
try {
  const Bd = LB.loadBuild(path.join(FD, 'tools/fixtures/test_copies/build_v10_birdman_2026-09-18.json'));
  const def = C.buildGen(Bd.spec), W = C.makeWorld(), sim = C.makeSim(def, W); sim.reset(0);
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  const ap = C.makePilot(sim, def, W); let stopN = 0;
  for (let s = 0; s < 600 * 60; s++) {
    ap.update(1 / 60); sim.step(1 / 60); simT += 1 / 60;
    const o = sim.out || {}, agl = Number.isFinite(o.agl) ? o.agl : NaN;
    if (Number.isFinite(agl)) maxAgl = Math.max(maxAgl, agl);
    if (sim.stats().bad) break; stopN = ap.phase === 'STOPPED' ? stopN + 1 : 0; if (stopN > 120) break;
  }
  R = ap.report;
} catch (e) { console.log('SKIP fly: ' + String(e && e.stack || e).slice(0, 300)); process.exit(125); }
const Q = R.quality || null;
airT = Q && Number.isFinite(Q.airS) ? Q.airS : 0;
const rows = Q && Q.rows ? Q.rows.map(r => r.id.slice(3) + ' ' + r.value + ' ' + r.level).join(', ') : '-';
console.log('outcome ' + R.outcome + ' | quality ' + (Q ? Q.level : 'none') + ' air ' + airT + ' s leg ' + (Q ? Q.legS : '-') + ' s | ' + rows);
console.log('phases ' + (R.phases || []).map(p => p.t + ' ' + p.phase).join(' > ').slice(0, 600));
console.log('verdicts ' + (R.verdicts || []).map(v => v.t + ' ' + v.code + (v.note ? ': ' + v.note : '')).join(' || ').slice(0, 900));
console.log('sim ' + simT.toFixed(1) + ' s, max agl ' + (maxAgl ? maxAgl.toFixed(1) : '-') + ' m, wall ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
process.exit(airT > 0 ? 0 : 1);
