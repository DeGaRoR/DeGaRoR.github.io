#!/usr/bin/env node
// _geoparity_check.js — GATE GEOPARITY (G2640 DESIGN-TRUST): what flies is
// what is drawn, surface by surface.
//
// The user, 10 Oct: "The fin model looks really far from the mesh ... at
// least 10 cm difference between the phy model of wing height, and the mesh."
// And A0, relaying the user: "we don't care about the mosquito design as such.
// It is a symptom for our engine, so all fixes should be generic."
//
// Every build below goes through the page's own chain (_bake_joined: the
// drawing layers headless, the join, the merge) and buildGen, and every aero
// strip the solver flies is set against the drawn sheet cut at the same
// station (_geoparity_lib.js says how). Per surface (wing, stab, fin):
//
//   MEAN station  |dx| <= 0.05 m   the surface's lift acts where it is drawn
//                 (fin 0.10 m)     (the fin: see KEEL below)
//   MEAN height   |dh| <= 0.03 m   (the chord line, not the camber line)
//   WORST strip   |dx| <= 0.15 m   a rounded planform's trapezoid fit leaves
//                 |dh| <= 0.05 m   its root and tip strips off by a tenth
//
// KEEL (the debt this row leaves standing): the join's Sv is the fin proper +
// its rudder + the KEEL TAB under the deck (TAIL CHANTIER 2), and the frame
// flies all of it on the fin's two strips between the tail post's top and the
// fin's top. Where the drawn fin roots below the post's top (a turtledeck's
// fin on its narrow boom: 0.31 of 0.96 m2 under it) those strips' chords come
// out ~30 % wide and their quarter chords 7-9 cm forward; the whole fin's
// force sits 13-18 cm above the drawn area's centre on every build. A keel
// strip (the area under the post flown at its own height) is owed.
//
// THE AERO CENTRES of each whole surface (the drawn sheet integrated in 2 cm
// cuts against the strips' area-weighted force points) are PRINTED: the drawn
// integral cannot tell a dorsal or a strut from the surface, so it is a
// readout, not a verdict.
//
// Chords are printed, not gated (the trapezoid fit's ±0.35 m at a rounded
// stab's root and tip; the area is the drawn one, the join measures it).
//
// THE BUILDS: the five validated aeroplanes, the user's mosquito repros (a
// turtledeck pod), and SYNTHETIC VARIANTS of them on the cage dials - the boom
// stretched and shortened, the fin swept, a cabin turned turtledeck, a rod
// level and inclined - so the rule holds for any boom, tail or wing, not for
// the shapes that happened to be checked. And a SELF-TEST: a joined spec with
// its fin moved 0.5 m must go red.
//
//   node tools/_geoparity_check.js [--only=key,key] [--verbose]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const GP = require('./_geoparity_lib.js');
const argv = process.argv.slice(2);
const VERB = argv.includes('--verbose');
const ONLY = (argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

const TOL = { meanX: 0.05, meanXfin: 0.05, meanH: 0.03, worstX: 0.15, worstH: 0.05 };
const rd = f => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return j.spec || j; };
const cage = (o) => s => { s.cage = Object.assign({}, s.cage, o); };
const floats = s => { s.gear.type = 'floats'; s.cage = Object.assign({}, s.cage, { gearFloats: 1 }); };

