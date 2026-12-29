#!/usr/bin/env node
// GATE OBSTARM (WS-768 part 2, Deform's rule; the rows by * Engines · heat, 28 Dec) - AN OBSTACLE ARMS THE FRAME ONLY IN REACH.
//   node tools/_obstarm_check.js   -> "GATE OBSTARM: PASS|FAIL"
// The rule (30_solver obstFrame, OBST-NEAR): a record in the solver's list (its circle within xr + 15 m of the CG) arms the damage
// layer's careful substeps only when an occupied cell (a grid shape's column meeting the box's heights) or a piece's own box comes
// within the nodes' box grown by the margin (1 m + two frames' travel). The page's own worker world proved it on four starts
// (obstarm-1: the same bits every second, tw_ski 93 % armed -> 3.6 %, HOME 34 % -> 0, w20 17.5 % -> 0). This gate holds the edges,
// on a flat strip with obstacles placed by hand, every case flown twice on the same core: the rule, and params.obstArmOld (the old
// rule: any record arms - the control).
//   1 A C172 STANDING with a car abeam, alongside, its flank 1.5 m past the reach (in the list, out of reach; the gap printed): 0 frames
//     in reach (the old: all), the same bits as with no car, armed as with no car (the old rule's bits may differ, as in 2, by name)
//   2 A DC-3 STANDING with a car abeam the same way (its half span ~14.5 m: in the list, out of reach): 0 frames in reach
//     and the same bits as with no car (the old rule armed every frame and so ended the spawn grace: its bits may differ, by name,
//     with the first frame they do)
//   3 THE NARROW HANGAR (A0's row 8): a C172 taxiing out of a hangar 0.3 m wider than its span to a side - every frame within reach
//     of a wall, so armed as before: the same bits as the old rule, and it got out (its tail past the door)
//   4 THE WIDE HANGAR: the same out of a hangar 4 m wider a side - in its middle out of reach: the same bits, fewer frames in reach
//   5 THE ROLL INTO THEM: a C172 at 20 m/s into a car and on into the narrow hangar's back wall - the same bits to the first break
//     (the user's rule: identical before the first break), and it broke
//   6 THE WING TIP AT 0.3 m: a C172 rolling at 1.4 m/s past a car, its tip 0.3 m off the car's flank - the same bits, in reach
//   7 THE TURNING ROLL: a C172 at 6 m/s, full rudder, a car on the arc - the same bits to the first break (or to the end, unbroken)
//   8 THE MUTANT: params.obstArmMg0 (no margin, no travel) must see fewer frames in reach than the rule at 6 (in reach only by the
//     margin) and on 5 or 7
// "In reach" is the solver's own count (sim.out.obstNear, obstFrame's _obNearN); "armed" (armedN: every arming) is printed only.
// Printed: per case the frames in reach and armed (rule / old), the first break's frame, and the ms a step of 1 (rule / old: one run, a reading).
'use strict';
const path = require('path'), crypto = require('crypto');
const TL = require(path.join(__dirname, '_treecrash_lib.js')), C = TL.core(), { loadBuild } = require(path.join(__dirname, '_load_build.js'));
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const SPEC = f => loadBuild(path.join(__dirname, '..', 'builds', f)).spec;
const C172 = SPEC('cessna172r_2026-11-08.json'), DC3 = SPEC('candidates/dc3_2026-10.json');
const hash = sim => crypto.createHash('sha1').update(Buffer.from(new Float64Array(sim.p).buffer)).update(Buffer.from(new Float64Array(sim.v).buffer)).digest('hex').slice(0, 12);
// a hollow hangar: three walls and a roof (thick 0.3 m, high 4.2 m, the roof 4.2-4.4: over a C172 and its 1 m margin), its door open toward +f, built straight in the
// world's axes about (cx, cz) (yaw 0: the walls are where the triangles say) - a grid shape whose occupied columns are the walls, the
// inside under the roof a column at 3.6 m
function hangar(W, cx, cz, fx, fz, wIn, dIn) {
  const t = 0.3, H = 4.2, R = 4.4, pos = [], idx = [];
  const rx = -fz, rz = fx;   // across
  const slab = (a0, a1, b0, b1, y0, y1) => {   // a: along f, b: across, in metres from the centre
    const base = pos.length / 3;
    for (const [a, b, y] of [[a0, b0, y0], [a1, b0, y0], [a1, b1, y0], [a0, b1, y0], [a0, b0, y1], [a1, b0, y1], [a1, b1, y1], [a0, b1, y1]])
      pos.push(a * fx + b * rx, y, a * fz + b * rz);
    for (const q of [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]) idx.push(base + q);
  };
  const hw = wIn / 2, hd = dIn / 2;
  slab(-hd - t, hd, -hw - t, -hw, 0, H);            // the left wall
  slab(-hd - t, hd, hw, hw + t, 0, H);              // the right wall
  slab(-hd - t, -hd, -hw - t, hw + t, 0, H);        // the back wall
  slab(-hd - t, hd, -hw - t, hw + t, H, R);         // the roof
  const shape = C.OBSTACLES.rasterise(pos, idx, 0.1);
  return W.obstacles.add({ x: cx, z: cz, yaw: 0, y0: 0, shape, tag: 'hangar' });
}
// a car ALONGSIDE the heading (fx, fz): box() puts its length L on local z and its width W on local x, and penetration's local x
// runs along (c, -s) = (cos yaw, -sin yaw) - so local x across, (-fz, fx), is yaw = -atan2(fx, -fz): its 0.9 m flank faces abeam
// (obstarmgate-2 had it turned across, its end 2.25 m from its centre: Deform, 29 Dec)
const car = (W, x, z, fx, fz) => W.obstacles.add({ x, z, yaw: -Math.atan2(fx, -fz), y0: 0, shape: C.OBSTACLES.box(4.5, 1.8, 1.6, C.OBSTACLES.VEHICLE_CELL), tag: 'car' });
// the airframe's extent about its CG: along the heading (front / back) and across (half span)
const extent = (sim, fx, fz) => { const g = sim.cgPos(); let fw = -1e9, bk = 1e9, sp = 0;
  for (let i = 0; i < sim.n; i++) { const dx = sim.p[i*3] - g[0], dz = sim.p[i*3+2] - g[2], a = dx * fx + dz * fz, b = -dx * fz + dz * fx;
    if (a > fw) fw = a; if (a < bk) bk = a; if (Math.abs(b) > sp) sp = Math.abs(b); }
  return { g, fw, bk, sp }; };
