#!/usr/bin/env node
// GATE ENGUNITS (ENGUNITS E0, CONFIG-GENERIC-STUDY v3 section 1) - THE ENGINE UNITS ARE A LIST, AND NOTHING MOVED.
//
// The user, 15 Dec: the engines become "a properly managed dynamic number", a list of units, each mounted at one of
// their kinds (nose, back, pylon on the fuselage, pylon on the wing, wing, fin; a pylon on two legs is the double
// pylon) - and "the cub, Jodel, Cessna, etc. and all the other official planes should keep working. No long tests,
// just good design." E0 gives the editor the list's SHAPE: _cage_parts.js engUnitsOf DERIVES the units from engMount
// (P.engUnits is never written in E0), the cowl layer's engineFaces runs through them, the engine layer counts the
// engines from them, and the tree shows one part per unit, named by its kind.
//
//   node tools/_engunits_check.js [--verbose] [--no-ab] [--jobs=N] [--base=<git ref>]  -> "GATE ENGUNITS: PASS|FAIL"
//
//   THE FORM SINCE 20 DEC (the user: "Engines should just be called 1 and 2 and 3, etc, and their mounting point chosen
//   there"): one entry per engine, its cowl and its propeller its children, "identical to Engine 1" until it is switched off
//   1 THE MAPPING: engMount 0-8 and their row variants give the expected mounting points, and the expected engines
//   2 THE COUNT: the engines the list stands for = the old table's, except the two it had wrong (the tandem 2, the
//     fin 1); the lost-engine reason reads the unit's mount (the tandem's pylon, the fin)
//   3 THE TREE: the Powerplant holds the engines and the presets, Engine n its Cowl n and Propeller n; a further engine's
//     parts come after Engine 1's, claim no row, and go when the engine does
//   3b THE PANEL FOLLOWS: a changed engine list redraws the selection (never under a slider in hand); a lost engine's goes to Engine 1
//   4d PROPELLER n (21 Dec): its own rows (eu<n>_propOwn), saved, listed, switched back; the join hands what differs to the
//     spec, the core flies each disc (params.props), and a propeller alike or not its own builds bit for bit as before
//   4 NEVER WRITTEN: no code writes a cage's engUnits (a static scan), and no card's spec carries one
//   6 (E2) THE FREE LIST: Add / Remove / one on each side / one behind / a kind changed, spaced clear, saved and loaded, dropped whole when a
//     tile is picked; the core flies any mounts in any number, and every list without units as before
//   5 THE OFFICIAL CARDS, A/B (the user's condition, ~1-3 min): every official plane (builds/lists/official_planes.json)
//     and a set of engine layouts on the Cessna floats (every engMount and its variants) through THE GAME'S LOAD CHAIN
//     (_load_build.js) with this tree's layers, against the same with the layers the units changed (_cage_cowl.js,
//     _cage_eng.js, _cage_parts.js, and since E1 _cage_gen.js and _cowl_gen.js) read at the BASE (master before E0,
//     c1d0e0def; --base= to move it, with a written reason, when a later change to those files lands): the spec the game flies is byte-identical, every card. The errors
//     may differ only by the two reasons E0 fixed. --no-ab skips it (a dev loop; the battery never passes it).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..'), REPO = path.join(ROOT, '..');
const VERBOSE = process.argv.includes('--verbose'), NO_AB = process.argv.includes('--no-ab');
const BASE = (process.argv.find(a => a.startsWith('--base=')) || '--base=c1d0e0def').slice(7);
// (E1 added the last two: it changed the sheet's spec door and the cowl's generator as well. The join and the core are not
// read through the override: their A/B is two whole trees, ENGUNITS E1 in HANDOVER.md)
const E0_LAYERS = ['_cage_cowl.js', '_cage_eng.js', '_eng_mesh.js', '_cage_parts.js', '_cage_gen.js', '_cowl_gen.js'];
// (WS-482's angled-leg rows at their default: the A/B strip below; agSusp has no per-station copy on the gear page)
const WS482_AG = { agIn: 0.4, agOut: 0.45, agBend: 90, agTilt: 0, agSusp: 0 };
// (WS-610a's strut-foot station at its default, 58942f5c1 via planes-strutfoot-1: the same strip, one key, no per-station copy)
const WS610A_DEF = { wgStrutSta: 0.5 };
// (the two strips as ONE function, used by the worker and by the NEG rows in 5: a key goes only while it holds its default)
const stripDefaults = sp => { if (!sp) return sp;
  for (const k in WS482_AG) for (const p of ['', 's1_', 's2_']) if (sp[p + k] === WS482_AG[k]) delete sp[p + k];
  for (const k in WS610A_DEF) if (sp[k] === WS610A_DEF[k]) delete sp[k];
  return sp; };
// WS-518 (A0's ruling 25 Dec, via * A0 REDS): #124 Dart 40 is scoop 2's demo plane (c47b43359, 22 Dec: a mirrored pair of
// the scoop turned to the flanks), a row the base's layers cannot draw. It stays in check 5's count by an EXACT rule:
//  (1) its scoop-2 rows off (cw_scoop2On 0), this tree's spec is byte-identical to the base's of the same card;
//  (2) scoop 2 on moves only the fields below (the switch itself, the scoop's mouths and their count);
//  (3) with scoop 2 on, those fields hold the card's own values at today's rows.
const WS518 = { file: 'builds/player/blue_plane_4_2026-12-20.json', commit: 'c47b43359',
  moves: ['cage.cw_scoop2On', 'cooling.scoop', 'cooling.scoopAlt', 'cooling.scoopN'],
  pin: { scoop: 0.26399, scoopAlt: 0.26131, scoopN: 3 } };
// (the spec fields that differ between two specs, by path)
const specDiff = (a, b, p = '', out = []) => {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) specDiff(a[k], b[k], p ? p + '.' + k : k, out);
  } else out.push(p);
  return out;
};
const ws518Moves = (on, off) => { const d = specDiff(on, off); return { d, ok: d.includes('cooling.scoop') && d.every(f => WS518.moves.includes(f)) }; };
const ws518Pin = on => { const c = (on && on.cooling) || {}; return Object.keys(WS518.pin).every(k => c[k] === WS518.pin[k]); };
// --worker: one card through the load chain (stdin {raw|file, ov}), its spec hash and errors on stdout - the A/B's pool
if (process.argv.includes('--worker')) {
  const job = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (job.ov) process.env.FLYDIY_LAYER_OVERRIDE = job.ov; else delete process.env.FLYDIY_LAYER_OVERRIDE;
  let out;
  try {
    const r = require(path.join(T, '_load_build.js')).gameSpecFull(job.raw || JSON.parse(fs.readFileSync(path.join(ROOT, job.file), 'utf8')));
    // WS-482 STRIP (25 Dec, * Livery for * A0 REDS): the angled leg's rows (2d5e65238, mains leg 5) are ABSENT at their
    // default on this tree (_cage_gen.js drops them); the BASE's layers predate that table entry, so the current gear page's
    // defaults leaked into its cage. They are taken off BOTH sides, and only while they hold that default - a moved value
    // still shows. The BASE stays c1d0e0def: a new base would re-zero every other layer difference since then.
    const sp = r.spec && r.spec.cage;
    stripDefaults(sp);
    // WS-610a STRIP (25 Dec, brutus-3): the lift strut foot's station (58942f5c1) joined the same default-strip table, so its
    // default leaks from the base's layers the same way - off both sides, only while it holds that default
    // HEAT-NET ADVISORY (the user 23 Dec: "advisory only for now"): the keys this tree's cowl measures for the advisory air
    // model alone (ring, band, gill plate) cannot come out of the BASE's cowl layer, which has no such measure - they leave
    // both sides through the core's own genHeatAdviceOff, the function the certificate store's key drops them with (a no-op
    // once GEN_RULES.heatNet decides: then they are the certificate's and count here). The list is pinned in 5 below.
    const C = require(path.join(T, 'flight_core.js'));
    const spec = r.spec && r.spec.cooling && typeof C.genHeatAdviceOff === 'function'
      ? Object.assign({}, r.spec, { cooling: C.genHeatAdviceOff(r.spec.cooling) }) : r.spec;
    const H = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex'), bare = JSON.parse(JSON.stringify(spec));
    for (const e of bare.engines || []) delete e.mountX;                    // (h2: the spec but for E1m's one key)
    out = { h: H(spec), h2: H(bare), errors: r.errors || [],
            carried: !!(r.spec && r.spec.cage && r.spec.cage.engUnits != null), ...(job.spec ? { spec } : {}) };
  } catch (e) { out = { err: String(e.message || e).slice(0, 200) }; }
  process.stdout.write('\u0001' + JSON.stringify(out));
  process.exit(0);
}
const JOBS = Math.max(1, +((process.argv.find(a => a.startsWith('--jobs=')) || '').slice(7)) || 2);
let fails = 0;
const check = (ok, line, why) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line + (!ok && why ? '  <- ' + why : '')); return ok; };

