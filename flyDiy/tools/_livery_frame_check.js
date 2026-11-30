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
//   F4  THE BAKES TOO: the flown aeroplane in the world is TEXTURE-BAKED (flown_bake.js) and a parked one is too
//       (parked.js) - each baked its livery through its own fixed model-axes map, so the world kept the tilt whatever the
//       live frame did (the 29 Nov stills: the black band unchanged). Their map is aeroskin aeroCraftOfModel(cageM) now:
//       per card it lands every skin point on the garage's craft point (0.1 mm); static, flown_bake, parked (bake and
//       placement) and plane_shot's take-off portraits take it
//   F5  THE PILLARS WEAR THE SKIN'S PAINT (WS-123): per player card, each cabin pillar's finish, metal flake, clear coat
//       and roughness are the body's (the taper's pillar the taper's) - a colour of its own is allowed, a paint is not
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
  // F4: the model -> craft map the BAKES use (flown_bake's and parked's craftP: aeroskin aeroCraftOfModel) lands every skin
  // point where the garage reads it - the mount-local point (cageM^-1 p) in the cage's axes: (x, -z aft, y up)
  let f4 = -1;
  if (L.AS.aeroCraftOfModel && R.THREE) {
    const H = L.AS.aeroCraftOfModel(R.THREE, M).elements;   // column-major
    f4 = 0;
    for (const g of R.groups) {
      if (!g.sec) continue;
      for (let i = 0; i < g.nv; i++) {
        const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
        const cx = Mi[0] * x + Mi[1] * y + Mi[2] * z, cy = Mi[3] * x + Mi[4] * y + Mi[5] * z, cz = Mi[6] * x + Mi[7] * y + Mi[8] * z;
        const hx = H[0] * x + H[4] * y + H[8] * z + H[12], hy = H[1] * x + H[5] * y + H[9] * z + H[13], hz = H[2] * x + H[6] * y + H[10] * z + H[14];
        f4 = Math.max(f4, Math.abs(hx - cx), Math.abs(hy + cz), Math.abs(hz - cy));
      }
    }
  }
  check(f4 >= 0 && f4 < 1e-4, name + ': F4 the bakes\' model -> craft map (aeroCraftOfModel) is the garage\'s frame on every skin point',
        f4 < 0 ? 'aeroCraftOfModel missing' : 'off ' + (f4 * 1000).toFixed(3) + ' mm');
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
// F4 (static): every model-frame reader takes the garage's map - the flown bake's atlas, the parked bake's, each parked
// placement and the take-off portraits (tools/plane_shot.js); no payload-less fixed permutation is left as the only map
const FB = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'flown_bake.js'), 'utf8');
const PK = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'parked.js'), 'utf8');
const PS = fs.readFileSync(path.join(T, 'plane_shot.js'), 'utf8');
const CRAFTP = /const craftP = \(THREE, vis\) => \(W\.AEROSKIN && W\.AEROSKIN\.aeroCraftOfModel\) \? W\.AEROSKIN\.aeroCraftOfModel\(THREE, vis && vis\.cageM\)/;
check(CRAFTP.test(FB) && /uCraftInv: \{ value: craftP\(THREE, vis\) \}/.test(FB),
  'F4 flown_bake.js bakes the flown atlas in the garage\'s frame (craftP off the payload\'s cageM)');
check(CRAFTP.test(PK) && /uCraftInv: \{ value: craftP\(THREE, vis\) \}/.test(PK) && /const P = craftP\(THREE, rec\.vis\);/.test(PK),
  'F4 parked.js bakes and places each parked aeroplane in the garage\'s frame');
check(/craft\.cageM \? m\.matrixWorld\.clone\(\)\.multiply\(new THREE\.Matrix4\(\)\.set\(\.\.\.craft\.cageM\)\)/.test(PS) && /\{ mount: g, cageM: cM, axes: \{ lateral: 'x', along: 'z', up: 'y', aft: true \} \}/.test(PS),
  'F4 plane_shot.js frames the take-off portraits\' flown model as poseModel does (model.grp x cageM, the cage\'s axes)');
