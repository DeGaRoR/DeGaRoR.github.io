#!/usr/bin/env node
// _spitfix_check.js - GATE SPITFIX (SPIT-FIX, the user 1 Dec 2026, building a Spitfire: "I need to get the wing further
// fore, but a limit does not let me ... The [propeller] is not straight from the engine shaft here, probably a gearbox.
// We have no option to offset the shaft up/down ... When I move the wheels only, not the whole suspension, the CG
// updates bizarrely sometimes"). Three rows, each held where it lives:
//   FORE    the wing's FIREWALL-REACH (GEN_WING_ENVELOPE.xLE[0], -2.5 m: a long-nosed fighter's root under its engine
//           bay): a leading edge drawn 2.4 m ahead of the firewall flies there, one 2.6 m ahead is held at the floor;
//           the nudge (placeDx) and the editor's fore / aft row reach it
//   SHAFT   the prop shaft's offset over the crank (engines[0].shaftDy, the cage's engShaftDy): absent = 0 = the bytes
//           before; on, the flange pair (the thrust nodes, the blades) rides it, the engine's own mass stays on the
//           crank, the hub (propClear, the thrust aid) and the wash's line move with it, a non-nose entry drops it;
//           the editor's row, its default, its parts-table home, the join writing it
//   WHEELS  the mains' floor is the FIREWALL-REACH too (was 0.50 m ahead): the flown axle is the drawn one, so the garage's
//           CG marker (drawn through the wheels' calibration) no longer slides with a wheel row past the floor; the CG
//           moves by the moving mass' share
//   BALLAST (SPIT-FIX-2) the loading corners (aid.range) carry the water ballast and the pod's freight as drawn: the
//           flown mass, genShakedown's envelope and the corners agree on a build with water tanks
//   node tools/_spitfix_check.js   -> "GATE SPITFIX: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m); return c; };
const clone = o => JSON.parse(JSON.stringify(o));
const f3 = v => (+v).toFixed(3);

