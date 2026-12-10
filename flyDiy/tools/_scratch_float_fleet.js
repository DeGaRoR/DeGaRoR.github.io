// SCRATCH, never for master. Every plane a player can put on floats: the propeller's clearance AT REST only, nothing flown.
//   listed   each listed plane on wheels (not a test copy, not archived): the load door, the Undercarriage tile's own writes, the page chain again
//   chooser  each design the new aeroplane screen offers as a start, its gear changed to floats: bake -> join -> stanceFit -> load door
// For each: the design aid's disc over the water (level, at gross), the same measured after --sec s afloat in calm water, the reserve.
// --fix: when the aid is under 0.30 m, "keel below the belly" raised by the shortfall, rebuilt, read again (one pass, up to two).
//   node tools/_scratch_float_fleet.js [--only=1,2,cub] [--part=listed|chooser] [--sec=8] [--fix] [--until=HH:MM]
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname, ROOT = path.join(T, '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean), PART = arg('part', ''), SEC = +arg('sec', 8), FIX = process.argv.includes('--fix');
const NL = require('./_newplane_lib.js'); NL.init();
const NP = require('./_new_plane.js'), D = require('./_cage_design.js'), C = require('./flight_core.js'), LB = require('./_load_build.js');
const cl = o => JSON.parse(JSON.stringify(o)), r3 = v => (v == null || !isFinite(v) ? null : +(+v).toFixed(3));
const door = s => LB.gameSpecFull({ v: s.v, spec: s }).spec;
const W = C.makeWorld(), SEA = W.aerodromes.find(a => a.id === 'SEA');
const AIM = 0.40;
function read(spec) {
  const def = C.buildGen(C.genMigrateSpec ? C.genMigrateSpec(cl(spec)) : cl(spec)); def.params = Object.assign({}, def.params, { damage: true });
  const o = { gear: def.spec.gear.type, kg: Math.round(def.nodes.reduce((s, n) => s + n.m, 0)), drop: (spec.cage || {}).fltDrop, L: r3((def.spec.gear.floats || {}).L) };
  const A = C.genDesignAids(def, null, {}), w = (A.prop || []).map(p => p.water).filter(v => v != null);
  o.aidWater = w.length ? r3(Math.min(...w)) : null; o.reserve = A.floats ? r3(A.floats.reserve) : null; o.draft = A.floats ? r3(A.floats.draft) : null; o.stepDeg = A.floats ? r3(A.floats.ang) : null;
  if (o.gear !== 'floats') return o;
  const sim = C.makeSim(def, W); sim.reset(0); C.placeAtAerodrome(sim, SEA);
  sim.ctl.thr = 0;
  const EN = def.refs.engine || [], EK = def.refs.engineOf || EN.map(() => 0), PP = def.params.prop, R = (PP && PP.D ? PP.D / 2 : def.spec.propR), P = sim.p;
  for (let i = 0; i < SEC * 60; i++) sim.step(1 / 60);
  const x = sim.axes()[0], z = sim.axes()[2], ay = -x[1], dl = Math.max(0.2, Math.sqrt(Math.max(0, 1 - ay * ay)));
  let clear = Infinity;
  for (let k = 0; k < sim.eng.length; k++) { let a = 0, b = 0, c = 0, n = 0; for (let j = 0; j < EN.length; j++) if ((EK[j] | 0) === k) { const q = EN[j] * 3; a += P[q]; b += P[q + 1]; c += P[q + 2]; n++; }
    if (n) clear = Math.min(clear, b / n + (-1 + ay * ay) / dl * R - W.waterH(a / n - x[0] * ay / dl * R, c / n - x[2] * ay / dl * R, sim.t)); }
  let deep = -Infinity; for (const f of sim.hydro.floats) for (const i of f.rec.K) deep = Math.max(deep, W.waterH(P[i * 3], P[i * 3 + 2], sim.t) - P[i * 3 + 1]);
  const q = sim.damage();
  o.rest = { clear: r3(clear), depth: r3(deep), noseUp: r3(Math.asin(Math.max(-1, Math.min(1, -x[1]))) * 57.2958), roll: r3(Math.asin(Math.max(-1, Math.min(1, z[1]))) * 57.2958), strike: !!q.propStrike, running: sim.eng.filter(e => e.running).length + '/' + sim.eng.length, R: r3(R) };
  return o;
}
function tile(s) { const w = D.designApply(cl(s.cage || {}), { gearLayout: 'floats' }, { seeds: false }), s2 = C.genSpecMerge(s, cl(w.spec)); s2.cage = Object.assign({}, s2.cage, w.cage); return door(s2); }
// the new aeroplane screen's Generate (new_plane.js generate): the bake through the page's birth load (GARAGE_SPEC.set: two rounds and the CG
// handshake, so the step stands on the flown CG), then stanceFit and a load again while it moves anything. NOT _newplane_lib joinedOf: its one
// round leaves the step on the page's default CG, and the load door then holds it there (the first run's 42 deg)
function chooser(ch) {
  const b = NP.bake(ch); let s = LB.gameSpecFull({ v: b.spec.v, birth: 1, spec: b.spec }).spec; const fit = [];
  for (let p = 0; p < NP.FIT_PASSES; p++) { const f = NP.stanceFit(s, null); if (!f) break; fit.push(f); s = cl(s); s.cage = Object.assign({}, s.cage, f); s = door(s); }
  return s;
}
const JOBS = [];
if (PART !== 'chooser') for (const p of JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes) {
  if (!p.file || /legacy|archive/.test(p.list) || !fs.existsSync(path.join(ROOT, p.file))) continue;
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')), s = j.spec || j;
  if (+((s.cage || {}).gearFloats) || (s.gear && s.gear.type === 'floats')) continue;
  JOBS.push({ k: String(p.n), name: p.name, list: p.list, make: () => tile(door(s)) });
}
if (PART !== 'listed') for (const a of D.ARCHETYPES) {
  if (D.archInactive(a) || NP.authored(a)) continue;
  JOBS.push({ k: a.key, name: a.name, list: 'chooser', make: () => {
    const c = NP.complete(Object.assign(NP.complete(NP.fromArchetype(a)).choices, { gear: 'floats' }));
    if (c.choices.gear !== 'floats') throw new Error('the screen does not offer floats here');
    return chooser(c.choices); } });
}
const U = arg('until', ''), late = () => { if (!U) return false; const d = new Date(), [h, m] = U.split(':'); return d.getHours() * 60 + d.getMinutes() >= +h * 60 + +m; };
console.log(JOBS.length + ' planes: ' + JOBS.map(j => j.k).join(','));
for (const j of JOBS) {
  if (ONLY.length && !ONLY.includes(j.k)) continue;
  if (late()) { console.log('CUT at ' + U + ' before ' + j.k); break; }
  const t0 = Date.now(), row = { k: j.k, name: j.name, list: j.list };
  try {
    let s = j.make(); Object.assign(row, read(s));
    if (FIX && row.aidWater != null && row.aidWater < AIM) { row.fix = [];
      for (let p = 0, w = row.aidWater; p < 2 && w != null && w < AIM - 0.005; p++) {
        const want = (s.cage.fltDrop == null ? 0.55 : +s.cage.fltDrop) + AIM - w, d = Math.min(3, Math.ceil(want * 100) / 100);
        s = cl(s); s.cage.fltDrop = d; if (s.gear && s.gear.floats) delete s.gear.floats.x;   // the edit hands the step back to the rule
        s = door(s); const q = read(s); row.fix.push({ drop: d, aidWater: q.aidWater, rest: q.rest, kg: q.kg }); w = q.aidWater; } }
  } catch (e) { row.error = String(e && e.message || e).slice(0, 240); }
  row.s = Math.round((Date.now() - t0) / 1000);
  console.log('ROW ' + JSON.stringify(row));
}
console.log('DONE');
