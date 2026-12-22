#!/usr/bin/env node
// _cockpit_ctl_check.js - GATE COCKPITCTL (WS-492, the user 22 Dec 2026: "ensure all inside controls are clickable, appear
// when their counterpart is selected only, every option that needs an inside control has one"). The study:
// flydiy-notes/reports/COCKPIT-CONTROLS-STUDY-2026-12-22.md; its census of the plane list's 100 cards.
//
//   node tools/_cockpit_ctl_check.js            -> "GATE COCKPITCTL: PASS|FAIL"
//   node tools/_cockpit_ctl_check.js --fast     -> the source and node halves only (A, B, C; seconds), no card builds
//
// A. WS-493 CLICKABLE - THE PICKS (the flight's source, src/viewer/app.js): the pick regex takes every drawn lever the hand
//    should take - edCtl_throttle (thr), edCtl_throttle2..4 (thr2..thr4, each its engine's: the census' 14 multi-engine
//    cards), edCtl_airbrake (the LS4-alike's blue handle) - and still the flap lever, the brake knob, the fuel selector, the
//    trim wheel, a second seat's copy (#2); nothing else (edCtl_throttle5, edCtl_stick). The static controls' grips (the
//    join's ctlSpots: the hand brake lever, drawn into the cabin's bags) become unseen pads with their pick key; the join
//    carries CAGE_CREW.spots into that row.
// B. WS-493 / WS-494 - EACH PICK FIRES ITS ACTION AND THE SIM STATE MOVES (src/viewer/cockpit.js + src/viewer/input.js in
//    node, the real modules): engine 2's lever dragged writes ctl.eng[1].thr and leaves engine 1's alone (engine 4's
//    ctl.eng[3]); the blue handle clicked steps a fifth out and back in from full, dragged follows the hand, and reaches
//    ctl.airbrake; the hand brake lever clicked sets the parking brake (ctl.brake 1 in the frame) and releases it; ON A
//    BATTERY BUILD the fuel valve is gone - the U key does nothing and a selector at OFF never stops the motor (the fuel
//    build still stops on OFF).
// C. WS-494 - THE BRAKES' COUNTERPART (tools/_gear_gen.js brakeModel, through the headless layers): a pure hull (s1On 0) and
//    plain floats brake nothing (on false); a wheeled hull, amphibious floats, a landplane and a car keep theirs.
// D. THE CARDS AS BUILT (the page's own layers, tools/_scene_headless.js with the crew and the panel, each card through the
//    load door):
//    - WS-494: no fuel selector on the battery builds (the Electric trainer, the Archaeopteryx-alike), one on the Cub; no
//      parking brake knob on a pure hull (Boat lab: Aft blade pusher), on plain floats (the C172 floats) or on the LS4-alike's
//      sailplane drum, one on the Cub and on the PC-6 on amphibious Wiplines;
//    - WS-493: the Cub with the hand lever (brkCtl 2) publishes its grip (CAGE_CREW.spots 'hbrake'), within 0.30 m of the
//      seat; the DC-3-alike draws its second engine lever;
//    - WS-495: the Risen and the LS4-alike, whose plates are full, draw their gear selector (edGauge_gear) - in its add-on
//      box under the plate - and name no 'gear' in the overflow.
//    - WS-496: the options' pull knobs, each only with its option - the water rudders' on floats, the tailwheel lock's on the
//      DC-3-alike, the water dump's on the LS4-alike (its ballast), the emergency extension's on the Risen; none on the Cub;
//    - WS-497: the console sized (conFit 1) to the C172's cabin - its own width, 12-45 cm, or NONE where the seats leave
//      under 15 cm (A0 22 Dec: no useless strip) - a width set outright (conW) drawn at it, the old box at its 21 cm when the
//      rows are absent; the flap lever on its top (flapCon 1); a size row (trimS 1.5) grows the trim wheel by half;
//    - WS-494: the energy kind switched on one card (the Cub as a battery build: no fuel selector; back to fuel: the
//      selector again), and the garage's energy row builds the cage again after its commit.
// E. WS-496 - THE OPTIONS' KNOBS FIRE THE KEYS' STEPS (B's rig): the water rudders' knob steps AUTO -> UP, the tailwheel
//    lock's unlocks, the dump's opens, the emergency extension's blows the gear down (ctl.gearEmg 1, the handle DOWN), the
//    tow release's fires the step the page lets go of the line on; the linkage carries each knob's reading (wrDown, twFree,
//    dump, gearEmg); the solver blows the gear down on ctl.gearEmg; Digit5 binds the emergency extension.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), FAST = argv.includes('--fast');
const R = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
let FAIL = 0;
const check = (ok, msg, detail) => { if (!ok) FAIL++; console.log((ok ? '  ok    ' : '  FAIL  ') + msg + (detail != null && detail !== '' ? ' | ' + detail : '')); return ok; };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-6 : e);