const PT = require(path.join(T, '_cage_parts.js'));
// THE WING ENGINE'S BEARER (MOUNT-2, A0's ruling 27 Dec): its post (the nacelle node to its foot) has its section in proportion
// to the engine past GEN_RULES.mountRefKg a side, PLACED OR FIXED. G3501 scaled only the free list there and left the fixed
// layouts on the reference tube up to mountHeavyKg (500 kg) - the Twin Otter's PT6 side (~175 kg, a fixed layout) hung on the
// 59 kg Rotax's 74 mm2, its post at 5x its limit as it settled on its wheels. On ONE layout at a time a heavy engine (the
// Twin Otter's PT6A-27) against a light one (the Rotax 503, 38 kg, under the reference); the light one keeps the class's own
// tube (read with the rule switched off: mountHeavyKg 0), never thinner. bearerRows(C) on any core: [ok, line, why] each;
// --selftest-bearer breaks the built core three ways and each must turn a row red
function bearerRows(C) {
  const post = d => { const tg = i => d.nodes[i].tag, b = d.beams.find(b => /^ENG/.test(tg(b.a)) && /^MNT[LR]$/.test(tg(b.b)) || /^MNT[LR]$/.test(tg(b.a)) && /^ENG/.test(tg(b.b))); return b ? b.A : NaN; };
  const lay = (type, placed) => Object.assign(JSON.parse(JSON.stringify(C.GEN_DEFAULT)), { engines: [0, 1].map(() => Object.assign({ type, place: { dx: 0, dy: 0 }, mount: 'wing', z: 1.8 }, placed ? { unit: 0 } : {})) });
  const A = (type, placed) => post(C.buildGen(lay(type, placed)));
  const R = C.GEN_RULES, keep = R.mountHeavyKg;
  let tP, tF; try { R.mountHeavyKg = 0; tP = A('rotax503_wood', true); tF = A('rotax503_wood', false); } finally { R.mountHeavyKg = keep; }
  const hP = A('pt6a27_hartzell3', true), lP = A('rotax503_wood', true), hF = A('pt6a27_hartzell3', false), lF = A('rotax503_wood', false);
  const mm = x => (1e6 * x).toFixed(1);
  return [
    [hP > 1.2 * lP && lP > 0, "6 MOUNT-2 (A0 27 Dec): a PLACED wing engine's bearer is as strong as its engine is heavy", 'PT6A-27 ' + mm(hP) + ' / Rotax 503 ' + mm(lP) + ' mm2'],
    [hF > 1.2 * lF && lF > 0, "6 MOUNT-2 (A0 27 Dec): a FIXED layout's wing engine bearer is as strong as its engine is heavy", 'PT6A-27 ' + mm(hF) + ' / Rotax 503 ' + mm(lF) + ' mm2'],
    [tP > 0 && tF > 0 && Math.abs(lP - tP) <= 1e-9 * tP && Math.abs(lF - tF) <= 1e-9 * tF, '6 NEG an engine under the reference keeps the class\'s own tube, never thinner (placed and fixed)', 'Rotax 503 placed ' + mm(lP) + ' / tube ' + mm(tP) + ', fixed ' + mm(lF) + ' / tube ' + mm(tF) + ' mm2'],
  ];
}
if (process.argv.includes('--selftest-bearer')) {
  // the built core with the rule broken: each break must turn a row red; the core as built must be green
  // a stale built core (its body-sha256 not its src/core's) is NO VERDICT, never a pass: the breaks patch the BUILT text
  { const FR = require(path.join(T, '_core_fresh.js')).fresh(path.join(T, 'flight_core.js'));
    if (!FR.judged || !FR.ok) { console.log('GATE ENGUNITS-SELFTEST: NO VERDICT - ' + (FR.judged ? 'tools/flight_core.js is STALE (body-sha256 ' + FR.header + ', its src/core now ' + FR.now + '): run node tools/build.js' : 'tools/flight_core.js cannot be judged (no src/core or build.js beside it)')); process.exit(2); } }
  const src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
  const LINE = 'const bearA = (R.mountHeavyKg > 0 && mSide > (R.mountRefKg || 59)) ? mSide / (R.mountRefKg || 59) : 1;';
  const BREAKS = [
    ['the 500 kg exemption put back (the fixed layouts on the tube)', [[LINE, "const bearA = (R.mountHeavyKg > 0 && mSide > (LAYF && S.engLayout === 'free' ? (R.mountRefKg || 59) : R.mountHeavyKg)) ? mSide / (R.mountRefKg || 59) : 1;"]]],
    ['a bearer that does not grow with the engine', [[LINE, 'const bearA = 1;']]],
    ['a light engine below the class tube', [[LINE, 'const bearA = R.mountHeavyKg > 0 ? mSide / (R.mountRefKg || 59) : 1;'],
      ['if (opt && opt.aMul > 1) bm.A *= opt.aMul;', 'if (opt && opt.aMul > 0) bm.A *= opt.aMul;'],
      ['B(n, ft, \'fus\', false, null, true, bearA > 1 ? { lump: true, aMul: bearA } : { lump: true });', 'B(n, ft, \'fus\', false, null, true, { lump: true, aMul: bearA });']]],
  ];
  let bad = 0;
  const said = (ok, line, why) => { if (!ok) bad++; console.log((ok ? '  ok    ' : '  FAIL  ') + line + (why ? '  <- ' + why : '')); };
  const asBuilt = bearerRows(require(path.join(T, 'flight_core.js')));
  said(asBuilt.every(r => r[0]), 'the core as built: every bearer row green', asBuilt.filter(r => !r[0]).map(r => r[1]).join('; '));
  BREAKS.forEach(([what, subs], k) => {
    let t = src; for (const [a, b] of subs) { const n = t.split(a).length - 1; if (n !== 1) { said(false, 'break ' + (k + 1) + ' (' + what + ') no longer applies', JSON.stringify(a.slice(0, 60)) + ' found ' + n + 'x'); return; } t = t.replace(a, b); }
    const f = path.join(os.tmpdir(), 'engunits_bearer_' + process.pid + '_' + k + '.js');
    fs.writeFileSync(f, t);
    let rows; try { rows = bearerRows(require(f)); } finally { try { fs.unlinkSync(f); } catch (e) {} }
    const red = rows.filter(r => !r[0]);
    said(red.length > 0, 'break ' + (k + 1) + ': ' + what + ' turns a bearer row red', red.length ? red.map(r => r[1].replace(/^6 (MOUNT-2 \(A0 27 Dec\): )?/, '') + ' (' + r[2] + ')').join('; ') : 'every row stayed green');
  });
  console.log(bad ? '\nGATE ENGUNITS-SELFTEST: FAIL (' + bad + ')' : '\nGATE ENGUNITS-SELFTEST: PASS');
  process.exit(bad ? 1 : 0);
}
// (a mounting point in words, by its own fields: "Engines 3-4 · wing · puller (mirror)")
const STACKS = { pull: 'puller', push: 'pusher', both: 'push-pull' };
const names = P => PT.engUnitsOf(P).map(u => { const n = PT.unitEngines(u), per = u.count || 1, t = [u.mirror ? 'mirror' : '', u.mirror && per > 1 ? per + ' per wing' : ''].filter(Boolean);
  return (n > 1 ? 'Engines ' + (u.n + 1) + '-' + (u.n + n) : 'Engine ' + (u.n + 1)) + ' · ' + (u.carrier === 'pylon2' ? 'double ' : '') + PT.ENG_KIND_NAMES[u.kind] + ' · ' + STACKS[u.stack] + (t.length ? ' (' + t.join(', ') + ')' : ''); }).join(' + ');
// the engines in words, one each: "1 nose, 2 wing, 3 wing = other side of 2" (* its own, <n the engine it is identical to)
const engs = P => PT.engNodes(P).map((e, i) => (i + 1) + ' ' + e.kind + (e.pair === 1 ? '/side' : e.pair === 2 ? '/behind' : '') + (e.push ? '/push' : '') + (PT.unitOwns(P, i) ? '*' : '') + (i ? '<' + (PT.copyOf(P, i) + 1) : '')).join(', ');

// ---- 1 the mapping ----------------------------------------------------------------------------------------------
const MAP = [
  [{ engMount: 0 }, 'Engine 1 · nose · puller'],
  [{ engMount: 1 }, 'Engine 1 · back · pusher'],
  [{ engMount: 2 }, 'Engine 1 · double pylon on the wing · pusher'],
  [{ engMount: 2, engAim: 1 }, 'Engine 1 · double pylon on the wing · puller'],
  [{ engMount: 2, engAim: 2 }, 'Engine 1 · double pylon on the wing · pusher'],
  [{ engMount: 2, engPylonForm: 1 }, 'Engine 1 · pylon on the wing · pusher'],
  [{ engMount: 2, engPylonAt: 1 }, 'Engine 1 · double pylon on the fuselage · pusher'],
  [{ engMount: 2, engPylonAt: 1, engPylonForm: 1, engAim: 1 }, 'Engine 1 · pylon on the fuselage · puller'],
  [{ engMount: 3 }, 'Engines 1-2 · wing · puller (mirror)'],
  [{ engMount: 3, engAim: 2 }, 'Engines 1-2 · wing · pusher (mirror)'],
  [{ engMount: 3, engNacOver: 1 }, 'Engines 1-2 · wing · puller (mirror)'],
  [{ engMount: 3, engNacOver: 1, engNacLift: 0.3 }, 'Engines 1-2 · pylon on the wing · puller (mirror)'],
  [{ engMount: 3, engNacOver: 2 }, 'Engines 1-2 · pylon on the fuselage · puller (mirror)'],
  [{ engMount: 4 }, 'Engine 1 · nose · puller + Engine 2 · back · pusher'],
  [{ engMount: 5 }, 'Engine 1 · nose · puller + Engines 2-3 · wing · puller (mirror)'],
  [{ engMount: 6 }, 'Engines 1-4 · wing · puller (mirror, 2 per wing)'],
  [{ engMount: 7 }, 'Engines 1-2 · double pylon on the wing · push-pull'],
  [{ engMount: 7, engPylonAt: 1, engPylonForm: 1 }, 'Engines 1-2 · pylon on the fuselage · push-pull'],
  [{ engMount: 8 }, 'Engine 1 · fin · puller'],
  [{}, 'Engine 1 · nose · puller'],
];
const bad1 = MAP.filter(([P, want]) => names(P) !== want).map(([P, want]) => JSON.stringify(P) + ' gave "' + names(P) + '", want "' + want + '"');
check(!bad1.length, '1 the mapping: ' + MAP.length + ' engMount layouts and row variants name their units by the user\'s kinds', bad1.slice(0, 3).join(' | '));
{
  const U6 = PT.engUnitsOf({ engMount: 6, engNacAt: 0.3, engNacAt2: 0.6 }), U3 = PT.engUnitsOf({ engMount: 3, engNacAt: 0.4 });
  check(U6.length === 1 && U6[0].count === 2 && U6[0].at.join() === '0.3,0.6' && U3[0].at.join() === '0.4',
    '1 the four is ONE wing unit, 2 per wing at engNacAt and engNacAt2; the pair\'s station is engNacAt', JSON.stringify(U6));
  const U8 = PT.engUnitsOf({ engMount: 8, engFinFwd: 0.4 });
  check(U8[0].carrier === 'nacelle' && PT.engUnitsOf({ engMount: 8 })[0].carrier === 'direct', '1 the fin engine: in a nacelle when engFinFwd > 0');
  check(PT.engUnitsOf({ engMount: 4, engUnits: [{ kind: 'nose' }] }).length === 2, '1 a nested list in a cage is not read: the list is flat rows');
  // ONE ENTRY PER ENGINE (the user, 20 Dec: "Engines should just be called 1 and 2 and 3"), left before right, the front before the one behind
  const WANT = ['1 nose', '1 back/push', '1 pylonWing/push', '1 wing, 2 wing/side<1', '1 nose, 2 back/push<1', '1 nose, 2 wing<1, 3 wing/side<2',
                '1 wing, 2 wing/side<1, 3 wing<1, 4 wing/side<3', '1 pylonWing, 2 pylonWing/behind/push<1', '1 fin'];
  const badE = WANT.map((w, m) => [m, engs({ engOn: 1, engMount: m }), w]).filter(r => r[1] !== r[2]);
  check(!badE.length, '1 the engines of every preset, one entry each, and who each is identical to', JSON.stringify(badE));
}

