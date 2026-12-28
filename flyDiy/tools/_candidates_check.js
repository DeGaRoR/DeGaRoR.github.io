#!/usr/bin/env node
// GATE CANDIDATES - CANDIDATE OFFICIAL (the user, 2 Nov: "a staging area so I can see the plane designs constructed, yet
// not validated ... all my planes available in one place, not depending on the local storage of the machine").
//
//   node tools/_candidates_check.js              -> "GATE CANDIDATES: PASS|FAIL"
//   node tools/_candidates_check.js --static     the pool and the source rows only (no load chain, ~1 s)
//   node tools/_candidates_check.js --selftest   + a doctored pool and doctored sources, each must go red
//
// THE POOL (builds/candidates/index.json): it parses, names files that exist in the folder (the user's own file names,
// nothing invented: a plain name - letters, digits, space, . _ - ( ) - no path; the user's 'flydiy-build (3).json' kept), every .json in the folder is named by it (no orphan the game cannot reach),
// every file is a build (an envelope with a spec), and none claims a certificate (no plaque).
// THE REVIEW FOLDER (builds/candidates/review/, the user 2 Nov: "I need to review them first"): the planes found in the
// repo, NOT offered - none in the index (and the page's plain-name rule cannot reach a sub-folder) - each a build with no
// plaque and a row in review/REVIEW.md. The load chain runs on them too, reported, never red (a review plane that fails to
// load is named for READY, the user decides).
// EVERY CANDIDATE LOADS, BUILDS AND DRAWS: the page's own load door headless (tools/_load_build.js: the editor's layers
// draw it, the join measures it, the energy layer fits the tanks), then buildGen on what it made: nodes and a finite
// positive mass. A JOIN ERROR (the join's design findings: a prop through the body, a drawn tail outside the flown
// envelope) is NAMED, never red - a candidate is built, not validated, and those findings are what the user reviews
// (2 Nov, the first run: the Tiger Moth's prop and the STOL Cub's elevator chord would have kept two of the user's named
// planes out). The pool's index note carries each one, so the rack says it too.
// THE PAGE (source rows): garage.js reads the pool from the repo folder (never localStorage), opens a candidate unnamed
// with no plaque, draws the rack's 'candidate official' group, and writes EXPORT ALL as one flydiy-fleet file; the ribbon
// carries the button; the design flow's new-aeroplane cards list the pool; nothing in the core (the career catalogue,
// the contracts, the story) names the pool.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname, ROOT = path.join(T, '..');
const DIR = path.join(ROOT, 'builds', 'candidates');
const argv = process.argv.slice(2);
const STATIC = argv.includes('--static'), SELF = argv.includes('--selftest');

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// ---- the pool, as files -----------------------------------------------------------------------------------------------
function poolRows(P) {
  const bad = [], ok = [];
  let idx = null;
  try { idx = JSON.parse(P.index); } catch (e) { bad.push('index.json does not parse: ' + e.message); return { bad, ok, list: [] }; }
  if (!idx || idx.what !== 'flydiy-candidates' || !Array.isArray(idx.planes) || !idx.planes.length)
    { bad.push('index.json is not a flydiy-candidates list with planes'); return { bad, ok, list: [] }; }
  const seen = new Set();
  for (const p of idx.planes) {
    const f = p && p.file;
    if (typeof f !== 'string' || !/^[\w .()-]+\.json$/.test(f) || f === 'index.json') { bad.push('a plane names no plain .json file: ' + JSON.stringify(p)); continue; }
    if (seen.has(f)) bad.push(f + ' is listed twice');
    seen.add(f);
    if (!p.name) bad.push(f + ' has no name for the rack');
    const txt = P.files[f];
    if (txt == null) { bad.push(f + ' is listed but not in builds/candidates/'); continue; }
    let o = null; try { o = JSON.parse(txt); } catch (e) { bad.push(f + ' does not parse'); continue; }
    if (!o || !o.spec || typeof o.spec !== 'object' || !(o.spec.cage || o.spec.wings)) { bad.push(f + ' is not a build (no spec)'); continue; }
    if (o.plaque) bad.push(f + ' carries a plaque - a candidate claims no certificate');
    ok.push(f);
  }
  // (MASTER-GREEN 23 Nov) THE CARS: FLAGSHIP's choice (b), 12 Nov, via A0 - "a car is not a plane ... so the cars live
  // here [builds/lists/vehicles.json], not in plane_lists.json or the candidates pool". Their files stayed in this folder
  // (vehicles.json names builds/candidates/<file>; the Fleet screen's Vehicles tab loads them), so a file a vehicles row
  // names IS reached by the game, through that tab. Such a file must still be a build with no plaque, the pool may not
  // list it as well (a car is not a candidate aeroplane), and a vehicles row must name a file that is here.
  const veh = new Set(P.vehicles || []);
  for (const f of veh) {
    if (seen.has(f)) { bad.push(f + ' is a car (builds/lists/vehicles.json) and is listed in the pool as well'); continue; }
    const txt = P.files[f];
    if (txt == null) { bad.push(f + ' is named by builds/lists/vehicles.json but not in builds/candidates/'); continue; }
    let o = null; try { o = JSON.parse(txt); } catch (e) { bad.push(f + ' (a car) does not parse'); continue; }
    if (!o || !o.spec || typeof o.spec !== 'object' || !o.spec.cage) bad.push(f + ' (a car) is not a build (no spec)');
    else if (o.plaque) bad.push(f + ' (a car) carries a plaque');
  }
  for (const f of Object.keys(P.files)) if (!seen.has(f) && !veh.has(f)) bad.push(f + ' is in builds/candidates/ but not in index.json (the game cannot reach it)');
  return { bad, ok, list: idx.planes };
}
function reviewRows(R, index) {
  const bad = [];
  let idx = null; try { idx = JSON.parse(index); } catch (e) { return bad; }
  const listed = new Set(((idx && idx.planes) || []).map(p => p && p.file));
  for (const f of Object.keys(R.files)) {
    if (listed.has(f) || listed.has('review/' + f)) bad.push('review/' + f + ' is in index.json - a review plane is not offered');
    let o = null; try { o = JSON.parse(R.files[f]); } catch (e) { bad.push('review/' + f + ' does not parse'); continue; }
    if (!o || !o.spec || typeof o.spec !== 'object') bad.push('review/' + f + ' is not a build (no spec)');
    else if (o.plaque) bad.push('review/' + f + ' carries a plaque');
    if (R.md.indexOf('| ' + f + ' |') < 0) bad.push('review/' + f + ' has no row in review/REVIEW.md');
  }
  for (const p of ((idx && idx.planes) || [])) if (p && typeof p.file === 'string' && /review/i.test(p.file)) bad.push('index.json names a review path: ' + p.file);
  return bad;
}
function reviewNow() {
  const RD = path.join(DIR, 'review'), files = {};
  if (!fs.existsSync(RD)) return { files, md: '' };
  for (const f of fs.readdirSync(RD)) if (/\.json$/.test(f)) files[f] = fs.readFileSync(path.join(RD, f), 'utf8');
  let md = ''; try { md = fs.readFileSync(path.join(RD, 'REVIEW.md'), 'utf8'); } catch (e) {}
  return { files, md };
}
function poolNow() {
  const files = {};
  for (const f of fs.readdirSync(DIR)) if (/\.json$/.test(f) && f !== 'index.json') files[f] = fs.readFileSync(path.join(DIR, f), 'utf8');
  // the cars' rows (builds/lists/vehicles.json): the files of this folder the Vehicles tab reaches
  const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'vehicles.json'), 'utf8'));
  const vehicles = (V.vehicles || []).map(v => v && v.file).filter(f => typeof f === 'string' && f.startsWith('builds/candidates/') && !f.slice(18).includes('/')).map(f => f.slice(18));
  return { index: fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'), files, vehicles };
}

