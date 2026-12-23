// usage (from a worktree's flyDiy/): node ledger.js <out.json>
// def.parts.ledger of the two PC-6 candidate cards through the load door (LB.loadBuild, FLYDIY_JOIN_NOCACHE=1), built with
// globalThis.GEN_MASS_TRACE = 1 (61_gen_frame.js:728: each row keeps nodeM [[node, dm], ...]); outfitKg; the engine,
// battery and vessel records; genShakedown's empty / cgEmptyX / cBar / xLEmac. Records only: nothing is changed.
'use strict';
process.env.FLYDIY_JOIN_NOCACHE = '1'; globalThis.GEN_MASS_TRACE = 1;
const fs = require('fs'), path = require('path'), ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const cl = o => JSON.parse(JSON.stringify(o)), r4 = x => x == null || !isFinite(x) ? null : +(+x).toFixed(4);
const out = [];
for (const file of ['builds/candidates/pc6_drafting_2026-11-11.json', 'builds/candidates/pc6_floats_2026-11-13.json']) {
  const L = LB.loadBuild(file), def = C.buildGen(cl(L.spec)), S = def.spec, sh = C.genShakedown(def), P = def.parts || {};
  const X = i => def.nodes[i].p[0];
  const led = Object.entries(P.ledger || {}).map(([k, e]) => ({ key: k, mass: r4(e.mass), payload: !!e.payload, mx: r4(e.mx),
    x: e.mass ? r4(e.mx / e.mass) : null, cost: r4(e.cost),
    nodeM: (e.nodeM || []).map(([i, dm]) => [i, def.nodes[i].tag || null, r4(dm), r4(X(i))]) }));
  const E0 = (S.engines && S.engines[0]) || {};
  out.push({ file, empty: r4(sh.empty), cgEmptyX: r4(sh.cgEmptyX), cBar: r4(sh.cBar), xLEmac: r4(sh.xLEmac), mass: r4(sh.mass), cgX: r4(sh.cgX),
    nodeSum: r4(def.nodes.reduce((a, n) => a + (n.m || 0), 0)), ledgerSum: r4(led.reduce((a, r) => a + r.mass, 0)),
    occupants: S.occupants, crew: S.crew, pax: S.pax, occupied: S.occupied || null, seatsX: S.cab && S.cab.seatsX, seatsKg: S.cab && S.cab.seatsKg || null,
    outfit: S.outfit || null, outfitKg: P.outfitKg || null, battAt: P.battAt || null,
    engine: { type: E0.type, x: E0.x, keys: Object.keys(E0) }, pplant: S.pplant ? { engine: S.pplant.engine, prop: S.pplant.prop } : null,
    systems: S.systems || null, energy: S.energy ? { kind: S.energy.kind, vessels: (S.energy.vessels || []).map(v => ({ bay: v.bay, cap: v.capacity, designCap: v.designCap, along: v.along, res: v._res || null })) } : null,
    engInstallM: r4(S.engInstallM), propMass: r4(S.prop && S.prop.mass), engX: r4(S.engX), engCgAft: r4(S.engCgAft),
    sysElec: (() => { try { return (C.genSystemsResolve(S).rows || []).filter(r => r.group === 'elec').map(r => ({ key: r.key, kg: r4(r.kg) })); } catch (e) { return String(e).slice(0, 120); } })(),
    gearKg: P.gearKg || null, rings: (P.ST || []).map(s => r4(s.x)), seating: S.seating, baggage: S.baggage, cargoKg: S.cargoKg,
    ledger: led });
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
for (const o of out) { console.log(o.file, 'empty', o.empty, 'cgEmptyX', o.cgEmptyX, 'mass', o.mass, 'nodeSum', o.nodeSum, 'ledgerSum', o.ledgerSum);
  for (const r of o.ledger.slice().sort((a, b) => b.mass - a.mass)) console.log('  ', r.key.padEnd(10), String(r.mass).padStart(10), r.payload ? 'PAY' : '   ', 'x', r.x, 'nodes', r.nodeM.length); }