// ---- 2 the count --------------------------------------------------------------------------------------------------
{
  const OLD = m => ({ 3: 2, 4: 2, 5: 3, 6: 4 })[m] || 1;
  const rows = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(m => [m, PT.engineCount({ engMount: m }), m === 7 ? 2 : OLD(m)]);
  const bad = rows.filter(r => r[1] !== r[2]);
  check(!bad.length, '2 the engine count from the list: ' + rows.map(r => r[0] + ':' + r[1]).join(' ') + ' (the tandem 2, was 1 in the old table)', JSON.stringify(bad));
  const src = fs.readFileSync(path.join(T, '_cage_eng.js'), 'utf8');
  check(/PTU\.engineCount\(P\)/.test(src) && /srcM\.includes\(8\) \? 'no fin to stand on'/.test(src),
    '2 the engine layer counts from the list and says the fin\'s own reason (no more "no wing to hang the nacelles on" for a fin or a tandem)');
}

// ---- 3 the tree -----------------------------------------------------------------------------------------------------
{
  const gen = () => PT.CAGE_PARTS.filter(p => p.generated);
  const order = () => PT.CAGE_PARTS.map(p => p.key);
  const before = order().join(), K = PT.partByKey;
  check(K.engine.name === 'Engine 1' && K.engine.parent === 'power' && K.cowl.name === 'Cowl 1' && K.cowl.parent === 'engine' && K.prop.name === 'Propeller 1' && K.prop.parent === 'engine',
    '3 the cascade: the Powerplant holds Engine 1, Engine 1 its Cowl 1 and its Propeller 1');
  { const own = k => new Set(PT.cagePartParams(K[k])); check(own('power').has('engMount') && own('power').has('engAim') && own('power').has('engOn') && !own('engine').has('engMount') && !own('engine').has('engAim'),
      '3 the mount presets are the Powerplant\'s, not an engine\'s'); }
  const bad = [];
  for (const m of [0, 1, 2, 3, 4, 5, 6, 7, 8]) for (const own of [0, 1]) {
    const P = { engOn: 1, engMount: m }, n = PT.engineCount(P); if (own) for (let i = 1; i < n; i++) PT.unitOwn(P, i, true);
    PT.refreshUnitParts(P);
    const ks = order(), G = gen(), want = [];
    for (let i = 2; i <= n; i++) { want.push('power>Engine ' + i); if (own) want.push('engine#' + i + '>Cowl ' + i, 'engine#' + i + '>Propeller ' + i); }
    const ok = G.map(p => p.parent + '>' + p.name).join() === want.join() && G.every(p => K[p.key] === p && !p.groups && !p.place && p.panel === 'CAGE_ENGUNIT_PANEL') &&
      G.every(p => ks.indexOf(p.key) > ks.indexOf('prop') && ks.indexOf(p.key) < ks.indexOf('energy'));
    if (!ok) bad.push([m, own, G.map(p => p.parent + '>' + p.name).join()]);
  }
  check(!bad.length, '3 the tree: one part per further engine, named by its number, after Engine 1\'s and before the fuel, claiming no row; its cowl and propeller under it once it is not identical to another', JSON.stringify(bad));
  PT.refreshUnitParts({ engOn: 1, engMount: 4 });
  PT.refreshUnitParts({ engOn: 0, engMount: 4 });
  check(order().join() === before && !gen().length, '3 the tree goes back to the declared table exactly (engine off, or one engine): no part left');
}

// ---- 3b the panel follows the engines ---------------------------------------------------------------------------------
// the editor's own block (src/viewer/editor.js, 'let unitDrawn' to its listeners), run here with a stand-in for the page:
// a load that takes the selected unit away, one that makes it another engine, a slider in hand, a single engine
{
  const ED = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'editor.js'), 'utf8');
  const i = ED.indexOf("  let unitDrawn = ''"), j = ED.indexOf('  const nameOf = p =>', i);
  if (check(i > 0 && j > i, '3b the editor has the block that redraws a changed engine list')) {
    const rig = new Function('PT', 'P0', 'sel0', `
      const CU = { P: P0 }, on = {}, late = [], log = []; let sel = sel0; const rootPicked = false;
      const window = { addEventListener: (k, f) => { on[k] = f; } }, setTimeout = f => late.push(f);
      const applyVis = () => { if (!unitSync()) log.push('-'); };
      const select = k => { sel = k; log.push(k + ': ' + PT.partByKey[k].name); unitDrawn = unitState(); applyVis(); };
      ${ED.slice(i, j)}
      return { load: P => { log.length = 0; CU.P = P; applyVis(); return log.join(' > '); }, down: type => on.pointerdown({ target: { type } }),
               up: () => { log.length = 0; on.pointerup({}); while (late.length) late.shift()(); return log.join(' > '); } };`);
    const on = m => Object.assign({ engOn: 1 }, m), start = (m, sel) => { PT.refreshUnitParts(on(m)); const r = rig(PT, on(m), sel); r.load(on(m)); return r; };
    const gone = start({ engMount: 4 }, 'engine#2').load(on({ engMount: 0 }));
    check(/^engine: Engine 1/.test(gone), '3b Engine 2 selected, a plane without one loaded: Engine 1 is selected and drawn', gone);
    const other = start({ engMount: 4 }, 'engine#2').load(on({ engMount: 5 }));
    check(/^engine#2: Engine 2/.test(other), '3b ...a plane whose second engine stands elsewhere: drawn again', other);
    const cw = start({ engMount: 4, eu2_own: 1 }, 'cowl#2').load(on({ engMount: 4 }));
    check(/^engine#2: Engine 2/.test(cw), '3b Cowl 2 selected and Engine 2 identical again: Engine 2 is selected', cw);
    const r = start({ engMount: 4 }, 'engine#2');
    check(r.load(on({ engMount: 4, cw_cowlLen: 1 })) === '-', '3b the same engines: nothing is drawn again');
    const nac = l => on({ engMount: 5, engNacOver: 1, engNacLift: l }), d = start(nac(0), 'engine');
    d.down('range'); const held = d.load(nac(0.3)), freed = d.up();
    check(held === '-' && /^engine: /.test(freed), '3b a slider in hand is not pulled away: the redraw waits for the release', held + ' / ' + freed);
    d.down('select-one');
    check(/^engine: /.test(d.load(nac(0))), '3b ...and a menu pressed holds nothing back');
    const one = start({ engMount: 0 }, 'engine');
    check([1, 2, 8, 0].every(m => /^engine: Engine 1/.test(one.load(on({ engMount: m }))) && one.load(on({ engMount: m, cw_cowlLen: 1 })) === '-'), '3b a single engine: drawn again when its mounting point is another, and only then');
    PT.refreshUnitParts(on({ engMount: 0 }));
  }
  // what a selection shows is remembered by the editor: the memory goes with the list (e0-3's trimotor, loaded after a
  // push-pull, headed its section "Engine 2 · back · pusher")
  const a = ED.indexOf('  const shownCache = new Map()'), b = ED.indexOf('  const crumbFor = key =>', a);
  if (check(a > 0 && b > a, '3b the editor has the memory of what a selection shows')) {
    const shows = new Function('PT', 'partHidden', ED.slice(a, b) + '\n  return k => partsShown(k).map(p => p.name).join(" + ");')(PT, () => false);
    const see = (m, k) => { PT.refreshUnitParts({ engOn: 1, engMount: m }); return shows(k); };
    const pp = see(4, 'power'), tri = see(5, 'power'), one = see(0, 'power'), e1 = see(4, 'engine');
    check(/Engine 1 \+ Cowl 1 \+ Propeller 1 \+ Engine 2 \+ /.test(pp) && !/Engine 3/.test(pp) && /Engine 3/.test(tri) && !/Engine 2/.test(one) && e1 === 'Engine 1 + Cowl 1 + Propeller 1',
      '3b the powerplant holds this plane\'s engines, Engine 1 its own cowl and propeller', [pp, tri, one, e1].join(' / '));
  }
}

// ---- 4 never written ----------------------------------------------------------------------------------------------
{
  const files = [];
  for (const d of [T, path.join(ROOT, 'src', 'viewer'), path.join(ROOT, 'src', 'core')])
    for (const f of fs.readdirSync(d)) if (/\.js$/.test(f) && !/_check\.js$/.test(f)) files.push(path.join(d, f));
  const hits = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      const code = l.replace(/\/\/.*$/, '');
      // a cage's list written or carried: P.engUnits = / cage.engUnits = / engUnits: in a cage literal. The join's
      // MEASURED stations (M.engUnits, the drawn engines' positions) are another thing of the same name
      if (/\bengUnits\s*[:=][^=]/.test(code) && !/\bM\.engUnits\b/.test(code) && !/engUnits:\s*\[\s*\{\s*x:/.test(code))
        hits.push(path.relative(ROOT, f) + ':' + (i + 1) + ' ' + l.trim().slice(0, 90));
    });
  }
  check(!hits.length, '4 no code writes a cage\'s engUnits in E0 (static scan of tools, src/viewer, src/core)', hits.slice(0, 3).join(' | '));
}

