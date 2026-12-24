#!/usr/bin/env node
// GATE WINCH (WINCH, 2026-11-13) - THE GLIDER WINCH LAUNCH on Jolene AFB's 13/31 (2325 m, paved): src/vehicle/winch.js's
// line (tow.js's tension-only spring-damper through sim.onSubstep + sim.impulse, no solver change) from the glider's nose
// hook to a FIXED drum at the far end of the cable, its rest length reeled in at the drum's speed; the drum's engine and
// its driver (full power on the ground run, the glider's airspeed held in the climb, easing off over the top, the brake
// after the release, the guillotine); the glider the MOTORGLIDER archetype, motor off (GATE TOW's), flown by winch.js's
// hands (the page's player flies it himself, the autopilot with these hands).
//   LAUNCH    1000 m of cable from runway 13's end: lift-off, the climb, the back-release at the top - the height, the
//             speed held, the line never past its weak link, the drum never past its top speed
//   GLIDE     after the release: 15 s, wings level, the speed held
//   RELEASE   the pilot's key at 100 m: the line off at once, the drum braked to a stop
//   WEAK      a 1.5 kN weak link: it breaks in the ground run's pull, said so
//   CUT       a back-release that does not let go (relDeg 89): the winch driver fires the guillotine
//   SHORT     600 m of cable: a lower launch, the same laws
//   AUTOPILOT the hands up the line, the game's pilot 2 s after the release (the page's handover): GLIDE
//   CIRCUIT   the glider's circuit to a landing on the runway after the launch
//   PERF      the line's cost a frame
//   DRAWS     (WS-126) the winch merged by material: a handful of draws, no per-draw callback, the same box and fairlead,
//             a LOD (whole with shadows / its large bags / nothing)
//   MODULE    the page's half (winch_mode.js) run in node on a three scene: the winch drawn and weathered, a launch, the plate
//   PAGE      the winch's wiring in the page (winch_mode.js, app.js, the start chooser), by its source
//   PLACED    THE USER'S PERMANENT WINCH (22 Nov: "the winch on 13/31 at the end ... not where we are taking off usually,
//             of course, at the other end ... we can winch from there"): ONE editor object in the record (xw_winch, key
//             'gen:winch' - render_premises GEN_PROPS) at 13/31's FAR end from the usual take-off (the game's own line-up:
//             the pilot's lineupPose from HOME's stand), off the paved edge, facing the line-up; winchStart from that line-up
//             takes it (none built, its whole cable), from the other end sets one up for the launch and takes it away again;
//             it collides (its own triangles, 0.5 m columns, OBSTACLES); every material PBR (MeshStandardMaterial) from
//             MATLIB; the page's hooks by their source. LONG: the launch on that whole cable from the usual line-up
// node tools/_winch_check.js [--only=LAUNCH,...]
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const ROOT = path.join(__dirname, '..');
{ const T = __dirname, src = fs.readFileSync(path.join(__dirname, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(__dirname)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require('./_cage_design.js'), C = require('./flight_core.js'), IN = require('./island_node.js');
const TW = require(path.join(ROOT, 'src/vehicle/tow.js')), WI = require(path.join(ROOT, 'src/vehicle/winch.js'));
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7)).split(',').filter(Boolean);
const want = id => !ONLY.length || ONLY.includes(id);
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(9) + ' ' + msg); if (!ok) fails++; };
const f = (x, n = 1) => (x == null || !isFinite(x)) ? '-' : (+x).toFixed(n);

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8') });
const aH = W.aerodromes.find(a => a.id === 'HOME');
const A = TPL.of(DS).TEST_PLANES.find(x => x.key === 'motorglider');
const DEF0 = C.buildGen(DS.designBake(A.sel, A.over));
// runway 13's end and its direction (the runway's own record: the centreline from the end the glider lines up at)
const ux = Math.cos(aH.hdg), uz = Math.sin(aH.hdg);
const P0 = { x: aH.x - ux * (aH.len / 2 - 60), z: aH.z - uz * (aH.len / 2 - 60) }, dx = ux, dz = uz;

