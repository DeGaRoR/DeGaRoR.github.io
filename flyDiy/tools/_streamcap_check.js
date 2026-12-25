#!/usr/bin/env node
// _streamcap_check.js - GATE STREAMCAP (Perf Lead 25 Dec, A0; WS-475): WHILE THE PHYSICS RUNS BEHIND THE WALL, THE WORLD STREAMS ON A
// SMALLER SHARE. app.js sets window.FLYDIY_STREAM_K each frame of a flight (STREAMCAP.k when the worker's dilation is under 0.97, else 1);
// the streaming jobs read it through their own streamK() and scale their per-frame milliseconds by it.
//
//   node tools/_streamcap_check.js   -> "GATE STREAMCAP: PASS|FAIL", exit 1 on FAIL
//
// 1. every streamK() is the same clamp: 1 for no value, 0, a negative, 1 or more, NaN; the value itself in (0, 1)
// 2. the five scaled sites: the plants' shared ledger (cover_ring), the houses' bank on both its credit lines (render_premises),
//    the houses' parts (scenery_life), the town's geometry and the far tree planting (render_world) - and the floors kept: an urgent tree
//    chunk keeps FILL.urgentMs, the town's geometry near the eye (dEye < 2500) still takes the rest at once
// 3. app.js: k is set on EVERY frame before the world's update (back to 1 when the flight stops), only for a live worker flight out of
//    the shed and the opening, never on a rig (legacy pacer), the threshold the slow note's (0.97); ?streamcap=0 is off, 0.5 the default
// 4. nothing else writes FLYDIY_STREAM_K
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; };
const V = path.join(__dirname, '..', 'src', 'viewer'), rd = f => fs.readFileSync(path.join(V, f), 'utf8');
const SRC = { cover_ring: rd('cover_ring.js'), render_premises: rd('render_premises.js'), scenery_life: rd('scenery_life.js'), render_world: rd('render_world.js'), app: rd('app.js') };
const DEF = "const streamK = () => { const k = typeof window !== 'undefined' ? +window.FLYDIY_STREAM_K : 1; return k > 0 && k < 1 ? k : 1; };";

// 1. the clamp, run
{ const each = ['cover_ring', 'render_premises', 'scenery_life', 'render_world'].map(k => [k, (SRC[k].split(DEF).length - 1)]);
  ok(each.every(([, n]) => n === 1), 'one streamK() in each job file, the same text: ' + each.map(([k, n]) => k + ' ' + n).join(', '));
  const run = v => vm.runInNewContext(DEF + ' streamK()', { window: { FLYDIY_STREAM_K: v } });
  const cases = [[undefined, 1], [null, 1], [0, 1], [-0.5, 1], [1, 1], [1.5, 1], [NaN, 1], ['x', 1], [0.5, 0.5], [0.3, 0.3], ['0.5', 0.5]];
  const got = cases.map(([v]) => run(v));
  ok(cases.every(([, w], i) => got[i] === w), 'the clamp: ' + cases.map(([v], i) => String(v) + ' -> ' + got[i]).join(', '));
  ok(vm.runInNewContext(DEF + ' streamK()', {}) === 1, 'no window (node, a worker): 1'); }

// 2. the scaled sites and the floors
{ const C = SRC.cover_ring, P = SRC.render_premises, L = SRC.scenery_life, W = SRC.render_world;
  ok(/return LEDGER\.spent < LEDGER_MS \* streamK\(\); \};/.test(C) && !/LEDGER\.spent < LEDGER_MS;/.test(C), 'cover_ring: the shared planting ledger is LEDGER_MS x streamK()');
  ok((P.match(/S\.bank = Math\.min\(S\.cap, S\.bank \+ S\.budget \* streamK\(\)\);/g) || []).length === 2 && !/S\.bank \+ S\.budget\);/.test(P), "render_premises: both of the houses' bank credits are budget x streamK()");
  ok(/performance\.now\(\) - t0 < LIFE_SLICE_MS \* streamK\(\) && !\(SL/.test(L), "scenery_life: the houses' parts slice is LIFE_SLICE_MS x streamK()");
  ok(/geoStep\(GEO_MS \* streamK\(\), dEye < 2500\)/.test(W), "render_world: the town's geometry is GEO_MS x streamK(), and near the eye (dEye < 2500) still the rest at once");
  ok(/const pk = paced \* streamK\(\);/.test(W) && /fillStep\(eye, Math\.max\(urgentNow \? Math\.max\(pk, FILL\.urgentMs\) : pk, slLeft\), cg\);/.test(W),
    'render_world: the far tree planting is paced x streamK(), an urgent chunk keeps FILL.urgentMs, the settle slice its own'); }

// 3. app.js
{ const A = SRC.app;
  ok(/let k = 0\.5; try \{ const m = \/\[\?&\]streamcap=\(\[0-9\.\]\+\)\/\.exec/.test(A) && /return \{ on: k > 0 && k < 1, k: k > 0 && k < 1 \? k : 1, frames: 0, capped: 0 \};/.test(A),
    'app.js: STREAMCAP 0.5 by default, ?streamcap=<k> another share, ?streamcap=0 (or 1) off');
  const i = A.indexOf("{ let k = 1;   // STREAM-CAP"), j = A.indexOf('if (introAt && WF) WF.worldUpdate(introAt);');
  const blk = i >= 0 ? A.slice(i, j) : '';
  ok(i > 0 && j > i && j - i < 900, "app.js: k is worked out on every frame just before the world's update (k = 1 first)");
  ok(/if \(STREAMCAP\.on && !inShed && !introAt && running && SIMW && SIMW\.live && SIMW\.live\(\)\) \{/.test(blk)
    && /if \(!st\.legacy && st\.dilation != null && st\.dilation < 0\.97\) k = STREAMCAP\.k;/.test(blk)
    && /window\.FLYDIY_STREAM_K = k; \}/.test(blk),
    'app.js: capped only in a live worker flight out of the shed and the opening, never on a rig, under the slow note\'s 0.97');
  const writers = Object.entries(SRC).map(([k, s]) => [k, (s.match(/FLYDIY_STREAM_K\s*=/g) || []).length]);
  ok(writers.every(([k, n]) => n === (k === 'app' ? 1 : 0)), 'one writer of FLYDIY_STREAM_K (app.js): ' + writers.map(([k, n]) => k + ' ' + n).join(', ')); }

console.log(fails ? 'GATE STREAMCAP: FAIL' : 'GATE STREAMCAP: PASS');
process.exit(fails ? 1 : 0);
