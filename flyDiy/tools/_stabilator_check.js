// GATE STABILATOR (1 Dec 2026, the user: "Can you do a quick study for adding stabilators? The Jodel D112 also uses
// such a device, that we don't model well. This would be another option as a stab type" - then "Build it here").
//
// THE OPTION. tail.ctl 'stabilator' (the garage: tail > cut > "all-moving tailplane", _cage_stab.js stAllMove) - the
// whole tailplane turns about a pivot near its quarter chord, through its own travel up and down (tail.stabUp /
// stabDn, degrees at full stick). 60_gen_spec GEN_STABILATOR / genStabilatorOf: its effectiveness on the ELEVATOR'S
// FOOTING (the solver's elevTau is the fleet's calibrated 0.50 per unit of linkage at a 40 % chord, not tau x travel):
// K = 0.50 / (tau(0.40) x 28 deg), elevTau = K x up, elevTauDn = K x down (30_solver reads the down one for de < 0).
// The pivot tube, bearings and mass balance: an ESTIMATE, billed on the stab's root.
//
// WHAT IT HOLDS
//   A  ABSENT IS THE ELEVATOR TO THE BIT: a validated build's def (params, nodes, masses) is the same JSON with
//      tail.ctl absent, null, 'elevator' or junk - and its params carry no elevTauDn
//   B  THE NORMALISER: travel clamped to GEN_STABILATOR's ranges, missing travel = the defaults, off = every key gone
//   C  MATCHED TRAVEL = THE DEFAULT ELEVATOR: a stabilator turning tau(0.40) x 28 deg both ways flies elevTau 0.50 -
//      the 40 % elevator's - and its pitch moment per unit of stick (the solver's probe, de +-0.1) is the elevator's
//      within 2 % (the hardware's few kilos move the CG; nothing else differs)
//   D  THE DOWN TRAVEL IS ITS OWN: a 16 / 4 stabilator's nose-up moment per stick is 4 x its nose-down one (+-3 %)
//   E  THE HARDWARE: the tail section bills GEN_STABILATOR.hwKg + hwKgM2 x Sh more (within 2 %: the section's own
//      per-kilo riders follow the mass)
//   F  THE JOIN STATES IT: cageJoinSpec with stAllMove 1 writes tail.ctl 'stabilator' and the travel; off, it writes
//      nulls (the merge takes a stale one off)
//   G  THE DRAWING (headless scene + the flown model's poser, GATE CLIP's): the whole panel is the surface (no fixed
//      stab skin, no elevator hinge hardware), turning about a pivot 18-32 % aft of its leading edge through its own
//      up travel; off, the elevator's declared hinge and its 28 deg, as before
//
//   node tools/_stabilator_check.js [--noscene]
'use strict';
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
process.chdir(ROOT);
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
const J = require('./_cage_join.js');
const NOSCENE = process.argv.includes('--noscene');
let fails = 0;
const row = (ok, id, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(9) + msg); if (!ok) fails++; };
const clone = o => JSON.parse(JSON.stringify(o));
const G = C.GEN_STABILATOR;
const build = sp => C.buildGen(clone(sp));
const cub = LB.loadValidated ? LB.loadValidated('cub').spec : LB.gameSpecFull(require(path.join(ROOT, 'builds/cub_2026-09-20_corrected.json'))).spec;
const withTail = (sp, t) => { const s = clone(sp); Object.assign(s.tail, t); for (const k in t) if (t[k] === undefined) delete s.tail[k]; return s; };
const defKey = d => JSON.stringify({ p: d.params, n: d.nodes.map(n => [n.m, n.p]), b: (d.beams || d.links || []).length });

