#!/usr/bin/env node
// _names_check.js - GATE NAMES (G3240-G3249 NAMES, 2026-10-22; GAME-PLAN-2026-10-15 §R and §13). The user, 15 Oct:
// "Everything should have a fictional name, I don't want to get in hot waters with some Indian community thing."
//   node tools/_names_check.js [--selftest]      -> "GATE NAMES: PASS|FAIL"
//
// Holds that no REAL name listed below is SHOWN, read four ways:
//   1 THE SOURCE'S TEXT: every string literal (comments are skipped: they are never shown) of src/core/*.js and
//     src/viewer/**/*.js, the JSON the page shows from (shots_pack.json, the voice script's lines, world_packs' island
//     names), and every string of the island record (tools/fixtures/island_jolene.json: the runways, sites, roads,
//     junctions - what the scenery editor and the composed world show);
//   2 THE BUILT PAGE: the string literals of index.html's inline scripts and of the chunks written beside it
//     (career_core.<h8>.js, route_draw.<h8>.js, handbook.<h8>.js), and index.html's markup text outside them;
//   3 THE TEXT TABLES, evaluated (tools/flight_core.js): GAME_NAMES (src/core/01_names.js, THE ONE TABLE), the contract
//     fields and every CONTRACT_TEXT line, the plot words (BASE_OFFERS), the beacons (NAV_FIXES), the story's beats and
//     Tim's lines, the pilots' text; the loading screen's cards (BOOT_CARDS over the table, as the BOOT block runs
//     them); the map (MAP_PACK: the aerodromes, the places, the labels, the credit);
//   4 THE USER'S OWN SAVE: a record still carrying an old name (the user's localStorage copy of the scenery: the
//     fixture is never re-revved over it) shows the table's - every field the table names, through
//     PREMISES_GEN.runwayAerodrome and contractFieldsOf.
//   5 THE SCREENS SAY NAMES, NEVER IDS (WS-232), and 7 the places the 16 Dec audit found (the autopilot's lines, the car's,
//     the loading screen, the hangar refusals, the empty stand, every "CONTRACT_FIELDS' name, else the id");
//   6 EVERY RUNWAY HAS A PROPER NAME (the user, 16 Dec: "Ensure all runways have proper names."): each runway of the island
//     record is in the table, the contract fields and the map under one name, and no name is an id, the editor's
//     "strip N" or another runway's.
//   8 WHAT THE RADIO SPEAKS: no line a pool or the program can play carries an old name; a line held off the air
//     (radio_talk.js HELD) is never chosen, and its row goes once it is recorded again.
// A HOLD is a real name that cannot be fixed from text (a painted sign's picture, a recorded voice line): each is named
// below with its owner, printed every run, and a hold that no longer matches anything FAILS (the list stays honest).
// `--selftest`: doctored inputs (a brief, the table, the record, a card, the page, a stale hold, the override undone,
// a comment that must stay green), each must go red except the comment.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');

// ---- THE REAL NAMES held out (the user's table, then the G3240 audit's finds) -----------------------------------------
const REAL = [
  ['Annette', 'the island (Jolene)'], ['Metlakatla', 'the town (Cedar Harbour)'], ['Tamgas', 'the hill and the summit (Ridgeback, Mount Ardent)'],
  ['Jumbo', 'the mine (Copperhead Mine)'],
  ['Alaska', 'a real state (the island is Jolene)'], ['Tongass', 'a real forest / borough'], ['Ketchikan', 'a real town'], ['Tsimshian', 'a real people'],
  ['Walden', 'a real point on the island'], ['Duncan', 'a real person (William Duncan)'], ['Richard Johnson', 'a real person'],
  ['Alaska Commercial', 'a real company'], ["Al's American", 'a real cafe'], ['United States Postal Service', 'a real organisation'],
  ['Shadow Mountain', 'a real business'], ['Southeast Winds', 'a real business'], ['MIC', 'the real community\'s initials'],
  ['Indian Community', 'the real community'], ['Ceremonial Grounds', 'the real community\'s grounds'],
];
const RE = REAL.map(([w]) => [w, new RegExp('(^|[^A-Za-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])')]);
const realIn = s => { const out = []; for (const [w, r] of RE) if (r.test(s)) out.push(w); return out; };

// ---- THE HOLDS: shown, real, and not fixable from text - the owner re-makes the asset ----------------------------------
const HOLDS = [
  { file: /^src\/viewer\/sign_tex\.js$/, text: 'Tongass Marine Supply', owner: 'A0 / the user',
    why: 'a PAINTED sign (assets/billboards, the user\'s own picture; sign_tex.js is sign_prep.js\'s output): the board shows the words - repaint it (proposed: Harbour Marine Supply) and re-run tools/sign_prep.js' },
  { file: /^media\/audio\/voice\/radio_script\.[0-9a-f]{8}\.json$/, text: 'After this rain, Tamgas Hill strip will be soft', owner: 'A0',
    why: 'a RECORDED voice line (wx.softStrip.1): the mp3 says the old name. Not on the air since 16 Dec (radio_talk.js HELD, row 8); to record again as "Fishing Village Strip" (tools/audio/voice_render.py, local)' },
];

