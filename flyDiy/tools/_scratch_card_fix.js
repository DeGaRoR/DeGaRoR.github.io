// SCRATCH, never for master. Every garage card, by the doors a player has, stood still 3 s: a prop strike, a seized engine, a break,
// and the fuel it declared against the fuel it got.
//   CARD        designBake -> the headless birth door (_load_build birth:1): what new_plane.js generateCard / openShape build
//   AS OFFERED  g.complete(g.fromArchetype(a)).choices -> NEW_PLANE_GEN.bake -> the join -> the stance fit (_newplane_lib judge, with its
//               hop), then the load door (_load_build) for the tanks: what the new aeroplane screen's Generate builds
//   DOOR        read in src/viewer/new_plane.js: 'offered' (the start tiles' filter), 'authored' (opens the CARD), 'real n' (the tile opens
//               that listed plane instead), 'none'. The card's `shape` rows in the lists open the CARD too.
//   node tools/_scratch_card_census.js [--only=a,b]
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname;
const ONLY = (process.argv.find(x => x.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const NL = require('./_newplane_lib.js'); NL.init();
const NP = require('./_new_plane.js'), D = require('./_cage_design.js'), C = require('./flight_core.js'), LB = require('./_load_build.js'), LF = require('./_scratch_load_fix.js');   // LF: the load door with the fuel fix (one call)
const LD = path.join(T, '..', 'builds', 'lists'), REAL = {}, SHAPE = {};
for (const f of fs.readdirSync(LD).filter(x => x.endsWith('.json'))) {
  const walk = o => { if (!o || typeof o !== 'object') return; if (o.alike && o.file) REAL[o.alike] = o.n; if (typeof o.shape === 'string') SHAPE[o.shape] = o.n; for (const k in o) walk(o[k]); };
  walk(JSON.parse(fs.readFileSync(path.join(LD, f), 'utf8')));
}
const W = C.makeWorld();
function rest(spec) {
  const def = C.buildGen(JSON.parse(JSON.stringify(spec))), sim = C.makeSim(def, W); sim.reset(0);
  const sea = sim.hydro && W.aerodromes.find(a => a.id === 'SEA');
  if (sea) C.placeAtAerodrome(sim, sea);
  for (let i = 0; i < 180; i++) sim.step(1 / 60);
  const q = sim.damage(), sh = C.genShakedown(def);
  const nm = i => def.nodes[i].tag || def.nodes[i].name || '#' + i, b = q.firstYield && def.beams[q.firstYield.beam];
  return { propAt: q.propAt || null, firstYield: b ? nm(b.a ?? b.i) + '-' + nm(b.b ?? b.j) + ' ' + b.cls + ' ' + (+q.firstYield.t).toFixed(2) + ' s' : null, sm: +(100 * sh.staticMargin).toFixed(1), strike: !!q.propStrike, seized: (sim.eng || []).filter(e => e.seized).length, engines: (sim.eng || []).length, yields: q.yields, breaks: q.breaks,
    propClear: sh.propClear == null ? null : +sh.propClear.toFixed(3), water: !!sea, kg: +def.nodes.reduce((s, n) => s + n.m, 0).toFixed(0) };
}
const fuel = s => { const v = ((s.energy || {}).vessels) || []; return { L: s.fuel && s.fuel.litres != null ? Math.round(s.fuel.litres) : null, tank: (s.fuel || {}).tank || null, vessels: v.map(q => q.bay + ' ' + Math.round(q.capacity)).join(' + ') || null, how: v.map(q => [q.form, q.fit || null, q.along, q.lv]) }; };
// the fuel the core itself would fly from the spec as baked (genEnergyLift at resolve)
const resolved = s => { try { return fuel(C.resolveSpec(JSON.parse(JSON.stringify(s))).spec); } catch (e) { return 'resolve: ' + String(e.message).slice(0, 80); } };
const bad = r => !!(r && (r.error || r.strike || r.seized || r.breaks));
const sum = { card: [], offered: [] };
for (const a of D.ARCHETYPES) {
  if (ONLY.length && !ONLY.includes(a.key)) continue;
  const row = { key: a.key, inactive: D.archInactive(a) || null, authored: NP.authored(a) };
  let done = null;
  try { done = NP.complete(NP.fromArchetype(a)); row.cleared = done.cleared; } catch (e) { row.cleared = ['threw: ' + String(e.message).slice(0, 80)]; }
  const offered = !row.authored && !row.inactive && !row.cleared.length;
  row.door = row.inactive ? 'none' : REAL[a.key] != null && (offered || row.authored) ? 'real ' + REAL[a.key] : offered ? 'offered' : row.authored ? 'authored' : 'none';
  if (SHAPE[a.key] != null) row.shapeRow = SHAPE[a.key];
  if (!row.inactive) {
    try {
      const s0 = D.designBake(a.sel, a.over), j = LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 });
      row.card = Object.assign(rest(j.spec), { declared: fuel(s0), coreWouldFly: resolved(s0), got: fuel(j.spec), joinErrors: (j.errors || []).length });
      const k = LF.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }); row.cardFix = Object.assign(rest(k.spec), { got: fuel(k.spec) });
    } catch (e) { row.card = { error: String(e.message).slice(0, 200) }; }
    if (bad(row.card)) sum.card.push(a.key + ' [' + row.door + ']');
  }
  if (offered) {
    try {
      const J = NL.judge(done.choices, { hop: false, keepSpec: true });
      if (!J.spec) throw new Error('judge gave no spec: ' + J.fails.join(' | '));
      const j = LB.gameSpecFull({ v: J.spec.v, spec: J.spec }), b = NP.bake(done.choices);
      row.offered = Object.assign(rest(j.spec), { judgeFails: J.fails, fit: J.m.fit, hop: J.m.hop, declared: fuel(b.spec), handed: fuel(J.spec), coreWouldFly: resolved(b.spec), got: fuel(j.spec) });
      const k = LF.gameSpecFull({ v: J.spec.v, spec: J.spec }); row.offeredFix = Object.assign(rest(k.spec), { got: fuel(k.spec) });
      row.offeredBefore = rest(J.spec);   // the joined plane before the load door gives it a tank
    } catch (e) { row.offered = { error: String(e.message).slice(0, 200) }; }
    if (bad(row.offered) || (row.offered.hop && row.offered.hop.ok === false)) sum.offered.push(a.key + ' [' + row.door + ']');
  }
  console.log('ROW ' + JSON.stringify(row));
}
console.log('CENSUS card bad at rest: ' + (sum.card.join(', ') || 'none'));
console.log('CENSUS as offered, bad at rest or no take-off: ' + (sum.offered.join(', ') || 'none'));