// ---- the page's source ------------------------------------------------------------------------------------------------
function sourceRows(S) {
  const bad = [];
  const need = (src, re, what) => { if (!re.test(S[src])) bad.push(src + ': ' + what); };
  need('garage', /const CAND_DIR = 'builds\/candidates\/'/, 'the pool is read from builds/candidates/');
  // (PICADDR 27 Dec: the same file through the build's content address - fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR(X) : X)),
  // the plain path on an unbuilt page; the folder and the file unchanged)
  need('garage', /fetch\((?:CAND_DIR \+ 'index\.json'|\(window\.FLYDIY_ADDR \? window\.FLYDIY_ADDR\(CAND_DIR \+ 'index\.json'\) : CAND_DIR \+ 'index\.json'\))\)/, 'the index is fetched from the repo folder');
  // PC6-LIVERIES (18 Nov): and with the card's own liveries, if it carries any (loadSpec's 6th argument)
  // RE-PINNED (REDS 6 Dec; LOAD-WAIT 76b1fd236, 2 Dec, the user's "wait feedback when loading a plane"): the candidate's load
  // opens the wait card first (c => { const w = waitOn(..); return fetch(..) }) and runs inside its go() - the same fetch, the
  // same loadSpec, the same arguments; the wrapper is allowed between them (as PLANELISTS' row, 316e4cfe9)
  need('garage', /const loadCandidate = c => (?:\{ const w = waitOn\([^)]*\); return )?fetch\(CAND_DIR \+ encodeURIComponent\(c\.file\)\)[\s\S]{0,400}?(?:w\.go\(\(\) => )?loadSpec\(g\.spec, '', null, null, null, lvOf\(g\), g\.ref\)/,
    'a candidate opens unnamed, with no plaque and an empty log, wearing its own liveries and carrying its reference (loadSpec(spec, "", null, null, null, lvOf(g), g.ref): PC6-LIVERIES, REF-WIZARD)');
  // FLEET (13 Nov): the pool is the Fleet's All planes group 'Candidates: built here, not yet certified', its tiles open it
  need('fleet', /'Candidates: built here, not yet certified'/, "the Fleet's pool group (PLANE-LIST: 'built here, not yet certified')");
  need('fleet', /g\.candidates\(\)\.then\(l => \{ cands = l/, 'the Fleet reads the pool through the garage');
  // RE-PINNED (WS-550, 23 Dec): the load may sit inside fleet_screen.js guarded() - ONE question over unsaved work on the stand
  // (A0: "losing a build silently is a bug"; GATE FLEET runs the question, Cancel and go on) - the same load, behind the spinner
  need('fleet', /if \(t\.kind === 'cand'\) return (?:guarded\(t, 'Load', \(\) => )?loadNow\(\(\) => \(g\.openCandidate \? g\.openCandidate\(t\.c\)/, "the Fleet's pool tiles open the candidate");
  need('garage', /what: 'flydiy-fleet'/, 'EXPORT ALL writes one flydiy-fleet file');
  need('garage', /\$\('gExportAll'\)\.addEventListener\('click', exportAllFile\)/, 'the ribbon button is wired');
  need('garage', /candidates, openCandidate: loadCandidate, exportAll: exportAllFile/, 'GARAGE_SPEC carries the pool');
  // WS-551 PARKED (the user 23 Dec: "Get rid of storage for now (that functionality is dead) and export all"): the menu has
  // no "export all" button any more, its comment stands in its place (the handler above stays, bound to nothing)
  need('body', /^(?![\s\S]*<button id="gExportAll")[\s\S]*EXPORT ALL: PARKED \(WS-551/, 'export all PARKED (WS-551): no #gExportAll button in the menu, the parked note in its place');
  // (the archetypes retired, the user 24 Dec 2026: "only new plane, or pick a plane from the default list. Nothing in between."):
  // the new-aeroplane screens list no pool any more - the pool is the Fleet's group above, and neither birth screen opens it
  need('flow', /^(?![\s\S]*openCandidate)/, 'the birth flow lists no candidate pool (the Fleet does)');
  need('np', /^(?![\s\S]*openCandidate)(?![\s\S]*officialPool)/, 'the new-aeroplane chooser lists no candidate or official pool (the Fleet does)');
  // G3800 (PLANE_THUMB, AIRCRAFT-LOOKS's VIGNETTE): every plane card asks for its picture under the build's own key
  // FLEET (13 Nov): the hangar's rows name their picture (garage.js fleetModel: 'mine:' slot, 'mine:' buy-in), the pool's
  // tiles theirs ('cand:' + file), and the screen draws each through PLANE_THUMB and redraws when a picture lands
  need('garage', /thumb: 'mine:' \+ n,[\s\S]*?thumb: 'mine:' \+ n \}/, "the hangar's rows carry their picture key (G3800: 'mine:' slot, 'mine:' buy-in)");
  need('fleet', /const key = 'cand:' \+ c\.file[\s\S]{0,200}?thumb: key/, "the pool's tiles carry their picture key ('cand:' + file)");
  need('fleet', /W\.PLANE_THUMB\.get\(t\.thumb\)/, 'a tile draws its picture through PLANE_THUMB');
  need('fleet', /W\.addEventListener\('plane-thumb', \(\) => \{ if \(isOpen\(\)\) soon\(\); \}\)/, 'the open Fleet redraws when a picture lands');
  // CHOOSER-NOTES (the user 4 Nov): a career's player reads no developer's note or file, on any of the three cards
  const rowIn = (mode, dev) => {
    const m = /const candRow = c => \{[\s\S]*?\n  \};/.exec(S.garage);
    if (!m) return null;
    return vm.runInNewContext(m[0] + '\ncandRow({ file: "a.json", name: "A", note: "dev note" })', { window: { FLYDIY_MODE: mode, WELCOME: { mode: { dev } } }, Object });
  };
  const player = rowIn('career', false), devRow = rowIn('career', true), sand = rowIn('sandbox', false);
  if (!player || player.note || /a\.json/.test(player.tip) || !/not validated/.test(player.tip) || player.file !== 'a.json') bad.push("garage: a career's candidate row still says the developer's note or file");
  if (!devRow || devRow.note !== 'dev note' || !/a\.json/.test(devRow.tip)) bad.push('garage: the dev career lost the note and the file');
  if (!sand || sand.note !== 'dev note' || !/a\.json/.test(sand.tip)) bad.push('garage: the sandbox lost the note and the file');
  need('garage', /return candP\.then\(l => l\.map\(candRow\)\);/, "the pool's rows pass candRow");
  for (const src of ['garage', 'flow', 'np']) if (/\.title = c\.file/.test(S[src])) bad.push(src + ": a candidate card's tooltip reads the file, not c.tip");
  // G3800 (the user 4 Nov): the map's Fleet and Market rows carry the side profile; no picture = the row's glyph
  const mapRows = thumb => {
    const box = { module: { exports: {} }, console, window: thumb ? { PLANE_THUMB: { get: k => 'p/' + k } } : {} };
    vm.runInNewContext(S.map, box);
    const MM = box.module.exports, st = { at: null, item: null };
    const M = { fleet: [{ slot: 'Cub', name: 'Cub', where: { kind: 'none' }, cert: null }], aeros: { A: { name: 'A', len: 500, wid: 20, elev: 0, surface: { cls: 'grass', word: 'grass' } } }, places: [] };
    const sheet = { name: 'Scout', design: 'cub', makerName: 'B', line: 'l', cert: {}, price: { total: 9 }, rows: [] };
    M.market = { P: { procureSheet: () => sheet }, mode: 'career', makers: [{ name: 'B', colour: '#fff', models: ['scout'] }], econ: '', voucher: null,
      used: [{ id: 'u1', aero: 'A', design: 'jodel', colour: '#fff', words: { title: 'T', seller: 's' }, cert: {}, price: 1, catalogue: 2, condition: 0.5 }],
      board: { mode: 'career', airframes: [], designs: [{ name: 'Mine', airframe: false }] } };
    return { fleet: MM.fleetListHTML(M, st), market: MM.marketListHTML(M, st) };
  };
  try {
    const on = mapRows(true), off = mapRows(false);
    for (const [h, key] of [[on.fleet, 'mine:Cub'], [on.market, 'design:cub'], [on.market, 'design:jodel'], [on.market, 'mine:Mine']])
      if (!h.includes('<img class="mmThumb" src="p/' + key + '"')) bad.push("map: no picture on the row of '" + key + "'");
    if (/mmThumb/.test(off.fleet + off.market) || !/mmIc/.test(off.fleet) || !/mmIc/.test(off.market)) bad.push('map: with no picture a row must keep its glyph');
  } catch (e) { bad.push('map: the rows did not draw - ' + e.message); }
  need('map', /W\.addEventListener\('plane-thumb', \(\) => \{[^\n]*renderList\(\)/, 'the open list redraws when a picture lands');
  need('map', /#mapScreen \.mmThumb\{width:120px;height:60px/, "the map's picture is the cards' 120 x 60");
  if (/localStorage[^\n]*candidates|candidates[^\n]*localStorage/.test(S.garage)) bad.push('garage: the pool must not live in localStorage');
  if (/builds\/candidates/.test(S.core)) bad.push('core: the career catalogue / contracts / story must not name the pool');
  return bad;
}
function sourcesNow() {
  const core = fs.readdirSync(path.join(ROOT, 'src', 'core')).filter(f => /\.js$/.test(f))
    .map(f => fs.readFileSync(path.join(ROOT, 'src', 'core', f), 'utf8')).join('\n');
  return { garage: read('src/viewer/garage.js'), fleet: read('src/viewer/fleet_screen.js'), flow: read('src/viewer/design_flow.js'), np: read('src/viewer/new_plane.js'), map: read('src/viewer/map_menu.js'), body: read('src/viewer/body.html'), core };
}

// ---- every candidate loads, builds and draws ----------------------------------------------------------------------
function chainRows(files, sub) {
  const bad = [];
  const LB = require('./_load_build.js'), C = require('./flight_core.js');
  for (const f of files) {
    const t0 = Date.now();
    let L = null;
    try { L = LB.loadBuild(path.join('builds', 'candidates', sub || '', f)); }
    catch (e) { bad.push(f + ': the page load chain failed - ' + String(e.message || e).slice(0, 300)); continue; }
    if (L.errors && L.errors.length) console.log('  NAMED ' + f + ': join findings ' + JSON.stringify(L.errors).slice(0, 300));
    let def = null;
    try { def = C.buildGen(JSON.parse(JSON.stringify(L.spec))); }
    catch (e) { bad.push(f + ': buildGen threw - ' + String(e.message || e).slice(0, 200)); continue; }
    let m = 0; for (const n of (def.nodes || [])) m += n.m;
    const S = def.spec || {}, g = S.geom || {};
    const area = +(g.Sw || g.wingArea || g.S || 0);
    const eng = (L.spec.engines || []).length;
    if (!(isFinite(m) && m > 0)) bad.push(f + ': built mass ' + m);
    if (!(def.nodes && def.nodes.length)) bad.push(f + ': built no nodes');
    console.log('  ' + f + ': loaded (' + (L.cached ? 'cached' : 'chain') + ', join errors ' + (L.errors || []).length + '), built ' +
      (def.nodes || []).length + ' nodes, ' + m.toFixed(0) + ' kg' + (area ? ', wing ' + area.toFixed(1) + ' m2' : '') +
      ', ' + eng + ' engine(s) (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  }
  return bad;
}

// ---- run ---------------------------------------------------------------------------------------------------------------
const P = poolNow(), S = sourcesNow(), R = reviewNow();
const pr = poolRows(P);
const bad = pr.bad.concat(sourceRows(S), reviewRows(R, P.index));
console.log('GATE CANDIDATES - the pool: ' + pr.list.length + ' planes offered, ' + pr.ok.length + ' read as builds; review/: ' +
  Object.keys(R.files).length + ' planes (not offered)');
if (!STATIC && !pr.bad.length) {
  bad.push(...chainRows(pr.ok));
  console.log('  review/ (reported, never red):');
  for (const b of chainRows(Object.keys(R.files), 'review')) console.log('  REVIEW ' + b);
} else if (STATIC) console.log('  (--static: the load chain not run)');

if (SELF) {
  const red = (what, fn) => { const r = fn(); console.log('  selftest ' + what + ': ' + (r.length ? 'red (ok)' : 'GREEN - the check is inert')); if (!r.length) bad.push('selftest inert: ' + what); };
  const first = Object.keys(P.files)[0];
  red('a listed file missing', () => { const Q = { index: P.index, files: Object.assign({}, P.files) }; delete Q.files[first]; return poolRows(Q).bad; });
  red('an orphan file', () => poolRows({ index: P.index, files: Object.assign({ 'stray.json': P.files[first] }, P.files), vehicles: P.vehicles }).bad);
  // (MASTER-GREEN 23 Nov: the cars' rows - each break must go red)
  if (P.vehicles.length) {
    const car = P.vehicles[0];
    red('a car file gone from vehicles.json', () => poolRows({ index: P.index, files: P.files, vehicles: P.vehicles.slice(1) }).bad);
    red('a car listed in the pool too', () => { const o = JSON.parse(P.index); o.planes.push({ file: car, name: 'x' }); return poolRows({ index: JSON.stringify(o), files: P.files, vehicles: P.vehicles }).bad; });
    red('a vehicles row naming no file', () => poolRows({ index: P.index, files: P.files, vehicles: P.vehicles.concat(['no_such_car.json']) }).bad);
    red('a car that is not a build', () => poolRows({ index: P.index, files: Object.assign({}, P.files, { [car]: '{"what":"x"}' }), vehicles: P.vehicles }).bad);
  }
  red('a plaque', () => { const o = JSON.parse(P.files[first]); o.plaque = { ok: true }; return poolRows({ index: P.index, files: Object.assign({}, P.files, { [first]: JSON.stringify(o) }) }).bad; });
  red('not a build', () => poolRows({ index: P.index, files: Object.assign({}, P.files, { [first]: '{"what":"x"}' }) }).bad);
  red('a path in the index', () => { const o = JSON.parse(P.index); o.planes[0].file = '../' + o.planes[0].file; return poolRows({ index: JSON.stringify(o), files: P.files }).bad; });
  // (PC6-LIVERIES: the opener passes the card's liveries now - the break plants the plaque into that call)
  red('the candidate opened with its plaque', () => sourceRows(Object.assign({}, S, { garage: S.garage.replace("loadSpec(g.spec, '', null, null, null, lvOf(g), g.ref)", 'loadSpec(g.spec, c.name, g.plaque, g.log, null, lvOf(g), g.ref)') })));
  // REF-WIZARD: a drafting card's reference rides the load (the garage dropped it before)
  // (re-pinned REDS 6 Dec: LOAD-WAIT 76b1fd236 wraps the load in w.go(() => ...), so the call now ends 'g.ref)); })' - the one site)
  red('the candidate opened without its reference', () => sourceRows(Object.assign({}, S, { garage: S.garage.replace("w.go(() => loadSpec(g.spec, '', null, null, null, lvOf(g), g.ref)); })", "w.go(() => loadSpec(g.spec, '', null, null, null, lvOf(g))); })") })));
  red("a career's row keeps the note", () => sourceRows(Object.assign({}, S, { garage: S.garage.replace("note: dev ? c.note : ''", 'note: c.note') })));
  red('a tooltip reads the file', () => sourceRows(Object.assign({}, S, { np: S.np + '\nb.title = c.file;' })));
  red('the chooser lists the pool again', () => sourceRows(Object.assign({}, S, { np: S.np + '\ng.candidates().then(l => l.forEach(c => g.openCandidate(c)));' })));
  red('a map row without its picture', () => sourceRows(Object.assign({}, S, { map: S.map.replace("planeIc('design:' + L.design, ", "planeIc('', ") })));
  red('the Fleet pool group gone', () => sourceRows(Object.assign({}, S, { fleet: S.fleet.replace("'Candidates: built here, not yet certified'", "''") })));
  red('the index fetched from no file (PICADDR: neither the plain nor the addressed read)', () => sourceRows(Object.assign({}, S, { garage: S.garage.split("CAND_DIR + 'index.json'").join("CAND_DIR + 'x.json'") })));
  red('the core names the pool', () => sourceRows(Object.assign({}, S, { core: S.core + "\nconst X = 'builds/candidates/a.json';" })));
  // (CANON-CLEAN 13 Nov: review/ may hold no plane - the breaks then run on a stand-in, so they are never inert)
  const RS = Object.keys(R.files).length ? R : { files: { 'stand_in.json': P.files[first] }, md: R.md + '\n| stand_in.json | a stand-in |\n' };
  red('a review plane offered', () => { const o = JSON.parse(P.index); o.planes.push({ file: Object.keys(RS.files)[0], name: 'x' }); return reviewRows(RS, JSON.stringify(o)); });
  red('a review plane with no REVIEW.md row', () => reviewRows({ files: RS.files, md: '' }, P.index));
  red('a pool tile without its picture', () => sourceRows(Object.assign({}, S, { fleet: S.fleet.replace("thumb: key", 'thumb: null') })));   // PLANE-LIST: no stock shelf, its break retired
  red('the export all button back while parked (WS-551)', () => sourceRows(Object.assign({}, S, { body: S.body.replace('<!-- EXPORT ALL: PARKED', '<button id="gExportAll">export all</button><!-- EXPORT ALL: PARKED') })));
}

for (const b of bad) console.log('  FAIL ' + b);
console.log('GATE CANDIDATES: ' + (bad.length ? 'FAIL' : 'PASS'));
process.exit(bad.length ? 1 : 0);