// ---- a JS source's string literals (comments skipped); a template's text parts; the regex literals read past --------
function strings(src) {
  const out = []; let i = 0, line = 1, prev = '';
  const n = src.length;
  const regexOk = () => prev === '' || /[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || /^(return|typeof|case|in|of|delete|void|throw|new|else|do|yield|await)$/.test(prev);
  function readStr(q) { let s = ''; const st = line; i++; while (i < n) { const c = src[i]; if (c === '\\') { if (src[i + 1] === '\n') line++; else s += src[i + 1]; i += 2; continue; } if (c === q) { i++; break; } if (c === '\n') { line++; break; } s += c; i++; } return { s, line: st }; }
  function readTpl() {
    let s = '', st = line; i++;
    while (i < n) {
      const c = src[i];
      if (c === '\\') { s += src[i + 1]; i += 2; continue; }
      if (c === '`') { i++; break; }
      if (c === '$' && src[i + 1] === '{') { out.push({ s, line: st }); s = ''; i += 2; let depth = 1; scan(() => { if (src[i] === '{') depth++; else if (src[i] === '}') { depth--; if (depth === 0) { i++; return true; } } return false; }); st = line; continue; }
      if (c === '\n') line++;
      s += c; i++;
    }
    out.push({ s, line: st });
  }
  function scan(stop) {
    while (i < n) {
      if (stop && stop()) return;
      const c = src[i], d = src[i + 1];
      if (c === '\n') { line++; i++; continue; }
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
      if (c === '"' || c === "'") { out.push(readStr(c)); prev = 'a'; continue; }
      if (c === '`') { readTpl(); prev = 'a'; continue; }
      if (c === '/' && regexOk()) { i++; let cls = false; while (i < n) { const e = src[i]; if (e === '\\') { i += 2; continue; } if (e === '[') cls = true; else if (e === ']') cls = false; else if (e === '/' && !cls) { i++; break; } else if (e === '\n') break; i++; } while (/[a-z]/i.test(src[i] || '')) i++; prev = 'a'; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (/[\w$]/.test(c)) { let w = ''; while (i < n && /[\w$]/.test(src[i])) { w += src[i]; i++; } prev = w; continue; }
      prev = c; i++;
    }
  }
  scan(null);
  return out;
}
// every string of a JSON value (keys too), with the path that holds it
function jsonStrings(o, pth, out) {
  out = out || [];
  if (typeof o === 'string') out.push({ s: o, line: pth });
  else if (Array.isArray(o)) o.forEach((v, k) => jsonStrings(v, pth + '[' + k + ']', out));
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) { out.push({ s: k, line: pth + '.' + k + ' (key)' }); jsonStrings(o[k], pth + '.' + k, out); }
  return out;
}
// the strings of a value that the game evaluates (a table): every string, deep, with its path
const tableStrings = (o, name) => jsonStrings(JSON.parse(JSON.stringify(o === undefined ? null : o)), name);

// ---- THE INPUTS (a map path -> text, so the selftest doctors exactly one) --------------------------------------------
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const walk = (d, re) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), re) : re.test(e.name) ? [path.join(d, e.name)] : []);
function inputs() {
  const F = {};
  const add = p => { F[rel(p)] = fs.readFileSync(p, 'utf8'); };
  for (const p of walk(path.join(ROOT, 'src', 'core'), /\.js$/)) add(p);
  for (const p of walk(path.join(ROOT, 'src', 'viewer'), /\.js$/)) add(p);
  add(path.join(ROOT, 'src', 'viewer', 'shots_pack.json'));
  add(path.join(ROOT, 'src', 'core', 'world_packs.json'));
  add(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'));
  const vc = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'audio', 'voice_catalogue.json'), 'utf8'));
  const scriptFile = vc && vc.script && vc.script.file;
  if (scriptFile && fs.existsSync(path.join(ROOT, scriptFile))) add(path.join(ROOT, scriptFile));
  add(path.join(ROOT, 'index.html'));
  for (const f of fs.readdirSync(ROOT)) if (/^(career_core|route_draw|handbook)\.[0-9a-f]{8}\.js$/.test(f)) F['@built/' + f] = fs.readFileSync(path.join(ROOT, f), 'utf8');
  return F;
}

