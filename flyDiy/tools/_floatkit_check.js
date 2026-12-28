#!/usr/bin/env node
// _floatkit_check.js - GATE FLOATKIT (G3445, FLOAT-KIT): fitting floats fits the certified seaplane propeller, and
// nothing else moves.
//
// The user, 22 Oct: "4 yes" (fitting floats automatically fits the certified seaplane propeller, other planes are
// left alone) and "have a popup or something when we choose floats, it says what else it changes". The kit lives in
// the editor's float layer (tools/_cage_float.js, floatKitStep / floatKitCard) and the propeller in the core
// (60_gen_spec.js: the 'seaplane' pitch class, GEN_SEAPLANE_PROPS per float model). This holds:
//   KIT     the float layer's own step, driven without a scene (GATE STARTER's shim): the Wipline 2350 -> the 82 x 43
//           McCauley (D 2.083 m, 2 blades, alu, 'seaplane' through GARAGE_SPEC.update) and the old one kept; a model
//           with no certified propeller (or no catalogue model) -> the aeroplane's OWN propeller with the 'seaplane'
//           pitch (WS-270, the user 15 Dec: a Cub on floats kept its land pitch and never left the water); the floats
//           off -> the old propeller, its pitch and the height back EXACTLY; a builder's change after the fit is not
//           fought; A LOAD NEVER REFITS (a saved floatplane opened is left as it was saved).
//   ROWS    every certified propeller names its source; the models without one are said.
//   HEIGHT  (WS-270) the keel is lowered until the disc clears the water, never raised, and by the design check's own
//           measure (aid.prop); the chooser's Cub on floats is born clear, with the seaplane pitch.
//   SAVED   the saved floatplanes come back from the load door with the propeller, the pitch and the height they have.
//   CARD    the card names what else changes: the propeller (by name), the ventral fin, the water rudders, the weight
//           and the float's rated gross; OK and undo; undo puts the floats off.
//   CLASS   'seaplane' is never 'auto''s pick (GEN_PROP_AUTO_ORDER); 'climb' is master's 0.530 (G3443 reverted).
//   FLOWN   the corrected 172 with the kit's rows, joined as the game loads it: it flies D 2.083, 'seaplane', and the
//           82 x 43's static thrust (FM 0.50: ~3,075 N on the 172's 118 kW); the same airframe with its land
//           propeller flies what it flew.
//
//   node tools/_floatkit_check.js            -> "GATE FLOATKIT: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FLY = path.join(T, '..');

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m); return c; };
const tick = () => new Promise(r => setTimeout(r, 5));

// ---- the panel, headless (GATE STARTER's shim) ----------------------------------------------------------------------
function loadPanel() {
  const CORE = require(path.join(T, 'flight_core.js'));
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj {
    constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; }
    add() { return this; } remove() {} traverse() {}
  }
  global.THREE = new Proxy({}, { get: (t, k) => (k === 'Vector3' ? function () { return { set: noop, x: 0, y: 0, z: 0 }; } : class extends Obj {}) });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js', '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js',
    '_cage_gear.js', '_float_gen.js', '_cage_float.js'])
    require(path.join(T, f));
  return { W: global.window, CORE };
}

