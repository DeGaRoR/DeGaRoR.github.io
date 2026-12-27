#!/usr/bin/env node
// _engmix_check.js - GATE ENGMIX (ENGINE-MIX E4-1, * Engines · heat, 25 Dec 2026; flydiy-notes plans/ENGINE-MIX-STUDY.md):
// AN ENGINE OF ITS OWN TYPE. The user (25 Dec, via A0): "We don't need a different engine for each side, but we need
// different engines for front and back. The full flexible model also works." So the case that counts is the PUSH-PULL with
// its own rear engine; a wing pair stays one type. The spec's entry says `typeOwn: true` beside its own registry `type`
// (60_gen_spec genEngOwnKeep), the resolved spec carries S.engPlants[k] (null where it is entry 0's), the frame hangs that
// engine's installed mass at that engine's CG (61_gen_frame engMassOf / engCgOf) and bills its price, and its propeller is
// synthesised on ITS power (S.engProps[k]); and (E4-2) the solver flies each engine's own lapse, power, shaft speed, idle
// drag, torque and burn (params.engineN, 30_solver ENX). All of it behind GEN_RULES.engMix, OFF until the user has it.
//
//   OFF        GEN_RULES.engMix false (the shipped value): the push-pull with `typeOwn` on its rear entry and an O-540 there
//              resolves, builds, weighs and costs exactly as the same card without either - the flag dropped by the clamp
//   ON         the test case (A0, 25 Dec): the push-pull fixture with a BIGGER REAR ENGINE (O-540 behind the IO-360):
//              the rear entry keeps its type, S.engPlants [null, O-540]; the frame keeps its node count; the rear engine's CG
//              node carries exactly the dry + installation difference, at the O-540's own CG behind the flange; the members the
//              structure re-sizes for the heavier aeroplane are reported, not asserted (engmix-2: +11.5 kg); the cost moves by
//              at least the price difference, and THE PRICE ALONE (a probe row: the front engine's at +10000) moves it by
//              exactly 10000 with every node mass the same; the CG moves aft; the rear propeller is synthesised on the
//              O-540's power (its static thrust over the front one's)
//   FLIGHT     (E4-2) the solver is handed params.engineN [null, the O-540's facts] (nothing with the switch off): the pair
//              pulls more standing; a turbo Rotax 915 aft keeps more of the standing thrust at 3000 m than two IO-360s, the
//              O-540 aft lapses as the IO-360 does; full throttle burns the IO-360's sheet plus the O-540's (to 1e-6 of the
//              ratio); the engines' rpm and thrust are reported
//   NO-OPS     on, and still entry 0's engine: `typeOwn` naming entry 0's own type; `typeOwn` on entry 0; a pack (EMRAX) on a
//              petrol aeroplane (a mixed set is a hybrid, its own item); an unknown key (60_gen_spec drops the flag before it makes the key an A-65) - each reads as the plain card
//   PAIR       on: the trimotor's port nacelle given its own type takes its starboard partner with it (a pair is one type),
//              and the nose stays its own
//   NEG        the OFF row's comparison catches a clamp that keeps the flag: the same comparison with the switch forced on
//              reports a difference (so OFF is not passing for want of looking)
//   REPORT     the push-pull, plain and with the O-540: empty mass, CG x, each engine's flange (x, y = the thrust line),
//              each propeller's D and static thrust
//
//   node tools/_engmix_check.js      (two fixtures through the load door, cached after the first run)
'use strict';
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m); };
const r3 = v => (v == null || !isFinite(v)) ? String(v) : String(Math.round(v * 1000) / 1000);
const R = C.GEN_RULES, was = R.engMix;
const PP = 'tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json';
const TRI = 'tools/fixtures/test_copies/build_v10_engcfg_trimotor_2026-10-22.json';
const BIG = 'o540_hartzell', PACK = 'emrax268_carbon';
const clone = o => JSON.parse(JSON.stringify(o));
const pp = LB.loadBuild(PP).spec, tri = LB.loadBuild(TRI).spec;

// one card through the core: the resolved spec, the built aeroplane, its mass, CG, cost and node masses
function run(spec, on) {
  R.engMix = !!on;
  try {
    const S = C.resolveSpec(clone(spec)).spec, def = C.buildGen(clone(spec));
    const m = def.nodes.reduce((a, n) => a + (n.m || 0), 0);
    const cgx = def.nodes.reduce((a, n) => a + (n.m || 0) * n.p[0], 0) / m;
    const L = (def.parts && def.parts.ledger) || {};
    const cost = Object.keys(L).reduce((a, k) => a + (L[k].cost || 0), 0);
    return { S, def, m, cgx, cost, js: JSON.stringify(S), pj: JSON.stringify(def.params), nm: def.nodes.map(n => n.m || 0) };
  } finally { R.engMix = was; }
}
const withOwn = (spec, k, type) => { const s = clone(spec); s.engines[k].type = type; s.engines[k].typeOwn = true; return s; };
const same = (a, b) => a.js === b.js && a.pj === b.pj && a.m === b.m && a.cost === b.cost && a.nm.length === b.nm.length && a.nm.every((v, i) => v === b.nm[i]);

