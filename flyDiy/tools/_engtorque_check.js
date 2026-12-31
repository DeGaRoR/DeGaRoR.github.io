#!/usr/bin/env node
// GATE ENGTORQUE (G2080) - the propeller's four moments (30_solver propMoments) on the user's Cub and twin, each
// read off a PHYSICAL response of the airframe, never off the solver's own published numbers alone:
//   INERT     PAR.propFx all 0: nothing published, the hands-off full-power roll runs dead straight (master's solver)
//   SHAFT     the static full-throttle point: rpm within 3 % of the J-3's tied-down 2150 (the shaft law's anchor), the
//             torque at the prop shaft P/omega_rated (A-65: 48.5 kW at 2300 rpm), H = I . Omega with the prop's
//             I = GEN_PROP_IK . m . R^2 from the build's own blades
//   SIGNS     each effect ALONE, the Lycoming hand (+1, clockwise from behind) against the effects off, then the other
//             hand (-1) mirrored:
//               torque   on the brakes at full power the aeroplane leans LEFT wing down on its gear
//               swirl    hands-off at full power the roll swings LEFT (the swirl strikes the fin's left side)
//               gyro     in the air, a nose-DOWN pitch rate (the tail coming up) yaws the nose LEFT
//               P-factor in the air at a positive angle of attack the nose yaws LEFT
//             and every one the other way round with sense -1, each within 25 % of its mirror
//   COUPLES   the moments add no force: the forces each couple puts on its node set (summed by the solver every pass,
//             out.propFx.netF / mErr - a whole frame's CG velocity cannot say it, the attitude it turns moves the air
//             loads by 1e-3 m/s a frame) sum to nothing and make exactly the moment
//   TWIN      the same-hand twin (the fixture: both +1) leans and swings; counter-rotating (+1 / -1) the reaction
//             torques cancel to the N.m and the hands-off swing falls under a fifth of the same-hand one
//   SWIRL-NEW WS-899 (?swirl=new, A0 30 Dec: the slipstream kept inside its wake - the swirl stops at the wake radius, a
//             fin strip flies its share inside the wake in the wash and the rest in the free stream, the two forces
//             summed): a live sim made after the switched ones flies bit for bit (no leak); the DC-3 (wing engines,
//             no wash on its fin) unchanged to the bit; on the Cub, the C172 and the Spitfire at 5 m/s, half lift-off
//             and lift-off, every fin share in [0, 1] and (c) THE MOMENTUM BOUND (-3): the spin the fin takes back (its
//             roll about the disc's axis with the swirl, less without it) no more than Qs x its capture tube's share (a
//             circle of the fin's span about its middle, against the wake), that share the gate's own grid count of the
//             tube; the pairs (push, rudder power, pedal) printed live -> share only -> (c) as INFO beside the outside
//             evidence (Pilot's Notes, the C172's guides). (-1's band referee and its two hand-figure rows retired at -3,
//             A0's condition: no band from a hand figure)
//   CASES WS-899 (the user 21:3x via A0, switched, each live beside it, expected written first - see casesMeasure):
//             1a coax (-4: two equal discs on one hub, opposite hands, a harness def: push, torque, swirl within 2 % of
//             zero), 1b the push-pull as built (+1/-1: torques cancel, push below the same-hand pair, rudder kept),
//             2 wing twins (Twin Otter, DC-3: no wash on the fin, switched = live to the bit), 3 handed (torques and push
//             ~0), 4 one out (the fin unchanged, thrust x arm printed), 5 the three (-4: the nose's push as the single's, 5 %)
//
//   node tools/_engtorque_check.js             -> "GATE ENGTORQUE: PASS|FAIL"
//   node tools/_engtorque_check.js --selftest  -> a doctored record each way must go red
'use strict';
const path = require('path');
const L = require(path.join(__dirname, '_treecrash_lib.js'));
const C = L.core();
const SELF = process.argv.includes('--selftest');
const ALL = { torque: 1, gyro: 1, pfactor: 1, swirl: 1 }, NONE = { torque: 0, gyro: 0, pfactor: 0, swirl: 0 };
const only = k => Object.assign({}, NONE, { [k]: 1 });
const f = (x, n = 3) => (typeof x === 'number' && Number.isFinite(x)) ? x.toFixed(n) : String(x);

const _defs = {};
const clone = o => JSON.parse(JSON.stringify(o));
const layoutSpec = lay => { const s = clone(C.GEN_DEFAULT); s.engines = C.genEngLayoutEngines(lay, s.engines[0].type); return s; };
// the stock single; the push-pull (nose + pusher on the centreline, the CONTRA-ROTATING case: two discs of opposite sense
// on one line - the garage has no coaxial contra-prop); the three (nose + a wing pair, WS-403's type)
const LAYS = { single: () => clone(C.GEN_DEFAULT), pushpull: () => layoutSpec('pushPull'), tri: () => layoutSpec('tri') };
// WS-899 CASE 1a (A0 30 Dec: "two equal discs, same station, same radius, same thrust, opposite hands" - our SUM's test,
// whether the garage has the part or not): the stock single's def with its one disc doubled on the same nodes - two
// engines of the same powerplant, engineOf 0 and 1 on the same hub, every washed strip naming disc 0 (washE: the layouts'
// summing branch, where swirlAt adds every running disc's). The damage layer off (its drivetrain reads the card's own
// engine list). A harness def, never a card
function coaxDef() {
  const d = C.buildGen(clone(C.GEN_DEFAULT)), EN = d.refs.engine;
  return Object.assign({}, d, {
    params: Object.assign({}, d.params, { nEngines: 2, damage: false, engines: [d.params.engines[0], Object.assign({}, d.params.engines[0])] }),
    refs: Object.assign({}, d.refs, { engine: EN.concat(EN), engineOf: EN.map(() => 0).concat(EN.map(() => 1)) }),
    strips: d.strips.map(st => Object.assign({}, st, { washE: st.wash > 0 ? 0 : -1 })) });
}
function defOf(key, sense) {
  const id = key + ':' + sense.join(',');
  if (_defs[id]) return _defs[id];
  // (WS-899's layouts off the stock airframe, as GATE ENGCONFIG builds them: the generator's own engine list for the layout)
  const d = key === 'coax' ? coaxDef() : LAYS[key] ? C.buildGen(LAYS[key]()) : L.defOf(key, { elastic: true });
  const o = Object.assign({}, d, { params: Object.assign({}, d.params, { engines: d.params.engines.map((e, i) => Object.assign({}, e, { sense: sense[i] })) }) });
  return (_defs[id] = o);
}
function simOf(key, sense, fx, agl, V, swirlNew) {
  C.PAR.propFx = fx;
  const def = defOf(key, sense), { W, strip } = L.flatWorld(0);
  // (WS-899 SWIRL-NEW: the switch is read at makeSim, as a page's ?swirl=new; put back at once - every other sim is live)
  const was = process.env.FLYDIY_SWIRL;
  if (swirlNew === true) process.env.FLYDIY_SWIRL = 'new'; else if (swirlNew === false) delete process.env.FLYDIY_SWIRL;   // (undefined: as the run was started)
  const sim = C.makeSim(def, W); sim.reset(0);
  if (was === undefined) delete process.env.FLYDIY_SWIRL; else process.env.FLYDIY_SWIRL = was;
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawnElev: agl || 0 }));
  C.PAR.propFx = ALL;
  return { sim, def, strip };
}
const fwd = sim => { const [xA] = sim.axes(); const h = Math.hypot(xA[0], xA[2]) || 1; return [-xA[0] / h, -xA[2] / h]; };
const leftOf = (f0, f1) => Math.atan2(f0[1] * f1[0] - f0[0] * f1[1], f0[0] * f1[0] + f0[1] * f1[1]) * 180 / Math.PI;   // + = LEFT

