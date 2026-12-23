// usage (from a worktree's flyDiy/): node cgtab.js <out.json> [fractions, default 1,0.75,0.5,0.25,0]
// The PC-6 skis test copy (tools/fixtures/test_copies/pc6_skis.json) through the game's load door
// (tools/_load_build.js loadBuild, FLYDIY_JOIN_NOCACHE=1), resolved (buildGen), then re-fed at each fuel level with the
// game's own door genSpecAtFuel(S, litres) (64_gen_build.js: every vessel scaled, its design capacity kept) and read off
// genShakedown(buildGen(cs)): mass, cgX, cBar, xLEmac; % MAC = (cgX - xLEmac) / cBar, as genShakedown's envelope.cgPct
// and the garage's readout (app.js "% of the wing chord") compute it. The tank's x comes from the full and empty sheets:
// (m100*cg100 - m0*cg0) / (m100 - m0). Geometry: wings[0] xLE, chord, taper, sweep; the MAC's true LE = xAC - cBar/4.
'use strict';
process.env.FLYDIY_JOIN_NOCACHE = '1';
const fs = require('fs'), path = require('path'), ROOT = process.cwd();
const C = require(path.join(ROOT, 'tools/flight_core.js'));
const LB = require(path.join(ROOT, 'tools/_load_build.js'));
const cl = o => JSON.parse(JSON.stringify(o));
const FR = (process.argv[3] || '1,0.75,0.5,0.25,0').split(',').map(Number);
const r3 = x => x == null || !isFinite(x) ? null : +(+x).toFixed(3);
const L = LB.loadBuild('tools/fixtures/test_copies/pc6_skis.json');
const def0 = C.buildGen(cl(L.spec)), S = def0.spec;
const w0 = (S.wings && S.wings[0]) || S.wing || {};
const ves = ((S.energy || {}).vessels || []).filter(v => v && +v.capacity > 0).map(v => ({ bay: v.bay, capacity: r3(+v.capacity), along: v.along == null ? null : r3(v.along), keys: Object.keys(v).join(' ') }));
const full = (S.fuel && +S.fuel.litres) || 0;
const out = { loadErrors: (L.errors || []).slice(0, 3).map(String), fuelSpec: S.fuel, vessels: ves,
  wing0: { xLE: r3(w0.xLE), chord: r3(w0.chord), taper: r3(w0.taper), sweep: r3(w0.sweep), span: r3(w0.span), sweepEff: r3(w0.sweepEff) },
  seats: S.seats, occupantsDrawn: S.occupants, cabin: S.cabin ? { pilots: S.cabin.pilots, pax: S.cabin.pax } : null, levels: [] };
for (const f of FR) {
  const Lt = full * f, cs = C.genSpecAtFuel(S, Lt), def = C.buildGen(cs), sh = C.genShakedown(def);
  const sim = C.makeSim(def, C.makeWorld()); sim.reset(0);
  out.levels.push({ frac: f, litres: r3(Lt), fuelKg: sim.fuel ? r3(sim.fuel.kg) : 0, mass: r3(sh.mass), cgX: r3(sh.cgX),
    cBar: r3(sh.cBar), xLEmac: r3(sh.xLEmac), xAC: r3(def.gen && def.gen.planes && def.gen.planes[0] ? def.gen.planes[0].xAC : null), cgPct: r3(100 * (sh.cgX - sh.xLEmac) / sh.cBar),
    envCgPct: sh.envelope && sh.envelope.cgPct != null ? r3(100 * sh.envelope.cgPct) : null, cgEmptyX: r3(sh.cgEmptyX),
    corners: f === 1 && sh.envelope ? sh.envelope.corners.map(c => ({ label: c.label, litres: r3(c.litres), mass: r3(c.mass), cgPct: r3(100 * c.cgPct) })) : undefined });
}
const a = out.levels.find(l => l.frac === 1), b = out.levels.find(l => l.frac === 0);
if (a && b && a.mass > b.mass) out.tankX = r3((a.mass * a.cgX - b.mass * b.cgX) / (a.mass - b.mass));
const g0 = def0.gen || {}, g = Object.assign({}, g0, { xAC: g0.planes && g0.planes[0] ? g0.planes[0].xAC : null });
out.mac = { cBar: r3(g.cBar), xAC: r3(g.xAC), xLEmacGame: r3(g.xLEmac), xLEmacTrue: g.xAC != null ? r3(g.xAC - 0.25 * g.cBar) : null,
            trueLEaftOfRootLE: g.xAC != null ? r3(g.xAC - 0.25 * g.cBar - w0.xLE) : null };
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