// one flight: the card, `extra` params (obstArmOld / obstArmMg0), `setup(W, sim, fx, fz)` places the obstacles and the start, N frames;
// per frame the hash every 30 frames, the first break's frame and hash, armed frames, yields, breaks, ms
function fly(spec, extra, setup, N) {
  const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
  def.params = Object.assign({}, def.params, { damage: true }, extra);
  const { W, strip } = TL.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
  const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
  const S = setup(W, sim, fx, fz) || {};
  const a0 = sim.damage().armedN || 0, tr = []; let fb = -1, hb = null, ms = 0, near = 0, seen = false;
  for (let f = 0; f < N; f++) {
    if (S.each) S.each(sim, f);
    const t = process.hrtime.bigint(); sim.step(1 / 60); ms += Number(process.hrtime.bigint() - t) / 1e6;
    const on = sim.out && sim.out.obstNear; if (on !== undefined) seen = true; if (on > 0) near++;
    if (f % 30 === 29) tr.push(hash(sim));
    if (fb < 0 && sim.damage().breaks > 0) { fb = f; hb = hash(sim); }
  }
  const D = sim.damage(), e = extent(sim, fx, fz);
  if (!seen) throw new Error("no sim.out.obstNear: the solver does not answer the in-reach count (WS-768 obstFrame)");
  return { tr, fb, hb, end: hash(sim), near, armed: (D.armedN || 0) - a0, y: D.yields, b: D.breaks, ms: +(ms / N).toFixed(3), cg: e.g, S, fx, fz, ext: e };
}
const OLD = { obstArmOld: true }, MG0 = { obstArmMg0: true };
const sameAll = (A, B) => A.end === B.end && A.tr.length === B.tr.length && A.tr.every((h, i) => h === B.tr[i]);
// to the first break: every hash before it (and the break's own frame and hash) the same; unbroken = sameAll
const sameToBreak = (A, B) => { if (A.fb < 0 && B.fb < 0) return sameAll(A, B); if (A.fb !== B.fb || A.hb !== B.hb) return false;
  const k = Math.floor((A.fb + 1) / 30); for (let i = 0; i < k; i++) if (A.tr[i] !== B.tr[i]) return false; return true; };