// ---- 4b (E1) a unit's own cowl: flat eu2_* keys, absent = Engine 1's ---------------------------------------------------
{
  const G = require(path.join(T, '_cage_gen.js')), LOOK = PT.unitLook();
  const P0 = { engOn: 1, engMount: 4, cowlOn: 1, fitNose: 1, cw_cowlLen: 0.6, cw_aftW: 0.4, engY: 0.1 };
  check(LOOK.length > 100 && LOOK.includes('cowlOn') && LOOK.includes('cw_cowlLen') && !LOOK.includes('engY') && !LOOK.includes('cw_propD'),
    "4b a unit's look is the cowl part's rows, not the engine's nor the propeller's (" + LOOK.length + ' rows)');
  check(PT.unitP(P0, 1) === P0 && PT.unitP(P0, 0) === P0 && !PT.unitOwns(P0, 1), '4b with no own look a unit reads P itself');
  const P = Object.assign({}, P0); PT.unitOwn(P, 1, true);
  const Q = PT.unitP(P, 1);
  check(PT.unitOwns(P, 1) && LOOK.every(k => Q[k] === P0[k]) && Q.engY === 0.1, '4b "its own" starts at what Engine 1 wears, row for row');
  P.eu2_cw_cowlLen = 0.3; P.cw_aftW = 0.9; P.cw_waistF = 0.2;
  const Q2 = PT.unitP(P, 1);
  check(Q2.cw_cowlLen === 0.3 && P.cw_cowlLen === 0.6 && Q2.cw_aftW === 0.4 && Q2.cw_waistF === undefined,
    '4b its rows move alone, and stay when Engine 1\'s move (a row Engine 1 did not state too)');
  const back = G.cageFromSpec({ cage: JSON.parse(JSON.stringify(G.cageToSpec(P))) });
  const Q3 = PT.unitP(back, 1);
  check(PT.unitOwns(back, 1) && LOOK.every(k => Q3[k] === Q2[k]), '4b saved and loaded: the same rows (the absent ones absent)',
    LOOK.filter(k => Q3[k] !== Q2[k]).slice(0, 5).join(' '));
  { const w = { kind: 'pylonWing' }, n = { kind: 'nose' }, go = (Q, u, k) => Object.assign({}, Q, PT.wearWrites(Q, u, k, { cw_lidLen: 0.05 }));
    const all = ['none', 'cowl', 'closed', 'open'], Q0 = { cowlOn: 1, cw_aftMode: 0, cw_lidLen: 0.2 };
    check(all.every(a => all.every(b => PT.wearKind(go(go(Q0, w, a), w, b), w) === b)), '4b what it wears: every choice reads back as itself, from every other');
    check(go(Q0, w, 'closed').cw_lidLen === 0.05 && go(Object.assign(go(Q0, w, 'closed'), { cw_lidLen: 0.3 }), w, 'open').cw_lidLen === 0.3,
      '4b a nacelle starts from the pod shape, and opening it keeps the shape the player gave it');
    check(PT.wearKind(go(Q0, n, 'cowl'), n) === 'cowl' && PT.wearKind(Object.assign({}, Q0, { cw_aftMode: 1 }), n) === 'cowl', '4b on the body there is a cowl or none'); }
  PT.unitOwn(P, 1, false);
  check(!Object.keys(P).some(k => PT.UNIT_KEY_RE.test(k)), '4b "the same as Engine 1" leaves no key behind');
  const plain = G.cageToSpec(Object.assign(G.cageDefaults ? G.cageDefaults() : {}, P0));
  check(!Object.keys(plain).some(k => PT.UNIT_KEY_RE.test(k)), '4b a build whose units share the cowl saves no unit key');
}

// ---- 4c (E1) ...and as the game builds it: a push-pull through the load chain (one build each, cached by content) --------
{
  const probe = path.join(os.tmpdir(), 'engunits_probe_' + process.pid + '.js'), was = process.env.FLYDIY_JOIN_PROBE;
  fs.writeFileSync(probe, `var B=new THREE.Box3(),s=window.CAGE_COWL_SHELLS||[];window.__scene.updateMatrixWorld(true);
    return {eng:((window.CAGE_ENG||{}).units||[]).length,S:s.map(function(c){B.setFromObject(c);var r=function(v){return Math.round(v*1e4)/1e4};return {name:c.name,at:[B.min.x,B.min.y,B.min.z,B.max.x,B.max.y,B.max.z].map(r)}})};`);
  process.env.FLYDIY_JOIN_PROBE = probe;
  const LB = require(path.join(T, '_load_build.js'));
  const go = rows => {
    const j = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'test_copies', 'build_v10_engcfg_pushpull_2026-10-22.json'), 'utf8')), sp = j.spec || j;   // (the push-pull starter: twin booms, so the rear engine has its bulkhead)
    sp.cage = Object.assign({}, sp.cage, { engMount: 4, cowlOn: 1 }, rows);
    try { const r = LB.loadBuild(j); return { S: (r.probe || {}).S || [], eng: (r.probe || {}).eng, c: r.spec.cooling || {}, err: (r.errors || []).join(' | ') }; } catch (e) { return { S: [], c: {}, err: String(e.message || e).slice(0, 200) }; }
  };
  const same = go({}), short = go({ eu2_own: 1, eu2_fitNose: 0, eu2_cw_cowlLen: 0.35 }), none = go({ eu2_own: 1, eu2_cowlOn: 0 }),
        alone = go({ cowlOn: 0, eu2_own: 1, eu2_cowlOn: 1 }), bare = go({ cowlOn: 0 });
  const u = (r, i) => ((r.c.units || [])[i] || {}), at = (r, i) => JSON.stringify((r.S[i] || {}).at), say = r => r.S.map(x => (x.name || 'shared') + ' ' + x.at).join(' ; ') + ' / ' + JSON.stringify(r.c.units) + ' ' + r.err;
  check([same, short, none, alone, bare].every(r => !/not drawn/.test(r.err) && r.eng === 2), '4c every one of them has both its engines drawn', [same, short, none, alone, bare].map(r => r.eng + ' ' + r.err).join(' | '));
  check(same.S.length === 2 && !same.S.some(x => x.name) && !u(same, 1).own, '4c one cowl for both engines: two shells, neither its own', say(same));
  check(short.S.length === 2 && short.S[1].name === 'edCowlU1' && at(short, 0) === at(same, 0) && at(short, 1) !== at(same, 1) && !!u(short, 1).own,
    '4c Engine 2 in its own cowl: its shell changes, Engine 1\'s does not move, its openings are its own', say(short));
  check(none.S.length === 1 && at(none, 0) === at(same, 0) && u(none, 1).bare === 1 && !u(none, 0).bare, '4c Engine 2 bare beside a cowled Engine 1', say(none));
  check(alone.S.length === 1 && alone.S[0].name === 'edCowlU1' && u(alone, 0).bare === 1 && !!u(alone, 1).own, '4c Engine 2 cowled beside a bare Engine 1', say(alone));
  check(bare.S.length === 0 && !bare.c.units, '4c neither: no shell', say(bare));
  const CO = require(path.join(T, 'flight_core.js')).genCoolOpen;
  if (check(typeof CO === 'function', '4c the core says which way an engine is cooled (genCoolOpen)')) {
    const E = { engines: [{}, {}], engAt: [{ mount: 'nose' }, { mount: 'pusher', pushes: true }], cage: { cowlOn: 0 },
                cooling: { face: 0, scoop: 0, exit: 0, gills: 0, nacInlet: 0, headsOut: 0.1, headsAll: 0.1, units: [{ bare: 1 }, { own: { face: 0.02, exit: 0.03 } }] } };
    check(CO(E, 0).kind === 'bare' && CO(E, 1).kind !== 'bare' && CO(E, 1).inA > 0, '4c ...and cools the cowled one through its own openings', CO(E, 0).kind + ' ' + CO(E, 1).kind);
  }
  // 7 (the rear engine of a push-pull pair, its own cowl): both engines in line on one pylon
  const t = rows => go(Object.assign({ engMount: 7, engPylonAt: 0, cowlOn: 1 }, rows));
  const tsame = t({}), tshort = t({ eu2_own: 1, eu2_fitNose: 0, eu2_cw_cowlLen: 0.35 }), tnone = t({ eu2_own: 1, eu2_cowlOn: 0 }),
        talone = t({ cowlOn: 0, eu2_own: 1, eu2_cowlOn: 1 }), tone = t({ engJoin: 1, eu2_own: 1, eu2_fitNose: 0, eu2_cw_cowlLen: 0.35 }),
        pods = t({ engFree: 2, engMount: 3, eu1_kind: 3, eu1_engNacAt: 0.45, eu1_engNacLift: 0.3, eu1_engPylonForm: 1, eu2_kind: 3, eu2_pair: 1, eu3_kind: 3, eu3_pair: 2, eu4_kind: 3, eu4_pair: 1, eu3_own: 1, eu3_fitNose: 0, eu3_cw_cowlLen: 0.35 });
  check([tsame, tshort, tnone, talone, tone].every(r => !/not drawn/.test(r.err) && r.eng === 2), '7 the pair has both its engines drawn, whatever the rear one wears', [tsame, tshort, tnone, talone, tone].map(r => r.eng + ' ' + r.err).join(' | '));
  check(tsame.S.length === 2 && !tsame.S.some(x => x.name) && !u(tsame, 1).own, '7 one cowl for the pair: two shells, neither its own', say(tsame));
  check(tshort.S.length === 2 && tshort.S[1].name === 'edCowlU1' && at(tshort, 0) === at(tsame, 0) && at(tshort, 1) !== at(tsame, 1) && !!u(tshort, 1).own && !u(tshort, 0).own,
    '7 the rear engine in its own cowl: its shell changes, the front one\'s does not move, its openings are its own', say(tshort));
  check(tnone.S.length === 1 && at(tnone, 0) === at(tsame, 0) && u(tnone, 1).bare === 1 && !u(tnone, 0).bare, '7 a bare rear engine behind a cowled one', say(tnone));
  check(talone.S.length === 1 && talone.S[0].name === 'edCowlU1' && u(talone, 0).bare === 1 && !!u(talone, 1).own, '7 a cowled rear engine behind a bare one', say(talone));
  check(tone.S.length === 2 && at(tone, 0) !== at(tone, 1) && tone.err === tsame.err, '7 joined in one nacelle, the rear end its own shape, no new complaint', say(tone) + ' WAS ' + tsame.err);
  check(pods.eng === 4 && pods.S.length === 4 && pods.S.filter(x => x.name === 'edCowlU2').length === 2, '7 a push-pull each side on the wing\'s pylons, Engine 3 its own: Engine 4 behind the other side is identical to it', pods.eng + ' ' + say(pods));
  // a wing pair's right engine in a cowl of its own (the user: "identical to engine 1" that can be turned off, "for example wing mounted")
  const w = rows => go(Object.assign({ engMount: 3 }, rows)), wsame = w({}), wown = w({ eu2_own: 1, eu2_fitNose: 0, eu2_cw_cowlLen: 0.35 }), four = go({ engMount: 6, eu3_own: 1, eu3_fitNose: 0, eu3_cw_cowlLen: 0.35 });
  check(wsame.S.length === 2 && !wsame.S.some(x => x.name) && wown.S.length === 2 && wown.S[1].name === 'edCowlU1' && !wown.S[0].name && at(wown, 0) === at(wsame, 0) && at(wown, 1) !== at(wsame, 1) && wown.S[1].at[0] < 0,
    '7 a wing pair, Engine 2 (the right one) its own: its shell changes, the left one\'s does not move', say(wown) + ' WAS ' + say(wsame));
  check(four.S.length === 4 && four.S.map(x => x.name).join() === ',,edCowlU2,edCowlU2', '7 four on the wings, Engine 3 its own: Engine 4 is identical to it, 1 and 2 share Engine 1\'s', say(four));
  // a nose engine added to a wing twin: Engine 1's cowl, fitted to the body (it was the nacelle scaled to the fuselage, a tunnel)
  const tri = go({ engFree: 2, engMount: 0, noseFinish: 0, cowlOn: 1, fitNose: 0, cw_aftMode: 1, eu1_kind: 4, eu1_engNacAt: 0.45, eu2_kind: 4, eu2_pair: 1, eu3_kind: 0 });
  { const long = x => x.at[5] - x.at[2], tall = x => x.at[4] - x.at[1];
    check(tri.eng === 3 && tri.S.length === 3 && long(tri.S[2]) < 1.1 * long(tri.S[0]) && tall(tri.S[2]) < 2.5 && !tri.S[2].name, '7 a nose engine identical to a wing engine wears its cowl fitted to the body, no longer than the nacelle', say(tri)); }
  // a heavy nose engine beside others: its mount in proportion (the 172's tube under an R-1830 kinked as the aeroplane settled)
  { const C = require(path.join(T, 'flight_core.js')), raw = JSON.parse(fs.readFileSync(path.join(T, '..', 'builds', 'candidates', 'dc3_2026-10.json'), 'utf8'));
    const sp = raw.spec || raw; PT.unitsMake(sp.cage); PT.unitAdd(sp.cage, 'nose', null);
    const three = LB.loadBuild(raw).spec, lone = JSON.parse(JSON.stringify(three)); lone.engines = lone.engines.filter(e => e.mount === 'nose'); lone.cage.engFree = 0; lone.cage.engMount = 0;
    const tube = s => { const d = C.buildGen(JSON.parse(JSON.stringify(s))), cup = i => /^MNT[TB]/.test(d.nodes[i].tag || ''), fw = i => /^S0/.test(d.nodes[i].tag || ''); return d.beams.filter(b => (cup(b.a) && fw(b.b)) || (cup(b.b) && fw(b.a))).map(b => b.A * 1e6); };
    const a3 = tube(three), a1 = tube(lone);
    check(a3.length === 12 && Math.min(...a3) > 150 && Math.max(...a3) > 300, '7 a heavy nose engine beside others stands on tubes that hold it at their length (mm2)', a3.map(Math.round).join());
    check(a1.length === 12 && Math.max(...a1) < 95, '7 ...and a lone one keeps the mount it had', a1.map(Math.round).join()); }
  if (was == null) delete process.env.FLYDIY_JOIN_PROBE; else process.env.FLYDIY_JOIN_PROBE = was;
  try { fs.unlinkSync(probe); } catch (e) {}
}