// F5 THE PILLARS WEAR THE SKIN'S PAINT (WS-123, the user 30 Nov on the T-RUEX: "its pillar keep some odd shading despite
// the livery"): the cabin's pillars are the fuselage's own skin between the windows, under the same livery - their
// paint is the body's (the taper's pillar, the taper's). The T-RUEX's card gave five pillar sections G215's metallic
// flake (metal 1: metalness 0.85) over a plain-painted body (metal 0) - a darker, mirror-like band across the cheatline
// in the hangar (CESSNA-FINAL step 2, 8 Nov, from the Sep corrected 172's finish). Per player card (plane_lists.json,
// not legacy / archive), through aeroSecResolve over the card's finish as the garage loads it: each pillar's finish,
// metal flake and clear coat equal its skin's, and its roughness dial within 15 % (a pillar may carry a colour of its
// own - the Chinook's white tail tubes - not another paint).
{
  const A = require(path.join(ROOT, 'src', 'viewer', 'aeroskin.js'));
  const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
  const PIL = [['pillarWindow', 'body'], ['pillarCabin', 'body'], ['pillarPassenger', 'body'], ['pillarTail', 'body'],
    ['pillarFront', 'body'], ['pillarTaper', 'taper']];
  const MAPS = ['tint', 'tile', 'rough', 'nrm', 'cc', 'field', 'metal', 'fieldL'];
  let cards = 0;
  for (const p of PL) {
    if (p.list === 'legacy' || p.list === 'archive' || !p.file || !fs.existsSync(path.join(ROOT, p.file))) continue;
    const t = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')), s = t.spec || t;
    let S = Object.assign({}, (s.finish && s.finish.sections) || {}, ((p.over || {}).finish || {}).sections || {});
    if (A.aeroFinishLegacy) S = A.aeroFinishLegacy(S).sections;
    const over = { fin: {} }; for (const k of MAPS) over[k] = {};
    for (const nm in S) { const r = S[nm] || {}; if (r.fin) over.fin[nm] = r.fin; for (const k of MAPS) if (typeof r[k] === 'number') over[k][nm] = r[k]; }
    const ctx = { cons: (s.cage && s.cage.cons) || 'alloy' }, bad = [];
    for (const [sec, skin] of PIL) {
      const r = A.aeroSecResolve(sec, over, ctx), b = A.aeroSecResolve(skin, over, ctx);
      const z = v => (v == null ? 0 : +v), one = v => (v == null ? 1 : +v);
      if (r.fin !== b.fin) bad.push(sec + ' finish ' + r.fin + ' (' + skin + ' ' + b.fin + ')');
      if (Math.abs(z(r.metalK) - z(b.metalK)) > 0.05) bad.push(sec + ' metal ' + z(r.metalK) + ' (' + skin + ' ' + z(b.metalK) + ')');
      if (Math.abs(one(r.ccK) - one(b.ccK)) > 0.05) bad.push(sec + ' clear coat ' + one(r.ccK) + ' (' + skin + ' ' + one(b.ccK) + ')');
      if (Math.abs(one(r.roughK) / one(b.roughK) - 1) > 0.15) bad.push(sec + ' roughness x' + one(r.roughK) + ' (' + skin + ' x' + one(b.roughK) + ')');
    }
    cards++;
    if (bad.length || VERBOSE) check(!bad.length, 'F5 list:' + p.n + ' ' + p.name + ': the pillars wear the skin\'s paint', bad.join('; '));
    else nOk++;
  }
  check(cards >= 20, 'F5 the player cards read', cards + ' cards');
}
console.log(`LIVERYFRAME: ${nOk} ok, ${fails.length} failed`);
console.log('GATE LIVERYFRAME: ' + (fails.length ? 'FAIL' : 'PASS'));
process.exit(fails.length ? 1 : 0);
