#!/usr/bin/env node
// _zones_check.js - GATE ZONES (WS-541, 23 Dec 2026). The user (via A0): "a flexible parking zone ... an area, round or
// square, with or without markings ... several possible types ... placeable with the editor, with a name. These places
// will be the base for the car"; "All reachable areas in the menus should have a parking spot, even if it's a small
// invisible circle. That's how we will define the locations, and the parking areas will give the location their names."
//   node tools/_zones_check.js [--selftest]      -> "GATE ZONES: PASS|FAIL"
//
// Holds, on the island record (tools/fixtures/island_jolene.json), through PREMISES_GEN's zone API (27_premises.js):
//   1 THE RECORD'S ZONES ARE WELL MADE: no zone issue (a known type and category, a hangar spawn naming a real hangar,
//     spots as points, one name per type), every zone named and in a menu group (the user, 23 Dec: "Categorize the car
//     possible locations because it becomes a lot"), no parking lot left as a legacy one (marks.kind 'parking' without a
//     zone: each lot says its type); THE HANGAR SPAWNS ARE THE GAME'S THREE HANGARS (the user, 23 Dec: "There should be
//     only 3 hangar spawn points for now"): one each for the club at HOME and 71_player_bases.js SANDBOX_HANGARS, no other;
//   2 EVERY MENU PLACE HAS ITS ZONE: each runway a plane_park (inside its box + 300 m, or 60 m from one of its stands), named as the menus name the field
//     (GAME_NAMES.fields, else the record's name); each land runway within the car's reach of a road (600 m, the car's
//     own rule, vehicle_island.js) a car_park within 400 m of its plane_park, under the same name; each of the car's
//     places (the town hall, drive_mode.js CAR_SITES, vehicle_island.js VI_CAR_PLACES) a car_park within 150 m; EVERY LAND
//     STRIP HAS A PARK AND A TAXI PATH (the user, 23 Dec: "Remote strips should have tiny patches of dirt as parking, but
//     all should have at least 1"): its record stand inside its plane_park and a taxiOut from it;
//   3 A ZONE COMPOSES NOTHING AND STALES NO COOK: the record with its zones taken out by hand (props.zone and the area's
//     name gone, a zone-only area dropped) composes the same v1 layers (expandAreas) and hashes the same for the cooks
//     (recordForCook) as the record itself; a zone renamed, or an invisible one moved, changes neither;
//   4 THE EDITOR HAS ITS TOOL: premises_ui.js offers 'parkzone' in the AREAS tab, two clicks, and inspects props.zone.
//   5 THE BUILT GAME SEES THEM (A0 23 Dec, * Garage's find): the island composed as the page composes it (island_node.js
//     islandWorld, the built core) hands out a record with its areas folded (expandAreas); zonesOf(world.premises.rec, type,
//     overlay) must give every zone of the record, type by type (O.areas, the key the car reads too), and the same answer again.
//   6 THE USER EDITS IT AND IT LANDS (ZONES-EDIT, the user via A0 24 Dec: "Ensure I can manually modify using the editor and land"):
//     the editor module headless places, names, moves, resizes a car park, adds / drags / types / deletes its spots, moves another
//     (its spot with it), deletes a third; the save (the town put back and an entry's keys reordered, as the page saves) is
//     shipped by tools/scenery_ship.js and verified; the shipped record's zones and
//     the car's places read every edit, nothing else ships, the cooks' hash is unchanged (editRoundTrip below).
// `--selftest`: doctored records, each must go red (an unknown type, a lost hangar, a duplicate name, a field without its
// zone, a car place without one, a legacy lot, a zone that composes, a cook hash that reads a zone, a spot of no known kind).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
require('./_core_math_global.js');   // (CORE_MATH before a core file required alone)
const PG = require(path.join(ROOT, 'src', 'core', '27_premises.js'));
const FIX = path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json');
const REC = JSON.parse(fs.readFileSync(FIX, 'utf8'));