// (in reach = frames with sim.out.obstNear > 0, the rule's own count - what these rows judge; armed = the damage layer's armedN, every
//  arming: the members' load, the scrape, the ground... - printed, never judged: obstarmgate-2, a C172 / DC-3 standing on the brake in
//  flatWorld armed 600 / 600 under both rules with a car out of reach, by something else than the car)
const said = (A, B) => `in reach ${A.near} / ${B.near}, armed ${A.armed} / ${B.armed} (rule / old), yields ${A.y} / ${B.y}, breaks ${A.b} / ${B.b}${A.fb >= 0 || B.fb >= 0 ? ', first break frame ' + A.fb + ' / ' + B.fb : ''}`;
const both = (spec, setup, N) => [fly(spec, {}, setup, N), fly(spec, OLD, setup, N)];

// 1 the C172 standing, a car abeam, its near flank 1.5 m outside the reach (half span + 1 m margin): the centre at half span + 1 + 0.9 + 1.5
// gap: the car footprint's plan box (its 4 corners) to the frame box (the nodes' extent + 1 + 2 vmax / 60), in metres - out of reach > 0
const gapOf = (sim, cx, cz, fx, fz) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, v2 = 0, a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let i = 0; i < sim.n; i++) { const x = sim.p[i*3], z = sim.p[i*3+2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    const s2 = sim.v[i*3] ** 2 + sim.v[i*3+1] ** 2 + sim.v[i*3+2] ** 2; if (s2 > v2) v2 = s2; }
  const mg = 1 + 2 * Math.sqrt(v2) / 60; x0 -= mg; x1 += mg; z0 -= mg; z1 += mg;
  for (const [a, b] of [[2.25, 0.9], [2.25, -0.9], [-2.25, 0.9], [-2.25, -0.9]]) { const x = cx + a * fx - b * fz, z = cz + a * fz + b * fx;
    if (x < a0) a0 = x; if (x > a1) a1 = x; if (z < b0) b0 = z; if (z > b1) b1 = z; }
  const gx = Math.max(a0 - x1, x0 - a1, 0), gz = Math.max(b0 - z1, z0 - b1, 0); return Math.hypot(gx, gz); };
const abeam = (W, sim, fx, fz) => { const e = extent(sim, fx, fz), d = e.sp + 1 + 0.9 + 1.5, cx = e.g[0] - fz * d, cz = e.g[2] + fx * d;
  car(W, cx, cz, fx, fz); Object.assign(sim.ctl, { thr: 0, brake: 1 }); return { d, gap: gapOf(sim, cx, cz, fx, fz) }; };
// the first 30-frame window whose hash differs between A and B (null: the same to the end) - the old rule's own effect on a car out of
// reach, printed by name: a record in its list armed the frame, which ends the spawn grace (armFrame: armX ends it)
const oldAt = (A, B) => { const k = A.tr.findIndex((h, i) => h !== B.tr[i]); return k < 0 ? (A.end === B.end ? null : A.tr.length * 30) : (k + 1) * 30; };
const noCar = (W, sim) => { Object.assign(sim.ctl, { thr: 0, brake: 1 }); };
{ const [A, B] = both(C172, abeam, 600), Z = fly(C172, {}, noCar, 600);
  const at = oldAt(A, B);
  verdict(A.S.gap > 0.5 && sameAll(A, Z) && A.near === 0 && B.near > 500 && A.armed === Z.armed, `1 a C172 standing, a car abeam at ${A.S.d.toFixed(1)} m (its nearest point ${A.S.gap.toFixed(2)} m outside the reach), 600 frames: ${sameAll(A, Z) ? 'the same bits as with no car' : 'DIFFERS from no car'}; ${said(A, B)}; no car: armed ${Z.armed}; the old rule's bits ${at === null ? 'the same' : 'differ by frame ' + at + ' (its list arming ended the spawn grace: its ' + B.y + ' yields)'}`);
  console.log(`     (1: ms a step ${A.ms} / ${B.ms}, rule / old)`); }
