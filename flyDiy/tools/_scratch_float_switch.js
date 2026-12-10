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
const CUB = 'builds/cub_2026-09-20_corrected.json';
const CASES = {
  'cub-wheels-file': () => door(file(CUB)),                        // the standing plane, for its height on wheels only (not flown)
  'cub-tile': () => tile(CUB),
  'cub-tile-drop1.00': () => tile(CUB, { fltDrop: 1 }),            // the tile plus the tutorial's height row
  'cub-chooser': () => { const ch = Object.assign(NP.complete(NP.fromArchetype(arch('cub'))).choices, { gear: 'floats' }); const c = NP.complete(ch); const J = NL.joinedOf(c.choices); const s = door(J.j.spec); s.__writes = { cleared: c.cleared, fit: J.fit }; return s; },
  'cub-card': () => { const a = arch('cub'); const s = D.designBake(Object.assign({}, a.sel, { gearLayout: 'floats' }), a.over); s.gear = Object.assign({}, s.gear, { type: 'floats' }); s.cage = Object.assign({}, s.cage, { gearFloats: 1, s1On: 0, s2On: 0 }); return LB.gameSpecFull({ v: s.v, birth: 1, spec: s }).spec; },
  'cub-raw': () => { const a = arch('cub'); const s = D.designBake(a.sel, a.over); s.gear.type = 'floats'; return s; },
  'pa18_floats': () => door(file('builds/pa18_floats_2026-10-23.json')),
  'client_cub_floats': () => door(file('builds/client_cub_floats_2026-11-13.json')),
  'cessna_floats': () => door(file('bugReports/cessnaFloatsWOrks.json')),
};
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
const build = spec => { const d = C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(cl(spec)) : cl(spec)); d.params = Object.assign({}, d.params, { damage: true }); return d; };
for (const k in CASES) {
  if (ONLY.length && !ONLY.includes(k)) continue;
  const row = { k }, t0 = Date.now();
  try {
    const spec = CASES[k](), c = spec.cage || {};
    row.writes = spec.__writes; delete spec.__writes;
    const def = build(spec), g = def.spec.gear, sh = C.genShakedown(build(spec), { corners: false });
    row.gear = g.type; row.kg = Math.round(def.nodes.reduce((s, n) => s + n.m, 0));
    row.rows = { fltDrop: c.fltDrop, fltPreset: c.fltPreset, fltL: r3(c.fltL), fltB: r3(c.fltB), fltZ: c.fltZ };
    if (g.floats) row.floats = { L: r3(g.floats.L), B: r3(g.floats.B), H: r3(g.floats.H), x: r3(g.floats.x), y: r3(g.floats.y) };
    row.sheet = { propClear: r3(sh.propClear), flyableCircuit: sh.flyableCircuit, design: ((sh.design && sh.design.rows) || []).filter(r => r.level === 'fail' || r.level === 'warn').map(r => r.level + ' ' + r.id + ' ' + r.value) };
    // what the garage itself says of it: the design aids' own rows (64c_gen_aids.js), the disc over the water at gross
    try { const AD = C.genDesignAids(build(spec), sh && isFinite(sh.cgX) ? { cgX: sh.cgX, npX: sh.npX, cBar: sh.cBar } : null, {}); row.aid = { water: (AD.prop || []).map(p => r3(p.water)), rows: (AD.rows || []).filter(r => r.level !== 'pass').map(r => [r.id, r.tier, r.level, r3(r.value), r.fix]) }; } catch (e) { row.aid = String(e.message).slice(0, 160); }
    if (g.type === 'floats') {
      { const H = TR.gameHost(C, W, def, from, to, { day: null, damage: true }), rd = reader(H.sim, H.def || def);
        row.propR = r3(rd().R); row.atPlacement = r3(rd().clear);
        let mn = Infinity, first = null;
        for (let i = 0; i < 1200; i++) { H.step(); const q = rd(); mn = Math.min(mn, q.clear); if (first == null && H.sim.damage().propStrike) first = r3((i + 1) / 60); }
        const q = rd(); row.rest = Object.assign({ clear: r3(q.clear), minClear: r3(mn), depth: r3(q.deep), noseUp: r3(q.pitch), firstStrike: first }, state(H.sim)); }
      { const H = TR.gameHost(C, W, def, from, to, { damage: true }), sim = H.sim, rd = reader(sim, H.def || def);
        H.queueCmd({ cmd: 'start' });
        let mn = Infinity, mnT = 0, first = null, stop = null, air = null, t = 0, vMax = 0; const ph = [], y0 = sim.cgPos()[1];
        for (let i = 0; i < TMAX * 60; i++) {
          H.step(); t = (i + 1) / 60;
          const q = rd(); if (q.clear < mn) { mn = q.clear; mnT = t; }
          const v = sim.cgVel(); vMax = Math.max(vMax, Math.hypot(v[0], v[2]));
          if (ph[ph.length - 1] !== H.ap.phase) ph.push(H.ap.phase);
          if (first == null && sim.damage().propStrike) first = t;
          if (stop == null && sim.eng.some(e => !e.running)) stop = t;
          if (sim.cgPos()[1] - y0 > 15) { air = t; break; }
          if (stop != null && t > stop + 10) break;
        }
        row.game = Object.assign({ minClear: r3(mn), minAt: r3(mnT), firstStrike: r3(first), engineStops: r3(stop), airborne15m: r3(air), vMax: r3(vMax), t: r3(t), phases: ph.join('>') }, state(sim)); }
    }
  } catch (e) { row.error = String(e && e.stack || e).slice(0, 600); }
  row.s = Math.round((Date.now() - t0) / 1000);
  console.log('ROW ' + JSON.stringify(row));
}
console.log('DONE');
