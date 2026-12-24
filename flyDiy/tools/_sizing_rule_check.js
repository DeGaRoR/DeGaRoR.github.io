#!/usr/bin/env node
// GATE SIZINGRULE (WS-524, USER 23 Dec): THE SIZED CARDS HOLD THEIR RATING. For every card, the bench to destruction
// (66c genFicheDestroy, the card's own certificate) on the unsized frame and on the sized one (the card's spec.sizing):
//   - no sized member breaks below the rated (ultimate) load, nor earlier than the unsized card - except where the user
//     ruled it holds (HOLDS: USER 23 Dec, "Yes, ok" to the fleet table: the certificate's promise holds - every member
//     reaches its rating; the stiffer sized members move where the first overrun happens);
//   - the first break, both sides, is the pinned one (W10 deform-table on b94549179b, ci/deform-table/rule.txt) within
//     PIN_TOL g: a move is a re-pin with a written reason, never silent.
// The LS4 is pinned UNSIZED (USER 23 Dec: until its tail fittings are redesigned).
//
//   node tools/_sizing_rule_check.js [--only=<card>] [--jobs=N]
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const T = __dirname, ROOT = path.join(T, '..');
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const PIN_TOL = 0.02;
// [card, unsized first break g, sized first break g, rated g] - W10 deform-table rule.txt (23 Dec)
const PINS = [
  ['builds/cub_2026-09-20_corrected.json', 6.01, 6.01, 5.70], ['builds/jodel_2026-09-20_corrected.json', 6.01, 6.01, 5.70],
  ['builds/cessna172r_2026-11-08.json', 6.46, 6.98, 5.70], ['builds/candidates/dc3_2026-10.json', 5.708, 5.700, 5.70],
  ['builds/candidates/stearman_2026-10.json', 4.04, 6.10, 5.70], ['builds/candidates/camel_2026-10.json', 6.555, 6.175, 5.70],
  ['builds/candidates/tigermoth_2026-10.json', 5.44, 6.08, 5.70], ['builds/archaeopteryx_2026-11-10.json', 6.02, 6.02, 5.70],
  ['builds/candidates/pc6_drafting_2026-11-11.json', 6.127, 6.120, 5.70], ['builds/candidates/ls4_2026-11.json', 3.13, null, 7.95],
  ['builds/player/beaver_2026-12-04.json', 6.02, 6.02, 5.70], ['builds/player/chinook_modified_2026-12-04.json', 6.238, 5.937, 5.70],
  ['builds/player/chinook_stol_2026-12-04.json', 6.135, 6.120, 5.70], ['builds/player/christen_eagle_2026-12-04.json', 6.33, 9.35, 9.00],
  ['builds/player/garage_touring_prototype_2026-12-04.json', 5.72, 5.85, 5.70], ['builds/player/lazair_2026-12-04.json', 5.20, 5.20, 4.50],
  ['builds/player/minimax_2026-12-04.json', 7.62, 7.62, 5.70], ['builds/player/pa28_cherokee_2026-12-04.json', 6.49, 6.52, 5.70],
  ['builds/player/pipistrel_starter_2026-12-04.json', 5.79, 5.79, 5.70], ['builds/player/risen_2026-12-04.json', 6.03, 6.08, 5.70],
  ['builds/player/spitfire_wip_2026-12-04.json', 5.41, 9.52, 9.00]];
// USER 23 Dec ("Yes, ok"): above the rating but a hair earlier than unsized - the certificate's promise holds
const HOLDS = { dc3_2026: 1, camel_2026: 1, pc6_drafting_2026: 1, chinook_stol_2026: 1, chinook_modified_2026: 1 };
const holds = f => Object.keys(HOLDS).some(k => path.basename(f).startsWith(k));
function one(f) {
  const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
  const spec = LB.loadBuild(path.join(ROOT, f)).spec;
  const at = sized => {
    C.genSizeMapSet(sized ? undefined : null);
    let def; try { def = C.buildGen(spec); } finally { C.genSizeMapSet(undefined); }
    const v = C.genFicheDestroy(def);
    return { breakAt: v && v.breakAt, applied: !!(def.parts.sizing && def.parts.sizing.applied), ult: def.cert ? def.cert.ult : null };
  };
  const u = at(false), s = spec.sizing ? at(true) : null;
  return { f, u, s };
}
if (opt('one')) { process.stdout.write(JSON.stringify(one(opt('one'))) + '\n'); process.exit(0); }
const list = PINS.filter(p => !opt('only') || p[0].includes(opt('only')));
const jobs = Math.max(1, +opt('jobs', 1));
let bad = 0, run = 0, q = list.slice();
const res = {};
function next() {
  if (!q.length) { if (run === 0) finish(); return; }
  const p = q.shift(); run++;
  cp.execFile(process.execPath, [__filename, '--one=' + p[0]], { cwd: ROOT, maxBuffer: 1 << 24 }, (err, out) => {
    run--; try { res[p[0]] = JSON.parse(String(out).trim().split('\n').pop()); } catch (e) { res[p[0]] = { err: (err && err.message || String(e)).slice(0, 200) }; }
    next();
  });
}
function finish() {
  for (const [f, pu, ps, ult] of list) {
    const r = res[f], b = path.basename(f, '.json').padEnd(40);
    if (!r || r.err) { bad++; console.log('FAIL', b, 'ERR', r && r.err); continue; }
    const u = r.u.breakAt, s = r.s ? r.s.breakAt : null, why = [];
    if (u == null || Math.abs(u - pu) > PIN_TOL) why.push('unsized first break ' + u + ' vs pinned ' + pu);
    if (ps == null) { if (r.s) why.push('carries a sizing: USER 23 Dec keeps it unsized'); }
    else {
      if (!r.s || !r.s.applied) why.push('its sizing does not apply (GATE SIZING)');
      else {
        if (Math.abs(s - ps) > PIN_TOL) why.push('sized first break ' + s + ' vs pinned ' + ps);
        if (s < ult - 1e-6) why.push('sized first break ' + s + ' below the rated ' + ult);
        else if (s < u - 1e-6 && u >= ult && !holds(f)) why.push('sized ' + s + ' earlier than unsized ' + u + ' (not among USER 23 Dec\'s holds)');
      }
    }
    if (why.length) { bad++; console.log('FAIL', b, why.join('; ')); }
    else console.log('PASS', b, 'first break ' + (u != null ? u.toFixed(3) : '-') + ' -> ' + (s != null ? s.toFixed(3) : 'unsized') + ' (rated ' + ult + ')' + (holds(f) && s < u ? ' - holds, USER 23 Dec' : ''));
  }
  console.log(bad ? 'SIZINGRULE FAIL ' + bad : 'SIZINGRULE PASS ' + list.length);
  process.exit(bad ? 1 : 0);
}
for (let i = 0; i < jobs; i++) next();
