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
// asked in the garage's own tank layer after the last build: does each tank fit what is drawn round it, and what would a tank shaped to the nose hold
const PROBE = path.join(require('os').tmpdir(), 'fleet_tank_probe.js');
fs.writeFileSync(PROBE, "const E = window.CAGE_ENERGY, f = v => { try { const r = E.fitOf(v); return r ? { ok: r.ok, why: r.why.slice(0, 2), L: Math.round(r.v.capacity) } : null; } catch (e) { return String(e.message); } };\nreturn { tanks: E.EN.vessels.map(v => Object.assign({ bay: v.bay }, f(v))), noseRoom: f({ bay: 'nose', capacity: 45, along: null, lv: null, rot: 0, form: 'box', dims: null }), wing: [20, 50, 65, 70, 90, 120].map(L => { const r = f({ bay: 'wingRoot', capacity: L, along: null, lv: null, rot: 0, dims: null }); return [L, r && r.ok === true ? 'ok' : r && r.why ? String(r.why[0]) : String(r)]; }) };");
process.env.FLYDIY_JOIN_PROBE = PROBE;
// STOOD AS THE GAME STANDS IT (A0, 10 Dec): reset, stance, seatOnGround (app.js applyRoute, G700), engines running, brakes held, 10 s.
// `drop` = the first table's way (reset, 3 s, no seat), beside it
function rest(spec) {
  const def = C.buildGen(JSON.parse(JSON.stringify(spec))), nm = i => (def.nodes[i].tag || def.nodes[i].name || '') + '#' + i;
  const run = seat => {
    const sim = C.makeSim(def, W); sim.reset(0); let dy = null;
    const sea = sim.hydro && W.aerodromes.find(a => a.id === 'SEA');
    if (seat && sim.stance) sim.stance();
    if (sea) C.placeAtAerodrome(sim, sea); else if (seat) dy = C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
    if (seat && sim.setEngine && sim.eng) for (let k = 0; k < sim.eng.length; k++) sim.setEngine(k, { key: 'both', running: true });
    for (let t = 0; t < (seat ? 600 : 180); t++) { if (seat) sim.ctl.brake = 1; sim.step(1 / 60); }
    const q = sim.damage(), hit = sim.beams.map((b, n) => [b, n]).filter(x => x[0].yielded).map(([b, n]) => [nm(b.a ?? b.i) + '-' + nm(b.b ?? b.j) + ' ' + b.cls, +(100 * Math.abs(b.L0 - b.Lr) / b.Lr).toFixed(3)]).sort((x, y) => y[1] - x[1]);
    return { strike: !!q.propStrike, propAt: q.propAt || null, seized: (sim.eng || []).filter(e => e.seized).length, members: q.members, yieldEvents: q.yields, firstYieldT: q.firstYield ? +(+q.firstYield.t).toFixed(2) : null, worstSetPct: hit.slice(0, 5), breaks: q.breaks, dy: dy == null ? null : +dy.toFixed(3), water: !!sea };
  };
  const sh = C.genShakedown(def);
  return Object.assign(run(true), { drop: run(false), sm: +(100 * sh.staticMargin).toFixed(1), propClear: sh.propClear == null ? null : +sh.propClear.toFixed(3), kg: +def.nodes.reduce((q, n) => q + n.m, 0).toFixed(0) });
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
      row.card = Object.assign(rest(j.spec), { declared: fuel(s0), coreWouldFly: resolved(s0), got: fuel(j.spec), fits: j.probe, joinErrors: (j.errors || []).length });
      const k = LF.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }); row.cardFix = Object.assign(rest(k.spec), { got: fuel(k.spec), fits: k.probe });
    } catch (e) { row.card = { error: String(e.message).slice(0, 200) }; }
    if (bad(row.card)) sum.card.push(a.key + ' [' + row.door + ']');
  }
  if (offered) {
    try {
      const J = NL.judge(done.choices, { hop: false, keepSpec: true });
      if (!J.spec) throw new Error('judge gave no spec: ' + J.fails.join(' | '));
      const j = LB.gameSpecFull({ v: J.spec.v, spec: J.spec }), b = NP.bake(done.choices);
      row.offered = Object.assign(rest(j.spec), { judgeFails: J.fails, fit: J.m.fit, hop: J.m.hop, declared: fuel(b.spec), handed: fuel(J.spec), coreWouldFly: resolved(b.spec), got: fuel(j.spec), fits: j.probe });
      const k = LF.gameSpecFull({ v: J.spec.v, spec: J.spec }); row.offeredFix = Object.assign(rest(k.spec), { got: fuel(k.spec), fits: k.probe });
      row.offeredBefore = rest(J.spec);   // the joined plane before the load door gives it a tank
    } catch (e) { row.offered = { error: String(e.message).slice(0, 200) }; }
    if (bad(row.offered) || (row.offered.hop && row.offered.hop.ok === false)) sum.offered.push(a.key + ' [' + row.door + ']');
  }
  console.log('ROW ' + JSON.stringify(row));
}
console.log('CENSUS card bad at rest: ' + (sum.card.join(', ') || 'none'));
console.log('CENSUS as offered, bad at rest or no take-off: ' + (sum.offered.join(', ') || 'none'));