// on the brakes at full power: the bank (deg, + = right wing down) and the published shaft numbers
function staticRun(key, sense, fx) {
  const { sim } = simOf(key, sense, fx);
  for (let i = 0; i < 180; i++) sim.step(1 / 60);
  const r0 = sim.out.roll;
  sim.ctl.thr = 1; sim.ctl.brake = 1;
  for (let i = 0; i < 180; i++) sim.step(1 / 60);
  const P = sim.out.propFx;
  return { bank: (sim.out.roll - r0) * 57.2958, rpm: P.rpm[0], Q: Array.from(P.Q), H: P.H[0], tq: Array.from({ length: P.Q.length }, (_, k) => P.tq[k*3]),
    published: Math.abs(P.tq[0]) + Math.abs(P.gyro[1]) + Math.abs(P.pf[1]) + Math.abs(P.swirl[0]), sim };
}
// hands-off from the brakes at full power, 5 s: the swing (deg, + = LEFT). de: the stick held there from full power on
// (WS-899 -5, Pilot spittrace-1: at de 0 the Spitfire noses over in 0.75 s - its "swing" was a plane pivoting on its nose).
// de may be { de, thr, ramp } (-6, Pilot spitnose-1: on the brakes at full power the card's Spitfire is on its nose
// before the release - T h 31,500 N.m against W d 14,060 - and stick full back it pirouettes from a standstill): then no
// brake hold - the stick held at de, the throttle opened from 0 to thr over ramp s as the take-off runs, the swing summed
// over the 5 s from the throttle's start
function handsOff(key, sense, fx, sw, de) {
  const { sim } = simOf(key, sense, fx, 0, 0, sw);
  for (let i = 0; i < 180; i++) sim.step(1 / 60);
  const TO = de && typeof de === 'object' ? de : null;
  let f0, turned = 0;
  if (TO) {
    sim.ctl.de = TO.de; sim.ctl.brake = 0; f0 = fwd(sim);
    for (let i = 0; i < 300; i++) { sim.ctl.thr = TO.thr * Math.min(1, (i + 1) / (60 * TO.ramp)); sim.step(1 / 60); const f1 = fwd(sim); turned += leftOf(f0, f1); f0 = f1; }
    return turned;
  }
  sim.ctl.thr = 1; sim.ctl.brake = 1; if (de) sim.ctl.de = de;
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  f0 = fwd(sim); sim.ctl.brake = 0;
  // (ENGTORQUE-WRAP, Pilot 8 Dec: the swing SUMMED a frame at a time - since the tail contact's laws (G3800 3cfc6d101)
  //  the hands-off Cub's Scott wheel breaks out in the swirl's push and it turns 323 deg LEFT in the 5 s, which one
  //  atan2 of the first and last headings read as 37 deg RIGHT: the sign test failed on a left swing)
  for (let i = 0; i < 300; i++) { sim.step(1 / 60); const f1 = fwd(sim); turned += leftOf(f0, f1); f0 = f1; }
  return turned;
}
// in the air at V, full power, 150 m up, settled 0.5 s with the controls at `de`; then `kick` (a rigid pitch rate,
// rad/s, + = nose up) and 0.5 s more: the heading change (+ = LEFT) and, for COUPLES, the CG velocity after ONE frame
function airRun(key, sense, fx, o) {
  const { sim, strip } = simOf(key, sense, fx, 150, 0);
  const hx = Math.cos(strip.hdg), hz = Math.sin(strip.hdg), n = sim.n;
  for (let i = 0; i < n; i++) { sim.v[i*3] = o.V * hx; sim.v[i*3+1] = 0; sim.v[i*3+2] = o.V * hz; }
  sim.ctl.thr = 1; sim.ctl.de = o.de || 0;
  for (let i = 0; i < (o.settle != null ? o.settle : 30); i++) sim.step(1 / 60);
  if (o.kick) {
    const c = sim.cgPos(), [, , zR] = sim.axes(), w = [zR[0] * o.kick, zR[1] * o.kick, zR[2] * o.kick];
    for (let i = 0; i < n; i++) { const r = [sim.p[i*3] - c[0], sim.p[i*3+1] - c[1], sim.p[i*3+2] - c[2]];
      sim.v[i*3] += w[1]*r[2] - w[2]*r[1]; sim.v[i*3+1] += w[2]*r[0] - w[0]*r[2]; sim.v[i*3+2] += w[0]*r[1] - w[1]*r[0]; }
  }
  const f0 = fwd(sim), v0 = sim.cgVel().slice();
  sim.step(1 / 60);
  const v1 = sim.cgVel().slice(), f1 = fwd(sim);
  for (let i = 1; i < (o.frames || 30); i++) sim.step(1 / 60);
  return { yaw: leftOf(f0, fwd(sim)), dv: [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]], yaw1: leftOf(f0, f1), alpha: sim.out.alpha * 57.2958, sim };
}

