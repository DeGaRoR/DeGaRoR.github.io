// usage (from a worktree's flyDiy/): node gc.js <out.json>
// Block 1: TOW's ALTIPORT glider, joinedDef('motorglider') exactly as tools/_tow_check.js builds it (loadPanel from arch_fly.js,
// DS.designBake(a.sel, a.over) -> LB.gameSpecFull({v, birth:1, spec}) -> C.genMigrateSpec -> C.buildGen).
// Block 2: the PC-6 cards through the load door (LB.loadBuild, FLYDIY_JOIN_NOCACHE=1), the genfuel-4b cgtab method:
// genShakedown's envelope corners, the vessels, the empty mass/CG (genShakedown mass at 0 L with no one aboard is NOT the
// empty mass: the ledger's empty mass is read where genShakedown gives it), the MAC, and "full cabin" seat by seat:
// occupant n's kg and x = the step from n-1 to n aboard, each built as the corner function builds it (64_gen_build.js:961).
'use strict';
process.env.FLYDIY_JOIN_NOCACHE = '1';
const fs = require('fs'), path = require('path'), ROOT = process.cwd(), T = path.join(ROOT, 'tools');
{ const src = fs.readFileSync(path.join(T, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(T)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require(path.join(T, '_cage_design.js')), C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const cl = o => JSON.parse(JSON.stringify(o)), r3 = x => x == null || !isFinite(x) ? null : +(+x).toFixed(3);
const ves = S => ((S.energy || {}).vessels || []).filter(v => v && +v.capacity > 0).map(v => ({ bay: v.bay, capL: r3(+v.capacity), along: v.along == null ? null : r3(v.along) }));
const out = {};
{ // Block 1
  const a = DS.ARCHETYPES.find(x => x.key === 'motorglider'), s0 = DS.designBake(a.sel, a.over);
  const gs = LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec, ms = C.genMigrateSpec(gs), def = C.buildGen(ms), S = def.spec;
  const sim = C.makeSim(def, C.makeWorld()); sim.reset(0); const sh = C.genShakedown(def);
  out.glider = { archetypeFuel: a.over && a.over.fuel || null, bakeFuel: s0.fuel || null, gameSpecFuel: gs.fuel || null, migratedFuel: ms.fuel || null,
    builtFuel: S.fuel || null, energyKind: (S.energy || {}).kind || null, engine: (S.engines && S.engines[0] && S.engines[0].type) || null,
    vessels: ves(S), simFuelKg: sim.fuel ? r3(sim.fuel.kg) : null, battery: sim.battery ? Object.keys(sim.battery).slice(0, 8) : null,
    simTotalM: r3(sim.totalM), shMass: r3(sh.mass), cgX: r3(sh.cgX), cgPct: sh.cBar ? r3(100 * (sh.cgX - sh.xLEmac) / sh.cBar) : null,
    emptyKg: r3(sh.emptyKg != null ? sh.emptyKg : sh.mEmpty), cgEmptyX: r3(sh.cgEmptyX) };
}
out.pc6 = [];
for (const file of ['builds/candidates/pc6_drafting_2026-11-11.json', 'builds/candidates/pc6_floats_2026-11-13.json']) {
  const r = { file };
  try {
    const L = LB.loadBuild(file); r.loadErrors = (L.errors || []).slice(0, 3).map(String);
    const def = C.buildGen(cl(L.spec)), S = def.spec, sh = C.genShakedown(def);
    const sim = C.makeSim(def, C.makeWorld()); sim.reset(0);
    r.fuelSpec = S.fuel; r.vessels = ves(S); r.fuelKg = sim.fuel ? r3(sim.fuel.kg) : null;
    r.kgPerL = r.fuelKg && S.fuel && S.fuel.litres ? r3(r.fuelKg / S.fuel.litres) : null;
    r.vessels.forEach(v => v.kg = r.kgPerL != null ? r3(v.capL * r.kgPerL) : null);
    r.mac = { cBar: r3(sh.cBar), xLEmac: r3(sh.xLEmac), wing0xLE: r3(S.wings[0].xLE), chord: r3(S.wings[0].chord), taper: S.wings[0].taper, sweep: S.wings[0].sweep };
    r.asDrawn = { mass: r3(sh.mass), cgX: r3(sh.cgX), cgPct: r3(100 * (sh.cgX - sh.xLEmac) / sh.cBar), pilots: S.cabin.pilots, pax: S.cabin.pax, occupied: S.cabin.occupied || null };
    r.emptyKeys = Object.keys(sh).filter(k => /empty/i.test(k));
    r.empty = {}; for (const k of r.emptyKeys) r.empty[k] = typeof sh[k] === 'number' ? r3(sh[k]) : sh[k];
    if (sh.cgEmptyX != null) r.empty.cgEmptyPct = r3(100 * (sh.cgEmptyX - sh.xLEmac) / sh.cBar);
    r.corners = sh.envelope ? sh.envelope.corners.map(c => ({ label: c.label, occupants: c.occupants, litres: r3(c.litres), mass: r3(c.mass), cgX: r3(c.cgX), cgPct: r3(100 * c.cgPct) })) : null;
    r.seats = S.seats; r.seating = S.cabin.seating; r.seatsX = S.cabin.seatsX || null;
    // seat by seat, full fuel, as corner() builds
    const at = n => { const cs = C.genSpecAtFuel(S, S.fuel.litres); cs.cabin.pilots = 1; cs.cabin.pax = Math.max(0, n - 1); cs.cabin.occupied = null;
      const s2 = C.genShakedown(C.buildGen(cs), { slim: true }); return { m: s2.mass, x: s2.cgX }; };
    const st = []; let prev = at(1); st.push({ n: 1, aboardMass: r3(prev.m) });
    for (let n = 2; n <= Math.max(1, S.seats | 0); n++) { const c = at(n), dm = c.m - prev.m;
      st.push({ n, occKg: r3(dm), occX: dm > 0 ? r3((c.m * c.x - prev.m * prev.x) / dm) : null }); prev = c; }
    r.seatSteps = st;
  } catch (e) { r.err = String((e && e.stack) || e).slice(0, 400); }
  out.pc6.push(r);
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
