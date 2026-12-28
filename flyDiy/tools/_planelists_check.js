#!/usr/bin/env node
// GATE PLANELISTS - THE PLANE LIST (the user 10 Nov: "I do not want to see duplicated planes anymore"; before, the three lists
// of 4 Nov: "you can keep planes for internal testing too, so we have an exhaustive list"). Pure node, ~1 s, no page.
// THE CLASSES: reproduction (REAL-FIGURES' types), story (the story and the career's fleet: the validated Cessnas only),
//   original (the game's own), wip - the player's four, the table below row for row; next (a reproduction's next version),
//   legacy (the test planes the gates fly), archive - the developer's. One row per plane: a file on one row only; nothing a
//   player sees reads review/; the garage has no stock-designs shelf (its presets were copies of listed planes).
//
// THE LISTS (builds/lists/plane_lists.json): every row one list, one door and a unique name; a row's file exists and is a
//   build (a row whose file rides another ready branch is named, not red); every number of the sheet (1-38) still has its
//   row: nothing deleted. The Official list is the table below, row for row (the user's, relayed by A0).
// THE POOL AGREES: the Candidates list is builds/candidates/index.json's rows without official: true, the pool's official
//   rows are on the Official list, and no official or candidate row reads review/ (a plane left there is internal).
// THE MARKET IS NOT TOUCHED: every CONTRACT_DESIGNS file still exists (a plane retired from the list keeps its row in the
//   Market and the contracts), and the core does not name the lists.
// THE PAGE (source rows): the garage reads the file, internal + notes for the dev only (the filter run on stubs); the rack
//   has the button; new_plane.js draws the groups and opens through openListed (the flow itself: GATE NEWPLANE's DOM stub).
// THE EMPTY STAND (EMPTY-STAND-RELOOK): R1 the view takes the columns' room over the editor's inline --ws-right; R2 the menu
//   stands aside while the chooser is up, so Escape is the chooser's.
//
// THE CANON (the user 12 Nov, yes to all): the reproductions are the planes REAL-FIGURES tests (tools/real_refs.js PLANES, both
//   ways; the Ruckus files are named as pending until their rows land, never red); every player plane has its own name and registration (the row's reg; the table carries them); no player plane is
//   called "official" or "Metal"; every test plane's name starts "Test copy: "; a row whose file rides another branch is the
//   developer's until it lands.
//
// THE CHOOSER (the user 10 Nov, Q5): the 8 types with a real plane are opened by their chooser shape (a row's alike: the
//   archetype's key, each on its one real row, a player plane with a file); a shape row (shape, no file: the Spitfire, WIP; the
//   Skymaster was one until the user's card took its row, 22 Dec) is a chooser shape that exists, its registration given at its birth; new_plane.js opens both (GATE NEWPLANE
//   runs the flow).
//
// THE FILES (CANON-CLEAN, the user 12 Nov ~23:59: "get rid of the other copies ... once and for all"): every tracked plane
//   file (a JSON whose spec has wings) is a list row's file - reports/ aside, the evidence; a test plane's (legacy, archive) file
//   lives in tools/fixtures/test_copies/ (HELD: the career's file, until the career moves) and some tool or gate reads it; no two
//   plane files are the same aeroplane (paint, finish, name and registration aside); a deleted row keeps its number, no file.
//
//   node tools/_planelists_check.js [--selftest]  -> "GATE PLANELISTS: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SELF = process.argv.includes('--selftest');

