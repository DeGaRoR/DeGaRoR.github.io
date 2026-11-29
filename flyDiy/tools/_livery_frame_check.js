#!/usr/bin/env node
// GATE LIVERYFRAME (WS-105, the user 29 Nov: "there is still a discrepancy in the livery coordinates for the chinook; there
// is a bigger black section below the glazing in the world than in the editor. Ensure the rotation is well taken into
// account, and all other parameters"). THE GARAGE AND THE FLOWN AEROPLANE READ THE LIVERY IN ONE FRAME.
//
// A box decal (side / plan) and everything else that reads aeroskin's shared uCraftInv (the weathering, the holes, the
// marks) takes vCraftPos = uCraftInv * modelMatrix * v. The garage sets it on the cage MOUNT (mount-local, the cage's axes:
// x lateral, z forward, y up); the flown aeroplane on model.grp - whose vertices the bake (CAGE_JOIN.snapshot) wrote as
// mount-local -> (-z, y, x) -> the G54.2 / G337 basis (the body axis and the structure's up: a turn and a shear). Read as
// plain rotated cage axes, that tilted every box (the Chinook's black band m5). app.js poseModel now roots the flown frame
// at model.grp x data.cageM - the bake's own cage -> model map - with the cage's axes.
//
//   F1  THE MAP IS THE BAKE'S: per card, the snapshot's sheet points carried back through cageM^-1 land on the sheet's own
//       mount-local points (vertices x FS) - the same box to 2 mm
//   F2  THE FLOWN FRAME IS THE GARAGE'S: app.js roots the cage visual's frame at model.grp x cageM with the cage's axes
//       (lateral x, along z, aft, up y) - static, the line itself
//   F3  ALL OTHER PARAMETERS: the decal rows the flight reads (aeroDecalMerge of the flown spec, the join's export merged
//       in) are the garage's (aeroDecalMerge of the build), every field
//   (reported) per card, how far the old flown frame put the livery from the garage's: the most along / up over the skin
//
//   node tools/_livery_frame_check.js [--verbose]  -> "GATE LIVERYFRAME: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const VERBOSE = process.argv.includes('--verbose');
const fails = []; let nOk = 0;
const check = (ok, label, extra) => { if (!ok || VERBOSE) console.log((ok ? '  ok     ' : '  FAIL   ') + label + (extra ? ' - ' + extra : '')); if (ok) nOk++; else fails.push(label); };
const CARDS = [['the Chinook', 'builds/chinook_2026-09-21_corrected.json'],
               ['the Carbon Cub SS', 'builds/candidates/carbon_cub_ss.json'],
               ['the Super Petrel LS', 'builds/candidates/superpetrel_V4_2.json']];
const L = require(path.join(T, '_dmg_wall_lib.js'));
const canon = o => Array.isArray(o) ? '[' + o.map(canon).join(',') + ']'
  : (o && typeof o === 'object') ? '{' + Object.keys(o).sort().filter(k => o[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}'
  : JSON.stringify(o === undefined ? null : o);
// a 4x4 row-major inverse (cageM is linear: the 3x3 block, no translation)
function inv3r(m) {
  const [a, b, c, d, e, f, g, h, k] = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  const det = a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  return [(e * k - f * h) / det, (c * h - b * k) / det, (b * f - c * e) / det, (f * g - d * k) / det, (a * k - c * g) / det,
          (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
}
for (const [name, file] of CARDS) {
  let R; try { R = L.snapshotOf(file); } catch (e) { check(false, name + ': the snapshot builds', e.message); continue; }
  const M = R.snap.cageM;
  check(Array.isArray(M) && M.length === 16 && Math.abs(M[3]) + Math.abs(M[7]) + Math.abs(M[11]) < 1e-12, name + ': the payload carries cageM (linear)');
  if (!Array.isArray(M) || M.length !== 16) continue;
  const Mi = inv3r(M);
  // F1: the sheet's mount-local box (the vertices its faces use, x FS) vs the snapshot's sheet groups carried back
  const used = new Set(); for (const f of R.sheetF) for (const v of f.v) used.add(v);
  const bm = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], bb = bm.slice();
  const grow = (B, x, y, z) => { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.min(B[2], z); B[3] = Math.max(B[3], x); B[4] = Math.max(B[4], y); B[5] = Math.max(B[5], z); };
  for (const i of used) { const v = R.sheetV[i]; grow(bm, v[0] * R.FS, v[1] * R.FS, v[2] * R.FS); }
  let dAlong = 0, dUp = 0, n = 0;
  for (const g of R.groups) {
    if (!g.sec) continue;
    for (let i = 0; i < g.nv; i++) {
      const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
      const cx = Mi[0] * x + Mi[1] * y + Mi[2] * z, cy = Mi[3] * x + Mi[4] * y + Mi[5] * z, cz = Mi[6] * x + Mi[7] * y + Mi[8] * z;
      grow(bb, cx, cy, cz); n++;
      // the craft point, NEW (the garage's: along = -z aft, up = y) and OLD (model.grp's axes: along = x, up = y)
      dAlong = Math.max(dAlong, Math.abs(-cz - x)); dUp = Math.max(dUp, Math.abs(cy - y));
    }
  }
  const off = Math.max(...bm.map((v, k) => Math.abs(v - bb[k])));
  check(n > 100 && off < 0.002, name + ': F1 the snapshot\'s sheet, back through cageM, is the mount-local sheet (box to 2 mm)',
        'off ' + (off * 1000).toFixed(2) + ' mm over ' + n + ' points');
  console.log('  ' + name + ': the old flown frame put the livery up to ' + (dAlong * 1000).toFixed(0) + ' mm along and ' + (dUp * 1000).toFixed(0) +
              ' mm up from the garage\'s' + (dAlong + dUp < 0.0005 ? ' (no move)' : ' - this card\'s side / plan livery MOVES with WS-105'));
  // F3: every decal field the flight reads is the garage's
  const A = L.AS.aeroDecalMerge(R.spec0), B = L.AS.aeroDecalMerge(R.spec);
  const diff = Object.keys(Object.assign({}, A, B)).filter(k => canon(A[k]) !== canon(B[k]));
  check(!diff.length, name + ': F3 the flown spec\'s decal rows are the garage\'s, every field', diff.slice(0, 8).join(', '));
}
// F2: app.js poseModel's flown frame
const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
check(/LIV_CM\.set\(\.\.\.model\.data\.cageM\);\s*\n\s*LIV_R\.copy\(model\.grp\.matrixWorld\)\.multiply\(LIV_CM\);\s*\n\s*window\.AEROSKIN\.aeroSetCraft\(THREE, LIV_R, \{ lateral: 'x', along: 'z', up: 'y', aft: true \}\);/.test(APP),
  'F2 app.js roots the cage visual\'s livery frame at model.grp x cageM, with the cage\'s axes (the garage\'s frame)');
check(/try \{ cageHid = !!\(edSit && edSit\.visible === false\); \} catch \(e\) \{\}/.test(APP) && /const mnt = \(showCage && !cageHid && window\.CAGE_JOIN && window\.CAGE_JOIN\.mount\)/.test(APP),
  'F2 ...and the cage mount\'s frame only while the CAGE is drawn: the flown model shown in the shed (craftInShed: the take-off portraits, the heroes) reads its own');
console.log(`LIVERYFRAME: ${nOk} ok, ${fails.length} failed`);
console.log('GATE LIVERYFRAME: ' + (fails.length ? 'FAIL' : 'PASS'));
process.exit(fails.length ? 1 : 0);