// ---- A. the picks (source) ------------------------------------------------------------------------------------------
console.log('A. the picks (app.js, the join)');
const app = R('src/viewer/app.js'), join = R('tools/_cage_join.js');
{
  const m = /const mp = (\/\^edCtl_[^\n]*?\/)\.exec\(pt\.ctl\.name \|\| ''\);\n\s*if \(mp\) \{\n(?:\s*const big = [^\n]*\n)?\s*picks\.push\(\{ obj: pg, key: ([^\n]*?) \}\);/.exec(app);
  check(!!m, 'the ctlMove pick: its regex and its key, as app.js writes them');
  if (m) {
    // eslint-disable-next-line no-eval
    const re = eval(m[1]);
    const keyOf = name => { const mp = re.exec(name); if (!mp) return null; return eval(m[2]); };   // (the key expression, run on this match)
    const want = { edCtl_throttle: 'thr', edCtl_throttle2: 'thr2', edCtl_throttle3: 'thr3', edCtl_throttle4: 'thr4', edCtl_airbrake: 'airbrake',
                   edCtl_flap: 'flap', 'edCtl_flap#2': 'flap', edCtl_brake: 'brake', edCtl_fuel: 'fuel', edCtl_trim: 'trim', 'edCtl_throttle2#2': 'thr2',
                   edCtl_wrud: 'wrud', edCtl_twlock: 'twlock', edCtl_dump: 'dump', edCtl_gearEmg: 'gearEmg', edCtl_tow: 'tow',
                   edCtl_throttle5: null, edCtl_stick: null, edCtl_pedalL: null, edCtl_doorL: null, edCtl_throttleX: null };
    const bad = Object.keys(want).filter(n => keyOf(n) !== want[n]);
    check(!bad.length, 'every lever the hand should take is a pick, with its own key (engines 2-4, the blue handle); nothing else', bad.map(n => n + ' -> ' + keyOf(n) + ' (want ' + want[n] + ')').join(', '));
  }
  const iS = app.indexOf('data.ctlSpots'), body = iS > 0 ? app.slice(iS, iS + 1400) : '';
  check(iS > 0 && /picks\.push\(\{ obj: pad, key: String\(sp\.key\) \}\)/.test(body) && /pad\.visible = false/.test(body) && /pickPad = 1/.test(body),
    'the static controls\' grips (data.ctlSpots) become unseen pick pads with their key');
  check(/window\.CAGE_CREW && window\.CAGE_CREW\.spots/.test(join) && /\.\.\.\(ctlSpots\.length \? \{ ctlSpots \} : \{\}\)/.test(join),
    'the join carries CAGE_CREW.spots into the payload (no row when there is none: old payloads as they were)');
}

// ---- B. each pick fires its action (cockpit.js + input.js in node) ---------------------------------------------------
console.log('B. the picks fire their actions (cockpit.js, input.js)');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const C = require(path.join(__dirname, 'flight_core.js'));
global.genSystemsResolve = C.genSystemsResolve; global.makeBus = C.makeBus; global.GEN_INSTR = C.GEN_INSTR;
const cl = o => JSON.parse(JSON.stringify(o));
const withSys = (sy, extra) => C.resolveSpec(Object.assign(cl(C.GEN_DEFAULT), { systems: sy }, extra || {})).spec;
const INPmod = { exports: {} };
new Function('module', 'window', R('src/viewer/input.js'))(INPmod, undefined);
const INP_API = INPmod.exports;
const CKm = require(path.join(ROOT, 'src', 'viewer', 'cockpit.js'));
function rig(battery) {
  const I = INP_API.make({});
  global.window = { FLYDIY_INPUT: I };
  const CK = CKm.make(THREE);
  const grp = new THREE.Group();
  const model = { grp, gauges: [], lamps: [], mats: {}, meshes: {}, people: [], data: { lights: { on: false }, people: [] } };
  const eng = [{ running: true, key: 'both', crank: 0 }, { running: true, key: 'both', crank: 0 }];
  const stops = [];
  const sim = { out: { Veas: 0, vs: 0, roll: 0, pitch: 0, hdg: 0, r: 0, beta: 0, rpm: [0, 0], rpmEng: [0, 0], nz: 1 },
                fuel: battery ? { kind: 'battery', kWh: 2, soc: 0.8, frac: 1 } : { kind: 'fuel', frac: 0.8, litres: 35 }, eng,
                ctl: { thr: 1, brake: 0, eng: [{ on: 1, thr: 1 }, { on: 1, thr: 1 }, { on: 1, thr: 1 }, { on: 1, thr: 1 }], airbrake: 0 },
                cgPos: () => [0, 120, 0], setEngine: (i, p) => { stops.push([i, p]); if (p.running === false) eng[i].running = false; } };
  const spec = battery ? withSys({ fit: 'minimal' }, { energy: { kind: 'battery', kWh: 2 } }) : withSys({ fit: 'basic' });
  CK.bind(model, model.data, sim, spec, { fieldElev: 100 });
  return { I, CK, sim, eng, stops };
}
const pk = key => ({ pick: key, obj: null, c: { law: 'pick:' + key, drive: key } });
const drag = (CK, g, dyPx) => { CK.dragStart(g, 300); CK.dragTo(300 - dyPx); return CK.dragEnd(0); };
try {
  const { I, CK, sim } = rig(false);
  const ctl = () => { const c = cl(sim.ctl); I.update(1 / 60, []); I.write(c); return c; };
  const c0 = ctl();
  check(near(c0.eng[1].thr, 1) && near(c0.eng[0].thr, 1), 'engine levers untouched: every engine on the main throttle', JSON.stringify(c0.eng.map(e => e.thr)));
  check(CK.click(pk('thr2'), 0) === true, 'engine 2\'s lever: a click takes hold of it');
  drag(CK, pk('thr2'), -75);                                   // pulled back half its travel (150 px), from full
  const c1 = ctl();
  check(near(c1.eng[1].thr, 0.5, 0.02) && near(c1.eng[0].thr, 1), 'engine 2\'s lever dragged back half way: ctl.eng[1].thr 0.5, engine 1 still the main throttle\'s', JSON.stringify(c1.eng.map(e => e.thr)));
  drag(CK, pk('thr4'), -150);
  const c2 = ctl();
  check(near(c2.eng[3].thr, 0, 0.02) && near(c2.eng[1].thr, 0.5, 0.02) && near(c2.eng[2].thr, 1), 'engine 4\'s lever dragged to idle: ctl.eng[3].thr 0, engines 2 and 3 as they were', JSON.stringify(c2.eng.map(e => e.thr)));
  // the blue handle
  check(near(I.airbrake(), 0) && CK.click(pk('airbrake'), 0) === true && near(I.airbrake(), 0.2), 'the blue handle: a click a fifth out', I.airbrake());
  for (let i = 0; i < 4; i++) CK.click(pk('airbrake'), 0);
  const fullOut = I.airbrake();
  CK.click(pk('airbrake'), 0);
  check(near(fullOut, 1) && near(I.airbrake(), 0), 'the blue handle: five clicks full out, the sixth back in', fullOut + ' -> ' + I.airbrake());
  drag(CK, pk('airbrake'), 90);
  const c3 = ctl();
  check(near(I.airbrake(), 0.6, 0.02) && near(c3.airbrake, 0.6, 0.02), 'the blue handle dragged 90 px up: 0.6 out, and ctl.airbrake carries it', c3.airbrake);
  // the hand brake lever
  CK.park = false;
  check(CK.click(pk('hbrake'), 0) === true && CK.park === true, 'the hand brake lever: a click sets the parking brake');
  sim.ctl.brake = 0; CK.frame(1 / 60, sim, { t: 1 });
  check(sim.ctl.brake === 1, 'the hand brake lever: ...and the frame holds the mains (ctl.brake 1)', sim.ctl.brake);
  CK.click(pk('hbrake'), 0);
  check(CK.park === false, 'the hand brake lever: a second click releases it');
} catch (e) { check(false, 'B threw: ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join(' / ')); }
try {
  const F = rig(false);
  F.CK.sw.fuel = 0; F.CK.frame(1 / 60, F.sim, { t: 1 });
  check(F.stops.some(s => s[1].running === false), 'a fuel build: the selector at OFF stops the engine (the valve, as before)');
  const B = rig(true);
  const was = B.CK.sw.fuel, did = B.CK.dashAction('fuelSel');
  check(!did && B.CK.sw.fuel === was, 'a battery build: the fuel selector\'s key does nothing (no valve)', 'did ' + did + ', fuel ' + was + ' -> ' + B.CK.sw.fuel);
  B.CK.sw.fuel = 0; B.CK.frame(1 / 60, B.sim, { t: 1 });
  check(!B.stops.some(s => s[1].running === false) && B.eng[0].running, 'a battery build: a selector at OFF never stops the motor', JSON.stringify(B.stops));
} catch (e) { check(false, 'B (fuel) threw: ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join(' / ')); }

// ---- E. the options' knobs (B's rig) ----------------------------------------------------------------------------------
console.log('E. the options\' knobs fire the keys\' steps (cockpit.js, input.js, the linkage, the solver)');
try {
  const { I, CK, sim } = rig(false);
  Object.assign(sim.ctl, { wr: null, twLock: 1, dump: 0, gear: 1 });
  const step = () => { const c = cl(sim.ctl); const ev = I.update(1 / 60, []); I.write(c); Object.assign(sim.ctl, { wr: c.wr, twLock: c.twLock, dump: c.dump, gear: c.gear, gearEmg: c.gearEmg }); return { c, ev }; };
  step();
  check(CK.click(pk('wrud'), 0) === true && step().c.wr === 0, 'the water rudders\' knob: AUTO -> UP (ctl.wr 0)', sim.ctl.wr);
  CK.click(pk('wrud'), 0);
  check(step().c.wr === 1, 'the water rudders\' knob again: DOWN (ctl.wr 1)', sim.ctl.wr);
  check(CK.click(pk('twlock'), 0) === true && step().c.twLock === 0, 'the tailwheel lock\'s knob: unlocked (ctl.twLock 0)', sim.ctl.twLock);
  check(CK.click(pk('dump'), 0) === true && step().c.dump === 1, 'the water dump\'s knob: open (ctl.dump 1)', sim.ctl.dump);
  sim.ctl.gear = 0; I.sync && I.sync(sim.ctl);
  CK.click(pk('gearEmg'), 0);
  const ge = step().c;
  check(ge.gearEmg === 1 && ge.gear === 1, 'the emergency extension\'s knob: blown down (ctl.gearEmg 1, the handle DOWN)', JSON.stringify({ gearEmg: ge.gearEmg, gear: ge.gear }));
  check(CK.click(pk('tow'), 0) === true && step().ev.fired.includes('towRelease'), 'the tow release\'s knob: the towRelease step fires');
  const Fx = rig(false);
  delete Fx.sim.ctl.gear; Fx.I.fire('gearEmg');
  const fc = cl(Fx.sim.ctl); Fx.I.update(1 / 60, []); Fx.I.write(fc);
  check(!('gearEmg' in fc) && !('gear' in fc), 'a fixed gear: the emergency step writes nothing (no gear key, none given)', JSON.stringify(Object.keys(fc)));
} catch (e) { check(false, 'E threw: ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join(' / ')); }
{
  const act = (INP_API.ACTIONS || []).find(a => a.id === 'gearEmg'), tow = (INP_API.ACTIONS || []).find(a => a.id === 'towRelease');
  check(!!act && act.keys && act.keys.key === 'Digit5' && !(INP_API.ACTIONS || []).some(a => a !== act && a.keys && Object.values(a.keys).includes('Digit5')),
    'the emergency extension has its own key (Digit5, no other action on it)');
  check(!!tow, 'the tow release is a bindable step');
  check(/fired\.indexOf\('towRelease'\) >= 0 && typeof towOn === 'function' && towOn\(\)\) towOn\(\)\.towRelease\(\)/.test(app), 'the page lets go of the tow line on the towRelease step (app.js)');
  const CO = require(path.join(ROOT, 'src', 'core', '50_model_codec.js'));
  const L = CO.makeLinkage(0.1).snap({ wr: 1, twLock: 0, dump: 1, gearEmg: 1 }), L0 = CO.makeLinkage(0.1).snap({ wr: null, twLock: 1, dump: 0 });
  check(L.wrDown === 1 && L.twFree === 1 && L.dump === 1 && L.gearEmg === 1 && L0.wrDown === 0 && L0.twFree === 0 && L0.dump === 0 && L0.gearEmg === 0,
    'the linkage carries the knobs\' readings (wrDown, twFree, dump, gearEmg)', JSON.stringify([L.wrDown, L.twFree, L.dump, L.gearEmg, L0.wrDown, L0.twFree]));
  const sol = R('src/core/30_solver.js');
  check(/if \(ctl\.gearEmg && !GR\.emerg\) \{ GR\.emerg = true; ctl\.gear = 1; \}/.test(sol) && /ctl\.gear = 1; if \('gearEmg' in ctl\) ctl\.gearEmg = 0;/.test(sol),
    'the solver blows the gear down on ctl.gearEmg (and a reset clears it)');
}

// ---- C + D: the layers ------------------------------------------------------------------------------------------------
let SH = null, W = null;
const layers = () => {
  if (SH) return W;
  SH = require(path.join(__dirname, '_scene_headless.js'));
  for (const f of ['_bay_site.js', '_vessel_gen.js', '_vessel_mesh.js', '_cage_energy.js']) SH.EXCLUDE.delete(f);
  const C0 = SH.context({ include: SH.WHOLE_LAYERS });
  SH.stubCanvas();
  check(!C0.errors.length, 'the headless layers load (the crew and the panel included)', C0.errors.length ? C0.errors[0] : '');
  W = C0.ctx;
  return W;
};
console.log('C. the brakes\' counterpart (brakeModel)');
{
  const W2 = layers(), GG = W2.GEAR_GEN;
  const on = P => GG.brakeModel(P).on;
  check(!on({ hullOn: 1, s1On: 0, s1Brake: 1 }), 'a pure hull (s1On 0) brakes nothing');
  check(!on({ gearFloats: 1, s1On: 1, s1Brake: 1 }) && !on({ gearFloats: 1, s1On: 0, s1Brake: 1 }), 'plain floats brake nothing');
  check(on({ hullOn: 1, s1On: 1, s1Brake: 1 }) && on({ gearFloats: 1, fltAmph: 1, s1Brake: 1 }) && on({ s1Brake: 1 }) && on({}) && on({ whBrake: 2 }),
    'a wheeled hull, amphibious floats, a landplane (and one with no rows) and a car keep their brakes');
  check(!on({ s1Brake: 0 }), 'brakes off on the mains stay off');
}
if (!FAST) {
  console.log('D. the cards as built');
  const W2 = layers();
  const LB = require('./_load_build.js');
  const ce = console.error, cw = console.warn, clg = console.log;
  const build = (file, over, edit) => {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    const spec = LB.gameSpec(doc);
    if (edit) edit(spec);
    if (spec.ref) delete spec.ref;
    console.error = () => {}; console.warn = () => {}; console.log = () => {};
    let r = null, err = null;
    try { r = SH.sceneBuild(JSON.parse(JSON.stringify(spec)), { over: over || {}, garage: spec, inGame: true }); } catch (e) { err = e; }
    console.error = ce; console.warn = cw; console.log = clg;
    if (err || !r) { check(false, file + ': built', String(err && err.message || err)); return null; }
    if (r.errors && r.errors.length) console.log('    (' + path.basename(file) + ': ' + r.errors.length + ' layer errors, first: ' + String(r.errors[0]).split('\n')[0].slice(0, 160) + ')');
    const has = nm => { let n = 0; r.scene.traverse(o => { if (o.name === nm || o.name.lastIndexOf(nm + '#', 0) === 0) { let v = true; for (let q = o; q; q = q.parent) if (q.visible === false) v = false; if (v) n++; } }); return n; };
    const CR = W2.CAGE_CREW || {}, PL = W2.CAGE_PANEL && W2.CAGE_PANEL.last ? W2.CAGE_PANEL.last() : null;
    return { r, has, spots: (CR.spots || []).map(s => s.key), spotObjs: CR.spots || [], A: CR.A, layout: PL && PL.layout ? PL.layout : PL };
  };
  const CARDS = {
    cub: 'builds/cub_2026-09-20_corrected.json', elec: 'builds/candidates/electric_trainer.json', arch: 'builds/archaeopteryx_2026-11-10.json',
    hull: 'builds/boatlab/aftBlade.json', floats: 'builds/cessna172r_floats_2026-11-08.json', ls4: 'builds/candidates/ls4_2026-11.json',
    pc6amph: null, dc3: 'builds/candidates/dc3_2026-10.json', risen: 'builds/player/risen_2026-12-04.json'
  };
  {   // the plane list's own rows for the two that move about (row 4 the C172 floats (career), row 58 the PC-6 on Wiplines)
    const L = JSON.parse(R('builds/lists/plane_lists.json'));
    const row = n => (L.planes || []).find(p => p.n === n);
    if (!fs.existsSync(path.join(ROOT, CARDS.floats)) && row(4)) CARDS.floats = row(4).file;
    if (row(58)) CARDS.pc6amph = row(58).file;
  }
  const t0 = Date.now();
  const cub = build(CARDS.cub);
  if (cub) {
    check(cub.has('edCtl_fuel') === 1, 'the Cub (fuel): its fuel selector', cub.has('edCtl_fuel'));
    check(cub.has('edCtl_brake') === 1, 'the Cub (disc brakes): its parking brake knob', cub.has('edCtl_brake'));
  }
  for (const [k, lab] of [['elec', 'the Electric trainer'], ['arch', 'the Archaeopteryx-alike']]) {
    const b = build(CARDS[k]);
    if (b) check(b.has('edCtl_fuel') === 0, lab + ' (a battery build): no fuel selector', b.has('edCtl_fuel'));
  }
  for (const [k, lab] of [['hull', 'Boat lab: Aft blade pusher (a pure hull)'], ['floats', 'the C172 on plain floats']]) {
    const b = CARDS[k] && build(CARDS[k]);
    if (b) check(b.has('edCtl_brake') === 0, lab + ': no parking brake knob (no wheels to brake)', b.has('edCtl_brake'));
  }
  if (CARDS.pc6amph) { const b = build(CARDS.pc6amph); if (b) check(b.has('edCtl_brake') === 1, 'the PC-6 on amphibious Wiplines: its parking brake knob (wheels in the floats)', b.has('edCtl_brake')); }
  const hb = build(CARDS.cub, { brkCtl: 2 });
  if (hb) {
    const sp = hb.spotObjs.find(s => s.key === 'hbrake');
    let d = null;
    if (sp) { sp.obj.updateWorldMatrix(true, false); const p = new W2.THREE.Vector3().setFromMatrixPosition(sp.obj.matrixWorld);
      const seat = hb.r.scene.getObjectByName('cageLayer:crew'); if (seat) { const q = new W2.THREE.Box3().setFromObject(seat); d = q.distanceToPoint(p); } }
    check(!!sp && d != null && d < 0.30, 'the Cub with the hand lever (brkCtl 2): its grip published (CAGE_CREW.spots hbrake), in the cabin', sp ? 'spot ' + (d == null ? '?' : d.toFixed(3) + ' m off the crew') : 'spots ' + JSON.stringify(hb.spots));
  }
  const dc3 = build(CARDS.dc3);
  if (dc3) check(dc3.has('edCtl_throttle2') >= 1, 'the DC-3-alike: its second engine lever (the pick regex takes it)', dc3.has('edCtl_throttle2'));
  for (const [k, lab] of [['ls4', 'the LS4-alike'], ['risen', 'the Risen']]) {
    const b = build(CARDS[k]);
    if (!b) continue;
    const L = b.layout, over = L ? (L.overflow || []).concat(L.extraOverflow || []) : null;
    check(b.has('edGauge_gear') === 1 && over && !over.includes('gear'), lab + ' (retracts, a full plate): its gear selector drawn, none in the overflow' + (L && L.gear && L.gear.under ? ' (under the plate)' : ''),
      'edGauge_gear ' + b.has('edGauge_gear') + ', overflow ' + JSON.stringify(over));
    if (k === 'ls4') check(b.has('edCtl_brake') === 0, 'the LS4-alike (the sailplane\'s drum, the blue handle\'s brake): no parking brake knob', b.has('edCtl_brake'));
  }
  // WS-496: the options' knobs, each only with its option
  {
    const cubK = cub || build(CARDS.cub);
    const none = cubK ? ['edCtl_wrud', 'edCtl_twlock', 'edCtl_dump', 'edCtl_gearEmg', 'edCtl_tow'].filter(n => cubK.has(n)) : null;
    check(!!none && !none.length, 'the Cub (none of the options): no option knob', JSON.stringify(none));
    const fl = CARDS.floats && build(CARDS.floats);
    if (fl) check(fl.has('edCtl_wrud') === 1, 'the C172 on floats: the water rudders\' knob', fl.has('edCtl_wrud'));
    if (dc3) check(dc3.has('edCtl_twlock') === 1, 'the DC-3-alike (a lockable tailwheel): the tailwheel lock\'s knob', dc3.has('edCtl_twlock'));
    const ls = build(CARDS.ls4);
    if (ls) check(ls.has('edCtl_dump') === 1, 'the LS4-alike (water ballast): the water dump\'s knob', ls.has('edCtl_dump'));
    const ri = build(CARDS.risen);
    if (ri) check(ri.has('edCtl_gearEmg') === 1, 'the Risen (retracts): the emergency extension\'s knob', ri.has('edCtl_gearEmg'));
  }
  // WS-497: the console's size, a control on its top, a size row
  if (CARDS.floats) {
    const c0 = build(CARDS.floats, { consoleOn: 1 }), A0 = W2.CAGE_CREW && W2.CAGE_CREW.A, k0 = A0 && A0.console ? 2 * A0.console.hw : null;
    check(k0 != null && near(k0, 0.21, 1e-9), 'the C172 with its console, rows absent: the old 21 cm box', k0);
    const c1 = build(CARDS.floats, { consoleOn: 1, conFit: 1, flapCtl: 0, flapCon: 1 }), A1 = W2.CAGE_CREW && W2.CAGE_CREW.A, C1 = A1 && A1.console, gap = A1 ? A1.conGap : null;
    // (fitted: a box of its own width between seats with room; none at all between seats under 15 cm apart - A0 22 Dec)
    check(gap != null && (gap < 0.15 ? !C1 : (!!C1 && 2 * C1.hw >= 0.12 && 2 * C1.hw <= 0.45 && Math.abs(2 * C1.hw - 0.21) > 0.005)),
      'the console fitted to the cabin (conFit 1): its own width (12-45 cm), or none where the seats leave under 15 cm', 'gap ' + (gap == null ? '?' : gap.toFixed(3)) + ', box ' + (C1 ? (2 * C1.hw).toFixed(3) : 'none'));
    const c1w = build(CARDS.floats, { consoleOn: 1, conFit: 1, conW: 0.30 }), A1w = W2.CAGE_CREW && W2.CAGE_CREW.A;
    check(!!(A1w && A1w.console) && near(2 * A1w.console.hw, 0.30, 1e-9), 'a width set outright (conW 0.30) draws the box at that width, fitted or not', A1w && A1w.console ? (2 * A1w.console.hw).toFixed(3) : 'none');
    let fy = null, cy = null;
    if (!C1) console.log('  (no fitted box between these seats: the flap lever on the console is checked on conW 0.30)');
    const c1f = C1 ? c1 : build(CARDS.floats, { consoleOn: 1, conFit: 1, conW: 0.30, flapCtl: 0, flapCon: 1 });
    const Cf = C1 || (W2.CAGE_CREW && W2.CAGE_CREW.A && W2.CAGE_CREW.A.console);
    fy = null;
    if (c1f && Cf) c1f.r.scene.traverse(o => { if (fy == null && o.name === 'edCtl_flap') { o.updateWorldMatrix(true, false); fy = new W2.THREE.Vector3().setFromMatrixPosition(o.matrixWorld).y; } });
    const crewF = c1f && c1f.r.scene.getObjectByName('cageLayer:crew');
    if (crewF && Cf) { crewF.updateWorldMatrix(true, false); cy = new W2.THREE.Vector3(0, Cf.y, 0).applyMatrix4(crewF.matrixWorld).y; }
    check(fy != null && cy != null && Math.abs(fy - (cy + 0.040)) < 0.05, 'the flap lever on the console (flapCon 1): its pin on the box\'s top', fy != null && cy != null ? 'pin ' + fy.toFixed(3) + ', top ' + cy.toFixed(3) : 'flap ' + fy + ', top ' + cy);
  }
  // WS-494: THE ENERGY KIND SWITCHED ON ONE CARD (the garage's energy row: the commit writes spec.energy, then the cage
  // builds again - _cage_energy.js): the Cub as a battery build loses its fuel selector, switched back it has it again
  {
    const asPack = build(CARDS.cub, {}, s => { s.energy = Object.assign({}, s.energy || {}, { kind: 'battery' }); });
    const back = build(CARDS.cub, {}, s => { s.energy = Object.assign({}, s.energy || {}, { kind: 'fuel' }); });
    check(!!asPack && !!back && asPack.has('edCtl_fuel') === 0 && back.has('edCtl_fuel') === 1, 'the Cub switched to a battery: no fuel selector; switched back to fuel: the selector again',
      'battery ' + (asPack ? asPack.has('edCtl_fuel') : '?') + ', fuel ' + (back ? back.has('edCtl_fuel') : '?'));
    const en = R('tools/_cage_energy.js'), iK = en.indexOf("select(B, 'energy',"), hk = iK > 0 ? en.slice(iK, iK + 1400) : '';
    check(/renderPanel\(\); relayout\(\); commit\(\);[\s\S]{0,400}window\.CAGE_UI\.build\(\)/.test(hk), 'the garage\'s energy row builds the cage again after its commit (the cockpit follows the kind)');
  }
  {
    const size = b => { let o = null; b.r.scene.traverse(q => { if (!o && q.name === 'edCtl_trim') o = q; }); if (!o) return null; const bx = new W2.THREE.Box3().setFromObject(o); return bx.isEmpty() ? null : bx.max.y - bx.min.y; };
    const a = cub && size(cub), bb = build(CARDS.cub, { trimS: 1.5 }), b = bb && size(bb);
    check(a != null && b != null && near(b / a, 1.5, 0.02), 'a size row (trimS 1.5) grows the trim wheel by half', a != null && b != null ? (b / a).toFixed(3) : a + ' / ' + b);
  }
  console.log('  (cards built in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
}
console.log('GATE COCKPITCTL: ' + (FAIL ? 'FAIL (' + FAIL + ')' : 'PASS'));
process.exit(FAIL ? 1 : 0);