(async () => {
  const { W, CORE } = loadPanel();
  const PAGE = W.CAGE_PAGE, KIT = W.CAGE_FLOAT_KIT, CARD = W.CAGE_FLOAT_KIT_CARD;
  const NAMES = CORE.HYDRO.FLOAT_PRESET_NAMES.concat(['custom'], CORE.HYDRO.EDO_PRESET_NAMES);
  const idx = n => NAMES.indexOf(n);
  const SP = CORE.GEN_SEAPLANE_PROPS, ROW = SP['Wipline 2350'];

  console.log('CLASS');
  ok(CORE.GEN_PROP_PITCH.climb.fm === 0.530, "'climb' is master's fm 0.530 (G3443 reverted)");
  ok(CORE.GEN_PROP_PITCH.seaplane && CORE.GEN_PROP_PITCH.seaplane.fm === 0.630, "'seaplane' is its own class, fm 0.630 (FM 0.50)");
  {
    const src = fs.readFileSync(path.join(FLY, 'src', 'core', '60_gen_spec.js'), 'utf8');
    const m = src.match(/const GEN_PROP_AUTO_ORDER = \[([^\]]*)\]/);
    ok(m && !/seaplane/.test(m[1]), "'auto' never picks 'seaplane' (GEN_PROP_AUTO_ORDER: " + (m ? m[1] : 'not found') + ')');
  }
  ok(!!ROW && ROW.D > 2.0 && ROW.D < 2.1 && ROW.pitch === 'seaplane' && /McCauley/.test(ROW.name), "GEN_SEAPLANE_PROPS['Wipline 2350'] = " + (ROW && ROW.name));

  console.log('KIT');
  ok(typeof KIT === 'function' && typeof CARD === 'function', 'the float layer publishes its kit and its card (CAGE_FLOAT_KIT / _CARD)');
  let pitch = 'standard';
  W.GARAGE_SPEC = { get: () => ({ prop: { pitch } }), update: p => { if (p && p.prop && p.prop.pitch) pitch = p.prop.pitch; } };
  const P = Object.assign({}, PAGE.defaults, { cw_propD: 1.905, cw_bladeN: 2, cw_material: 2, gearFloats: 0, fltPreset: idx('custom') });
  PAGE.load();
  ok(KIT(P) === null, 'the first look records and fires nothing');
  P.gearFloats = 1;
  let e = KIT(P);
  await tick();
  const ownProp = () => P.cw_propD === 1.905 && P.cw_bladeN === 2 && P.cw_material === 2;
  ok(e && e.kind === 'pitch' && ownProp() && +P.fltKit === 2 && pitch === 'seaplane', 'floats on, no catalogue model: its own propeller, the pitch seaplane (' + (e && e.kind) + ', D ' + P.cw_propD + ', ' + pitch + ')');
  ok(+P.fltKitPrevPitch === 2 && +P.fltKitPrevDrop === PAGE.defaults.fltDrop, 'the old pitch and the old height kept (standard, ' + P.fltKitPrevDrop + ' m)');
  P.fltPreset = idx('Wipline 1450');
  e = KIT(P); await tick();
  ok(e && e.kind === 'floats' && ownProp() && +P.fltKit === 2 && pitch === 'seaplane', 'the 1450 (no certified propeller listed): its own propeller, still the seaplane pitch');
  P.fltPreset = idx('Wipline 2350');
  e = KIT(P); await tick();
  ok(e && e.kind === 'fit' && P.cw_propD === ROW.D && P.cw_bladeN === 2 && P.cw_material === 2 && +P.fltKit === 1 && pitch === 'seaplane',
     'the 2350: the McCauley fitted (D ' + P.cw_propD + ', ' + P.cw_bladeN + ' blades, material ' + P.cw_material + ', pitch ' + pitch + ')');
  ok(+P.fltKitPrevD === 1.905 && +P.fltKitPrevN === 2 && +P.fltKitPrevMat === 2 && +P.fltKitPrevPitch === 2, 'the old propeller kept in the cage (1.905 m, 2, alu, standard)');
  P.cw_propD = 2.0;
  ok(KIT(P) === null && P.cw_propD === 2.0, "a builder's change after the fit is not fought");
  P.cw_propD = ROW.D;
  P.fltPreset = idx('Wipline 3000');
  e = KIT(P); await tick();
  ok(e && e.kind === 'pitch' && ownProp() && +P.fltKit === 2 && pitch === 'seaplane',
     'a model with no row after one with: the old propeller back exactly, the pitch seaplane (D ' + P.cw_propD + ', pitch ' + pitch + ')');
  P.fltPreset = idx('Wipline 2350'); KIT(P); await tick();
  ok(W.CAGE_FLOAT_HEIGHT.passes() === 3, 'a model change arms the height fit');
  P.fltDrop = 1.2;
  P.gearFloats = 0;
  e = KIT(P); await tick();
  ok(e && e.kind === 'restore' && P.cw_propD === 1.905 && pitch === 'standard' && +P.fltKit === 0, 'the floats off: the old propeller back (D ' + P.cw_propD + ', pitch ' + pitch + ')');
  ok(P.fltDrop === PAGE.defaults.fltDrop && W.CAGE_FLOAT_HEIGHT.passes() === 0, '...and the height (' + P.fltDrop + ' m)');
  // from the pitch alone, off again: every pitch class comes back as it was
  for (const was of ['auto', 'climb', 'standard', 'cruise']) {
    pitch = was;
    const Q = Object.assign({}, PAGE.defaults, { cw_propD: 1.91, cw_bladeN: 2, cw_material: 0, gearFloats: 0, fltPreset: idx('Wipline 3000') });
    PAGE.load(); KIT(Q); Q.gearFloats = 1; KIT(Q); await tick(); const on = pitch;
    Q.gearFloats = 0; const b = KIT(Q); await tick();
    ok(on === 'seaplane' && pitch === was && b.kind === 'restore' && Q.cw_propD === 1.91 && Q.cw_material === 0 && +Q.fltKit === 0, "a 1.91 m wooden propeller pitched '" + was + "': seaplane on the floats, '" + pitch + "' off them");
  }
  pitch = 'standard';
  {
    const Q = Object.assign({}, PAGE.defaults, { cw_propD: 2.06, cw_bladeN: 2, cw_material: 2, gearFloats: 1, fltPreset: idx('Wipline 2350'), fltKit: 0 });
    PAGE.load();
    ok(KIT(Q) === null && Q.cw_propD === 2.06 && +Q.fltKit === 0, 'A LOAD NEVER REFITS: a saved 2350 floatplane opened keeps its propeller');
    const Q2 = Object.assign({}, PAGE.defaults, { cw_propD: 1.91, cw_bladeN: 2, cw_material: 0, gearFloats: 1, fltPreset: idx('Wipline 1450'), fltKit: 0 });
    const was = JSON.stringify(Q2); PAGE.load(); pitch = 'standard';
    const none = KIT(Q2); await tick();
    ok(none === null && JSON.stringify(Q2) === was && pitch === 'standard' && W.CAGE_FLOAT_HEIGHT.passes() === 0, '...a saved 1450 floatplane with a land pitch too: no row written, no height fit armed');
  }

  console.log('ROWS');
  {
    const src = fs.readFileSync(path.join(FLY, 'src', 'core', '60_gen_spec.js'), 'utf8');
    for (const n of Object.keys(SP)) ok(idx(n) >= 0 && SP[n].D > 1.5 && SP[n].pitch === 'seaplane' && /(Wipaire|TCDS)/.test(SP[n].for), n + ': ' + SP[n].name + ' - ' + SP[n].for);
    ok(/aircraft_page\/cessna-172-175-skyhawk/.test(src) && /A-691/.test(src), 'their sources are written beside them');
    console.log('  note   no certified propeller found, the pitch alone: ' + NAMES.filter(n => n !== 'custom' && !SP[n]).join(', '));
  }

  console.log('CARD');
  {
    const els = {};
    const mk = id => ({ id, hidden: true, innerHTML: '', onclick: null });
    global.document = { createElement: () => mk(''), body: { appendChild: el => { els[el.id] = el; } },
      getElementById: id => els[id] || (id === 'fkOk' || id === 'fkUndo' ? (els[id] = mk(id)) : null) };
    const R = Object.assign({}, PAGE.defaults, { cw_propD: 1.905, cw_bladeN: 2, cw_material: 2, gearFloats: 1, fltPreset: idx('Wipline 2350'),
      finOn: 1, finVentralOn: 1, fltRudder: 1 });
    CARD({ kind: 'fit', model: 'Wipline 2350', row: ROW, prev: { D: 1.905, N: 2, pitch: 'standard' } }, R);
    const h = (els.fkCard && els.fkCard.innerHTML) || '';
    ok(/McCauley 1A200\/WFA8243/.test(h) && /1\.91 m/.test(h), 'the card names the propeller and the one it replaces');
    ok(/Ventral fin/.test(h) && /Water rudders/.test(h) && /Weight/.test(h) && /138 kg/.test(h) && /1,157 kg/.test(h), 'the ventral fin, the water rudders, the weight (+138 kg) and the gross (1,157 kg)');
    ok(/id="fkOk"/.test(h) && /id="fkUndo"/.test(h) && els.fkCard.hidden === false, 'OK and undo, shown');
    let built = 0; W.CAGE_UI = { syncSliders: () => {}, build: () => { built++; } };
    if (els.fkUndo && els.fkUndo.onclick) els.fkUndo.onclick();
    ok(R.gearFloats === 0 && built === 1 && els.fkCard.hidden === true, 'undo puts the floats off and rebuilds');
    delete global.document;
  }

  {
    const els = {}, mk = id => ({ id, hidden: true, innerHTML: '' });
    global.document = { createElement: () => mk(''), body: { appendChild: el => { els[el.id] = el; } }, getElementById: id => els[id] || (id === 'fkOk' || id === 'fkUndo' ? (els[id] = mk(id)) : null) };
    const R = Object.assign({}, PAGE.defaults, { cw_propD: 1.91, cw_bladeN: 2, cw_material: 0, gearFloats: 1, fltPreset: idx('Wipline 1450') });
    CARD({ kind: 'pitch', model: 'Wipline 1450', row: null, prev: { D: 1.91, N: 2, pitch: 'standard' }, drop: { from: 0.55, to: 1 } }, R);
    const h = (els.fkCard && els.fkCard.innerHTML) || '';
    ok(/pitch now seaplane/.test(h) && /instead of standard/.test(h) && /1\.91 m/.test(h) && /No certified seaplane propeller is listed for the Wipline 1450/.test(h), 'a model with no row: the card says the pitch changed, from what, and why');
    ok(/Height/.test(h) && /1\.00 m/.test(h) && /0\.55 m/.test(h), '...and the height, from and to');
    delete global.document;
  }

  console.log('HEIGHT');
  {
    const HF = W.CAGE_FLOAT_HEIGHT, LB = require(path.join(T, '_load_build.js')), clone = o => JSON.parse(JSON.stringify(o));
    ok(HF.clear() === CORE.GEN_AIDS.propWater, "the clearance is the design check's own (" + HF.clear() + ' m)');
    ok(HF.fit(0.55, 0, 0.3, [{ hubY: 0.5, R: 0.9 }]) === 1.0, 'a disc short of it: the keel goes down to it (0.55 -> 1.00)');
    ok(HF.fit(1.2, 0, 0.3, [{ hubY: 0.5, R: 0.9 }]) === null && HF.fit(0.55, 0, 0.3, [{ hubY: 2, R: 0.9 }]) === null, 'a disc already clear: not moved (never raised)');
    const NP = require(path.join(T, '_new_plane.js'));
    // the chooser's two bakes, in a process of their own: the bake reads every drawing layer's rows (the engines' list), this
    // gate's panel holds the float layer's alone, and a layer loads once per process
    const child = require('child_process').spawnSync(process.execPath, ['-e', `
      const L = require('./_bake_joined.js').loadPanel(), D = L.D, NP = require('./_new_plane.js');
      const cub = NP.fromArchetype(require('./_test_planes.js').of(D).TEST_PLANES.find(a => a.key === 'cub'));   // (the archetypes' retirement: the table is the test planes')
      const fl = NP.bake(NP.complete(Object.assign(NP.complete(cub).choices, { gear: 'floats' })).choices), land = NP.bake(NP.complete(cub).choices);
      const EP = L.W.ENG_PAGE, engines = EP && EP.presetNames ? EP.presetNames() : [];
      process.stdout.write('@@' + JSON.stringify({ engines, cubEng: D.designPresetIndex('continental O-200'), b: { spec: fl.spec }, land: { spec: land.spec } }) + '@@');`], { cwd: T, encoding: 'utf8', maxBuffer: 1 << 26 });
    const said = /@@([\s\S]*)@@/.exec(child.stdout || '');
    if (!said) throw new Error("the chooser's bake said nothing: " + String(child.stderr || child.error || '').slice(0, 600));
    const { b, land, engines, cubEng } = JSON.parse(said[1]);
    ok(engines.length > 10 && cubEng >= 0 && engines[cubEng] === 'continental O-200', "the bake reads the engine panel's list (" + engines.length + " engines, the Cub's O-200 is no. " + cubEng + ')');
    {
      const src = fs.readFileSync(path.join(T, 'build.js'), 'utf8'), at = n => src.indexOf("'" + n + "'");
      ok(at('_eng_page.js') > 0 && at('_eng_page.js') < at('_cage_eng.js') && at('_cage_eng.js') < at('_cage_float.js'), 'the page loads the engine list before the float kit (build.js)');
    }
    ok(NP.FIT.propWater === CORE.GEN_AIDS.propWater, "the new aeroplane's fit reads the same clearance");
    const waterOf = s => { const d = CORE.buildGen(CORE.genMigrateSpec(clone(s))), A = CORE.genDesignAids(d, null, {}); return { w: Math.min(...A.prop.map(p => p.water)), d, A }; };
    // the chooser's Cub on floats, as new_plane.js generate() bears it: the bake, the birth load, the stance fit
    let s = LB.gameSpecFull({ v: b.spec.v, birth: 1, spec: b.spec }).spec; const w0 = waterOf(s).w;
    for (let p = 0; p < NP.FIT_PASSES; p++) { const f = NP.stanceFit(s, null); if (!f) break; s = clone(s); s.cage = Object.assign({}, s.cage, f); s = LB.gameSpecFull({ v: s.v, spec: s }).spec; }
    const w1 = waterOf(s).w;
    ok(s.gear.type === 'floats' && w0 < 0 && w1 >= CORE.GEN_AIDS.propWater - 0.02, "the chooser's Cub on floats: its disc " + w0.toFixed(2) + ' m over the water as baked, ' + w1.toFixed(2) + ' m as born (keel ' + s.cage.fltDrop + ' m)');
    ok(s.prop.pitch === 'seaplane' && +s.cage.fltKit === 2 && +s.cage.fltKitPrevPitch >= 0, '...with the seaplane pitch, its land pitch kept (' + s.prop.pitch + ')');
    ok(!land.spec.cage.fltKit && (land.spec.prop || {}).pitch !== 'seaplane', '...and the Cub on wheels is born without them');
    // the editor's own formula against the design check, on the same aeroplane (the frames: the cage's, the model's)
    const probe = path.join(require('os').tmpdir(), 'floatkit_probe_' + process.pid + '.js');
    fs.writeFileSync(probe, 'const F = window.CAGE_FLOAT, D = window.CAGE_DATUM, P = window.CAGE_UI.P; return { keelY: F.keelY, yD: D.yD, drop: +P.fltDrop, propD: +P.cw_propD };');
    process.env.FLYDIY_JOIN_PROBE = probe;
    let q; try { q = LB.gameSpecFull({ v: s.v, spec: Object.assign(clone(s), { cage: Object.assign({}, s.cage, { fltDrop: 0.55 }) }) }); } finally { delete process.env.FLYDIY_JOIN_PROBE; fs.unlinkSync(probe); }
    const t = waterOf(q.spec), m = t.d.nodes.reduce((a, n) => a + n.m, 0), rec = t.d.parts.floats[0].P;
    const F2 = CORE.HYDRO.makeFloat(Object.assign({}, rec, { mLoad: 0, cgLoad: [0, 0, 0], loadI: [0, 0, 0] })), dr = HF.draft(F2, m, rec.rho);
    const pr = q.probe || {}, belly = pr.keelY + pr.drop, discs = CORE.HYDRO.propDiscs(t.d).map(d => ({ hubY: d.y + pr.yD, R: pr.propD > 0 ? pr.propD / 2 : d.R }));
    const ed = Math.min(...discs.map(d => d.hubY - d.R - pr.keelY - dr));
    ok(Math.abs(ed - t.w) < 0.02, "the editor's reading of the disc over the water agrees with the design check's (" + ed.toFixed(3) + ' / ' + t.w.toFixed(3) + ' m)');
    const to = HF.fit(pr.drop, belly, dr, discs);
    ok(to != null && Math.abs(to - s.cage.fltDrop) < 0.06, 'and lowers the same Cub to the same height (' + to + ' m; the birth ' + s.cage.fltDrop + ')');
  }

  // AMPH-FOLLOW (INTAKE item 2): the wheels in the floats follow a catalogue model as its maker sells it; custom keeps the
  // player's choice; the row folds away what the maker never sold, never the value a card holds
  console.log('AMPH');
  {
    const AM = W.CAGE_FLOAT_AMPH;
    ok(!!AM && typeof AM.allowed === 'function', 'the float layer publishes its amphibian table (CAGE_FLOAT_AMPH)');
    const all = NAMES.filter(n => n !== 'custom');
    const missing = all.filter(n => !AM.table[n]);
    ok(missing.length === 0, 'every catalogue model says what it is sold as (' + (missing.length ? 'missing: ' + missing.join(', ') : all.length + ' models') + ')');
    const pick = (name, amph) => { const C = Object.assign({}, PAGE.defaults, { gearFloats: 1, fltAmph: amph, fltPreset: idx(name) }); W.CAGE_FLOAT_APPLY_PRESET(C, name); return C.fltAmph; };
    ok(pick('Wipline 2100', 0) === 0 && pick('Wipline 2100', 1) === 1 && pick('Wipline 2100', 2) === 1,
       "a Wipline sold both ways keeps the player's straight / amphibian choice, on Wipline's wheels (0->0, 1->1, EDO style->1)");
    ok(pick('EDO 2000', 0) === 0 && pick('EDO 2000', 1) === 0 && pick('EDO 2000', 2) === 0, 'the EDO 2000 (straight floats only) takes the wheels off');
    ok(pick('Wipline 7000', 0) === 1 && pick('Wipline 10000', 0) === 1, "the 7000 and the 10000 (amphibian only) put Wipline's wheels on");
    ok(pick('EDO 78-28000', 0) === 2 && pick('EDO 78-28000', 1) === 2, "the EDO 78 (the XC-47C's) puts the EDO-style wheels on");
    const row = (() => { let r = null; const walk = a => a.forEach(x => { if (Array.isArray(x) && x[0] === 'fltAmph') r = x; else if (Array.isArray(x)) walk(x); }); walk([].concat(PAGE.groupsOverride || [], PAGE.groups || [])); return r; })();
    const oh = row && row[6] && row[6].optHide;
    ok(typeof oh === 'function', 'the amphibian row folds its options (optHide)');
    if (oh) {
      const H = (name, amph) => oh(Object.assign({}, PAGE.defaults, { gearFloats: 1, fltAmph: amph, fltPreset: idx(name) })).map(b => (b ? 'x' : '.')).join('');
      ok(H('Wipline 2350', 0) === '..x' && H('EDO 2440', 0) === '.xx' && H('Wipline 7000', 1) === 'x.x' && H('custom', 0) === '...',
         'the row offers what the maker sold: Wipline 2350 ' + H('Wipline 2350', 0) + ', EDO 2440 ' + H('EDO 2440', 0) + ', Wipline 7000 ' + H('Wipline 7000', 1) + ', custom ' + H('custom', 0) + ' (x = folded)');
      ok(H('Wipline 2350', 2) === '...', "a card saved with EDO-style wheels on a Wipline still shows its own value (" + H('Wipline 2350', 2) + ')');
    }
  }

  console.log('SAVED');
  {
    const LB = require(path.join(T, '_load_build.js'));
    for (const f of ['builds/pa18_floats_2026-10-23.json', 'builds/client_cub_floats_2026-11-13.json', 'bugReports/cessnaFloatsWOrks.json', 'builds/candidates/Twin_busher_floats_4b.json', 'builds/candidates/pc6_floats_2026-11-13.json']) {
      const j = JSON.parse(fs.readFileSync(path.join(FLY, f), 'utf8')), a = j.spec || j, o = LB.gameSpecFull(j).spec;
      // (the propeller's size is the DRAWN one, the file's cage row: the load door's join writes it over the section's number. The
      // PC-6 was saved with 2.70 m in its section and 2.54 m drawn; it opens at 2.54 on master and here - 15 Dec, full specs compared)
      const D = a.cage && a.cage.cw_propD > 0 ? a.cage.cw_propD : a.prop.D;
      const pick = x => JSON.stringify([x === a ? D : x.prop && x.prop.D, x.prop && x.prop.pitch, x.prop && x.prop.blades, x.cage && x.cage.fltDrop, x.cage && x.cage.fltKit || 0, x.cage && x.cage.cw_propD]);
      ok(pick(a) === pick(o), path.basename(f) + ' opened: ' + pick(o) + (pick(a) === pick(o) ? '' : ' (saved ' + pick(a) + ')'));
    }
  }

  console.log('FLOWN');
  {
    const LB = require(path.join(T, '_load_build.js'));
    const raw = JSON.parse(fs.readFileSync(path.join(FLY, 'builds', 'cessna172r_2026-11-08.json'), 'utf8'));
    const land = LB.gameSpec(JSON.parse(JSON.stringify(raw)));
    const fl = JSON.parse(JSON.stringify(raw)), C = fl.spec.cage;
    C.gearFloats = 1; C.fltPreset = idx('Wipline 2350');
    W.CAGE_FLOAT_APPLY_PRESET(C, 'Wipline 2350');
    pitch = (fl.spec.prop && fl.spec.prop.pitch) || 'standard';
    PAGE.load(); KIT(Object.assign(C, { fltPreset: idx('custom') })); C.fltPreset = idx('Wipline 2350');
    const ev = KIT(C); await tick();
    fl.spec.gear = Object.assign({}, fl.spec.gear, { type: 'floats' });
    fl.spec.prop = Object.assign({}, fl.spec.prop, { pitch });
    const J = LB.gameSpec(fl);
    const shL = CORE.genShakedown(CORE.buildGen(CORE.genMigrateSpec(JSON.parse(JSON.stringify(land))))),
          shF = CORE.genShakedown(CORE.buildGen(CORE.genMigrateSpec(JSON.parse(JSON.stringify(J)))));
    ok(ev && ev.kind === 'fit' && J.prop.D === ROW.D && J.prop.blades === 2 && J.prop.material === 'alu' && J.prop.pitch === 'seaplane',
       'joined as the game loads it: prop D ' + J.prop.D + ', ' + J.prop.blades + ' blades, ' + J.prop.material + ', ' + J.prop.pitch);
    ok(shF.propTstatic > 2950 && shF.propTstatic < 3200, 'the 82 x 43 pulls ' + shF.propTstatic.toFixed(0) + ' N standing (FM 0.50 on 118 kW: ~3,075)');
    ok(shL.propPitch === (land.prop.pitch === 'auto' ? shL.propPitch : land.prop.pitch) && shL.propD === land.prop.D,
       'the land 172 flies its own propeller: ' + shL.propD + ' m, ' + shL.propPitch + ', ' + shL.propTstatic.toFixed(0) + ' N');
  }

  console.log(`\nFLOATKIT: ${checks - fails}/${checks} ok` + (fails ? `, ${fails} FAIL` : ''));
  console.log(`GATE FLOATKIT: ${fails ? 'FAIL' : 'PASS'}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('  FAIL   threw: ' + (e && e.stack || e)); console.log('GATE FLOATKIT: FAIL'); process.exit(1); });