// ---- 4d PROPELLER n (the user, 21 Dec: "propeller 2 still can't get updated on its own"): its own rows, its own physics -----
{
  const G = require(path.join(T, '_cage_gen.js')), LOOK = PT.unitLook(), PL = PT.propLook();
  check(PL.includes('cw_propD') && PL.includes('cw_bladeN') && PL.includes('cw_material') && PL.includes('cw_spinR') && PL.includes('propPitch') && !PL.includes('propOn')
        && !PL.some(k => LOOK.includes(k)), "4d a propeller's own rows: the propeller part's (disc, blades, material, pitch, cone, design point), not 'fitted', none of the cowl's");
  const P0 = { engOn: 1, engMount: 4, cowlOn: 1, propOn: 1, cw_propD: 1.6, cw_bladeN: 2, cw_material: 0, cw_spinR: 0.1 };
  { const P = Object.assign({}, P0); PT.propOwn(P, 1, true);
    check(!Object.keys(P).some(k => PT.UNIT_KEY_RE.test(k)) && !PT.propOwns(P, 1), "4d an engine identical to Engine 1 has no propeller of its own (no key written)"); }
  const P = Object.assign({}, P0); PT.unitOwn(P, 1, true); PT.propOwn(P, 1, true);
  check(PT.propOwns(P, 1) && PL.every(k => PT.unitP(P, 1)[k] === P0[k]), '4d "its own" starts at the propeller it wears, row for row');
  P.eu2_cw_propD = 1.9; P.eu2_cw_bladeN = 3; P.cw_propD = 1.7;
  check(PT.unitP(P, 1).cw_propD === 1.9 && PT.unitP(P, 1).cw_bladeN === 3 && PT.unitP(P, 0).cw_propD === 1.7, "4d Propeller 2's rows move alone, and stay when Propeller 1's move");
  const back = G.cageFromSpec({ cage: JSON.parse(JSON.stringify(G.cageToSpec(P))) });
  check(PT.propOwns(back, 1) && PL.every(k => PT.unitP(back, 1)[k] === PT.unitP(P, 1)[k]), '4d saved and loaded: the same propeller');
  const L = PT.unitsMake(JSON.parse(JSON.stringify(P)));
  check(PT.unitsFree(L) && PT.propOwns(L, 1) && PT.unitP(L, 1).cw_propD === 1.9, '4d the list written out (an engine added or moved) keeps it');
  const s1 = PT.refreshUnitParts(P), Q = Object.assign({}, P); PT.propOwn(Q, 1, false); const s2 = PT.refreshUnitParts(Q);
  check(s1 !== s2 && /\+/.test(s1) && !/\+/.test(s2), "4d the tree's signature says which propellers are their own", s1 + ' / ' + s2);
  check(!PL.some(k => Q[PT.unitKey(1, k)] !== undefined) && Q.eu2_propOwn === undefined && Q.eu2_own === 1 && PT.unitP(Q, 1).cw_propD === 1.7,
    '4d "identical to Propeller 1" again: its rows go, its cowl stays its own, it wears Propeller 1');
  { const R = JSON.parse(JSON.stringify(P)); PT.unitOwn(R, 1, false);
    check(!Object.keys(R).some(k => PT.UNIT_KEY_RE.test(k)), '4d "identical to Engine 1" takes the propeller with it'); }
  { const up = PT.unitPropPart({ key: 'prop#2', name: 'Propeller 2', unit: 1 }), rows = up.groups.flatMap(g => g[1]);
    check(rows.length === PL.length && rows.every(k => PL.includes(k)) && up.ofUnit === 1 && !up.panel, "4d Propeller 2's part shows its own rows, scoped to it (" + rows.length + ')'); }
  // through the game's load chain and into the flight model (the push-pull starter, as 4c)
  const LB = require(path.join(T, '_load_build.js')), C = require(path.join(T, 'flight_core.js'));
  const go = rows => { const j = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'test_copies', 'build_v10_engcfg_pushpull_2026-10-22.json'), 'utf8')), sp = j.spec || j;
    sp.cage = Object.assign({}, sp.cage, { engMount: 4, cowlOn: 1 }, rows); return LB.loadBuild(j).spec; };
  const same = go({}), alike = go({ eu2_own: 1, eu2_propOwn: 1 }), own = go({ eu2_own: 1, eu2_propOwn: 1, eu2_cw_propD: 2.0, eu2_cw_bladeN: 3, eu2_cw_material: 2, eu2_propPitch: 1 });
  check(!same.engines.some(e => e.prop) && !alike.engines.some(e => e.prop), '4d a propeller its own but alike, or none of its own: no key on the spec', JSON.stringify(alike.engines.map(e => e.prop)));
  check(!own.engines[0].prop && JSON.stringify(own.engines[1].prop) === '{"D":2,"blades":3,"material":"alu","pitch":"climb"}', "4d its own: the spec's Engine 2 carries what differs (its disc, blades, material and its own pitch, fine)", JSON.stringify(own.engines.map(e => e.prop)));
  const H = d => crypto.createHash('sha1').update(JSON.stringify({ n: d.nodes.map(n => [n.p, n.m]), b: d.beams.map(b => [b.a, b.b, b.k]), p: d.params })).digest('hex');
  { const po = go({ eu2_own: 1, eu2_propOwn: 1, eu2_propPitch: 3 }), dP = C.buildGen(JSON.parse(JSON.stringify(po))), q = (dP.params.props || [])[1];
    check(JSON.stringify(po.engines[1].prop) === '{"pitch":"cruise"}' && q && q.D === dP.params.prop.D && q.kV2 !== dP.params.prop.kV2,
      "4d Propeller 2 coarse on the same disc: only its pitch is its own, and its thrust law follows it", JSON.stringify(po.engines[1].prop) + ' ' + JSON.stringify(q) + ' vs ' + JSON.stringify(dP.params.prop)); }
  const dS = C.buildGen(JSON.parse(JSON.stringify(same))), dA = C.buildGen(JSON.parse(JSON.stringify(alike))), dO = C.buildGen(JSON.parse(JSON.stringify(own)));
  check(H(dS) === H(dA) && !dS.params.props, '4d ...and the aeroplane is built bit for bit as before (no per-engine propeller in the params)');
  // ENGOWN-AFT (25 Dec): "its own" still alike wears the cowl it was copied from - the aft cowl's turned scoop and its face
  // scale kept - and the first row of its own that moves makes it its own shell (the NEG: that row is seen)
  { const cu = s => JSON.stringify((s.cooling || {}).units || null), moved = go({ eu2_own: 1, eu2_propOwn: 1, eu2_fitNose: 0, eu2_cw_cowlLen: 0.35 });
    const dM = C.buildGen(JSON.parse(JSON.stringify(moved))), m1 = ((moved.cooling || {}).units || [])[1] || {};
    check(cu(alike) === cu(same) && !(((alike.cooling || {}).units || [])[1] || {}).own, '4d an engine its own but alike keeps the cowl it wears: the aft turn and the face scale (cooling.units as before)', cu(same) + ' vs ' + cu(alike));
    check(!!m1.own && H(dM) !== H(dS), '4d ...and one row of its own moved makes it its own shell (NEG: its openings are its own, the build moves)', JSON.stringify(m1)); }
  const pp = dO.params.props || [];
  check(!pp[0] && pp[1] && pp[1].D === 2 && pp[1].Tstatic > dO.params.prop.Tstatic && pp[1].I > dO.params.prop.I,
    "4d the flight model gets Engine 2's own disc: a bigger one pulls harder standing and weighs more in the hand", JSON.stringify(pp[1]) + ' vs ' + JSON.stringify(dO.params.prop));
  const m = d => d.nodes.reduce((a, n) => a + n.m, 0), sO = C.makeSim(dO), sS = C.makeSim(dS);
  check(m(dO) > m(dS) + 1 && sO.thrustAt(0) > sS.thrustAt(0) * 1.02, '4d its blades are weighed and its thrust is flown (static thrust, both engines: one 2.0 m disc for a 1.6 adds about 4 %)',
    m(dO).toFixed(1) + ' kg vs ' + m(dS).toFixed(1) + ', ' + sO.thrustAt(0).toFixed(0) + ' N vs ' + sS.thrustAt(0).toFixed(0));
}

