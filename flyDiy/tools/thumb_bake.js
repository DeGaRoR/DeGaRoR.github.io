#!/usr/bin/env node
// G3800 THE CARDS' BAKED PICTURES (the user, 2 Nov: "what we need now is mostly a VIGNETTE"): the side profile of every
// aeroplane the game offers without the player having built it - the garage's stock designs and the candidate pool
// (builds/candidates/index.json) - drawn by plane_shot.js's profile view (the page's own renderer, the dark studio, the
// left side orthographic, level on its gear as it stands) at 480 x 240 and written as 240 x 120 webp into
// media/thumbs/, with media/thumbs/index.json { thumbs: { key: file } } - what PLANE_THUMB.get(key) serves. Keys:
// 'stock:<name>' (GARAGE_SPEC.stock()'s names) and 'cand:<file>' (the candidate index's `file`, e.g.
// 'cand:tigermoth_2026-10.json'), and 'design:<id>' (the Market's builds, CONTRACT_DESIGNS' own files with the twin's
// floats patch; not the stock presets, they may not be the same aeroplane). The player's own builds are drawn in the
// page (plane_thumb.js), never here. 'list:<n>' (THUMBS-ROUND3): a row of builds/lists/plane_lists.json that no other door
// reaches, its `over` sections laid as the garage lays them. --keys bakes only the named 'cand:' / 'list:' keys and leaves
// every other picture and index row as it is (--only rewrites the index with what it baked). 'arch:<key>' (PLANE-RENDERS R1): a design
// card's plane as the new-aeroplane card bakes it, for the authored recreations' cards. 'veh:<file>' (VAN-TOW, 22 Nov: the
// user saw the vans as a letter in the Fleet's Vehicles tab): a garage-built vehicle of builds/vehicles/, the same profile.
// --hero (PLANE-RENDERS R2, 8 Nov): THE HERO instead - the wider lists' picture under the studio's good light, plane_shot's
// hero:38/-12/35 at 1000 x 800 as a take-off (--takeoff: the flown model, flaps at the take-off setting, every lamp, the
// prop's disc), written 640 x 512 webp into media/heroes/ with media/heroes/index.json { heroes: { key: file } }, the
// same keys as the thumbs. --plus <key,key> adds cand: / list: / arch: keys to a whole bake (--keys bakes only them).
//   node tools/thumb_bake.js [--gpu] [--hero] [--secs 600] [--only stock|cand|design] [--keys <key,key>] [--plus <key,key>] [--keep <dir>] [--dry]
// One plane_shot boot (a box run: the GPU lock, a slot). Python 3 + Pillow (webp) does the resize. Exit 0 = every
// candidate and at least one stock design has its picture; a missing Market build is named, the Market's rows keep their glyph.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2), flag = k => argv.includes('--' + k), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const HERO = flag('hero'), FIELD = HERO ? 'heroes' : 'thumbs';
const OUT = path.join(ROOT, 'media', FIELD), VIEW = HERO ? 'hero:38/-12/35/0.84/1000x800' : 'profile/0.9/480x240', SUFFIX = '_' + VIEW.replace(/[:/]/g, '-') + '.png';
const SIZE = HERO ? [640, 512] : [240, 120];
const only = opt('only', '');
const cands = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'candidates', 'index.json'), 'utf8')).planes.map(p => p.file);
const KEYS = opt('keys', '') ? opt('keys', '').split(',') : null;
const VEH_DIR = path.join(ROOT, 'builds', 'vehicles');
const vehs = fs.existsSync(VEH_DIR) ? fs.readdirSync(VEH_DIR).filter(f => /\.json$/i.test(f)) : [];   // (VAN-TOW: the garage-built vehicles)
const want = k => !KEYS && (!only || only === k);
const designs = vm.runInNewContext('(' + fs.readFileSync(path.join(ROOT, 'src', 'core', '72_contract_data.js'), 'utf8').match(/const CONTRACT_DESIGNS = (\{[\s\S]*?\n\});/)[1] + ')');
const designIds = want('design') ? Object.keys(designs) : [];
const builds = [], listRows = new Map();
if (want('stock')) builds.push('stock:*');
if (want('cand')) for (const f of cands) builds.push(path.join(ROOT, 'builds', 'candidates', f));
const tmp = opt('keep', null) || fs.mkdtempSync(path.join(os.tmpdir(), 'thumb_bake_'));
fs.mkdirSync(tmp, { recursive: true });
// the Market's builds, last (a run out of time loses these first): each file's spec as procureBaseSpec makes it, the floats patch applied
for (const id of designIds) {
  const D = designs[id], t = JSON.parse(fs.readFileSync(path.join(ROOT, D.build), 'utf8')), s = t.spec || t;
  if (D.patch === 'floats') { s.gear = Object.assign({}, s.gear, { type: 'floats' }); s.cage = Object.assign({}, s.cage, { gearFloats: 1 }); }
  const f = path.join(tmp, 'design_' + id + '.json');
  fs.writeFileSync(f, JSON.stringify({ what: 'flydiy-build', design: id, spec: s }));
  builds.push(f);
}
const PLUS = opt('plus', '') ? opt('plus', '').split(',') : [];
for (const k of (KEYS || []).concat(PLUS)) {
  if (k.startsWith('cand:') && cands.includes(k.slice(5))) builds.push(path.join(ROOT, 'builds', 'candidates', k.slice(5)));
  else if (k.startsWith('list:')) {
    const row = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes.find(p => String(p.n) === k.slice(5));
    if (!row || !row.file) { console.log('thumb_bake: no file on the list for ' + k); process.exit(1); }
    const t = JSON.parse(fs.readFileSync(path.join(ROOT, row.file), 'utf8')), s = t.spec || t;
    for (const sec in row.over || {}) s[sec] = Object.assign({}, s[sec], row.over[sec]);
    const f = path.join(tmp, 'list_' + row.n + '.json');
    fs.writeFileSync(f, JSON.stringify({ what: 'flydiy-build', spec: s }));
    builds.push(f);
    listRows.set('list_' + row.n, row);
  } else if (/^arch:./.test(k)) builds.push(k);   // PLANE-RENDERS R1: a design card's plane, baked in the page (plane_shot arch:)
  else if (k.startsWith('veh:') && vehs.includes(k.slice(4))) builds.push(path.join(VEH_DIR, k.slice(4)));   // VAN-TOW: a vehicle
  else { console.log('thumb_bake: --keys takes cand:, list:, arch: and veh: keys, not ' + k); process.exit(1); }
}
const args = [path.join(__dirname, 'plane_shot.js'), '--views', VIEW, '--out', tmp, '--secs', opt('secs', '600'), '--build', builds.join(',')];
if (flag('gpu')) args.push('--gpu');
if (HERO) args.push('--takeoff');
console.log('thumb_bake: ' + builds.length + ' entries (' + (KEYS ? 'keys' : only || 'stock + cand + design') + ') -> ' + tmp);
if (flag('dry')) { console.log('node ' + args.map(a => /[\s,]/.test(a) ? JSON.stringify(a) : a).join(' ')); process.exit(0); }
const r = spawnSync(process.execPath, args, { stdio: 'inherit' });
// what came out: <base>_profile-0.9-480x240.png, base = the candidate's file name, or stock_<slug> for a stock design
// (plane_shot wrote <tmp>/stock_<slug>.json with { stock: <the name> })
const IDX = path.join(OUT, 'index.json');
const index = { what: 'flydiy-' + FIELD, v: 1, baked: new Date().toISOString().slice(0, 10), view: VIEW, [FIELD]: KEYS && fs.existsSync(IDX) ? JSON.parse(fs.readFileSync(IDX, 'utf8'))[FIELD] : {} };
// BAKED-FROM (BETA-CONTENT, 24 Dec; A0's Brutus-2 wave 1: GATE BETA counted 37 pictures stale after WS-553 Part A, a one-key
// layoutV insert that does not change the drawing - a byte-identical re-bake leaves git nothing to date, so the date rule stays
// red): index.from { key: { file, blob } } names the card file a list: picture was drawn from and its content (git hash-object)
// at the bake. GATE BETA counts a picture current when that blob is the card file's own now, whatever the dates say.
const OLD_FROM = (() => { try { return JSON.parse(fs.readFileSync(IDX, 'utf8')).from || {}; } catch (e) { return {}; } })();
index.from = {};
const blobOf = f => { try { return String(spawnSync('git', ['hash-object', '--', f], { cwd: ROOT, encoding: 'utf8' }).stdout || '').trim(); } catch (e) { return ''; } };
// a whole bake redraws stock / cand / design only: the arch: and list: rows (--plus / --keys pictures) it did not draw this
// time carry over from the index on disk - else the prune below would drop them
// ...and (FRAME-DRAWN 22 Nov: a whole bake dropped the buggy's and the roadster's thumbs - the cars' list, not the pool, names
// them) every row builds/lists/vehicles.json reads (`thumb`), its picture still on disk
const VEH_KEYS = (() => { try { const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'vehicles.json'), 'utf8'));
  return new Set((V.vehicles || V.cars || V.rows || (Array.isArray(V) ? V : [])).map(r => r && r.thumb).filter(Boolean)); } catch (e) { return new Set(); } })();
