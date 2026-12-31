#!/usr/bin/env node
// GATE RWYSRC (WS-811, A0 28 Dec) - THE CHOICE OF A RUNWAY NEVER DEPENDS ON THE GRAPHICS SETTING.
//
// The Plateau C172 (Perf's 3080 records since Brutus-4): on Gamer it left Plateau Wild Strip (w15) EAST after 570 m of taxi and
// crashed; on Retro (1060, 1660) it left WEST and flew the circuit. The runway model (43_pilot siteModelOf -> 25_airfield
// siteRunwayModel's climb-out and approach cones) read VPROFILE.obstAbove over the live world: with the trunks the VIEWER draws
// (world.treeHits - the forest fill at the preset's density, the cover's rocks) and the houses, masts and cars the viewer streams
// into world.obstacles. Both follow the preset and what has loaded when the model is first read (once per aerodrome, kept).
//
// The check, every land aerodrome on Jolene, the C172 and the DC-3, calm: the take-off way the pilot plans from the aerodrome
// (departFrom: ap.takeoffDir) in the node's world, then again with the VIEWER'S sets filled in - a wall of drawn trunks (24 m)
// and a 'house' obstacle in the climb-out past the end the first plan chose, 60-400 m out, 40 m either side. The way must not move.
//   node tools/_rwysrc_check.js              -> "GATE RWYSRC: PASS|FAIL"
//   node tools/_rwysrc_check.js --show       -> one line an aerodrome and plane
//   node tools/_rwysrc_check.js --selftest   -> FLYDIY_RWYSRC=old (the live world read as before) must move at least one way
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const SHOW = process.argv.includes('--show'), SELF = process.argv.includes('--selftest');
const t0 = Date.now();
if (SELF) process.env.FLYDIY_RWYSRC = 'old'; else delete process.env.FLYDIY_RWYSRC;

const PLANES = [['C172', 'builds/cessna172r_2026-11-08.json'], ['DC-3', 'builds/candidates/dc3_2026-10.json']];
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
W.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
const defs = {};
const defOf = f => defs[f] || (defs[f] = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)));

// the way the pilot plans from this aerodrome (a fresh pilot: its runway models are its own, read anew)
function wayOf(card, a) {
  const def = defOf(card), site = C.siteOf(a.id), sim = C.makeSim(def, W);
  sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
  C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  const ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, a); ap.departFrom(a, a, site);
  const pose = ap.lineupPose();   // (the skip's pose: the take-off way the plan chose, GATE LINEUP's own read)
  const t = pose && isFinite(pose.hdg) ? [Math.cos(pose.hdg), Math.sin(pose.hdg)] : ap.takeoffDir;
  return t ? ((t[0] * Math.cos(a.hdg) + t[1] * Math.sin(a.hdg)) >= 0 ? 1 : -1) : 0;
}
// the viewer's sets past the end the way `sg` leaves over: drawn trunks (TREE_HITS stride 5: x, z, y0, r, y1) and one house
function fillPast(a, sg) {
  const ux = Math.cos(a.hdg) * sg, uz = Math.sin(a.hdg) * sg, vx = -uz, vz = ux, arr = [], ex = a.x + ux * a.len / 2, ez = a.z + uz * a.len / 2;
  for (let d = 60; d <= 400; d += 12) for (let c = -40; c <= 40; c += 10) {
    const x = ex + ux * d + vx * c, z = ez + uz * d + vz * c, y0 = W.terrainH(x, z);
    arr.push(x, z, y0, 0.45, y0 + 24 * 0.65);
  }
  const hit = W.treeHits ? W.treeHits.set('rwysrc:' + a.id, arr) : 0;
  let oid = null;
  if (W.obstacles && C.OBSTACLES && C.OBSTACLES.box) {
    const x = ex + ux * 150, z = ez + uz * 150;
    oid = W.obstacles.add({ x, z, yaw: 0, y0: W.terrainH(x, z), shape: C.OBSTACLES.box(20, 20, 30, 0.5), tag: 'house' });
  }
  return { hit, oid };
}
function clearPast(a, F) {
  if (W.treeHits && W.treeHits.drop) W.treeHits.drop('rwysrc:' + a.id);
  else if (W.treeHits && W.treeHits.set) W.treeHits.set('rwysrc:' + a.id, []);
  if (F.oid != null && W.obstacles && W.obstacles.remove) W.obstacles.remove(F.oid);
}

const fails = [], moved = [];
let n = 0, nFill = 0;
const LAND = W.aerodromes.filter(a => a.len > 0 && a.surface !== 4 && !a.hydro && !a.water);
for (const a of LAND) for (const [name, card] of PLANES) {
  let w0, w1, F = null;
  try {
    w0 = wayOf(card, a);
    if (!w0) { if (SHOW) console.log('  --  ' + name + ' ' + a.id + ': no take-off way planned'); continue; }
    F = fillPast(a, w0); if (F.hit || F.oid != null) nFill++;
    w1 = wayOf(card, a);
  } catch (e) { fails.push(name + ' ' + a.id + ': ' + (e.message || e)); continue; }
  finally { if (F) clearPast(a, F); }
  n++;
  const same = w0 === w1;
  if (!same) moved.push(name + ' ' + a.id + ' ' + (w0 > 0 ? '+hdg' : '-hdg') + ' -> ' + (w1 > 0 ? '+hdg' : w1 < 0 ? '-hdg' : 'none'));
  if (SHOW || !same) console.log('  ' + (same ? 'ok  ' : 'MOVED ') + name + ' ' + a.id + ' (' + Math.round(a.len) + ' m): ' + (w0 > 0 ? '+hdg' : '-hdg') + ' plain, ' + (w1 > 0 ? '+hdg' : w1 < 0 ? '-hdg' : 'none') + ' with the drawn trunks + a house past that end');
}
if (!nFill) fails.push('the viewer sets could not be filled (no world.treeHits / obstacles in the node world): nothing was tested');
if (!SELF) for (const m of moved) fails.push('the way moved with the viewer sets: ' + m);
for (const f of fails) console.log('  FAIL ' + f);
console.log('(' + n + ' aerodrome-plane pairs, ' + Math.round((Date.now() - t0) / 1000) + ' s)');
if (SELF) {
  const ok = moved.length > 0 && !fails.length;
  console.log('GATE RWYSRC (selftest): ' + (ok ? 'PASS (the old source moved ' + moved.length + ' way(s): the row sees it)' : 'FAIL (the old source moved nothing: the row cannot see the fault)'));
  process.exit(ok ? 0 : 1);
}
console.log('GATE RWYSRC: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