function measure() {
  const R = {};
  // INERT
  const s0 = staticRun('cub', [1], NONE);
  R.inertPublished = s0.published;
  R.inertSwing = handsOff('cub', [1], NONE);
  // SHAFT
  const sA = staticRun('cub', [1], ALL);
  const def = defOf('cub', [1]), EN = def.params.engine, PR = def.params.prop;
  R.rpm = sA.rpm; R.Q = sA.Q[0]; R.H = sA.H;
  R.Qref = EN.powerW * (sA.sim.out.powerK || 1) / (2 * Math.PI * EN.rpm / 60);
  R.Href = PR.I * 2 * Math.PI * sA.rpm / 60;
  R.I = PR.I;
  // SIGNS, each effect alone against off, both hands
  const S = {};
  for (const sn of [1, -1]) {
    const b0 = staticRun('cub', [sn], NONE).bank;
    S['torque' + sn] = staticRun('cub', [sn], only('torque')).bank - b0;          // + = right wing down
    S['swirl' + sn] = handsOff('cub', [sn], only('swirl')) - handsOff('cub', [sn], NONE);
    const g0 = airRun('cub', [sn], NONE, { V: 30, kick: -0.6, frames: 20 }).yaw;
    S['gyro' + sn] = airRun('cub', [sn], only('gyro'), { V: 30, kick: -0.6, frames: 20 }).yaw - g0;
    const p0 = airRun('cub', [sn], NONE, { V: 22, de: 0.12, settle: 40, frames: 60 });
    S['pfactor' + sn] = airRun('cub', [sn], only('pfactor'), { V: 22, de: 0.12, settle: 40, frames: 60 }).yaw - p0.yaw;
    S.pfAlpha = p0.alpha;
  }
  R.signs = S;
  // COUPLES
  // (the forces each couple put on its node set, summed in the solver every pass: worst net force per N.m of moment,
  // and the moment's miss, over a kicked second in the air and over the twin's static run)
  const cOn = airRun('cub', [1], ALL, { V: 30, kick: -0.6, frames: 60 }), tw = staticRun('twinFloatsLand', [1, 1], ALL);
  R.coupleF = Math.max(cOn.sim.out.propFx.netF, tw.sim.out.propFx.netF);
  R.coupleM = Math.max(cOn.sim.out.propFx.mErr, tw.sim.out.propFx.mErr);
  // TWIN
  const tSame = staticRun('twinFloatsLand', [1, 1], ALL), tCtr = staticRun('twinFloatsLand', [1, -1], ALL), tOff = staticRun('twinFloatsLand', [1, 1], NONE);
  R.twinSameTq = tSame.tq.reduce((a, b) => a + b, 0); R.twinCtrTq = tCtr.tq.reduce((a, b) => a + b, 0);
  R.twinSameBank = tSame.bank - tOff.bank; R.twinCtrBank = tCtr.bank - tOff.bank;
  R.twinSameSwing = handsOff('twinFloatsLand', [1, 1], ALL); R.twinCtrSwing = handsOff('twinFloatsLand', [1, -1], ALL);
  R.twinOffSwing = handsOff('twinFloatsLand', [1, 1], NONE);
  return R;
}
// the twin on its wheels (the fixture as the take-off gates fly it; the floats are SEAPLANE's)
L.BUILDS.twinFloatsLand = { label: 'twin (wheels)', build: 'tools/fixtures/build_v7_ultralight_2026-09-05.json' };
// WS-899 SWIRL-NEW's planes: the user's Spitfire card and the DC-3 (wing engines: its fin flies in no wash, either way)
L.BUILDS.spitfire = { label: 'Spitfire', build: 'builds/player/spitfire_wip_2026-12-04.json' };
L.BUILDS.dc3 = { label: 'DC-3', build: 'builds/candidates/dc3_2026-10.json' };