console.log('FORE');
{
  const E = C.GEN_WING_ENVELOPE;
  ok(E && E.xLE[0] === -2.5 && E.big.xLE[0] === -2.5 && E.placeDx[0] === -2.5, 'the FIREWALL-REACH floor is -2.5 m (xLE, the big box, placeDx)');
  const xOf = x => C.resolveSpec({ wings: [{ xLE: x }] }).spec.wings[0].xLE;
  ok(Math.abs(xOf(-2.4) + 2.4) < 1e-12, 'a leading edge 2.4 m ahead of the firewall flies there (' + xOf(-2.4) + ')');
  ok(xOf(-2.6) === -2.5, 'one 2.6 m ahead is held at the floor (' + xOf(-2.6) + ')');
  ok(Math.abs(xOf(-1.6) + 1.6) < 1e-12, 'the Spitfire\'s 1.6 m ahead (the old floor\'s 1.2 held it) flies there');
  const src = fs.readFileSync(path.join(T, '_cage_wing.js'), 'utf8');
  ok(/\['wgDx',\s*'fore \/ aft',\s*-9\.0,\s*3\.0,/.test(src), 'the editor\'s fore / aft row reaches 3.0 m forward');
}

console.log('SHAFT');
{
  const S0 = clone(C.GEN_DEFAULT);
  ok(S0.engines[0].mount === 'nose', 'the stock build is a nose engine (the fixture)');
  const S1 = clone(S0); S1.engines[0].shaftDy = 0.15;
  const SZ = clone(S0); SZ.engines[0].shaftDy = 0;
  ok(!('shaftDy' in C.resolveSpec(clone(S0)).spec.engines[0]) && !('shaftDy' in C.resolveSpec(SZ).spec.engines[0]), 'absent and 0 resolve to no key');
  const d0 = C.buildGen(S0), dZ = C.buildGen(SZ), d1 = C.buildGen(S1);
  ok(JSON.stringify(d0.nodes) === JSON.stringify(dZ.nodes) && JSON.stringify(d0.beams) === JSON.stringify(dZ.beams), 'shaftDy 0 builds the absent build to the bit');
  const by = (d, t) => d.nodes.filter(n => n.tag && n.tag.indexOf(t) === 0);
  const e0 = by(d0, 'ENG'), e1 = by(d1, 'ENG');
  ok(e0.length === 2 && e1.length === 2 && e1.every((n, i) => Math.abs(n.p[1] - e0[i].p[1] - 0.15) < 1e-9 && n.p[0] === e0[i].p[0] && n.p[2] === e0[i].p[2]),
     'the flange pair (thrust nodes, blades) rides the shaft 0.15 m up (' + e0.map(n => f3(n.p[1])) + ' -> ' + e1.map(n => f3(n.p[1])) + ')');
  ok(d1.refs.engine.every(i => e1.includes(d1.nodes[i])), 'the thrust is applied on those nodes (refs.engine)');
  const c0 = by(d0, 'CGE'), c1 = by(d1, 'CGE');
  ok(c0.length === 1 && c1.length === 1 && c1[0].p[1] === c0[0].p[1] && c1[0].m === c0[0].m, 'the engine\'s own mass stays on the crank (CGE ' + (c1[0] ? f3(c1[0].p[1]) : '?') + ', ' + (c1[0] ? c1[0].m.toFixed(1) : '?') + ' kg)');
  const m = d => d.nodes.reduce((a, n) => a + n.m, 0), cx = d => d.nodes.reduce((a, n) => a + n.m * n.p[0], 0) / m(d);
  ok(Math.abs(m(d1) - m(d0)) < 1.0 && Math.abs(cx(d1) - cx(d0)) < 0.005, 'the CG does not move fore / aft (only the bearers\' length: ' + (m(d1) - m(d0)).toFixed(2) + ' kg, ' + ((cx(d1) - cx(d0)) * 1000).toFixed(1) + ' mm)');
  const h0 = C.genShakedown(d0), h1 = C.genShakedown(d1);
  ok(Math.abs(h1.propClear - h0.propClear - 0.15) < 1e-9, 'the disc\'s ground clearance rises with the hub (' + f3(h0.propClear) + ' -> ' + f3(h1.propClear) + ' m)');
  const A = o => (C.genDesignAids ? C.genDesignAids(o, C.genShakedown(o), {}) : null);
  const a0 = A(d0), a1 = A(d1);
  if (a0 && a0.thrust && a1 && a1.thrust)
    ok(Math.abs(a1.thrust[0].at[1] - a0.thrust[0].at[1] - 0.15) < 1e-9, 'the thrust aid\'s line stands on the shaft (' + f3(a0.thrust[0].at[1]) + ' -> ' + f3(a1.thrust[0].at[1]) + ')');
  else ok(false, 'the thrust aid answers (genDesignAids.thrust)');
  const SP = clone(S0); SP.engines[0].mount = 'pusher'; SP.engines[0].shaftDy = 0.15;
  ok(!('shaftDy' in C.resolveSpec(SP).spec.engines[0]), 'a pusher entry drops it (the single nose mount\'s row)');
  const SB = clone(S0); SB.engines[0].shaftDy = 0.9;
  ok(C.resolveSpec(SB).spec.engines[0].shaftDy === 0.4, 'held to 0.4 m');
  const eng = fs.readFileSync(path.join(T, '_cage_eng.js'), 'utf8'), parts = fs.readFileSync(path.join(T, '_cage_parts.js'), 'utf8');
  const join = fs.readFileSync(path.join(T, '_cage_join.js'), 'utf8'), mesh = fs.readFileSync(path.join(T, '_eng_mesh.js'), 'utf8');
  ok(/\['engShaftDy',\s*'prop shaft up \/ down \(gearbox\)',\s*-0\.4,\s*0\.4,/.test(eng) && /engTilt: 0, engShaftDy: 0,/.test(eng), 'the editor\'s row (-0.4..0.4 m) and its default 0');
  ok(/'engTilt', 'engShaftDy'/.test(parts), 'the row has its home in the parts table');
  ok(/shaftDy: Math\.max\(-0\.4, Math\.min\(0\.4, \+P\.engShaftDy\)\)/.test(join), 'the join writes engines[0].shaftDy');
  ok(/ng\.position\.set\(0, k \? 0 : SDY, nOff\)/.test(eng) && /pg\.position\.set\(0, k \? 0 : SDY,/.test(eng) && /lathe\(SO, Z,/.test(mesh),
     'the cone, the blades, the reduction case and the flange are drawn on it');
}

console.log('WHEELS');
{
  // The mains' floor was 0.50 m ahead of the firewall: the user's Spitfire mains drawn 1.02 m ahead flew at 0.50, behind
  // the Merlin's CG, and the garage - which draws the physics through the wheels' calibration (the drawn mains on the
  // frame's axles) - slid its CG marker by every step a wheel row took past the floor (s1AxZ 0.43: 0.43 m). The floor is
  // the FIREWALL-REACH now: the flown axle IS the drawn one, and moving it moves the CG by what the moving mass weighs.
  const gx = x => { const s = clone(C.GEN_DEFAULT); s.gear.x = x; return C.resolveSpec(s).spec.gear.x; };
  ok(gx(-1.017) === -1.017 && gx(-0.6) === -0.6, 'mains drawn 1.017 m ahead of the firewall fly there (was held at -0.50)');
  ok(gx(-2.6) === C.GEN_WING_ENVELOPE.xLE[0], 'past the FIREWALL-REACH they are held at it (' + gx(-2.6) + ')');
  const at = x => { const s = clone(C.GEN_DEFAULT); s.gear.x = x; return C.buildGen(s); };
  const dA = at(-1.0), dB = at(-1.43);
  const ax = d => d.nodes.filter(n => n.tag && /^AXLE[LR]?$/.test(n.tag.replace(/[0-9]+$/, '')));
  ok(ax(dA).length >= 2 && ax(dA).every(n => Math.abs(n.p[0] + 1.0) < 1e-9) && ax(dB).every(n => Math.abs(n.p[0] + 1.43) < 1e-9),
     'the frame\'s axles stand where the wheels are drawn (' + ax(dA).map(n => f3(n.p[0])) + ' / ' + ax(dB).map(n => f3(n.p[0])) + ')');
  const m = d => d.nodes.reduce((a, n) => a + n.m, 0), cx = d => d.nodes.reduce((a, n) => a + n.m * n.p[0], 0) / m(d);
  const mAx = ax(dA).reduce((a, n) => a + n.m, 0), want = -mAx * 0.43 / m(dA), got = cx(dB) - cx(dA);
  ok(isFinite(got) && got < 0 && Math.abs(got) < 0.05 && Math.abs(got) > 0.3 * Math.abs(want) && Math.abs(got) < 3 * Math.abs(want),
     'the wheels 0.43 m forward move the CG ' + (got * 1000).toFixed(1) + ' mm (the axles\' ' + mAx.toFixed(1) + ' kg x 0.43 m / ' + m(dA).toFixed(0) + ' kg = ' + (want * 1000).toFixed(1) + ' mm; the legs and braces lengthen with them) - centimetres, not a metre');
}

console.log('BALLAST');
{
  // SPIT-FIX-2: the loading corners (aid.range) carry the water ballast as drawn - they used to rebuild only the seats,
  // the fuel and the cargo, and the user's 760 kg of water left them (aid.range -0.58 m, 12 %; the flying aeroplane
  // -0.26 m, -5 %). Held against the nodes (what flies) and genShakedown's envelope (four rebuilds with the water aboard).
  const s = clone(C.GEN_DEFAULT);
  s.water = { vessels: [{ bay: 'cabin', capacity: 120, fill: 1, along: 1.6, lv: 0.4 }, { bay: 'wingRoot', capacity: 60, fill: 1 }] };
  const d = C.buildGen(s), sh = C.genShakedown(d), A = C.genDesignAids(d, sh, {});
  const L = d.parts.ledger, wk = L.water ? L.water.mass : 0;
  ok(wk > 170 && wk < 190 && L.water.payload, 'the water is billed as payload, capacity x fill (' + wk.toFixed(1) + ' kg)');
  const m = d.nodes.reduce((a, n) => a + n.m, 0), cx = d.nodes.reduce((a, n) => a + n.m * n.p[0], 0) / m;
  const d0 = C.buildGen(clone(C.GEN_DEFAULT)), m0 = d0.nodes.reduce((a, n) => a + n.m, 0);
  ok(m - m0 > wk, 'the flown mass carries it (' + m0.toFixed(0) + ' -> ' + m.toFixed(0) + ' kg: the water and its tanks)');
  const R = A.range, E = sh.envelope, cBar = sh.cBar;
  ok(!!(R && E && E.corners && R.corners && R.corners.length === E.corners.length), 'the aids\' corners and the shakedown\'s envelope both answer');
  if (R && E && E.corners) {
    const worst = Math.max(...E.corners.map((e, i) => Math.abs(e.cgX - R.corners[i].cgX) / cBar));
    ok(worst < 0.03, 'every corner within ' + (worst * 100).toFixed(1) + ' % of the chord of the envelope\'s (' + E.corners.map((e, i) => e.label + ' ' + f3(e.cgX) + '/' + f3(R.corners[i].cgX)).join(', ') + ')');
    const occ = Array.isArray(d.spec.cabin.occupied) ? d.spec.cabin.occupied.filter(Boolean).length : 1;
    const dr = R.corners.find(c => c.occupants === occ && c.fuel === 1) || R.corners[0];
    ok(Math.abs(dr.mass - m) < 0.03 * m, 'the drawn loading\'s corner (' + dr.label + ') weighs what flies (' + dr.mass.toFixed(0) + ' / ' + m.toFixed(0) + ' kg)');
    ok(R.aftX > cx - 0.05 && R.fwdX < cx + 0.05, 'the range brackets the flown CG ' + f3(cx) + ' (' + f3(R.fwdX) + ' .. ' + f3(R.aftX) + ')');
  }
}

console.log('  ' + (checks - fails) + ' of ' + checks + ' checks');
console.log('GATE SPITFIX: ' + (fails ? 'FAIL (' + fails + ' of ' + checks + ')' : 'PASS'));   // (run_gates reads ^GATE SPITFIX: PASS$ exactly)
process.exit(fails ? 1 : 0);