// one launch: o = { L (m of cable), relDeg, weak, releaseAt (m), T (s), pilot, after (s after the release), noLine }
function launch(o) {
  o = Object.assign({ L: 1000, T: 150, after: 15 }, o || {});
  const def = o.key ? C.buildGen(DS.designBake(TPL.of(DS).TEST_PLANES.find(x => x.key === o.key).sel, TPL.of(DS).TEST_PLANES.find(x => x.key === o.key).over)) : DEF0, sim = C.makeSim(def, W); sim.reset(0);
  let hdg = Math.atan2(dz, dx);
  C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60);
  let xA = sim.axes()[0];
  if (-xA[0] * dx - xA[2] * dz < 0) { sim.reset(0); hdg += Math.PI; C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60); xA = sim.axes()[0]; }
  // (o.tip: a glider on ONE wheel let down on its wingtip, as it waits on the grass - the placement stands it level: its
  //  nodes rolled `tip` deg right about the fore-aft axis through the CG, then 2 s to settle onto the tip skid)
  if (o.tip) { const c = sim.cgPos(), ax = sim.axes()[0], n = Math.hypot(ax[0], ax[1], ax[2]), k = [ax[0] / n, ax[1] / n, ax[2] / n], th = o.tip / 57.3, cs = Math.cos(th), sn = Math.sin(th);
    for (let i = 0; i < sim.n; i++) { const r = [sim.p[i * 3] - c[0], sim.p[i * 3 + 1] - c[1], sim.p[i * 3 + 2] - c[2]], d = k[0] * r[0] + k[1] * r[1] + k[2] * r[2];
      const x = [k[1] * r[2] - k[2] * r[1], k[2] * r[0] - k[0] * r[2], k[0] * r[1] - k[1] * r[0]];
      for (let j = 0; j < 3; j++) { sim.p[i * 3 + j] = c[j] + r[j] * cs + x[j] * sn + k[j] * d * (1 - cs); sim.v[i * 3 + j] = 0; } }
    for (let i = 0; i < 120; i++) sim.step(1 / 60); }
  sim.setEngine(0, { key: 'off' });
  const hook = WI.winchHookNodes(sim); let hx = 0, hz = 0; hook.nodes.forEach((i, k) => { hx += sim.p[i * 3] * hook.w[k]; hz += sim.p[i * 3 + 2] * hook.w[k]; });
  const ax = hx + dx * o.L, az = hz + dz * o.L, anchor = [ax, W.terrainH(ax, az) + WI.WINCH_FAIRLEAD.y, az];
  const sheet = C.machineSheet(def), Vs = sheet.Vs, vT = Math.max(1.6 * Vs, def.params.ap.VClimb * 1.15);
  const wn = WI.makeWinch({ anchor });
  const line = o.noLine ? null : WI.makeWinchLine(sim, wn, { hook, weak: o.weak, relDeg: o.relDeg, vTarget: vT, groundAt: (x, z) => W.terrainH(x, z) });
  const hands = WI.makeWinchHands(sim, { ground: W.terrainH(hx, hz), vMin: 1.25 * Vs, wingRunner: o.wingRunner });
  const ap = o.pilot ? C.makePilot(sim, def, W) : null; if (ap) ap.setRoute(aH, aH);
  const R = { mass: sim.totalM, hook: hook.nodes.length, vT, Vs, lift: null, rel: null, relT: null, relH: null, relV: null, relX: null, maxH: 0, bad: false, vdMax: 0, after: [], ms: 0, n: 0, line, wn, vClimb: [], handed: null, runMax: 0, bankG: 0, bank0: null };
  const dt = 1 / 60;
  for (let fr = 0, t = 0; fr < o.T * 60; fr++, t = fr * dt) {
    if (line) line.before();
    if (ap && !R.handed && line && !line.on && R.relT !== null && t - R.relT > 2) { R.handed = { t }; ap.reEngage({ phase: 'CLIMB' }); }
    if (R.handed) ap.update(dt); else { const hr = hands(line, dt); if (hr && hr.runF) R.runMax = Math.max(R.runMax, Math.abs(hr.runF)); }
    if (R.lift === null && sim.wheelsOnGround()) { const b = Math.abs(Math.asin(Math.max(-1, Math.min(1, sim.axes()[2][1])))) * 57.3; if (R.bank0 === null) R.bank0 = b; R.bankG = Math.max(R.bankG, b); if (R.bank6 == null && Math.hypot(...sim.cgVel()) >= 6) R.bank6 = b; }   // (WS-090: the wings on the ground run)
    const a = process.hrtime.bigint(); sim.step(dt); R.ms += Number(process.hrtime.bigint() - a) / 1e6; R.n++;
    if (line) line.after(dt);
    if (sim.stats().bad) { R.bad = true; break; }
    const cg = sim.cgPos(), cv = sim.cgVel(), agl = cg[1] - W.terrainH(cg[0], cg[2]), Vg = sim.out && sim.out.V > 0 ? sim.out.V : Math.hypot(...cv);
    R.maxH = Math.max(R.maxH, agl); R.vdMax = Math.max(R.vdMax, wn.vd);
    if (R.lift === null && !sim.wheelsOnGround()) R.lift = { t, V: Vg, x: Math.hypot(cg[0] - P0.x, cg[2] - P0.z) };
    if (process.env.WINCH_TRACE && fr % 120 === 0 && line) { const xa = sim.axes()[0], th = Math.asin(-xa[1]) * 57.3, vs = cv[1];
      console.log('  t ' + f(t, 0).padStart(3) + '  h ' + f(agl, 0).padStart(4) + '  V ' + f(Vg) + '  vs ' + f(vs) + '  pitch ' + f(th, 0).padStart(3) + '  line ' + f(line.angle, 0).padStart(3) + '° ' + f(line.Tmean / 1000, 2) + ' kN  rest ' + f(line.Lrest, 0) + '  drum ' + f(wn.vd) + ' thr ' + f(wn.thr, 2) + ' ' + wn.phase + '  de ' + f(sim.ctl.de, 2)); }
    if (line && line.on && agl > 30) R.vClimb.push(Vg);
    if (line && o.releaseAt && line.on && agl >= o.releaseAt) line.release();
    if (line && !line.on && R.rel === null) { R.rel = line.released; R.relT = t; R.relH = agl; R.relV = Vg; R.relX = Math.hypot(cg[0] - anchor[0], cg[2] - anchor[2]); R.relAng = line.angle; }
    if (R.rel !== null) { const zR = sim.axes()[2]; R.after.push([t - R.relT, Vg, Math.abs(Math.asin(Math.max(-1, Math.min(1, zR[1])))) * 57.3, agl, wn.vd]);
      if (t - R.relT >= o.after || (R.handed && ap.phase === 'STOPPED')) break; }
  }
  if (ap) { R.ap = ap; R.phases = (ap.report.phases || []).map(q => q.phase); }
  return R;
}
const span = a => a.length ? f(Math.min(...a)) + '-' + f(Math.max(...a)) : '-';