ok(pp.engines && pp.engines.length === 2 && pp.engines[0].mount === 'nose' && pp.engines[1].mount === 'pusher' && pp.engines[0].type === pp.engines[1].type,
   'the fixture: a push-pull, nose + pusher, one type (' + (pp.engines || []).map(e => e.mount + ' ' + e.type).join(', ') + ')');
ok(R.engMix === false, 'GEN_RULES.engMix ships OFF (' + R.engMix + ')');

console.log('OFF (the shipped switch: the flag is dropped, the card is the plain card)');
const plain = run(pp, false), offOwn = run(withOwn(pp, 1, BIG), false);
ok(same(plain, offOwn) && !plain.S.engPlants && plain.S.engines[1].typeOwn === undefined && offOwn.S.engines[1].type === pp.engines[0].type,
   'the push-pull with typeOwn + ' + BIG + ' on its rear entry: resolved spec, ' + plain.nm.length + ' node masses, ' + r3(plain.m) + ' kg and the cost identical to the plain card; no S.engPlants');

console.log('ON (the test case: a bigger rear engine)');
const on = run(withOwn(pp, 1, BIG), true), plainOn = run(pp, true);
ok(same(plain, plainOn), 'the plain card with the switch on is the plain card, to the bit (no flag, no change)');
{
  const S = on.S, E0 = C.POWERPLANTS[pp.engines[0].type].engine, E1 = C.POWERPLANTS[BIG].engine, K = R.engInstallK || {};
  ok(S.engines[1].type === BIG && S.engines[1].typeOwn === true && S.engines[0].type === pp.engines[0].type,
     'the rear entry keeps ' + BIG + ' (typeOwn), the nose its ' + S.engines[0].type);
  ok(Array.isArray(S.engPlants) && S.engPlants[0] === null && S.engPlants[1] && S.engPlants[1].type === BIG,
     'S.engPlants = [null, ' + BIG + ']');
  const dEng = (E1.mass - E0.mass) * (1 + (K.four || 0));
  const dProp = (S.engProps && S.engProps[1] ? S.engProps[1].mass : S.prop.mass) - S.prop.mass;
  ok(on.nm.length === plain.nm.length, 'the frame keeps its ' + plain.nm.length + ' nodes');
  // (the engine's own mass lands round its flange; anything the structure re-sizes for a heavier aeroplane elsewhere is
  // the structure's own answer, reported and not asserted)
  const xr = S.engines[1].x, moved = [];
  on.nm.forEach((v, i) => { if (Math.abs(v - plain.nm[i]) > 1e-9) moved.push(i); });
  // THE ENGINE'S OWN LUMP: the rear engine's CG node (61_gen_frame hangEngine's 'CGE', its members massless) carries
  // exactly its installed mass; the frame's members re-sized for the heavier aeroplane are the structure's own answer
  // (engmix-2, 26 Dec: +11.5 kg of members, 5.2 kg of them round the pusher's mount), reported and not asserted
  const cge = on.def.nodes.map((n, i) => i).filter(i => /^CGE/.test(on.def.nodes[i].tag || '') && Math.abs(on.def.nodes[i].p[0] - xr) <= 1.2);
  const dC = cge.reduce((a, i) => a + on.nm[i] - plain.nm[i], 0);
  ok(cge.length === 1 && Math.abs(dC - dEng) < 1e-6,
     'the rear engine\'s CG node (' + cge.length + ' within 1.2 m of its flange at x ' + r3(xr) + ') carries the dry + installation difference: ' + r3(dC) + ' kg against ' + r3(dEng) + ' kg');
  const cgeP = cge.length === 1 ? cge[0] : -1;
  ok(cgeP >= 0 && on.def.nodes[cgeP].p[0] !== plain.def.nodes[cgeP].p[0] || S.engPlants[1].cgAft === plain.S.engCgAft,
     'it hangs at the O-540\'s own CG behind the flange (x ' + r3(cgeP >= 0 ? plain.def.nodes[cgeP].p[0] : NaN) + ' -> ' + r3(cgeP >= 0 ? on.def.nodes[cgeP].p[0] : NaN) +
     '; cgAft ' + r3(plain.S.engCgAft) + ' -> ' + r3(S.engPlants[1].cgAft) + ' m)');
  const dAll = on.nm.reduce((a, v, i) => a + v - plain.nm[i], 0);
  console.log('  note   the structure\'s answer to ' + r3(dEng + dProp) + ' kg more engine: ' + r3(dAll - dEng - dProp) + ' kg of members over ' + (moved.length - cge.length) +
              ' nodes; total ' + r3(plain.m) + ' -> ' + r3(on.m) + ' kg');
  const dPrice = (C.POWERPLANTS[BIG].price || 0) - (C.POWERPLANTS[pp.engines[0].type].price || 0);
  const dPropC = S.engProps && S.engProps[1] ? (S.engProps[1].price || 0) - (S.prop.price || 0) : 0;
  ok(on.cost - plain.cost >= dPrice + dPropC - 1e-6,
     'the cost moves by at least the engines\' price difference ' + r3(dPrice) + ' and the propeller\'s ' + r3(dPropC) + ': ' + r3(plain.cost) + ' -> ' + r3(on.cost) +
     ' (the members\' ' + r3(on.cost - plain.cost - dPrice - dPropC) + ')');
  // THE PRICE ALONE: a probe row, the front engine's own row under another key at +10000 (the same mass, power and
  // everything else), as the rear engine - the frame does not move a gram and the cost moves by exactly 10000
  C.POWERPLANTS.engmix_probe = Object.assign({}, C.POWERPLANTS[pp.engines[0].type], { price: (C.POWERPLANTS[pp.engines[0].type].price || 0) + 10000 });
  try {
    const pr = run(withOwn(pp, 1, 'engmix_probe'), true);
    ok(pr.S.engPlants && pr.S.engPlants[1] && pr.nm.every((v, i) => v === plain.nm[i]) && Math.abs(pr.cost - plain.cost - 10000) < 1e-6,
       'the price alone (the front engine\'s row at +10000 as the rear one): every node mass the same, the cost +' + r3(pr.cost - plain.cost));
  } finally { delete C.POWERPLANTS.engmix_probe; }
  ok(on.cgx > plain.cgx, 'the CG moves aft: x ' + r3(plain.cgx) + ' -> ' + r3(on.cgx) + ' m');
  const q1 = S.engProps && S.engProps[1];
  ok(q1 && Math.abs(q1.powerW - E1.powerW * C.genAgingOf(S).powerK) < 1e-6 && q1.Tstatic > S.prop.Tstatic,
     'the rear propeller is synthesised on the ' + BIG + '\'s ' + r3(E1.powerW / 1000) + ' kW: static ' + r3(q1 && q1.Tstatic) + ' N against the front\'s ' + r3(S.prop.Tstatic) + ' N');
}