// WS-899 SWIRL-NEW (?swirl=new, A0 30 Dec): THE FIN'S READING at full power, live against new, read off the solver's
// referee sums (PAR.propFx.finDiag on a live sim: summed, never read by a force). V = 0 on the brakes (3 s), else in the
// air at V (one frame after the placing: the wash and the swirl at that speed). push = the fin's yaw moment with the
// pedal centred (N.m, + = nose LEFT), rudder = its yaw moment per unit of pedal (from dr = 0.2), pedal = what holds it
const DIAG = Object.assign({}, ALL, { finDiag: 1 });
// (in the air, level, two frames: the solver's wake follows the thrust axis, so the fin meets it as on the ground at that
// speed, tail down or up - and no aeroplane stands on its nose on the brakes at full power)
function finAt(key, V, sw, dr, sense, eng, fxx) {
  const { sim, strip, def } = simOf(key, sense || [1], fxx ? Object.assign({}, DIAG, fxx) : DIAG, 150, 0, sw);
  const hx = Math.cos(strip.hdg), hz = Math.sin(strip.hdg);
  for (let i = 0; i < sim.n; i++) { sim.v[i*3] = V * hx; sim.v[i*3+1] = 0; sim.v[i*3+2] = V * hz; }
  sim.ctl.thr = 1; sim.ctl.dr = dr || 0;
  if (eng) sim.ctl.eng = eng.map(e => Object.assign({}, e));   // (one engine at idle: { on: false })
  sim.step(1 / 60); sim.step(1 / 60);
  const o = sim.out, P = o.propFx, nk = P.Q.length;
  let tq = 0, pf = 0, swS = 0; for (let k = 0; k < nk; k++) { tq += P.tq[k*3]; pf += P.pf[k*3+1]; swS += P.swirl[k] || 0; }   // (swS: the discs' signed solid-body rates summed, rad/s)
  // each disc's hub and the fin strips' middles off its axis (the TWIN case's distances), the CG's side offset of disc 0
  const [xA, , zR] = sim.axes(), cg = sim.cgPos(), EN = def.refs.engine, EO = def.refs.engineOf || EN.map(() => 0);
  const hubs = [];
  for (let k = 0; k < nk; k++) { let c = 0; const h = [0, 0, 0];
    EN.forEach((e, j) => { if ((EO[j] | 0) === k) { h[0] += sim.p[e*3]; h[1] += sim.p[e*3+1]; h[2] += sim.p[e*3+2]; c++; } });
    if (c) hubs.push(h.map(x => x / c)); }
  const offAxis = (q, h) => { const d = [q[0] - h[0], q[1] - h[1], q[2] - h[2]], a = d[0]*xA[0] + d[1]*xA[1] + d[2]*xA[2];
    return Math.hypot(d[0] - a*xA[0], d[1] - a*xA[1], d[2] - a*xA[2]); };
  const finD = [];
  def.strips.forEach(st => { if (st.kind !== 'fin' || st.fIn == null) return;
    const q = [0, 1, 2].map(c => 0.25 * (sim.p[st.fIn*3+c] + sim.p[st.fOut*3+c] + sim.p[st.rIn*3+c] + sim.p[st.rOut*3+c]));
    finD.push(hubs.map(h => offAxis(q, h))); });
  const arm0 = hubs.length ? (hubs[0][0] - cg[0]) * zR[0] + (hubs[0][1] - cg[1]) * zR[1] + (hubs[0][2] - cg[2]) * zR[2] : 0;
  return { yaw: o.finYaw, roll: o.finRoll, side: o.finSide, Qs: o.finQs, dmin: Number.isFinite(o.finDmin) ? o.finDmin : -1,   // (-1: no strip inside)
    Rw: o.wakeRW ? o.wakeRW[0] : (P.wakeR ? P.wakeR[0] : 0), RwAll: o.wakeRW ? Array.from(o.wakeRW) : Array.from(P.wakeR || []),
    tq, pf, swv: Math.abs(swS), thrust: o.thrust, finD, arm0, wash: wash0(def),
    // (c) the momentum bound as the solver took it, and the gate's own reading of the first fin's tube (tubeOf)
    capK: o.finCapK, capB: o.finCapB, capTake: o.finCapTake, capRaw: o.finCapRaw, capPhi: o.finCapPhi,
    tube: hubs.length ? tubeOf(def, sim, hubs[0], xA) : null };
}
// THE GATE'S OWN TUBE (not the solver's sum): the first fin's chain (trussed fin strips, root to tip), its span b from the
// root's chord middle to the tip's, the circle of radius b/2 about the span's middle against the wake's disc of radius Rw,
// the spin share int r^2 dA / (pi Rw^4 / 2) counted on a 400 x 400 grid over the circle - a different method from the
// solver's ring sum, so the row checks the integral, not the solver against itself
function tubeOf(def, sim, hub, xA) {
  const S = def.strips, fins = [];
  S.forEach((st, i) => { if (st.kind === 'fin' && st.fIn != null && st.wash > 0) fins.push(i); });
  const root = fins.find(i => !fins.some(j => S[j].fOut === S[i].fIn && S[j].rOut === S[i].rIn));
  if (root == null) return null;
  let tip = root;
  for (let g = 0; g < 64; g++) { const nx = fins.find(j => S[j].fIn === S[tip].fOut && S[j].rIn === S[tip].rOut); if (nx == null) break; tip = nx; }
  const P = (a, b) => [0, 1, 2].map(c => 0.5 * (sim.p[a*3+c] + sim.p[b*3+c]));
  const b0 = P(S[root].fIn, S[root].rIn), t0 = P(S[tip].fOut, S[tip].rOut);
  const span = Math.hypot(t0[0] - b0[0], t0[1] - b0[1], t0[2] - b0[2]), m = [0, 1, 2].map(c => 0.5 * (b0[c] + t0[c]));
  const d = [m[0] - hub[0], m[1] - hub[1], m[2] - hub[2]], a = d[0]*xA[0] + d[1]*xA[1] + d[2]*xA[2];
  // (-9: under the drift the tube's middle is measured off the DRIFTED axis - the solver's published slope of disc 0,
  //  out.swDr, times the distance aft; absent (live, PAR.propFx.drift 0) the body's axis as before)
  const dr = sim.out && sim.out.swDr && a > 0 ? sim.out.swDr : [0, 0, 0];
  const c = Math.hypot(d[0] - a*xA[0] - a*dr[0], d[1] - a*xA[1] - a*dr[1], d[2] - a*xA[2] - a*dr[2]);
  return { span, c };
}
function gridFrac(c, rad, Rw) {
  if (!(Rw > 0) || !(rad > 0)) return 0;
  const N = 400, h = 2 * rad / N; let s = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -rad + (i + 0.5) * h, y = -rad + (j + 0.5) * h;
    if (x * x + y * y > rad * rad) continue;
    const r2 = (c + x) * (c + x) + y * y;
    if (r2 <= Rw * Rw) s += r2;
  }
  return s * h * h / (0.5 * Math.PI * Rw * Rw * Rw * Rw);
}
// a fin strip's axial wash share as the generator gave it (tailWash x finWash: 0 behind wing engines)
const wash0 = def => { const s = def.strips.find(st => st.kind === 'fin'); return s ? s.wash : 0; };
// the fin strips' shares alone (the def's fin strips, in order), at walking pace in the air as above
function sharesOf(key) {
  const def = defOf(key, [1]), r = [];
  const { sim, strip } = simOf(key, [1], DIAG, 150, 0, true);
  const hx = Math.cos(strip.hdg), hz = Math.sin(strip.hdg);
  for (let i = 0; i < sim.n; i++) { sim.v[i*3] = 5 * hx; sim.v[i*3+1] = 0; sim.v[i*3+2] = 5 * hz; }
  sim.ctl.thr = 1;
  sim.step(1 / 60); sim.step(1 / 60);
  def.strips.forEach((st, i) => { if (st.kind === 'fin') r.push(sim.out.finShare[i]); });
  return r;
}
// walking pace, half the lift-off speed and the lift-off (the study's table, B)
const SN_PLANES = [['cub', 'Cub', [5, 9, 17.5]], ['metal', 'C172', [5, 14, 28]], ['spitfire', 'Spitfire', [5, 20, 38]]];
// (-5: the taildraggers' hands-off swing with the stick held back 0.5 - the tail down, as the Pilot's Notes hold it until
// the rudder bites; the tricycle's stick at 0. Pilot spittrace-1: at 0 the Spitfire stood on its nose in 0.75 s)
// (-6: the Spitfire at its take-off setting, Pilot spitnose-1 - thr 0.68 (1,175 hp of 1,720) opened over 2 s, the stick full
// back, no brake hold: full power on the brakes stood the card on its nose, and stick back from there it pirouetted)
const SN_DE = { cub: 0.5, spitfire: { de: 1, thr: 0.68, ramp: 2 } };
function swirlNewMeasure() {
  const N = {};
  N.leakA = handsOff('cub', [1], ALL, false);
  N.planes = {};
  for (const [key, name, Vs] of SN_PLANES) {
    const rows = [];
    for (const V of Vs) {
      const row = { V };
      // lv = live; sh = switched with the bound off (-1's reading: the edge and the share); nw = switched (c) on;
      // ns = switched, the swirl off (the same wash and share): the fin's roll without any spin to take
      for (const [k, sw, fxx] of [['lv', false, null], ['sh', true, { finCap: 0 }], ['nw', true, null]]) {
        const a = finAt(key, V, sw, 0, null, null, fxx), b = finAt(key, V, sw, 0.2, null, null, fxx);
        const rud = (b.yaw - a.yaw) / 0.2;
        row[k] = { push: a.yaw, rudder: rud, pedal: rud ? -a.yaw / rud : NaN, roll: a.roll, Qs: a.Qs, dmin: a.dmin, Rw: a.Rw,
          capK: a.capK, capB: a.capB, capRaw: a.capRaw, capPhi: a.capPhi, tube: a.tube };
      }
      const z = finAt(key, V, true, 0, null, null, { swirl: 0 });
      row.ns = { push: z.yaw, roll: z.roll };
      row.gridPhi = row.nw.tube ? gridFrac(row.nw.tube.c, 0.5 * row.nw.tube.span, row.nw.Rw) : -1;
      rows.push(row);
    }
    N.planes[key] = { name, rows, shares: sharesOf(key), swingLv: handsOff(key, [1], ALL, false, SN_DE[key]), swingSh: handsOff(key, [1], Object.assign({}, ALL, { finCap: 0 }), true, SN_DE[key]), swingNw: handsOff(key, [1], ALL, true, SN_DE[key]) };
  }
  N.dc3Lv = handsOff('dc3', [1, 1], ALL, false); N.dc3Nw = handsOff('dc3', [1, 1], ALL, true);
  N.cases = casesMeasure();
  N.leakB = handsOff('cub', [1], ALL, false);
  return N;
}
// WS-899 THE USER'S CASES (21:3x, via A0: "check the prop wash with contra rotating propellers, making sure the effect
// cancels, and try with a bi engine wing mounted, like the Twin Otter, where the fin should mostly stay out of the wash").
// Each read live and switched, at 5 m/s, half lift-off and lift-off; the EXPECTED value written before any run:
//   1 CONTRA   the push-pull's two discs, opposite senses on one centreline: their swirls cancel at the fin (push ~0,
//              within a quarter of the single's), the torques cancel (< 1 N.m), the axial wash stays (the rudder
//              keeps >= 0.8 of the single's power, switched). The same pair same-handed is the control (push > the single's)
//   2 TWIN     the Twin Otter and the DC-3, wing engines both turning +1: the generator gives their fin NO wash at
//              all (tailWash 0) - push from the slipstream 0, switched = live to the bit; the fin strips' distance off
//              each disc's axis against its wake radius printed. What still pulls: the torque roll (2 Q) and the
//              P-factor's yaw, printed
//   3 HANDED   the Twin Otter +1 / -1: torque roll, P-factor yaw and the fin's push all ~0 by symmetry
//   4 ONE OUT  the Twin Otter, engine 2 at idle, engine 1 at full: the yaw is thrust x arm (~2.9 m), the fin's push
//              from the slipstream ~0 and switched = live to the bit
//   5 THREE    the nose + a wing pair (WS-403's type): the nose's wake on the fin as a single's - the push falls
//              switched as the single's does; the fin's side force printed (its root's strength is not read here)
const CASE_V = [5, 14, 25];
function caseRow(key, sense, eng) {
  const rows = [];
  for (const V of CASE_V) {
    const r = { V };
    for (const sw of [false, true]) {
      const a = finAt(key, V, sw, 0, sense, eng), b = finAt(key, V, sw, 0.2, sense, eng);
      r[sw ? 'nw' : 'lv'] = Object.assign({}, a, { rudder: (b.yaw - a.yaw) / 0.2 });
    }
    rows.push(r);
  }
  return rows;
}
function casesMeasure() {
  const K = {};
  K.single = caseRow('single', [1]);
  K.coax = caseRow('coax', [1, -1]);
  K.coaxSame = caseRow('coax', [1, 1]);
  K.contra = caseRow('pushpull', [1, -1]);
  K.pairSame = caseRow('pushpull', [1, 1]);
  K.otter = caseRow('otter', [1, 1]);
  K.dc3 = caseRow('dc3', [1, 1]);
  K.handed = caseRow('otter', [1, -1]);
  K.oneOut = caseRow('otter', [1, 1], [{ on: true, thr: 1 }, { on: false, thr: 0 }]);
  K.tri = caseRow('tri', [1, 1, 1]);
  // P-factor's size on the twin: at 30 m/s, nose up as GATE ENGTORQUE's own P-factor sign test flies it
  const pf = airRun('otter', [1, 1], DIAG, { V: 30, de: 0.12, settle: 40, frames: 1 });
  K.otterPf = { alpha: pf.alpha, pf: (() => { const P = pf.sim.out.propFx; let s = 0; for (let k = 0; k < P.Q.length; k++) s += P.pf[k*3+1]; return s; })() };
  return K;
}
L.BUILDS.otter = { label: 'Twin Otter', build: 'builds/player/twin_otter_v2_2026-12-24.json' };
const near = (a, b) => a === b;
function judgeCases(K, chk) {
  const S = K.single;
  for (let i = 0; i < CASE_V.length; i++) {
    const s = S[i].nw, c = K.contra[i].nw, ps = K.pairSame[i].nw, V = CASE_V[i];
    // 1a THE SUM (A0): two equal discs on one hub, opposite hands - swirl, torque and push within 2 % of zero (of the
    // same pair same-handed: the size the sum has to cancel), live and switched
    for (const sw of ['lv', 'nw']) {
      const a = K.coax[i][sw], b = K.coaxSame[i][sw];
      chk(Math.abs(b.yaw) > 1 && Math.abs(a.yaw) <= 0.02 * Math.abs(b.yaw) && Math.abs(a.tq) <= 0.02 * Math.abs(b.tq) && a.swv <= 0.02 * b.swv,
        `CASE 1a COAX ${V} m/s (${sw === 'nw' ? 'switched' : 'live'}): two equal discs on one hub, opposite hands - fin push, torque and swirl within 2 % of zero (of the same-hand pair's)`,
        `push ${f(a.yaw, 1)} vs ${f(b.yaw, 0)} N.m, torque ${f(a.tq, 2)} vs ${f(b.tq, 0)} N.m, swirl rate ${f(a.swv, 3)} vs ${f(b.swv, 2)} rad/s`);
    }
    // 1b THE PUSH-PULL AS BUILT (two discs ~5 m apart, the pusher in the nose's wash: unequal wakes, so the swirls cancel
    // only where both reach - no limit invented): the torques cancel exactly, the push below the same-hand pair's, printed
    chk(Math.abs(c.tq) < 1 && Math.abs(c.yaw) < Math.abs(ps.yaw), `CASE 1b PUSH-PULL ${V} m/s (switched): the torques cancel (< 1 N.m), the fin's push below the same-hand pair's`,
      `push ${f(c.yaw, 0)} vs same-hand ${f(ps.yaw, 0)} (${f(Math.abs(c.yaw) / Math.max(1e-9, Math.abs(ps.yaw)), 2)} of it; the single ${f(s.yaw, 0)}) N.m, torque sum ${f(c.tq, 2)} N.m`);
    chk(c.rudder >= 0.8 * s.rudder, `CASE 1b PUSH-PULL ${V} m/s (switched): the axial wash stays - rudder power >= 0.8 x the single's`, `${f(c.rudder, 0)} vs ${f(s.rudder, 0)} N.m per pedal`);
  }
  for (const [k, name] of [['otter', 'Twin Otter'], ['dc3', 'DC-3']]) {
    const R = K[k];
    chk(R.every(r => near(r.lv.yaw, r.nw.yaw) && r.nw.wash === 0), `CASE 2 TWIN ${name}: the fin flies in no wash (tailWash 0) - its reading switched = live to the bit at every speed`,
      R.map(r => `${r.V}: ${f(r.lv.yaw, 1)} / ${f(r.nw.yaw, 1)}`).join(', ') + ` N.m (fin wash ${f(R[0].nw.wash, 2)})`);
  }
  const H = K.handed;
  chk(H.every(r => Math.abs(r.nw.tq) < 1 && Math.abs(r.nw.yaw) < 20), 'CASE 3 HANDED Twin Otter +1/-1: the torques cancel (< 1 N.m) and the fin\'s push is ~0 (< 20 N.m)',
    H.map(r => `${r.V}: tq ${f(r.nw.tq, 2)} push ${f(r.nw.yaw, 1)}`).join(', '));
  const O = K.oneOut;
  chk(O.every(r => near(r.lv.yaw, r.nw.yaw)), 'CASE 4 ONE OUT Twin Otter: the fin\'s reading switched = live to the bit (no slipstream on the fin)',
    O.map(r => `${r.V}: ${f(r.lv.yaw, 1)} / ${f(r.nw.yaw, 1)} N.m, thrust ${f(r.nw.thrust, 0)} N x arm ${f(Math.abs(r.nw.arm0), 2)} m = ${f(r.nw.thrust * Math.abs(r.nw.arm0), 0)} N.m`).join('; '));
  for (let i = 0; i < CASE_V.length; i++) {
    // (-4, A0: the expectation corrected for a physical reason - a straddling strip now carries the FULL swirl on its
    // inside part, so the push can grow where live sampled the middle in the fade ring: "falls" was wrong. The three on
    // the stock airframe is judged against the single on it: the nose's wake on the fin as on the single, within 5 %)
    const t = K.tri[i], s1 = S[i].nw;
    chk(t.nw.yaw > 0 && Math.abs(t.nw.yaw - s1.yaw) <= 0.05 * Math.abs(s1.yaw), `CASE 5 THREE ${CASE_V[i]} m/s (switched): the nose's wake on the fin as on the single, within 5 %`,
      `${f(t.nw.yaw, 0)} vs the single's ${f(s1.yaw, 0)} N.m (live ${f(t.lv.yaw, 0)} / ${f(S[i].lv.yaw, 0)}); fin side force ${f(t.nw.side, 0)} vs ${f(t.lv.side, 0)} N live`);
  }
}
function infoCases(K) {
  console.log('INFO CASES (plane | case | V m/s | fin yaw live | fin yaw new | expected), N.m, + = nose left; rudder N.m per pedal live -> new');
  const line = (plane, kase, rows, exp) => { for (const r of rows) console.log(`INFO   ${plane.padEnd(11)}| ${kase.padEnd(16)}| ${String(r.V).padStart(3)} | ${f(r.lv.yaw, 0).padStart(7)} | ${f(r.nw.yaw, 0).padStart(7)} | ${exp}   (rudder ${f(r.lv.rudder, 0)} -> ${f(r.nw.rudder, 0)}, torque sum ${f(r.nw.tq, 1)}, side ${f(r.lv.side, 0)} -> ${f(r.nw.side, 0)} N)`); };
  line('stock single', 'single', K.single, 'the reference');
  line('coax (harness)', 'opposite hands', K.coax, '0 within 2 % (the sum)');
  line('coax (harness)', 'same hand', K.coaxSame, 'two swirls add');
  line('push-pull', 'contra (+1/-1)', K.contra, 'torques 0, push below same hand');
  line('push-pull', 'same hand', K.pairSame, '> the single (two swirls add)');
  line('Twin Otter', 'twin same hand', K.otter, '0 (no wash on the fin), new = live');
  line('DC-3', 'twin same hand', K.dc3, '0 (no wash on the fin), new = live');
  line('Twin Otter', 'handed +1/-1', K.handed, '0 by symmetry');
  line('Twin Otter', 'one out (2 idle)', K.oneOut, 'fin ~0, yaw = thrust x arm');
  line('three', 'nose + wing pair', K.tri, 'as the single within 5 %');
  const d = K.otter[1].nw;
  console.log(`INFO   Twin Otter at 14 m/s: fin strips off each disc's axis ${d.finD.map(r => r.map(x => f(x, 2)).join('/')).join(', ')} m against wake radii ${d.RwAll.map(x => f(x, 2)).join(' / ')} m; torque roll ${f(d.tq, 0)} N.m (both discs); P-factor yaw at alpha ${f(K.otterPf.alpha, 1)} deg, 30 m/s: ${f(K.otterPf.pf, 1)} N.m`);
}
// SWIRL-NEW's pass rows (A0 30 Dec, condition 3: the momentum bound, the stall check when it comes, the five cases, off =
// today - no band from a hand figure). THE MOMENTUM BOUND, read off two sims: the fin's roll about the disc's axis with
// the swirl, less the same fin's roll with the swirl off (the wash and the share kept), is no more than the bound the
// solver took (Qs x the capture tube's spin share), and that share is the gate's own grid count of the tube (1.5 %)
function judgeSwirlNew(N, chk) {
  chk(N.leakA === N.leakB, 'SWIRL-NEW LIVE: a live sim made after the switched ones flies the Cub hands-off bit for bit (no leak)', `${f(N.leakA, 6)} / ${f(N.leakB, 6)} deg`);
  chk(N.dc3Lv === N.dc3Nw, 'SWIRL-NEW DC-3: wing engines blow on no fin - switched = live to the bit', `${f(N.dc3Lv, 6)} / ${f(N.dc3Nw, 6)} deg`);
  for (const [key] of SN_PLANES) {
    const P = N.planes[key];
    chk(P.shares.length > 0 && P.shares.every(x => x >= 0 && x <= 1), `SWIRL-NEW ${P.name}: every fin strip's share inside the wake within [0, 1] (5 m/s, full power)`, P.shares.map(x => f(x, 2)).join(' '));
    for (const r of P.rows) {
      const n = r.nw, take = Math.abs(n.roll - r.ns.roll);
      chk(Math.abs(n.Qs) > 0 && n.capB >= 0 && n.capB <= Math.abs(n.Qs) * (1 + 1e-9) && take <= n.capB * 1.02 + 2,   // (two sims: the swirl moves the state a little over the two frames - 2 % + 2 N.m)
        `SWIRL-NEW (c) ${P.name} ${r.V} m/s: the spin the fin takes back (its roll with the swirl less without) <= Qs x its capture tube's share (2 % + 2 N.m: the two sims' frames)`,
        `${f(take, 1)} vs ${f(n.capB, 1)} N.m (Qs ${f(n.Qs, 1)}, tube share ${f(n.capPhi, 3)}, K ${f(n.capK, 3)}; uncapped ${f(Math.abs(r.sh.roll - r.ns.roll), 1)}, live ${f(Math.abs(r.lv.roll), 1)})`);
      chk(r.gridPhi >= 0 && Math.abs(r.gridPhi - n.capPhi) <= 0.015, `SWIRL-NEW (c) ${P.name} ${r.V} m/s: the tube's spin share as the solver summed it = the gate's own grid count (1.5 %)`,
        `${f(n.capPhi, 4)} vs ${f(r.gridPhi, 4)} (span ${n.tube ? f(n.tube.span, 2) : '-'} m, middle ${n.tube ? f(n.tube.c, 2) : '-'} m off the axis, Rw ${f(n.Rw, 2)} m)`);
    }
  }
}
// OUTSIDE EVIDENCE, printed beside the numbers (no row: none is a measurement of the same quantity). Quoted from:
//  - the Spitfire IIA/IIB Pilot's Notes (A.P. 1565B), take-off: open the throttle fully; any tendency to swing can be
//    counteracted by coarse use of the rudder (the checklist: rudder trim fully to starboard). Coarse = most of the travel
//    against a FULL right trim, at the start of the run
//  - the C172 (FAA / EKU SEL manoeuvre guide 2020; AOPA Flight Training): full power, right rudder as needed; in the climb
//    (slow, high power) the ball slides right and rudder is needed - a light, steady foot, nowhere near the stop
//  - NACA ACR (Phillips & Vensel, Sept 1942), Measurements of the Flying Qualities of a Supermarine Spitfire VA: has the
//    rudder to trim with power (not read here: the copies would not fetch; the next source to read)
function infoSwirlNew(N) {
  console.log('INFO SWIRL-NEW (push = the fin\'s yaw moment, pedal centred, N.m, + = nose left; rudder = N.m per unit pedal; pedal = what holds it): live -> share only (-1) -> (c) bound');
  for (const [key] of SN_PLANES) {
    const P = N.planes[key];
    for (const r of P.rows) console.log(`INFO   ${P.name} ${String(r.V).padStart(4)} m/s  push ${f(r.lv.push, 0)} -> ${f(r.sh.push, 0)} -> ${f(r.nw.push, 0)}  rudder ${f(r.lv.rudder, 0)} -> ${f(r.sh.rudder, 0)} -> ${f(r.nw.rudder, 0)}  pedal ${f(r.lv.pedal, 3)} -> ${f(r.sh.pedal, 3)} -> ${f(r.nw.pedal, 3)}  spin taken ${f(Math.abs(r.lv.roll), 0)} -> ${f(Math.abs(r.sh.roll - r.ns.roll), 0)} -> ${f(Math.abs(r.nw.roll - r.ns.roll), 0)} of Qs ${f(r.nw.Qs, 0)} (tube share ${f(r.nw.capPhi, 3)}, K ${f(r.nw.capK, 3)})`);
    console.log(`INFO   ${P.name} hands-off 5 s ${typeof SN_DE[key] === 'object' ? 'at the take-off setting (thr ' + SN_DE[key].thr + ' over ' + SN_DE[key].ramp + ' s, stick back ' + SN_DE[key].de + ', no brakes)' : 'from the brakes' + (SN_DE[key] ? ' (stick back ' + SN_DE[key] + ')' : '')}: ${f(P.swingLv, 1)} -> ${f(P.swingSh, 1)} -> ${f(P.swingNw, 1)} deg left; fin shares ${P.shares.map(x => f(x, 2)).join(' ')}`);
  }
  console.log(`INFO   DC-3 hands-off: ${f(N.dc3Lv, 2)} -> ${f(N.dc3Nw, 2)} deg (wing engines: the fin flies in no wash)`);
  console.log('INFO   OUTSIDE: Spitfire II Pilot\'s Notes - full throttle, swing held by COARSE rudder against a full starboard trim (most of the travel at the start of the run)');
  console.log('INFO   OUTSIDE: C172 - full power, right rudder as needed; the climb takes a steady light foot, nowhere near the stop (no published figure found)');
}