// the menus' names for a field (01_names.js, evaluated alone: it is a table and one lookup)
const NM = (() => { const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'core', '01_names.js'), 'utf8') + '\n;this.fieldName = fieldName;', ctx); return ctx.fieldName; })();
// the car's places: the town hall, CAR_SITES (drive_mode.js), VI_CAR_PLACES (vehicle_island.js)
const DM_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8');
const TOWN_SITE = (DM_SRC.match(/const TOWN = \{[^}]*site: '([^']+)'/) || [])[1];
const CAR_SITES = JSON.parse(((DM_SRC.match(/const CAR_SITES = (\[[^\]]*\])/) || [])[1] || '[]').replace(/'/g, '"'));
const VI = require(path.join(ROOT, 'src', 'vehicle', 'vehicle_island.js'));
const UI_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'premises_ui.js'), 'utf8');
// the hangars a player holds: the club at HOME and SANDBOX_HANGARS' plots (71_player_bases.js)
const PB_SRC = fs.readFileSync(path.join(ROOT, 'src', 'core', '71_player_bases.js'), 'utf8');
const HELD = ['HOME'].concat(Array.from(((PB_SRC.match(/const SANDBOX_HANGARS = (\[.*\]);/) || [])[1] || '').matchAll(/\['[^']*', '([^']+)', '[^']*'\]/g)).map(m => m[1]));

const PLANE_R = 300, CAR_REACH = 600, CAR_BY_FIELD = 400, CAR_BY_PLACE = 150;
// STANDLESS (WS-541, A0 24 Dec): the strips that keep master's form - no stand, no taxiOut - by name, each with its reason. Their
// plane park stays a menu zone (named, in its group), undrawn: row 2 holds that much and no more for them
const STANDLESS = {
  w2: "02/20: the user's 'bumpy and derelict' strip that keeps its stones (20 + 22 Dec) - a stand off its 15.5 m graded box needed a STAND-PAD ramp graded onto it; its planes park at HOME's stand on the same field's levelled apron",
  xw_rough: "02/20's rough lane, beside it, the same ruling: its stand's lead-in is not level and may not be graded",
  w17: "Barely A Strip, a bowl by the user's own profile (~31 % over its first 48 m, ~34 % over its last 50 m): the skip's backtrack turn spot sat on the 40 % end, where the Cub cannot be seated (mains 1.9 m up, a 4.2 m/s fall, then a nose-over) - the stand comes back with * Pilot's BACK-GRADE (the backtrack's turn spot on standable ground, <= 15 % over 6 m), in its own run (A0 24 Dec: this pack ships without it)",
  w7: "the user's row of ten tyres (o147-o160), 4.4 m off the centreline of the 5 m strip, 129-163 m from end1: any route to the far hold passes 3.99 m from them, under any build's half-span + 3 m",
};
function roadDistOf(rec, x, z) {
  let b = Infinity;
  for (const r of rec.layers.roads || []) {
    if (!r || !Array.isArray(r.pts) || r.pts.length < 2) continue;
    const ln = PG.roadLine(r);
    for (let i = 0; i + 1 < ln.length; i++) b = Math.min(b, PG.distPtSeg(x, z, ln[i], ln[i + 1]));
  }
  return b;
}
// the record with its zones taken out BY HAND (not through recordForCook: the gate holds that helper to this)
function zonesOut(rec) {
  const r = JSON.parse(JSON.stringify(rec)), out = [];
  for (const a of r.layers.areas || []) {
    if (!a || !a.props || a.props.zone === undefined) { out.push(a); continue; }
    delete a.props.zone; delete a.name;
    if (Object.keys(a.props).length) out.push(a);
  }
  r.layers.areas = out;
  return r;
}
const v1 = rec => { const e = PG.expandAreas(PG.normalise(JSON.parse(JSON.stringify(rec)))); const o = {}; for (const k of Object.keys(e.layers)) if (k !== 'areas') o[k] = e.layers[k]; return JSON.stringify(o); };

function check(rec, opts) {
  const O = opts || {}, out = [], ok = (c, t) => { if (!c) out.push(t); };
  const N = PG.normalise(JSON.parse(JSON.stringify(rec)));
  const Z = PG.zonesOf(rec);
  // 1 well made
  for (const t of PG.zoneIssues(N)) out.push('1 ' + t);
  for (const z of Z) ok(!!z.name, '1 zone ' + z.id + ' (' + z.type + ') has no name: the menus would list it nameless');
  const perH = new Map(); for (const z of Z) if (z.type === 'hangar_spawn' && z.hangar) { if (perH.has(z.hangar)) out.push('1 hangar ' + z.hangar + ' has two spawns (' + perH.get(z.hangar) + ', ' + z.id + ')'); else perH.set(z.hangar, z.id); }
  for (const z of Z) ok(!z.legacy, '1 lot ' + z.id + ' is a parking lot without a zone (give it props.zone { type })');
  for (const z of Z) ok(!!z.cat, '1 zone ' + z.id + ' (' + z.type + ') is in no menu group (props.zone.cat: ' + PG.PARK_ZONE_CATS.join(', ') + ')');
  ok(HELD.length === 3, '1 the held hangars read ' + HELD.length + ' (want the club + SANDBOX_HANGARS: 3)');
  for (const h of HELD) ok(Z.some(z => z.type === 'hangar_spawn' && z.hangar === h), '1 the held hangar ' + h + ' has no spawn');
  for (const z of Z) if (z.type === 'hangar_spawn') ok(HELD.indexOf(z.hangar) >= 0, '1 spawn ' + z.id + ' is at ' + z.hangar + ', not one of the game\'s three hangars (' + HELD.join(', ') + ')');
  // 2 every menu place has its zone
  const near = (type, x, z, r) => Z.filter(q => q.type === type && Math.hypot(q.centre[0] - x, q.centre[1] - z) <= r);
  for (const rw of N.layers.runways) {
    const name = NM(rw.id, rw.name), R = Math.max(+rw.len || 0, +rw.wid || 0) / 2 + PLANE_R;
    // (inside its box + 300 m, or by one of its stands: Cabin Lake's slip sits a kilometre from its moved lane)
    const stands = [rw.stand].concat((rw.plots || []).map(p => p && p.stand)).filter(s => s && isFinite(+s.x) && isFinite(+s.z));
    const pp = near('plane_park', rw.c[0], rw.c[1], R).concat(...stands.map(s => near('plane_park', +s.x, +s.z, 60))).filter((q, i, A) => A.indexOf(q) === i);
    if (!pp.length) { out.push('2 runway ' + rw.id + ' (' + name + ') has no plane_park within ' + Math.round(R) + ' m'); continue; }
    const p = pp.find(q => q.name === name);
    if (!p) { out.push('2 runway ' + rw.id + ': its plane_park is named "' + pp[0].name + '", the menus say "' + name + '"'); continue; }
    if (+rw.surface === PG.SURFACE.WATER) continue;
    const st = rw.stand;
    if (STANDLESS[rw.id]) { if (st || rw.taxiOut) out.push('2 runway ' + rw.id + ' is STANDLESS (' + STANDLESS[rw.id].slice(0, 60) + '...) yet carries a stand or a taxi path'); }
    else if (!st || !isFinite(+st.x) || !isFinite(+st.z)) out.push('2 runway ' + rw.id + ' (' + name + ') has no stand: no park a plane taxis from');
    else {
      // (WS-739: a park that is a rect or a polygon - park_clear.js's cleared parks - holds its stand by its own shape)
      const holds = q => q.shape === 'round' || !Array.isArray(q.poly) ? Math.hypot(q.centre[0] - +st.x, q.centre[1] - +st.z) <= (q.r || 15) + 1 : PG.inPoly(q.poly, +st.x, +st.z);
      if (!pp.some(holds)) out.push('2 runway ' + rw.id + ': its stand is in none of its plane parks');
      if (!Array.isArray(rw.taxiOut) || !rw.taxiOut.length) out.push('2 runway ' + rw.id + ' (' + name + ') has no taxi path (taxiOut) from its stand');
    }
    if (roadDistOf(N, p.centre[0], p.centre[1]) > CAR_REACH) continue;
    const cp = near('car_park', p.centre[0], p.centre[1], CAR_BY_FIELD);
    if (!cp.length) out.push('2 runway ' + rw.id + ' (' + name + '): a road within ' + CAR_REACH + ' m and no car_park within ' + CAR_BY_FIELD + ' m of its plane_park');
    else if (!cp.some(q => q.name === name)) out.push('2 runway ' + rw.id + ': its car_park is named "' + cp[0].name + '", not "' + name + '"');
  }
  const places = [];
  if (TOWN_SITE) places.push(['town ' + TOWN_SITE, N.layers.sites.find(s => s.id === TOWN_SITE)]);
  for (const id of CAR_SITES) places.push(['car site ' + id, N.layers.sites.find(s => s.id === id)]);
  for (const c of VI.viCarSites(N)) places.push([c.id, { at: { x: c.x, z: c.z } }]);
  places.push(['the trapper cabin s42 (the user: reaching the cabin by car)', N.layers.sites.find(q => q.id === 's42')]);
  for (const C of VI.VI_CAR_PLACES) if (!VI.viCarSites(N).some(q => q.id === C.id)) out.push('2 the car place ' + C.id + ' names ' + (C.site || C.zone) + ', not in the record');
  for (const [what, s] of places) {
    if (!s || !s.at) { out.push('2 ' + what + ': not in the record'); continue; }
    ok(near('car_park', s.at.x, s.at.z, CAR_BY_PLACE).length > 0, '2 ' + what + ': no car_park within ' + CAR_BY_PLACE + ' m');
  }
  // 3 composes nothing, stales no cook
  const bare = zonesOut(rec);
  ok(v1(rec) === v1(bare), '3 the zones compose: the record\'s v1 layers differ from the record without its zones');
  const H = r => JSON.stringify((O.cookOf || PG.recordForCook)(JSON.parse(JSON.stringify(r))));
  ok(H(rec) === H(bare), '3 the cooks\' record hash reads a zone (recordForCook(record) != the record without its zones)');
  const moved = JSON.parse(JSON.stringify(rec)); for (const a of moved.layers.areas) if (a && a.props && a.props.zone) { a.name = (a.name || '') + ' moved'; if (a.round && Object.keys(a.props).length === 1) a.round.c = [a.round.c[0] + 7, a.round.c[1] - 3]; }   // (renamed: every zone; moved: an invisible one - a drawn patch is ground, and the cooks read it)
  ok(H(moved) === H(rec), '3 a zone moved or renamed changes the cooks\' record hash');
  // 4 the editor's tool
  const U = O.ui || UI_SRC;
  ok(/tools: \[[^\]]*'parkzone'[^\]]*\] \},[^\n]*parkzone/.test(U) || /k: 'areas',[^\n]*'parkzone'/.test(U), '4 the AREAS tab offers no parkzone tool');
  ok(/TWO_POINT_TOOLS = \{[^}]*parkzone: 'areas'/.test(U), '4 the parkzone tool is not a two-click tool');
  ok(/if \(P\.zone\) \{/.test(U), '4 the inspector has no zone section');
  return { out, Z };
}

function report(label, R) {
  const by = {}; for (const z of R.Z) by[z.type] = (by[z.type] || 0) + 1;
  console.log(label + ': ' + R.Z.length + ' zones (' + Object.keys(by).map(k => by[k] + ' ' + k).join(', ') + ')');
  for (const t of R.out.slice(0, 40)) console.log('  FAIL ' + t);
  if (R.out.length > 40) console.log('  ... ' + (R.out.length - 40) + ' more');
}
const R0 = check(REC);
report('the island record', R0);
let fail = R0.out.length > 0;
if (SELF) {
  const doc = (name, mut, opts) => { const r = JSON.parse(JSON.stringify(REC)); mut(r); const R = check(r, opts); const red = R.out.length > 0; console.log('  selftest ' + (red ? 'red  ' : 'GREEN') + ' ' + name + (red ? ' (' + R.out[0].slice(0, 90) + ')' : '')); if (!red) fail = true; };
  const firstZ = (r, type) => r.layers.areas.find(a => a && a.props && a.props.zone && (!type || a.props.zone.type === type));
  doc('an unknown type', r => { firstZ(r).props.zone.type = 'boat'; });
  doc('a hangar spawn that lost its hangar', r => { const a = firstZ(r, 'hangar_spawn'); if (a) a.props.zone.hangar = 'nowhere'; else r.layers.areas.push({ id: 'zt_h', name: 'x', round: { c: [0, 0], r: 10 }, props: { zone: { type: 'hangar_spawn', hangar: 'nowhere' } } }); });
  doc('two car parks one name', r => { const a = firstZ(r, 'car_park'); r.layers.areas.push({ id: 'zt_d', name: a.name, round: { c: [0, 0], r: 10 }, props: { zone: { type: 'car_park' } } }); });
  doc('a zone without a name', r => { delete firstZ(r).name; });
  doc('a field without its plane park', r => { r.layers.areas = r.layers.areas.filter(a => !(a && a.props && a.props.zone && a.props.zone.type === 'plane_park' && a.name === NM('w20', null))); });
  doc('a car place without its car park', r => { const s = r.layers.sites.find(q => q.id === 'mk_coffee'); r.layers.areas = r.layers.areas.filter(a => !(a && a.props && a.props.zone && a.props.zone.type === 'car_park' && a.round && Math.hypot(a.round.c[0] - s.at.x, a.round.c[1] - s.at.z) < CAR_BY_PLACE)); });
  doc('a legacy lot', r => { r.layers.areas.push({ id: 'zt_l', name: 'a lot', rect: { c: [0, 0], hw: 10, hd: 8, yaw: 0, radius: 0 }, props: { wheels: { surface: PG.SURFACE.PAVED }, draw: { look: 'concrete', z: 0 }, marks: { kind: 'parking' } } }); });
  doc('a cook hash that reads the zones', r => {}, { cookOf: x => x });
  doc('the editor without its tool', r => {}, { ui: UI_SRC.replace(/'parkzone', /g, '') });
  doc('a zone in no menu group', r => { const a = firstZ(r, 'car_park'); delete a.props.zone.cat; });
  doc('a hangar spawn at a plot nobody holds', r => { r.layers.areas.push({ id: 'zt_w3', name: 'w3 shed', round: { c: [0, 0], r: 10 }, props: { zone: { type: 'hangar_spawn', cat: 'airfield', hangar: 'w3' } } }); });
  doc('a strip without its taxi path', r => { const w = r.layers.runways.find(q => q.id === 'w6'); w.taxiOut = null; });
  doc('a strip without its stand', r => { const w = r.layers.runways.find(q => q.id === 'w6'); w.stand = null; });
  doc('a spot of no known kind', r => { const a = firstZ(r, 'car_park'); a.props.zone.spots = [{ x: 0, z: 0, yaw: 0, kind: 'boat' }]; });
  doc('a spot with a field it has no use for', r => { const a = firstZ(r, 'car_park'); a.props.zone.spots = [{ x: 0, z: 0, yaw: 0, car: 'red' }]; });
  doc('a STANDLESS strip given a stand back', r => { const w = r.layers.runways.find(q => q.id === 'w7'); w.stand = { x: -3085.11, z: -23801.87, hdg: null }; });
}
// 6 THE USER EDITS IT AND IT LANDS (ZONES-EDIT, the user via A0 24 Dec: "Ensure I can manually modify using the editor and land"):
//   the editor module itself (premises_ui.js, headless: a DOM stub, a renderer stub whose discs are render_premises' keys) opens the
//   island as the game's editor does (the town cut), and by its own commands and its inspector's own buttons: a car park placed (two
//   clicks), named, moved and resized by its discs, two spots added and one dragged, one said an aeroplane, a third added and deleted;
//   an existing car park moved by its centre (its spots with it); another deleted. The save (the editor's envelope) is shipped with
//   tools/scenery_ship.js (the deletion confirmed by --remove), its ops applied as tools/scenery_ship.py applies them, and
//   scenery_ship --verify says the shipped record is the save; then the shipped record's zonesOf and the car's places (vehicle_island
//   viCarParks) read every edit, nothing else is shipped (three ops, all areas), and the cooks' record hash is unchanged (no cook).
function editRoundTrip() {
  const out = [], ok = (c, t) => { if (!c) out.push('6 ' + t); return c; };
  const os = require('os'), cp = require('child_process');
  function El(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.style = { cssText: '', display: '' }; this.attrs = {}; this._text = ''; this.listeners = {};
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => { if (on === undefined ? !cls.has(c) : on) cls.add(c); else cls.delete(c); }, contains: c => cls.has(c) }; }
  El.prototype.appendChild = function (c) { this.children.push(c); return c; };
  El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; };
  El.prototype.addEventListener = function (k, f) { (this.listeners[k] = this.listeners[k] || []).push(f); };
  El.prototype.querySelector = function () { return null; };
  El.prototype.blur = function () {};
  Object.defineProperty(El.prototype, 'innerHTML', { get() { return ''; }, set() { this.children = []; } });
  Object.defineProperty(El.prototype, 'textContent', { get() { return this._text; }, set(v) { this._text = String(v); } });
  const document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), head: new El('head'), body: new El('body') };
  const flat = { id: 'flat', terrainH: () => 0, waterH: () => -6 };
  // the renderer stub: the record composed once (the frame), every handle by render_premises' keys (a zone's spots 'zs<i>' first)
  let rec = PG.normalise(PG.DEF()), O = null, sel = null;
  const R = {
    stats: {}, get overlay() { return O; },
    setRecord(r) { rec = PG.normalise(r); if (!O) O = PG.compose(rec, flat, { raster: false }); },
    rebuild() { if (!O) O = PG.compose(rec, flat, { raster: false }); return R.stats; },
    objectEdit() { return true; }, select(id) { sel = id; }, corner() { return null; }, ghost() {}, preview() {}, previewEnd() {}, pickHandle() { return null; },
    handles(id) { const f = PG.findById(rec, id); if (!f) return []; const e = f.entry, o = [];
      const Z = e.props && e.props.zone; if (Z && Array.isArray(Z.spots)) Z.spots.forEach((s, i) => o.push({ key: 'zs' + i, p: [+s.x, 0, +s.z] }));
      if (PG.roundOk(e.round)) o.push({ key: 'rc', p: [e.round.c[0], 0, e.round.c[1]] }, { key: 'rr', p: [e.round.c[0] + e.round.r, 0, e.round.c[1]], mid: true });
      else if (PG.rectOk(e.rect)) o.push({ key: 'qc', p: [e.rect.c[0], 0, e.rect.c[1]] });
      return o; },
    hit() { return null; }, hitAll() { return []; }, ghostModel() {}, grabAt() { return null; }, heightAt: () => 0,
    plots: () => (O ? O.records.plots : []), links: () => [], aerodromes: () => [], patternOf: () => null,
  };
  // the inspector's own rows: each button and select kept by its label, so the gate presses what the user presses
  const BTN = {}, SEL = {};
  const rows = { slider() {}, check() {}, note() {}, section() {}, pills() {}, select: (h, t, opts, get, set) => { SEL[t] = set; }, button: (h, t, f) => { BTN[t] = f; } };
  const win = { PREMISES_GEN: PG, addEventListener() {}, console };
  const G = { window: win, document, console, Math, JSON, Object, Array, Set, Map, Number, String, isFinite, Date, Error, parseInt, parseFloat, setTimeout: () => 0, clearTimeout: () => {}, addEventListener: () => {} };
  G.globalThis = G; vm.createContext(G);
  vm.runInContext(UI_SRC, G, { filename: 'premises_ui.js' });
  const UI = win.PREMISES_UI;
  if (!ok(UI && UI.mount, 'the editor module does not mount headless')) return out;
  const ed = UI.mount(new El('div'), { THREE: null, world: flat, R, rows, els: { chk: null, plaque: null, strip: new El('div') }, viewEl: new El('div'), storage: null, fresh: true, camera: () => null, redraw() {} });
  // the island as the game's editor opens it: master, the town cut (app.js prep, PG.TOWN_OFF)
  const J = PG.unwrap(fs.readFileSync(FIX, 'utf8')).rec, dropped = PG.dropPlaces(J, PG.TOWN_OFF.drop, PG.TOWN_OFF.keep), cut = dropped.rec;
  ed.load(PG.envelope('master', cut));
  const find = id => PG.findById(ed.record(), id), zone = id => { const f = find(id); return f && f.entry.props && f.entry.props.zone; };
  const press = (id, label) => { BTN[label] = null; ed.select(id); const f = BTN[label]; if (!ok(typeof f === 'function', 'the inspector of ' + id + ' has no "' + label + '"')) return false; f(); return true; };
  const pick = (id, label, v) => { SEL[label] = null; ed.select(id); const f = SEL[label]; if (!ok(typeof f === 'function', 'the inspector of ' + id + ' has no "' + label + '"')) return false; f(v); return true; };
  const drag = (id, key, x, z) => { ed.select(id); if (!ok(ed.cmd('dragStart', { key }), id + ': no disc ' + key + ' to drag')) return; ed.cmd('dragMove', { x, z }); ed.cmd('dragEnd'); };
  // a car park placed: its centre, its rim; named; moved by its centre, resized by its rim
  const C0 = [-1180, -8240], C1 = [-1150, -8230];
  ed.setSection('areas'); ed.cmd('tool', { name: 'parkzone' }); ed.cmd('point', { x: C0[0], z: C0[1] }); ed.cmd('point', { x: C0[0] + 8, z: C0[1] });
  const nid = ed.cmd('commit'); ed.cmd('tool', { name: 'select' });
  if (!ok(nid && zone(nid) && zone(nid).type === 'car_park', 'the parkzone tool placed no car park (' + nid + ')')) return out;
  ed.cmd('set', { id: nid, patch: { name: 'Round-trip test park' } });
  drag(nid, 'rc', C1[0], C1[1]); drag(nid, 'rr', C1[0] + 14, C1[1]);
  const nr = find(nid).entry.round;
  ok(nr && Math.hypot(nr.c[0] - C1[0], nr.c[1] - C1[1]) < 0.01 && Math.abs(nr.r - 14) < 0.01, 'the new car park did not move to its centre disc / take its rim disc\'s radius (' + JSON.stringify(nr) + ')');
  // its spots: two added, the first dragged, the second said an aeroplane; a third added and deleted
  press(nid, '+ add a spot'); press(nid, '+ add a spot');
  ok(zone(nid).spots && zone(nid).spots.length === 2, 'two "+ add a spot" gave ' + ((zone(nid).spots || []).length) + ' spots');
  const SP0 = [C1[0] - 5, C1[1] + 4];
  drag(nid, 'zs0', SP0[0], SP0[1]);
  pick(nid, 'spot 2 is for', 'plane');
  press(nid, '+ add a spot'); press(nid, 'delete spot 3');
  const ns = zone(nid).spots || [];
  ok(ns.length === 2 && Math.hypot(ns[0].x - SP0[0], ns[0].z - SP0[1]) < 0.01 && ns[1].kind === 'plane' && ns[0].kind === undefined, 'the spots are not as placed (' + JSON.stringify(ns) + ')');
  // an existing car park moved by its centre (a spot given first, so it must move with it); another one deleted
  const Zs = PG.zonesOf(ed.record(), 'car_park').filter(z => z.id !== nid && /^z/.test(z.id) && (z.shape === 'round' || z.shape === 'rect'));
  const mv = Zs[0], dl = Zs[1];
  if (!ok(mv && dl, 'the island has no two editable car parks to move and delete')) return out;
  press(mv.id, '+ add a spot'); const s0 = Object.assign({}, zone(mv.id).spots[0]), d = [6, -4];   // (a copy: the drag moves the record's own spot)
  drag(mv.id, mv.shape === 'round' ? 'rc' : 'qc', mv.centre[0] + d[0], mv.centre[1] + d[1]);
  const s1 = zone(mv.id).spots[0];
  ok(Math.hypot(s1.x - s0.x - d[0], s1.z - s0.z - d[1]) < 0.02, mv.id + ': its spot did not go with its centre');
  ed.cmd('delete', { id: dl.id });
  ok(!find(dl.id), dl.id + ' was not deleted');
  // the save, shipped as the landing ships it
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zones-rt-')), saveF = path.join(tmp, 'save.json'), patchF = path.join(tmp, 'patch.json'), fixF = path.join(tmp, 'island.json');
  try {
    // (saved as the page saves it - the browser proof, 24 Dec: app.js storage G590 puts the places the town switch cut back into every
    //  save, PG.restorePlaces - and with an entry's keys in another order, as the editor wrote tw_m_terrace back: neither is an edit)
    const saved = PG.restorePlaces(ed.record(), dropped.cut), rk = (saved.layers.material || []).findIndex(e => e && e.id === 'tw_m_terrace');
    ok(Object.keys(dropped.cut).length > 0 && rk >= 0, 'the page\'s save shape could not be made (no town cut, or no tw_m_terrace)');
    if (rk >= 0) { const e0 = saved.layers.material[rk], e1 = {}; for (const k of Object.keys(e0).reverse()) e1[k] = e0[k]; saved.layers.material = saved.layers.material.slice(); saved.layers.material[rk] = e1; }
    fs.writeFileSync(saveF, PG.envelope('round-trip', saved));
    const ship = args => cp.execFileSync(process.execPath, [path.join(ROOT, 'tools', 'scenery_ship.js'), saveF].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    ship(['--remove', dl.id, '--out', patchF]);
    const P = JSON.parse(fs.readFileSync(patchF, 'utf8'));
    const opsTxt = P.ops.map(o => o.op + ' ' + o.layer + ' ' + (o.id || o.entry.id)).sort().join(', ');
    ok(P.ops.length === 3 && P.ops.every(o => o.layer === 'areas'), 'the ship is not the three edits (' + P.ops.length + ' ops: ' + opsTxt.slice(0, 300) + ')');
    // (tools/scenery_ship.py's application: a set replaces the entry of its id in place or appends it, a del removes it)
    const raw = JSON.parse(fs.readFileSync(FIX, 'utf8')), L = (raw.premises || raw).layers;
    for (const o of P.ops) { const arr = L[o.layer] = L[o.layer] || [], k = arr.findIndex(x => x && x.id === (o.op === 'set' ? o.entry.id : o.id)); if (o.op === 'set') { if (k < 0) arr.push(o.entry); else arr[k] = o.entry; } else if (k >= 0) arr.splice(k, 1); }
    fs.writeFileSync(fixF, JSON.stringify(raw, null, 1) + '\n');
    let vout = ''; try { vout = ship(['--remove', dl.id, '--fixture', fixF, '--verify']); } catch (e) { vout = String(e.stdout || '') + String(e.message || ''); }
    ok(/SHIP VERIFY: the shipped record is the sav/.test(vout), 'scenery_ship --verify: ' + vout.split('\n').filter(q => /VERIFY|differ|not shipped/.test(q)).slice(0, 4).join(' | '));
    // the shipped record read as the game reads it
    const S = PG.unwrap(fs.readFileSync(fixF, 'utf8')).rec, SZ = PG.zonesOf(S), n = SZ.find(z => z.id === nid), m = SZ.find(z => z.id === mv.id);
    ok(n && n.name === 'Round-trip test park' && n.type === 'car_park' && Math.abs(n.r - 14) < 0.01 && Math.hypot(n.centre[0] - C1[0], n.centre[1] - C1[1]) < 0.01, 'the shipped record has not the new car park as edited');
    ok(n && n.spots.length === 2 && n.spots[0].kind === 'car' && n.spots[1].kind === 'plane' && Math.hypot(n.spots[0].x - SP0[0], n.spots[0].z - SP0[1]) < 0.01, 'the shipped car park\'s spots are not the edited ones');
    ok(m && Math.hypot(m.centre[0] - mv.centre[0] - d[0], m.centre[1] - mv.centre[1] - d[1]) < 0.02 && m.spots.length === 1 && Math.hypot(m.spots[0].x - s0.x - d[0], m.spots[0].z - s0.z - d[1]) < 0.02, mv.id + ' is not shipped moved, with its spot moved with it');
    ok(!SZ.some(z => z.id === dl.id), dl.id + ' is still shipped');
    const car = VI.viCarParks(S, {}).find(p => p.id === 'park:' + nid);
    ok(car && car.name === 'Round-trip test park' && car.lot && Array.isArray(car.lot.spots) && car.lot.spots.length === 2, 'the car does not list the new car park with its spots (' + JSON.stringify(car || null).slice(0, 160) + ')');
    ok(!VI.viCarParks(S, {}).some(p => p.id === 'park:' + dl.id), 'the car still lists ' + dl.id);
    const H = r => JSON.stringify(PG.recordForCook(r));
    ok(H(S) === H(J), 'the shipped edits change the cooks\' record hash: a cook would have to run');
    console.log('the editor round trip: placed ' + nid + ' (moved, r 14 m, 2 spots), moved ' + mv.id + ' with its spot, deleted ' + dl.id + '; shipped as ' + P.ops.length + ' ops (' + opsTxt + ')');
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {} }
  return out;
}
{
  let o6 = null; try { o6 = editRoundTrip(); } catch (e) { o6 = ['6 the editor round trip threw: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
  for (const t of o6) console.log('  FAIL ' + t);
  if (o6.length) fail = true;
}
// 5 the built game (the core as built: tools/flight_core.js via island_node.js)
{
  let W = null, why = '';
  try { W = require('./island_node.js').islandWorld('jolene', { premises: fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8') }); } catch (e) { why = e.message.split('\n')[0]; }
  if (!W || !W.premises || !W.premises.overlay) { console.log('  FAIL 5 the island does not compose in node: ' + (why || 'no premises')); fail = true; }
  else {
    const P = W.premises, C5 = require('./flight_core.js'), PGB = C5.PREMISES_GEN || PG;
    if (typeof PGB.zonesOf !== 'function') { console.log('  FAIL 5 the built core has no zonesOf: tools/flight_core.js is older than src/core (build it)'); fail = true; }
    const zOf = (t) => (typeof PGB.zonesOf === 'function' ? PGB : PG).zonesOf(P.rec, t, P.overlay);
    const all = zOf(), by = Z => { const o = {}; for (const z of Z) o[z.type] = (o[z.type] || 0) + 1; return JSON.stringify(o); };
    const want = PG.zonesOf(REC);
    console.log('the built game: ' + all.length + ' zones (record ' + want.length + '; the composed record\'s own areas ' + ((P.rec.layers && P.rec.layers.areas) || []).length + ', the overlay\'s ' + ((P.overlay.areas) || []).length + ')');
    if (!all.length || all.length !== want.length || by(all) !== by(want)) { console.log('  FAIL 5 the built game\'s zones are not the record\'s: ' + by(all) + ' vs ' + by(want)); fail = true; }
    if (zOf('car_park').length !== want.filter(z => z.type === 'car_park').length) { console.log('  FAIL 5 the built game\'s car parks are not the record\'s'); fail = true; }
    if (JSON.stringify(zOf()) !== JSON.stringify(all)) { console.log('  FAIL 5 a second call gives another answer'); fail = true; }
  }
}
console.log('\nGATE ZONES: ' + (fail ? 'FAIL' : 'PASS'));
process.exitCode = fail ? 1 : 0;
