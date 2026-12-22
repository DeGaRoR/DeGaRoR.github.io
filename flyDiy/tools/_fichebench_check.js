#!/usr/bin/env node
// GATE FICHEBENCH - WS-505 (A0 22 Dec, Archibald): ONE CERTIFICATE FOR ONE AEROPLANE. The garage's bench check (66_gen_cert
// genLoadStatic, as app.js loadStatic calls it: the build's own params, the damage layer's member limits as drawn) and the
// fiche's Integrity page (66c genFicheLoad, the data; src/viewer/fiche_physics.js, the drawing) say the same thing: the
// verdict, the g it breaks up at, the member that goes first. Before, the page's headline was the old sandbag rig's (no
// member limits: it could only HOLD) - the user's Baron read "BROKE UP at 2.2 g, the mount tube" on the bench and "HELD -
// over yield" on its fiche.
// Per card of the validated set (tools/_load_build.js VALIDATED, through the game's load door), and the user's Baron when
// its card is in the tree:
//   VERDICT  the fiche's load data against an INDEPENDENT genLoadStatic call: the verdict, breakAt, the first member (index,
//            class, how)
//   PAGE     the Integrity page (desktop and phone) leads with that verdict: "Held 5.7 g..." / "Breaks up at x g · the <member>
//            tears|kinks first" / the verdict word - never the rig's own word when the two differ
// --selftest: the rows proven able to go red (the fiche given a broken-up verdict the bench never said; a held page)
// Run: node tools/_fichebench_check.js [--selftest]   (one final `GATE FICHEBENCH: PASS|FAIL`)
'use strict';
const path = require('path'), fs = require('fs');
const T = __dirname, FLY = path.join(T, '..');
process.chdir(FLY);
const C = require(path.join(T, 'flight_core.js'));
const LB = require(path.join(T, '_load_build.js'));
const FP = require(path.join(FLY, 'src', 'viewer', 'fiche_physics.js'));
const self = process.argv.includes('--selftest');
const EXTRA = { baron: 'builds/player/baron_2026-12-20.json' };   // (the user's Baron: checked once its card is in the tree)

const fails = [], notes = [];
let checks = 0;
const ok = (c, what) => { checks++; if (!c) fails.push(what); return !!c; };
const r1 = x => (Math.round(x * 10) / 10).toFixed(1);