if (!KEYS) { let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'))[FIELD] || {}; } catch (e) {}
  for (const k in old) if ((/^(arch|list|veh):/.test(k) || (VEH_KEYS.has(k) && fs.existsSync(path.join(OUT, old[k])))) && !(k in index[FIELD])) index[FIELD][k] = old[k]; }
const jobs = [], drawnLists = new Set();
for (const png of fs.readdirSync(tmp).filter(f => f.endsWith(SUFFIX)).sort()) {
  const base = png.slice(0, -SUFFIX.length);
  let key = null, file = null;
  const cand = cands.find(c => c.replace(/\.json$/i, '') === base);
  const veh = !cand && vehs.find(v => v.replace(/\.json$/i, '') === base);
  if (cand) { key = 'cand:' + cand; file = 'cand_' + base.replace(/[^\w.-]+/g, '_') + '.webp'; }
  else if (veh) { key = 'veh:' + veh; file = 'veh_' + base.replace(/[^\w.-]+/g, '_') + '.webp'; }   // (VAN-TOW)
  else if (listRows.has(base)) {
    const row = listRows.get(base), listKey = 'list:' + row.n;
    key = row.thumb || listKey;
    file = index[FIELD][key] || base + '.webp';
    drawnLists.add(listKey);
    if (key !== listKey && !index[FIELD][listKey]) index[FIELD][listKey] = file;
    const blob = blobOf(row.file); if (blob) index.from[key] = { file: row.file, blob };   // (BAKED-FROM)
  }
  else if (/^design_/.test(base) && designs[base.slice(7)]) { key = 'design:' + base.slice(7); file = base + '.webp'; }
  else if (/^arch_/.test(base)) {
    let k = null; try { k = JSON.parse(fs.readFileSync(path.join(tmp, base + '.json'), 'utf8')).arch; } catch (e) {}
    if (k) { key = 'arch:' + k; file = base + '.webp'; }
  }
  else if (/^stock_/.test(base)) {
    let nm = null; try { nm = JSON.parse(fs.readFileSync(path.join(tmp, base + '.json'), 'utf8')).stock; } catch (e) {}
    if (nm) { key = 'stock:' + nm; file = base + '.webp'; }
  }
  if (!key) { console.log('thumb_bake: not offered, skipped ' + png); continue; }
  jobs.push([path.join(tmp, png), path.join(OUT, file)]);
  index[FIELD][key] = file;
}
// THE SAME AEROPLANE, ONE PICTURE (PICTURES-REBAKE 29 Nov; FRAME-DRAWN-3 did it by hand on 24 Nov, GATE ASSETS' dupes): a
// Market design with no patch whose build file is a plane-list row's own file with no `over` is that row's aeroplane - it
// takes the row's picture (when the index has one) instead of a second drawing of it
try {
  const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
  for (const id of Object.keys(designs)) {
    const D = designs[id], row = !D.patch && rows.find(p => p.file === D.build && !(p.over && Object.keys(p.over).length));
    const lk = row && 'list:' + row.n, own = 'design_' + id + '.webp';
    if (!lk || !index[FIELD][lk] || index[FIELD][lk] === own) continue;
    index[FIELD]['design:' + id] = index[FIELD][lk];
    for (let i = jobs.length - 1; i >= 0; i--) if (path.basename(jobs[i][1]) === own) jobs.splice(i, 1);
    try { fs.unlinkSync(path.join(OUT, own)); } catch (e) {}
    console.log('thumb_bake: design:' + id + ' is ' + lk + "'s aeroplane - its picture, " + index[FIELD][lk]);
  }
} catch (e) { console.log('thumb_bake: the design/list match skipped (' + e.message + ')'); }
fs.mkdirSync(OUT, { recursive: true });
const py = path.join(tmp, '_resize.py'), jf = path.join(tmp, '_jobs.json');
fs.writeFileSync(py, 'import sys, json\nfrom PIL import Image\nfor a, b in json.load(open(sys.argv[1])):\n    Image.open(a).convert("RGB").resize((' + SIZE.join(', ') + '), Image.LANCZOS).save(b, "WEBP", quality=86, method=6)\n    print("' + (HERO ? 'hero' : 'thumb') + '", b)\n');
fs.writeFileSync(jf, JSON.stringify(jobs));
const p = jobs.length ? spawnSync('python', ['-I', py, jf], { stdio: 'inherit' }) : { status: 1 };
// (BAKED-FROM) the records of the pictures not redrawn this time stay, while their key is still in the index
for (const k in OLD_FROM) if (!(k in index.from) && index[FIELD][k]) index.from[k] = OLD_FROM[k];
if (p.status === 0) fs.writeFileSync(IDX, JSON.stringify(index, null, 1) + '\n');
// THE PRUNE (MASTER-GREEN, 8 Nov): a whole bake (no --keys, no --only) that wrote its index deletes the folder's pictures
// the index no longer names (a plane gone from the pool) - GATE MEDIA's rule, each baker prunes what it owns
const pruned = [];
// (never after a bake that missed a plane still in the pool: its old picture stays until a bake draws it)
if (p.status === 0 && r.status === 0 && !KEYS && !only && cands.every(c => index[FIELD]['cand:' + c])) {
  const named = new Set(Object.values(index[FIELD]));
  for (const f of fs.readdirSync(OUT)) if (f !== 'index.json' && /\.webp$/.test(f) && !named.has(f)) { fs.unlinkSync(path.join(OUT, f)); pruned.push(f); }
  if (pruned.length) console.log('thumb_bake: pruned ' + pruned.join(', '));
}
const keys = Object.keys(index[FIELD]), gotStock = keys.filter(k => k.startsWith('stock:')).length, gotDesign = keys.filter(k => k.startsWith('design:')).length;
const missing = (KEYS || []).concat(PLUS).filter(k => k.startsWith('list:') ? !drawnLists.has(k) : !index[FIELD][k]).concat(want('cand') ? cands.filter(c => !index[FIELD]['cand:' + c]) : []), noDesign = designIds.filter(id => !index[FIELD]['design:' + id]);
console.log('thumb_bake: ' + gotStock + ' stock + ' + (keys.length - gotStock - gotDesign) + ' candidate + ' + gotDesign + ' market pictures -> ' + OUT +
  (missing.length ? ' | MISSING ' + missing.join(', ') : '') + (noDesign.length ? ' | NO MARKET PICTURE ' + noDesign.join(', ') : '') + ' | plane_shot exit ' + r.status + ', resize exit ' + p.status);
process.exit(r.status === 0 && p.status === 0 && !missing.length && (!want('stock') || gotStock > 0) ? 0 : 1);
