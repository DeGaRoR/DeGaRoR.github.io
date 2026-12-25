#!/usr/bin/env node
// GATE DRIVE-TRIP (TOW-LAUNCH phase 1, 2026-11-11) - THE CAR DRIVES FROM HOME TO CEDAR HARBOUR, on Jolene as shipped.
// The user (11 Nov): "see a car DRIVE, in the game, from HOME to Metlakatla" (Cedar Harbour, 01_names.js). The vehicle
// (src/vehicle/: the shell, the driver) on the island's own roads - the premises' road graph (27_premises O.roadGraph)
// through the island adapter (src/vehicle/vehicle_island.js) - with the user's MVP (futureDesigns/GROUND-VEHICLE-2026-10.md
// §0): a long drive, a new destination at any time (the flight's To), proper U-turns, no manual take-over.
//   GRAPH  the island's roads as the driver's graph: the drawn crossings joined vehicle-side (HOME's road r3 crosses the
//          town's mk_sa01 7 m before its end - without that join HOME and the town are two graphs), the spans whose line
//          misses its junctions rebuilt off the record's waypoints (a premises-graph bug, reported), HOME and Cedar
//          Harbour on ONE component, the destinations resolved
//   TRIP   the car placed at HOME facing AWAY from the town, sent to Cedar Harbour: a U-turn (Jolene has no roadside
//          apron: a dead end on hard ground or a junction's side street); after 4 km a new To behind (HOME): a U-turn;
//          then Cedar Harbour again: a U-turn; ARRIVED at the town hall's stop. The cross-track on the road, the
//          manoeuvres' tracking, the body on the ground (depth), the BODY ON THE ROAD (every quarter second each corner of
//          the footprint against the roads' bands and the hard ground), never STUCK
//   PERF   the physics' cost a 60 Hz frame (car.step: 4 substeps), the driver's (D.step), setDest's (a route + a U-turn
//          planned) - printed, bounded loosely (a shared machine)
//   PLAIN  the trip as the page sets it off: the car facing its route (vehFaceToward) - no U-turn
//   RUNWAY (phase 2) road -> stand -> taxi route -> runway 31 at Jolene AFB, the 2325 m of 13/31, onto 02/20, the body on
//          hard ground; Fishing Village and back (its approach r40 an even ramp since the composer's junction ease)
//   TOWNOFF the town not built (the laptop / potato budgets, software rendering - G590, G1526; ON by default): Cedar
//          Harbour unreachable, said so in the To picker
//   CARPLACES (13 Nov) the car's own places (harbour front, village, tramway, cannery) reachable from HOME, the car's To list
//          without the runway ends, a GARAGE car (the roadster's measured sheet) driven HOME -> the village
//   PAGE   the drive mode's wiring by its source: the lazy pack, nothing in MANIFEST.core, app.js's hooks
// ~25 s (the island composed: 5 s). node tools/_drive_trip_check.js [--track out.json]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('./flight_core.js');
const IN = require('./island_node.js');
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js'));
const Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js'));
const SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
// (WS-531, the user 22 Dec: "the van drives in the middle of the road") the drive mode's lane: the premises' rule, the AI
// traffic's own (27_premises laneOff / laneFits). Every trip below drives in it, as the page does; a stop is in the lane, so
// "from the stop" is from D.stopAt (the place is on the road's middle) - the same 1 m, measured to the lane's end
const LANE = require(path.join(ROOT, 'src/core/27_premises.js'));
const DRV = { vCruise: 25, aLatWide: 3, lane: LANE };
const stopOf = (D, P) => (D.stopAt ? { x: D.stopAt[0], z: D.stopAt[1] } : P);
const TRACK = (i => (i > 0 ? process.argv[i + 1] : null))(process.argv.indexOf('--track'));
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(7) + ' ' + msg); if (!ok) fails++; };
const f = (x, n = 2) => (+x).toFixed(n);

// the town's stop: the Town Hall's site (27_premises sites: mk_hall) - the place the island's map labels Cedar Harbour
const TOWN = { id: 'mk_hall', name: C.GAME_NAMES ? C.GAME_NAMES.town : 'Cedar Harbour', kind: 'town' };

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8') });
if (!W) { console.log('FAIL WORLD   the island is not on disk'); console.log('GATE DRIVE-TRIP: FAIL'); process.exit(1); }
const O = W.premises.overlay, REC = W.premises.rec;
const hall = (REC.layers.sites || []).find(s => s.id === 'mk_hall');
Object.assign(TOWN, { x: hall.at.x, z: hall.at.z });
const t0 = Date.now();
const HOME_STAND = C.siteOf('HOME').stand;
// (phase 2: the one recipe the page uses - the runways and their taxi routes, the stands' links, the steep stretches closed)
const H = { siteOf: C.siteOf, fieldName: C.fieldName, town: { id: 'mk_hall', site: 'mk_hall', name: TOWN.name }, from: [HOME_STAND.x, HOME_STAND.z] };
const I = VI.vehIslandFromWorld(W, H), RG = I.RG, aero = I.aero;
const home = aero.find(a => a.id === 'HOME');
const G = Dr.vehRoadGraph(I.spec);
const tGraph = Date.now() - t0;