// the player's classes, the user's (10 Nov, relayed by A0; the plane-list page v4) and the canon's registrations (12 Nov):
// name -> [class, file, registration]
const CLASSES = {
  "Piper Cub": ["reproduction", "builds/cub_2026-09-20_corrected.json", "F-BCUB"],
  "Jodel D112": ["reproduction", "builds/jodel_2026-09-20_corrected.json", "F-PJDL"],
  "Cessna 172": ["reproduction", "builds/cessna172r_2026-12-26.json", "T-RUEX"],   // the user 16 + 18 Nov: "T-RUEX"; the FILE since 27 Dec
  // (T-RUEX, A0 (A) 27 Dec): the user's own card of 26 Dec - the user 26 Dec, relayed by A0 27 Dec: "replace our truex with this one", "I have only changed the looks ... not necessary to fully recertification"; REAL-FIGURES' c172v2 tests it (real_refs.js)
  "PA-18 on floats": ["reproduction", "builds/pa18_floats_2026-10-23.json", "F-AMOR"],
  "Carbon Cub SS": ["reproduction", "builds/candidates/carbon_cub_ss.json", "N340SS"],
  // USER 4 Dec: the beta set includes the red Chinook and the authored cards.
  "Chinook": ["original","builds/player/chinook_modified_2026-12-04.json","C-ICHK"],
  "Christen Eagle": ["original","builds/player/christen_eagle_2026-12-04.json","D-EAGL"],
  "Lazair": ["original","builds/player/lazair_2026-12-04.json","C-LAZA"],
  "Mini-Max": ["original","builds/player/minimax_2026-12-04.json","MINI86"],
  "Spitfire (WIP)": ["wip","builds/player/spitfire_wip_2026-12-04.json","RA   GE"],
  "Chinook STOL": ["original","builds/player/chinook_stol_2026-12-04.json","C-IEKP"],
  "PA-28 Cherokee": ["original","builds/player/pa28_cherokee_2026-12-04.json","K96NR"],
  "Risen": ["wip","builds/player/risen_2026-12-04.json","N86DN"],
  "Super Petrel LS": ["reproduction", "builds/candidates/superpetrel_V4_2.json", "PU-PTL"],
  "Ruckus Solo 103": ["reproduction", "builds/candidates/ruckus_std_2026-11-09.json", "103"],
  "Ruckus Back-Country": ["reproduction", "builds/candidates/ruckus_2026-11-09.json", "N103RB"],
  "DC-3": ["reproduction", "builds/candidates/dc3_2026-10.json", "NC-5604"],   // (A0 26 Dec: named "DC-3", it is the user's v3) (DC3-V3, the user 22 Dec: "update the DC3 with the last one I uploaded": the card's own registration, and "Keep the NC number"; B-DAKO was the old card's)
  "Stearman-alike": ["reproduction", "builds/candidates/stearman_2026-10.json", "40-1749"],
  "Tiger Moth-alike": ["reproduction", "builds/candidates/tigermoth_2026-10.json", "T7230"],
  "Camel-alike": ["reproduction", "builds/candidates/camel_2026-10.json", "B6313"],
  "LS4-alike": ["reproduction", "builds/candidates/ls4_2026-11.json", "D-4LS4"],   // (the user 16 Nov: "add the LS4 to the candidate lists proudly")
  "Archaeopteryx-alike": ["reproduction", "builds/archaeopteryx_2026-11-10.json", "HB-WXA"],   // (the user 15 Nov 10:00: under Reproductions, battery first)
  "Electric trainer": ["reproduction", "builds/candidates/electric_trainer.json", "F-WETR"],
  "Rufus": ["story", "builds/rufus_2026-10-18_certified.json", "N47RF"],
  "Client Cub": ["story", "builds/cub_2026-09-20.json", "N1938J"],
  // ("Cessna 172 (career)", list:40 B-CESS: retired by the user 13 Nov, "one official Cessna" - list:50; now a test copy)
  "Dart 20": ["original", "builds/player/blue_plane_2026-12-20.json", "DART20"],        // (the user 20 Dec: their own design, not a recreation; named "Dart 20" 22 Dec)
  "Dart 40": ["original", "builds/player/blue_plane_4_2026-12-20.json", "DART40"],      // (the user 20 Dec: its four-seat sister; named "Dart 40" 22 Dec, WS-517)
  "The Bee": ["original", "builds/player/the_bee_2026-12-21.json", "D-BEPE"],         // (the user 21 Dec: their own, after the bumblebee)
  "Baron": ["original", "builds/player/baron_2026-12-20.json", "W670NR"],           // (the user 22 Dec: "push it in the roster"; reg = the one painted on the card, name = default until the user names it)
  "Cessna STOL": ["story", "builds/cessna_stol_2026-12-07.json", "C-STOL"],   // (the user 7 Dec, WS-233: "Yes, add it" - the short-strip Cessna, CONTRACT_DESIGNS c172stol)
  "Twin busher floats 4b": ["original", "builds/candidates/Twin_busher_floats_4b.json", "F-FORE"],
  "Ultralight twin on floats": ["original", "builds/candidates/build_v7_ultralight_2026-09-05_floats.json", "F-JTWF"],
  "STOL Cub": ["original", "builds/candidates/stol_cub_showcase.json", "F-STOL"],
  "pusherLight": ["original", "builds/candidates/build_v8_pusher_2026-09-11.json", "F-JPSH"],
  "twinBoomFail": ["original", "builds/candidates/flydiy-build (4).json", "F-WBOO"],
  "mosquito": ["original", "builds/candidates/mosquito.json", "B-MOSQ"],
  "B-ITES": ["original", "builds/candidates/B-ITES.json", "B-ITES"],
  "ugly bi": ["original", "builds/candidates/ugly_bi.json", "U-GLYB"],
  "Cessna 172 on floats (draft)": ["wip", "builds/cessna172r_floats_2026-11-08.json", "F-HCSF"],
  "Skymaster": ["wip", "builds/player/skymaster_2026-12-21.json", "S-MAST"],   // (the user 22 Dec: "replace the skymaster with the latest I provided": their own card on the row, its registration; the row was a shape row until then)
  "PC-6 Turbo Porter": ["wip", "builds/candidates/pc6_drafting_2026-11-11.json", "HB-FDY"],
  "PC-6 on Wiplines": ["wip", "builds/candidates/pc6_floats_2026-11-13.json", "PT-ZPO"],
  // (the Ruckus x2 join as reproductions with REAL-FIGURES' cards - Solo 103 = ruckus_std, Back-Country = ruckus_2026-11-09;
  //  the Spitfire shape row was deleted, the user 24 Dec: "delete 55, 32 and 37, and keep 52"; the Skymaster has the user's card since 22 Dec)
  // REGROUP (the user 24 Dec, the plane-list review page - D:/Dev/flydiy-notes/plans/PLANE-LIST-CHOICES-2026-12-24.md): out of the
  // player's list: DROP 24 Pawnee, 38 sailPlane, 122 the twin-boom pusher (archived), 102 the 4 Dec Beaver, 110 the Pipistrel Starter
  // (test copies); NOT SELECTABLE 4 the career's float Cessna and 108 the Garage Touring Prototype; NEW, kept:
  "Twin Otter v2": ["original", "builds/player/twin_otter_v2_2026-12-24.json", "C-LOTR"],
  "Beaver C-IYUK": ["original", "builds/player/beaver_c-iyuk_2026-12-10.json", "C-IYUK"],
  "race Jojo": ["original", "builds/player/race_jojo_2026-12-24.json", "C-CRTY"],
};
// REAL / FANTASY (the user 24 Dec: "reclassify them into Real (built on blueprints with accurate numbers) and Fantasy (fantasy builds
// without a blueprint nor reference figures). We'll drop the WIP series and all the other"): every shown row's cls, the user's answers
// per number (Garage's proposal where the user kept it); REF_TO_ADD = the Real ones with no REAL-FIGURES row and no blueprint on record
// ("Real, reference to add" - the user's call stands)
const CLS = {
  real: [1, 2, 8, 9, 10, 11, 12, 25, 26, 41, 47, 50, 53, 54, 57, 58, 61, 85, 97, 104, 105, 106, 107, 109, 111, 113, 128, 129],
  fantasy: [6, 7, 13, 17, 18, 21, 22, 23, 27, 56, 103, 114, 115, 116, 117, 118, 119, 120, 121, 123, 124, 125, 126, 131],
};
const REF_TO_ADD = [104, 105, 106, 107, 109, 111, 113, 128, 129];
// THE CHOOSER'S REAL PLANES (the user 10 Nov, Q5): archetype key -> the row its "-alike" tile opens
const ALIKES = { cub: 'Piper Cub', jodel: 'Jodel D112', c172: 'Cessna 172', chinook: 'Chinook', tigermoth: 'Tiger Moth-alike',
  stearman: 'Stearman-alike', camel: 'Camel-alike', floatplane: 'Ultralight twin on floats', ls4: 'LS4-alike',
  archaeopteryx: 'Archaeopteryx-alike' };