// 2 the DC-3 standing, a car 16.5 m abeam
{ const [A, B] = both(DC3, abeam, 600), Z = fly(DC3, {}, noCar, 600);
  // (the rule must fly the DC-3 as if the car were not there - the same bits as no car; the OLD rule may differ, by name: a record in
  //  its list armed the frame, which ends the spawn grace (armFrame: armX ends it) - the old rule's own effect, printed with the
  //  first 30-frame window whose hash differs)
  const at = oldAt(A, B);
  verdict(A.S.gap > 0.5 && sameAll(A, Z) && A.near === 0 && A.b === 0 && B.near > 500, `2 a DC-3 standing, a car abeam at ${A.S.d.toFixed(1)} m (half span ${A.ext.sp.toFixed(1)} m; its nearest point ${A.S.gap.toFixed(2)} m outside the reach), 600 frames: ${sameAll(A, Z) ? 'the same bits as with no car' : 'DIFFERS from no car'}; ${said(A, B)}; no car: armed ${Z.armed}, yields ${Z.y}; the old rule's bits ${at === null ? 'the same' : 'differ by frame ' + at + ' (its list arming ended the spawn grace: its ' + B.y + ' yields)'}`); }
// 3 / 4 out of a hangar: the C172 inside, its nose 0.5 m inside the door, the hangar `side` m wider than the span a side and 1 m deeper
// than the airframe behind it; a third of the throttle, the brake off, 1200 frames
const outOf = side => (W, sim, fx, fz) => { const e = extent(sim, fx, fz), wIn = 2 * (e.sp + side), dIn = e.fw - e.bk + 1.5;
  const ca = (e.fw - 0.5) - dIn / 2;   // the hangar's centre along f from the CG: the door (+dIn/2) 0.5 m ahead of the nose
  hangar(W, e.g[0] + fx * ca, e.g[2] + fz * ca, fx, fz, wIn, dIn);
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
  Object.assign(sim.ctl, { thr: 0.35, brake: 0 }); return { door: ca + dIn / 2, g0: e.g, bk0: e.bk }; };
const gotOut = R => { const along = (R.cg[0] - R.S.g0[0]) * R.fx + (R.cg[2] - R.S.g0[2]) * R.fz; return along + R.ext.bk > R.S.door; };
{ const [A, B] = both(C172, outOf(0.3), 1200), [P, Q] = both(C172, outOf(4), 1200);
  verdict(sameAll(A, B) && gotOut(A) && A.b === 0, `3 THE NARROW HANGAR (0.3 m a side): a C172 taxiing out, 1200 frames: ${sameAll(A, B) ? 'the same bits' : 'DIFFER'} as the old rule, ${gotOut(A) ? 'out (the tail past the door)' : 'NOT OUT'}; ${said(A, B)}`);
  verdict(sameAll(P, Q) && gotOut(P) && P.near < Q.near, `4 THE WIDE HANGAR (4 m a side): ${sameAll(P, Q) ? 'the same bits' : 'DIFFER'}, ${gotOut(P) ? 'out' : 'NOT OUT'}, fewer frames in reach in its middle - ${said(P, Q)}`); }
// 5 the roll at 20 m/s into a car 15 m ahead and on into the narrow hangar's back wall (the hangar facing the plane, its back wall 40 m on)
const roll = (W, sim, fx, fz) => { const e = extent(sim, fx, fz), wIn = 2 * (e.sp + 0.3), dIn = 12;
  car(W, e.g[0] + fx * (e.fw + 15), e.g[2] + fz * (e.fw + 15), fx, fz);
  const ca = e.fw + 40 - dIn / 2;   // the back wall's inner face 40 m past the nose; the hangar's door (28 m on) faces the plane (-f)
  hangar(W, e.g[0] + fx * ca, e.g[2] + fz * ca, -fx, -fz, wIn, dIn);
  for (let i = 0; i < sim.n; i++) { sim.v[i*3] = 20 * fx; sim.v[i*3+2] = 20 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); };
