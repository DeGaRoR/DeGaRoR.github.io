#!/usr/bin/env node
// _papioff_check.js - GATE PAPIOFF (WS-144, the user 1 Dec ~00:50: "the papi/vasi lights do not disappear when unselected").
// The runway inspector's "lights at end k" set to none (or to a VASI) changed the record, and the PAPI went on standing:
//   (a) THE EDITOR'S OVERLAY (render_premises: every strip's taxi pattern while editing) built pattern_vis WITHOUT the
//       aerodrome, and pattern_vis reads the record's `papi` off it - no aerodrome, a PAPI at both ends whatever was chosen;
//   (b) THE GAME'S OVERLAY (app.js patternVisFor: the route's field) was built once per route, off the aerodrome as it
//       stood then - an edit of the field's lights reached it at the next route, not the next frame.
// HOLDS: pattern_vis on the real three with the record's choice - none at an end stands nothing there (no unit shown in any
// pool, no mesh drawn), by day and by night (the levels the flight loop hands it), after any number of updates; switched
// on again (a rebuild with the record's new choice) the units are back; a VASI is a VASI; and the two places that build it
// hand it the aerodrome (render_premises, every call) or rebuild it when the field's choice changes (app.js, its watch).
//   node tools/_papioff_check.js  -> "GATE PAPIOFF: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
global.THREE = THREE;
const C = require(path.join(T, 'flight_core.js'));
for (const k of Object.keys(C)) global[k] = C[k];
const { buildPatternVis } = require(path.join(ROOT, 'src', 'viewer', 'pattern_vis.js'));
let fails = 0, nOk = 0;
const ok = (c, m, x) => { console.log((c ? '  ok     ' : '  FAIL   ') + m + (x !== undefined ? '  (' + x + ')' : '')); if (c) nOk++; else fails++; };
const world = C.makeWorld();
const home = world.aerodromes.find(a => a.id === 'HOME') || world.aerodromes[0];
const pat = C.sitePattern(home, C.siteOf(home.id));
const gy = (x, z) => world.terrainH(x, z);
// what the PAPI layer draws: the visible meshes and the units shown in them (a pool's slot: the template's 24 vertices, a
// hidden one collapsed to a point)
const drawn = pv => { let meshes = 0, units = 0; pv.layers.papi.traverse(o => { if (!o.isMesh || !o.visible) return; meshes++;
  const A = o.geometry.attributes.position; if (!A) return; const a = A.array;
  for (let s = 0; s < a.length / 72; s++) { let flat = true; for (let k = 1; k < 24 && flat; k++) if (a[s * 72 + k * 3] !== a[s * 72] || a[s * 72 + k * 3 + 1] !== a[s * 72 + 1] || a[s * 72 + k * 3 + 2] !== a[s * 72 + 2]) flat = false; if (!flat) units++; } });
  return { meshes, units }; };
const eyes = []; for (const ap of pat.approaches) for (const [d, deg] of [[600, 2], [600, 3], [2000, 3.2], [2000, 6]]) eyes.push([ap.aimAP[0] - ap.u[0] * d, gy(ap.aimAP[0], ap.aimAP[1]) + d * Math.tan(deg * Math.PI / 180), ap.aimAP[1] - ap.u[1] * d]);
const sweep = (pv, fn) => { for (const lv of [1.2, 0.37, 3.9]) for (const e of eyes) { pv.papiUpdate(e[0], e[1], e[2], lv); fn(drawn(pv), lv); } };   // the day's level and two nights'
const at = papi => buildPatternVis(THREE, pat, gy, { patternPath: C.patternPath, aero: Object.assign({}, home, { papi }) });
{ const pv = at([false, false]); let worst = { meshes: 0, units: 0 };
  sweep(pv, d => { worst = { meshes: Math.max(worst.meshes, d.meshes), units: Math.max(worst.units, d.units) }; });
  ok(!worst.meshes && !worst.units, 'none at both ends: nothing drawn, no unit in any pool, by day and by night, every update', JSON.stringify(worst)); }
{ const pv = at([true, false]); let n = -1, bad = 0; sweep(pv, d => { if (n < 0) n = d.units; if (d.units !== 4) bad++; });
  ok(n === 4 && !bad, 'a PAPI at one end, none at the other: four units, the other end dark', n + ' units'); }
{ const pv = at(['vasi', 'vasi']); let n = -1; sweep(pv, d => { if (n < 0) n = d.units; });
  ok(n === 8, 'a VASI at both ends: two bars of two each', n + ' units'); }
{ const off = at([false, false]), on = at([true, true]); let a = -1, b = -1; sweep(off, d => { a = Math.max(a, d.units); }); sweep(on, d => { b = Math.max(b, d.units); });
  ok(a === 0 && b === 8, 'switched off then on again (the overlay rebuilt with the record\'s choice): gone, then back', a + ' / ' + b); }
{ const pv = buildPatternVis(THREE, pat, gy, { patternPath: C.patternPath }); let n = -1; sweep(pv, d => { if (n < 0) n = d.units; });
  ok(n === 8, 'with no aerodrome handed, it falls back to a PAPI at both ends - which is why every builder must hand it one', n + ' units'); }
const RP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8'), AP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
const calls = RP.match(/PATTERN_VIS\.buildPatternVis\([^;]*?\{[^}]*\}\)/g) || [];
ok(calls.length >= 4 && calls.every(c => /aero: /.test(c)), 'the editor\'s overlay hands pattern_vis the aerodrome at every build (' + calls.length + ' calls)', calls.filter(c => !/aero: /.test(c)).length + ' without');
ok(/patWatch/.test(AP) && /JSON\.stringify\(cur\.papi \|\| null\) !== patWatch\.papi/.test(AP) && /patternVisFor\(cur, patWatch\.st\)/.test(AP), 'the game\'s overlay is rebuilt when its field\'s lights change (and dropped when the field is gone)');
console.log('  ' + nOk + ' ok, ' + fails + ' failed');
console.log('GATE PAPIOFF: ' + (fails ? 'FAIL (' + fails + ' of ' + (nOk + fails) + ')' : 'PASS'));   // (the runner reads the PASS line bare)
process.exit(fails ? 1 : 0);
