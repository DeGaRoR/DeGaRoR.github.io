#!/usr/bin/env node
// GATE BENCH — THE TEST SECTION EXPLAINS ITSELF AND KEEPS ITS WORD (G208).
//
//   node tools/_bench_check.js            -> "GATE BENCH: PASS|FAIL"
//   node tools/_bench_check.js --selftest -> negative verification
//
// The user, 2026-09-07: "there are titles cut with no tooltip, I have no idea
// what they mean" / "The plane should keep its certifications, unless
// something changes in there" / "1 small sticker per passed test". Three
// promises, three rows of checks, all provable in node without a canvas:
//
//   THE SHEET   every row app.js prints on the plaque has an explanation in
//               plaque.js, every section heading has its line, the bounds
//               table kept its thresholds, and the band bar's marker never
//               leaves the bar for any value in either direction.
//   THE WORD    the fingerprint ignores paint, finish and meta, the looks
//               inside energy and systems, the cage's state and view rows,
//               a row at its default and the key order — and nothing else:
//               recolouring keeps a certificate, moving the wing loses it.
//               The hash is stable across runs (a certificate saved today
//               must match the same build tomorrow), and survives a save
//               envelope's round trip (A9: it did not, for a row any update
//               adds).
//   THE STRIP   the run card's phase strip knows every phase the test pilot
//               can be in; the stickers draw on a stub context without
//               throwing, land on their own page, and the shader has the
//               slot they take (AERO_MAXD >= 7, the hook in aeroDecalsFor);
//               the manifest carries the new files.
//
// NEGATIVE-VERIFIED: --selftest feeds a sheet with an unexplained row, a
// fingerprint that would count paint, and a phase the strip does not know,
// and requires each to be caught.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SELF = process.argv.includes('--selftest');
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log('  FAIL ' + msg); } else console.log('  ok   ' + msg); };

// the three modules, loaded as CommonJS (they export when `module` exists)
// (G3780: with the certificate's rule from the built core, as the page has it: certMajorOf / certStrip / ... globals)
let CORE = null; try { CORE = require(path.join(ROOT, 'tools', 'flight_core.js')); } catch (e) {}
const RULE = CORE && CORE.certMajorOf ? { certMajorOf: CORE.certMajorOf, certStrip: CORE.certStrip, certGroupsChanged: CORE.certGroupsChanged,
                                          certChangeLine: CORE.certChangeLine } : {};
function load(f) {
  const src = rd(f);
  const m = { exports: {} };
  vm.runInNewContext(src, Object.assign({ module: m, exports: m.exports, console, Math, JSON,
    parseFloat, isFinite, Number, String, Array, Object, Uint8ClampedArray,
    Infinity, setTimeout, clearTimeout, setInterval, clearInterval, performance,
    Date, Symbol }, RULE));
  return m.exports;
}
const PL = load('src/viewer/plaque.js');
const BE = load('src/viewer/bench.js');
const ST = load('src/viewer/stickers.js');
const APP = rd('src/viewer/app.js');
const PILOT = rd('src/core/43_pilot.js');   // G1940: THE PILOT (the test pilot, 41, retired)
const SKIN = rd('src/viewer/aeroskin.js');
const BUILD = rd('tools/build.js');