function judge(R) {
  const out = [];
  const chk = (ok, label, val) => out.push({ ok: !!ok, label, val });
  chk(R.inertPublished === 0 && Math.abs(R.inertSwing) < 0.01, 'INERT: propFx off publishes nothing and the hands-off roll runs straight', `published ${f(R.inertPublished)} swing ${f(R.inertSwing)} deg`);
  chk(Math.abs(R.rpm / 2150 - 1) < 0.03, 'SHAFT: the static rpm within 3 % of the J-3 tied down (2150)', `${f(R.rpm, 0)} rpm`);
  chk(Math.abs(R.Q / R.Qref - 1) < 0.01, 'SHAFT: the static torque is P/omega_rated at the prop shaft', `${f(R.Q, 1)} vs ${f(R.Qref, 1)} N.m`);
  chk(R.I > 0.2 && R.I < 2 && Math.abs(R.H / R.Href - 1) < 0.01, 'SHAFT: H = I . Omega, I from the blades (0.2-2 kg.m2)', `I ${f(R.I)} H ${f(R.H, 1)} vs ${f(R.Href, 1)}`);
  const S = R.signs;
  const sign = (k, want, unit) => {
    const a = S[k + '1'], b = S[k + '-1'];
    chk(Math.sign(a) === want && Math.abs(a) > 1e-3, `SIGN ${k}: the Lycoming hand ${want > 0 ? '+' : '-'} (${unit})`, `${f(a, 4)}`);
    chk(Math.sign(b) === -want && Math.abs(b + a) < 0.25 * Math.abs(a), `SIGN ${k}: the other hand mirrors it (25 %)`, `${f(b, 4)} vs ${f(-a, 4)}`);
  };
  sign('torque', -1, 'bank on the gear, + = right wing down');
  sign('swirl', 1, 'hands-off swing, + = left');
  sign('gyro', 1, 'yaw after a nose-down pitch rate, + = left');
  sign('pfactor', 1, `yaw at alpha ${f(S.pfAlpha, 1)} deg, + = left`);
  chk(S.pfAlpha > 3, 'SIGN pfactor: flown at a positive angle of attack (> 3 deg)', f(S.pfAlpha, 1));
  chk(R.coupleF < 1e-9 && R.coupleM < 1e-9, 'COUPLES: every pass, the forces on a node set sum to nothing and make exactly the moment (1e-9 per N.m)', `net ${R.coupleF.toExponential(2)} /m, miss ${R.coupleM.toExponential(2)}`);
  chk(R.twinSameTq > 300 && Math.abs(R.twinCtrTq) < 1, 'TWIN: same-hand torques add (> 300 N.m), counter-rotating cancel (< 1 N.m)', `${f(R.twinSameTq, 1)} / ${f(R.twinCtrTq, 3)} N.m`);
  chk(R.twinSameBank < -0.01 && Math.abs(R.twinCtrBank) < 0.2 * Math.abs(R.twinSameBank), 'TWIN: same-hand leans left on the gear, counter-rotating under a fifth of it', `${f(R.twinSameBank)} / ${f(R.twinCtrBank)} deg`);
  chk(Math.abs(R.twinCtrSwing - R.twinOffSwing) < 0.2 * Math.abs(R.twinSameSwing - R.twinOffSwing) && Math.abs(R.twinSameSwing - R.twinOffSwing) > 0.05,
    'TWIN: the counter-rotating swing under a fifth of the same-hand swing', `same ${f(R.twinSameSwing - R.twinOffSwing, 2)} counter ${f(R.twinCtrSwing - R.twinOffSwing, 2)} deg`);
  if (R.sn) { judgeSwirlNew(R.sn, chk); judgeCases(R.sn.cases, chk); }
  return out;
}