// ---- THE CHECK -------------------------------------------------------------------------------------------------------
function check(F, opt) {
  opt = opt || {};
  const hits = [], held = HOLDS.map(() => 0);
  const say = (where, s) => {
    const w = realIn(s); if (!w.length) return;
    const h = HOLDS.findIndex(H => H.file.test(where.split(':')[0]) && s.indexOf(H.text) >= 0);
    if (h >= 0) { held[h]++; return; }
    hits.push(where + ': ' + w.join(', ') + ' in "' + s.replace(/\s+/g, ' ').slice(0, 140) + '"');
  };
  // 1 + 2: the source's and the built page's text
  for (const f of Object.keys(F)) {
    const t = F[f];
    if (/\.js$/.test(f)) { for (const x of strings(t)) say(f + ':' + x.line, x.s); continue; }
    if (f === 'index.html') {
      const re = /<script([^>]*)>([\s\S]*?)<\/script>/g; let m, k = 0;
      while ((m = re.exec(t))) { k++; if (!/\bsrc=/.test(m[1])) for (const x of strings(m[2])) say('index.html script ' + k + ':' + x.line, x.s); }
      const markup = t.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, '\n');
      for (const l of markup.split('\n')) if (l.trim()) say('index.html markup', l.trim());
      continue;
    }
    if (/\.json$/.test(f)) {
      let J; try { J = JSON.parse(t); } catch (e) { hits.push(f + ': not JSON (' + e.message + ')'); continue; }
      // world_packs.json: the islands' names are shown (the GRAPHICS menu's world row); its data credit is not
      // (CREDITS.md carries the source honestly: a real place's DATA is credited, never shown as the island's name)
      if (/world_packs\.json$/.test(f)) { for (const I of (J.islands || [])) say(f + ':' + I.id + '.name', String(I.name)); continue; }
      for (const x of jsonStrings(J, '')) say(f + ':' + x.line, x.s);
    }
  }
  // 3: the text tables, evaluated
  const C = opt.core || require('./flight_core.js');
  const T = [['GAME_NAMES', C.GAME_NAMES], ['CONTRACT_FIELDS', C.CONTRACT_FIELDS], ['CONTRACT_TEXT', C.CONTRACT_TEXT], ['BASE_OFFERS', C.BASE_OFFERS],
             ['NAV_FIXES', C.NAV_FIXES], ['STORY_BEATS', C.STORY_BEATS], ['STORY_TIM', C.STORY_TIM], ['STORY_LADDER', C.STORY_LADDER],
             ['STORY_NO_CABIN', C.STORY_NO_CABIN], ['PILOTS_TEXT', C.PILOTS_TEXT], ['PILOTS_ROSTER', C.PILOTS_ROSTER]];
  let tables = 0;
  for (const [nm, v] of T) { if (v === undefined) { hits.push('the table ' + nm + ' is not exported by tools/flight_core.js'); continue; } tables++; for (const x of tableStrings(v, nm)) say('table ' + x.line, x.s); }
  if (C.STORY_BEATS && typeof C.storyTimLines === 'function') for (const B of C.STORY_BEATS) for (const l of C.storyTimLines(B.id)) say('table storyTimLines(' + B.id + ')', String(l));
  // the loading screen's cards, as the BOOT block runs them: the names table, then the cards
  const box = { window: {} }; box.window = box; vm.createContext(box);
  vm.runInContext(F['src/core/01_names.js'], box, { filename: '01_names.js' });
  vm.runInContext(F['src/viewer/boot_cards.js'], box, { filename: 'boot_cards.js' });
  const cards = box.BOOT_CARDS || (box.window && box.window.BOOT_CARDS);
  if (!Array.isArray(cards) || !cards.length) hits.push('the boot cards did not evaluate to a list');
  else for (const x of tableStrings(cards, 'BOOT_CARDS')) say('table ' + x.line, x.s);
  // the map, as the MAP screen reads it
  const mbox = { window: {} }; vm.createContext(mbox);
  vm.runInContext(F['src/viewer/map_pack.js'], mbox, { filename: 'map_pack.js' });
  if (!mbox.window.MAP_PACK || !Array.isArray(mbox.window.MAP_PACK.aerodromes)) hits.push('map_pack.js did not evaluate to a MAP_PACK');
  else for (const x of tableStrings(mbox.window.MAP_PACK, 'MAP_PACK')) say('table ' + x.line, x.s);
  // 4: THE USER'S OWN SAVE - every field the table names, recorded under its OLD name, shows the table's
  const PG = C.PREMISES_GEN, rec = JSON.parse(F['tools/fixtures/island_jolene.json']);
  const Fr = { toWorld: (x, z) => [x, z], toLocal: (x, z) => [x, z], yaw: 0 };
  const OLD = { w3: 'Tamgas Hill Strip', SEA: 'Annette Dock', mk_sea: 'Metlakatla Seaplane Base', mn_strip: 'Jumbo Mine Street' };
  let saved = 0;
  for (const id of Object.keys(C.GAME_NAMES.fields)) {
    const r0 = (rec.layers.runways || []).find(q => q.id === id);
    if (!r0) { hits.push('the table names a field the island record lacks: ' + id); continue; }
    const r = Object.assign({}, PG.RUNWAY_DEF, r0, { name: OLD[id] || 'Jumbo ' + id });
    const a = (opt.runwayAerodrome || PG.runwayAerodrome)(r, Fr, 0, [], null);
    const row = C.contractFieldsOf([Object.assign({}, r, { kind: a.kind })])[id];
    if (a.name !== C.GAME_NAMES.fields[id] || !row || row.name !== C.GAME_NAMES.fields[id]) hits.push('a saved record naming ' + id + ' "' + r.name + '" shows "' + a.name + '" / "' + (row && row.name) + '", not the table\'s "' + C.GAME_NAMES.fields[id] + '"');
    else saved++;
  }
  // the record's own names for the fields the table names agree with it (an editor and the world say the same)
  for (const id of Object.keys(C.GAME_NAMES.fields)) { const r0 = (rec.layers.runways || []).find(q => q.id === id); if (r0 && r0.name !== C.GAME_NAMES.fields[id]) hits.push('the island record names ' + id + ' "' + r0.name + '", the table "' + C.GAME_NAMES.fields[id] + '"'); }
  // 5: WS-232 (the user 6 Dec: "none should remain unnamed"; A0 + * World): THE SCREENS SAY NAMES, NEVER IDS. The text
  // builders the user reads a field or a hangar in, evaluated over a save that holds an aeroplane in each kind of place
  // (in a hangar, a second hangar, tied down, away, on a route) and refused in each way: no field id (w3, HOME, mn_strip
  // ...) and no hangar plot id (HOME.2) in what they print. The page's own builders, read in their source: each goes
  // through placeWord / the hangar's words, none prints the ids it holds
  let shown = 0;
  {
    const ids = (rec.layers.runways || []).map(r => r.id).filter(Boolean).sort((a, b) => b.length - a.length);
    const idRe = new RegExp('(^|[^\\w.])(' + ids.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(\\.\\d+)?(?![\\w])');
    const see = (where, s) => { shown++; const m = idRe.exec(String(s)); if (m) hits.push('5 ' + where + ' prints the id "' + m[2] + (m[3] || '') + '": "' + s + '"'); };
    if (typeof C.placeWord !== 'function' || typeof C.playerHangarWord !== 'function') hits.push('5 placeWord / playerHangarWord are not exported by tools/flight_core.js');
    else {
      for (const id of ids) see('placeWord(' + id + ')', C.placeWord(id));
      const d = C.playerDefault();
      d.sheds.HOME = Object.assign({}, d.sheds.HOME || {}, { base: 'HOME', shell: (d.sheds.HOME && d.sheds.HOME.shell) || 'works', locked: false });
      d.sheds['HOME.2'] = Object.assign({}, d.sheds.HOME, { shell: 'club', name: undefined });
      d.sheds.w3 = Object.assign({}, d.sheds.HOME, { base: 'w3', shell: 'club', name: undefined });
      d.fleet = { In: { hangar: 'HOME', aero: 'HOME' }, In2: { hangar: 'HOME.2', aero: 'HOME' }, Out: { hangar: null, aero: 'w3', kind: 'outside', slot: 0 },
        Away: { hangar: null, aero: 'w14' }, Route: { kind: 'route', aero: 'w1', a: 'w1', b: 'w3' } };
      for (const n of Object.keys(d.fleet)) see('playerPlace(' + n + ')', C.playerPlace(d, n).text);
      for (const h of ['HOME', 'HOME.2', 'w3']) { see('playerHangarWord(' + h + ')', C.playerHangarWord(d, h)); const V = C.playerStoreView(d, h); if (V) see('playerStoreView(' + h + ').words', V.words); }
      // two hangars of one kind at one field read apart ("INSIDE the medium hangar at Jolene AFB 13/31 is full" said which?)
      shown++; if (C.playerHangarWord(d, 'HOME') === C.playerHangarWord(d, 'HOME.2')) hits.push('5 HOME and HOME.2 read the same: "' + C.playerHangarWord(d, 'HOME') + '"');
      for (const b of Object.values(C.flightBasesOf(d))) see('flightBasesOf ' + b.id + '.name', b.name);
      const B3 = C.flightBasesOf(d).w3; if (!B3 || B3.name !== C.GAME_NAMES.fields.w3) hits.push('5 the base picker names w3 "' + (B3 && B3.name) + '", the table "' + C.GAME_NAMES.fields.w3 + '"');
      // the refusals a player reads: away, on a route, a full / unknown place
      const why = r => (r && r.why) || '';
      see('playerMove(Away) refusal', why(C.playerMove(d, 'Away', { kind: 'outside' })));
      see('playerMove(Route) refusal', why(C.playerMove(d, 'Route', { kind: 'outside' })));
      see('playerMove(In -> HOME.2 at w3) refusal', why(C.playerMove(d, 'Out', { kind: 'inside', hangar: 'HOME.2' })));
    }
    // the page's builders (DOM text), in their source: the ids they held are no longer what they print
    const src = f => F[f] != null ? F[f] : (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '');
    const SRC5 = [
      ['src/viewer/garage.js', /\(f\.from \|\| '\?'\) \+ ' → '/, /const leg = pw\(f\.from\)/, 'the logbook row prints its ids ("HOME → w14")'],
      ['src/viewer/storage_ui.js', /' · ' \+ V\.hangar \+ \(V\.aero/, /V\.words/, 'the storage header prints its ids ("HOME.2 at HOME")'],
      ['src/viewer/storage_ui.js', /'the hangar'\) \+ ' at ' \+ t\.base\); o\.value/, /t\.words \|\|/, 'the send-to list prints the base id ("the hangar at w3")'],
      ['src/viewer/map_menu.js', /'in the ' \+ w\.hangar \+ ' hangar'/, /w\.hw \|\|/, 'the map\'s fleet line prints the hangar id ("in the HOME hangar")'],
      ['src/viewer/fleet_screen.js', /esc\(r\.place && r\.place\.aero\)/, /placeWord\(r\.place\.aero\)/, 'the Load button\'s title prints the field id ("at w3")'],
      ['src/viewer/app.js', /\(h !== b\.id \? ' \(' \+ h \+ '\)'/, /hangarNth\(b, h\)/, 'the base picker prints a hangar\'s plot id ("(HOME.2)")'],
      ['src/viewer/start_chooser.js', /r \? r\.label \|\| r\.start :/, /liveLabel\(r\.start, r\.label\)/, 'the start pill prints a stored label or the start id ("field:w3")'],
      ['src/vehicle/vehicle_drive.js', /r\.name \|\| r\.road \|\| r\.id/, /'the junction'/, 'the drive line prints road ids ("the junction (r39 / rwy:w3)")'],
    ];
    for (const [f, bad, good, what] of SRC5) { const t = src(f); shown++; if (!t) hits.push('5 ' + f + ' is missing'); else if (bad.test(t) || !good.test(t)) hits.push('5 ' + f + ': ' + what); }
  }
  // 6: EVERY RUNWAY HAS A PROPER NAME (the user, 16 Dec: "Ensure all runways have proper names."). The record is the list:
  // a strip added in the editor ("strip 33") goes red here until the user has named it and the table carries it
  let runways = 0;
  {
    const N = C.GAME_NAMES.fields, ids = new Set((rec.layers.runways || []).map(r => r.id)), seen = new Map();
    const plain = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
    const MA = new Map(((mbox.window.MAP_PACK && mbox.window.MAP_PACK.aerodromes) || []).map(a => [a.id, a.name]));
    for (const r of (rec.layers.runways || [])) {
      runways++;
      const n = Object.prototype.hasOwnProperty.call(N, r.id) ? N[r.id] : null;
      if (typeof n !== 'string' || !n.trim()) { hits.push('6 the runway ' + r.id + ' ("' + r.name + '" in the record) has no name in the table (01_names.js fields)'); continue; }
      if (ids.has(n.trim()) || /^w\d+$/i.test(n.trim()) || /^[a-z]{1,3}_[a-z_]+$/.test(n.trim())) hits.push('6 the runway ' + r.id + ' is named by an id: "' + n + '"');
      if (/^(new |the )?(strip|runway|rwy|airstrip|field|untitled|unnamed)\b[\s#-]*\d*$/i.test(n.trim())) hits.push('6 the runway ' + r.id + ' carries the editor\'s number, not a name: "' + n + '"');
      const k = plain(n); if (seen.has(k)) hits.push('6 the runways ' + seen.get(k) + ' and ' + r.id + ' have one name: "' + n + '"'); else seen.set(k, r.id);
      const cf = C.CONTRACT_FIELDS[r.id];
      if (!cf || cf.name !== n) hits.push('6 the contract fields name ' + r.id + ' "' + (cf && cf.name) + '", the table "' + n + '"');
      if (MA.size && MA.get(r.id) !== n) hits.push('6 the map names ' + r.id + ' "' + MA.get(r.id) + '", the table "' + n + '"');
    }
  }
  // 7: THE PLACES THE 16 DEC AUDIT FOUND. Evaluated where the core builds the text; read in the source where the page does
  {
    const ids = (rec.layers.runways || []).map(r => r.id).filter(Boolean).sort((a, b) => b.length - a.length);
    const idRe = new RegExp('(^|[^\\w.])(' + ids.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(\\.\\d+)?(?![\\w])');
    const see = (where, fn) => { shown++; let s; try { s = String(fn()); } catch (e) { hits.push('7 ' + where + ' threw: ' + e.message); return; }
      if (!s || s === 'undefined') { hits.push('7 ' + where + ' says nothing (the row reads no text)'); return; }
      const m = idRe.exec(s); if (m) hits.push('7 ' + where + ' prints the id "' + m[2] + (m[3] || '') + '": "' + s.slice(0, 140) + '"'); };
    const sheds = () => { const d = C.playerDefault(), S = Object.assign({}, d.sheds.HOME || {}, { base: 'HOME', shell: 'club', locked: false, name: undefined });
      d.sheds.HOME = Object.assign({}, S); d.sheds['HOME.2'] = Object.assign({}, S); d.sheds.w3 = Object.assign({}, S, { base: 'w3' }); d.here = 'HOME';
      d.fleet = { In2: { hangar: 'HOME.2', aero: 'HOME' } }; return d; };
    see('flightToRecord (a destination this world lacks)', () => C.flightToRecord({ aerodromes: [] }, 'wheels', 'w3', null).why);
    see('playerAcquire (no such plot)', () => C.playerAcquire(sheds(), 'w3', 'w3.9', 'field').why);
    see('playerAcquire (a shell the plot does not take)', () => { const d = sheds(); delete d.sheds.w3; return C.playerAcquire(d, 'w3', 'w3', 'works').why; });
    see('playerRelease (not empty)', () => C.playerRelease(sheds(), 'HOME.2').why);
    see('playerUpgrade (a shell the plot does not take)', () => C.playerUpgrade(sheds(), 'w3', { shell: 'works' }, {}).why);
    see('playerGoTo (locked)', () => { const d = sheds(); d.sheds['HOME.2'].locked = true; return C.playerGoTo(d, 'HOME.2').why; });
    see('playerOffers (no world): the names', () => C.playerOffers(sheds(), null).map(o => o.name).join(' | '));
    see('storyGrantCabin (no plot there)', () => C.storyGrantCabin(sheds(), 'w2', 'w2'));
    // a field the contract fields lack (a strip new in the record) is still said by its name
    const job = { title: '', stages: [{ subs: [{ do: 'carry', from: 'w3', to: 'mn_strip', load: { kg: 10, pax: 0 } }] }] };
    see('contractVars (a field out of CONTRACT_FIELDS)', () => { const v = C.contractVars(job, {}); return v.from + ' to ' + v.to; });
    see('contractCritWords (a field out of CONTRACT_FIELDS)', () => C.contractCritWords({ k: 'landAt', op: '==', v: 'w3' }, {}));
    // THE HILL AND ITS STRIP (the user's two names): a line that lands you there says the strip's, the hill is what a thing
    // is ON or OVER ("a climber fell on Ridgeback", "fly our photographer over Ridgeback")
    const hill = C.GAME_NAMES.hill, hillOn = new RegExp('(?:^|\\s)(?:on|over) ' + hill + '\\b', 'g');
    for (const x of tableStrings(C.CONTRACT_TEXT, 'CONTRACT_TEXT').concat(tableStrings(C.BASE_OFFERS, 'BASE_OFFERS'))) { if (x.s.indexOf(hill) < 0) continue; shown++;
      if (x.s.replace(hillOn, '').indexOf(hill) >= 0) hits.push('7 ' + x.line + ' sends you to land at the hill, not its strip ("' + C.GAME_NAMES.fields.w3 + '"): "' + x.s + '"'); }
    const src = f => F[f] != null ? F[f] : (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '');
    const SRC7 = [
      ['src/core/43_pilot.js', /declared at ' \+ \(to\.id/, /declared at ' \+ \(to\.name/, 'the autopilot\'s circuit line prints the field id ("declared at w3")'],
      ['src/core/43_pilot.js', /stand \(' \+ ap\.arrive\.plotId/, /'its own stand'/, 'the autopilot\'s taxi-in line prints the plot id ("its own stand (HOME.2)")'],
      ['src/core/72_accept.js', /(stop at '\) \+ id|\(last\.from \|\| '\?'\))/, /stop at '\) \+ placeWord\(id\)/, 'the acceptance row prints ids ("a landing and stop at w3")'],
      ['src/core/76_pilots.js', /already at ' \+ home\)/, /already at ' \+ placeWord\(home\)/, 'the pilot\'s boat home refusal prints the id ("already at HOME")'],
      ['src/vehicle/vehicle_drive.js', /' \+ (D\.)?to(\)| \+ ')|then ' \+ to\b|, to \+ '/, /'at ' \+ placeName\(D\.to\)/, 'the car\'s line prints the place id ("at HOME")'],
      ['src/viewer/drive_mode.js', /G\.places\[id\]\.name\) \|\| id;/, /fieldName\(id\) : id\)/, 'the car\'s place falls back to the id'],
      ['src/viewer/app.js', /\(lab \? ': ' \+ lab : ''\)/, /\^strip \(\[\\w\.\]\+\)\.\*\$\/, \(m, id\) => placeWord/, 'the loading screen prints the strip\'s id ("laying out the world: strip w11")'],
      ['src/viewer/app.js', /(shed\.name : P\.hangar\)|g\.name : String\(d\.here\))/, /shed\.name : playerHangarWord\(d, P\.hangar/, 'the empty stand prints a hangar id ("in HOME.2")'],
    ];
    for (const [f, bad, good, what] of SRC7) { const t = src(f); shown++; if (!t) hits.push('7 ' + f + ' is missing'); else if (bad.test(t) || !good.test(t)) hits.push('7 ' + f + ': ' + what); }
    // the loading line, run as the page runs it on every label a strip's step gives: the name, and no builder's word behind it
    { const m = /String\(lab\)\.replace\((\/\^strip .*?\/), \(m, id\) => placeWord\(id, world\)\)/.exec(src('src/viewer/app.js')), re = m && vm.runInNewContext(m[1]), want = C.GAME_NAMES.fields.w3;
      for (const tail of ['', ' (coarse)', ': its geometry']) { shown++; const s = re ? ('strip w3' + tail).replace(re, (q, id) => C.placeWord(id, null)) : '(not read)'; if (s !== want) hits.push('7 the loading screen says "' + s + '" for a strip\'s step, not "' + want + '"'); } }
    // an id written straight into a line ("the story starts at HOME"), in every text of the source
    const idIn = new RegExp('(?:^|\\s)(?:at|in|to|from|on|near|over|of) (' + ids.join('|') + ')(\\.\\d+)?(?![\\w:=])');
    const noGlslComments = s => s.replace(/(^|\s)\/\/[^\n]*/g, '$1').replace(/\/\*[\s\S]*?\*\//g, ' ');   // (a shader's text carries its own comments: never shown)
    shown++;
    for (const f of Object.keys(F)) if (/^src\/.*\.js$/.test(f)) for (const x of strings(F[f])) { const m = idIn.exec(noGlslComments(x.s)); if (m) hits.push('7 ' + f + ':' + x.line + ' writes the id "' + m[1] + (m[2] || '') + '" in its text: "' + x.s.replace(/\s+/g, ' ').slice(0, 140) + '"'); }
    // "the field's name, else its ID": no such fallback left anywhere in the core or the page (the table's name instead)
    const RAW = [/\b(?:CONTRACT_FIELDS|F)\[([\w.]+)\]\.name : \1\b/, /\.name\) \|\| id\b/];
    shown++;
    for (const f of Object.keys(F)) if (/^src\/.*\.js$/.test(f)) F[f].split('\n').forEach((l, i) => { for (const r of RAW) { const m = r.exec(l); if (m) hits.push('7 ' + f + ':' + (i + 1) + ': a field without a row is shown by its id (' + m[0] + ')'); } });
  }
  // 8: WHAT THE RADIO SPEAKS (the user: no real place's name is shown or spoken). Every take a pool or a segment names, less
  // those held off the air; then the station itself over rainy breaks: a held take is never chosen
  let spoken = 0;
  {
    const sf = Object.keys(F).find(f => /^media\/audio\/voice\/radio_script\.[0-9a-f]+\.json$/.test(f)), box8 = {};
    vm.createContext(box8); vm.runInContext(F['src/viewer/audio/radio_talk.js'], box8, { filename: 'radio_talk.js' });
    const RT = box8.RADIO_TALK, J = sf && JSON.parse(F[sf]), HELD = (RT && RT.HELD) || {};
    if (!J || !J.items || !J.pools || !J.segments) hits.push('8 the broadcast\'s script is not there to read');
    else {
      const keys = new Set(jsonStrings(J.pools, '').map(x => x.s).concat(jsonStrings(J.segments, '').map(x => x.s)).filter(k => J.items[k]));
      for (const k of keys) { if (HELD[k]) continue; spoken++; const w = realIn(J.items[k].text); if (w.length) hits.push('8 the radio speaks an old name (' + k + ': ' + w.join(', ') + '): "' + J.items[k].text + '"'); }
      if (spoken < 50) hits.push('8 only ' + spoken + ' takes read: the script\'s shape has changed');
      for (const k of Object.keys(HELD)) {
        if (!J.items[k]) hits.push('8 the held line ' + k + ' is not in the script: take it off radio_talk.js HELD');
        else if (!realIn(J.items[k].text).length) hits.push('8 the held line ' + k + ' names nothing old any more: take it off radio_talk.js HELD');
        if (realIn(HELD[k]).length) hits.push('8 the line to record again carries an old name: "' + HELD[k] + '"');
      }
      const wx = { windKt: 5, windDirT: 200, gust: 0, visM: 16000, layers: [{ cover: 1, baseM: 900 }], oatC: 10, dewC: 9, rh: 0.95, utc: 43200, local: 43200, storm: { I: 1, phase: 'passage', inS: 0, kNow: 1, windK: 1, veerDeg: 0 }, declared: [] };
      const c = { v: '', k: 0, n: 0, h: {} }, heard = new Set(); RT.setScript(J);
      for (let i = 0; i < 24; i++) for (const s of RT.breakScript(c, wx, [], { tuneIn: i % 2 === 0 })) for (const k of s.items) heard.add(k);
      for (const k of Object.keys(HELD)) if (heard.has(k)) hits.push('8 the station plays the held line ' + k);
      if (![...heard].some(k => /^wx\.softStrip\./.test(k))) hits.push('8 no soft-strip advice in 24 rainy breaks: the pool is empty');
    }
  }
  // a hold that matches nothing is stale: take it off the list
  HOLDS.forEach((H, k) => { if (!held[k]) hits.push('a stale hold (nothing shows "' + H.text + '" any more): remove it from HOLDS'); });
  return { hits, held, tables, saved, shown, runways, spoken, files: Object.keys(F).length };
}

// ---- RUN: the check, then (--selftest) the doctored inputs; ONE verdict line ------------------------------------------
const t0 = Date.now();
const F0 = inputs();
const R = check(F0);
console.log('GATE NAMES - ' + REAL.length + ' real names held out of ' + R.files + ' files (the source, the record, the built page), ' + R.tables + ' text tables + the cards + the map, ' + R.saved + ' fields read off an old save, ' + R.runways + ' runways named, ' + R.shown + ' texts read for ids, ' + R.spoken + ' radio takes');
HOLDS.forEach((H, k) => console.log('  HELD x' + R.held[k] + ' "' + H.text + '" (' + H.owner + '): ' + H.why));
for (const h of R.hits) console.log('  FAIL ' + h);
let bad = 0;
if (SELF) {
  console.log('SELFTEST (each break must go red; the kept case must stay green)');
  const C = require('./flight_core.js');
  const sub = (f, a, b) => { const G = Object.assign({}, F0); if (G[f].indexOf(a) < 0) throw new Error('selftest: "' + a + '" not in ' + f); G[f] = G[f].split(a).join(b); return G; };   // every occurrence (a sign's name rides in two tables)
  const CASES = [
    ['a brief names the real hill', () => check(sub('src/core/72_contract_data.js', "CT_('Show us the old field still flies: over to ' + GAME_NAMES.fields.w3 + ' and back.')", "CT_('Show us the old field still flies: over to Tamgas Hill and back.')"))],
    ['the table names the real town', () => check(sub('src/core/01_names.js', "town:     'Cedar Harbour',", "town:     'Metlakatla',"), { core: Object.assign({}, C, { GAME_NAMES: Object.assign({}, C.GAME_NAMES, { town: 'Metlakatla' }) }) })],
    ['the record\'s site back to a real organisation', () => check(sub('tools/fixtures/island_jolene.json', '"name": "Harbour Credit Union"', '"name": "Tongass Federal Credit Union"'))],
    ['a card names the real island', () => check(sub('src/viewer/boot_cards.js', "its names are the game's own.", "it is Annette Island."))],
    ['the built page carries a real name', () => check(sub('index.html', 'Fishing Village Strip', 'Tamgas Hill Strip'))],
    ['the map pack says the old dock', () => check(sub('src/viewer/map_pack.js', '"name":"Greywater Dock"', '"name":"Annette Dock"'))],
    ['the override undone (a saved record shows its old name)', () => check(F0, { runwayAerodrome: (r, Fr, e, fl, h) => Object.assign(C.PREMISES_GEN.runwayAerodrome(r, Fr, e, fl, h), { name: r.name }) })],
    ['a stale hold (the sign fixed, the hold left)', () => check(sub('src/viewer/sign_tex.js', 'Tongass Marine Supply', 'Harbour Marine Supply'))],
    ['5 the logbook prints its ids again (WS-232)', () => check(sub('src/viewer/garage.js', 'const leg = pw(f.from)', "const leg = (f.from || '?')"))],
    ['5 the storage header prints its ids again (WS-232)', () => check(sub('src/viewer/storage_ui.js', "' · ' + (V.words || V.hangar)", "' · ' + V.hangar + (V.aero !== V.hangar ? ' at ' + V.aero : '')"))],
  ];
  // 6 + 7 (the user, 16 Dec): the runway list and the places the audit found, each as live printed it
  const table = f => { const G = Object.assign({}, C, { GAME_NAMES: Object.assign({}, C.GAME_NAMES, { fields: Object.assign({}, C.GAME_NAMES.fields) }) }); f(G.GAME_NAMES.fields); return { core: G }; };
  const only = (n, r) => Object.assign({}, r, { hits: r.hits.filter(h => h.startsWith(n + ' ')) });   // (the row itself goes red, not a neighbour of it)
  const addStrip = G => { const J = JSON.parse(G['tools/fixtures/island_jolene.json']), w = J.layers.runways.find(r => r.id === 'w23'); J.layers.runways.push(Object.assign({}, w, { id: 'w99', name: 'strip 33' })); return Object.assign({}, G, { 'tools/fixtures/island_jolene.json': JSON.stringify(J) }); };
  CASES.push(
    ['6 a new strip of the editor, not named yet', () => only(6, check(addStrip(F0)))],
    ['6 a runway named by its id', () => only(6, check(F0, table(N => { N.w11 = 'w11'; })))],
    ['6 a runway carrying the editor\'s number', () => only(6, check(F0, table(N => { N.w11 = 'strip 20'; })))],
    ['6 two runways with one name', () => only(6, check(F0, table(N => { N.w11 = N.w12; })))],
    ['6 the map a name behind the table', () => only(6, check(sub('src/viewer/map_pack.js', '"name":"The Ridge"', '"name":"Ridge Strip"')))],
    ['7 the autopilot prints the field id', () => only(7, check(sub('src/core/43_pilot.js', "declared at ' + (to.name", "declared at ' + (to.id")))],
    ['7 the autopilot prints the plot id', () => only(7, check(sub('src/core/43_pilot.js', "'its own stand'", "'its own stand (' + ap.arrive.plotId + ')'")))],
    ['7 the loading screen prints the strip id', () => only(7, check(sub('src/viewer/app.js', "String(lab).replace(/^strip ([\\w.]+).*$/, (m, id) => placeWord(id, world))", "lab")))],
    ['7 the loading screen adds the builder\'s word ("Cove Land (coarse)")', () => only(7, check(sub('src/viewer/app.js', "/^strip ([\\w.]+).*$/", "/^strip ([\\w.]+)/")))],
    ['7 the empty stand prints the hangar id', () => only(7, check(sub('src/viewer/app.js', "shed.name : playerHangarWord(d, P.hangar, world))", "shed.name : P.hangar)")))],
    ['7 a fallback to the raw id', () => only(7, check(sub('src/core/75_career_wire.js', "CONTRACT_FIELDS[id].name : fieldName(id)", "CONTRACT_FIELDS[id].name : id")))],
    ['7 a job lands at the hill', () => only(7, check(F0, { core: Object.assign({}, C, { CONTRACT_TEXT: Object.assign({}, C.CONTRACT_TEXT, { 'ct.field.02.brief': { t: 'A crate waits at ' + C.GAME_NAMES.hill + '.' } }) }) }))],
    ['8 the old radio line back on the air', () => only(8, check(sub('src/viewer/audio/radio_talk.js', "|| HELD[k]) continue;", ") continue;")))],
    ['8 another line of the radio names the old town', () => { const f = Object.keys(F0).find(x => /radio_script\./.test(x)); return only(8, check(sub(f, 'The gravel strips will be mushy', 'The Metlakatla strips will be mushy'))); }],
    ['8 the line recorded again, its hold left', () => { const f = Object.keys(F0).find(x => /radio_script\./.test(x)); return only(8, check(sub(f, 'Tamgas Hill strip will be soft', 'Fishing Village Strip will be soft'))); }],
    ['7 a line of the story says HOME', () => only(7, check(sub('src/core/79_story.js', "the story starts at ' + fieldName('HOME') + '.'", "the story starts at HOME.'")))],
    ['7 the hangar refusal prints its id', () => only(7, check(F0, { core: Object.assign({}, C, { playerGoTo: (d, h) => ({ ok: false, why: h + ' is not yours yet' }) }) }))],
  );
  const GREEN = [['a real name in a COMMENT (never shown)', () => check(sub('src/core/01_names.js', '// the name a field shows:', '// (Metlakatla) the name a field shows:'))]];
  for (const [what, fn] of CASES) { let r; try { r = fn(); } catch (e) { r = { hits: [] }; console.log('  (threw: ' + e.message + ')'); } const red = r.hits.length > 0; if (!red) bad++; console.log('  ' + (red ? 'caught ' : 'MISSED ') + what + (red ? ' (' + r.hits[0].slice(0, 150) + ')' : '')); }
  for (const [what, fn] of GREEN) { let r; try { r = fn(); } catch (e) { r = { hits: ['threw ' + e.message] }; } const green = !r.hits.length; if (!green) bad++; console.log('  ' + (green ? 'green  ' : 'RED    ') + what + (green ? '' : ' (' + r.hits[0].slice(0, 150) + ')')); }
  console.log('  selftest: ' + (CASES.length + GREEN.length - bad) + ' of ' + (CASES.length + GREEN.length) + ' as they must be');
}
console.log('(' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
const FAILED = R.hits.length > 0 || bad > 0;
console.log('GATE NAMES: ' + (FAILED ? 'FAIL' : 'PASS'));
process.exit(FAILED ? 1 : 0);