const ARCH_KEYS = require('./_test_planes.js').TEST_PLANES.map(a => a.key);
const PLAYER = ['reproduction', 'story', 'original', 'wip'], ALL = PLAYER.concat(['next', 'legacy', 'boatlab', 'archive']);   // (boatlab: BOAT-LAB, the boat lab's uncertified prototypes - the normal game shows them, the beta never; off the canon's player table, GATE BOATLAB holds them)
const named = [];
// REAL-FIGURES' set (tools/real_refs.js PLANES): a known entry is not dropped, a live one is not superseded either
const RF = require('./real_refs.js').PLANES;
// planes REAL-FIGURES may test before their rows land (A0 12 Nov: named, never a red train): file -> why
const PENDING = {
  // (REAL-CANON, 12 Nov: the Ruckus rows landed as 53 / 54; the struts card is a test plane in review/, not a PLANES row)
  'builds/candidates/jodel_geo.json': 'the Jodel D112 to the D.112 drawings and its 60 L tank (REAL-FIGURES canon): it REPLACES list:2 (the user 13 Nov, "ok default": one Jodel, like the Cessna) - FLAGSHIP re-points list:2 and drops this entry in the same commit (L40c)',
};

function listRows(lists, index, thumbs, exists, contractFiles, refs = RF, archKeys = ARCH_KEYS) {
  const bad = [];
  let L = null, I = null;
  try { L = JSON.parse(lists); } catch (e) { return ['plane_lists.json does not parse: ' + e.message]; }
  try { I = JSON.parse(index); } catch (e) { return ['index.json does not parse']; }
  if (!L || L.what !== 'flydiy-plane-lists' || !Array.isArray(L.planes)) return ['plane_lists.json is not a flydiy-plane-lists file'];
  const P = L.planes, nums = new Set(), names = new Set();
  for (const p of P) {
    const id = p.n + ' ' + p.name;
    if (nums.has(p.n)) bad.push('number ' + p.n + ' twice'); nums.add(p.n);
    if (!p.name || names.has(p.name)) bad.push('name missing or twice: ' + id); names.add(p.name);
    if (!ALL.includes(p.list)) bad.push(id + ': no class (' + p.list + ')');
    if ((p.file ? 1 : 0) + (p.stock ? 1 : 0) + (p.gen ? 1 : 0) + (p.shape ? 1 : 0) !== (p.deleted ? 0 : 1)) bad.push(id + ': not exactly one door' + (p.deleted ? ' (a deleted row has none)' : ''));
    // (THE SHAPE ROWS DELETED, the user 24 Dec: "delete 55, 32 and 37, and keep 52" - a row without a card is none of the list's)
    if (p.shape) bad.push(id + ': a shape row (shape ' + p.shape + ', no card) - the shape rows were deleted with the archetypes');
    if (p.alike && (!p.file || !PLAYER.includes(p.list) || ALIKES[p.alike] !== p.name || !archKeys.includes(p.alike))) bad.push(id + ': alike ' + p.alike + ' is not the chooser\'s shape for this plane');
    if (p.file) {
      if (!exists(p.file)) { if (p.rides) named.push(id + ': ' + p.file + ' rides ' + p.rides); else bad.push(id + ': ' + p.file + ' is not there'); }
      if (!['legacy', 'archive'].includes(p.list) && /review\//.test(p.file)) bad.push(id + ': ' + p.list + ' reads review/');
    }
    if (p.thumb && !thumbs[p.thumb]) bad.push(id + ': no baked picture ' + p.thumb);
  }
  { const seen = {}; for (const p of P) if (p.file) { if (seen[p.file]) bad.push('one plane, one row: ' + p.file + ' on rows ' + seen[p.file] + ' and ' + p.n); seen[p.file] = p.n; } }
  for (let n = 1; n <= 38; n++) if (!nums.has(n)) bad.push('the sheet\'s number ' + n + ' has no row (nothing is deleted)');
  for (const k of Object.keys(ALIKES)) { const on = P.filter(p => p.alike === k); if (on.length !== 1) bad.push('chooser: the ' + k + ' shape opens ' + on.length + ' rows, not its real plane'); }
  for (const n of Object.keys(CLASSES)) { const r = P.find(p => p.name === n), [c, f, g] = CLASSES[n]; if (!r || r.list !== c || (r.file || (r.shape ? 'shape:' + r.shape : undefined)) !== f) bad.push(c + ': ' + n + ' is not ' + f); else if ((r.reg || '') !== g) bad.push(c + ': ' + n + '\'s registration is not ' + g); }
  for (const r of P.filter(p => PLAYER.includes(p.list))) if (!CLASSES[r.name]) bad.push(r.list + ': ' + r.name + ' is not on the table');
  // REGROUP: every row a player sees has its cls, the user's per number; no other row has one; refToAdd exactly on the table's
  { const want = n => (CLS.real.includes(n) ? 'real' : CLS.fantasy.includes(n) ? 'fantasy' : null);
    for (const p of P) {
      const shown = PLAYER.concat(['boatlab']).includes(p.list) && !p.deleted && !p.rides, w = want(p.n);
      if (shown && p.cls !== w) bad.push('class: ' + p.n + ' ' + p.name + ' is ' + (p.cls || 'unclassed') + ', the user\'s answer is ' + (w || 'none (not on the class table)'));
      if (!shown && p.cls) bad.push('class: ' + p.n + ' ' + p.name + ' carries cls ' + p.cls + ' but no player sees it');
      if (!!p.refToAdd !== REF_TO_ADD.includes(p.n)) bad.push('class: ' + p.n + ' ' + p.name + (p.refToAdd ? ' says' : ' does not say') + ' "reference to add"');
    }
    for (const n of CLS.real.concat(CLS.fantasy)) if (!P.some(p => p.n === n && p.cls)) bad.push('class: the user\'s row ' + n + ' is not on the list as a shown row'); }
  // THE CANON (the user 12 Nov, "yes to all"): (a) the reproductions are the planes REAL-FIGURES tests, both ways; (b) one name
  // and one registration per player plane; (c) "official" and "Metal" are retired as names, a test plane's name says so
  { const known = Object.values(refs).filter(e => e && e.file && !e.dropped), live = known.filter(e => !e.supersededBy);
    for (const r of P.filter(p => p.list === 'reproduction')) if (!known.some(e => e.file === r.file)) bad.push('canon: reproduction ' + r.name + ' (' + r.file + ') is not a plane REAL-FIGURES tests');
    for (const e of live) if (!P.some(p => p.file === e.file && ['reproduction', 'next', 'wip', 'legacy'].includes(p.list))) {
      if (PENDING[e.file]) named.push('canon: REAL-FIGURES tests ' + e.file + ' - pending: ' + PENDING[e.file]); else bad.push('canon: REAL-FIGURES tests ' + e.file + ', on no row of the list'); }
    const regs = {};
    for (const r of P.filter(p => PLAYER.includes(p.list))) {
      if (/official|metal/i.test(r.name)) bad.push('canon: a player plane named ' + r.name + ' ("official" and "Metal" are retired)');
      if (r.shape) continue;   // a shape row: its registration is given at its birth (the chooser's field)
      if (typeof r.reg !== 'string' || !r.reg.trim()) { bad.push('canon: ' + r.name + ' has no registration'); continue; }
      if (regs[r.reg]) bad.push('canon: registration ' + r.reg + ' on ' + regs[r.reg] + ' and ' + r.name); regs[r.reg] = r.name;
    }
    for (const r of P.filter(p => p.list === 'legacy')) if (!/^Test copy: /.test(r.name)) bad.push('canon: test plane ' + r.n + ' ' + r.name + ' does not say "Test copy: "'); }
  // the pool agrees: a card the rack offers is a player's plane; a hidden card is a test plane or a next version; the pool's
  // official rows (the chooser's own group) are reproductions, story or originals; a lab row is a lab row on the list
  const pool = 'builds/candidates/', row = f => P.find(q => q.file === pool + f);
  for (const c of I.planes) {
    const r = row(c.file);
    if (!r) { bad.push('the pool names ' + c.file + ', the list does not'); continue; }
    if (c.hide && r.list !== c.hide) bad.push('the pool hides ' + c.file + ' as ' + c.hide + ', the list says ' + r.list);
    if (!c.hide && !PLAYER.includes(r.list)) bad.push('the rack offers ' + c.file + ', a ' + r.list + ' plane');
    if (c.official && !['reproduction', 'story', 'original'].includes(r.list)) bad.push('the pool calls ' + c.file + ' official, the list says ' + r.list);
    if (!!c.lab !== !!r.lab) bad.push('the lab flag differs for ' + c.file);
  }
  for (const f of contractFiles) if (!exists(f)) bad.push('CONTRACT_DESIGNS reads ' + f + ': gone');
  // the Client Cub's row is what the career hands over (the sandbox has no career core: the row carries it)
  const cc = P.find(p => p.name === 'Client Cub');
  if (cc && cc.file && exists(cc.file)) {
    const file = JSON.parse(read(cc.file)).spec, laid = JSON.parse(JSON.stringify(file));
    for (const k in cc.over || {}) laid[k] = Object.assign({}, laid[k], cc.over[k]);
    if (JSON.stringify(laid) !== JSON.stringify(require('./flight_core.js').storyClientSpec(file))) bad.push('Client Cub: the row is not storyClientSpec of its file');
  }
  return bad;
}

function pageRows(S) {
  const bad = [];
  const need = (src, re, what) => { if (!re.test(S[src])) bad.push(src + ': ' + what); };
  need('garage', /const LISTS_FILE = 'builds\/lists\/plane_lists\.json'/, 'the lists are read from the repo file');
  need('garage', /!p\.official && !p\.hide && labOk\(p\) && typeof p\.file === 'string'/, "an official pool row is off the candidate cards (and a lab row, SEA-OFF, and a hidden test plane or next version)");
  need('garage', /const PLAYER_CLASSES = \['reproduction', 'story', 'original', 'wip', 'boatlab'\];/, "the player's four classes and the boat lab (BOAT-LAB 15 Dec: the normal game's, never the beta's - GATE BOATLAB)");
  need('garage', /\(dev \|\| \(PLAYER_CLASSES\.includes\(p\.list\) && labOk\(p\) && !p\.rides\)\)/, 'a row whose file rides another branch is the dev\'s until it lands (it would not open)');
  if (/gfStock/.test(S.garage)) bad.push("garage: the stock-designs shelf is back (the user 10 Nov: no duplicated planes)");
  need('garage', /\.filter\(p => p && p\.official && labOk\(p\)\)/, 'a lab row is off the official pool (SEA-OFF)');
  need('garage', /planeLists, openListed, officialPool,/, 'GARAGE_SPEC carries the lists');
  // THE TWO DOORS (the archetypes retired, the user 24 Dec 2026: "It's only new plane, or pick a plane from the default list.
  // Nothing in between."): the chooser has no shape tile, no "-alike" tile (Q5's real planes) and no pool; its second door is
  // the Fleet's every-plane list. The last shape row (55 Spitfire) was deleted (the user 24 Dec), its greyed door with it
  need('np', /^(?![\s\S]*realTile)(?![\s\S]*openShape)(?![\s\S]*officialPool)(?![\s\S]*\.alike\b)/, 'the chooser has no shape tile, no "-alike" tile and no pool');
  // (the user 24 Dec: "on the new screen, we need to directly show the available planes, rather than a button"): the NEW
  // button's screen is the list itself - the Fleet's open({ design: true }), the design door its first tile (GATE FLEET)
  need('np', /if \(!\(opts && \(opts\.offer \|\| opts\.design\)\) && window\.FLEET_SCREEN && window\.FLEET_SCREEN\.open\) return !!window\.FLEET_SCREEN\.open\(\{ tab: 'all', design: true \}\);/,
    'the NEW button opens the default list directly (the Fleet\'s NEW screen), no button to it');
  need('np', /dataset\.start = 'list';[\s\S]{0,300}?window\.FLEET_SCREEN\.open\(\{ tab: 'all', design: true \}\)/, "the empty stand's offer page: its list door opens the same NEW screen");
  need('fleet', /if \(mode === 'new'\) h = designHtml\(\) \+ h;/, "the NEW screen draws the design door first, then the list");
  need('garage', /^(?![\s\S]*SHAPE_WHY)(?![\s\S]*openShape)/, 'the garage has no shape door (the shape rows deleted)');
  // FLEET (13 Nov): the All planes tab of the full-screen Fleet; the chooser's old door forwards to it
  need('fleet', /data-tab="all">All planes</, "the Fleet's All planes tab");
  need('np', /if \(opts && opts\.all\) return !!\(window\.FLEET_SCREEN && window\.FLEET_SCREEN\.open\(\{ tab: 'all' \}\)\)/, 'the chooser\'s All planes door forwards to the Fleet');
  // RE-PINNED (LOAD-WAIT, editor-wins-17, 3 Dec): the load now runs inside the wait card's go() (the card painted first, the
  // user's "wait feedback when loading a plane") - the same load, the same arguments; the wrapper is allowed between them
  need('garage', /for \(const k in p\.over \|\| \{\}\) g\.spec\[k\] = Object\.assign\(\{\}, g\.spec\[k\], p\.over\[k\]\);\s*(?:w\.go\(\(\) => \{\s*)?loadSpec\(g\.spec, '', null, null, null, lvOf\(g\), g\.ref\)/, 'a row opens unnamed, no plaque, its sections laid over, with the file\'s own liveries and reference (PC6-LIVERIES, REF-WIZARD)');
  need('fleet', /g\.planeLists\(\)\.then\(l => \{ lists = l/, 'the Fleet reads the lists through the garage');
  // WS-498 (22 Dec, the cockpit census: row 52's floats C172 failed to load in the dev's list): a row whose file rides another
  // branch has no file here - the garage's door refuses it without a fetch, and the Fleet greys it with its branch named
  need('garage', /if \(p\.rides\) \{ alert\(p\.name \+ ': its file waits on branch ' \+ p\.rides[^\n]*return; \}\n    const w = waitOn\(p\.name\);/, "the garage's list door refuses a row whose file rides another branch, before any fetch (WS-498)");
  need('fleet', /if \(p\.rides\) why = 'Waits on branch ' \+ p\.rides/, 'the Fleet greys a row whose file rides another branch, its branch named (WS-498)');
  // RE-PINNED (WS-550, 23 Dec): the load may sit inside fleet_screen.js guarded() - ONE question over unsaved work on the stand
  // (A0: "losing a build silently is a bug"; GATE FLEET runs the question, Cancel and go on) - the same load, behind the spinner
  need('fleet', /if \(t\.kind === 'list'\) \{ if \(t\.why\) return; return (?:guarded\(t, 'Load', \(\) => )?loadNow\(\(\) => g\.openListed\(t\.p\)\)/, 'a list tile opens through the garage (openListed), behind the spinner');
  // RE-PINNED (REGROUP, the user 24 Dec: "reclassify them into Real ... and Fantasy ... We'll drop the WIP series and all the other"):
  // the player's two groups, Real then Fantasy (the four classes before); a list tile's group is its row's cls; the pool the developer's
  need('fleet', /const CLASSES = \[\['real', 'Real'\], \['fantasy', 'Fantasy'\],/, "the player's two groups first, Real then Fantasy (REGROUP)");
  need('fleet', /const groupOf = p => \(p\.cls === 'real' \|\| p\.cls === 'fantasy' \? p\.cls : p\.rides \? 'rides' : p\.list\);[\s\S]*cls: groupOf\(p\),/, "a list tile groups by its row's cls (REGROUP)");
  need('fleet', /if \(g\.candidates && g\.isDev && g\.isDev\(\)\) g\.candidates\(\)/, "the candidate pool is the developer's page's only (REGROUP: its player tiles were rows 13, 6 and 47 twice)");
  if (/plane_lists/.test(S.core)) bad.push('core: the career, the Market and the contracts must not read the lists');
  // internal + notes: the dev's, the garage's own filter on stubs
  const m = /const LISTS_FILE = [\s\S]*?const planeLists = \(\) => \{[\s\S]*?\n  \};/.exec(S.garage);
  if (!m) bad.push('garage: planeLists not found');
  else {
    const run = async (pathname, dev) => {
      const box = { window: { location: { pathname }, WELCOME: { mode: { dev } } }, labOk: q => !q.lab, Object, Array, Promise, fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ planes: [{ list: 'reproduction', name: 'A', note: 'n', file: 'a.json' }, { list: 'legacy', name: 'B', note: 'n', file: 'b.json' }, { list: 'original', name: 'C', lab: true, file: 'c.json' }, { list: 'wip', name: 'D', file: 'd.json', rides: 'x' }] }) }) };
      return vm.runInNewContext(m[0] + '\nplaneLists();', box);
    };
    return Promise.all([run('/index.html', false), run('/dev.html', false), run('/index.html', true)]).then(([player, devHtml, devCareer]) => {
      if (player.length !== 1 || player[0].list !== 'reproduction' || player[0].note || player[0].tip) bad.push('a player must read neither legacy, a lab row, a row whose file rides another branch nor the notes');
      if (devHtml.length !== 4 || !devHtml[0].note || !devHtml[0].tip) bad.push('dev.html lost legacy, a riding row or the notes');
      if (devCareer.length !== 4) bad.push('the dev career lost legacy or a riding row');
      return stand(S, bad);
    }, e => { bad.push('the filter did not run: ' + e.message); return stand(S, bad); });
  }
  return Promise.resolve(stand(S, bad));
}
function stand(S, bad) {
  if (!/body\.mode-ws\.gEmpty, body\.mode-ws\.gEmpty\.info-off \{ --ws-left:0px !important; --ws-right:0px !important; \}/.test(S.css)) bad.push("editor.css: R1, the empty stand's view must beat the inline --ws-right");
  const g = /const gmBusy = \(\) => \{[\s\S]*?\n  \};/.exec(S.app);
  if (!g || !/window\.NEW_PLANE\.isOpen\(\)/.test(g[0])) bad.push('app.js: R2, gmBusy must count the chooser');
  return bad;
}

// THE FILES (CANON-CLEAN): the tracked plane files against the list. files: [path], read: path -> text (injected: the selftest)
const TEST_COPIES = 'tools/fixtures/test_copies/';
const HELD = {
  'tools/fixtures/build_v7_ultralight_2026-09-05.json': "the career's twin floatplane (CONTRACT_DESIGNS.twinf) - until the career flies list:27",
  'builds/chinook_2026-09-21_corrected.json': 'the benchmark retained by REAL-FIGURES and the flight gates after the user replaced list:8',
  'builds/cessna172r_2026-11-08.json': 'the T-RUEX of 8 Nov, read by name by ~124 tools and gates (NOSELEG, ANGLEDLEG, the load door\'s list:50 fixture...) after the user replaced list:50 with the card of 26 Dec (27 Dec) - a hidden test copy, never the player\'s',
  'bugReports/cessnaFloatsWOrks.json': "the career's float Cessna (CONTRACT_DESIGNS.c172f, the Market's until the re-derived float Cessna replaces it - A0 24 Dec) and ~80 tools read it by name; list:4 is a test plane since the user 24 Dec (\"Keep this one only for test purposes, not as a selectable plane\")",
};
// a file the career reads BY NAME, the same aeroplane as a list row's (declared, not a copy): the Client Cub's base - src/core/79_story.js
// storyClientSpec unfinishes it (TUTORIAL-CUBS, L40d); the list's row 1 flies the validated Cub in its own file
const SAME_HELD = { 'builds/cub_2026-09-20.json': 'the Client Cub base (src/core/79_story.js, TUTORIAL-CUBS)' };
function canonFiles(L, files, read) {
  const bad = [], crypto = require('crypto');
  const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, kk) => (o[kk] = x[kk], o), {}) : x));
  const planes = [], seen = {};
  for (const fl of files) {
    // (archive/: the retired things kept, never built, shipped or read - archive/2026-12-24-retired/README.md; the user's dropped planes since 24 Dec)
    if (!/\.json$/.test(fl) || /^(reports|archive)\//.test(fl) || /^(package|version)\.json$/.test(fl)) continue;
    let j; try { j = JSON.parse(read(fl)); } catch (e) { continue; }
    const s = j && (j.spec || j);
    if (!s || typeof s !== 'object' || Array.isArray(s) || !Array.isArray(s.wings) || !(s.cage || s.engines)) continue;
    // ONE-CESSNA (18 Nov, A0): a CAR is not a plane file - it is saved in the garage's format (wings and all) and drives
    // on the ground vehicle shell; its spec says so (cage.isCar: the Dune Bug, the roadster), never its name
    if (s.cage && +s.cage.isCar > 0) continue;
    planes.push(fl);
    const o = {}; for (const k of Object.keys(s)) if (!['meta', 'paint', 'finish', 'v', 'decals'].includes(k)) o[k] = s[k];
    const h = crypto.createHash('sha1').update(canon(o)).digest('hex');
    if (seen[h] && !SAME_HELD[fl] && !SAME_HELD[seen[h]]) bad.push('files: ' + fl + ' is the same aeroplane as ' + seen[h] + ' (one plane, one file)'); else if (!seen[h]) seen[h] = fl;
  }
  // (a story row's STAGES are its files too: the Client Cub's upgraded / floats stages, TUTORIAL-CUBS)
  const rowFiles = new Set(L.planes.filter(r => r.file).map(r => r.file).concat(...L.planes.map(r => Array.isArray(r.stages) ? r.stages : [])));
  for (const fl of planes) if (!rowFiles.has(fl)) bad.push('files: ' + fl + ' is a plane file on no list row (a test copy lives in ' + TEST_COPIES + ' with its row)');
  const code = files.filter(fl => /^(src|tools)\/.*\.(js|mjs|cjs|sh|py)$/.test(fl) && fl !== 'tools/flight_core.js' && fl !== 'tools/_planelists_check.js').map(read).join('\n');
  for (const r of L.planes.filter(r => r.file && ['legacy', 'archive'].includes(r.list))) {
    if (!r.file.startsWith(TEST_COPIES) && !HELD[r.file]) bad.push('files: test plane ' + r.n + ' ' + r.name + ' reads ' + r.file + ', outside ' + TEST_COPIES);
    if (r.file.startsWith(TEST_COPIES) && !code.includes(path.basename(r.file))) bad.push('files: test copy ' + r.file + ' - no tool or gate reads it (delete it)');
  }
  return bad;
}

(async () => {
  const LF = 'builds/lists/plane_lists.json', IX = 'builds/candidates/index.json';
  const lists = read(LF), index = read(IX);
  let thumbs = JSON.parse(read('media/thumbs/index.json')); thumbs = thumbs.thumbs || thumbs.planes || thumbs;
  const exists = f => fs.existsSync(path.join(ROOT, f));
  const C = require('./flight_core.js');
  const contractFiles = Object.values(C.CONTRACT_DESIGNS).map(d => d.build).filter(Boolean);
  const coreDir = path.join(ROOT, 'src', 'core');
  const S = { garage: read('src/viewer/garage.js'), fleet: read('src/viewer/fleet_screen.js'), np: read('src/viewer/new_plane.js'), css: read('src/viewer/editor.css'), app: read('src/viewer/app.js'),
    core: fs.readdirSync(coreDir).filter(f => /\.js$/.test(f)).map(f => fs.readFileSync(path.join(coreDir, f), 'utf8')).join('\n') };
  const TRACKED = require('child_process').execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64e6 }).split('\n').filter(Boolean);
  const readC = new Map(), readT = fl => { if (!readC.has(fl)) { let v = ''; try { v = fs.readFileSync(path.join(ROOT, fl), 'utf8'); } catch (e) {} readC.set(fl, v); } return readC.get(fl); };
  const bad = listRows(lists, index, thumbs, exists, contractFiles).concat(await pageRows(S)).concat(canonFiles(JSON.parse(lists), TRACKED, readT));
  const L = JSON.parse(lists).planes;
  console.log('GATE PLANELISTS - ' + L.length + ' rows: ' + ALL.map(k => k + ' ' + L.filter(p => p.list === k).length).join(', '));
  for (const n of named) console.log('  NAMED ' + n);
  if (SELF) {
    const red = async (what, r, re) => { r = await r; const hit = re ? r.some(m => re.test(m)) : r.length > 0; console.log('  selftest ' + what + ': ' + (hit ? 'red (ok)' : 'GREEN - the check is inert')); if (!hit) bad.push('selftest inert: ' + what); };
    const edit = fn => { const o = JSON.parse(lists); fn(o); return JSON.stringify(o); };
    const rows = (l, i) => listRows(l, i || index, thumbs, exists, contractFiles);
    await red('a sheet number deleted', rows(edit(o => { o.planes = o.planes.filter(p => p.n !== 31); })));
    await red('class: a shown row loses its cls', rows(edit(o => { delete o.planes.find(p => p.n === 1).cls; })), /^class: 1 /);
    await red('class: Real turned Fantasy against the user', rows(edit(o => { o.planes.find(p => p.n === 128).cls = 'fantasy'; })), /^class: 128 /);
    await red('class: a WIP class back', rows(edit(o => { o.planes.find(p => p.n === 57).cls = 'wip'; })), /^class: 57 /);
    await red('class: reference to add dropped', rows(edit(o => { delete o.planes.find(p => p.n === 104).refToAdd; })), /^class: 104 /);
    await red('class: a test plane with a class', rows(edit(o => { o.planes.find(p => p.n === 4).cls = 'real'; })), /^class: 4 /);
    await red('a file not there', rows(edit(o => { o.planes.find(p => p.n === 9).file = 'builds/nope.json'; })));
    await red('a reproduction names another file', rows(edit(o => { o.planes.find(p => p.n === 50).file = 'builds/cessna172_2026-09-20.json'; })));
    await red('a test plane back on a player class', rows(edit(o => { o.planes.find(p => p.n === 3).list = 'reproduction'; })));
    await red('a reproduction off to legacy', rows(edit(o => { o.planes.find(p => p.n === 9).list = 'legacy'; })));
    await red('one plane on two rows', rows(edit(o => { o.planes.find(p => p.n === 48).file = 'builds/cub_2026-09-20_corrected.json'; })));
    await red('a hidden next version back on the rack', rows(lists, index.replace('"hide": "next", ', '')));
    await red('the Client Cub row off the story (bare again)', rows(edit(o => { o.planes.find(p => p.n === 26).over.paint = { job: 'bare' }; })));
    await red('a player plane reading review/', rows(edit(o => { o.planes.find(p => p.n === 38).file = 'builds/candidates/review/stol_cub_kit.json'; })));
    await red('a Market file gone', listRows(lists, index, thumbs, f => f !== contractFiles[0] && exists(f), contractFiles));
    await red('the filter shows internal to a player', pageRows(Object.assign({}, S, { garage: S.garage.replace("(dev || (PLAYER_CLASSES.includes(p.list) && labOk(p) && !p.rides))", 'true') })));
    await red('the garage fetches a rides row again (WS-498)', pageRows(Object.assign({}, S, { garage: S.garage.replace(/    if \(p\.rides\) \{[^\n]*\n/, '') })));
    await red('the Fleet offers a rides row as loadable (WS-498)', pageRows(Object.assign({}, S, { fleet: S.fleet.replace(/      if \(p\.rides\) why = [^\n]*\n/, '') })));
    await red('the stock shelf back', pageRows(Object.assign({}, S, { garage: S.garage + '\n<div class="gfStock"></div>' })));
    await red('the Fleet without its All planes tab', pageRows(Object.assign({}, S, { fleet: S.fleet.replace('data-tab="all">All planes<', 'data-tab="all"><') })));
    await red('R1 undone', pageRows(Object.assign({}, S, { css: S.css.replace('--ws-right:0px !important', '--ws-right:0px') })));
    await red('R2 undone', pageRows(Object.assign({}, S, { app: S.app.replace('!!(window.NEW_PLANE && window.NEW_PLANE.isOpen && window.NEW_PLANE.isOpen())', 'false') })));
    const rf = fn => { const o = Object.assign({}, RF); fn(o); return o; };
    await red('canon (a): a reproduction REAL-FIGURES does not test', listRows(lists, index, thumbs, exists, contractFiles, rf(o => { o.jodel = Object.assign({}, o.jodel, { dropped: 'selftest' }); })), /^canon: reproduction Jodel/);
    // (CANON-CLEAN 15 Nov: the break plants its OWN pending entry - the Ruckus has its rows, jodel_geo its row 90: nothing real is
    //  pending, and a break that leans on the day's list goes inert)
    { const n0 = named.length, PF = 'builds/candidates/selftest_pending.json'; PENDING[PF] = 'selftest';
      const r = await listRows(lists, index, thumbs, exists, contractFiles, rf(o => { o.selftest = { file: PF }; })); delete PENDING[PF];
      const ok = !r.some(m => /selftest_pending/.test(m)) && named.slice(n0).some(m => /selftest_pending\.json - pending/.test(m)); named.length = n0;
      console.log('  selftest canon (a): a pending Ruckus is named, not red: ' + (ok ? 'ok' : 'WRONG')); if (!ok) bad.push('selftest: a pending plane turned red or went unnamed'); }
    await red('canon (a): a plane REAL-FIGURES tests on no row', listRows(lists, index, thumbs, exists, contractFiles, rf(o => { o.selftest = { file: 'builds/selftest_x.json' }; })), /^canon: REAL-FIGURES tests builds\/selftest_x/);
    await red('canon (b): two player planes, one registration', rows(edit(o => { o.planes.find(p => p.n === 13).reg = 'N340SS'; })), /^canon: registration N340SS/);
    await red('canon (b): a player plane without its registration', rows(edit(o => { delete o.planes.find(p => p.n === 6).reg; })), /^canon: Twin busher floats 4b has no registration/);
    await red('canon (c): "Metal" back on a player plane', rows(edit(o => { o.planes.find(p => p.n === 50).name = 'Metal Cessna'; })), /^canon: a player plane named Metal/);
    await red('canon (c): a test plane not called a test copy', rows(edit(o => { o.planes.find(p => p.n === 5).name = 'B-CESS'; })), /^canon: test plane 5 /);
    await red('chooser: a shape opening two rows', rows(edit(o => { o.planes.find(p => p.n === 3).alike = 'cub'; })), /^chooser: the cub shape opens 2 rows/);
    await red('chooser: a real plane without its shape', rows(edit(o => { delete o.planes.find(p => p.n === 9).alike; })), /^chooser: the stearman shape opens 0 rows/);
    await red('chooser: an alike on the wrong plane', rows(edit(o => { o.planes.find(p => p.n === 10).alike = 'camel'; o.planes.find(p => p.n === 11).alike = 'tigermoth'; })), /alike camel is not the chooser/);
    await red('a shape row back', rows(edit(o => { const p = o.planes.find(q => q.n === 55); delete p.deleted; p.list = 'wip'; p.shape = 'spitfire'; })), /^55 Spitfire: a shape row \(shape spitfire, no card\)/);
    await red('chooser: a shape row with a file too', rows(edit(o => { o.planes.find(p => p.n === 55).file = 'builds/cub_2026-09-20.json'; })), /^55 Spitfire: not exactly one door/);   // (row 56, the Skymaster, has the user's file since 22 Dec: the Spitfire is the shape row left)
    await red('chooser: a shape tile back on the start page', pageRows(Object.assign({}, S, { np: S.np + "\nrealTile(b, a, real, () => generateCard(a));" })), /no shape tile, no "-alike" tile/);
    await red('garage: a shape door built again', pageRows(Object.assign({}, S, { garage: S.garage + "\nif (p.shape) { window.NEW_PLANE.openShape(p.shape); }" })), /no shape door/);
    { const L0 = JSON.parse(lists), plain = TRACKED.filter(fl => !/^reports\//.test(fl));
      const tc = L0.planes.find(r => r.file && r.file.startsWith(TEST_COPIES));
      await red('files: a plane file on no row', canonFiles(L0, plain.concat(['builds/stray_selftest.json']), fl => (fl === 'builds/stray_selftest.json' ? readT('builds/cub_2026-09-20_corrected.json').replace('"name"', '"nm"') : readT(fl))), /stray_selftest\.json is a plane file on no list row|same aeroplane/);
      await red('files: two files, one aeroplane', canonFiles(L0, plain.concat(['builds/dup_selftest.json']), fl => (fl === 'builds/dup_selftest.json' ? readT('builds/jodel_2026-09-20_corrected.json') : readT(fl))), /dup_selftest\.json is the same aeroplane as/);
      if (tc) { const L1 = JSON.parse(lists); L1.planes.find(r => r.n === tc.n).file = 'builds/' + path.basename(tc.file);
        await red('files: a test plane outside test_copies', canonFiles(L1, plain, readT), /reads builds\/.*outside tools\/fixtures\/test_copies/); }
      if (tc) await red('files: a test copy nobody reads', canonFiles(L0, plain, fl => (/^(src|tools)\//.test(fl) ? readT(fl).split(path.basename(tc.file)).join('x.json') : readT(fl))), /no tool or gate reads it/); }
    await red('the floats draft shown to a player before its file lands', pageRows(Object.assign({}, S, { garage: S.garage.replace('labOk(p) && !p.rides))', 'labOk(p)))') })), /rides another branch/);
  }
  for (const b of bad) console.log('  FAIL ' + b);
  console.log('GATE PLANELISTS: ' + (bad.length ? 'FAIL' : 'PASS'));
  process.exit(bad.length ? 1 : 0);
})();