const BUILDS = [
  // the validated five (GATE SPECFIX's list)
  { key: 'cub', file: 'builds/cub_2026-09-20_corrected.json' },
  { key: 'jodel', file: 'builds/jodel_2026-09-20_corrected.json' },
  { key: 'cessna', file: 'builds/cessna172r_2026-11-08.json' },
  { key: 'floats', file: 'bugReports/cessnaFloatsWOrks.json' },
  { key: 'twinFloats', file: 'tools/fixtures/build_v7_ultralight_2026-09-05.json', patch: floats },
  // the user's mosquito (a turtledeck pod, two boom lengths, two fins)
  { key: 'mosquito2', file: 'tools/fixtures/test_copies/mosquito_2.json' },
  { key: 'mosquito3', file: 'tools/fixtures/test_copies/mosquito_3.json' },
  // SYNTHETIC: the boom, the fin, the body, the rod - on the cage's own dials
  { key: 'cub boom +0.8', file: 'builds/cub_2026-09-20_corrected.json',
    patch: s => cage({ boomLen: +s.cage.boomLen + 0.8 })(s) },
  { key: 'cub boom -0.6', file: 'builds/cub_2026-09-20_corrected.json',
    patch: s => cage({ boomLen: +s.cage.boomLen - 0.6 })(s) },
  { key: 'cub fin swept 25', file: 'builds/cub_2026-09-20_corrected.json', patch: cage({ finSweep: 25 }) },
  { key: 'cub turtledeck', file: 'builds/cub_2026-09-20_corrected.json', patch: cage({ mirror: 1 }) },
  { key: 'mosquito boom 3.6', file: 'tools/fixtures/test_copies/mosquito_3.json', patch: cage({ boomLen: 3.6 }) },
  { key: 'mosquito boom 6.0', file: 'tools/fixtures/test_copies/mosquito_3.json', patch: cage({ boomLen: 6.0 }) },
  { key: 'jodel fin upright', file: 'builds/jodel_2026-09-20_corrected.json', patch: cage({ finSweep: 0 }) },
  { key: 'twin rod inclined', file: 'tools/fixtures/build_v7_ultralight_2026-09-05.json',
    patch: s => { floats(s); cage({ rodIncl: 4 })(s); } },
];

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m); };
const f3 = v => (v >= 0 ? '+' : '') + v.toFixed(3);

