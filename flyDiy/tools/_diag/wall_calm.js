// WS-189 before a landing (A0 + REDS 10 Dec), a DIAGNOSIS: CALM CONTACT - standing nose against a wall for a minute (idle, and a little throttle), taxiing slowly along a wall it closes on and
// then standing against it, a wing tip brushing a hangar door's jamb at taxi speed; and with the DAMAGE OFF the state's hash, to compare with master's to the bit
//   node wall_calm.js <flyDiy dir> [cub,metal,jodel]
const path = require('path'), R = path.resolve(process.argv[2]), L = require(path.join(R, 'tools/_treecrash_lib.js')), C = L.core(), OB = C.OBSTACLES;
const W0 = C.makeWorld(0, {}), strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0], KEYS = (process.argv[3] || 'cub,metal,jodel').split(',');
function place(key, off) { const reg = OB.make(), W = Object.assign({}, W0, { terrainH: () => strip.elev, trees: [], treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg }), sim = C.makeSim(L.defOf(key, { elastic: off }), W);
  sim.reset(0); if (sim.stance) sim.stance(); C.placeAtAerodrome(sim, Object.assign({}, strip, { spawnElev: strip.elev })); for (let f = 0; f < 600; f++) sim.step(1 / 60);
  const a = sim.axes()[0], h = Math.hypot(a[0], a[2]), fx = -a[0] / h, fz = -a[2] / h, c = sim.cgPos().slice(); let M = 0, nose = -1e9, tip = -1e9, tipA = 0;
  for (let i = 0; i < sim.n; i++) { M += sim.m[i]; const x = sim.p[i*3] - c[0], z = sim.p[i*3+2] - c[2], s = -x * fz + z * fx; nose = Math.max(nose, x * fx + z * fz); if (s > tip) { tip = s; tipA = x * fx + z * fz; } }
  return { sim, reg, fx, fz, c, M, nose, tip, tipA }; }
// the wall's centre at `al` ahead and `la` to the tip's side of the CG's start, turned by `tw` from the aeroplane's heading; Lg along it, Wd across
const wall = (q, al, la, tw, Lg, Wd) => q.reg.add({ x: q.c[0] + q.fx * al - q.fz * la, z: q.c[2] + q.fz * al + q.fx * la, yaw: Math.atan2(q.fx, q.fz) + tw, y0: strip.elev, shape: OB.box(Lg, Wd, 5, 1.0), tag: 'wall' });
const push = (q, V) => { for (let i = 0; i < q.sim.n; i++) { q.sim.v[i*3] += V * q.fx; q.sim.v[i*3+2] += V * q.fz; } };
const CASES = {
  'nose on the wall, idle': { secs: 60, set(q) { wall(q, q.nose + 0.6 + 4, 0, 0, 8, 30); push(q, 0.5); q.sim.ctl.thr = 0; } },
  'nose on the wall, throttle 0.15': { secs: 60, set(q) { wall(q, q.nose + 0.6 + 4, 0, 0, 8, 30); push(q, 0.5); q.sim.ctl.thr = 0.15; } },
  // (closing 2 degrees; the box is 60 m long, its near face 5 cm clear of the tip abreast of it at the start)
  'along a wall at 3 m/s, then standing at it': { secs: 60, set(q) { const tw = Math.asin(OB_SIGN * Math.sin(2 * Math.PI / 180)), l = 26; wall(q, q.tipA + l, q.tip + 0.05 + 4 - l * Math.sin(2 * Math.PI / 180), tw, 60, 8); push(q, 3); q.sim.ctl.thr = 0.15; }, at(q, t) { if (t > 12) q.sim.ctl.thr = 0; } },
  'a wing tip on a door jamb at 3 m/s': { secs: 20, set(q) { wall(q, q.tipA + 2 + 4, q.tip - 0.3 + 2, 0, 8, 4); push(q, 3); q.sim.ctl.thr = 0; } } };