console.log('FLIGHT (E4-2: each engine flies its own law - 30_solver ENX beside PRX)');
{
  ok(!plain.def.params.engineN && !offOwn.def.params.engineN && plain.pj === offOwn.pj, 'OFF: the solver is handed nothing new (no params.engineN; the params identical)');
  const N = on.def.params.engineN;
  ok(Array.isArray(N) && N[0] === null && N[1] && N[1].name === C.POWERPLANTS[BIG].engine.name && N[1].powerW === C.POWERPLANTS[BIG].engine.powerW * C.genAgingOf(on.S).powerK,
     'params.engineN = [null, the ' + BIG + '\'s facts] (' + (N && N[1] ? N[1].name + ', ' + r3(N[1].powerW / 1000) + ' kW' : '-') + ')');
  const sP = C.makeSim(plain.def, null), sO = C.makeSim(on.def, null);
  const t0P = sP.thrustAt(0, 0, 0), t0O = sO.thrustAt(0, 0, 0);
  ok(t0O > t0P, 'standing at sea level the O-540 aft pulls more: ' + r3(t0P) + ' -> ' + r3(t0O) + ' N');
  // THE LAPSE: a turbocharged Rotax 915 behind the IO-360 keeps its power to 4600 m - the pair keeps more of its standing
  // thrust at 3000 m than two IO-360s; the O-540 aft lapses as the IO-360 does (both breathe the air)
  const tb = run(withOwn(pp, 1, 'rotax915_carbon'), true), sT = C.makeSim(tb.def, null);
  const rP = sP.thrustAt(0, 0, 3000) / t0P, rT = sT.thrustAt(0, 0, 3000) / sT.thrustAt(0, 0, 0), rO = sO.thrustAt(0, 0, 3000) / t0O;
  ok(tb.S.engines[1].type === 'rotax915_carbon' && rT > rP + 0.02, 'at 3000 m a turbo 915 aft keeps ' + r3(rT) + ' of the standing thrust against two IO-360s\' ' + r3(rP));
  ok(Math.abs(rO - rP) < 0.02, 'the O-540 aft lapses as the IO-360 does (both breathe the air): ' + r3(rO) + ' against ' + r3(rP));
  // THE BURN: each engine its own sheet - at full throttle the pair burns the IO-360's plus the O-540's
  const burnOf = sim => { sim.ctl.thr = 1; for (let i = 0; i < 30; i++) sim.step(1 / 60); return sim.fuel.burnKgH; };
  const bP = burnOf(C.makeSim(plain.def, null)), bO = burnOf(C.makeSim(on.def, null));
  const b360 = C.genEngineThermo(C.POWERPLANTS[pp.engines[0].type].engine).burnKgH, b540 = C.genEngineThermo(N[1]).burnKgH;
  ok(bP > 0 && Math.abs(bO / bP - (b360 + b540) / (2 * b360)) < 1e-6,
     'full throttle burns the IO-360\'s ' + r3(b360) + ' plus the O-540\'s ' + r3(b540) + ' kg/h at the sheet: ' + r3(bP) + ' -> ' + r3(bO) + ' kg/h (ratio ' + r3(bO / bP) + ')');
  const sR = C.makeSim(on.def, null); sR.ctl.thr = 1; for (let i = 0; i < 30; i++) sR.step(1 / 60);
  console.log('  note   full throttle, standing: engine rpm ' + r3(sR.out.rpmEng[0]) + ' (IO-360) and ' + r3(sR.out.rpmEng[1]) + ' (O-540); thrust ' + (sR.out.thrustPer || []).map(r3).join(' / ') + ' N');
}