function cfgOf(spec) {
  return { material: (spec.fuselage && spec.fuselage.material) || undefined,
           wingMaterial: typeof C.genSurfKey === 'function' ? C.genSurfKey(spec, 'wing', 0) : undefined };
}
// the page's headline as the drawing carries it (desktop: the head's title text; phone: the same words)
function pageText(D, phone) {
  const o = phone ? { name: 'x', reg: 'F-TEST', sig: 'Wingsmith', layout: { screen: 'phone', theme: 'dark', w: 360, h: null } }
                  : { theme: 'sheet', name: 'x', reg: 'F-TEST', sig: 'Wingsmith' };
  // (the words as read: every text run's content joined by one space - the phone's title wraps a long headline over lines)
  let svg; try { svg = FP.svg('integrity', D, o); } catch (e) { return 'THROW ' + e.message; }
  const words = [...svg.matchAll(/>([^<>]+)</g)].map(m => m[1].trim()).filter(Boolean).join(' ');
  return (words + ' ' + (/NaN|undefined|Infinity/.test(svg) ? 'NaN' : '')).replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
}
function expectHead(L) {
  if (L.verdict === 'HELD') return 'Held 5.7 g with nothing bent';
  if (L.verdict === 'BROKE UP' && L.breakAt != null) return 'Breaks up at ' + r1(L.breakAt) + ' g';
  return L.verdict;
}
// one card: the bench check, the fiche's data, the page
function card(k, spec) {
  const def = C.buildGen(spec), cfg = cfgOf(def.spec || spec);
  const B = C.genLoadStatic(def, cfg);
  const L = C.genFicheLoad(def);
  const D = { model: C.genFicheModel(def, {}), load: L, destroy: null };
  return { k, B, L, D };
}
function judge(r, tag) {
  const { k, B, L, D } = r, f0 = B.breakFirst, f1 = L.breakFirst;
  ok(L.ok && B.ok, tag + k + ': ' + (!B.ok ? 'the bench check did not run (' + B.why + ')' : 'the fiche load did not run (' + L.why + ')'));
  if (!(L.ok && B.ok)) return;
  ok(L.verdict === B.verdict, tag + k + ' VERDICT the fiche says ' + L.verdict + ', the bench check ' + B.verdict);
  ok((L.breakAt == null && B.breakAt == null) || (L.breakAt != null && B.breakAt != null && Math.abs(L.breakAt - B.breakAt) < 1e-9),
     tag + k + ' VERDICT breaks up at ' + L.breakAt + ' g on the fiche, ' + B.breakAt + ' g on the bench');
  ok((!f0 && !f1) || (f0 && f1 && f0.bi === f1.bi && f0.how === f1.how && (f0.cls || null) === (f1.cls || null)),
     tag + k + ' VERDICT the first member: fiche ' + JSON.stringify(f1) + ', bench ' + JSON.stringify(f0 && { bi: f0.bi, cls: f0.cls, how: f0.how }));
  const want = expectHead(L);
  for (const phone of [false, true]) {
    const s = pageText(D, phone);
    ok(!s.startsWith('THROW') && s.includes(want) && !/NaN|undefined|Infinity/.test(s),
       tag + k + ' PAGE (' + (phone ? 'phone' : 'desktop') + ') ' + (s.startsWith('THROW') ? s : 'does not lead with "' + want + '"'));
    if (L.rigVerdict && L.rigVerdict !== L.verdict && L.rigVerdict !== 'HELD')
      ok(!s.includes(L.rigVerdict), tag + k + ' PAGE (' + (phone ? 'phone' : 'desktop') + ') still prints the old rig\'s "' + L.rigVerdict + '"');
  }
  notes.push(`${tag}${k.padEnd(11)} ${L.verdict}${L.breakAt != null ? ' at ' + L.breakAt.toFixed(2) + ' g' : ''}${f1 ? ', first #' + f1.bi + ' ' + f1.cls + ' ' + f1.how : ''} (the old rig: ${L.rigVerdict}; ultimate ${B.ultYield != null ? B.ultYield.toFixed(0) + ' % of yield' : '-'})`);
}

const t0 = Date.now(), R = [];
for (const k of Object.keys(LB.VALIDATED)) {
  try { R.push(card(k, LB.loadValidated(k).spec)); } catch (e) { ok(false, k + ': THROW ' + e.message); }
}
for (const [k, f] of Object.entries(EXTRA)) {
  if (!fs.existsSync(path.join(FLY, f))) { notes.push(k + ': not in this tree (' + f + '), not checked'); continue; }
  try { R.push(card(k, LB.loadBuild(f).spec)); } catch (e) { ok(false, k + ': THROW ' + e.message); }
}
for (const r of R) judge(r, '');

if (self) {
  // the rows must catch: (1) a fiche that says BROKE UP where the bench held (or a different g / member where it broke up);
  // (2) a page that leads with the rig's word
  const r = R.find(x => x.L.ok && x.B.ok);
  if (!r) ok(false, 'SELFTEST no card ran');
  else {
    const n0 = fails.length;
    const Lb = Object.assign({}, r.L, r.B.verdict === 'BROKE UP' ? { breakAt: r.B.breakAt + 0.5 } : { verdict: 'BROKE UP', breakAt: 1.0, breakFirst: { bi: 0, cls: 'wing', how: 'tension' } });
    judge({ k: r.k, B: r.B, L: Lb, D: Object.assign({}, r.D, { load: Lb }) }, 'SELFTEST-1 ');
    const caught1 = fails.length > n0;
    fails.length = n0;
    const n1 = checks;
    const s = pageText(Object.assign({}, r.D, { load: Object.assign({}, r.L, { verdict: 'HELD — over yield' }) }), false);
    const caught2 = r.L.verdict !== 'HELD — over yield' && !s.includes(expectHead(r.L));
    checks = n1;
    ok(caught1, 'SELFTEST the VERDICT rows did not catch a fiche the bench contradicts');
    ok(caught2, 'SELFTEST the PAGE row did not catch a page led by another verdict');
    notes.push('selftest: ' + (caught1 && caught2 ? 'both planted faults caught' : 'a planted fault went unseen'));
  }
}

for (const n of notes) console.log('  ' + n);
for (const f of fails) console.log('  FAIL ' + f);
console.log(`  ${checks} checks, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log('GATE FICHEBENCH: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