// ---- A: absent is the elevator, to the bit ----
{
  const base = withTail(cub, { ctl: undefined, stabUp: undefined, stabDn: undefined });
  const d0 = build(base), k0 = defKey(d0);
  const alts = [['null', { ctl: null }], ["'elevator'", { ctl: 'elevator' }], ['junk', { ctl: 'flying', stabUp: 12 }]];
  const same = alts.map(([lab, t]) => [lab, defKey(build(withTail(base, t))) === k0]);
  row(same.every(s => s[1]) && d0.params.elevTauDn === undefined, 'A', 'the Cub with tail.ctl absent / ' + same.map(s => s[0] + (s[1] ? '' : ' (MOVED)')).join(' / ') +
      ': the same def to the byte; elevTau ' + d0.params.elevTau.toFixed(4) + ', no elevTauDn (' + (d0.params.elevTauDn === undefined ? 'none' : d0.params.elevTauDn) + ')');
}
// ---- B: the normaliser ----
{
  const n = t => build(withTail(cub, t)).spec.tail;
  const a = n({ ctl: 'stabilator', stabUp: 50, stabDn: 0 }), b = n({ ctl: 'stabilator' }), c = n({ ctl: null, stabUp: 15, stabDn: 3 });
  const ok = a.stabUp === G.upRange[1] && a.stabDn === G.dn && b.stabUp === G.up && b.stabDn === G.dn && !('ctl' in c) && !('stabUp' in c) && !('stabDn' in c);
  row(ok, 'B', 'up 50 -> ' + a.stabUp + ', down 0 -> ' + a.stabDn + ' (the default); none stated -> ' + b.stabUp + ' / ' + b.stabDn + '; off: ' + (('ctl' in c) || ('stabUp' in c) ? 'keys LEFT' : 'every key gone'));
}
// the solver's pitch moment per unit of stick, nose-up +, at 1.3 Vs-ish and a modest angle (the linear range)
function dM(sp, de) {
  const d = build(sp), sim = C.makeSim(d, null); sim.reset(0);
  const V = 30, a = 0.04, vel = [V * Math.cos(a), -V * Math.sin(a), 0];
  const probe = u => { sim.ctl.de = u; const r = sim.probe(vel); return r.pitchUp; };
  const m0 = probe(0), mu = probe(de), md = probe(-de); sim.ctl.de = 0;
  return { up: (mu - m0) / de, dn: (m0 - md) / de, d };
}
// ---- C: matched travel = the default elevator ----
{
  const base = clone(cub); base.controls = Object.assign({}, base.controls, { elevator: { chord: 0.40 } });
  const th = C.genTauAt ? null : null;
  const deg = 180 / Math.PI;
  const tau40 = 0.50 / (dM(withTail(base, { ctl: 'stabilator', stabUp: 10, stabDn: 10 }), 0.1).d.params.elevTau / (10 / deg)) ;   // tau(0.40) x 28deg-rad = 0.50 / K
  const match = tau40 * deg;            // degrees: K x match = 0.50
  const E = dM(base, 0.1), S = dM(withTail(base, { ctl: 'stabilator', stabUp: match, stabDn: match }), 0.1);
  const rel = Math.abs(S.up - E.up) / Math.abs(E.up);
  row(Math.abs(S.d.params.elevTau - 0.50) < 1e-9 && E.d.params.elevTau === 0.5 && rel < 0.02, 'C',
      'a stabilator at ' + match.toFixed(2) + ' deg each way flies elevTau ' + S.d.params.elevTau.toFixed(6) + ' (the 40 % elevator: ' + E.d.params.elevTau + '); pitch moment per stick ' +
      S.up.toFixed(1) + ' against ' + E.up.toFixed(1) + ' N m (' + (100 * rel).toFixed(2) + ' %)');
}
// ---- D: the down travel is its own ----
{
  const S = dM(withTail(cub, { ctl: 'stabilator', stabUp: 16, stabDn: 4 }), 0.1), r = S.up / S.dn;
  row(Math.abs(r / 4 - 1) < 0.03, 'D', 'a 16 / 4 stabilator: nose-up ' + S.up.toFixed(1) + ' and nose-down ' + S.dn.toFixed(1) + ' N m per unit of stick, ' + r.toFixed(3) + ' x (4 wanted)');
}
// ---- E: the hardware ----
{
  const d0 = build(cub), d1 = build(withTail(cub, { ctl: 'stabilator', stabUp: 14, stabDn: 4 }));
  const t0 = d0.parts.ledger.tail.mass, t1 = d1.parts.ledger.tail.mass, want = G.hwKg + G.hwKgM2 * d1.spec.tail.Sh;
  row(Math.abs(t1 - t0 - want) < 0.02 * want, 'E', 'the tail section ' + t0.toFixed(3) + ' -> ' + t1.toFixed(3) + ' kg: +' + (t1 - t0).toFixed(3) + ' (the pivot tube, bearings and balance: ' + want.toFixed(3) + ' on ' + d1.spec.tail.Sh.toFixed(2) + ' m2)');
}
// ---- F: the join states it ----
{
  const P = { stAllMove: 1, stabUp: 16, stabDn: 3 }, on = (J.cageJoinSpec(P, {}, {}).tail || {}), off = (J.cageJoinSpec({ stAllMove: 0 }, {}, {}).tail || {});
  row(on.ctl === 'stabilator' && on.stabUp === 16 && on.stabDn === 3 && off.ctl === null && off.stabUp === null && off.stabDn === null, 'F',
      'stAllMove 1: tail.ctl ' + on.ctl + ', ' + on.stabUp + ' up / ' + on.stabDn + ' down; off: ' + JSON.stringify({ ctl: off.ctl, stabUp: off.stabUp, stabDn: off.stabDn }));
}
// ---- G: the drawing ----
if (!NOSCENE) {
  const SH = require('./_scene_headless.js'), PH = require('./_pose_headless.js');
  const look = over => {
    const S = SH.sceneBuild(null, { over }), objects = PH.collect(S, SH.context().THREE), H = PH.poses(S, objects).hinges;
    const out = { errors: S.errors.length, fixed: objects.filter(o => /edStabSkin/.test(String(o.chain || '')) || /^edStabSkin/.test(o.name || '')).length,
                  hw: objects.filter(o => /edHinge_elev/.test(String(o.chain || ''))).length, s: {} };
    for (const s of ['elevR', 'elevL']) {
      const h = H[s]; if (!h) continue;
      let z0 = 1e9, z1 = -1e9;
      for (const o of objects) if (o.surf === s && !/edHinge_/.test(String(o.chain || ''))) for (let i = 0; i < o.nv; i++) { const z = o.base[3 * i + 2]; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      out.s[s] = { from: h.hingeFrom, k: h.k * 180 / Math.PI, at: (z1 - h.pivot[2]) / Math.max(1e-6, z1 - z0) };
    }
    return out;
  };
  const on = look({ stAllMove: 1, stabUp: 16, stabDn: 3 }), off = look({});
  const okOn = on.errors === 0 && on.fixed === 0 && on.hw === 0 && ['elevR', 'elevL'].every(s => on.s[s] && on.s[s].from === 'quarter' && Math.abs(on.s[s].k - 16) < 1e-6 && on.s[s].at > 0.18 && on.s[s].at < 0.32);
  const okOff = off.errors === 0 && off.fixed >= 2 && ['elevR', 'elevL'].every(s => off.s[s] && off.s[s].from === 'declared' && Math.abs(off.s[s].k - 28) < 1e-6);
  const f = o => ['elevR', 'elevL'].map(s => o.s[s] ? s + ' ' + o.s[s].from + ' ' + o.s[s].k.toFixed(1) + ' deg' + (o.s[s].from === 'quarter' ? ' at ' + (100 * o.s[s].at).toFixed(0) + ' % of the chord' : '') : s + ' NONE').join(', ');
  row(okOn, 'G', 'all-moving: ' + f(on) + '; fixed stab skins ' + on.fixed + ', elevator hinge hardware ' + on.hw + ', layer errors ' + on.errors);
  row(okOff, 'G', 'stab + elevator (as before): ' + f(off) + '; fixed stab skins ' + off.fixed);
} else console.log('--   G        (--noscene)');
console.log(fails ? 'GATE STABILATOR: FAIL (' + fails + ')' : 'GATE STABILATOR: PASS');
process.exit(fails ? 1 : 0);
