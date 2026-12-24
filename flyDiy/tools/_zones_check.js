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
// `--selftest`: doctored records, each must go red (an unknown type, a lost hangar, a duplicate name, a field without its
// zone, a car place without one, a legacy lot, a zone that composes, a cook hash that reads a zone).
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
      if (!pp.some(q => Math.hypot(q.centre[0] - +st.x, q.centre[1] - +st.z) <= (q.r || 15) + 1)) out.push('2 runway ' + rw.id + ': its stand is in none of its plane parks');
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
  doc('a STANDLESS strip given a stand back', r => { const w = r.layers.runways.find(q => q.id === 'w7'); w.stand = { x: -3085.11, z: -23801.87, hdg: null }; });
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