let R5 = null;
{ const [A, B] = both(C172, roll, 360); R5 = A;
  verdict(sameToBreak(A, B) && A.b > 0, `5 THE ROLL at 20 m/s into a car and a hangar's back wall, 360 frames: ${sameToBreak(A, B) ? 'the same bits to the first break' : 'DIFFER before the first break'}; ${said(A, B)}`); }
// 6 the wing tip 0.3 m off a car's flank, rolling at 1.4 m/s: the car's near flank (half-width 0.9) at the tip + 0.3, alongside the path
const tip = (W, sim, fx, fz) => { const e = extent(sim, fx, fz), off = e.sp + 0.3 + 0.9;
  car(W, e.g[0] + fx * 2 - fz * off, e.g[2] + fz * 2 + fx * off, fx, fz);   // (alongside from the start, 2 m ahead of the CG)
  for (let i = 0; i < sim.n; i++) { sim.v[i*3] = 1.4 * fx; sim.v[i*3+2] = 1.4 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); };
let R6 = null;
{ const [A, B] = both(C172, tip, 600); R6 = A;
  verdict(sameAll(A, B) && A.near > 0 && A.b === 0, `6 THE WING TIP 0.3 m off a car at 1.4 m/s, 600 frames: ${sameAll(A, B) ? 'the same bits' : 'DIFFER'}, in reach; ${said(A, B)}`); }
// 7 the turning roll: 6 m/s, full rudder, a car each side 12 m ahead and 3 m off (the arc meets one)
const turn = (W, sim, fx, fz) => { const e = extent(sim, fx, fz);
  for (const s of [-1, 1]) car(W, e.g[0] + fx * 12 - fz * 3 * s, e.g[2] + fz * 12 + fx * 3 * s, fx, fz);   // (one each side: the arc meets one, whichever way the rudder turns it)
  for (let i = 0; i < sim.n; i++) { sim.v[i*3] = 6 * fx; sim.v[i*3+2] = 6 * fz; } Object.assign(sim.ctl, { thr: 0.3, brake: 0, dr: 1 });
  if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); };
let R7 = null;
{ const [A, B] = both(C172, turn, 600); R7 = A;
  verdict(sameToBreak(A, B), `7 THE TURNING ROLL at 6 m/s, full rudder, a car on the arc, 600 frames: ${sameToBreak(A, B) ? 'the same bits' + (A.fb >= 0 ? ' to the first break' : '') : 'DIFFER'}; ${said(A, B)}`); }
// 8 the mutant: no margin, no travel
{ const M5 = fly(C172, MG0, roll, 360), M7 = fly(C172, MG0, turn, 600), M6 = fly(C172, MG0, tip, 600);
  // (the rolling rows stay armed by the ground and the scrape, so the margin cannot show in their bits - obstarmgate-2: the bits the
  //  same; it shows in the frames in reach: without it the rule sees an obstacle only once the nodes' raw box meets it)
  // (REDS 29 Dec: live on the count where the car stands inside span + margin - 6, the tip 0.3 m off: in reach only by the margin)
  const live = M6.near < R6.near && (M5.near < R5.near || M7.near < R7.near);
  verdict(live, `8 THE MUTANT (params.obstArmMg0, no margin): in reach at the tip ${M6.near} / ${R6.near}, on the roll ${M5.near} / ${R5.near}, on the turn ${M7.near} / ${R7.near} (mutant / rule) - ${live ? 'the margin is what 6 and 5 / 7 read' : 'NOT LIVE: 6 or 5 / 7 do not see the margin'}; the bits ${sameToBreak(M5, R5) && sameAll(M7, R7) && sameAll(M6, R6) ? 'the same' : 'leave the rule\'s'} (printed)`); }
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log('GATE OBSTARM: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