// ---- GRAPH ----
// (12 Nov, the user: "join the roads" - the island record carries the junctions now, tools/road_join_drawn.js: HOME's road
// r3 meets the town's mk_sa01 at a junction. The proof is the graph WITHOUT the vehicle's own joins: one network)
{
  const R = I.report, pl = R.places.filter(p => p.ok).map(p => p.id);
  const I0 = VI.vehIslandFromWorld(W, Object.assign({}, H, { joinCrossings: false, tTol: 0 }));
  const same = I0.spec.places.some(p => p.id === 'mk_hall') && I0.spec.places.some(p => p.id === 'HOME');
  const j3 = (REC.layers.roads.find(r => r.id === 'r3') || {}).nodes || [], s01 = (REC.layers.roads.find(r => r.id === 'mk_sa01') || {}).nodes || [];
  const shared = j3.filter(j => j && s01.includes(j));
  const ok = same && shared.length > 0 && R.rebuilt.every(r => !r.chord) && !!G.places.HOME && !!G.places.mk_hall &&
    G.places.mk_hall.off < 40 && R.comps[0].km > 60 && Object.keys(G.turns).length > 50;
  row('GRAPH', ok, 'premises ' + RG.nodes.length + ' nodes / ' + RG.edges.length + ' spans -> ' + G.nodes.length + ' vertices / ' + G.edges.length + ' edges in ' + tGraph + ' ms; ' +
    'HOME and Cedar Harbour on one network by the record\'s own junctions (r3 x mk_sa01: ' + (shared.join(', ') || 'NONE') + ', the vehicle\'s joins off: ' + (same ? 'one network' : 'TWO') + '); ' +
    'still joined vehicle-side: ' + R.joins.length + ' (drawn crossings / T\'s the record leaves); ' +
    R.rebuilt.length + ' spans rebuilt off their waypoints (the premises graph\'s straight-street bug); the largest network ' + R.comps[0].km + ' km (' + R.comps[0].roads + ' roads), next ' +
    R.comps.slice(1, 3).map(c => c.km + ' km').join(', ') + '; ' + Object.keys(G.turns).length + ' turning places (junctions, road ends); destinations ' + pl.join(', ') +
    ' (Cedar Harbour ' + (G.places.mk_hall ? f(G.places.mk_hall.off, 0) : '-') + ' m off the hall)');
}
// ---- TEE: a road's free end ON another road's pavement is a T (MAPREDS-r39, 6 Dec; A0's OK for * World, the owner) ----
// r39 went back on the user's own line (before TOW-LAUNCH 2a's join, ecd32bd62: the join's 74 m handle ran a 51 m loop past jd49
// and a 13 cm step on HOME's east taxiway); its end stopped 10.9 m off r_taxi_e's centreline, on its 24 m. The runways' half-width
// rule given to the roads joined it at its foot - and nothing else on Jolene: exactly ONE road-on-road T past tTol (2.5 m).
// JD49 P1 (the user 7 Dec ~20:45, via A0: "P1 is fine" - a road across the taxiway done the proper way, straight across, at grade,
// the pickup crossing and carrying on; 8 Dec: "a clean crossing straight across, at grade, flush with the paving, no loop"): r39
// runs on square across r_taxi_e THROUGH jd49 - r_taxi_e's own waypoint, now a junction both roads pass through - to a turning
// pad 42 m on. So on the record the T is gone, and r39 x r_taxi_e is no drawn crossing either: the two share the road graph's
// node at jd49 (49.18, 669.76), an end of an r39 span and of an r_taxi_e span. (Round 1, 8f350b3b1, drew the crossing 3 m east
// of jd49; its lane's bed lifted the taxiway's paving up to 33 cm - the junction's hold now keeps the paving flush.) The T rule
// is still held, on the record with r39 cut back to its pre-P1 end (52.02, 680.25): there it is again exactly ONE T, r39 onto
// r_taxi_e at 10.9 m.
// AFB39 (10 Dec, the user's AFB (39) save): Pacific Airfield's gravel service road r58 ends on the pavement of its taxiway r59, 4.2 m off
// the centreline - a real T, joined at its foot as the rule means. So that one, by name and distance, is on the record, and nothing else.
// MAPREDS-r39-fix (13 Dec): the distance is to r59's DRAWN line. b19636a0f (10 Dec 12:06, landed in hotfix 168) rounded r59 at its two
// bends (smooth: 30, no point moved) - the paving was already on that curve, the ground now is too, and the road graph reads the
// curve (27_premises roadLine -> smoothPath). r58's end is 13 m short of its nearer bend, inside that fillet: 4.22 m off r59's
// straight waypoint leg, 3.91 m off the rounded centreline the wheels drive (r59's half-width 6 m). The pin was written at 03:28
// that morning, before the rounding. Same road, same end, same 0.2 m tolerance; only the line it is measured to is the drawn one.
{
  const farT = R => R.joins.filter(j => j.kind === 'tee' && j.d > 2.5 && !/^rwy:/.test(j.a) && !/^rwy:/.test(j.b));
  const far = farT(I.report), pac = L => L.filter(j => j.a === 'r58' && j.b === 'r59' && Math.abs(j.d - 3.91) < 0.2), rest = L => L.filter(j => !pac(L).includes(j));
  const xs = I.report.joins.filter(j => j.kind === 'crossing' && ((j.a === 'r39' && j.b === 'r_taxi_e') || (j.a === 'r_taxi_e' && j.b === 'r39')));
  const JD = [49.18, 669.76], endAt = id => I.spec.roads.some(r => r.road === id && [r.pts[0], r.pts[r.pts.length - 1]].some(q => Math.hypot(q[0] - JD[0], q[1] - JD[1]) < 0.5));
  const atJ = xs.length === 0 && endAt('r39') && endAt('r_taxi_e');
  const rec0 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8'));
  const r39 = rec0.layers.roads.find(r => r.id === 'r39'), k = r39 ? r39.pts.findIndex(q => Math.hypot(q[0] - 57.02, q[1] - 698.72) < 0.05) : -1;
  let one = false, far0 = [];
  if (k > 0) {
    r39.pts = r39.pts.slice(0, k).concat([[52.02, 680.25]]);   // (k: P1's first new point, 30 m short of r_taxi_e's centreline)
    for (const key of ['tan', 'nodes']) if (Array.isArray(r39[key])) r39[key] = r39[key].slice(0, k).concat([null]);
    const W0 = IN.islandWorld('jolene', { premises: JSON.stringify(rec0) }), I0c = VI.vehIslandFromWorld(W0, H);
    far0 = farT(I0c.report);
    const q = rest(far0); one = pac(far0).length === 1 && q.length === 1 && q[0].a === 'r39' && q[0].b === 'r_taxi_e' && Math.abs(q[0].d - 10.9) < 0.2;
  }
  row('TEE', pac(far).length === 1 && rest(far).length === 0 && atJ && one, "road ends on another road's pavement, joined at the foot: on the record " + (far.map(j => j.a + ' onto ' + j.b + ' at ' + j.d + ' m').join(', ') || 'none') +
    ', r39 x r_taxi_e ' + (atJ ? 'joined at jd49 (both pass through it)' : 'NOT joined at jd49 (r39 ends there: ' + endAt('r39') + ', r_taxi_e: ' + endAt('r_taxi_e') + ', drawn crossings: ' + xs.length + ')') + ' (P1); r39 cut back to its pre-P1 end: ' +
    (k > 0 ? (far0.map(j => j.a + ' onto ' + j.b + ' at ' + j.d + ' m').join(', ') || 'none') : 'r39 has no point at its crossing') + ' (exactly r39 onto r_taxi_e at 10.9 m, beside r58 onto r59 at 3.9 m off the rounded r59, Pacific Airfield)');
}
// ---- PLAIN: the trip as the page sets it off - the car stood facing its route (vehFaceToward): no U-turn at all ----
{
  const car0 = V.makeVehicle(V.vehicleDef(SHEET), W), P = G.places.HOME;
  car0.place(P.x, P.z, Dr.vehFaceToward(G, P.x, P.z, Math.atan2(P.dz, P.dx), 'mk_hall'));
  for (let i = 0; i < 30; i++) car0.step(1 / 60);
  const D0 = Dr.makeDriver(car0, G, DRV), a0 = D0.setDest('mk_hall');
  let t = 0; while (t < 2400 && !['ARRIVED', 'STUCK', 'IDLE'].includes(D0.phase)) { D0.step(1 / 60); car0.step(1 / 60); t += 1 / 60; }
  const e = car0.refPoint(), S0 = stopOf(D0, G.places.mk_hall), dE = Math.hypot(e[0] - S0.x, e[2] - S0.z);
  row('PLAIN', a0 === 'replan' && D0.phase === 'ARRIVED' && D0.stats.uturns === 0 && dE < 1, 'HOME -> ' + TOWN.name + ' set off facing the route: setDest ' + a0 + ', ' + D0.phase + ' in ' + f(t / 60, 1) + ' min, ' +
    D0.stats.uturns + ' U-turns (a U-turn is for a new To behind - the TRIP row), ' + f(dE, 2) + ' m from the stop');
}
// the roads' bands (and the hard ground) for the body-on-the-road check: an edge grid
const CELL = 32, EG = new Map(), ek = (i, j) => i + ',' + j;
G.edges.forEach((E, ei) => { const A = G.nodes[E.a], B = G.nodes[E.b], hw = E.w / 2 + 1;
  for (let i = Math.floor((Math.min(A.x, B.x) - hw) / CELL); i <= Math.floor((Math.max(A.x, B.x) + hw) / CELL); i++)
    for (let j = Math.floor((Math.min(A.z, B.z) - hw) / CELL); j <= Math.floor((Math.max(A.z, B.z) + hw) / CELL); j++) { const k = ek(i, j); let L = EG.get(k); if (!L) EG.set(k, L = []); L.push(ei); } });