// ---- THE SHEET -----------------------------------------------------------
console.log('THE SHEET');
{
  // every literal label drawPlaque prints, from app.js's own source
  const fn = APP.slice(APP.indexOf('function drawPlaque'), APP.indexOf('let gInd = null'));
  const labels = new Set(), heads = new Set();
  for (const m of fn.matchAll(/\bR\('([^']+)'/g)) labels.add(m[1]);
  for (const m of fn.matchAll(/\bH\('([^']+)'/g)) heads.add(m[1].replace(/\s*\(.*$/, ''));
  // rows whose label is a variable (the bay's own name, the vessel's) hand
  // their explanation over directly; they are not literals and not here
  ok(labels.size >= 30, 'drawPlaque prints ' + labels.size + ' literal rows');
  const missing = [...labels].filter(l => !PL.PLAQUE_WHY[l]);
  ok(!missing.length, 'every row has an explanation' + (missing.length ? ': missing ' + missing.join(', ') : ''));
  const hmiss = [...heads].filter(h => !PL.PLAQUE_SECTIONS[h]);
  ok(heads.size >= 7 && !hmiss.length, 'every section heading has its line' + (hmiss.length ? ': missing ' + hmiss.join(', ') : ''));
  const dyn = fn.match(/H\(s\.energyKind === 'battery' \? '([^']+)' : '([^']+)'\)/);
  ok(dyn && PL.PLAQUE_SECTIONS[dyn[1]] && PL.PLAQUE_SECTIONS[dyn[2]], 'the energy section\'s two headings are explained');
  // the thresholds, unchanged from app.js's table before G208
  const B = PL.PLAQUE_BOUNDS;
  ok(B['climb'].lo === 0.5 && B['climb'].badAtLo === true, 'climb bound 0.5 m/s, red below it');
  ok(B['take-off run'].hi === 500 && B['take-off run'].badHi === 1100, 'take-off run 500 / 1100 m');
  ok(B['static margin'].lo === 0.05 && B['static margin'].badLo === 0, 'static margin 0.05 / 0');
  ok(B['crosswind limit'].lo === 4 && B['crosswind limit'].badLo === 2, 'crosswind 4 / 2 m/s');
  ok(B['prop clear'].lo === 0.12 && B['prop clear'].badLo === 0.05, 'prop clearance 0.12 / 0.05 m');
  // the corners are gone from the plaque and the bench check
  ok(!/forward corner|aft corner/.test(fn), 'the four loading corners left the plaque');
  ok(/genShakedown\(def, \{ corners: false \}\)/.test(APP), 'the bench check runs without the corners');
  // judge agrees with the bound text in every zone
  ok(PL.plaqueJudge('climb', 0.2) === 'bad' && PL.plaqueJudge('climb', 0.7) === '', 'judge: climb');
  ok(PL.plaqueJudge('take-off run', 600) === 'warn' && PL.plaqueJudge('take-off run', 1200) === 'bad', 'judge: take-off run');
  ok(PL.plaqueJudge('static margin', -0.1) === 'bad' && PL.plaqueJudge('static margin', 0.03) === 'warn'
     && PL.plaqueJudge('static margin', 0.2) === '', 'judge: static margin');
  // the band bar: the marker stays on the bar and moves the right way
  let inBar = true, mono = true;
  for (const lab in B) {
    const b = B[lab];
    let last = null;
    for (let v = -1e4; v <= 1e4; v = v === 0 ? 1e-3 : v * (v < 0 ? 0.5 : 2)) {
      const p = PL.plaqueBandPos(b, v);
      if (!p || !(p.pos >= 0 && p.pos <= 1)) inBar = false;
      if (p && last != null) {
        // the marker rises with the value on every row: ok sits right on
        // a `lo` row and left on a `hi` row, and that is the bar's own colouring
        if (p.pos - last < -1e-9) mono = false;
      }
      if (p) last = p.pos;
      if (v > 0 && v > 1e4) break;
    }
    // the zone the bar names is the zone judge names
    for (const v of [-1, 0, 0.01, 0.1, 1, 10, 100, 1000, 2000]) {
      const p = PL.plaqueBandPos(b, v), j = PL.plaqueJudge(lab, v) || 'ok';
      if (p && p.zone !== j) { inBar = false; console.log('    zone mismatch ' + lab + ' ' + v + ': bar ' + p.zone + ' judge ' + j); }
    }
  }
  ok(inBar, 'the band bar\'s marker stays on the bar and its zone is the judge\'s');
  ok(mono, 'the marker moves monotonically with the value');
  // a sheet renders: rows, headings, hover text, no unexplained row
  const S = PL.plaqueSheet();
  S.H('weights'); S.R('empty', '210 kg'); S.R('climb', '0.3 m/s', 'bad');
  const html = S.html();
  ok(/class="ph"/.test(html) && /class="pr has"/.test(html) && /class="pr bad has"/.test(html), 'the sheet renders headings and rows');
  ok(/data-tip="[^"]*power against weight/.test(html), 'a red row carries its fix in the hover text');
  ok(/class="pb up"/.test(html), 'a judged row carries its band bar');
  ok(S.missing.length === 0, 'no row went unexplained');
}

// ---- THE WORD ------------------------------------------------------------
console.log('THE WORD');
{
  const spec = { wings: [{ span: 10, chord: 1.6 }], cabin: { seats: 2 }, gear: { type: 'taildragger' },
                 paint: { base: 0xf2c437, trim: 0x1b3a5c }, finish: { sections: { skin: { fin: 'dope' } } },
                 meta: { name: 'A', reg: 'F-PGAR' }, cage: { waistY: 0.5 } };
  const f0 = BE.benchFingerprint(spec);
  const re = JSON.parse(JSON.stringify(spec));
  re.paint.base = 0x102030; re.finish.sections.skin.fin = 'alclad'; re.meta.name = 'B';
  ok(BE.benchFingerprint(re) === f0, 'a new colour, a new finish and a new name keep the fingerprint');
  const wg = JSON.parse(JSON.stringify(spec)); wg.wings[0].span = 10.5;
  ok(BE.benchFingerprint(wg) !== f0, 'a longer wing changes it');
  const cg = JSON.parse(JSON.stringify(spec)); cg.cage.waistY = 0.55;
  ok(BE.benchFingerprint(cg) !== f0, 'a cage row changes it');
  ok(/^[0-9a-f]{8}$/.test(f0) && BE.benchFingerprint(spec) === f0, 'the hash is eight hex digits and stable');
  ok(BE.benchHash('') === '811c9dc5' && BE.benchHash('a') === 'e40c292c', 'FNV-1a reference values');
  ok(JSON.stringify(BE.BENCH_COSMETIC) === '["paint","finish","meta","cooling"]', 'the cosmetic set is paint, finish, meta (+ ENGINE-COOLING\'s measured cooling)');
  // THE SECOND SCHEME (A9): what weighs nothing and what a builder did not
  // move is not the aeroplane
  {
    const D = { waistY: 0.5, wgSpan: 9.0, lightOn: 0, zzNew: 0.42 };
    const s2 = { wings: [{ span: 10 }], energy: { hue: 0.1, tint: '#abc', finish: 'gloss', vessels: [{ capacity: 40, hue: 0.2, tint: '#123', finish: 'matt' }] },
                 systems: { avionics: 'basic', look: { bezel: 1, sw: 0 } },
                 cage: { waistY: 0.5, wgSpan: 9.4, lightOn: 0, _viewLoops: 0, explodeD: 0, cabOcc: 0, paxOcc2: 0, li_reflect: 1, accDetail: 2, li_flood: 0, li_nav: 0, li_floodFit: 1 } };
    const g0 = BE.benchFingerprint(s2, D);
    const v = (mut, same, label) => { const c = JSON.parse(JSON.stringify(s2)); mut(c); ok((BE.benchFingerprint(c, D) === g0) === same, label); };
    v(c => { c.energy.hue = 0.9; c.energy.tint = '#000'; c.energy.finish = 'matt'; c.energy.vessels[0].hue = 0.7; c.energy.vessels[0].tint = '#fff'; }, true, 'a tank hue, tint or finish keeps it');
    v(c => { c.systems.look = { bezel: 3, sw: 2 }; }, true, 'the panel bezel keeps it');
    v(c => { c.cage.lightOn = 1; c.cage.cabOcc = 1; c.cage.paxOcc2 = 1; c.cage._viewLoops = 1; c.cage.explodeD = 0.4; c.cage.li_reflect = 0; c.cage.accDetail = 0; }, true, 'the lights, who is aboard, a view toggle and a look row keep it');
    v(c => { c.cage.li_flood = 1; c.cage.li_nav = 1; }, true, 'a light switched on (the cabin flood, the nav lights) keeps it (G3449)');
    v(c => { c.cage.li_floodFit = 0; }, true, 'a lamp taken out (li_floodFit) keeps it (G3780 R2: lamps fitted are minor)');
    v(c => { c.cage.whSlick = 1; }, true, 'a smooth tundra tread (whSlick) keeps it (G3852: drawing only)');
    v(c => { c.cage.whTread = 1; }, false, 'whTread off its default still changes it (G3852: every file signed it)');
    v(c => { c.cage.zzNew = 0.42; }, true, 'a cage row added at its default keeps it');
    v(c => { const o = {}; Object.keys(c.cage).reverse().forEach(k => o[k] = c.cage[k]); c.cage = o; }, true, 'the key order keeps it');
    v(c => { c.cage.waistY = 0.5 + 1e-12; }, true, 'a float printed to the last digit keeps it');
    v(c => { c.cage.zzNew = 0.5; }, false, 'a cage row moved off its default changes it');
    v(c => { c.cage.wgSpan = 9.0; }, false, 'a row put back to its default changes it (it was moved)');
    v(c => { c.energy.vessels[0].capacity = 60; }, false, 'a vessel capacity changes it');
    v(c => { c.systems.avionics = 'ifr'; }, true, 'the systems fit keeps it (G3780 R2: avionics and instruments are minor)');
    ok(BE.benchFingerprint(s2, null) !== g0 && /^[0-9a-f]{8}$/.test(BE.benchFingerprint(s2, null)), 'without defaults every row counts (a core-only caller)');
    // G3451 DASH-ARCH-SAVED: the switch to the arch keeps every fingerprint - with the page's defaults and without
    {
      const DD = Object.assign({}, D, { dashStyle: 1, dashLegs: 1, dashV: 1 });
      const mk = o => { const c = JSON.parse(JSON.stringify(s2)); Object.assign(c.cage, o); return c; };
      const same = (a, b) => BE.benchFingerprint(a, DD) === BE.benchFingerprint(b, DD) && BE.benchFingerprint(a, null) === BE.benchFingerprint(b, null);
      const boxOld = mk({ dashStyle: 0, dashLegs: 1 }), archOld = mk({ dashStyle: 1, dashLegs: 2 });
      const boxNew = mk({ dashStyle: 1, dashLegs: 1, dashV: 1, dashWas: 0, dashLegsWas: 1 });
      ok(same(boxNew, boxOld), 'a box build switched to the arch hashes as it was certified on the box (G3451)');
      ok(same(mk({ dashStyle: 1, dashLegs: 2, dashV: 1, dashWas: 1, dashLegsWas: 2 }), archOld), 'an arch build through the switch hashes as before');
      ok(same(mk({ dashStyle: 0, dashLegs: 1, dashV: 1, dashWas: 0, dashLegsWas: 1 }), boxNew) && same(mk({ dashStyle: 1, dashLegs: 0, dashV: 1, dashWas: 0, dashLegsWas: 1 }), boxNew),
         'after the switch the dash is a look: the box picked again, or other legs, keep it');
      ok(same(mk({ dashStyle: 1, dashLegs: 1, dashV: 1 }), mk({ dashStyle: 1, dashLegs: 1 })) && same(mk({ dashStyle: 0, dashLegs: 0, dashV: 1 }), mk({ dashStyle: 1, dashLegs: 1 })),
         'a build born after the switch hashes as an arch build did, whatever dash it wears');
      ok(!same(boxOld, archOld) && BE.benchFingerprint(boxOld, DD) !== BE.benchFingerprint(mk({ dashStyle: 1, dashLegs: 1 }), DD),
         'a cage from before the switch (no dashV) still hashes as it is (the box is not the arch there)');
      ok(!same(mk({ dashStyle: 1, dashLegs: 1, dashV: 1, dashWas: 0, dashLegsWas: 1, waistY: 0.6 }), boxNew), 'through the switch a real cage row still changes it');
    }
    ok(typeof BE.BENCH_FP_SCHEME === 'string' && /^f\d$/.test(BE.BENCH_FP_SCHEME), 'the scheme is named in the tag');
    ok(BE.benchCanon({ b: 1, a: [2, { d: 1, c: 2 }] }) === '{"a":[2,{"c":2,"d":1}],"b":1}', 'canonical JSON sorts keys at every depth');
  }
  ok(/G\.cageDefaults\(\)/.test(rd('src/viewer/bench.js')) && /cageDefaults: \(\) =>/.test(rd('src/viewer/garage.js')),
     'fpNow reads the default aeroplane garage.js publishes');
  // THE PHYSICS IS IN THE WORD (TAIL CHANTIER 2 P5, ruling (p)): the same
  // spec under another PHYSICS_V or GEN_SPEC_V is another fingerprint, and
  // the restore compares instead of stamping
  {
    const withV = pv => {
      const m = { exports: {} };
      vm.runInNewContext(rd('src/viewer/bench.js'), Object.assign({ module: m, exports: m.exports, console, Math, JSON,
        parseFloat, isFinite, Number, String, Array, Object, Uint8ClampedArray, Infinity,
        setTimeout, clearTimeout, setInterval, clearInterval, performance, Date, Symbol,
        GEN_SPEC_V: 8, PHYSICS_V: pv }, RULE));
      return m.exports.benchFingerprint(spec);
    };
    // G3780 CERT-RULE (the user 26 Oct "R1-R6 yes"): A GAME UPDATE IS NOT A CHANGE TO THE AEROPLANE - the major
    // fingerprint (f3) carries no version (R3 re-checks instead); the old f2 still folds them in (M1 recognises it)
    ok(withV(1) === withV(2) && withV(1) === f0, 'another PHYSICS_V is the same f3 fingerprint (R3: an update never withdraws - the row is held and said older, USER 2 Dec: on demand only)');
    const f2V = pv => { const m = { exports: {} }; vm.runInNewContext(rd('src/viewer/bench.js'), Object.assign({ module: m, exports: m.exports, console, Math, JSON,
        parseFloat, isFinite, Number, String, Array, Object, Uint8ClampedArray, Infinity, setTimeout, clearTimeout, setInterval, clearInterval,
        performance, Date, Symbol, GEN_SPEC_V: 8, PHYSICS_V: pv }, RULE)); return m.exports.benchFingerprintF2(spec); };
    ok(f2V(4) !== f2V(6), 'the OLD f2 still folds the versions in');
    ok(BE.benchF2Set(spec).has(f2V(4)) && BE.benchF2Set(spec).has(f2V(6)) && !BE.benchF2Set(wg).has(f2V(4)),
       'M1: an f2 certificate of this body under ANY past version is recognised (and not one of another body)');
  }
  // the bench source keeps the promises the comment makes
  const src = rd('src/viewer/bench.js');
  ok(/results\[id\]\.fp !== M\.fp/.test(src) && /unsupersede\(M\.fp\)/.test(src), 'the dirty hook compares the major fingerprint, and an undone change restores (G3780 R4)');
  ok(!/if \(results\[id\] && !results\[id\]\.stale && !results\[id\]\.fp\) results\[id\]\.fp = fp/.test(src) &&
     /certified before fingerprints/.test(src) && /benchF2Set\(L\.spec, L\.D\)/.test(src)
     && /older: \{ sv: r\.sv == null/.test(src) && !/setTimeout\(recheckUpdate/.test(src) && /r\.fps = BENCH_FP_SCHEME/.test(src),
     // (RE-PINNED 2 Dec - USER 2 Dec: on demand only, "Compute only on demand, show when outdated": R3 re-ran the bench check
     //  silently under another game version and suspended on a fail; the row is now held and SAID - `older` - the press confirms it)
     'the restore: held on the same aeroplane, held and said under another version (older: the press confirms it - USER 2 Dec: on demand only), an f2 of this body re-stamped (M1), an unstamped one withdrawn (M2)');
  ok(/stale: true/.test(src) && /withdrawn/.test(src), 'a withdrawn certificate is kept, struck through');
  ok(/r\.when = today\(\)/.test(src), 'every settled result is dated');
  ok(/trim: \(trimUse && f/.test(src), 'BENCH_STATE carries the advised trim only from a live, accepted flight');
  ok(/INP\.setTrim\(st\.trim\)/.test(APP), 'roll-out seeds the hand from the advised trim');
  ok(/report\.trimDe/.test(PILOT) && /trimAcc/.test(PILOT), 'the pilot publishes the trim it held');
  ok(BE.benchTrimWords(0) === 'neutral' && BE.benchTrimWords(0.06) === '3 clicks nose up'
     && BE.benchTrimWords(-0.02) === '1 click nose down', 'trim words in clicks of 0.02');
}

// ---- THE CERTIFICATE'S RULE (G3780, CERT-REVIEW §6.2: the keep / withdraw rows) ----------------------------------------
console.log('THE RULE');
if (!CORE || !CORE.certMajor) console.log('  skip  tools/flight_core.js not built');
else {
  const fx = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;
  const M0 = BE.benchMajor(fx, null);
  ok(M0 && /^[0-9a-f]{8}$/.test(M0.fp) && Object.keys(M0.groups).join() === 'structure,engine,gear,tail,wb', 'f3: the major fingerprint and its five groups (' + (M0 && M0.fp) + ')');
  const mut = f => { const c = JSON.parse(JSON.stringify(fx)); f(c); return BE.benchMajor(c, null); };
  // R2: minor, loading and measured rows never withdraw (CERT-REVIEW T3-T6)
  const keeps = [
    [c => { c.cabin = Object.assign({}, c.cabin, { pax: 1, occupied: [1, 1], pilots: 1 }); c.cage = Object.assign({}, c.cage, { paxOcc1: 1, cabOcc: 1 }); }, 'a passenger aboard (T4)'],
    [c => { c.cage = Object.assign({}, c.cage, { pilotWho: 2, crewOn: 0 }); }, 'another pilot, the crew hidden (T5)'],
    [c => { c.systems = Object.assign({}, c.systems, { avionics: { gps: 'g1', com: 'c1' }, fit: 'ifr' }); }, 'a GPS and a radio (T6)'],
    [c => { c.cargo = { len: 1, kg: 80 }; c.fuel = { litres: 12, tank: 'nose' }; }, 'the cargo and the fuel aboard'],
    [c => { c.cabin = Object.assign({}, c.cabin, { glazedM2: 9.9, seatsX: [1, 2] }); }, 'the glazed area and the seats\' stations (measured)'],
    [c => { c.meta = { name: 'X', reg: 'N1ORF' }; c.paint = { base: 1 }; }, 'the name, the registration and the paint'],
  ];
  for (const [f, label] of keeps) { const M = mut(f); ok(M && M.fp === M0.fp, 'keeps: ' + label); }
  {  // T3: a floatplane's step station follows the CG (_cage_float.js): the join's measured x / y never count
    const fl = c => { c.gear = Object.assign({}, c.gear, { type: 'floats', floats: { model: 'f1500', x: 1.2923, y: -1.0 } }); };
    const A = mut(fl), B = mut(c => { fl(c); c.gear.floats.x = 1.2272; c.gear.floats.y = -0.99; }), Cm = mut(c => { fl(c); c.gear.floats.model = 'f2000'; });
    ok(A && B && A.fp === B.fp && Cm.fp !== A.fp, "keeps: the floats' station the join measures off the CG (T3) - and another float model is a change");
  }
  {  // G3780 CERT-POD (the user 27 Oct: "Belly pod should indeed be excluded from certificates"): a BOLT-ON - fitted,
     // resized or removed, the fingerprint and every group stay; an old f2 (bench) or p1 (factory) signature taken with
     // the pod fitted, or before it was, still names this aeroplane
    const pod = { on: 1, len: 1.6, width: 0.5, depth: 0.35, noseFair: 0.3, tailFair: 0.5, x: 0.9, loadKg: 40, door: 'side' };
    const P1 = mut(c => { c.pod = Object.assign({}, pod); }), P2 = mut(c => { c.pod = Object.assign({}, pod, { len: 2.1, depth: 0.45, loadKg: 80 }); }),
          P0 = mut(c => { c.pod = Object.assign({}, pod, { on: 0 }); });
    ok([P1, P2, P0].every(M => M && M.fp === M0.fp && !CORE.certGroupsChanged(M0.groups, M.groups).length),
       'keeps: the belly pod fitted, resized and removed (a bolt-on, outside the certificate)');
    ok(!/pod/.test(CORE.certChangeLine(['wb'])), 'the weight & balance line names no pod (' + CORE.certChangeLine(['wb']) + ')');
    const wp = Object.assign(JSON.parse(JSON.stringify(fx)), { pod: Object.assign({}, pod) });
    const oldF2 = BE.benchHash(BE.benchVersionTag(8, 4) + BE.benchCanon(Object.assign(BE.benchStripCosmetic(wp, null), { pod: wp.pod })));
    ok(BE.benchF2Set(wp).has(oldF2) && BE.benchF2Set(wp).has(BE.benchHash(BE.benchVersionTag(8, 4) + BE.benchCanon(BE.benchStripCosmetic(fx, null)))),
       'M1 with a pod: an f2 taken with the pod fitted, or before it was, is still this aeroplane');
    ok(CORE.procureP1Matches(wp, CORE.procureFpP1(fx, 8, 4)) && CORE.procureP1Matches(wp, CORE.procureFpP1(wp, 8, 4)),
       'M3 with a pod: the factory p1 signature, taken before or after the pod, still names this airframe');
  }
  // R4: a major change moves its OWN group, and the bench names it
  const moves = [
    [c => { c.wings[0].span = (+c.wings[0].span || 10) + 0.5; }, 'structure', 'the wing or the structure changed'],
    [c => { c.engines = (c.engines || [{}]).map(e => Object.assign({}, e, { type: 'rotax912_warp_x' })); }, 'engine', 'the engine or the propeller changed'],
    [c => { c.gear = Object.assign({}, c.gear, { type: c.gear && c.gear.type === 'tricycle' ? 'taildragger' : 'tricycle' }); }, 'gear', 'the landing gear changed'],
    [c => { c.tail = Object.assign({}, c.tail, { hSpan: ((c.tail && +c.tail.hSpan) || 3) + 0.3 }); }, 'tail', 'the tail or the controls changed'],
    [c => { c.energy = Object.assign({}, c.energy, { vessels: [{ bay: 'nose', capacity: 60, form: 'box' }] }); }, 'wb', 'the tanks or the seats changed'],
  ];
  for (const [f, g, line] of moves) {
    const M = mut(f), ch = M ? CORE.certGroupsChanged(M0.groups, M.groups) : null;
    ok(M && M.fp !== M0.fp && ch && ch.join() === g && CORE.certChangeLine(ch) === line, 'withdraws and names it: ' + line + ' (' + (ch && ch.join()) + ')');
  }
  // M3: the career's factory certificate on the same list; a version-only change re-signs, a real one does not
  const p1v = CORE.procureFpP1(fx, 8, 4);
  ok(CORE.procureFp(fx) === M0.fp && CORE.procureP1Matches(fx, p1v) && !CORE.procureP1Matches(mut(c => { c.wings[0].span += 0.5; }) && JSON.parse(JSON.stringify(Object.assign({}, fx, { wings: [Object.assign({}, fx.wings[0], { span: (+fx.wings[0].span || 10) + 0.5 })] }))), p1v),
     'M3: procureFp is the bench\'s f3; a p1 signature of this spec under any version is recognised, another spec\'s is not');
  {  // G3451 x G3780: a cage saved after the dash switch (dashV) - the core's certMajor reads it as the bench does: the dash
     // it was certified with, never the one shown; so procureFp is the bench's f3, and another dash moves neither
    const dv = (st, was) => Object.assign(JSON.parse(JSON.stringify(fx)), { cage: Object.assign({}, fx.cage, { dashV: 1, dashStyle: st, dashLegs: 1, dashWas: was, dashLegsWas: 1 }) });
    const a = dv(1, 0), b = dv(0, 0);
    ok(CORE.procureFp(a) === BE.benchMajor(a, null).fp && CORE.procureFp(a) === CORE.procureFp(b) && BE.benchMajor(b, null).fp === BE.benchMajor(a, null).fp,
       'DASH x f3: a cage saved after the dash switch hashes its certified dash on both paths (procureFp = the bench\'s f3; another dash keeps both)');
  }
  // M4: a leg signed under an alias (the old f2) still counts
  ok(CORE.acceptFpOk({ fp: 'aaaaaaaa', fpAlias: ['bbbbbbbb'] }, 'bbbbbbbb') && !CORE.acceptFpOk({ fp: 'aaaaaaaa', fpAlias: ['bbbbbbbb'] }, 'cccccccc')
     && CORE.acceptFpOk({ fp: null }, 'x'), 'M4: an acceptance leg under the live f3 or one of its f2 aliases counts, another build\'s does not');
}

// ---- THE STRIP -----------------------------------------------------------
console.log('THE STRIP');
{
  const phases = new Set();
  // G1940: 43 changes phase through go('X') and names every phase in PILOT_PHASES
  for (const m of PILOT.matchAll(/\bgo\('([A-Z_-]+)'\)/g)) phases.add(m[1]);
  { const i = PILOT.indexOf('const PILOT_PHASES = {'), j = PILOT.indexOf('};', i);
    for (const m of PILOT.slice(i, j).matchAll(/\b([A-Z]+): \[/g)) phases.add(m[1]); }
  const unknown = [...phases].filter(p => BE.benchFlightStep(p) === 3 && !/DEPART|ENROUTE|CRUISE|HOLD|TURNBACK|DOWNWIND|BOX|CROSSWIND|ROUTE|LOITER/.test(p));   // G2120 ROUTE-DRAW's legs (the drawn route, its orbit) are cruise
  ok(phases.size >= 15 && !unknown.length, 'the phase strip knows all ' + phases.size + ' pilot phases' + (unknown.length ? ' — not ' + unknown.join(', ') : ''));
  ok(BE.benchFlightStep('CROSSWIND 3.0 m/s') === 3 && BE.benchFlightStep('TAXI') === 0 && BE.benchFlightStep('STOPPED') === 5, 'the crosswind leg is cruise, taxi and stopped map to their steps (A9: the ladder has its own card)');
  // the stickers: a stub context that records calls and throws on nothing
  const calls = [];
  const g = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 8 }) : (...a) => { calls.push(k); }),
                            set: () => true });
  let threw = null;
  try {
    for (const id of ST.STICKER_ORDER) {
      const M = ST.STICKER_META[id];
      ST.stickerRoundel(g, 0.06, 0.06, 0.059, { title: M.title, emblem: M.emblem, date: '2026-09-07' });
      ST.stickerRoundel(g, 20, 20, 18, { title: M.title, emblem: M.emblem, small: true });
    }
  } catch (e) { threw = e; }
  ok(!threw, 'every roundel of the strip draws on a stub context (RE-PINNED 6 Dec: two - USER 6 Dec: one bench check, two stickers)' + (threw ? ': ' + threw.message : ''));
  // A9: the master draws too, with the ring, the registration and the date
  threw = null;
  try { ST.stickerRoundel(g, 0.125, 0.125, 0.12, { title: ST.STICKER_MASTER.title, ring: ST.STICKER_MASTER.ring, emblem: ST.STICKER_MASTER.emblem, sub: 'F-PGAR', date: '2026-09-21' }); }
  catch (e) { threw = e; }
  // (WS-071, the user 30 Nov: "the same size as the other ones ... a little colored logo inside" - was 250 mm, ink only)
  ok(!threw && ST.STICKER_MASTER.title === 'AIRWORTHY' && ST.STICKER_MASTER_PAGE === 7 && ST.STICKER_MASTER.d === 0.12
     && /^#[0-9a-f]{6}$/i.test(ST.STICKER_MASTER.accent || '') && ST.STICKER_MASTER.accent.toLowerCase() !== '#1f3552',
     'the master roundel still draws (an old save\'s; RETIRED 6 Dec - USER 6 Dec: one bench check, two stickers - never worn now): AIRWORTHY, 120 mm, on page 7' + (threw ? ': ' + threw.message : ''));
  ok(/const STICKER_MASTER_ON = false;/.test(rd('src/viewer/stickers.js')) && /const master = false;/.test(rd('src/viewer/bench.js')),
     'USER 6 Dec: one bench check, two stickers - the AIRWORTHY master is retired: never placed on the aeroplane, its card never shown');
  ok(ST.stickerMasterDate({ certs: [{ id: 'shake', when: '2026-09-20' }, { id: 'dalt', when: '2026-09-22' }, { id: 'flight', when: '2026-09-21' }] }) === '2026-09-21',
     'the master is dated by the last GATING certificate (a rating does not date it)');
  ok(calls.includes('arc') && calls.includes('fillText') && calls.includes('rotate'), 'a roundel is a disc with lettering round it');
  // (G3780: the crosswind's roundel is the design check's rudder row now - no test of its own: benchInit xwindCert)
  // (RE-PINNED 6 Dec - USER 6 Dec: one bench check, two stickers: the wing loading, the density altitude, the crosswind and the hydroplane are LINES of the bench
  //  check; the row that pinned six stickers is retired with this reason)
  ok(ST.STICKER_ORDER.join() === 'shake,flight' && BE.BENCH_RETIRED.join() === 'load,dalt,xwind,hydro' && !BE.BENCH_TESTS.some(t => BE.BENCH_RETIRED.includes(t.id)),
     'USER 6 Dec: one bench check, two stickers - the strip is the bench check and the test flight; the four retired rows are no test of their own');
  ok(ST.STICKER_ORDER.every(id => BE.BENCH_TESTS.some(t => t.id === id))
     && BE.BENCH_TESTS.every(t => t.sticker === false || ST.STICKER_ORDER.includes(t.id))
     && BE.BENCH_TESTS.filter(t => t.sticker === false).map(t => t.id).join() === 'pod',
     'one sticker per declared test, and every test has one (two since USER 6 Dec: one bench check, two stickers; the belly pod\'s G2410 row, an option measured, wears none)');
  // (WS-071, the user 30 Nov: "too much spacing between them": the gap 15 mm, was 30 - the strip 0.795 m, was 0.87)
  ok(Math.abs(ST.stickerStripW(null, 6) - 0.795) < 1e-9 && Math.abs(ST.stickerStripW() - 0.255) < 1e-9 && ST.STICKER_PLACE.d === 0.12 && ST.STICKER_PLACE.gap === 0.015,
     '120 mm roundels 15 mm apart: six make a 0.795 m strip, the two worn since USER 6 Dec: one bench check, two stickers a 0.255 m one');
  const HW = ST.stickerStripW() / 2;   // (RE-PINNED 6 Dec: the places below centre the TWO-sticker strip - USER 6 Dec: one bench check, two stickers)
  // G208.2: a place plus fine tuning, like a tank's bay plus offset
  const R0 = ST.stickerResolve({}), Rf = ST.stickerResolve({ stkPlace: 3, stkL: 0.5, stkC: -0.2, stkSize: 0.08, stkRot: 0.1 });
  ok(R0 && R0.place === 'aft' && Math.abs(R0.sL - (1.70 + HW)) < 1e-9 && R0.sC === -0.16 && R0.on.body === 1, 'no decal block = the rear fuselage under the registration');
  ok(Rf && Rf.place === 'fin' && Rf.on.tail === 1 && Rf.mode === 'side' && Math.abs(Rf.d - 0.08) < 1e-9 && Math.abs(Rf.sL - (5.20 + 0.5 + ST.stickerStripW(0.08) / 2)) < 1e-9
     && Math.abs(Rf.sC - 1.0) < 1e-9 && Rf.rot === 0.1, 'the fin place (box side frame), fine-tuned, smaller, turned');
  const Rl = ST.stickerResolve({ stkPlace: 3 }, { finTop: 2.0, finAlong: 6.0, finBand: [5.0, 5.8], wingAlong: 1.4 });
  ok(Rl && Math.abs(Rl.sL - 5.4) < 1e-9 && Math.abs(Rl.sC - 1.65) < 1e-9, 'with a measured fin, the strip is centred on its chord 0.35 m under the top');
  const Rn = ST.stickerResolve({ stkPlace: 3 }, { finTop: 2.0, finAlong: 6.0, finBand: null, wingAlong: 1.4 });
  ok(Rn && Math.abs(Rn.sL - (6.0 - 0.45 - 2 * HW + HW)) < 1e-9, 'without a chord, hung short of the top\'s station');
  // WS-071: THE FIT on a measured fin's faces (stickerFinFaces' chord): a fin 1.0-2.0 m up, its leading edge raked
  // back 0.3 m a metre, its trailing edge at 5.9 - the chord 0.9 m at the root, 0.6 at the tip
  const finL = { finTop: 2.0, finAlong: 5.3, finBand: [5.3, 5.9], finTop2: 2.0, finBot2: 1.0,
                 chord: y => (y < 1.0 || y > 2.0) ? null : [5.0 + 0.3 * (y - 1.0), 5.9] };
  const inChord = R => { const c = finL.chord(R.sC + R.h / 2), c2 = finL.chord(R.sC - R.h / 2);
    return !!(c && c2) && R.sL - R.w / 2 >= Math.max(c[0], c2[0]) - 1e-9 && R.sL + R.w / 2 <= Math.min(c[1], c2[1]) + 1e-9; };
  const F3 = ST.stickerResolve({ stkPlace: 3 }, finL, 'strip', 3), F6 = ST.stickerResolve({ stkPlace: 3 }, finL, 'strip', 6);
  ok(F3 && F3.fit && F3.rows === 1 && F3.d === 0.12 && inChord(F3) && F6 && F6.fit && F6.rows === 2 && F6.cols === 3 && F6.d === 0.12 && inChord(F6),
     `the fin's fit: three worn stickers in one row, six in two rows of three, full size, every one inside the chord (3: ${F3 && F3.rows} row(s); 6: ${F6 && F6.rows} x ${F6 && F6.cols})`);
  const F1 = ST.stickerResolve({ stkPlace: 3, stkRows: 1 }, finL, 'strip', 6);
  ok(F1 && F1.fit && F1.rows === 1 && F1.d < 0.12 && inChord(F1), 'one row asked of a fin too short for it: the roundels shrink to fit, never past the edge');
  // A9: the master resolves on its own keys, one roundel wide; WS-071: in the sticker row by default, a cell's size
  const Rm = ST.stickerResolve({}, null, 'master'), Rm0 = ST.stickerResolve({ mstPlace: 0 }, null, 'master'),
        Rm2 = ST.stickerResolve({ mstPlace: 3, mstL: 0.1, mstC: 0.2, mstSize: 0.3, mstRot: -0.2 }, null, 'master');
  ok(Rm && Rm.row === true && Rm.place === 'row' && ST.STICKER_MASTER_PLACES[ST.STICKER_MASTER_ROW].row === 1
     && Rm0 && Rm0.place === 'aft' && Math.abs(Rm0.d - 0.12) < 1e-9 && Math.abs(Rm0.w - 0.12) < 1e-9 && Math.abs(Rm0.sL - (1.70 + 0.06)) < 1e-9,
     'no decal block = the master in the sticker row; on a place of its own, 120 mm, one roundel wide');
  ok(Rm2 && Rm2.place === 'fin' && Math.abs(Rm2.d - 0.3) < 1e-9 && Math.abs(Rm2.sL - (5.20 + 0.1 + 0.15)) < 1e-9 && Math.abs(Rm2.sC - 1.4) < 1e-9 && Rm2.rot === -0.2,
     'the master on the fin, fine-tuned, bigger, turned — on its own keys');
  ok(ST.stickerResolve({ mstOn: 0 }, null, 'master') === null && ST.stickerResolve({ mstOn: 0 }) !== null, 'the master off hides the master and not the strip');
  const Rw = ST.stickerResolve({ stkPlace: 4 }, { finTop: 2.0, finAlong: 6.0, wingAlong: 1.4 });
  ok(Rw && Rw.mode === 'plan' && Rw.on.wing === 1 && Math.abs(Rw.sL - (0.9 + HW)) < 1e-9 && Math.abs(Rw.sC - 1.4) < 1e-9, 'with a measured wing, the strip lies across the span on its chord station');
  ok(ST.stickerResolve({ stkOn: 0 }) === null, 'stickers shown off = no strip');
  ok(ST.STICKER_PLACES.length === 5 && ST.STICKER_PLACES.every(p => p.name && p.on && p.mode), 'five named places, each with surfaces and a projection');
  // stkPlace 3 = THE FIN (G242.1, the user: "stick them on the fin, that's
  // about the only part all planes share") — a rule that pinned the rear
  // fuselage went red on the change it was there to notice, which is the
  // job; it now pins the place that was chosen, so the next move is noticed too
  ok(/stkOn: 1, stkPlace: 3, stkL: 0, stkC: 0, stkSize: 0.12, stkRot: 0, stkGap: 0\.015, stkRows: 0,/.test(SKIN)
     && /'stkGap'/.test(rd('tools/_cage_ui.js')) && /'stkRows'/.test(rd('tools/_cage_ui.js')),
     'the sticker keys are decal defaults, so they ride finish.decals — the default place the fin, the spacing and the rows with their panel rows (WS-071)');
  ok(/mstOn: 1, mstPlace: 5, mstL: 0, mstC: 0, mstSize: 0\.12, mstRot: 0,/.test(SKIN) && /'mstOn'/.test(rd('tools/_cage_ui.js')) && /'mstPlace'/.test(rd('tools/_cage_ui.js')),
     'the master keys are decal defaults too (in the sticker row, 120 mm - WS-071), with their panel rows');
  ok(/DECG\.cur = 'stk'/.test(rd('tools/_cage_ui.js')) && /stk: \[\]/.test(rd('src/viewer/editor.js')), 'the panel has a stickers block and the finish view a heading for it');
  ok(ST.STICKER_PAGE === 6, 'the strip lives on atlas page 6 (0 reg, 1-2 images, 3-5 the kit)');
  ok(/const AERO_MAXD = 22;/.test(SKIN) && /#define AERO_MAXD 22\n/.test(SKIN), 'the shader has the strip\'s and the master\'s slots (22: LIVERY-10\'s ten layers, four texts, two stickers - GATE LIVERY10)');
  ok(/window\.AERO_EXTRA_DECALS\(THREE, D, list\.slice\(\)\)/.test(SKIN), 'aeroDecalsFor takes the stickers through the hook, with the decal block and the markings already placed (WS-071: kept clear of)');
  ok(/'plaque\.js', 'stickers\.js', 'bench_worker\.js', 'bench\.js'/.test(BUILD) && /'bench\.css'/.test(BUILD), 'the manifest carries plaque.js, stickers.js, bench_worker.js, bench.js and bench.css');
  ok(/redecal:/.test(rd('tools/_cage_ui.js')), 'the editor can be asked to rebuild its decal list');
}

// ---- THE THREAD, THE VERDICT, THE FLIGHT CARD (A9) --------------------------
console.log('THE THREAD');
{
  const BW = load('src/viewer/bench_worker.js');
  const src = rd('src/viewer/bench.js');
  const wsrc = BW.benchWorkerSource('http://x/');
  ok(/importScripts\("http:\/\/x\/src\/viewer\/bench_worker\.js"\)/.test(wsrc) && /importScripts\("http:\/\/x\/tools\/flight_core\.js"\)/.test(wsrc)
     && /makeLoadTest/.test(wsrc) && /makeCrosswindProbe/.test(wsrc), 'the worker imports this module and the core bundle, and names the rig and the ladder');
  ok(/const LOAD_STEP_BUDGET_MS = (\d+)/.test(APP) && +APP.match(/const LOAD_STEP_BUDGET_MS = (\d+)/)[1] <= 16, 'the page backend steps under a frame\'s budget');
  const kills = (APP.match(/killLoadRun\(\)/g) || []).length;
  ok(/function killLoadRun\(\)[^]*?\.kill\(\)/.test(APP) && kills >= 4 && /w\.terminate\(\)/.test(rd('src/viewer/bench_worker.js')), 'the rig\'s thread is killed at every way out (' + kills + ' sites), with terminate()');
  ok(/const LOAD_TIP_CAP = 15;/.test(src) && /ok = !broke && !bent/.test(src) && !/ok: st\.verdict === 'HELD'/.test(src), 'the certificate fails on a break-up or the tip cap, never on the yield proxy');
  // (RE-PINNED 21 Dec - WING-WORDS, the user: "the worst member 449 % of the yield proxy does not mean anything to me" /
  //  "It reaches 80 % of required rigidity. Changing for composite gives 110 %, passing": the proxy is off the plaque - it
  //  never decided anything - and the two numbers that decide are said as a share of what is required, 100 % passing)
  ok(!/yield proxy/.test(src) && !/reported, not failed/.test(src) && typeof BE.benchLoadWords === 'function', 'WING-WORDS: no "yield proxy" and no "reported, not failed" on the plaque; one function says the load test');
  {
    const bent = BE.benchLoadVerdict({ verdict: 'HELD — over yield', limitPct: 19.2, ultPct: 26.9, ultYield: 503, worstCls: 'wing', ult: 5.7, tipCap: 15 });
    ok(!bent.ok && bent.verdict === 'NOT STIFF ENOUGH — 56 %' && /The wing reaches 56 % of the stiffness it needs: it must be 1\.8 times stiffer/.test(bent.why)
       && /Stiffness: 56 % of what it needs \(the tip bends 26\.9 % of the half-wing at 5\.7 g; 15 % at most\)/.test(bent.note) && !bent.warn,
       'WING-WORDS: a wing that bends 26.9 % reads 56 % of the stiffness it needs, 1.8 times stiffer (whole %, one decimal)');
    const brk = BE.benchLoadVerdict({ verdict: 'BROKE UP', limitPct: 6.4, ultPct: 9.4, ult: 5.7, tipCap: 15, breakAt: 4.2,
      breakFirst: { how: 'tension', cls: 'fus', part: 'the left engine mount' } });
    ok(!brk.ok && brk.verdict === 'BROKE UP' && brk.why === 'It broke at 4.2 g, 74 % of the 5.7 g it must hold: the left engine mount let go first'
       && /Stiffness: 160 % of what it needs/.test(brk.note), 'WING-WORDS: a break reads the g it held as a share of the 5.7 g, and the part that went first');
    const col = BE.benchLoadVerdict({ verdict: 'BROKE UP', limitPct: 19.2, ultPct: 26.9, ult: 5.7, tipCap: 15, breakAt: 3.1, breakFirst: { how: 'collapse', cls: 'wing', bi: -1 } });
    ok(/^It broke at 3\.1 g, 54 % of the 5\.7 g it must hold: the whole wing gave way, bent past 15 % of the half-wing; The wing reaches 56 %/.test(col.why),
       'WING-WORDS: a wing that gives way as a whole says so, and its stiffness share with it');
    const held = BE.benchLoadVerdict({ verdict: 'HELD — over yield', limitPct: 3.5, ultPct: 5.2, ultYield: 106, ult: 5.7, tipCap: 15 });
    ok(held.ok && held.verdict === 'HELD' && held.note === 'Stiffness: 288 % of what it needs (the tip bends 5.2 % of the half-wing at 5.7 g; 15 % at most) · Strength: holds the 5.7 g it must'
       && !held.warn && held.advise === true, 'WING-WORDS: a held wing says both shares; over the old proxy it still asks the advisor, silently');
  }
  const fix = src.match(/fix: ok \? '' : '([^']*)'\s*\+ '([^']*)'/);
  ok(fix && /fixation|construction|span/.test(fix[1] + fix[2]) && !/deeper spar|second bay/.test(src), 'the fix line names rows that exist (fixation, construction, span), not a deeper spar');
  ok(BW.BENCH_LOAD_LEVERS.every(L => /^(fixation|construction|span)$/.test(L.row)) && BW.BENCH_LOAD_LEVERS.length === 4
     && !BW.BENCH_LOAD_LEVERS.some(L => /thick|panel|station/i.test(L.id + L.label)), 'the advisor\'s levers are the wing page\'s rows; thickness and spar stations are not offered (measured useless / worse)');
  const vs = BW.benchLoadVariants({ wings: [{ span: 9, material: 'alloy' }], bracing: { type: 'cantilever' } });
  ok(vs.map(v => v.id).join(',') === 'strut,carbon,span', 'a cantilever aluminium wing is offered struts, carbon and a metre off — not aluminium again');
  const vs2 = BW.benchLoadVariants({ wings: [{ span: 9 }], fuselage: { material: 'alloy' }, bracing: { type: 'strut' } }, { genSurfKey: () => 'alloy' });
  ok(vs2.map(v => v.id).join(',') === 'carbon,span', 'a wing that follows an aluminium fuselage is not offered aluminium either (genSurfKey decides)');
  ok(vs.length && /measuring what would help/.test(src) && /loadAdvise/.test(src) && /loadAdvise: cb => startLoadAdvise\(cb\)/.test(APP), 'the advisor runs after the verdict through the bridge, line by line');
  // (RE-PINNED 21 Dec - WING-WORDS: a lever line is the share of what is required it buys, 100 % passes)
  ok(BE.benchLeverLine && BE.benchLeverLine({ label: 'lift struts', row: 'fixation', ultPct: 4.09, ultYield: 54.2, verdict: 'HELD' }) === 'lift struts (fixation): 367 % of the stiffness it needs, passes'
     && BE.benchLeverLine({ label: 'aluminium', row: 'construction', ultPct: 17.2, verdict: 'HELD' }) === 'aluminium (construction): 87 % of the stiffness it needs'
     && BE.benchLeverLine({ label: 'span', row: 'span', ultPct: 9, verdict: 'BROKE UP', breakAt: 2.3 }) === 'span (span): broke at about 2.3 g, about 40 % of the 5.7 g it must hold',
     'a lever line names the row and the share of what is required it buys (WING-WORDS)');
  // the flight card is flown
  const fl = BE.BENCH_TESTS.filter(t => t.id === 'flight')[0], xw = BE.BENCH_TESTS.filter(t => t.id === 'xwind')[0];
  ok(fl && fl.kind === 'flown' && fl.needs.join() === 'testFlight' && typeof fl.judge === 'function', 'the test flight is a flown card: it hands off to the game');
  const j1 = fl.judge({ report: { verdicts: [], outcome: 'completed', landing: { run: 210, sink: 0.4, pastAim: 12 }, trimDe: 0.04 }, arrived: true, t: 200, manual: false });
  const j2 = fl.judge({ report: { verdicts: [{ code: 'rejected-takeoff' }], outcome: 'rejected-takeoff', landing: null }, arrived: false, t: 20, manual: false });
  const j3 = fl.judge({ report: { verdicts: [], outcome: 'completed', landing: null, trimDe: 0.04 }, arrived: true, td: { sink: 0.6, V: 20, z: 1 }, t: 300, manual: true });
  ok(j1.ok && j1.verdict === 'FLEW THE CIRCUIT' && j1.trim === 0.04 && /210 m/.test(j1.note), 'an arrival on the pilot awards, with the landing run and the trim');
  ok(!j2.ok && j2.verdict === 'REJECTED TAKEOFF' && /rejected take-off/.test(j2.fix), 'a refusal is a failed test with its reason');
  ok(j3.ok && j3.verdict === 'ARRIVED, BY HAND' && j3.trim === null, 'an arrival by hand awards, and carries no trim reading');
  ok(/window\.BENCH_FLIGHT_LOGGED = f =>/.test(src) && /window\.BENCH_FLIGHT_OFF = \(\) =>/.test(src) && /flightArrived\(\);/.test(APP) && /function startTestFlight\(card\)/.test(APP)
     && /testFlight: card => startTestFlight\(card\)/.test(APP) && !/circuitStart/.test(APP), 'logFlight hands every flight to the bench; the offscreen circuit is gone');
  ok(/report\.trimDe/.test(rd('src/core/43_pilot.js')) && /trimAcc/.test(rd('src/core/43_pilot.js')), 'the game pilot publishes the trim it held (the advisor reads the real flight now)');
  ok(/const DIRECTOR_CUTS = \{/.test(APP) && /director\.frame\(\)/.test(APP) && /if \(!directorPick\) director\.stop\(\)/.test(APP), 'the director cuts on the phases and a framing pick ends it');
  ok(/let simRate = 1/.test(APP) && /nStep = pc\.steps \* simRate/.test(APP) && /for \(let k = 0; k < nStep; k\+\+\)/.test(APP) && /not on floats/.test(APP) && /simRateSet\(1\)/.test(APP), '2x steps twice a frame (twice what the real time owes, G586), refuses floats, drops itself');
  // the crosswind card
  // G3780 (the user 26 Oct: "No long tests that would need to re-run. Everything should be as fast as the bench check"):
  // NO WATCHED TEST LEFT - the crosswind ladder is gone (its number is the design check's ctl.rudder, the contracts'),
  // the wing loading and the hydroplane are COMPUTED (kind 'quick': the rig unpaced on the bench's thread, the water run
  // to its end), the test flight is the first arrival's
  ok(!xw && !BE.BENCH_TESTS.some(t => t.kind === 'live'), 'no watched test left: the crosswind ladder is gone, nothing is live (G3780)');
  // (RE-PINNED 6 Dec - USER 6 Dec: one bench check, two stickers: the crosswind is a LINE of the bench check - the same rudder row, the same bar)
  ok(/x\.id === 'ctl\.rudder'/.test(src) && /need = benchBound\('crosswind limit'\) \* 1\.944/.test(src) && /id: 'xwind', name: 'Crosswind', advisory: true/.test(src),
     "the crosswind line is the design check's rudder row against the plaque's bar, said and never withholding");
  // (RE-PINNED 6 Dec - USER 6 Dec: one bench check, two stickers: the wing loading and the hydroplane rows are retired into the bench check's LINES - the wing
  //  SOLVED (66_gen_cert genLoadStatic, app.js api.loadStatic), the hydroplane its short run on a float build; the rows that
  //  pinned them as their own quick tests are kept below as the same verdicts read through benchLines / benchHydroLine)
  const sk = BE.BENCH_TESTS.filter(t => t.id === 'shake')[0];
  ok(sk && sk.kind === 'quick' && typeof sk.quick === 'function' && typeof sk.run === 'function' && sk.name === 'Bench check',
     'USER 6 Dec: one bench check, two stickers - the bench check is one press: quick (it waits for the hydroplane\'s run on a float build, settles at once otherwise)');
  const base = () => ({ verdict: 'FLIES A CIRCUIT', ok: true, design: { verdict: 'pass', rows: [{ id: 'ctl.rudder', value: 20 }] } });
  const lr = BE.benchLines({ loadStatic: () => ({ ok: true, verdict: 'HELD', limitPct: 1.2, ultPct: 3.4, ultYield: 60, done: true }), densAlt: () => null }, base());
  const ll = lr.lines.filter(l => l.id === 'load')[0];
  ok(lr.ok && ll && ll.ok && ll.verdict === 'HELD' && /the tip bends 3\.4 % of the half-wing/.test(ll.note)   /* (RE-PINNED 21 Dec, WING-WORDS: the bend said in the stiffness line) */ && lr.load && lr.load.static === true,
     "the wing line reads the solved case with the rig's own verdict rule (HELD, its numbers)");
  const lb = BE.benchLines({ loadStatic: () => ({ ok: true, verdict: 'BROKE UP', ultPct: 20, done: true }), densAlt: () => null }, base());
  ok(!lb.ok && lb.verdict === 'FLIES, BUT THE WING FAILS' && /let go/.test(lb.why), 'a member that lets go still fails the bench check, its why said');
  const lt = BE.benchLines({ loadStatic: () => ({ ok: true, verdict: 'HELD', ultPct: 18, done: true }), densAlt: () => null }, base());
  ok(!lt.ok && /NOT STIFF ENOUGH — 83 %/.test(lt.lines[0].verdict)   /* (RE-PINNED 21 Dec, WING-WORDS: 18 % bent = 83 % of the stiffness it needs) */, 'a tip past the 15 % cap at ultimate fails it, as the wing loading did');
  const lx = lr.lines.filter(l => l.id === 'xwind')[0], ld2 = lr.lines.filter(l => l.id === 'dalt')[0];
  ok(lx && lx.advisory && ld2 && ld2.advisory && lr.ok, 'the crosswind and the hot day are said (advisory): they never withhold the certificate');
  const hb = BE.benchHydroLine(base(), { verdict: 'STUCK AT THE HUMP', ok: false, why: 'the hump', fix: 'more thrust' });
  ok(!hb.ok && hb.verdict === 'FLIES, BUT NOT OFF THE WATER' && hb.hydro && hb.lines.some(l => l.id === 'hydro'),
     "on floats, the water take-off gates the bench check, and the fiche still finds it (results.hydro)");
  ok(/function startLoadQuick\(cb\)/.test(APP) && /kind: 'loadq'/.test(APP) && /loadQuick: cb => startLoadQuick\(cb\)/.test(APP)
     && /job\.kind === 'loadq'/.test(rd('src/viewer/bench_worker.js')) && /function hydroQuick\(cb\)/.test(APP),
     "the page runs the rig unpaced on the bench's thread (page fallback) and the water run to its end");
  ok(/get runs\(\) \{ return runs; \}/.test(rd('src/core/42_crosswind.js')), 'the probe publishes its rungs as they land (read-only)');
  ok(/'in a crosswind'/.test(rd('src/viewer/plaque.js')) && /'first rung failed'/.test(rd('src/viewer/plaque.js')) && /xwind: xwIfRun\(\)/.test(APP), 'the plaque has the crosswind section, from the card\'s sheet');
  // the identity of the worker's path with the rig's
  let core = null;
  try { core = require(path.join(ROOT, 'tools', 'flight_core.js')); } catch (e) {}
  if (!core || !core.makeLoadTest) console.log('  skip  tools/flight_core.js not built (the identity check)');
  else {
    const spec = JSON.parse(JSON.stringify(core.GEN_DEFAULT));
    const def = core.buildGen(spec), sim = core.makeSim(def, null); sim.reset(0);
    const rig = core.makeLoadTest(sim, def, BW.benchLoadCfg(core, spec, { settleS: 1.0, rampS: 1.5, holdS: 0.5 }));
    for (let i = 0; i < 3600 && !rig.state.done; i++) rig.step(1 / 60);
    const run = BW.benchLoadRun(core, { spec, cfg: { settleS: 1.0, rampS: 1.5, holdS: 0.5 } });
    for (let i = 0; i < 3600 && !run.done; i++) run.pump(1);
    const st = run.snapshot().state;
    ok(rig.state.done && st.done && st.verdict === rig.state.verdict && Math.abs(st.tipPct - rig.state.tipPct) < 1e-9 && st.frac === 1,
       'the worker\'s run is the rig: same verdict, same tip (' + st.verdict + ', ' + (+st.tipPct).toFixed(3) + ' %)');
  }
}

// ---- THE FLIGHT (G208.3) --------------------------------------------------
// The default garage build — the join's own export of the stock aeroplane,
// tube-and-fabric, 10 m high wing, 65 hp (tools/fixtures/test_copies/_bench_fixture_build.json,
// taken off the page 2026-09-07) — flies the test circuit on the test pilot
// and comes home. It did not: airborne at 23 m/s it climbed at 9.6° for
// ever, 0.5 m/s under VClimbMin, and the bench read GAVE UP on the aeroplane
// every player starts with. GATE PILOT flies GEN_DEFAULT, which is not the
// same aeroplane once the join has measured it; this is the one the bench
// shows. Skipped (not failed) when the core is not built.
console.log('THE FLIGHT');
{
  let core = null;
  try { core = require(path.join(ROOT, 'tools', 'flight_core.js')); } catch (e) {}
  if (!core || !core.makePilot) console.log('  skip  tools/flight_core.js not built');
  else {
    const spec = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;
    const def = core.buildGen(spec), world = core.makeWorld();
    const sim = core.makeSim(def, world); sim.reset(0);
    for (let i = 0; i < 600; i++) sim.step(1 / 60);
    const ap = core.makePilot(sim, def, world);   // G1940: THE PILOT (the test pilot retired)
    const phases = []; let last = null, t = 0, fin = null, tLift = null, tClimb = null;
    while (t < 700) {
      ap.update(1 / 60); sim.step(1 / 60); t += 1 / 60;
      if (ap.phase !== last) { phases.push(ap.phase); last = ap.phase;
        if (ap.phase === 'LIFTOFF' && tLift == null) tLift = t;
        if (ap.phase === 'CLIMB' && tClimb == null) tClimb = t; }
      if (sim.stats().bad) { fin = 'sim-diverged'; break; }
      if (ap.phase === 'STOPPED' && ap.t > 5) { fin = 'stopped'; break; }
    }
    const rep = ap.report || {};
    ok(tClimb != null && tLift != null && tClimb - tLift < 40,
       'the default garage build leaves LIFTOFF for CLIMB within 40 s of lifting off' +
       (tLift != null && tClimb != null ? ' (' + (tClimb - tLift).toFixed(0) + ' s)' : ' (never)'));
    ok(fin === 'stopped' && rep.outcome === 'completed',
       'it flies the whole circuit and stops: ' + (rep.outcome || fin || 'timeout') + ' — ' + phases.join(' '));
    ok(rep.landing && rep.landing.run > 0 && rep.landing.run < 600,
       'with a landing run (' + (rep.landing ? Math.round(rep.landing.run) + ' m' : 'none') + ')');
  }
}

// ---- THE FIRST FLIGHT IS KEPT (G700) -----------------------------------------
// The Jolene playtest: "the inaugural flight is detected, but not kept - every time it tells me it's my first
// flight". The bench runs here for real (benchInit on a stub DOM, two sessions over one stored envelope): the
// player rolls out (the join answers in the garage), flies, arrives (the join does NOT answer out in the
// world: the editor is closed), arrives again, reloads. The certificate must be settled on the garage's
// fingerprint, shown once, and restored valid; the pre-G700 arrival (no roll-out fingerprint) is the
// negative and must lose it on the reload, as the user saw.
console.log('THE FIRST FLIGHT');
function benchSession(store, join, opts) {
  const made = [], awards = { n: 0 };
  const el = tag => {
    const ds = new Proxy({}, { set: (o, k, v) => { o[k] = v; if (k === 'test' && v === 'flight') awards.n++; return true; } });
    const e = { tag, children: [], style: {}, dataset: ds, hidden: false, innerHTML: '', textContent: '', className: '',
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      appendChild(c) { this.children.push(c); return c; }, insertBefore(c) { this.children.push(c); return c; },
      removeChild() {}, remove() {}, addEventListener() {}, setAttribute() {}, getAttribute: () => null,
      querySelector: () => el('q'), querySelectorAll: () => [], closest: () => null,
      getContext: () => new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 8 }) : () => {}), set: () => true }),
      get firstChild() { return this.children[0] || null; } };
    made.push(e); return e;
  };
  const byId = {};
  const document = { getElementById: id => (byId[id] = byId[id] || el(id)), createElement: el, body: el('body'),
                     querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const window = {
    GARAGE_SPEC: { plaque: v => (v === undefined ? store.pq : (store.pq = v ? JSON.parse(JSON.stringify(v)) : null, store.pq)),
                   note() {}, get: () => ({ meta: { reg: 'F-TEST' } }), cageDefaults: () => null },
    CAGE_JOIN: { export: () => { if (!join.up) throw new Error('the editor is closed'); return JSON.parse(JSON.stringify(join.spec)); } },
    addEventListener() {},
  };
  const timers = [];
  const ctx = { module: { exports: {} }, window, document, console, Math, JSON, parseFloat, parseInt, isFinite, Number, String,
    Array, Object, Uint8ClampedArray, Infinity, NaN, Date, Symbol, Promise, Error, performance: { now: () => 0 },
    setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame() {}, Event: function () {} };
  Object.assign(ctx, RULE);                                      // G3780: the certificate's rule, as the page has it
  ctx.exports = ctx.module.exports;
  vm.runInNewContext(rd('src/viewer/bench.js'), ctx);
  const api = Object.assign({ plaque() {}, sheets: () => null, restoreSheets() {}, testFlight: () => true }, (opts && opts.api) || {});
  ctx.benchInit(api);
  if (opts && opts.preG700) window.BENCH_ROLLOUT = null;          // the negative: no roll-out fingerprint
  // the award card is shown by stamping its dataset.test with the row's id - counted as it happens
  const shown = () => { const n = awards.n; awards.n = 0; return n; };
  return { window, shown, flush: () => { while (timers.length) timers.shift()(); },
           // (a bounded flush: a timer that re-arms while a screen is held would never let flush() end)
           flushN: n => { while (timers.length && n-- > 0) timers.shift()(); return timers.length; } };
}
{
  const arrival = { report: { verdicts: [], outcome: 'completed', landing: { run: 180, sink: 0.5, pastAim: 8 } }, arrived: true, t: 240, manual: false, td: null, armed: null };
  const run = pre => {
    const store = { pq: null }, join = { up: true, spec: JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec };
    const S1 = benchSession(store, join, { preG700: pre });
    // roll out from the garage (app.js rollOut calls BENCH_ROLLOUT first), then fly: the editor is closed
    if (typeof S1.window.BENCH_ROLLOUT === 'function') S1.window.BENCH_ROLLOUT();
    join.up = false;
    S1.window.BENCH_FLIGHT_LOGGED(JSON.parse(JSON.stringify(arrival))); S1.flush();
    const first = S1.shown();
    const f1 = S1.window.BENCH_STATE().results.flight;
    S1.window.BENCH_FLIGHT_LOGGED(JSON.parse(JSON.stringify(arrival))); S1.flush();   // "fly on", land again
    const second = S1.shown();
    // THE RELOAD: a new session, the same stored envelope, the editor up (the boot opens it before the restore)
    join.up = true;
    const S2 = benchSession(store, join, { preG700: pre });
    S2.window.BENCH_RESTORE(store.pq); S2.flush();
    const f2 = S2.window.BENCH_STATE().results.flight;
    return { first, second, f1, f2, kept: !!(f2 && f2.ok && !f2.stale) };
  };
  const A = run(false), B = run(true);
  ok(A.f1 && A.f1.ok && /^[0-9a-f]{8}$/.test(A.f1.fp || ''), 'an unarmed arrival settles the flight certificate on the roll-out\'s fingerprint (' + (A.f1 && A.f1.fp) + ')');
  // G3780 R6 (the user 26 Oct: "nothing that ever needs re-flying"): awarded once, quietly (the only card left is the
  // airworthiness one, once), and a later arrival changes nothing
  ok(A.first === 0 && A.second === 0 && A.f1 && A.f1.ok, `the first arrival awards the flight quietly and a second changes nothing (${A.first}, then ${A.second} cards)`);
  ok(A.kept && A.f2.when === A.f1.when, 'the reload restores it valid, with its first day' + (A.f2 && A.f2.stale ? ' - withdrawn: ' + A.f2.why : ''));
  ok(B.kept, "R6: even an arrival fingerprinted out in the world (pre-G700) keeps its flight across the reload - the flight is the airframe's" + (B.f2 && B.f2.stale ? ' (' + B.f2.why + ')' : ''));
  // G3780 (the user 27 Oct: "Rufus is meant at already having had its first flight a long time ago. It should even start
  // with an existing simple flightlog. It's a used machine."): the starter's file ships its flight awarded (no fingerprint:
  // the airframe's) and a prior logbook with hours; restored, its flight holds with its old day, and the player's first
  // landing awards nothing and shows no card
  {
    const RF = JSON.parse(rd('builds/rufus_2026-10-18_certified.json')), fl = RF.plaque && RF.plaque.results && RF.plaque.results.flight;
    const lg = (RF.log && RF.log.flights) || [], hrs = lg.reduce((a, r) => a + (r.t || 0), 0) / 3600;
    ok(fl && fl.ok && fl.used && fl.when < '2026' && RF.plaque.masterShown === true && RF.log.built && lg.length >= 3 && lg.every(r => r.t > 0 && r.on) && hrs >= 2,
       "Rufus ships used: its flight awarded " + (fl && fl.when) + ", built " + (RF.log && RF.log.built) + ', ' + lg.length + ' logged flights, ' + hrs.toFixed(1) + ' h');
    const store = { pq: JSON.parse(JSON.stringify(RF.plaque)) }, join = { up: true, spec: JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec };
    const S = benchSession(store, join);
    S.window.BENCH_RESTORE(store.pq); S.flush();
    const r0 = S.window.BENCH_STATE().results.flight;
    if (typeof S.window.BENCH_ROLLOUT === 'function') S.window.BENCH_ROLLOUT();
    join.up = false;
    S.window.BENCH_FLIGHT_LOGGED(JSON.parse(JSON.stringify(arrival))); S.flush();
    const r1 = S.window.BENCH_STATE().results.flight, cards = S.shown();
    ok(r0 && r0.ok && !r0.stale && r1 && r1.ok && r1.when === fl.when && cards === 0,
       "...restored, its flight holds (" + (r0 && r0.when) + ") and the player's first landing awards nothing (" + (r1 && r1.when) + ', ' + cards + ' cards)');
  }
  // G3780 (STORY g3 27 Oct): OUT IN THE WORLD NOTHING IS FINGERPRINTED. The story's skip onto the final rebuilt the
  // aeroplane in flight, and BENCH_DIRTY hashed the join's export off a closed editor (G700): Rufus's bench check, wing
  // loading and density altitude read "the engine or the propeller changed" mid-tutorial. A rebuild away from the
  // garage changes nothing; back in the garage the same aeroplane holds; and the guard is not vacuous - the same
  // world export, hashed in the garage, would have superseded them
  {
    const G = { on: true }, spec0 = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;
    const worldSpec = Object.assign(JSON.parse(JSON.stringify(spec0)), { engines: [{ type: 'rotax912_warp', mount: 'nose', place: { dx: 0, dy: 0 }, sense: 1 }],
      prop: Object.assign({}, spec0.prop, { D: 2.2 }) });                       // (the fixture flies the a65 on a 1.91 m prop)
    const store = { pq: null }, join = { up: true, spec: JSON.parse(JSON.stringify(spec0)) };
    const S = benchSession(store, join, { api: { inGarage: () => G.on } });
    const fp = S.window.BENCH_FP();
    const row = () => ({ verdict: 'held', ok: true, fp, fps: 'f3', sv: 0, pv: 0, when: '2026-10-20' });
    // (RE-PINNED 6 Dec - USER 6 Dec: one bench check, two stickers: the wing loading and the density altitude rows are lines of the
    //  bench check now - an old save's load / dalt rows leave it on restore (bench.js BENCH_RETIRED); the bench check is the one held)
    S.window.BENCH_RESTORE({ results: { shake: row(), load: row(), dalt: row() } }); S.flush();
    const held = () => { const R = S.window.BENCH_STATE().results; return ['shake'].filter(id => R[id] && R[id].ok && !R[id].stale).length; };
    const h0 = held();
    G.on = false; join.spec = JSON.parse(JSON.stringify(worldSpec));          // out in the world: the export is not the aeroplane
    S.window.BENCH_DIRTY(); S.flush();
    const h1 = held();
    G.on = true; join.spec = JSON.parse(JSON.stringify(spec0));               // back on the stand, the same aeroplane
    S.window.BENCH_DIRTY(); S.flush();
    const h2 = held();
    ok(/^[0-9a-f]{8}$/.test(fp || '') && h0 === 1 && h1 === 1 && h2 === 1,
       'a rebuild out in the world (the story\'s skip onto the final) supersedes nothing, and back in the garage the aeroplane holds (' + h0 + ', ' + h1 + ', ' + h2 + ' of 1 held)');
    join.spec = JSON.parse(JSON.stringify(worldSpec));                         // the negative: that export, in the garage
    let h3 = -1; try { S.window.BENCH_DIRTY(); S.flush(); } catch (e) {} h3 = held();
    ok(h3 === 0, 'the guard is not vacuous: the same engine and propeller rows hashed in the garage supersede it (' + h3 + ' held)');
    ok(/inGarage: \(\) => !!inGarage/.test(APP), 'app.js hands the bench whether the page is in the garage');
  }
  // G3780 (A0 T-P1 21:31: the roll-out screen's worst task 1.0 -> 2.8 s with cert-rule): THE BENCH WORKS ONLY ON A
  // GARAGE AT REST. Under the roll-out's screen (FLYDIY_HOLDS rollHold) a rebuild's fingerprint waits; the run queue asks too.
  // (RE-PINNED 2 Dec - USER 2 Dec: on demand only: R4's quiet re-run and R3's silent re-check are gone - a major change
  //  leaves its rows OUTDATED, the change named, and NOTHING runs until the player presses the bench check)
  {
    const spec0 = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;
    const H = { inGarage: true, holdRender: false, rollHold: false, craftAway: 0 };
    const BENCH_SRC = rd('src/viewer/bench.js');
    const store = { pq: null }, join = { up: true, spec: JSON.parse(JSON.stringify(spec0)) };
    const SY = { n: 0 };   // every bench pass syncs the build first (runOne): the passes, counted
    const S = benchSession(store, join, { api: { inGarage: () => true, sync: () => { SY.n++; return []; } } });
    S.window.FLYDIY_HOLDS = () => H;
    const fp = S.window.BENCH_FP();
    const row = () => ({ verdict: 'held', ok: true, fp, fps: 'f3', sv: 0, pv: 0, when: '2026-10-20' });
    S.window.BENCH_RESTORE({ results: { shake: row(), load: row(), dalt: row() } });
    try { S.flushN(50); } catch (e) {}
    // (RE-PINNED 6 Dec - USER 6 Dec: one bench check, two stickers: the wing loading and the density altitude rows are lines of the
    //  bench check now - an old save's load / dalt rows leave it on restore (bench.js BENCH_RETIRED); the bench check is the one held)
    const R = () => S.window.BENCH_STATE().results, ids = ['shake'];
    const held = () => ids.filter(id => R()[id] && R()[id].ok && !R()[id].stale).length;
    H.rollHold = true;                                                          // ROLL OUT pressed: the screen is up
    join.spec = Object.assign(JSON.parse(JSON.stringify(spec0)), { energy: Object.assign({}, spec0.energy, { vessels: [{ bay: 'nose', capacity: 60, form: 'box' }] }) });
    S.window.BENCH_DIRTY();
    let left = -1; try { left = S.flushN(40); } catch (e) {}
    const hHeld = held();
    H.rollHold = false;                                                         // the screen gone, the garage at rest
    let hRest = -1; for (let i = 0; i < 12 && hRest !== 0; i++) { try { S.flushN(1); } catch (e) {} hRest = held(); }
    try { S.flushN(40); } catch (e) {}
    const running = ids.filter(id => R()[id] && R()[id].running).length, stale = ids.filter(id => R()[id] && R()[id].stale).length;
    ok(hHeld === 1 && left > 0 && hRest === 0 && running === 0 && stale === 1,
       'under the roll-out screen a rebuild is fingerprinted only once the screen goes (' + hHeld + ' held while held, ' + hRest +
       ' at rest), and nothing runs after it (' + running + ' running, ' + stale + ' superseded)');
    // ON DEMAND ONLY (USER 2 Dec: "I don't think the certification should auto compute ... Compute only on demand, show when
    // outdated"): after the major edit, the garage idle far past the old re-check's 1.2 s - 0 bench passes, every row
    // OUTDATED with the change named; the player's press is the only thing that runs it
    const SY0 = SY.n; let idleLeft = -1; try { idleLeft = S.flushN(200); } catch (e) {}
    const stale2 = ids.filter(id => R()[id] && R()[id].stale).length, why = (R().shake && R().shake.why) || '';
    ok(SY.n === SY0 && stale2 === 1 && !ids.some(id => R()[id] && R()[id].running) && why.length > 0 && idleLeft === 0,   // (the session has no core change-namer: the R4 rows above name it)
       'a major edit then the garage idle: 0 bench passes and every row outdated, the change named - USER 2 Dec: on demand only (' +
       (SY.n - SY0) + ' passes, ' + stale2 + ' outdated: "' + why + '", timers left ' + idleLeft + ')');
    ok(BENCH_SRC.includes("'</s><i>outdated — ' + (r.why || 'the aeroplane changed') + ' — run the bench check</i>'")
       && BENCH_SRC.includes('measured under an older version — run the bench check to confirm'),
       'the outdated row says so and asks for the press; an older version\'s row says so too (USER 2 Dec: on demand only)');
    ok(!/scheduleRecheck|recheckUpdate|recheckT/.test(BENCH_SRC)
       && /const idle = \(\) => \{[\s\S]{0,260}FLYDIY_HOLDS[\s\S]{0,200}!H\.holdRender && !H\.rollHold && !H\.craftAway/.test(BENCH_SRC)
       && /if \(!idle\(\)\) return;/.test(BENCH_SRC),
       'no re-run left in the bench (no scheduleRecheck, no recheckUpdate - USER 2 Dec: on demand only); the run queue still waits for a garage at rest');
    ok(/const cur = r\.fp === F2now;/.test(BENCH_SRC) && /cur \? \{\} : \{ older: \{ sv: null, pv: null \} \}/.test(BENCH_SRC),
       'an f2 stamp of THIS game version restores as it is; an older version\'s is held and marked older (USER 2 Dec: on demand only)');
  }
  // G3780 CERT-POD: IN THE GARAGE, the pod fitted, resized and removed supersedes nothing (the bolt-on is outside the
  // certificate); and the session is not vacuous - a tank change on the same stand does supersede
  {
    const spec0 = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;
    const pod = { on: 1, len: 1.6, width: 0.5, depth: 0.35, noseFair: 0.3, tailFair: 0.5, x: 0.9, loadKg: 40, door: 'side' };
    const store = { pq: null }, join = { up: true, spec: JSON.parse(JSON.stringify(spec0)) };
    const S = benchSession(store, join, { api: { inGarage: () => true } });
    const fp = S.window.BENCH_FP();
    const row = () => ({ verdict: 'held', ok: true, fp, fps: 'f3', sv: 0, pv: 0, when: '2026-10-20' });
    // (RE-PINNED 6 Dec - USER 6 Dec: one bench check, two stickers: the wing loading and the density altitude rows are lines of the
    //  bench check now - an old save's load / dalt rows leave it on restore (bench.js BENCH_RETIRED); the bench check is the one held)
    S.window.BENCH_RESTORE({ results: { shake: row(), load: row(), dalt: row() } }); S.flush();
    const held = () => { const R = S.window.BENCH_STATE().results; return ['shake'].filter(id => R[id] && R[id].ok && !R[id].stale).length; };
    const hs = [];
    for (const p of [pod, Object.assign({}, pod, { len: 2.1, depth: 0.45 }), Object.assign({}, pod, { on: 0 })]) {
      join.spec = Object.assign(JSON.parse(JSON.stringify(spec0)), { pod: Object.assign({}, p) }); S.window.BENCH_DIRTY(); S.flush(); hs.push(held());
    }
    join.spec = Object.assign(JSON.parse(JSON.stringify(spec0)), { energy: Object.assign({}, spec0.energy, { vessels: [{ bay: 'nose', capacity: 60, form: 'box' }] }) });
    let hn = -1; try { S.window.BENCH_DIRTY(); S.flush(); } catch (e) {} hn = held();
    ok(/^[0-9a-f]{8}$/.test(fp || '') && hs.every(h => h === 1) && hn === 0,
       'in the garage the belly pod fitted, resized and removed supersedes nothing (' + hs.join(', ') + ' of 1 held); a tank change does (' + hn + ' held)');
  }
  // G680: the door's body is rollOutStand (rollOut decides the screen; from the shed the build's sync runs under it first)
  const rollAt = APP.indexOf('function rollOutStand(') >= 0 ? APP.indexOf('function rollOutStand(') : APP.indexOf('function rollOut(');
  const rollS = APP.slice(rollAt, rollAt + 800), fpAt = rollS.search(/window\.BENCH_ROLLOUT\(\)/), ceAt = rollS.indexOf('closeEditor()');
  ok(fpAt >= 0 && (ceAt < 0 || fpAt < ceAt), 'app.js rollOut fingerprints the aeroplane before it closes the editor');
}

// ---- NEGATIVE VERIFICATION ------------------------------------------------
if (SELF) {
  console.log('SELFTEST');
  const S = PL.plaqueSheet(); S.R('a row nobody explained', '1');
  ok(S.missing.length === 1, 'an unexplained row is recorded');
  const a = { wings: [{ span: 10 }], paint: { base: 1 } }, b = { wings: [{ span: 10 }], paint: { base: 2 } };
  ok(BE.benchFingerprint(a) === BE.benchFingerprint(b), 'paint does not count');
  ok(BE.benchFlightStep('NOT-A-PHASE') === 3, 'an unknown phase falls to the cruise step (and the check above would name it)');
  const p = PL.plaqueBandPos({ lo: 1 }, Infinity);
  ok(p === null, 'an infinite value has no marker');
}

// G3914 (A0 5 Nov: TAILWHEELS bumped PHYSICS_V and nobody re-stamped the story's Rufus; its body had moved too, the pilot rows' rename and the new rows, so the load withdrew it): A SHIPPED CERTIFICATE IS CURRENT.
// Each shipped stamped file: the bench check held under this GEN_SPEC_V and PHYSICS_V in the current scheme, the stamp the one recorded here, and the body the load door builds now the one recorded with it. The page's
// hash is the page's alone (its live export, last bits included), so the door's own hash stands beside it. A red here means re-stamp: load the file in the game, run the bench check, save the file the game writes, and
// record both hashes; never edit the plaque's numbers.
// CANON-REDS (PHYSICS_V 7 -> 9): the flight is awarded once and never re-flown (G3780 R6), so a re-stamp leaves the flight row on
// the fingerprint it was awarded under; `flight` records that one (absent: the page's)
// RUFUS-RESTAMP (the user 8 Dec, "Re-stamp the rufus"): PHYSICS_V 9 -> 10 (PHYSICS-AUDIT step 1, 5cb00ef4b) and the door's tail
// group moved with STABILATOR (af27a5688: the join states tail.ctl / stabUp / stabDn) - re-stamped on the page, physics 10
// RUFUS-RESTAMP-11 (A0 23 Dec, the reds release): PHYSICS_V 10 -> 11 (aerostep-3) - re-stamped on the game page (hp-test-3b built
// fc45f5987, the HP's hardware Chrome): FLIES A CIRCUIT, design pass, f3, spec 10, physics 11; the door's body unchanged (1a66f8b1)
const SHIPPED_CERTS = { 'builds/rufus_2026-10-18_certified.json': { page: 'a2a02271', door: '1a66f8b1', flight: '58f5a348' } };
if (CORE) {
  const LB = require(path.join(ROOT, 'tools', '_load_build.js'));
  for (const f of Object.keys(SHIPPED_CERTS)) {
    const W = SHIPPED_CERTS[f], J = JSON.parse(rd(f)), res = (J.plaque && J.plaque.results) || {}, sh = res.shake || {}, door = LB.gameSpecFull(J), fp = BE.benchFingerprint(door.benchLive, door.benchD);
    ok(sh.ok === true && !sh.stale && sh.design && sh.design.verdict !== 'fail', f + ': its bench check holds, the design not failed (' + sh.verdict + ')');
    ok(['flight'].every(k => res[k] && res[k].ok === true && !res[k].stale), f + ': the test flight held too, so the page reads it passed - RE-PINNED 6 Dec, USER 6 Dec: one bench check, two stickers (the wing loading a line of the bench check) (' + ['flight'].map(k => (res[k] || {}).verdict).join(', ') + ')');
    ok(sh.fps === 'f3' && sh.sv === CORE.GEN_SPEC_V && sh.pv === CORE.PHYSICS_V, f + ': stamped under this game (' + sh.fps + ', spec ' + sh.sv + ', physics ' + sh.pv + '; now ' + CORE.GEN_SPEC_V + ', ' + CORE.PHYSICS_V + ')');
    ok(sh.fp === W.page && (!res.flight || !res.flight.fp || res.flight.fp === (W.flight || W.page)), f + ': the plaque is the stamp recorded here (' + sh.fp + ', recorded ' + W.page + (W.flight ? '; flight awarded under ' + W.flight : '') + ')');
    ok(fp === W.door, f + ': the load door still builds the body that was stamped (' + fp + ', recorded ' + W.door + ')');
  }
}

console.log(`\n${checks - fails}/${checks} checks`);
console.log('GATE BENCH: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