let L1 = null;
if (want('LAUNCH') || want('GLIDE')) {
  L1 = launch({});
  const ok = !L1.bad && L1.lift && L1.lift.t < 15 && L1.rel && /top of the launch/.test(L1.rel) && L1.relH > 200 && L1.line.Tmax < L1.line.weak && L1.vdMax <= 32 && L1.relV > 0.85 * L1.vT && L1.relV < 1.45 * L1.vT;
  if (want('LAUNCH')) row('LAUNCH', ok, 'the motorglider (motor off, ' + f(L1.mass, 0) + ' kg; the hook ' + L1.hook + ' nodes) on 1000 m of cable to the winch, Jolene AFB 13/31 from runway 13\'s end: lift-off ' +
    (L1.lift ? f(L1.lift.t) + ' s, ' + f(L1.lift.V) + ' m/s, ' + f(L1.lift.x, 0) + ' m' : 'NONE') + '; the climb at ' + span(L1.vClimb) + ' m/s (the driver holds ' + f(L1.vT) + ', Vs ' + f(L1.Vs) + '); released at ' +
    (L1.relH != null ? f(L1.relH, 0) + ' m, ' + f(L1.relT, 0) + ' s, ' + f(L1.relV) + ' m/s, ' + f(L1.relX, 0) + ' m short of the winch (' + L1.rel + ')' : 'NEVER') + '; the line ' + f(L1.line.Tmax / 1000, 2) + ' kN at most (weak link ' + f(L1.line.weak / 1000, 1) + ' kN); the drum ' + f(L1.vdMax) + ' m/s at most');
}
// WS-090 (28 Nov - the register: "for sailplanes with a single/central wheel, keep the wings level during initial launch until
// sufficient lift is generated, analogous to a person running alongside and holding the wingtip"): the LS4 - one wheel,
// resting on a wingtip skid - on the cable, its winch hands with the person at the tip (tow.js makeWingRunner, as the car
// tow's) and without, both let down 6 deg onto a tip first: the hand works, the wings are more level with it than without
// as it lets go and over the whole ground run, and it lifts off. (Measured 28 Nov: the solver's LS4 does not stay on the
// tip - rolled 6 deg it settles back to ~0.4 - so the row compares the run with and without the hand, not tip vs level)
if (want('RUNNER')) {
  const Rn = launch({ key: 'ls4', T: 20, after: 0, tip: 6 }), R0 = launch({ key: 'ls4', T: 20, after: 0, tip: 6, wingRunner: false });
  row('RUNNER', !Rn.bad && Rn.lift && Rn.runMax > 0 && R0.runMax === 0 && Rn.bank6 != null && R0.bank6 != null && Rn.bank6 < R0.bank6 && Rn.bankG <= R0.bankG,
    'the LS4 (one wheel, let down on a tip) on the cable: the hand at the tip ' + f(Rn.runMax, 0) + ' N at most (without the runner ' + f(R0.runMax, 0) + '); the bank on the ground run ' +
    f(Rn.bank0) + ' deg settled, ' + f(Rn.bank6) + ' as the runner lets go at 6 m/s (without: ' + f(R0.bank6) + '), ' + f(Rn.bankG) + ' at most (without: ' + f(R0.bankG) + '); lift-off ' + (Rn.lift ? f(Rn.lift.t) + ' s, ' + f(Rn.lift.V) + ' m/s' : 'NONE') + (R0.lift ? ' (without: ' + f(R0.lift.t) + ' s)' : ' (without: NONE)'));
}
if (want('GLIDE')) {
  const A2 = L1.after, last = A2[A2.length - 1] || [0, 0, 0, 0, 0], vMin = Math.min(...A2.map(a => a[1])), vMax = Math.max(...A2.map(a => a[1])), bMax = Math.max(...A2.map(a => a[2]));
  row('GLIDE', A2.length > 0 && last[0] >= 14.9 && vMin > 16 && vMax < 45 && bMax < 15 && last[3] > 150 && last[4] < 0.5, 'released, 15 s gliding: ' + f(vMin) + '-' + f(vMax) + ' m/s, bank ' + f(bMax) + ' deg at most, ' + f(last[3], 0) + ' m at the end; the drum braked to ' + f(last[4], 2) + ' m/s');
}
if (want('RELEASE')) {
  const R = launch({ releaseAt: 100, T: 90, after: 6 }), last = R.after[R.after.length - 1] || [0, 0, 0, 0, 9];
  row('RELEASE', R.rel === 'released by the pilot' && Math.abs(R.relH - 100) < 6 && !R.bad && last[4] < 0.5, 'the key at 100 m: off at ' + f(R.relH) + ' m (' + R.rel + '); the drum ' + f(last[4], 2) + ' m/s 6 s on');
}
if (want('WEAK')) {
  const R = launch({ weak: 1500, T: 40, after: 3 });
  row('WEAK', /weak link/.test(R.rel || '') && R.relH < 20 && !R.bad, 'a 1.5 kN weak link: ' + (R.rel || 'NOT BROKEN') + ' at ' + (R.relT != null ? f(R.relT) + ' s, ' + f(R.relH) + ' m up' : '-'));
}
if (want('CUT')) {
  const R = launch({ relDeg: 89, T: 150, after: 6 });
  row('CUT', /guillotine/.test(R.rel || '') && !R.bad && R.relH > 100, 'a back-release that does not let go: ' + (R.rel || 'NEVER CUT') + ' at ' + f(R.relH, 0) + ' m, ' + f(R.relX, 0) + ' m short of the winch');
}
if (want('SHORT')) {
  const R = launch({ L: 600, T: 120, after: 3 });
  row('SHORT', !R.bad && R.rel && /top of the launch/.test(R.rel) && R.relH > 100 && R.relH < (L1 ? L1.relH : 1e9), '600 m of cable: released at ' + f(R.relH, 0) + ' m (' + R.rel + ')' + (L1 ? ', below the 1000 m launch\'s ' + f(L1.relH, 0) + ' m' : ''));
}
if (want('AUTOPILOT')) {
  const R = launch({ pilot: true, after: 40, T: 200 }), last = R.after[R.after.length - 1] || [0, 0, 0, 0];
  const ok = !R.bad && R.handed && R.phases.includes('GLIDE') && last[3] > 100 && last[1] > 16 && last[0] >= 39;
  row('AUTOPILOT', ok, 'the launch by the autopilot: released at ' + f(R.relH, 0) + ' m, the pilot from ' + (R.handed ? f(R.handed.t, 0) + ' s' : 'NEVER') + ': ' + (R.phases || []).join(' -> ') + '; 40 s on ' + f(last[3], 0) + ' m up at ' + f(last[1]) + ' m/s');
}
if (want('CIRCUIT')) {
  const R = launch({ pilot: true, after: 600, T: 760 }), ap = R.ap, Gd = ap && ap.report.glider, Ld = ap && ap.report.landing;
  const ok = !R.bad && R.phases.includes('STOPPED') && Ld && Ld.onStrip && Math.abs(Ld.offCentre) < 20 && Ld.stopLeft > 0 && Ld.sink < 1.5 && ap.report.outcome === 'completed';
  row('CIRCUIT', ok, 'released at ' + f(R.relH, 0) + ' m; ' + (Gd ? Gd.side + '-hand at ' + Gd.field + ': ' + Gd.stages.map(q => q.stage + ' ' + q.h + ' m').join(', ') : 'NO CIRCUIT') + '; ' +
    (Ld ? 'landed ' + (Ld.onStrip ? 'on the runway' : 'OFF it') + ', ' + f(Math.abs(Ld.offCentre), 1) + ' m off the centreline, sink ' + f(Ld.sink, 2) + ' m/s, ' + f(Ld.stopLeft, 0) + ' m left' : 'NO LANDING') + ' (' + (ap ? ap.report.outcome : '-') + ')');
}
if (want('PERF')) {
  const N = launch({ noLine: true, T: 20 }), Wl = launch({ T: 20 });
  const a = N.ms / N.n, b = Wl.ms / Wl.n;
  row('PERF', b < a * 1.5 + 0.3, 'the glider\'s frame ' + f(a, 3) + ' ms without the line, ' + f(b, 3) + ' ms with it (the per-substep pull: the solver\'s second loop, ' + (L1 ? L1.hook : '-') + ' impulses a substep; the drum a frame)');
}
// ---- MODULE: the page's half run in node - winch_mode.js on a real three scene and the island world, stepped as app.js's
//      loop steps a tow (towPre, the aeroplane's step, towPost; towDraw a frame; the launch started 3 s on, the autopilot's
//      hands; the release; towStop): the winch built and weathered in the scene at the far end, the cable drawn, the words ----
// ---- DRAWS (WS-126, 30 Nov: the permanent winch was ~240 meshes, no LOD, each casting a shadow, each an onBeforeRender
// forcing a full uniform upload - +239 main draws at the Cub's stand 2 km off). The winch as buildGenProp stands it,
// before and after WINCH_WX.apply: merged by material (a handful of draws, the same materials), no per-mesh callback,
// the same box in the world and the same fairlead, the parts' frames carried (aLoc, aBox); a LOD: the whole winch with
// its shadows to LOD_NEAR, the large bags without shadow to LOD_GONE, nothing past it; a second apply changes nothing.
if (want('DRAWS')) {
  const THREE = global.THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
  global.window = global.window || globalThis; window.THREE = THREE;
  globalThis.AEROWX = globalThis.AEROWX || require(path.join(ROOT, 'src', 'viewer', 'aeroweather.js'));
  globalThis.MATLIB = window.MATLIB = window.MATLIB || require(path.join(ROOT, 'src', 'viewer', 'matlib.js'));
  for (const fl of ['_gear_kit.js', '_gear_gen.js', '_winch_gen.js', '_winch_weather.js']) require(path.join(__dirname, fl));
  const WG = window.WINCH_GEN, WX = window.WINCH_WX, OBR = THREE.Object3D.prototype.onBeforeRender;
  const g = new THREE.Group(); g.position.set(1234, 56, -789); g.rotation.y = 0.7; g.scale.setScalar(1.1);
  const m = WG.build({ wx: 1, cableLen: 0, chute: 0 }); g.add(m);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.updateMatrixWorld(true);
  const census = root => { let meshes = 0, obr = 0, tris = 0; const box = new THREE.Box3(), mats = new Set();
    const walk = o => { if (o.isLOD) { walk(o.levels[0].object); return; }
      if (o.isMesh) { meshes++; if (o.onBeforeRender !== OBR || (o.material.onBeforeRender && o.material.onBeforeRender !== THREE.Material.prototype.onBeforeRender)) obr++; mats.add(o.material); box.expandByObject(o, true); const q = o.geometry; tris += (q.index ? q.index.count : q.attributes.position.count) / 3; }
      for (const c of o.children) walk(c); };
    walk(root); return { meshes, obr, tris: Math.round(tris), mats: mats.size, box }; };
  const B = census(m), fl0 = WG.fairlead(m, 0);
  WX.apply(m, { macro: WX.PRESETS.club });
  const A1 = census(m), fl1 = WG.fairlead(m, 0), lod = m.getObjectByName('winch:lod');
  const near = lod ? lod.levels[0].object.children : [], far = lod && lod.levels[1] ? lod.levels[1].object.children : [];
  const attrs = near.every(x => x.geometry.attributes.aLoc && x.geometry.attributes.aBox);
  const dBox = Math.max(B.box.min.distanceTo(A1.box.min), B.box.max.distanceTo(A1.box.max)), dFl = fl0.distanceTo(fl1);
  const levels = lod ? lod.levels.map(l => l.distance) : [];
  const shadows = near.filter(x => x.castShadow).length === near.length && far.every(x => !x.castShadow) && far.length > 0 && far.length < near.length;
  WX.apply(m, { macro: WX.PRESETS.club }); const A2 = census(m);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1e5), wp = new THREE.Vector3(), seen = [];
  if (lod) { lod.getWorldPosition(wp); for (const d of [50, WX.LOD_NEAR + 20, WX.LOD_GONE + 20, 2000]) { cam.position.set(wp.x + d, wp.y + 2, wp.z); cam.updateMatrixWorld(true); lod.update(cam); seen.push(d + ' m ' + lod.levels.map(l => l.object.visible ? l.object.children.length : '-').join('/')); } }
  const src = fs.readFileSync(path.join(__dirname, '_winch_weather.js'), 'utf8'), noPerDraw = !/uniformsNeedUpdate|onBeforeRender|uWxInv/.test(src.replace(/\/\/[^\n]*/g, ''));
  const ok = B.meshes > 150 && A1.meshes <= 16 && A1.obr === 0 && A1.mats === B.mats && A1.tris === B.tris && dBox < 1e-3 && dFl < 1e-6 && attrs &&
    levels.join() === [0, WX.LOD_NEAR, WX.LOD_GONE].join() && WX.LOD_NEAR <= 300 && WX.LOD_GONE <= 900 && shadows && A2.meshes === A1.meshes && noPerDraw &&
    seen.length === 4 && /^2000 m -\/-\/0$/.test(seen[3]);
  row('DRAWS', ok, 'the permanent winch: ' + B.meshes + ' meshes (' + B.obr + ' with an onBeforeRender) merged into ' + A1.meshes + ' (' + A1.obr + '), ' + A1.mats + ' materials of ' + B.mats + ', ' + A1.tris + ' triangles of ' + B.tris +
    '; the world box moved ' + f(dBox * 1000, 3) + ' mm, the fairlead ' + f(dFl * 1000, 4) + ' mm; aLoc + aBox ' + (attrs ? 'carried' : 'MISSING') + '; the LOD at ' + levels.join(' / ') + ' m (far: ' + far.map(x => x.name.replace('winch:far:', '')).join(', ') + ', shadows ' + (shadows ? 'near only' : 'WRONG') + '); shown: ' + seen.join(', ') +
    '; a second apply ' + (A2.meshes === A1.meshes ? 'a no-op' : 'MERGED AGAIN') + '; per draw ' + (noPerDraw ? 'nothing (no onBeforeRender, uniformsNeedUpdate or uWxInv in _winch_weather.js)' : 'SOMETHING'));
}
if (want('MODULE')) {
  const THREE = global.THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
  global.window = global.window || globalThis; window.THREE = THREE;
  Object.assign(globalThis, TW, WI);                                  // (the lazy scripts' globals: tow.js, winch.js)
  globalThis.machineSheet = C.machineSheet;
  globalThis.AEROWX = require(path.join(ROOT, 'src', 'viewer', 'aeroweather.js'));
  globalThis.MATLIB = window.MATLIB = require(path.join(ROOT, 'src', 'viewer', 'matlib.js'));
  for (const fl of ['_gear_kit.js', '_gear_gen.js', '_winch_gen.js', '_winch_weather.js']) require(path.join(__dirname, fl));
  require(path.join(ROOT, 'src', 'viewer', 'winch_mode.js'));
  const WMd = window.WINCH_MODE, scene = new THREE.Scene(), def = DEF0, sim = C.makeSim(def, W); sim.reset(0);
  C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg: Math.atan2(dz, dx) }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60);
  sim.setEngine(0, { key: 'off' });
  const res = { err: null, words: [], to: null };
  const step = () => { WMd.towPre(); sim.step(1 / 60); WMd.towPost(1 / 60); };
  (async () => {
    try {
      res.to = await WMd.winchStart({ THREE, scene, world: W, sim, def, hands: true });
      const T = WMd.tow, mdl = T.model; res.inScene = !!mdl && mdl.parent === scene && !!T.rope && T.rope.parent === scene;
      let meshes = 0, hooked = 0; mdl.traverse(o => { if (o.isMesh) { meshes++; if (o.material && o.material.onBeforeCompile && /winch/.test(String(o.material.customProgramCacheKey && o.material.customProgramCacheKey()))) hooked++; } });
      // (WS-126: the winch is merged by material - its parts counted by the merge, its draws by the scene)
      res.meshes = (mdl.userData.wxMerged && mdl.userData.wxMerged.meshes) || 0; res.draws = meshes; res.hooked = hooked;
      const fp = T.line.carP, d0 = Math.hypot(fp[0] - P0.x, fp[2] - P0.z); res.far = d0;
      res.words.push(WMd.towWords());
      for (let fr = 0; fr < 60 * 120; fr++) {
        if (!T.go && T.t > 3) T.start();
        step(); if (fr % 30 === 0) WMd.towDraw();
        if (fr === 60 * 20) res.words.push(WMd.towWords());
        if (!T.line.on && res.rel == null) { res.rel = T.line.released; const cg = sim.cgPos(); res.relH = cg[1] - W.terrainH(cg[0], cg[2]); }
        if (res.rel && T.t > (res.relT || (res.relT = T.t)) + 4) break;
      }
      WMd.towDraw(); res.ropeAfter = T.rope.visible; res.words.push(WMd.towWords());
      WMd.towStop(); res.stopped = !WMd.tow.active && !mdl.parent && sim.onSubstep == null;
      // A PERMANENT WINCH (the AFB's, placed by the scenery): one standing 900 m ahead on the centreline - the cable runs
      // to it, no second winch is built, and it stays when the launch ends
      const perm = window.WINCH_GEN.build({ wx: 1, cableLen: 0, chute: 0 }), pd = 900 + WI.WINCH_FAIRLEAD.back, px = P0.x + dx * pd, pz = P0.z + dz * pd;
      perm.position.set(px, W.terrainH(px, pz), pz); perm.rotation.y = Math.atan2(dx, dz); scene.add(perm); window.WINCH_WX.apply(perm, { macro: window.WINCH_WX.PRESETS.club });
      const sim2 = C.makeSim(def, W); sim2.reset(0); C.placeAtLineup(sim2, aH, { x: P0.x, z: P0.z, hdg: Math.atan2(dz, dx) }, W, def.refs); for (let i = 0; i < 60; i++) sim2.step(1 / 60); sim2.setEngine(0, { key: 'off' });
      const n0 = scene.children.length, to2 = await WMd.winchStart({ THREE, scene, world: W, sim: sim2, def, hands: true });
      res.perm = { to: to2, reused: WMd.tow.model === perm && !WMd.tow.own, built: scene.children.length - n0 - 1, L: WMd.tow.L };
      WMd.towStop(); res.perm.stays = perm.parent === scene;
    } catch (e) { res.err = e.message; }
    const ok = !res.err && res.inScene && res.meshes > 150 && res.hooked > 0 && res.rel && /top of the launch/.test(res.rel) && res.relH > 150 && res.stopped && /^on the winch: /.test(res.words[1] || '') && /^off the cable/.test(res.words[2] || '') &&
      res.perm && res.perm.reused && res.perm.built === 0 && res.perm.stays && Math.abs(res.perm.L - 900) < 5;
    row('MODULE', ok, res.err ? 'THREW: ' + res.err : 'winch_mode.js in node: ' + res.to + '; the winch in the scene (' + res.meshes + ' parts merged into ' + res.draws + ' meshes, the club\'s weathering on ' + res.hooked + ' of them, the fairlead ' + f(res.far, 0) + ' m from the start), the cable drawn; ' +
      'the launch by the hands: ' + (res.rel ? res.rel + ' at ' + f(res.relH, 0) + ' m' : 'NEVER RELEASED') + '; the plate: "' + res.words.join('" / "') + '"; towStop ' + (res.stopped ? 'cleared it' : 'LEFT IT') + '; a PERMANENT winch 900 m ahead: ' + (res.perm ? (res.perm.reused ? 'the cable to it (' + f(res.perm.L, 0) + ' m, ' + res.perm.built + ' built)' : 'NOT USED') + ', ' + (res.perm.stays ? 'still standing after the launch' : 'REMOVED') : '-'));
    placed().then(finish);
  })();
} else setImmediate(() => placed().then(finish));
// ---- PLACED (AFB-0220; the user's one far-end winch, 22 Nov): the AFB's permanent winch, as the record and the game stand it ------------------------------
async function placed() {
  if (!want('PLACED')) return;
  const THREE = global.THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
  global.window = global.window || globalThis; window.THREE = THREE;
  Object.assign(globalThis, TW, WI); globalThis.machineSheet = C.machineSheet;
  globalThis.AEROWX = globalThis.AEROWX || require(path.join(ROOT, 'src', 'viewer', 'aeroweather.js'));
  globalThis.MATLIB = window.MATLIB = window.MATLIB || require(path.join(ROOT, 'src', 'viewer', 'matlib.js'));
  for (const fl of ['_gear_kit.js', '_gear_gen.js', '_winch_gen.js', '_winch_weather.js']) require(path.join(__dirname, fl));
  require(path.join(ROOT, 'src', 'viewer', 'winch_mode.js'));
  const WG = window.WINCH_GEN, WMd = window.WINCH_MODE, MAT = window.MATLIB;
  const REC = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8'));
  const obs = REC.layers.objects.filter(o => o.key === 'gen:winch');
  const e0 = [aH.x - ux * aH.len / 2, aH.z - uz * aH.len / 2], nx = -uz, nz = ux;
  const st = (x, z) => [(x - e0[0]) * ux + (z - e0[1]) * uz, (x - e0[0]) * nx + (z - e0[1]) * nz];
  // each standing as render_premises buildGenProp stands it: a holder at the record's pose, the generator's group in it
  const scene = new THREE.Scene(), stood = {};
  for (const o of obs) { const g = new THREE.Group(); g.position.set(o.x, W.terrainH(o.x, o.z), o.z); g.rotation.y = o.yaw; const m = WG.build({ wx: 1, cableLen: 0, chute: 0 }); g.add(m); scene.add(g); g.updateMatrixWorld(true);
    window.WINCH_WX.apply(m, { macro: window.WINCH_WX.PRESETS.club }); stood[o.id] = { o, g, m }; }
  // THE USUAL TAKE-OFF: where the game lines a departure from HOME's stand up (app.js placeLinedUp: the pilot's lineupPose)
  const UP = (() => { const site = C.siteOf('HOME'), sim = C.makeSim(DEF0, W); sim.reset(0); if (sim.stance) sim.stance();
    if (site && site.stand) C.placeAtStand(sim, aH, site.stand); else C.placeAtAerodrome(sim, aH);
    const ap = C.makePilot(sim, DEF0, W, {}); ap.setRoute(aH, aH); ap.departFrom(aH, aH, site); return ap.lineupPose(); })();
  const dirUp = st(UP.x, UP.z)[0] > aH.len / 2 ? -1 : 1;   // the roll's direction along 13's u (-1: from the u end back)
  const farEnd = dirUp < 0 ? 0 : aH.len;                     // the far end's station (0 = 13's threshold end)
  const P1 = { x: aH.x + dirUp * ux * (aH.len / 2 - 60), z: aH.z + dirUp * uz * (aH.len / 2 - 60) };   // the other end's start: 60 m in from the far end (the winch's), rolling back
  // 1 the record: ONE winch, at the far end, facing the usual line-up
  const ids = Object.keys(stood), w = stood.xw_winch;
  let okRec = ids.length === 1 && !!w, line1 = '';
  if (w) {
    const q = st(w.o.x, w.o.z), fw = WG.fairlead(w.m, 0), L = Math.hypot(fw.x - UP.x, fw.z - UP.z);
    const e = w.m.matrixWorld.elements, face = (e[8] * ux + e[10] * uz) * dirUp;   // its +z along the roll (so its -z, the cable's side, toward the line-up): 1
    line1 = w.o.id + ' at (' + f(w.o.x, 2) + ', ' + f(w.o.z, 2) + ') yaw ' + f(w.o.yaw, 4) + ': station ' + f(q[0], 0) + ' m of ' + aH.len + ' (' + f(Math.abs(q[0] - farEnd), 0) + ' m from the far end), ' + f(Math.abs(q[1]), 1) + ' m off the centreline, the fairlead ' + f(L, 0) + ' m from the usual line-up (station ' + f(st(UP.x, UP.z)[0], 0) + '), facing it ' + f(face, 3);
    okRec = okRec && Math.abs(q[0] - farEnd) < 60 && Math.abs(q[1]) > 24 && Math.abs(q[1]) < 27 && L > 1500 && face > 0.99;
    w.L = L;
  }
  row('PLACED', okRec, 'the record\'s permanent winch (' + ids.length + ', the user\'s: one, at the far end from the usual take-off): ' + line1);
  // 2 from the usual line-up the launch takes it (none built, its whole cable); from the other end one is set up and taken away
  const pick = async (S, hdg) => {
    const sim = C.makeSim(DEF0, W); sim.reset(0); C.placeAtLineup(sim, aH, { x: S.x, z: S.z, hdg }, W, DEF0.refs); for (let i = 0; i < 60; i++) sim.step(1 / 60);
    const xA = sim.axes()[0], fwd = [-xA[0], -xA[2]];
    sim.setEngine(0, { key: 'off' });
    const n0 = scene.children.length, to = await WMd.winchStart({ THREE, scene, world: W, sim, def: DEF0, hands: true });
    const r = { to, model: WMd.tow.model, own: WMd.tow.own, built: scene.children.length - n0 - 1, L: WMd.tow.L, fwd };
    WMd.towStop(); r.after = scene.children.length - n0; return r;
  };
  let pk = null;
  const hUp = Math.atan2(dirUp * uz, dirUp * ux);
  try {
    let a = await pick(UP, hUp); if ((a.fwd[0] * ux + a.fwd[1] * uz) * dirUp < 0) a = await pick(UP, hUp + Math.PI);
    let b = await pick(P1, hUp + Math.PI); if ((b.fwd[0] * ux + b.fwd[1] * uz) * dirUp > 0) b = await pick(P1, hUp);
    pk = { a, b };
  } catch (e) { pk = { err: e.message }; }
  row('PLACED', !pk.err && w && pk.a.model === w.m && !pk.a.own && pk.a.built === 0 && Math.abs(pk.a.L - w.L) < 15 && pk.b.own && pk.b.model !== w.m && pk.b.built === 1 && pk.b.after === 0 && pk.b.L <= 1000 && w.g.parent === scene,
    pk.err ? 'THREW: ' + pk.err : 'winchStart from the usual line-up takes xw_winch (' + f(pk.a.L, 0) + ' m of cable, ' + pk.a.built + ' built); from the other end (the winch behind it) one is set up (' + f(pk.b.L, 0) + ' m, ' + pk.b.built + ' built) and towStop takes it away (' + pk.b.after + ' left); xw_winch stays');
  // LONG: a launch on the permanent winch's whole cable (its length from the usual line-up; flown down 13/31 as LAUNCH flies it)
  if (w) {
    const R = launch({ L: w.L, T: 240, after: 15, pilot: true });
    row('LONG', !R.bad && R.lift && R.rel && /top of the launch/.test(R.rel) && R.relH > 300 && R.line.Tmax < R.line.weak && R.vdMax <= 32 && R.handed,
      'the permanent winch\'s whole cable (' + f(w.L, 0) + ' m, its length from the usual line-up): lift-off ' + (R.lift ? f(R.lift.t) + ' s' : 'NONE') + ', the climb at ' + span(R.vClimb) + ' m/s, ' + (R.rel ? R.rel + ' at ' + f(R.relH, 0) + ' m, ' + f(R.relT, 0) + ' s' : 'NEVER RELEASED') + '; the line ' + f(R.line.Tmax / 1000, 2) + ' kN at most (weak link ' + f(R.line.weak / 1000, 1) + '), the drum ' + f(R.vdMax) + ' m/s at most; the pilot ' + (R.phases || []).join(' -> '));
  }
  // 3 it collides: its own triangles in 0.5 m columns (render_premises shapeOf), an OBSTACLES registry
  {
    const g = w.g, inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), pos = [], idx = [];
    g.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || /^(hitbox:|smoke|aoskirt)/.test(o.name || '')) return;
      M.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position, base = pos.length / 3;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); }
      const I = o.geometry.index; if (I) for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i); });
    const S = C.OBSTACLES.rasterise(pos, idx, 0.5), R = C.OBSTACLES.make(), id = R.add({ x: g.position.x, z: g.position.z, yaw: g.rotation.y, y0: g.position.y, shape: S, tag: 'prop' }), rec = R.get(id);
    let best = -1, bi = 0, bj = 0; for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) { const k = j * S.nx + i; if (S.hi[k] - S.lo[k] > best) { best = S.hi[k] - S.lo[k]; bi = i; bj = j; } }
    const k = bj * S.nx + bi, lx = S.ox + (bi + 0.5) * 0.5, lz = S.oz + (bj + 0.5) * 0.5, c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y);
    const inside = C.OBSTACLES.penetration(rec, g.position.x + lx * c + lz * sn, g.position.y + (S.lo[k] + S.hi[k]) / 2, g.position.z - lx * sn + lz * c, [0, 0, 0]);
    const outside = C.OBSTACLES.penetration(rec, g.position.x + 5.5 * c, g.position.y + 1, g.position.z - 5.5 * sn, [0, 0, 0]);
    // its nearest column to 13/31's centreline: off the paved edge (22.5 m)
    let near = Infinity; for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) { const kk = j * S.nx + i; if (S.hi[kk] < S.lo[kk]) continue;
      for (const [a2, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const qx = S.ox + (i + a2) * 0.5, qz = S.oz + (j + b2) * 0.5; near = Math.min(near, Math.abs(st(g.position.x + qx * c + qz * sn, g.position.z - qx * sn + qz * c)[1])); } }
    row('PLACED', !!inside && !outside && near > 22.5 + 0.5, 'it collides: ' + idx.length / 3 + ' triangles in ' + S.nx + ' x ' + S.nz + ' columns of 0.5 m; a point inside it pushed out ' + (inside ? 'yes' : 'NO') + ', 2 m clear of its side ' + (outside ? 'HIT' : 'clear') + '; its nearest column ' + f(near, 2) + ' m off the centreline (the paved edge 22.5)');
  }
  // 4 every material PBR, MATLIB's
  { const mats = new Set(); w.m.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) mats.add(m); });
    const bad = [...mats].filter(m => !m.isMeshStandardMaterial || MAT.rowOf(m) < 0);
    const maps = [...mats].filter(m => m.map || m.normalMap || m.roughnessMap).length;
    row('PLACED', mats.size > 0 && !bad.length, mats.size + ' materials on a winch, every one a MeshStandardMaterial made by MATLIB (' + maps + ' with maps in node - the house library\'s scans are the page\'s Images, HOUSE_TEX_SETS)' + (bad.length ? '; NOT: ' + bad.map(m => m.type + ':' + m.name).join(', ') : '')); }
  // 4b the censuses see the whole winch (GATE TAXICLEAR, the fleet spots: _taxiclear_lib GEN_BB, a generated prop's box -
  //    without it the winch was an unknown key's 0.6 m disc): that box holds the built winch's own Box3
  { const TL = require('./_taxiclear_lib.js'), bb = TL.GEN_BB && TL.GEN_BB['gen:winch'], g0 = WG.build({ wx: 1, cableLen: 0, chute: 0 }); g0.updateMatrixWorld(true);
    const B = new THREE.Box3().setFromObject(g0), mn = B.min.toArray(), mx = B.max.toArray();
    const ok = !!bb && mn.every((v, i) => bb[i] <= v + 1e-6) && mx.every((v, i) => bb[i + 3] >= v - 1e-6);
    row('PLACED', ok, 'the censuses\' box for gen:winch ' + (bb ? '[' + bb.join(', ') + ']' : 'MISSING') + ' holds the built winch [' + mn.map(v => f(v, 2)).join(', ') + ' .. ' + mx.map(v => f(v, 2)).join(', ') + ']'); }
  // 5 the page's hooks (render_premises' generated prop, world_boot's lazy ask)
  { const rd = q => { try { return fs.readFileSync(path.join(ROOT, q), 'utf8'); } catch (e) { return ''; } };
    const RP = rd('src/viewer/render_premises.js'), WB = rd('src/viewer/world_boot.js');
    const h = { genProps: /const GEN_PROPS = \{ 'gen:winch'/.test(RP), routed: /ob\.kind === 'prop' && GEN_PROPS\[ob\.key\]\) return buildGenProp/.test(RP), hit: /function buildGenProp[\s\S]{0,2200}hitAdd\(g, 'prop', 0\.5\)/.test(RP), weather: /function buildGenProp[\s\S]{0,2200}WINCH_WX\.apply/.test(RP), lazy: /"gen:winch"\/\.test\(premisesPlaced\)\) window\.FLYDIY_LAZY\(\['_winch_gen', '_winch_weather'\]\)/.test(WB) };
    const miss = Object.keys(h).filter(k2 => !h[k2]);
    row('PLACED', !miss.length, 'the page stands it: ' + (Object.keys(h).length - miss.length) + ' of ' + Object.keys(h).length + ' hooks (render_premises GEN_PROPS / buildGenProp: built, weathered, hitAdd \'prop\'; world_boot asks for its files)' + (miss.length ? ' MISSING: ' + miss.join(', ') : '')); }
}
function finish() {
if (want('PAGE')) {
  const B = require('./build.js'), lazy = B.MANIFEST.lazy.map(([d, f2]) => d + '/' + f2);
  const rd = p => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return ''; } };
  const APP = rd('src/viewer/app.js'), WM = rd('src/viewer/winch_mode.js');
  const hooks = {
    module: /WM\.winchStart = async function/.test(WM) && /WINCH_GEN\.build/.test(WM) && /WINCH_WX\.apply/.test(WM),
    towOn: /window\.WINCH_MODE; if \(Wm && Wm\.tow && Wm\.tow\.active\) return Wm;/.test(APP),
    wanted: /START\.mode === 'winch'/.test(APP),
    chooser: /mode: 'winch', label: 'A winch launch'[^\n]*ok: !!home/.test(APP),
    lazyAsk: /'tow', 'winch', '_winch_gen', '_winch_weather', 'winch_mode'/.test(APP),
  };
  const miss = Object.keys(hooks).filter(k => !hooks[k]);
  const files = ['src/vehicle/winch.js', 'src/viewer/winch_mode.js', 'tools/_winch_gen.js', 'tools/_winch_weather.js'];
  row('PAGE', files.every(p => lazy.includes(p)) && !B.MANIFEST.core.some(n => /winch/.test(n)) && !miss.length,
    files.filter(p => lazy.includes(p)).length + ' of ' + files.length + ' winch files lazy (not in MANIFEST.core); the page: ' + (Object.keys(hooks).length - miss.length) + ' of ' + Object.keys(hooks).length + ' hooks' + (miss.length ? ' MISSING: ' + miss.join(', ') : ''));
}
console.log('GATE WINCH: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
}