// metres OFF the road at (x, z): 0 on a road's band or on hard ground (PAVED, GRAVEL), else past the nearest band's edge
function offRoad(x, z) {
  const L = EG.get(ek(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
  let best = Infinity;
  for (const ei of L) { const E = G.edges[ei], A = G.nodes[E.a], B = G.nodes[E.b], F = VI.viSegFoot([x, z], [A.x, A.z], [B.x, B.z]); best = Math.min(best, F.d - E.w / 2); }
  if (best <= 0) return 0;
  const s = W.surface(x, z); if (s === 5 || s === 6) return 0;
  return best;
}

// ---- TRIP ----
const def = V.vehicleDef(SHEET), car = V.makeVehicle(def, W);
const P0 = G.places.HOME;
// facing AWAY from the town: the heading whose straight-on route has no way to the town (a dead end)
let hdg = Math.atan2(P0.dz, P0.dx);
{
  car.place(P0.x, P0.z, hdg); const L = Dr.vehGraphLocate(G, P0.x, P0.z, hdg), D0 = Dr.vehDijkstra(G, L.ahead, new Set([L.e]));
  if (D0.dist[G.places.mk_hall.node] < Infinity) hdg += Math.PI;
}
car.place(P0.x, P0.z, hdg);
for (let i = 0; i < 30; i++) car.step(1 / 60);
const D = Dr.makeDriver(car, G, DRV);
const DT = 1 / 60, perf = { car: 0, drv: 0, n: 0, dest: [] };
const timed = fn => { const a = process.hrtime.bigint(); const r = fn(); perf.dest.push(Number(process.hrtime.bigint() - a) / 1e6); return r; };
const answers = [timed(() => D.setDest('mk_hall'))];
let u1 = 0, odo1 = 0, t = 0, odo = 0, last = car.refPoint(), pen = 0, vmax = 0, offMax = 0, offN = 0, offAt = null, nextChk = 0, did = 0;
const track = [];
// (13 Nov: the cross-track split by WHERE - the 2.5 m bar is the streets' (the town's 90 deg corners); on the airfield's own
//  12 m taxiways, runways and stand links the rule is the body on the pavement (offMax). HOME's final layout (L39,
//  HOME-LAYOUT) put the stand at the corner of its two taxi routes, and the trip now leaves through it: 3.2 m off the
//  taxiway's centreline, the body on the pavement - the airfield legs already flew 3.8 m before it, unbounded)
const FIELD = I.spec.roads.filter(r => r.cls === 'taxiway' || r.cls === 'runway' || r.cls === 'link');
const onField = (x, z) => FIELD.some(r => { for (let k = 0; k + 1 < r.pts.length; k++) if (VI.viSegFoot([x, z], r.pts[k], r.pts[k + 1]).d < r.w / 2 + 1) return true; return false; });
let xtStreet = 0, xtField = 0;
// (WS-531) THE LANE, sampled every quarter second on the trip's drive (not a manoeuvre, above 3 m/s, 25 m clear of a junction
// or a road's end): the body's signed offset off the nearest road's centreline, + to the right of the way it is driven
const laneS = { two: [], one: [] };
const nearJn = (x, z) => Object.values(G.turns).some(T => Math.abs(T.x - x) < 25 && Math.abs(T.z - z) < 25 && Math.hypot(T.x - x, T.z - z) < 25);
function laneSample(q, hdg) {
  let best = null;
  for (const ei of (EG.get(ek(Math.floor(q[0] / CELL), Math.floor(q[2] / CELL))) || [])) {
    const E = G.edges[ei], A = G.nodes[E.a], B = G.nodes[E.b], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1e-12;
    const f = Math.max(0, Math.min(1, ((q[0] - A.x) * dx + (q[2] - A.z) * dz) / l2)), fx = A.x + dx * f, fz = A.z + dz * f, d = Math.hypot(q[0] - fx, q[2] - fz);
    if (!best || d < best.d) best = { d, fx, fz, E };
  }
  if (!best || nearJn(q[0], q[2])) return;
  const side = (q[0] - best.fx) * -Math.sin(hdg) + (q[2] - best.fz) * Math.cos(hdg);   // + right of the heading
  const two = LANE.laneFits(best.E.w, def.foot.half);
  (two ? laneS.two : laneS.one).push(two ? side - LANE.laneOff(best.E.w) : side);
}
while (t < 3600 && !['ARRIVED', 'STUCK', 'IDLE'].includes(D.phase)) {
  // (the start's answer is the island's: facing away from the town at HOME's stand the car may U-turn, or go round by the
  //  taxi route and the runway - 'uturn' or 'replan'. Then the two re-routes BEHIND it, each a U-turn by construction)
  if (did === 0 && odo > 4000) { did = 1; u1 = D.stats.uturns; answers.push(timed(() => D.setDest('HOME'))); }
  if (did === 1 && D.phase === 'DRIVE' && D.stats.uturns > u1 && odo > odo1 + 1200) { did = 2; answers.push(timed(() => D.setDest('mk_hall'))); }
  if (did === 1 && !odo1 && D.phase === 'DRIVE' && D.stats.uturns > u1) odo1 = odo;
  let a = process.hrtime.bigint(); D.step(DT); perf.drv += Number(process.hrtime.bigint() - a);
  if (D.stats.ey != null) { const q0 = car.refPoint(), e = Math.abs(D.stats.ey); if (onField(q0[0], q0[2])) xtField = Math.max(xtField, e); else xtStreet = Math.max(xtStreet, e); }
  a = process.hrtime.bigint(); car.step(DT); perf.car += Number(process.hrtime.bigint() - a); perf.n++;
  t += DT;
  const q = car.refPoint(); odo += Math.hypot(q[0] - last[0], q[2] - last[2]); last = q;
  vmax = Math.max(vmax, car.out.u);
  if (car.out.proxyHit) for (const pb of def.proxy) { const w = car.toWorld(pb); pen = Math.max(pen, W.terrainH(w[0], w[2]) - w[1]); }
  if (t >= nextChk) {
    nextChk = t + 0.25;
    for (const c of car.footprint()) { const o = offRoad(c[0], c[1]); if (o > offMax) { offMax = o; offAt = [q[0], q[2], D.phase]; } if (o > 0.3) offN++; }
    if (D.phase === 'DRIVE' && car.out.u > 3) laneSample(q, car.heading());
    if (TRACK && track.length < 1e5 && (track.length === 0 || t - track[track.length - 1][3] >= 2)) track.push([+q[0].toFixed(1), +q[2].toFixed(1), +car.out.u.toFixed(2), +t.toFixed(1), D.phase]);
  }
}
const end = car.refPoint(), Pm = stopOf(D, G.places.mk_hall), dEnd = Math.hypot(end[0] - Pm.x, end[2] - Pm.z);
const turns = D.log.filter(l => l.what === 'uturn').map(l => l.msg.replace(/: .*/, ''));
{
  const rms = Math.sqrt(D.stats.xtSq / Math.max(1, D.stats.xtN));
  const ok = D.phase === 'ARRIVED' && dEnd < 1 && /^(uturn|replan),uturn,uturn$/.test(answers.join()) && D.stats.uturns >= 2 && odo > 10000 &&
    xtStreet < 2.5 && rms < 0.3 && D.stats.manXt < 0.15 && pen < 0.02 && offMax < 0.6 && !D.log.some(l => l.what === 'stuck');
  row('TRIP', ok, 'HOME -> ' + TOWN.name + ': ' + D.phase + ' in ' + f(t / 60, 1) + ' min, ' + f(odo / 1000, 2) + ' km, ' + f(vmax * 3.6, 0) + ' km/h at most, ' + f(dEnd, 2) + ' m from the stop; setDest ' +
    answers.join(' / ') + '; U-turns: ' + turns.join(', ') + ' (tracked within ' + f(D.stats.manXt * 100, 0) + ' cm); ' + D.stats.windows + ' windows; cross-track ' + f(xtStreet) + ' m max on the streets (the town\'s 90 deg corners; < 2.5), ' + f(xtField) + ' m on the airfield\'s taxiways (the body on the pavement rules there), ' +
    f(rms, 3) + ' m rms; the body\'s corners off the road ' + f(offMax) + ' m at most (' + offN + ' corner-samples past 0.3 m' + (offAt ? ', the worst at ' + f(offAt[0], 0) + ', ' + f(offAt[1], 0) + ' ' + offAt[2] : '') +
    '); the body into the ground ' + f(pen * 1000, 0) + ' mm at most (the sheet\'s box on a junction\'s crease)');
}
// ---- LANE (WS-531): the van keeps to the right, as the AI traffic does; the middle of a single-track road ----
{
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
  const share = (a, tol) => a.length ? a.filter(x => Math.abs(x) <= tol).length / a.length : 0;
  const m2 = med(laneS.two), s2 = share(laneS.two, 0.3), m1 = med(laneS.one.map(Math.abs)), s1 = share(laneS.one, 0.3);
  const DMs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8'), RPs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
  const shared = /makeDriver\(car, G, \{[^}]*lane: window\.PREMISES_GEN/.test(DMs) && /off = PG\.laneOff\(t\.w\)/.test(RPs);
  const Pl = G.places.mk_hall, dLane = D.stopAt ? Math.hypot(D.stopAt[0] - Pl.x, D.stopAt[1] - Pl.z) : 0;
  // (the stop's neighbourhood, printed: the final leg's last 3 points and the places within 20 m of the town hall's)
  const near20 = Object.values(G.places).filter(q => q.id !== 'mk_hall' && Math.hypot(q.x - Pl.x, q.z - Pl.z) < 20).map(q => q.id + ' ' + f(Math.hypot(q.x - Pl.x, q.z - Pl.z), 2) + ' m');
  const tail3 = D.leg && D.leg.poly ? D.leg.poly.slice(-3).map(p => f(Math.hypot(p[0] - Pl.x, p[1] - Pl.z), 2)).join(' / ') : 'none';
  row('LANE', shared && laneS.two.length > 200 && Math.abs(m2) < 0.15 && s2 >= 0.9 && (laneS.one.length < 20 || (m1 < 0.15 && s1 >= 0.9)) && D.stopAt && Math.abs(dLane - (LANE.laneFits(Pl.w, def.foot.half) ? LANE.laneOff(Pl.w) : 0)) < 0.3,
    'on the two-way roads (' + laneS.two.length + ' samples) the body ' + f(m2, 2) + ' m off its lane (the traffic\'s quarter-width, 0.9-1.6 m right of the centreline) at the median, ' + f(s2 * 100, 0) + ' % within 0.3 m (>= 90 %); ' +
    'on the single-track roads (' + laneS.one.length + ') ' + f(m1, 2) + ' m off the middle at the median, ' + f(s1 * 100, 0) + ' % within 0.3 m; the stop in the lane ' + f(dLane, 2) + ' m right of ' + TOWN.name + '\'s place (its road ' + Pl.w + ' m: ' + f(LANE.laneFits(Pl.w, def.foot.half) ? LANE.laneOff(Pl.w) : 0, 2) + '; the leg\'s last 3 points from the town hall\'s place ' + tail3 + ' m; places within 20 m: ' + (near20.join(', ') || 'none') + '); one rule: the drive mode passes it, the AI traffic reads it: ' + (shared ? 'yes' : 'NO'));
}
// ---- PERF ----
{
  const car_ms = perf.car / perf.n / 1e6, drv_ms = perf.drv / perf.n / 1e6, dmax = Math.max(...perf.dest);
  row('PERF', car_ms < 2.5 && drv_ms < 1 && dmax < 3000, 'a 60 Hz frame: the physics ' + f(car_ms, 3) + ' ms (4 substeps), the driver ' + f(drv_ms, 3) + ' ms (' + perf.n + ' frames); setDest ' +
    perf.dest.map(x => f(x, 0) + ' ms').join(' / ') + ' (a route + a U-turn planned)');
}
// ---- RUNWAY (phase 2: "cars on RUNWAYS, including going FROM A ROAD ONTO A RUNWAY (an apron or a taxiway as the link)") ----
// HOME's stand -> runway 31's end (the road, the stand's link, the aeroplane's taxi route, onto the runway), the length of
// 13/31 to runway 13's end, onto 02/20 (its end on 13/31's pavement); every corner of the body on PAVED / GRAVEL every
// quarter second. And Fishing Village: its approach r40 meets the strip at a bank, closed - the answer is 'none', never a
// car driven into it
{
  const car1 = V.makeVehicle(V.vehicleDef(SHEET), W), legs = [];
  let soft = 0, vmax = 0;
  const leg = (from, to, onHard) => {   // (onHard: the airfield legs - every corner of the body on PAVED / GRAVEL)
    const P = G.places[from];
    if (!P || !G.places[to]) { legs.push(from + ' -> ' + to + ': no such place'); return false; }
    car1.place(P.x, P.z, Dr.vehFaceToward(G, P.x, P.z, Math.atan2(P.dz, P.dx), to)); for (let i = 0; i < 30; i++) car1.step(1 / 60);
    const D1 = Dr.makeDriver(car1, G, DRV), a1 = D1.setDest(to);
    let t = 0, nx = 0;
    while (t < 900 && !['ARRIVED', 'STUCK', 'IDLE'].includes(D1.phase)) { D1.step(1 / 60); car1.step(1 / 60); t += 1 / 60; vmax = Math.max(vmax, car1.out.u);
      if (onHard !== false && t >= nx) { nx = t + 0.25; for (const c of car1.footprint()) { const sf = W.surface(c[0], c[1]); if (sf !== 5 && sf !== 6) soft++; } } }
    const e = car1.refPoint(), Q = G.places[to], S1 = stopOf(D1, Q), dE = Math.hypot(e[0] - S1.x, e[2] - S1.z);
    legs.push(G.places[from].name + ' -> ' + Q.name + ': ' + a1 + ', ' + D1.phase + ' ' + f(t, 0) + ' s, ' + f(dE, 2) + ' m off, ' + D1.stats.uturns + ' U-turns, x-track ' + f(D1.stats.xtMax, 2) + ' m');
    return a1 === 'replan' && D1.phase === 'ARRIVED' && dE < 1 && D1.stats.uturns === 0;
  };
  const ok1 = leg('HOME', 'rwy:HOME:1'), ok2 = leg('rwy:HOME:1', 'rwy:HOME:0'), ok3 = leg('rwy:HOME:0', 'rwy:w2:1');
  // Fishing Village (12 Nov, the user: "just join it"): its approach r40 met the strip's terrace at a 5 m step (68 %) - the
  // composer eased a road off its junction over a fixed 7 m; the ease is as long as the climb now (27_premises), r40 as drawn
  // is an even ramp: driven there and back
  const ok4 = leg('HOME', 'rwy:w3:0', false), ok5 = leg('rwy:w3:0', 'HOME', false), r40 = (I.report.closed || []).find(c => c.road === 'r40');
  const rn = (I.report.runways || []).map(r => r.name), lk = (I.report.links || []).filter(l => l.ok).map(l => l.id + ' -> ' + l.to + ' ' + l.m + ' m');
  row('RUNWAY', ok1 && ok2 && ok3 && ok4 && ok5 && soft === 0 && !r40,
    legs.join('; ') + '; ' + f(vmax * 3.6, 0) + ' km/h at most, body corners off hard ground on the airfield legs: ' + soft + ' samples. Runway ends as places: ' + rn.length + ' (' + rn.slice(0, 4).join(', ') + ' ...); stands linked: ' + lk.join(', ') +
    '. Fishing Village\'s approach r40: ' + (r40 ? 'CLOSED at ' + JSON.stringify(r40.at) : 'open (an even ramp onto the strip)') + '; the steep stretches closed island-wide: ' + (I.report.closed || []).length + ' roads');
}
// ---- TOWNOFF: the page's default world - the town switched off (G590: 27_premises TOWN_OFF, world_boot.js's TOWN; the GRAPHICS
// 'town' row or ?town=1 turns it on) takes Cedar Harbour's streets with it: the car's places are HOME's network's only, and
// the drive mode lists the town greyed, saying so (drive_mode.js DM.choices) ----
{
  const PG = C.PREMISES_GEN, raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8'));
  const Dp = PG.dropPlaces(PG.unwrap(raw).rec, PG.TOWN_OFF.drop, PG.TOWN_OFF.keep);
  const W2 = IN.islandWorld('jolene', { premises: JSON.stringify(Dp.rec) }), O2 = W2.premises.overlay;
  const aero2 = W2.aerodromes.map(a => { const s = C.siteOf(a.id); return { id: a.id, name: C.fieldName(a.id, a.name), x: a.x, z: a.z, stand: s && s.stand }; });
  const h2 = aero2.find(a => a.id === 'HOME');
  const I2 = VI.vehIslandSpec(O2.roadGraph(), { rec: W2.premises.rec, toWorld: (x, z) => O2.frame.toWorld(x, z), aerodromes: aero2, sites: [], from: [h2.stand.x, h2.stand.z] });
  const ids = I2.spec.places.map(p => p.id).sort();
  const DMsrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8');
  row('TOWNOFF', !ids.includes('mk_hall') && !ids.includes('mk_sea') && ids.includes('HOME') && /not built at this graphics budget/.test(DMsrc),
    'the town not built (laptop / potato budget, software rendering; ' + Dp.n + ' entries dropped): the car\'s places ' + ids.join(', ') + ' - Cedar Harbour unreachable, the To picker lists it greyed ("not built at this graphics budget"); the town is on by default');
}
// ---- CARPLACES (13 Nov, the user's usable car: "put the car in the garage, roll out, pick a destination, drive there"; "a few
// CAR-ONLY destinations"): the car's own places on HOME's network, a car's To list without the runway ends (the tow's and the
// trailer's), and A GARAGE CAR - the roadster's sheet as tools/car_sheet.js measured its drawing (src/cars/car_roadster.json),
// not the stock pickup - driven by the AI from HOME to the village ----
{
  const want = VI.VI_CAR_PLACES.map(c => c.id), got = want.filter(id => G.places[id]);
  const L0 = Dr.vehGraphLocate(G, G.places.HOME.x, G.places.HOME.z, 0), DA = Dr.vehDijkstra(G, L0.ahead, null), DB = Dr.vehDijkstra(G, L0.behind, null);
  const km = id => Math.min(DA.dist[G.places[id].node], DB.dist[G.places[id].node]) / 1000;
  const reach = got.filter(id => isFinite(km(id)));
  const DMsrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8');
  const noRwy = /p\.kind === 'stop' && p\.what !== 'runway'/.test(DMsrc), useCar = /DM\.useCar = useCar/.test(DMsrc) && /await useCar\(ctx\)/.test(DMsrc);
  const RS = require(path.join(ROOT, 'src/cars/car_roadster.json'));
  const car2 = V.makeVehicle(V.vehicleDef(RS), W), P = G.places.HOME;
  car2.place(P.x, P.z, Dr.vehFaceToward(G, P.x, P.z, Math.atan2(P.dz, P.dx), 'car:village'));
  for (let i = 0; i < 30; i++) car2.step(1 / 60);
  const D2 = Dr.makeDriver(car2, G, DRV); D2.setDest('car:village');
  let t = 0, off = 0, vmax = 0; while (t < 1800 && !['ARRIVED', 'STUCK', 'IDLE'].includes(D2.phase)) { D2.step(1 / 60); car2.step(1 / 60); t += 1 / 60;
    vmax = Math.max(vmax, car2.speed ? Math.abs(car2.speed()) : 0); if (((t * 60) | 0) % 15 === 0) { const e = car2.refPoint(); off = Math.max(off, offRoad(e[0], e[2])); } }
  const e = car2.refPoint(), S2 = stopOf(D2, G.places['car:village']), dV = Math.hypot(e[0] - S2.x, e[2] - S2.z);
  row('CARPLACES', got.length === want.length && reach.length === want.length && noRwy && useCar && D2.phase === 'ARRIVED' && dV < 2 && off < 1,
    'the car\'s own places on HOME\'s network: ' + got.map(id => G.places[id].name + ' ' + f(km(id), 1) + ' km (' + f(G.places[id].off, 0) + ' m off a road)').join(', ') +
    ' (' + reach.length + ' of ' + want.length + ' reachable); the car\'s To list without the runway ends: ' + (noRwy ? 'yes' : 'NO') + '; drive mode takes a given car (useCar): ' + (useCar ? 'yes' : 'NO') +
    '; THE GARAGE ROADSTER (' + (RS.car && RS.car.name || 'car_roadster.json') + ', its measured sheet) HOME -> the village: ' + D2.phase + ' in ' + f(t / 60, 1) + ' min, ' + f(dV, 2) + ' m from the stop, ' +
    f(vmax * 3.6, 0) + ' km/h at most, ' + f(off, 2) + ' m off the road at worst');
}
// ---- CARPARKS (WS-534, the user 22 Dec: "we'll place areas of type car park that will act as the point to reach for the car.
// Maybe you can already use this principle ... starting with the ferry dock"): every parking area of the record is a 'P <where>'
// destination (vehicle_island.js viCarParks: areas within 150 m one car park); the ferry's (a22 + a23, beside the ferry o93 in
// the far-south harbour) is 'P the ferry dock', on HOME's network; the van drives there from HOME and parks INSIDE the lot,
// at its middle, the body on its paving ----
{
  // (O: the composed record's own areas - O.areas; the record itself has them folded)
  const parks = VI.viCarParks(REC, { O }), ids = parks.map(p => p.id), ferry = parks.find(p => p.lot.areas.includes('a22'));
  const onNet = parks.filter(p => G.places[p.id]);
  const L0 = Dr.vehGraphLocate(G, G.places.HOME.x, G.places.HOME.z, 0), DA = Dr.vehDijkstra(G, L0.ahead, null), DB = Dr.vehDijkstra(G, L0.behind, null);
  const km = id => Math.min(DA.dist[G.places[id].node], DB.dist[G.places[id].node]) / 1000;
  let drive = 'not driven', ok = false;
  if (ferry && G.places[ferry.id]) {
    const car3 = V.makeVehicle(V.vehicleDef(SHEET), W), P = G.places.HOME;
    car3.place(P.x, P.z, Dr.vehFaceToward(G, P.x, P.z, Math.atan2(P.dz, P.dx), ferry.id)); for (let i = 0; i < 30; i++) car3.step(1 / 60);
    const D3 = Dr.makeDriver(car3, G, DRV), a3 = D3.setDest(ferry.id);
    let t3 = 0; while (t3 < 3600 && !['ARRIVED', 'STUCK', 'IDLE'].includes(D3.phase)) { D3.step(1 / 60); car3.step(1 / 60); t3 += 1 / 60; }
    const e = car3.refPoint(), dC = Math.hypot(e[0] - ferry.lot.c[0], e[2] - ferry.lot.c[1]);
    const paved = car3.footprint().every(c => W.surface(c[0], c[1]) === 5);
    ok = a3 !== 'none' && D3.phase === 'ARRIVED' && dC < 1.5 && paved;
    drive = 'HOME -> ' + ferry.name + ': setDest ' + a3 + ', ' + D3.phase + ' in ' + f(t3 / 60, 1) + ' min, parked ' + f(dC, 2) + ' m from the lot\'s middle (< 1.5), the body on its paving: ' + (paved ? 'yes' : 'NO');
  }
  // (WS-541 zones, the user 23 Dec: 'the parking areas will give the location their names' and every car_park zone is a place
  // of its own): with zones the ferry's is named by its zone ('Ferry dock'), and the 52 zones include spots on strips no road
  // reaches - those are reported, not required. Required on the network: every car park that was a painted parking lot before
  // the zones (a15, the ferry's a22 + a23, a60: the areas with parking marks), as before
  const zoneMode = VI.viZoneMode(REC, O), AR = (REC.layers && REC.layers.areas && REC.layers.areas.length) ? REC.layers.areas : (O && O.areas) || [];
  const lotIds = new Set(AR.filter(a => a && a.props && a.props.marks && a.props.marks.kind === 'parking').map(a => a.id));
  const must = parks.filter(p => p.lot.areas.some(id => lotIds.has(id))), mustOn = must.filter(p => G.places[p.id]);
  // (REDS: count, don't drop) every car-park zone OFF the network must be one no road comes within its reach of (viCarParks'
  // max, 80 m: vehicle_island.js places a stop only that close) - so none falls off by a fault; the ones on a road network of
  // their own (no way from HOME by road: Copperhead's streets, the mountain strips' tracks) are counted apart
  // (the reach is measured on HOME's road network, as vehicle_island.js does - its report's off; a road of another network beside a
  // zone (the mountain tracks, the town's lanes) does not bring it on: reachDrive 1 read 0 m to those and failed nine)
  const RP = Object.fromEntries(((I.report && I.report.places) || []).map(r => [r.id, r]));
  const offNet = parks.filter(p => !G.places[p.id]).map(p => { const r = RP[p.id]; return { p, d: r && r.off != null ? r.off : (r ? Infinity : -1), max: p.max != null ? p.max : 80 }; });
  const offBad = offNet.filter(o => !(o.d > o.max));
  // (A0 25 Dec: a car park beside a road of the car's network that the car cannot reach goes red) - vehicle_island.js counts a
  // network through its closed steep stretches (> 45 % over 6 m, TOW-LAUNCH), the router does not: a car park on HOME's network
  // the car cannot reach must be cut off by those stretches ALONE (reachable with them opened) and greyed in the To menu (' - no
  // drivable road there', the user 13 Nov); cut off for any other reason, it fails by name
  const unreach = parks.filter(p => G.places[p.id] && !isFinite(km(p.id)));
  const Gop = Object.assign({}, G, { edges: G.edges.map(E => E.closed ? Object.assign({}, E, { closed: false }) : E) });
  const DAo = Dr.vehDijkstra(Gop, L0.ahead, null), DBo = Dr.vehDijkstra(Gop, L0.behind, null);
  const kmOpen = id => Math.min(DAo.dist[G.places[id].node], DBo.dist[G.places[id].node]) / 1000;
  const unBad = unreach.filter(p => !isFinite(kmOpen(p.id)));
  const greys = /label: p\.name \+ ' - no drivable road there', ok: false/.test(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8'));
  row('CARPARKS', !!ferry && ferry.name === (zoneMode ? 'Ferry dock' : 'P the ferry dock') && (zoneMode ? must.length >= 3 && mustOn.length === must.length && !offBad.length && !unBad.length && (!unreach.length || greys) : onNet.length === parks.length) && parks.length >= 3 && ok,
    (zoneMode ? 'zones: the painted lots on the network ' + mustOn.length + ' of ' + must.length + ' (' + must.map(p => p.lot.areas.join('+')).join(', ') + '), all the car parks ' + onNet.length + ' of ' + parks.length + ' on it; off it ' + offNet.length + ', each farther from HOME\'s road network than its reach (the island\'s report): ' + (offBad.length ? 'NO - ' + offBad.map(o => o.p.name + ' ' + f(o.d, 0) + ' m').join(', ') : 'yes') + ' (' + offNet.map(o => o.p.name + ' ' + f(o.d, 0) + ' m').join(', ') + '); on HOME\'s network but not reachable by car ' + unreach.length + ', each cut off only by a closed steep stretch: ' + (unBad.length ? 'NO - ' + unBad.map(p => p.name).join(', ') : 'yes') + ' (' + unreach.map(p => p.name + (isFinite(kmOpen(p.id)) ? ' ' + f(kmOpen(p.id), 1) + ' km with the slopes opened' : ' NOT even then')).join(', ') + '), greyed in the To menu: ' + (greys ? 'yes' : 'NO') + '; ' : '') +
    'car parks on the map: ' + parks.map(p => p.name + ' (' + p.lot.areas.join('+') + (G.places[p.id] ? ', ' + f(km(p.id), 1) + ' km, ' + f(G.places[p.id].off, 0) + ' m off a road' : ', NOT on the network') + ')').join('; ') + '; ' + drive);
}
// ---- ZONES (WS-541's time; the user 23 Dec: "All reachable areas in the menus should have a parking spot, even if it's a small
// invisible circle. That's how we will define the locations, and the parking areas will give the location their names" and
// "Categorize the car possible locations because it becomes a lot"): on a record carrying * World's zones (a copy of this one
// given five car_park zones - a22 as 'Ferry dock', four small invisible circles - one plane_park zone and a parking-marked area
// with no zone), every car_park zone is a destination of its own, named by it, in its category; nothing else is listed (the
// plane_park, the bare parking marks, the fields' stands, the town, the sites stay off the menus - the fields' stands stay in
// the graph for the tow); the menus read them grouped (the drive mode's To picker in <optgroup>s, the start chooser's headers) ----
{
  const RAW = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8')), rz = RAW.rec || RAW, A = rz.layers.areas, home = (W.aerodromes || []).find(q => q.id === 'HOME');
  const fuel = (rz.layers.sites || []).find(s => s.at && Math.hypot(s.at.x - home.x, s.at.z - home.z) > 2000 && Math.hypot(s.at.x - home.x, s.at.z - home.z) < 4000) || { at: { x: home.x + 2500, z: home.z } };
  // (zones-1 gave the fixture its 52 zones: the record of six is built on it with those taken off first)
  for (const q of A) if (q && q.props) delete q.props.zone;
  const a22 = A.find(q => q.id === 'a22'); a22.name = 'Ferry dock'; a22.props.zone = { type: 'car_park' };
  const circ = (id, name, x, z, type, cat) => A.push({ id, name, round: { c: [x, z], r: 6 }, poly: [[x - 6, z], [x, z - 6], [x + 6, z], [x, z + 6]], props: { zone: Object.assign({ type }, cat ? { cat } : {}) } });
  circ('zt1', 'Jolene AFB 13/31', home.x + 60, home.z + 40, 'car_park');
  circ('zt2', 'Jolene Island fuel storage', fuel.at.x, fuel.at.z, 'car_park');
  circ('zt3', 'Mini-mart', fuel.at.x + 30, fuel.at.z, 'car_park');
  circ('zt4', 'Lighthouse', fuel.at.x - 30, fuel.at.z, 'car_park');
  circ('zt5', 'Glider pad', home.x + 90, home.z, 'plane_park');
  circ('zt6', 'Odd lot', fuel.at.x, fuel.at.z + 30, 'car_park', 'landmark');   // (* World's short cat)
  const P = VI.viCarParks(rz, { aero: W.aerodromes }), by = Object.fromEntries(P.map(p => [p.name, p]));
  const want = { 'Ferry dock': 'Harbour & water', 'Jolene AFB 13/31': 'Airfields', 'Jolene Island fuel storage': 'Utilities', 'Mini-mart': 'Town & shops', 'Lighthouse': 'Harbour & water', 'Odd lot': 'Landmarks' };
  const named = Object.keys(want).every(n => by[n] && by[n].cat === want[n] && by[n].zone) && P.length === Object.keys(want).length && !P.some(p => /^P /.test(p.name));
  // the graph from that record: the menus' filter
  const Wz = IN.islandWorld('jolene', { premises: JSON.stringify(RAW) }), Iz = VI.vehIslandFromWorld(Wz, H), Gz = Dr.vehRoadGraph(Iz.spec);
  const listed = Object.values(Gz.places).filter(p => p.kind === 'stop' && p.what !== 'runway' && p.zone), stands = Object.values(Gz.places).filter(p => p.what === 'field');
  const DMsrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8'), APPs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'), SCs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'start_chooser.js'), 'utf8');
  const wired = /const carDest = \(G1, p\) => p\.kind === 'stop' && p\.what !== 'runway' && \(!G1\.zones \|\| p\.zone\)/.test(DMsrc) && /G = vehRoadGraph\(I\.spec\); G\.zones = !!I\.zones/.test(DMsrc)
    && /createElement\('optgroup'\)/.test(APPs) && /group: p\.cat/.test(APPs) && /const groupOf = x => x\.group \|\| GROUP\[x\.mode\]/.test(SCs);
  // (zones-1 gave the shipped record its zones: 'a record without zones reads the parking marks as before' is held on a copy of
  // it with every zone taken off, the record as it was before WS-541)
  const AR0 = ((REC.layers && REC.layers.areas && REC.layers.areas.length) ? REC.layers.areas : (O && O.areas) || []).map(a => { const b = JSON.parse(JSON.stringify(a)); if (b.props) delete b.props.zone; return b; });
  const REC0 = Object.assign({}, REC, { layers: Object.assign({}, REC.layers, { areas: AR0 }) });
  const np = VI.viCarParks(REC0, { O }), noZone = VI.viZoneMode(REC0, O) === false && np.length >= 3 && np.every(p => /^P /.test(p.name));
  row('ZONES', named && Iz.zones === true && listed.length >= 5 && stands.length > 0 && wired && noZone,
    'a record with zones: ' + P.map(p => p.name + ' [' + p.cat + ']').join(', ') + ' (want ' + Object.keys(want).length + ', each named by its zone, no "P "' + (named ? '' : ' - WRONG') + '); the plane_park and the bare parking marks left out; ' +
    'its graph: zones ' + Iz.zones + ', ' + listed.length + ' zone places on the network, ' + stands.length + ' field stands kept for the tow (off the menus); the menus read it (drive_mode carDest, the To picker\'s optgroups, the start chooser\'s headers): ' + (wired ? 'yes' : 'NO') +
    '; the record with its zones taken off: the parking-marks read as before: ' + (noZone ? 'yes' : 'NO'));
}
// ---- PAGE: the drive mode's wiring, by its source (the browser rig is tools/drive_shot.js) ----
{
  const B = require(path.join(ROOT, 'tools', 'build.js'));
  const lazy = B.MANIFEST.lazy.map(([d, f]) => d + '/' + f);
  const want = ['src/cars/cars_car.js', 'src/vehicle/vehicle.js', 'src/vehicle/vehicle_drive.js', 'src/vehicle/vehicle_island.js', 'src/viewer/drive_mode.js'];
  const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  const hooks = { loop: /driveOn\(\); if \(DM\) DM\.frame\(pc\.steps\)/, target: /target\.fromArray\(driveOn\(\)\.target\(\)\)/, camera: /DMc\.tailAxis\(\)/,
    hud: /if \(DM\) \{ DM\.hud\(\); return; \}/, map: /DMm\.drawOnMap\(/, trip: /if \(DM\) return DM\.trip\(\)/, picker: /DM\.setDest\(id\); flRender\(\)/,
    pause: /DM\.paused = !!on/, restart: /DM\.restart\(\); return;/, refill: /FLYDIY_DEST_REFILL = /, entry: /DRIVE_Q\) setTimeout\(\(\) => DRIVE\.enter\(\)/ };
  const fnSrc = name => { const s = APP.indexOf('  function ' + name + '('), e = APP.indexOf('\n  }', s); return APP.slice(s, e + 4); };
  // Exercise the pause menu against the drive's actual state: the plane solver is held even while the car moves.
  const getFunction = name => {
    const start = APP.indexOf('  function ' + name + '(');
    const end = APP.indexOf('\n  }', start);
    return APP.slice(start, end + 4);
  };
  const pauseMenu = new Function(getFunction('gmHold') + getFunction('gmOpen') + `
    const PREM = { open: false };   // (SCENERY-EDIT-OPEN 4d7479d49a: gmHold keeps the editor's hold when it is open - closed here, as on a drive)
    let gmPanel = { hidden: true, querySelector: () => null, classList: { remove() {} } };
    let gmHeld, gmAsk, gmPageK, gmBtn, gmOpener, inGarage = false, running = false, userPaused = false;
    const gmRender = () => {}, gmPlace = () => {}, gmPageDrop = () => {};
    const drive = { paused: false };
    const gmFlying = () => true, driveOn = () => drive;
    gmOpen(true); const held = drive.paused;
    gmOpen(false); const resumed = !drive.paused;
    drive.paused = userPaused = true;
    gmOpen(true); gmOpen(false);
    return held && resumed && drive.paused && !running;
  `)();
  row('CAR-PAUSE', pauseMenu, 'menu holds the moving car, resumes it, and preserves a prior pause');
  const driveSrc = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8');
  row('CAR-SWITCH', /drive\.leave\(\)/.test(getFunction('driveToShed')) && /if \(drive\) driveToShed\(drive\);/.test(getFunction('enterGarage')) &&   // (hotfix 165: the leave moved to driveToShed - G1490 holds no block ahead of the rest)
    /garageScene\(\)\.add\(craft\)/.test(getFunction('enterGarage')) &&
    /rig = carCtx = sheet = def = car = D = null/.test(driveSrc) &&
    /aeroApplySpecDecals\(THREE, genSpec\)/.test(getFunction('setAircraft')),
    'return to the garage drops the drive rig, puts the aircraft and crew back in the shed, and uses the selected aircraft decals');
  // B.1 (the user 23 Dec, the car's shared UI): THE DRIVER'S EYE - the view key cycles chase / cockpit / orbit while driving, the
  // cockpit is the head camera at DM.eyeLoc (the sheet's driver_eye, else estimated off the drawing): every stock car's eye inside
  // its body box, on the driver's side, above the CG; the Conquer's the measured one
  {
    const m = driveSrc.match(/  DM\.EYE_K = [^\n]+\n  DM\.eyeOf = sh => \{[\s\S]*?\n  \};\n/);
    const bad = []; let n = 0, measured = false;
    if (m) {
      const DM = {}; new Function('DM', m[0])(DM);
      for (const f of fs.readdirSync(path.join(ROOT, 'src', 'cars')).filter(f => /^car_.*\.json$/.test(f))) {
        const sh = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'cars', f), 'utf8')); if (!sh.wheels || !sh.box) continue;
        const e = DM.eyeOf(sh), p = e.p, B = sh.box, cg = (sh.estimates || {}).cg || [0, 0, 0]; n++;
        if (f === 'car_conquer.json') measured = !e.est;
        if (!(p[0] > B.lo[0] && p[0] < B.hi[0] && p[1] > cg[1] + 0.3 && p[1] < B.hi[1] && p[2] < 0 && p[2] > B.lo[2])) bad.push(f + ' ' + p.map(v => v.toFixed(2)).join(','));
      }
    }
    const cyc = /DMn\.eyeLoc && DMn\.eyeLoc\(\) \? \['chase', 'cockpit', 'orbit'\]/.test(getFunction('flCamNext'));
    const placed = /cam\.mode === 'cockpit' && DMc\)[\s\S]{0,200}DMc\.eyeLoc\(\)[\s\S]{0,200}headCam\.update\(/.test(APP);
    row('CAR-VIEW', !!m && n >= 4 && !bad.length && measured && cyc && placed, 'the driver\'s eye: ' + n + ' stock cars, ' + (bad.length ? 'OUT of the body: ' + bad.join(' | ') : 'each inside its body, the driver\'s side, over the CG') +
      '; the Conquer\'s measured: ' + (measured ? 'yes' : 'NO') + '; the view key cycles chase/cockpit/orbit driving: ' + (cyc ? 'yes' : 'NO') + '; the head camera placed there: ' + (placed ? 'yes' : 'NO'));
  }
  // B.1 fix (24 Dec: the boat-tail roadster's cockpit view stood inside its bonnet - the estimate is a closed van's): A GARAGE CAR
  // LOOKS OUT OF ITS SEATED PILOT'S EYE - car_sheet_core's sheet carries cameras.driver_eye from the crew layer's CAGE_CREW_EYE,
  // walked into the rig's frame (the body's quarter turn about y and its drop to the ground: garage (x, y, z) -> (z, y - ground,
  // -x)); eyeOf takes a sheet's driver_eye as measured; the rig hands the pilot's own meshes over, the drive keeps them, eyeLoc
  // returns them and the head camera hides them while it looks out (and gives them back after); no pilot: the estimate stands
  {
    const CS = fs.readFileSync(path.join(ROOT, 'src', 'vehicle', 'car_sheet_core.js'), 'utf8');
    const rot = /body\.rotation\.y = Math\.PI \/ 2; body\.position\.y = -ground;/.test(CS);
    const map = /const EYE = W\.CAGE_CREW_EYE;[\s\S]{0,200}applyMatrix4\(inv\);\n\s*sheet\.cameras = \{ driver_eye: \[\+v\.z\.toFixed\(4\), \+\(v\.y - ground\)\.toFixed\(4\), \+\(-v\.x\)\.toFixed\(4\)\]/.test(CS);
    // the quarter turn about y, as three.js makes it (x' = x cos + z sin, z' = -x sin + z cos at +90 deg): (x, y, z) -> (z, y, -x)
    const q = (x, y, z) => [x * Math.cos(Math.PI / 2) + z * Math.sin(Math.PI / 2), y, -x * Math.sin(Math.PI / 2) + z * Math.cos(Math.PI / 2)];
    const qq = q(0.3, 1.1, -0.8), turn = Math.abs(qq[0] + 0.8) < 1e-9 && Math.abs(qq[2] + 0.3) < 1e-9;
    const m = driveSrc.match(/  DM\.EYE_K = [^\n]+\n  DM\.eyeOf = sh => \{[\s\S]*?\n  \};\n/);
    let meas = false; if (m) { const DM = {}; new Function('DM', m[0])(DM);
      const e = DM.eyeOf({ wheels: { a: { centre: [0] }, b: { centre: [2] } }, box: { lo: [0, 0, -0.5], hi: [3, 1, 0.5] }, cameras: { driver_eye: [0.9, 0.8, 0] } });
      meas = !e.est && e.p.join() === '0.9,0.8,0'; }
    const heads = /heads && heads\.has\(o\)\) hd\.push\(m\)/.test(CS) && /return \{ g, wheels, heads: hd,/.test(CS) && /W\.CAGE_CREW_EYE && W\.CAGE_CREW_EYE\.heads/.test(CS) &&
      /heads: rig\.heads \|\| \[\]/.test(APP) && /heads: ctx\.heads \|\| null/.test(driveSrc) && /heads: \(carCtx && carCtx\.heads\) \|\| null/.test(driveSrc);
    const hide = /dmHidHeads = L\.heads\.filter\(h => h\.visible\); for \(const h of dmHidHeads\) h\.visible = false;/.test(APP) &&
      /if \(dmHidHeads && !\(cam\.mode === 'cockpit' && DMc\)\) \{ for \(const h of dmHidHeads\) h\.visible = true; dmHidHeads = null; \}/.test(APP);
    row('CAR-EYE-SEAT', rot && map && turn && meas && heads && hide, 'a garage car looks out of its seated pilot\'s eye: the eye walked into the rig frame ' + (rot && map && turn ? 'yes' : 'NO') +
      '; a sheet\'s driver_eye taken as measured ' + (meas ? 'yes' : 'NO') + '; the pilot\'s meshes handed to the head camera ' + (heads ? 'yes' : 'NO') + ', hidden while it looks out and given back ' + (hide ? 'yes' : 'NO'));
  }
  // B.1: THE DRIVE IN THE FLIGHT LOG - driving, the recorder's row is the car's (place, speed, heading, hands, 'drive:<phase>'),
  // a drive's start a 'flight' event saying the car, the driver's phase changes 'drive' events: a bug mark reads the drive
  {
    const rec = /DM\.rec = \(\) => \{[^\n]*\n[^\n]*pos: car\.refPoint\(\), V: o\.V, hdg: o\.hdg, phase:/.test(driveSrc);
    const ev = /FR\.event\('drive', null, \{ phase: D\.phase/.test(driveSrc);
    const row_ = /R\.phase = 'drive:' \+ dr\.phase; R\.spd = \+dr\.V/.test(APP) && /R\.newFlight = true; \}/.test(APP);
    const pos = /FR\.end\(true, frCg\(cg\)\)/.test(APP) && /const frCg = cg => \{ const DMr = driveOn\(\), dr = DMr && DMr\.rec \? DMr\.rec\(\) : null; return dr \? dr\.pos : cg; \}/.test(APP);
    const fl = /drive: \(\(\) => \{ const DMr = driveOn\(\)[^\n]*car: dr\.car, from: dr\.from, to: dr\.to/.test(APP);
    row('CAR-LOG', rec && ev && row_ && pos && fl, 'the drive in the flight log: the car\'s state (DM.rec) ' + (rec ? 'yes' : 'NO') + ', the row the car\'s while driving ' + (row_ ? 'yes' : 'NO') +
      ', its place ' + (pos ? 'yes' : 'NO') + ', the start a flight event naming the car ' + (fl ? 'yes' : 'NO') + ', the phases as drive events ' + (ev ? 'yes' : 'NO'));
  }
  // WS-532 (the user 22 Dec: "the UI options of the normal game are not available, like change view, screenshots"): the corner
  // buttons (map, view, photo, minimap) are not hidden while driving, and the photo HOLDS the car (the aeroplane's running is
  // false the whole drive: the van drove on under the shutter) and lets it go after - photoBegin / photoEnd run on stubs
  {
    const CSS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'flight.css'), 'utf8');
    const cornOff = /body\.driveMode[^{}]*\.flCornB[^{}]*\{[^}]*display\s*:\s*none/.test(CSS.replace(/\/\*[\s\S]*?\*\//g, ''));
    const i0 = APP.indexOf('    const photoBegin = () => {'), i1 = APP.indexOf('    photoHook = on =>', i0);
    let held = false, resumed = false, keptPause = false;
    if (i0 > 0 && i1 > i0) {
      const mkEnv = paused => {
        const drive = { paused };
        const src = 'let photoOn = false, photoWas = null, photoIdleT = 0, running = false, userPaused = false, inGarage = false;' +
          'const cam = { mode: "chase", fov: 60 }, camera = { fov: 60, updateProjectionMatrix() {} }, garageFov = 50;' +
          'const shotBack = {}, pBar = { hidden: true, classList: { remove() {} } }, document = { body: { classList: { remove() {} } } }, window = {};' +
          'const photoIdleArm = () => {}, photoBuild = () => {}, flCamMode = () => {}, flSave = () => {}, flApplyFov = () => {}, clearTimeout = () => {};' +
          'const driveOn = () => drive, PREM = { open: false };' + fnSrc('gmHold') + APP.slice(i0, i1) + 'photoBegin(); const h = drive.paused; photoEnd(); return [h, drive.paused];';
        return new Function('drive', '$', src)(drive, () => null);
      };
      const A = mkEnv(false), B = mkEnv(true);
      held = A[0] === true; resumed = A[1] === false; keptPause = B[0] === true && B[1] === true;
    }
    // (the user 23 Dec: "Pause should also pause the vehicle" - a paused drive holds the world's clocks: FLYDIY_HELD, read by
    //  render_world for the traffic, the sea, the trees, follows the drive's pause while it drives, the aeroplane's otherwise)
    const hs = APP.match(/\{ const DMh = driveOn\(\); if \(typeof window !== 'undefined'\) window\.FLYDIY_HELD = ([^;]+); \}/);
    let worldHeld = false;
    if (hs) { const f = new Function('inGarage', 'DMh', 'running', 'userPaused', 'return ' + hs[1] + ';');
      worldHeld = f(false, { paused: true }, true, false) === true && f(false, { paused: false }, false, true) === false && f(false, null, false, true) === true && f(false, null, true, false) === false && f(true, { paused: true }, false, true) === false; }
    // (the top bar's Route chip follows the car's own From -> To each tick while it drives: run the tick's line on a stand-in
    //  drive whose To changes without the picker - the loop's leg home - and the chip's value must say the new To)
    const rs = APP.match(/\{ const DMr = driveOn\(\), rv = \$\('flRouteV'\); if \(DMr && rv\) \{ const tr = DMr\.trip\(\); if \(rv\.textContent !== tr\) rv\.textContent = tr; \} \}/);
    let routeLive = false;
    if (rs) { const rv = { textContent: 'Jolene AFB 13/31 → Cedar Harbour' }, dm = { trip: () => 'P the ferry dock → Jolene AFB 13/31' };
      new Function('driveOn', '$', rs[0])(() => dm, () => rv); const ok1 = rv.textContent === dm.trip();
      const rv2 = { textContent: 'Home base → Circuit' }; new Function('driveOn', '$', rs[0])(() => null, () => rv2);
      routeLive = ok1 && rv2.textContent === 'Home base → Circuit'; }
    row('CAR-UI', !cornOff && held && resumed && keptPause && worldHeld && routeLive, 'driving, the corner buttons (map, view, photo, minimap) ' + (cornOff ? 'HIDDEN by a driveMode rule' : 'stay') +
      '; the photo holds the moving car: ' + (held ? 'yes' : 'NO') + ', lets it go after: ' + (resumed ? 'yes' : 'NO') + ', a car the user paused stays paused: ' + (keptPause ? 'yes' : 'NO') + '; a paused drive holds the world (FLYDIY_HELD: its traffic, sea, trees): ' + (worldHeld ? 'yes' : 'NO') +
      '; the Route chip follows the car\'s To while driving (a loop\'s leg home), the flight\'s otherwise: ' + (routeLive ? 'yes' : 'NO'));
  }
  // B.2 (WS-542; the user 23 Dec through A0: "no flight verdicts or wing lines on a car"): A CAR CARD ON THE STAND shows
  // the car's own sheet - the plaque the car's weight (the build's ledger less the wings, bracing and tail, plus the
  // chassis: car_sheet_core carLedger, the very rule the drive sheet runs on) and its drive, no wing / speeds / circuit
  // verdict; the bench no test and no seal. The drive sheet stays as it was (re-derived here by the old loop, on a real
  // bake of the roadster card) and the aeroplane's path is untouched (the car branch only on carBuild())
  {
    const CS = require(path.join(ROOT, 'src', 'vehicle', 'car_sheet_core.js'));
    const BJ = require(path.join(ROOT, 'tools', '_bake_joined.js')), { C: CC } = BJ.loadPanel();
    let same = false, leftOk = false, sumOk = false, msg = '';
    try {
      const bj = BJ.bakeCard('roadster'), sp = bj.spec, L = CC.buildGen(sp).parts.ledger, CL = CS.carLedger(L, sp);
      const sheet = CS.sheetFromBake(bj, CC, { key: 'roadster' });
      // the old loop (before B.2), verbatim in effect: the ledger less NOT_A_CAR, every row with mass
      let m0 = 0; const it0 = [];
      for (const k in L) { if (['wings', 'bracing', 'tail'].includes(k) || !(L[k].mass > 0)) continue; m0 += L[k].mass; it0.push([k, +L[k].mass.toFixed(1)]); }
      const E = (sp.engines && sp.engines[0]) || {}, CU = E.custom && E.custom.powerW > 0 ? E.custom : null, PP = (CC.POWERPLANTS || {})[E.type] || {};
      const pw0 = CU ? CU.powerW : (PP.engine && PP.engine.powerW) || 0;
      same = JSON.stringify(sheet.estimates.ledger) === JSON.stringify(it0) && Math.abs(sheet.estimates.mass_kg - +(m0 + CS.carRows(sp).chassisKg).toFixed(1)) < 1e-9 &&
             sheet.engine.powerW === pw0;
      const all = Object.keys(L).reduce((s, k) => s + (L[k].mass > 0 ? L[k].mass : 0), 0);
      leftOk = ['wings', 'bracing', 'tail'].every(k => CL.left.some(r => r[0] === k && r[1] > 0)) && !CL.items.some(r => ['wings', 'bracing', 'tail'].includes(r[0]));
      sumOk = Math.abs(CL.total - (all - CL.left.reduce((s, r) => s + L[r[0]].mass, 0) + CL.chassisKg)) < 1e-6 && Math.abs(CL.total - sheet.estimates.mass_kg) < 0.051 &&
              Math.abs(CL.empty + CL.payload - CL.total) < 1e-9;
      msg = 'the roadster: ' + CL.total.toFixed(1) + ' kg on the road (empty ' + CL.empty.toFixed(0) + ', chassis ' + CL.chassisKg + '), left out ' +
            CL.left.map(r => r[0] + ' ' + r[1]).join(' / ') + ' kg; the drive sheet as before (the old loop): ' + (same ? 'yes' : 'NO');
    } catch (e) { msg = 'the roadster bake THREW: ' + e.message; }
    const BEN = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'bench.js'), 'utf8');
    const dcp = getFunction('drawCarPlaque') || '', dp = getFunction('drawPlaque') || '';
    const plaque = /const car = curKey === 'gen' && inGarage && carBuild\(\);/.test(dp) && /if \(car\) \{ box\.classList\.remove\('stale'\); drawCarPlaque\(\); return; \}/.test(dp) &&
      /C\.carLedger\(def && def\.parts && def\.parts\.ledger, genSpec\)/.test(dcp) && /C\.carEngine\(genSpec/.test(dcp) &&
      !/R\('(area|loading|aspect|stall|cruise|climb|take-off run|best L\/D)'/.test(dcp) && !/flyableCircuit|shakeOf/.test(dcp);
    const bench = /isCar: \(\) => carBuild\(\)/.test(APP) && /const usable = t => !!\(t\.run \|\| t\.start\) && !\(typeof api\.isCar === 'function' && api\.isCar\(\)\)/.test(BEN) &&
      /if \(typeof api\.isCar === 'function' && api\.isCar\(\)\) \{\s*rows\.innerHTML = [^\n]*A CAR/.test(BEN);
    const coreFree = !fs.readdirSync(path.join(ROOT, 'src', 'core')).some(n => /carLedger|carEngine/.test(fs.readFileSync(path.join(ROOT, 'src', 'core', n), 'utf8')));
    row('CAR-CARD', same && leftOk && sumOk && plaque && bench && coreFree, msg + '; the plaque the car\'s own (its weight, its drive, no wing / speeds / circuit verdict): ' +
      (plaque ? 'yes' : 'NO') + '; the bench runs no flight test on a car: ' + (bench ? 'yes' : 'NO') + '; no core file reads the car rule (every aeroplane as built): ' + (coreFree ? 'yes' : 'NO'));
  }
  row('CAR-LIVERY', /liveryRoot: ctx\.liverySpec \? ctx\.mesh/.test(driveSrc) &&
    /aeroSetCraft\(THREE, carRoot\.matrixWorld/.test(APP),
    'the normal decal projector uses the moving car mesh in the garage axes');

  const miss = Object.keys(hooks).filter(k => !hooks[k].test(APP));
  const core = B.MANIFEST.core.some(n => /vehicle|drive_mode|cars?[_/]/i.test(n));
  if (!/body\.driveMode #flNotice, body\.driveMode #bSkip/.test(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'flight.css'), 'utf8'))) miss.push('css (the aeroplane\'s verbs off while driving)');
  row('PAGE', want.every(w => lazy.includes(w)) && !miss.length && !core,
    'lazy: ' + want.filter(w => lazy.includes(w)).length + ' of ' + want.length + ' files in MANIFEST.lazy, none in MANIFEST.core; app.js hooks ' + (Object.keys(hooks).length - miss.length) + ' of ' + Object.keys(hooks).length + (miss.length ? ' (missing: ' + miss.join(', ') + ')' : ' (loop, target, camera, hud, map, trip, picker, pause, restart, refill, ?drive=1)'));
}
if (TRACK) fs.writeFileSync(TRACK, JSON.stringify({ track, log: D.log, places: Object.values(G.places).map(p => ({ id: p.id, name: p.name, x: p.x, z: p.z })), joins: I.report.joins }));
console.log('GATE DRIVE-TRIP: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
