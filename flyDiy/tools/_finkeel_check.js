#!/usr/bin/env node
// GATE FINKEEL - THE FIN'S KEEL TAB FLIES WHERE IT IS DRAWN (21 Dec 2026, the user: "apply the tail fix straight away,
// confirm OK on jodel, cub cessna"; * Pilot's report: the keel tab (cage finKeel, default 1) was counted in Sv but its
// area flown on the fin's truss ABOVE the post, where the tab hangs UNDER it). Since FIN-KEEL the layer measures the tab
// (_fin_gen.js finMeasure keel), the join says it (tail.keel: S, dy under the post's top, dx aft of the root's
// mid-chord, c), the frame flies Sv - S on the truss and the aero puts S on its own fin strip at the drawn place.
// Through the game's load chain (_load_build.js loadBuild: the join), per card:
//   K1 DRAWN, FLOWN THERE: a card that draws the tab carries tail.keel, its built aeroplane has ONE keel strip, its
//      force point UNDER the post's top (and not under the post's foot by more than 5 cm), the fin's strips still sum
//      to Sv (0.5 %), the truss's to Sv - S
//   K2 NOT DRAWN, NOT FLOWN: a card that draws none (finKeel 0) carries no tail.keel and builds no keel strip
//   K3 NO NEW NODE: the same card with and without its tail.keel builds the same nodes (a light node would set the
//      integrator's step, G457) and one strip fewer without it
//   K4 THE MUTANT: the old rule (the keel's area left inside the truss, no keel strip) fails K1's judge - the row is
//      not blind
//
//   node tools/_finkeel_check.js            (~1 min)
'use strict';
process.env.FLYDIY_JOIN_NOCACHE = '1';
const path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
process.chdir(ROOT);
const C = require('./flight_core.js'), LB = require('./_load_build.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
// the validated three (the user's words) and a card on floats, each draws the tab; the Cherokee draws none
const DRAWN = ['builds/cub_2026-09-20_corrected.json', 'builds/candidates/jodel_geo.json', 'builds/cessna172r_2026-11-08.json',
  'builds/jodel_2026-09-20_corrected.json'];
const NONE = ['builds/player/pa28_cherokee_2026-12-04.json'];
const build = spec => C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
const at = (def, st) => { const a = [0, 0, 0]; for (const [i, w] of st.w) for (let k = 0; k < 3; k++) a[k] += w * def.nodes[i].p[k]; return a; };
// K1's judge: the drawn tab (the JOINED spec's tail.keel) against a built aeroplane
function judge(def, K) {
  const fins = def.strips.filter(s => s.kind === 'fin'), keel = fins.filter(s => s.part === 'keel');
  const Sv = def.spec.tail.Sv, sum = fins.reduce((a, s) => a + s.area, 0);
  const truss = fins.filter(s => s.part !== 'keel').reduce((a, s) => a + s.area, 0);
  const TPT = def.nodes.find(n => n.tag === 'TPT'), TPB = def.nodes.find(n => n.tag === 'TPB');
  const why = [];
  if (keel.length !== 1) why.push(keel.length + ' keel strips');
  else {
    const y = at(def, keel[0])[1];
    if (!(y < TPT.p[1] - 1e-6)) why.push('the keel force point ' + y.toFixed(3) + ' is not under the post top ' + TPT.p[1].toFixed(3));
    if (!(y > TPB.p[1] - 0.05)) why.push('the keel force point ' + y.toFixed(3) + ' is under the post foot ' + TPB.p[1].toFixed(3));
    if (Math.abs(keel[0].area - K.S) > 1e-9) why.push('keel strip ' + keel[0].area + ' vs drawn ' + K.S);
  }
  if (Math.abs(sum - Sv) > 0.005 * Sv) why.push('fin strips ' + sum.toFixed(4) + ' vs Sv ' + Sv.toFixed(4));
  if (Math.abs(truss - (Sv - K.S)) > 0.005 * Sv) why.push('truss ' + truss.toFixed(4) + ' vs Sv - S ' + (Sv - K.S).toFixed(4));
  return why;
}
let mutDone = false;
for (const f of DRAWN) {
  let B; try { B = LB.loadBuild(path.join(ROOT, f)); } catch (e) { ok(false, f + ': loadBuild threw ' + e.message); continue; }
  const K = B.spec.tail && B.spec.tail.keel;
  ok(!!K && K.S > 0, f + ': K1 the join says the drawn keel tab' + (K ? ' (S ' + K.S + ' m2, ' + K.dy + ' m under the post top, c ' + K.c + ')' : ''));
  if (!K) continue;
  const def = build(B.spec), why = judge(def, def.spec.tail.keel || K);
  ok(!why.length, f + ': K1 flown where drawn' + (why.length ? ': ' + why.join('; ') : ''));
  // K3: the same spec without its keel
  const s0 = JSON.parse(JSON.stringify(B.spec)); delete s0.tail.keel;
  const d0 = build(s0);
  const same = d0.nodes.length === def.nodes.length && d0.nodes.every((n, i) => n.tag === def.nodes[i].tag);
  ok(same && d0.strips.length === def.strips.length - 1, f + ': K3 no new node (' + def.nodes.length + ' / ' + d0.nodes.length +
     '), one strip more (' + def.strips.length + ' / ' + d0.strips.length + ')');
  // K4: the old rule, judged against the drawn tab - must fail
  if (!mutDone) { mutDone = true; const mw = judge(d0, K); ok(mw.length > 0, f + ': K4 the mutant (the old rule) is caught: ' + mw.join('; ')); }
}
for (const f of NONE) {
  let B; try { B = LB.loadBuild(path.join(ROOT, f)); } catch (e) { ok(false, f + ': loadBuild threw ' + e.message); continue; }
  const def = build(B.spec);
  ok(!(B.spec.tail && B.spec.tail.keel) && !def.strips.some(s => s.part === 'keel'), f + ': K2 no keel drawn, none flown');
}
console.log(`FINKEEL: ${pass} ok, ${fail} failed`);   // the counts on their own line: run_gates reads only a bare verdict line
console.log(fail ? `GATE FINKEEL: FAIL (${fail} of ${pass + fail} failed)` : 'GATE FINKEEL: PASS');
process.exit(fail ? 1 : 0);