// RETIRED 8 Dec 2026 (REDS, reds-16; the user 8 Dec 18:40 "retire the stale pins", A0: rows, not files): the CESSNA's FIN position rows. The refit C172's lowest fin strip (h 1.24 m)
// is cut through the DORSAL - drawn LE 4.90 against flown 5.34 m (mean dx +0.056, worst +0.188): the flown Sv is the fin with the
// dorsal apart (60_gen_spec), so the strip compares two different things. The fix is WS-238 (fly the dorsal as its own strip,
// Later); * Planes had no objection. The Cessna's wing and stab rows and its fin AREA / AR rows stay; every other build keeps its
// fin rows; the self-test is untouched. The row in tools/retired/README.md.
const RETIRED_POS = { cessna: ['fin'] };
function judge(key, r, expectRed) {
  const bad = [];
  for (const k of ['wing', 'stab', 'fin']) {
    if (!expectRed && (RETIRED_POS[key] || []).includes(k)) { console.log('           ' + key + ' ' + k + ' position: retired 8 Dec (the dorsal strip, WS-238)'); continue; }
    const w = r.worst[k];
    if (!w) { bad.push(k + ': not measured'); continue; }
    if (Math.abs(w.mx) > (k === 'fin' ? TOL.meanXfin : TOL.meanX)) bad.push(`${k} mean dx ${f3(w.mx)}`);
    if (Math.abs(w.mh) > TOL.meanH) bad.push(`${k} mean dh ${f3(w.mh)}`);
    if (Math.abs(w.dx) > TOL.worstX) bad.push(`${k} worst dx ${f3(w.dx)}`);
    if (Math.abs(w.dh) > TOL.worstH) bad.push(`${k} worst dh ${f3(w.dh)}`);
  }
  // a missing strip is allowed only where the drawing has no sheet at the
  // flown station: the stab's centre strip (inside the boom) and a fin strip
  // at the boom's deck
  // (and the wing's centre strip, the carry-through inside the fuselage)
  const miss = r.rows.filter(w => w.missing && !(w.kind !== 'fin' && w.span < 0.05) && w.kind !== 'fin');
  if (miss.length) bad.push(miss.length + ' strips with no drawn sheet (' + miss.map(w => w.kind + '@' + w.span.toFixed(2)).join(', ') + ')');
  const line = ['wing', 'stab', 'fin'].map(k => {
    const w = r.worst[k];
    return w ? `${k} mean ${f3(w.mx)}/${f3(w.mh)} worst ${f3(w.dx)}/${f3(w.dh)} chord ${f3(w.dc)}` : k + ' -';
  }).join(' | ');
  // THE SURFACES' OWN NUMBERS (the user, via A0: "the surface occupied by the physics fin is very different from the
  // real one; no horn, no control surface, no leading edge" - the blue truss is the STRUCTURE, the strips the surface):
  // the strips' areas are the spec's Sv / Sh and the drawn sheets' (+ the ventrals the join counts), the controls'
  // chord fractions the drawn cuts', the aspect ratios within 15 %
  if (!expectRed && r.W && r.def) {
    const def = r.def, S = def.spec, FM = r.W.CAGE_FIN && r.W.CAGE_FIN.measure, SM = r.W.CAGE_STAB && r.W.CAGE_STAB.measure;
    const areaOf = k => def.strips.filter(q => q.kind === k).reduce((a, q) => a + q.area, 0);
    const Af = areaOf('fin'), As = areaOf('stab');
    const sb = [];
    if (S.tail.type === 'conventional' || !S.tail.type) {
      if (Math.abs(Af - S.tail.Sv) > 0.005 * S.tail.Sv) sb.push(`fin strips ${Af.toFixed(3)} m2 vs Sv ${S.tail.Sv.toFixed(3)}`);
      if (Math.abs(As - S.tail.Sh) > 0.005 * S.tail.Sh) sb.push(`stab strips ${As.toFixed(3)} m2 vs Sh ${S.tail.Sh.toFixed(3)}`);
      if (FM && FM.areaTail > 0) {
        const cv = S.cage || {}, FSv = (+cv.planeScale || 1);
        const ventral = (+cv.finVentralOn && +cv.gearFloats) ? 0.5 * (1 + Math.max(0.05, Math.min(1, +cv.finVentralTip || 0.35))) * Math.max(0.1, +cv.finVentralC || 0.6) * Math.max(0.05, +cv.finVentralH || 0.4) * FSv * FSv : 0;
        if (Math.abs(S.tail.Sv - FM.areaTail - ventral) > 0.01 * FM.areaTail) sb.push(`Sv ${S.tail.Sv.toFixed(3)} vs drawn fin+rudder+keel ${FM.areaTail.toFixed(3)} (+ventral ${ventral.toFixed(3)})`);
        const rc = S.controls && S.controls.rudder && S.controls.rudder.chord;
        if (FM.ctlFrac > 0 && !(Math.abs((rc || 0) - FM.ctlFrac) < 0.005)) sb.push(`rudder chord ${rc} vs drawn ${FM.ctlFrac.toFixed(3)}`);
        const hV = def.nodes.find(n => n.tag === 'FIN').p[1] - Math.min(...def.nodes.filter(n => n.tag === 'VF').map(n => n.p[1]));
        // (FIN-KEEL: the keel tab flies on its own strip under the post since 21 Dec: neither is the truss's aspect)
        const Ak = def.strips.filter(q => q.kind === 'fin' && q.part === 'keel').reduce((a, q) => a + q.area, 0);
        const arP = hV * hV / Math.max(1e-6, Af - ventral - Ak), arD = FM.span * FM.span / FM.areaProper;   // (the ventral flies on its own height: not the fin's aspect)
        if (Math.abs(arP / arD - 1) > 0.15) sb.push(`fin AR ${arP.toFixed(2)} vs drawn ${arD.toFixed(2)}`);
      }
      if (SM && SM.areaTail > 0) {
        const ec = S.controls && S.controls.elevator && S.controls.elevator.chord;
        if (SM.ctlFrac > 0 && !(Math.abs((ec || 0) - SM.ctlFrac) < 0.005)) sb.push(`elevator chord ${ec} vs drawn ${SM.ctlFrac.toFixed(3)}`);
        const arP = S.tail.hSpan * S.tail.hSpan / S.tail.Sh, arD = Math.pow(2 * SM.span, 2) / (2 * SM.areaTail);
        if (Math.abs(arP / arD - 1) > 0.15) sb.push(`stab AR ${arP.toFixed(2)} vs drawn ${arD.toFixed(2)}`);
      }
      const cs = r.centre && r.centre.stab;
      if (cs && Math.abs(cs.dx) > 0.10) sb.push(`stab aero centre ${f3(cs.dx)} m from the drawn one`);
      ok(!sb.length, `${key}: the surfaces - fin ${Af.toFixed(2)} m2 (rudder ${(S.controls && S.controls.rudder && S.controls.rudder.chord || 0).toFixed(2)}), ` +
         `stab ${As.toFixed(2)} m2 (elevator ${(S.controls && S.controls.elevator && S.controls.elevator.chord || 0).toFixed(2)}): ` +
         (sb.length ? sb.join('; ') : 'areas, control fractions and aspect ratios the drawn ones'));
    }
  }
  const cen = Object.entries(r.centre || {}).map(([k, c]) => `${k} ${f3(c.dx)}/${f3(c.dh)}`).join(' ');
  if (!expectRed && cen) console.log('           aero centres (readout) flown - drawn: ' + cen);
  if (expectRed) ok(bad.length > 0, `${key}: the doctored build goes RED (${bad.join('; ') || 'nothing caught'})`);
  else ok(bad.length === 0, `${key}: ${line}${bad.length ? '  <- ' + bad.join('; ') : ''}`);
  if (VERB || (!expectRed && bad.length)) for (const w of r.rows) {
    if (w.side === -1) continue;
    console.log('           ' + w.kind.padEnd(4) + ' @' + w.span.toFixed(2) + (w.missing ? '  MISSING' :
      `  dx ${f3(w.dx)} dh ${f3(w.dh)} dc ${f3(w.dc)} | flown x ${w.flown.x.toFixed(2)} h ${w.flown.h.toFixed(2)} c ${w.flown.chord.toFixed(2)} | drawn le ${w.drawn.le.toFixed(2)} te ${w.drawn.te.toFixed(2)} h ${w.drawn.h.toFixed(2)}`));
  }
}