// ---- 6 (E2) the free list: engines placed one by one, flat eu<n>_* keys --------------------------------------------------
{
  const env = { semi: 5.5, R: 0.955, half: 0.68, len: 0.7, boom: 0, wing: true, aft: true, fin: true }, POD = { cw_lidLen: 0.05 };
  const moved = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(m => { const P = { engOn: 1, engMount: m, engNacAt: 0.3, engNacAt2: 0.62, engPylonAt: 1 }, was = engs(P), at = PT.engNodes(P).map(e => e.at).join();
    PT.unitsMake(P); return engs(P) !== was || PT.engNodes(P).map(e => e.at).join() !== at || PT.unitsReconcile(P); });
  check(!moved.length, '6 every preset turned into a list holds the same engines at the same stations, and stays a list', moved.join(' '));
  const P = { engOn: 1, engMount: 4, cowlOn: 1 }, n0 = Object.keys(P).length;
  check(PT.unitAdd(P, env, POD) === 2 && engs(P) === '1 nose, 2 back/push<1, 3 wing*<1, 4 wing/side<3' && P.engMount === 4, '6 "Add an engine" on a push-pull: a wing pair, Engine 3 in a nacelle of its own, Engine 4 identical to it', engs(P));
  const at = PT.engNodes(P)[2].at * env.semi;
  check(at >= env.half + env.R + 0.099, '6 ...its blades clear of the body', at.toFixed(2));
  check(PT.unitAdd(P, env, POD) === 4, '6 another pair', engs(P));
  const a2 = [2, 4].map(i => PT.engNodes(P)[i].at * env.semi);
  check(a2[1] - a2[0] >= 2 * env.R, '6 two per wing: their discs apart', a2.map(x => x.toFixed(2)).join(' '));
  { const was = JSON.stringify(P); check(PT.unitAdd(P, env, POD, 'wing') === -2 && JSON.stringify(P) === was, '6 no room for another pair: refused, nothing changed'); }
  PT.unitRemove(P, 5); check(engs(P) === '1 nose, 2 back/push<1, 3 wing*<1, 4 wing/side<3', '6 Remove on the right engine of a pair: the pair goes', engs(P));
  check(PT.kindWhyNot(P, 2, 'nose', env) && PT.kindWhyNot(P, 2, 'back', env) && !PT.kindWhyNot(P, 2, 'pylonBody', env) && PT.kindWhyNot(P, 2, 'fin', Object.assign({}, env, { fin: false })),
    '6 one engine per end of the body; none on a fin that is not there');
  { const Q = { engOn: 1, engMount: 4, engY: 0.1 }; PT.unitsMake(Q); Q.eu2_engY = -0.2;
    check(PT.unitP(Q, 0).engY === 0.1 && PT.unitP(Q, 1).engY === -0.2 && Q.engY === 0.1, '6 the rear engine moves up and down by itself', PT.unitP(Q, 0).engY + ' ' + PT.unitP(Q, 1).engY); }
  { const A = { engOn: 1, engMount: 3, noseFinish: 1 }, B = { engOn: 1, engMount: 2, noseFinish: 1 }, D = { engOn: 1, engMount: 3, noseFinish: 1 }; PT.unitAdd(A, env, POD, 'nose'); PT.unitSet(B, 0, 'kind', 'nose', env, POD); PT.unitAdd(D, env, POD, 'pylonBody');
    check(A.noseFinish === 0 && B.noseFinish === 0 && D.noseFinish === 1, '6 an engine put on an aerodynamic nose gives it the flat front the presets give it; one put elsewhere leaves the nose alone', [A, B, D].map(q => q.noseFinish).join()); }
  { const W = { engOn: 1, engMount: 3, engNacAt: 0.3, cowlOn: 1 }; PT.unitAdd(W, Object.assign({}, env, { semi: 7 }), POD, 'wing');
    check(engs(W) === '1 wing, 2 wing/side<1, 3 wing<1, 4 wing/side<3', '6 a pair added to a wing twin starts identical to Engine 1', engs(W)); }
  { const L = { engOn: 1, engMount: 0 }; let n = 0, r; while ((r = PT.unitAdd(L, Object.assign({}, env, { semi: 60 }), POD, 'wing')) > 0 && n < 40) n++;
    check(r === -1 && PT.engineCount(L) === 19, '6 twenty engines at most: a pair that would make twenty-one is refused', PT.engineCount(L) + ' ' + r); }
  { const src = ['index.html', 'dev.html'].map(f => path.join(T, '..', f)).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8'));
    const own = fs.readFileSync(path.join(T, '_cage_parts.js'), 'utf8').match(/^function \w+/gm), twice = own.filter(d => src[0].split('\n').filter(l => l.startsWith(d + '(')).length > 1);
    check(own.length > 20 && !twice.length, '6 no function of the parts file is defined again in the built page (the later one would win without a word)', twice.join(', ')); }
  { const Q = { engOn: 1, engMount: 4, cowlOn: 1 }, e2 = Object.assign({}, env, { boom: 1.37 }); PT.unitAdd(Q, e2, POD, 'pylonBody'); PT.unitSet(Q, 2, 'kind', 'wing', e2, POD);
    check(PT.engUnitsOf(Q)[2].stack === 'pull' && PT.engineCount(Q) === 4, '6 a pylon pusher moved to the wing starts as the wing does, pulling, one each side', names(Q));
    PT.unitSet(Q, 2, 'kind', 'pylonBody', e2, POD); PT.unitSet(Q, 2, 'behind', true, e2, POD); PT.unitSet(Q, 2, 'kind', 'wing', e2, POD); const u = PT.engUnitsOf(Q)[2];
    check(u.stack === 'both' && u.at[0] * env.semi >= 1.37 + env.R, '6 a push-pull moved to the wing stands outboard of the booms', names(Q) + ' ' + u.at); }
  // 7 the engine behind another: its rows start from the front one's, are saved, and go where it goes
  { const Q = { engOn: 1, engMount: 0, cowlOn: 1, cw_cowlLen: 0.6 }, rk = (X, n) => Object.keys(X).filter(k => k.startsWith('eu' + n + '_'));
    PT.unitAdd(Q, env, POD, 'pylonBody'); PT.unitSet(Q, 1, 'behind', true, env, POD); Q.eu2_cw_cowlLen = 0.81;
    check(engs(Q) === '1 nose, 2 pylonBody*<1, 3 pylonBody/behind/push<2', '7 one behind it, pushing: the front one pulls, the new one is identical to it', engs(Q));
    check(PT.unitP(Q, 2).cw_cowlLen === 0.81, '7 ...and wears what it wears');
    PT.unitOwn(Q, 2, true);
    check(Q.eu3_own === 1 && Q.eu3_cw_cowlLen === 0.81 && PT.unitP(Q, 2).engMount === PT.unitP(Q, 1).engMount, '7 its own cowl starts from the front engine\'s, on the same mount', rk(Q, 3).length + ' rows');
    Q.eu3_cw_cowlLen = 0.44;
    check(PT.unitP(Q, 2).cw_cowlLen === 0.44 && PT.unitP(Q, 1).cw_cowlLen === 0.81 && PT.unitP(Q, 0).cw_cowlLen === 0.6, '7 each of the three engines reads its own row');
    const G1 = require(path.join(T, '_cage_gen.js')), B = G1.cageFromSpec({ cage: JSON.parse(JSON.stringify(G1.cageToSpec(Q))) });
    check(B.eu3_cw_cowlLen === 0.44 && rk(B, 3).length === rk(Q, 3).length && engs(B) === engs(Q), '7 saved and loaded: every one of its rows, the absent ones too', rk(B, 3).length + ' of ' + rk(Q, 3).length);
    { const D = Object.assign({}, Q); PT.unitSet(D, 1, 'mirror', true, env, POD);
      check(engs(D) === '1 nose, 2 pylonBody*<1, 3 pylonBody/side<2, 4 pylonBody/behind/push*<2, 5 pylonBody/side/push<4' && PT.unitP(D, 4).cw_cowlLen === 0.44 && PT.unitP(D, 2).cw_cowlLen === 0.81,
        '7 one on each side: the other side is identical to this one, front and behind', engs(D));
      PT.unitSet(D, 1, 'mirror', false, env, POD); check(engs(D) === engs(Q) && D.eu3_cw_cowlLen === 0.44, '7 ...and back', engs(D)); }
    { const D = Object.assign({}, Q); PT.unitRemove(D, 0); check(engs(D) === '1 pylonBody, 2 pylonBody/behind/push*<1' && D.eu2_cw_cowlLen === 0.44 && D.cw_cowlLen === 0.81, '7 the engine before them removed: both keep the cowls they wore', engs(D)); }
    { const D = Object.assign({}, Q); PT.unitRemove(D, 2); check(engs(D) === '1 nose, 2 pylonBody*<1' && !rk(D, 3).length, '7 the one behind removed: it goes alone, no row left', engs(D)); }
    PT.unitSet(Q, 1, 'behind', false, env, POD); check(!rk(Q, 3).length && PT.engineCount(Q) === 2, '7 the switch off: no row left', rk(Q, 3).join(' '));
    PT.refreshUnitParts(Q); check(!PT.partByKey['engine#3'] && PT.partByKey['cowl#2'], '7 ...and none in the tree');
    PT.refreshUnitParts({ engOn: 1, engMount: 0 }); }
  const G = require(path.join(T, '_cage_gen.js')), back = G.cageFromSpec({ cage: JSON.parse(JSON.stringify(G.cageToSpec(P))) });
  check(names(back) === names(P) && engs(back) === engs(P), '6 saved and loaded: the same engines', engs(back));
  const Q2 = PT.unitP(P, 2), Q0 = PT.unitP(P, 0);
  check(Q2.engMount === 3 && Q0.engMount === 0 && Q2.unitKind === 'wing' && P.engMount === 4, '6 each engine reads its own mount, the body keeps both its ends');
  P.eu3_cw_cowlLen = 0.77; PT.unitRemove(P, 1);
  check(engs(P) === '1 nose, 2 wing*<1, 3 wing/side<2' && P.eu2_cw_cowlLen === 0.77 && !Object.keys(P).some(k => /^eu4_/.test(k)),
    '6 Remove: the ones after it move up with their own rows, no key left', engs(P));
  PT.unitRemove(P, 0);
  check(P.cw_cowlLen === 0.77 && engs(P) === '1 wing, 2 wing/side<1' && !Object.keys(P).some(k => /^eu1_(own|cw_)/.test(k)), '6 Engine 1 removed: the next is Engine 1 and keeps the cowl it wore', engs(P));
  check(!PT.unitRemove(P, 0) && !PT.unitRemove(P, 1), '6 the last mounting point cannot be removed');
  P.engMount = 0;
  check(PT.unitsReconcile(P) && names(P) === 'Engine 1 · nose · puller' && !Object.keys(P).some(k => /^eu/.test(k)), '6 an engine tile picked: the list gives way, no key left', Object.keys(P).length + ' ' + n0);
  // the core: any mounts in any number, each entry its unit's; the old lists as they were
  const C = require(path.join(T, 'flight_core.js')), b = C.GEN_DEFAULT, E = L => Object.assign(JSON.parse(JSON.stringify(b)), { engines: L.map(e => Object.assign({ type: 'a65_sensenich74', place: { dx: 0, dy: 0 } }, e)) });
  const say = d => d.params.nEngines + ' ' + JSON.stringify(d.refs.engineOf);
  const d1 = C.buildGen(E([{ mount: 'wing', unit: 0, z: 1.8 }, { mount: 'wing', unit: 0, z: 1.8 }, { mount: 'nose', unit: 1 }, { mount: 'wingTop', unit: 2, pylonAt: 'roof', pylon: 0.9 }, { mount: 'nose', unit: 3 }]));
  check(d1.params.nEngines === 4 && [0, 1, 2, 3].every(i => d1.refs.engineOf.includes(i)) && d1.nodes.every(n => n.p.every(isFinite) && n.m > 0),
    '6 the core flies a nose, a wing pair and a pylon, each on its own nodes; a second nose engine is dropped', say(d1));
  // THE ENGINE'S NUMBER: what the tree calls it, whatever the order the engines were added in (the core holds the nose first)
  { const N = require(path.join(T, '..', 'src/core/50_model_codec.js')), w = u => [{ mount: 'wing', unit: u, z: 1.8 }, { mount: 'wing', unit: u, z: 1.8 }], nose = u => ({ mount: 'nose', unit: u }), top = u => ({ mount: 'wingTop', unit: u, pylonAt: 'roof', pylon: 0.9 });
    const at = d => N.engOrder(d.params.engines).map(i => { const m = d.refs.engine.filter((q, k) => d.refs.engineOf[k] === i), z = m.reduce((a, q) => a + d.nodes[q].p[2], 0) / (m.length || 1); return Math.abs(z) < 0.3 ? 'C' : z > 0 ? 'L' : 'R'; }).join('');
    const rows = [[[nose(0), ...w(1)], 'CLR'], [[...w(0), nose(1)], 'LRC'], [[top(0), ...w(1), nose(2)], 'CLRC']].map(([l, want]) => { const d = C.buildGen(E(l)), s2 = C.buildGen(d.spec || E(l)); return [at(d), want, at(s2), (d.params.engines[0] || {}).no]; });
    check(rows.every(r => r[0] === r[1] && r[2] === r[1]) && rows[0][3] === undefined && rows[1][3] === 2 && rows[2][3] === 3, '6 a nose engine added after the wing engines: the levers count as the list does, loaded again too', JSON.stringify(rows)); }
  const d2 = C.buildGen(E(Array.from({ length: 24 }, (_, k) => ({ mount: 'wing', unit: Math.min(9, k >> 1), z: 1.2 + 0.15 * (k >> 1) }))));
  check(d2.params.nEngines === 20, '6 twenty engines at most, never half a pair', say(d2));
  // the side's name: model +z is port (the red light's wing), so side -1 (z < 0) is the starboard engine - the engines menu, the disc's label, the check's words
  { const rd = f => fs.readFileSync(path.join(T, '..', f), 'utf8'), bad = /side < 0 \? '( · |the )?port/;
    const z = d1.refs.engineOf.map((e, i) => [e, d1.nodes[d1.refs.engine[i]].p[2]]).filter(x => Math.abs(x[1]) > 1), sd = d1.params.engines;
    check(!bad.test(rd('src/viewer/app.js')) && !bad.test(rd('src/core/64c_gen_aids.js')) && z.length >= 2 && z.every(([e, v]) => Math.sign(v) === sd[e].side), '6 port is +z, as the red light says: no place names side -1 port', JSON.stringify(z)); }
  // the levers reach the aeroplane without the menu opened first, and the player's menu has the page (the copy's own click, 20 Dec)
  { const A = fs.readFileSync(path.join(T, '..', 'src/viewer/app.js'), 'utf8');
    check(/INP\.engTouched\(\) && !Array\.isArray\(sim\.ctl\.eng\)/.test(A) && /add\(\{ k: 'engines'[^\n]*FL_BUILD\.engines\(body\)/.test(A) && !/isBound\('eng'/.test(A), '6 an engine lever under a hand makes the levers; Engines is a page of the flight menu');
    // E3: the levers on the screen and the menu's go through one door
    check(/csEngines\(E, c, put\)/.test(A) && /E = engLever, lever = engLeverSet/.test(A) && /id="csEng"/.test(fs.readFileSync(path.join(T, '..', 'src/viewer/body.html'), 'utf8')), '7 a lever an engine on the flight screen, the same one as the menu\'s'); }
  // the wing engine's bearer, placed or fixed (bearerRows above; --selftest-bearer breaks it three ways)
  for (const [ok, line, why] of bearerRows(C)) check(ok, line + ': ' + why);
  const d3 = C.buildGen(E([{ mount: 'nose' }, { mount: 'wingTop' }]));
  check(d3.params.nEngines === 1, '6 a list with no unit in it is clamped as it always was', say(d3));
}

// ---- 5 the official cards, A/B ------------------------------------------------------------------------------------
(async () => {
if (NO_AB) console.log('SKIP 5 the official cards A/B (--no-ab)');
else {
  const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
  const OFF = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'official_planes.json'), 'utf8')).rows;
  const cards = OFF.map(n => LIST.find(p => p.n === n)).filter(Boolean).map(p => ({ label: '#' + p.n + ' ' + p.name, file: p.file }));
  check(cards.length === OFF.length && cards.every(c => c.file && fs.existsSync(path.join(ROOT, c.file))),
    '5 every official row has its card file (' + cards.length + ' of ' + OFF.length + ')', cards.filter(c => !c.file || !fs.existsSync(path.join(ROOT, c.file))).map(c => c.label).join(', '));
  // the engine layouts, on the Cessna floats (a high wing: every mount has its wing; the rows as the tiles write them)
  const FLOATS = 'bugReports/cessnaFloatsWOrks.json';
  const PYL = { wgPos: 0, cowlOn: 0, engPylonH: 1.0 };
  const LAYOUTS = [
    ['back', { engMount: 1, rearAperture: 1 }], ['double pylon on the wing', Object.assign({ engMount: 2 }, PYL)],
    ['pylon on the wing', Object.assign({ engMount: 2, engPylonForm: 1 }, PYL)], ['pylon on the fuselage', Object.assign({ engMount: 2, engPylonAt: 1 }, PYL)],
    ['wing pair', { engMount: 3 }], ['wing pair on its skin, lifted', { engMount: 3, engNacOver: 1, engNacLift: 0.3 }],
    ['rear fuselage stubs', { engMount: 3, engNacOver: 2 }], ['push-pull', { engMount: 4, rearAperture: 1 }],
    ['three', { engMount: 5 }], ['four', { engMount: 6 }], ['tandem', Object.assign({ engMount: 7 }, PYL)],
    ['fin', { engMount: 8 }], ['fin, nacelle', { engMount: 8, engFinFwd: 0.4 }],
  ].map(([label, cage]) => ({ label: 'layout ' + label, raw: (() => {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, FLOATS), 'utf8')), sp = j.spec || j;
    sp.cage = Object.assign({}, sp.cage, cage);
    return j;
  })() }));
  // HEAT-NET ADVISORY: THE KEYS THE A/B LETS GO, BY NAME (A0 23 Dec: a gate must not follow a core mistake) - the ring, the
  // gap's band, the gill plate, on the cowl and on each unit. The core's list must be exactly these and its function must
  // drop exactly these, on a block that carries real keys beside them; a real key slipped into the list turns this red
  {
    const C = require(path.join(T, 'flight_core.js'));
    const EXPECT = ['band', 'gillsPlate', 'ring'];
    const probe = { face: 0.02, exit: 0.01, gills: 0.006, scoop: 0.003, ring: 0.03, band: 0.01, gillsPlate: 0.06,
                    units: [{ face: 0.01, exit: 0.005, ring: 0.02, band: 0.004, gillsPlate: 0.03 }] };
    const dropsOnly = () => {
      if (typeof C.genHeatAdviceOff !== 'function' || !Array.isArray(C.GEN_HEAT_ADVICE_KEYS)) return false;
      const o = C.genHeatAdviceOff(probe), gone = (b, ob) => Object.keys(b).filter(k => k !== 'units' && !(k in ob)).sort().join();
      return C.GEN_HEAT_ADVICE_KEYS.slice().sort().join() === EXPECT.join()
        && gone(probe, o) === EXPECT.join() && gone(probe.units[0], o.units[0]) === EXPECT.join();
    };
    const okList = dropsOnly();
    check(okList, '5 the A/B leaves out only the advisory air model\'s measured keys (' + EXPECT.join(', ') + '), on the cowl and each unit - the core\'s list is exactly these',
      'the core: ' + (Array.isArray(C.GEN_HEAT_ADVICE_KEYS) ? C.GEN_HEAT_ADVICE_KEYS.join(', ') : 'none'));
    // NEGATIVE-VERIFIED: the face (a real inlet) slipped into the core's list turns the row above red - and a real face
    // change would then hash the same on both sides, unseen by the A/B
    let caught = false;
    if (okList) {
      C.GEN_HEAT_ADVICE_KEYS.push('face');
      const blind = JSON.stringify(C.genHeatAdviceOff(probe)) === JSON.stringify(C.genHeatAdviceOff(Object.assign({}, probe, { face: 0.05 })));
      caught = !dropsOnly() && blind;
      C.GEN_HEAT_ADVICE_KEYS.pop();
    }
    check(caught && dropsOnly(), '5 NEG: the face added to the core\'s list turns the row above red (and would have hidden a real inlet change from the A/B); restored');
  }
  // the base copies of the layers the units changed
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engunits_base_'));
  let baseOk = true;
  for (const f of E0_LAYERS) {
    try { fs.writeFileSync(path.join(dir, f), execFileSync('git', ['show', BASE + ':flyDiy/tools/' + f], { cwd: REPO, maxBuffer: 64 << 20 })); }
    catch (e) { baseOk = false; }
  }
  if (check(baseOk, '5 the base layers (' + BASE + ': ' + E0_LAYERS.join(', ') + ') load from git', 'git show failed')) {
    // (a POOL of --jobs workers, default 2 - the CPU token's count: each card's two sides are two jobs; the chain's own
    // cache keys on the layers read, so a second run with nothing changed answers from it)
    const { spawn } = require('child_process');
    const work = job => new Promise(res => {
      const ch = spawn(process.execPath, [__filename, '--worker'], { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
      let o = '';
      ch.stdout.on('data', d => { o += d; });
      ch.on('close', () => { try { res(JSON.parse(o.slice(o.indexOf('\u0001') + 1))); } catch (e) { res({ err: 'worker: ' + o.slice(-200) }); } });
      ch.stdin.end(JSON.stringify(job));
    });
    const all = cards.concat(LAYOUTS), jobs = [];
    for (const c of all) for (const ov of [null, dir]) jobs.push({ c, job: { raw: c.raw, file: c.file, ov } });
    // WS-518: the Dart 40 again, this tree with its spec back, and both sides with its scoop-2 rows off (after the pairs)
    const w518 = all.find(c => c.file === WS518.file), w518at = jobs.length;
    if (w518) {
      const off = JSON.parse(fs.readFileSync(path.join(ROOT, WS518.file), 'utf8')), osp = off.spec || off;
      osp.cage = Object.assign({}, osp.cage, { cw_scoop2On: 0 });
      jobs.push({ c: w518, job: { file: WS518.file, ov: null, spec: 1 } }, { c: w518, job: { raw: off, ov: null, spec: 1 } }, { c: w518, job: { raw: off, ov: dir, spec: 1 } });
    }
    const t0 = Date.now(), res = new Array(jobs.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(JOBS, jobs.length) }, async () => {
      while (next < jobs.length) { const i = next++; res[i] = await work(jobs[i].job); }
    }));
    // E1m (20 Dec, "bolted where they are drawn"): an engine on a fuselage pylon or the rear stubs tells the frame where its
    // mount stands, engines[].mountX. These two layouts have it, by name, and nothing else of their spec moved; no card may
    const E1M = ['layout pylon on the fuselage', 'layout rear fuselage stubs'], e1m = [];
    const diff = [], errd = [], broke = [], carried = [];
    const FIXED = /no fin to stand on|no wing to sit on|the over-the-wing mount needs|not drawn/;
    for (let i = 0; i < all.length; i++) {
      const c = all[i], A = res[2 * i], B = res[2 * i + 1];
      if (A.err || B.err) { broke.push(c.label + (A.err ? ' (THIS TREE): ' : ' (only with the base\'s layers): ') + (A.err || B.err)); continue; }
      if (A.h !== B.h) { if (E1M.includes(c.label) && A.h2 === B.h2) e1m.push(c.label); else diff.push(c.label); }
      if (A.carried) carried.push(c.label);
      const ea = A.errors.join('\n'), eb = B.errors.join('\n');
      if (ea !== eb && !(A.errors.filter(e => !FIXED.test(e)).join('\n') === B.errors.filter(e => !FIXED.test(e)).join('\n'))) errd.push(c.label);
      if (VERBOSE) console.log('     ' + c.label + ': ' + A.h.slice(0, 10) + (A.h === B.h ? ' = ' : ' != ') + B.h.slice(0, 10) + (ea !== eb ? '  (errors: ' + A.errors.join(' | ') + ' / base ' + B.errors.join(' | ') + ')' : ''));
    }
    // WS-518: the Dart 40 is counted by its exact rule, not by its whole-spec hash (named; the rule's three rows below)
    let w518ok = false;
    if (w518) {
      const ON = res[w518at], OFF = res[w518at + 1], OFFB = res[w518at + 2], bad = [ON, OFF, OFFB].find(r => !r || r.err);
      if (check(!bad, '5 WS-518: #124 Dart 40 loads with scoop 2 on and off, both sides', bad && (bad.err || 'no result'))) {
        const r1 = check(OFF.h === OFFB.h, '5 WS-518 (1): #124 Dart 40 with its scoop-2 rows off is byte-identical to the base (' + WS518.commit + ')',
          'this tree ' + OFF.h.slice(0, 10) + ' / base ' + OFFB.h.slice(0, 10) + ': ' + specDiff(OFF.spec, OFFB.spec).slice(0, 6).join(', '));
        const mv = ws518Moves(ON.spec, OFF.spec);
        const r2 = check(mv.ok, '5 WS-518 (2): scoop 2 on moves only ' + WS518.moves.join(', '), 'moved: ' + mv.d.join(', '));
        const c = ON.spec.cooling || {};
        const r3 = check(ws518Pin(ON.spec), '5 WS-518 (3): scoop 2 on gives the card\'s own scoop ' + WS518.pin.scoop + ', scoopAlt ' + WS518.pin.scoopAlt + ', ' + WS518.pin.scoopN + ' mouths',
          'scoop ' + c.scoop + ', scoopAlt ' + c.scoopAlt + ', scoopN ' + c.scoopN);
        // NEG (the rule's teeth, on the spec just loaded): one mouth more or fewer breaks (3); any other field moved breaks (2)
        const neg = d => { const s = JSON.parse(JSON.stringify(ON.spec)); s.cooling = Object.assign({}, s.cooling); return Object.assign(s.cooling, { scoopN: 3 + d, scoop: +(WS518.pin.scoop / 3 * (3 + d)).toFixed(5) }) && s; };
        const other = JSON.parse(JSON.stringify(ON.spec)); other.cooling = Object.assign({}, other.cooling, { face: (+other.cooling.face || 0) + 1e-5 });
        check(!ws518Pin(neg(1)) && !ws518Pin(neg(-1)) && !ws518Moves(other, OFF.spec).ok && ws518Moves(neg(1), OFF.spec).ok,
          '5 WS-518 NEG: scoopN +/-1 fails (3), cooling.face moved by 1e-5 fails (2)');
        w518ok = r1 && r2 && r3;
        const di = diff.indexOf(w518.label);
        if (di >= 0 && w518ok) diff.splice(di, 1);
      }
    }
    // NEG for the strips (* A0 REDS 25 Dec): a MOVED value is never stripped - two cages that differ only by one stripped key
    // away from its default still hash apart after the strip (WS-482's s1_agBend 85, WS-610a's wgStrutSta 0.3); at the default, they hash alike
    { const Hc = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex'), base0 = { cowlOn: 1, wgStruts: 1, gearKind: 0 };
      const pair = (k, v) => Hc(stripDefaults(Object.assign({}, base0, { [k]: v }))) !== Hc(stripDefaults(Object.assign({}, base0)));
      const alike = (k, v) => Hc(stripDefaults(Object.assign({}, base0, { [k]: v }))) === Hc(stripDefaults(Object.assign({}, base0)));
      check(pair('s1_agBend', 85) && pair('wgStrutSta', 0.3) && alike('s1_agBend', 90) && alike('wgStrutSta', 0.5),
        '5 NEG the strips: a moved s1_agBend (85) or wgStrutSta (0.3) still shows after the strip; only the defaults (90, 0.5) go'); }
    const n = cards.length + LAYOUTS.length;
    check(!broke.length, '5 every card and layout loads through the game\'s chain, both sides', broke.slice(0, 3).join(' | '));
    check(!diff.length, '5 THE OFFICIAL CARDS: the spec the game flies is byte-identical to the base, ' + (n - diff.length - e1m.length - broke.length) + ' of ' + n +
      ' (' + cards.length + ' official planes + ' + LAYOUTS.length + ' engine layouts' + (w518ok ? '; #124 Dart 40 by its WS-518 rule' : '') + '), ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s', diff.slice(0, 6).join(', '));
    check(E1M.every(l => e1m.includes(l)), '5 E1m: the fuselage pylon and the rear stubs differ by engines[].mountX and nothing else', 'found: ' + (e1m.join(', ') || 'none'));
    check(!errd.length, '5 the join\'s errors are the base\'s, but for the lost-engine reasons E0 fixed', errd.slice(0, 4).join(', '));
    check(!carried.length, '5 no card\'s spec carries a cage engUnits', carried.join(', '));
  }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
}

console.log(fails ? '\nGATE ENGUNITS: FAIL (' + fails + ')' : '\nGATE ENGUNITS: PASS');
process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL the gate threw: ' + (e && e.stack || e)); console.log('\nGATE ENGUNITS: FAIL (thrown)'); process.exit(1); });