const R = measure();
R.sn = swirlNewMeasure();
infoSwirlNew(R.sn); infoCases(R.sn.cases);
const rows = judge(R);
let fails = 0;
for (const r of rows) { if (!r.ok) fails++; console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.label} - ${r.val}`); }
if (SELF) {
  // each doctored record must turn its own check red
  const doc = [
    ['torque wrong way', R2 => { R2.signs.torque1 *= -1; }],
    ['gyro unmirrored', R2 => { R2.signs['gyro-1'] = R2.signs.gyro1; }],
    ['swirl absent', R2 => { R2.signs.swirl1 = 0; }],
    ['P-factor at negative alpha', R2 => { R2.signs.pfAlpha = -2; }],
    ['a couple with a force', R2 => { R2.coupleF = 1e-3; }],
    ['counter-rotation not cancelling', R2 => { R2.twinCtrTq = 50; }],
    ['the switch leaking', R2 => { R2.inertSwing = 0.5; }],
    ['the torque off its rating', R2 => { R2.Q *= 1.05; }],
    ['SWIRL-NEW leaking into a live sim', R2 => { R2.sn.leakB += 1e-6; }],
    ['SWIRL-NEW moving the DC-3', R2 => { R2.sn.dc3Nw += 0.1; }],
    ['SWIRL-NEW (c) fin taking more spin than its tube carries', R2 => { const r = R2.sn.planes.metal.rows[0]; r.nw.roll = r.ns.roll + 2 * r.nw.capB + 10; }],
    ['SWIRL-NEW (c) a bound above the shaft torque', R2 => { const n = R2.sn.planes.cub.rows[1].nw; n.capB = 2 * Math.abs(n.Qs); }],
    ['SWIRL-NEW (c) the tube integral off', R2 => { R2.sn.planes.spitfire.rows[0].gridPhi += 0.05; }],
    ['CASE 1a the opposite pair not cancelling', R2 => { const r = R2.sn.cases.coax[1].nw; r.yaw = 0.1 * R2.sn.cases.coaxSame[1].nw.yaw; }],
    ['SWIRL-NEW share out of range', R2 => { R2.sn.planes.cub.shares[0] = 1.2; }],
  ];
  let caught = 0;
  for (const [name, fn] of doc) { const R2 = JSON.parse(JSON.stringify(R)); fn(R2); const red = judge(R2).some(r => !r.ok); if (red) caught++; console.log(`selftest ${red ? 'caught' : 'MISSED'}: ${name}`); }
  if (caught !== doc.length) fails++;
}
console.log(`${rows.length - fails}/${rows.length} checks`);
console.log(`GATE ENGTORQUE: ${fails ? 'FAIL (' + fails + ')' : 'PASS'}`);
process.exit(fails ? 1 : 0);