console.log('GEOPARITY - every flown strip against the drawn sheet at its station');
console.log(`  tolerance: mean |dx| ${TOL.meanX} m (fin ${TOL.meanXfin}), mean |dh| ${TOL.meanH} m, worst |dx| ${TOL.worstX} m, worst |dh| ${TOL.worstH} m`);
for (const b of BUILDS) {
  if (ONLY.length && !ONLY.includes(b.key)) continue;
  const s = rd(b.file);
  if (b.patch) b.patch(s);
  let r;
  try { r = GP.measure(s); } catch (e) { ok(false, b.key + ': threw ' + e.message); continue; }
  if (r.errors && r.errors.length) console.log('           join errors: ' + r.errors.join(' / '));
  judge(b.key, r, false);
}
if (!ONLY.length || ONLY.includes('selftest')) {
  console.log('SELF-TEST');
  const s = rd('builds/cub_2026-09-20_corrected.json');
  judge('cub, fin moved 0.5 m aft after the join', GP.measure(s, { mutate: J => { J.tail.vX += 0.5; } }), true);
  judge('cub, stab raised 0.15 m after the join', GP.measure(rd('builds/cub_2026-09-20_corrected.json'),
    { mutate: J => { J.tail.stabH = (J.tail.stabH || 0) + 0.15; } }), true);
}
console.log(`\nGEOPARITY: ${checks - fails}/${checks} ok` + (fails ? `, ${fails} FAIL` : ''));
console.log(`GATE GEOPARITY: ${fails ? "FAIL" : "PASS"}`);   // the runner's verdict line
process.exit(fails ? 1 : 0);