console.log('NO-OPS (on, and still entry 0\'s engine)');
{
  const cases = [
    ['typeOwn naming entry 0\'s own type', withOwn(pp, 1, pp.engines[0].type)],
    ['typeOwn on entry 0', (() => { const s = clone(pp); s.engines[0].typeOwn = true; return s; })()],
    ['a pack (' + PACK + ') behind a petrol nose', withOwn(pp, 1, PACK)],
    ['an unknown key', withOwn(pp, 1, 'no_such_engine')],
  ];
  for (const [what, s] of cases) {
    const r = run(s, true);
    ok(same(plain, r) && !r.S.engPlants, what + ': the plain card, to the bit');
  }
}

console.log('PAIR (a wing pair is one type)');
{
  ok(tri.engines && tri.engines.length === 3 && tri.engines[1].mount === 'wing' && tri.engines[2].mount === 'wing',
     'the fixture: the trimotor, nose + a wing pair');
  const s = withOwn(tri, 1, BIG), r = run(s, true).S;
  ok(r.engines[1].type === BIG && r.engines[2].type === BIG && r.engines[2].typeOwn === true && r.engines[0].type === tri.engines[0].type,
     'the port nacelle given ' + BIG + ' takes its partner with it: ' + r.engines.map(e => e.type + (e.typeOwn ? '*' : '')).join(', '));
  const s2 = withOwn(tri, 2, BIG), r2 = run(s2, true).S;
  ok(r2.engines[1].type === r2.engines[2].type, 'the starboard nacelle alone given its own type follows its port side: ' + r2.engines.map(e => e.type + (e.typeOwn ? '*' : '')).join(', '));
}

console.log('NEG (the OFF comparison is looking)');
{
  const forced = run(withOwn(pp, 1, BIG), true);
  ok(!same(plain, forced), 'the same comparison with a clamp that keeps the flag (the switch forced on) reports a difference: ' + r3(plain.m) + ' against ' + r3(forced.m) + ' kg');
}

console.log('REPORT (the push-pull, plain and with the O-540 behind)');
for (const [lab, r] of [['plain', plain], ['O-540 aft', on]]) {
  const S = r.S;
  console.log('  ' + lab.padEnd(10) + ' mass ' + r3(r.m) + ' kg  CG x ' + r3(r.cgx) + ' m  cost ' + r3(r.cost));
  S.engines.forEach((e, k) => {
    const q = S.engProps && S.engProps[k] ? S.engProps[k] : S.prop;
    console.log('             engine ' + (k + 1) + ' ' + (e.mount || 'nose').padEnd(6) + ' ' + e.type.padEnd(16) + ' flange x ' + r3(e.x) + ' thrust line y ' + r3(e.y) +
                '  prop D ' + r3(q.D) + ' m, static ' + r3(q.Tstatic) + ' N');
  });
}

console.log(fails ? 'ENGMIX: FAIL (' + fails + ')' : 'ENGMIX: PASS');
process.exit(fails ? 1 : 0);
