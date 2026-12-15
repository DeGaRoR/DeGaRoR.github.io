// SCRATCH, never for master. Can a player get a Cub whose propeller hits the water by one click on Floats?
// Each aeroplane by the door a player has, on the game's own start (tools/_tour_lib.js gameHost) at SEA:
//   tile      the plane standing in the garage (the listed file through the load door), then the Undercarriage tile's own writes
//             (designApply seeds:false, as src/viewer/design_flow.js pick does), then the page chain again (_load_build)
//   chooser   the new aeroplane screen: the card's choices with gear 'floats' -> bake -> join -> stanceFit (_newplane_lib joinedOf) -> load door
//   card      the card baked with its layout on floats, the birth door (generateCard's)
//   raw       the card's bake with gear.type alone switched, no join (the hand edit)
//   file      a saved floatplane through the load door
// REST: calm, not started, 20 s. GAME: the game's day, 'start', until airborne or --tmax.
//   node tools/_scratch_float_switch.js [--only=a,b] [--from=SEA] [--tmax=90]
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname, ROOT = path.join(T, '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean), FROM = arg('from', 'SEA'), TMAX = +arg('tmax', 90);
const NL = require('./_newplane_lib.js'); NL.init();
const NP = require('./_new_plane.js'), D = require('./_cage_design.js'), C = require('./flight_core.js'), LB = require('./_load_build.js');
const IN = require('./island_node.js'), TR = require('./_tour_lib.js');
const cl = o => JSON.parse(JSON.stringify(o)), r3 = v => (v == null || !isFinite(v) ? null : +(+v).toFixed(3));
const file = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const arch = k => D.ARCHETYPES.find(a => a.key === k);
const door = s => LB.gameSpecFull({ v: s.v, spec: s }).spec;
function tile(f, cageMore) {
  const s = door(file(f));                                         // the plane as it stands in the garage
  const w = D.designApply(cl(s.cage || {}), { gearLayout: 'floats' }, { seeds: false });
  const s2 = C.genSpecMerge(s, cl(w.spec));
  s2.cage = Object.assign({}, s2.cage, w.cage, cageMore || {});
  return Object.assign(door(s2), { __writes: w.cage });
}
// the new aeroplane screen's Generate (new_plane.js generate): the bake through the page's birth load (GARAGE_SPEC.set: two rounds and the CG
// handshake, so the step stands on the flown CG), then stanceFit and a load again while it moves anything. NOT _newplane_lib joinedOf: its one
// round leaves the step on the page's default CG, and the load door then holds it there (the first run's 42 deg)
function chooser(ch) {
  const b = NP.bake(ch); let s = LB.gameSpecFull({ v: b.spec.v, birth: 1, spec: b.spec }).spec; const fit = [];
  for (let p = 0; p < NP.FIT_PASSES; p++) { const f = NP.stanceFit(s, null); if (!f) break; fit.push(f); s = cl(s); s.cage = Object.assign({}, s.cage, f); s = door(s); }
  s.__writes = { fit }; return s;
}
const CUB = 'builds/cub_2026-09-20_corrected.json';
const CASES = {
  'cub-wheels-file': () => door(file(CUB)),                        // the standing plane, for its height on wheels only (not flown)
  'cub-tile': () => tile(CUB),
  'cub-tile-drop1.00': () => tile(CUB, { fltDrop: 1 }),            // the tile plus the tutorial's height row
  'cub-chooser': () => chooser(NP.complete(Object.assign(NP.complete(NP.fromArchetype(arch('cub'))).choices, { gear: 'floats' })).choices),
  // the garage's Cub after the Floats tile and the float kit (the pitch, the height the birth finds)
  'cub-tile-kit': () => { const t = tile(CUB, { fltDrop: CASES['cub-chooser']().cage.fltDrop, fltKit: 2, fltKitPrevPitch: 2 }); delete t.__writes; t.prop = Object.assign({}, t.prop, { pitch: 'seaplane' }); return door(t); },
  'cub-card': () => { const a = arch('cub'); const s = D.designBake(Object.assign({}, a.sel, { gearLayout: 'floats' }), a.over); s.gear = Object.assign({}, s.gear, { type: 'floats' }); s.cage = Object.assign({}, s.cage, { gearFloats: 1, s1On: 0, s2On: 0 }); return LB.gameSpecFull({ v: s.v, birth: 1, spec: s }).spec; },
  'cub-raw': () => { const a = arch('cub'); const s = D.designBake(a.sel, a.over); s.gear.type = 'floats'; return s; },
  'pa18_floats': () => door(file('builds/pa18_floats_2026-10-23.json')),
  'client_cub_floats': () => door(file('builds/client_cub_floats_2026-11-13.json')),
  'cessna_floats': () => door(file('bugReports/cessnaFloatsWOrks.json')),
};
// ONE ROW AT A TIME between the clicked Cub at 1.00 m and the tutorial's float Cub: every variant is the listed Cub on the tile's floats at
// 1.00 m plus a subset of the tutorial's own rows (tools/tutorial_cubs.js UPGRADE + FLOATS, as their widgets write them)
const TC = require('./tutorial_cubs.js'), ROWS = {}; for (const e of TC.UPGRADE.concat(TC.FLOATS)) if (e.k !== 'gearFloats' && e.k !== 'fltDrop') ROWS[e.k] = e;
const vary = (keys, more) => () => { const s = door(file(CUB)), w = D.designApply(cl(s.cage || {}), { gearLayout: 'floats' }, { seeds: false }); let s2 = C.genSpecMerge(s, cl(w.spec)); s2.cage = Object.assign({}, s2.cage, w.cage, { fltDrop: 1 });
  s2 = TC.applyEdits(s2, keys.map(k => typeof k === 'string' ? ROWS[k] : k)); s2.cage.fltDrop = 1; Object.assign(s2.cage, more || {}); return door(s2); };
const ALL = Object.keys(ROWS);
CASES['B'] = vary([]);
for (const k of ALL) CASES['B+' + k] = vary([k]);
CASES['T'] = vary(ALL);
for (const k of ALL) CASES['T-' + k] = vary(ALL.filter(q => q !== k));
CASES['B+2100'] = vary([{ k: 'fltPreset', v: 1, name: 'Wipline 2100' }]);
const EDO = C.HYDRO ? { k: 'fltPreset', v: 16, name: 'EDO 1320' } : null, CLIMB = { k: 'propPitch', v: 1, name: 'climb' };
CASES['B+climb'] = vary([CLIMB]); CASES['B+edo1320'] = vary([EDO]); CASES['B+edo1320+rotax'] = vary([EDO, 'propPitch', 'engPreset']); CASES['B+edo1320+seaprop'] = vary([EDO, 'propPitch']); CASES['B+wip1450+seaprop'] = vary(['fltPreset', 'propPitch']); CASES['B+2100+seaprop'] = vary([{ k: 'fltPreset', v: 1, name: 'Wipline 2100' }, 'propPitch']);
for (const [n, m] of [['fwd.15', { fltZ: 0.15 }], ['aft.15', { fltZ: -0.15 }], ['inc+2', { fltInc: 2 }], ['inc-2', { fltInc: -2 }]]) CASES['B+' + n] = vary([], m);
const DUMP = arg('dump', ''), NOREST = process.argv.includes('--norest');
const TW = TR.tourWorld(C, IN, fs), W = TW.W, A = id => W.aerodromes.find(q => q.id === id);
const from = A(FROM), to = A('mk_sea');
console.log('core ' + path.basename(__dirname) + '  from ' + from.id + '  to ' + (to && to.id) + '  tmax ' + TMAX);
// the disc's lowest point over the water (30_solver.js propWater's own geometry), the deepest keel node, the pitch
function reader(sim, def) {
  const EN = def.refs.engine || [], EK = def.refs.engineOf || EN.map(() => 0), R = ((def.params && def.params.prop) || def.prop || {}).D / 2 || def.spec.propR, P = sim.p;
  const nE = sim.eng.length;
  return () => {
    const x = sim.axes()[0], ay = -x[1], dl = Math.max(0.2, Math.sqrt(Math.max(0, 1 - ay * ay)));
    let clear = Infinity;
    for (let k = 0; k < nE; k++) {
      let cx = 0, cy = 0, cz = 0, c = 0;
      for (let j = 0; j < EN.length; j++) if ((EK[j] | 0) === k) { const q = EN[j] * 3; cx += P[q]; cy += P[q + 1]; cz += P[q + 2]; c++; }
      if (!c) continue;
      const lx = cx / c - x[0] * ay / dl * R, ly = cy / c + (-1 + ay * ay) / dl * R, lz = cz / c - x[2] * ay / dl * R;
      clear = Math.min(clear, ly - W.waterH(lx, lz, sim.t));
    }
    let deep = -Infinity;
    for (const f of (sim.hydro ? sim.hydro.floats : [])) for (const i of f.rec.K) deep = Math.max(deep, W.waterH(P[i * 3], P[i * 3 + 2], sim.t) - P[i * 3 + 1]);
    return { clear, deep, pitch: Math.asin(Math.max(-1, Math.min(1, -x[1]))) * 180 / Math.PI, R };
  };
}
const state = (sim) => { const q = sim.damage(); return { strike: !!q.propStrike, at: q.propAt ? { what: q.propAt.what, t: r3(q.propAt.t) } : null, running: sim.eng.map(e => !!e.running), seized: sim.eng.map(e => !!e.seized), yields: q.yields, breaks: q.breaks }; };
// --hump=SEC: past the pilot's abort, in this script only. The pilot flies its own take-off first and its stick is recorded; then the same start
// again with no pilot: full throttle, the recorded stick (its last value before the abort kept on), the heading held on the rudder; then once with the
// stick held back (--back=<de>). --kg=N loads the aeroplane to N kg at its CG.
const wdrag = (sim, v) => { const V = Math.hypot(v[0], v[2]) || 1e-9; return sim.hydro ? -sim.hydro.floats.reduce((a, q) => a + (q.out.F[0] * v[0] + q.out.F[2] * v[2]) / V, 0) / (sim.totalM * 9.81) : null; };
const HUMP = +arg('hump', 0), BACK = +arg('back', 1), KG = +arg('kg', 0);
function loadTo(H) { if (!KG) return; const sim = H.sim, add = KG - sim.totalM; if (!(add > 0.5)) return; const cg = sim.cgPos(), P = sim.p;
  const near = [...Array(sim.n).keys()].filter(i => /^S\d/.test(H.def.nodes[i].tag || '')).map(i => [i, P[i * 3] - cg[0], P[i * 3 + 2] - cg[2]]).map(a => [a[0], Math.hypot(a[1], a[2])]).sort((a, b) => a[1] - b[1]).slice(0, 8);
  sim.setFreight(near.map(a => [a[0], add / near.length])); }
function hump(def, stick) {
  const H = TR.gameHost(C, W, def, from, to, { damage: true }), sim = H.sim, rd = reader(sim, H.def || def); loadTo(H);
  const c0 = sim.cgPos(), rows = []; let eP = null, air = null, vMax = 0;
  for (let i = 0; i < HUMP * 60; i++) {
    const x = sim.axes()[0]; let e = Math.atan2(-x[2], -x[0]) - from.hdg; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
    const de = (e - (eP == null ? e : eP)) * 60; eP = e;
    sim.ctl.thr = 1; sim.ctl.brake = 0; sim.ctl.da = 0; sim.ctl.dr = Math.max(-0.5, Math.min(0.5, 1.5 * e + 1.0 * de)); sim.ctl.de = typeof stick === 'number' ? stick : stick[Math.min(i, stick.length - 1)];
    sim.step(1 / 60); H.dayTick(1 / 60);
    const v = sim.cgVel(), V = Math.hypot(v[0], v[2]), q = rd(), c = sim.cgPos(); vMax = Math.max(vMax, V);
    if (i % 60 === 59) rows.push([(i + 1) / 60, +V.toFixed(2), +q.pitch.toFixed(1), +q.deep.toFixed(3), +q.clear.toFixed(2), Math.round(sim.out.thrust || 0), sim.out.rpm ? Math.round(sim.out.rpm[0] != null ? sim.out.rpm[0] : sim.out.rpm) : null, +(+sim.ctl.de).toFixed(2), +(e * 57.3).toFixed(0), r3(wdrag(sim, v)), r3((sim.out.thrust || 0) / (sim.totalM * 9.81))]);
    if (c[1] - c0[1] > 15) { air = (i + 1) / 60; break; }
    if (sim.damage().propStrike || !sim.eng.every(g => g.running)) { rows.push(['engine out', (i + 1) / 60]); break; }
  }
  const c = sim.cgPos(); return { kg: Math.round(sim.totalM), airborne15m: r3(air), vMax: r3(vMax), run: Math.round(Math.hypot(c[0] - c0[0], c[2] - c0[2])), t_V_noseUp_depth_clear_thrustN_rpm_de_hdgErr_waterDragW_thrustW: rows };
}
const build = spec => { const d = C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(cl(spec)) : cl(spec)); d.params = Object.assign({}, d.params, { damage: true }); return d; };
for (const k of ONLY.length ? ONLY : Object.keys(CASES)) {

  const row = { k }, t0 = Date.now();
  try {
    const spec = CASES[k](), c = spec.cage || {};
    row.writes = spec.__writes; delete spec.__writes;
    if (DUMP) { fs.mkdirSync(DUMP, { recursive: true }); fs.writeFileSync(path.join(DUMP, k.replace(/[^\w.+-]/g, '_') + '.json'), JSON.stringify(spec)); }
    const def = build(spec), g = def.spec.gear, sh = C.genShakedown(build(spec), { corners: false });
    row.gear = g.type; row.kg = Math.round(def.nodes.reduce((s, n) => s + n.m, 0));
    row.rows = { fltDrop: c.fltDrop, fltPreset: c.fltPreset, fltL: r3(c.fltL), fltB: r3(c.fltB), fltZ: c.fltZ };
    if (g.floats) row.floats = { L: r3(g.floats.L), B: r3(g.floats.B), H: r3(g.floats.H), x: r3(g.floats.x), y: r3(g.floats.y) };
    row.sheet = { propClear: r3(sh.propClear), flyableCircuit: sh.flyableCircuit, design: ((sh.design && sh.design.rows) || []).filter(r => r.level === 'fail' || r.level === 'warn').map(r => r.level + ' ' + r.id + ' ' + r.value) };
    // what the garage itself says of it: the design aids' own rows (64c_gen_aids.js), the disc over the water at gross
    try { const AD = C.genDesignAids(build(spec), sh && isFinite(sh.cgX) ? { cgX: sh.cgX, npX: sh.npX, cBar: sh.cBar } : null, {}); row.aid = { water: (AD.prop || []).map(p => r3(p.water)), rows: (AD.rows || []).filter(r => r.level !== 'pass').map(r => [r.id, r.tier, r.level, r3(r.value), r.fix]) }; } catch (e) { row.aid = String(e.message).slice(0, 160); }
    if (g.type === 'floats') {
      { const L = def.parts.ledger || {}, kg = {}; for (const q in L) if (L[q] && L[q].mass > 0.5) kg[q] = +L[q].mass.toFixed(1); let fl = 0; for (const n of def.nodes) if (/^FL[KD]$/.test(n.tag || '')) fl += n.m;
        { const F = Object.assign({}, def.spec.gear.floats); for (const q in F) if (typeof F[q] === 'object') delete F[q]; row.floatRec = F; const FR = C.HYDRO && def.refs && def.refs.floats; row.floatVol = C.genDesignAids(def, null, {}).floats || null; }
        row.mass = { total: row.kg, empty: r3(sh.empty), payload: r3(sh.payload), floats: r3(fl), ledger: kg }; const PP = def.params.prop || {}; row.TW = { Tstatic: r3(PP.Tstatic), overWeight: r3(PP.Tstatic * (def.params.nEngines || 1) / (row.kg * 9.81)) }; }
      row.sheetMore = { TOrun: r3(sh.TORun), Vs: r3(sh.Vs), climb: r3(sh.climbRate), staticT: r3(sh.Tstatic != null ? sh.Tstatic : sh.T0), hp: r3(sh.power), prop: def.spec.prop, powerplant: def.params.powerplant };
      if (!NOREST) { const H = TR.gameHost(C, W, def, from, to, { day: null, damage: true }), rd = reader(H.sim, H.def || def);
        row.propR = r3(rd().R); row.atPlacement = r3(rd().clear);
        let mn = Infinity, first = null;
        for (let i = 0; i < 1200; i++) { H.step(); const q = rd(); mn = Math.min(mn, q.clear); if (first == null && H.sim.damage().propStrike) first = r3((i + 1) / 60); }
        const q = rd(); row.rest = Object.assign({ clear: r3(q.clear), minClear: r3(mn), depth: r3(q.deep), noseUp: r3(q.pitch), firstStrike: first }, state(H.sim)); }
      { const H = TR.gameHost(C, W, def, from, to, { damage: true }), sim = H.sim, rd = reader(sim, H.def || def);
        loadTo(H); H.queueCmd({ cmd: 'start' }); const stick = [];
        let mn = Infinity, mnT = 0, first = null, stop = null, air = null, t = 0, vMax = 0; const tr = [], ph = [], y0 = sim.cgPos()[1];
        for (let i = 0; i < TMAX * 60; i++) {
          H.step(); t = (i + 1) / 60; if (H.ap.phase === 'ROLL') stick.push(+sim.ctl.de || 0);
          const q = rd(); if (q.clear < mn) { mn = q.clear; mnT = t; }
          const v = sim.cgVel(); vMax = Math.max(vMax, Math.hypot(v[0], v[2]));
          if (i % 30 === 29 && tr.length < 130) tr.push([+t.toFixed(1), +Math.hypot(v[0], v[2]).toFixed(1), +q.pitch.toFixed(1), +q.deep.toFixed(2), +(+sim.ctl.thr || 0).toFixed(2), +(+sim.ctl.de || 0).toFixed(2), sim.out.rpm ? Math.round(sim.out.rpm[0]) : null, r3(wdrag(sim, v)), r3((sim.out.thrust || 0) / (sim.totalM * 9.81))]);
          if (ph[ph.length - 1] !== H.ap.phase) ph.push(H.ap.phase);
          if (first == null && sim.damage().propStrike) first = t;
          if (stop == null && sim.eng.some(e => !e.running)) stop = t;
          if (sim.cgPos()[1] - y0 > 15) { air = t; break; }
          if (stop != null && t > stop + 10) break;
        }
        row.game = Object.assign({ minClear: r3(mn), minAt: r3(mnT), firstStrike: r3(first), engineStops: r3(stop), airborne15m: r3(air), vMax: r3(vMax), t: r3(t), phases: ph.join('>'), trace_t_V_noseUp_depth_thr_de_rpm_waterDragW_thrustW: tr, says: (H.ap.report.verdicts || []).map(v => v.code + (v.note ? ': ' + v.note : '')).slice(0, 8), thr: r3(sim.ctl.thr), hp: r3((sim.out.power || 0) / 745.7), kg: Math.round(sim.totalM) }, state(sim));
        if (HUMP) { row.humpPilotStick = hump(def, stick); row.humpBack = hump(def, BACK); } }
    }
  } catch (e) { row.error = String(e && e.stack || e).slice(0, 600); }
  row.s = Math.round((Date.now() - t0) / 1000);
  console.log('ROW ' + JSON.stringify(row));
}
console.log('DONE');