// a yaw of +tw turns local z (the length) towards (sin, cos): its sign on the tip's side, read off the aeroplane's own axes: forward (fx, fz), the tip's side (-fz, fx); d(sin y, cos y)/dy = (fz, -fx) = away from the tip's side
const OB_SIGN = 1;
function run(key, name, off) { const K = CASES[name], q = place(key, off), sim = q.sim, d0 = sim.damage ? sim.damage() : {}, b0 = [d0.breaks || 0, d0.yields || 0]; K.set(q);
  let first = null, touch = 0, flips = 0, was = false, worst = 0, pk = 0, pv = null, sh = 0, shN = 0, shMax = 0, tb = null, fin = true, w0 = null; const c0 = sim.cgPos().slice(); let cL = null, late = 0;
  for (let f = 0; f < K.secs * 60; f++) { if (K.at) K.at(q, f / 60); sim.step(1 / 60); let x = 0, y = 0, z = 0; for (let i = 0; i < sim.n; i++) { x += sim.m[i] * sim.v[i*3]; y += sim.m[i] * sim.v[i*3+1]; z += sim.m[i] * sim.v[i*3+2]; } x /= q.M; y /= q.M; z /= q.M; if (!isFinite(x + y + z)) { fin = false; break; }
    const on = sim.out.obst > 0; if (on) { touch++; if (first === null) first = f / 60; } if (on !== was) flips++; was = on;
    if (first !== null) { if (pv) pk = Math.max(pk, Math.hypot(x - pv[0], y - pv[1], z - pv[2]) * 60 / 9.81); let e = 0; for (let i = 0; i < sim.n; i++) e += sim.m[i] * ((sim.v[i*3] - x) ** 2 + (sim.v[i*3+1] - y) ** 2 + (sim.v[i*3+2] - z) ** 2); e = Math.sqrt(e / q.M); shMax = Math.max(shMax, e);
      if (f >= (K.secs - 15) * 60) { sh += e * e; shN++; if (!cL) cL = sim.cgPos().slice(); late = Math.max(late, Math.hypot(x, z)); } const dm = sim.damage ? sim.damage() : {}; if (tb === null && ((dm.breaks || 0) > b0[0] || (dm.yields || 0) > b0[1])) tb = f / 60; } pv = [x, y, z]; }
  const dm = sim.damage ? sim.damage() : {}, c = sim.cgPos(), n = (dm.drive || [])[0] || {};
  console.log(`${key} | ${name}${off ? ' | DAMAGE OFF' : ''}: ${first === null ? 'NO CONTACT' : 'touches at ' + first.toFixed(2) + ' s, ' + touch + ' frames, on / off ' + flips + ' times'}; parts' own speed at most ${shMax.toFixed(2)}, last 15 s ${shN ? Math.sqrt(sh / shN).toFixed(4) : '-'} m/s; CG jolt at most ${pk.toFixed(2)} g; last 15 s fastest ${late.toFixed(3)} m/s, moved ${cL ? Math.hypot(c[0] - cL[0], c[2] - cL[2]).toFixed(3) : '-'} m; broken ${(dm.breaks || 0) - b0[0]}, bent ${(dm.yields || 0) - b0[1]}${tb !== null ? ' from ' + tb.toFixed(2) + ' s' : ''}, nose ${((n.crush || 0) * 100).toFixed(1)} cm, prop ${n.strike || '-'}${fin ? '' : ' NOT FINITE'}${off ? '; state ' + L.stateHash(sim) : ''}`); }
for (const k of KEYS) { for (const c in CASES) { try { run(k, c, false); } catch (e) { console.log(k + ' | ' + c + ': ERROR ' + e.message); } }
  // the damage off: the four cases and the wall at 8 m/s, to the bit
  CASES['8 m/s into the wall'] = { secs: 4, set(q) { wall(q, q.nose + 1 + 4, 0, 0, 8, 30); push(q, 8); q.sim.ctl.thr = 0; } };
  for (const c in CASES) { try { run(k, c, true); } catch (e) { console.log(k + ' | ' + c + ' | DAMAGE OFF: ERROR ' + e.message); } } delete CASES['8 m/s into the wall']; }
console.log('CALM DONE');
