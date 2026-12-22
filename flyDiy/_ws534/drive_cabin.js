// WS-534 (WIP): the van (the drive mode's driver: the lane, no traffic) from HOME to 'P the trapper cabin' on the record as it is
'use strict';
require(require('path').join(__dirname, '..', 'tools', '_core_math_global.js'));   // (T41b: CORE_MATH before 27_premises alone)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js'));
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js')), Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js')), VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js'));
const LANE = require(path.join(ROOT, 'src/core/27_premises.js')), SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const H = { siteOf: C.siteOf, fieldName: C.fieldName, town: { id: 'mk_hall', site: 'mk_hall', name: 'Cedar Harbour' }, from: [C.siteOf('HOME').stand.x, C.siteOf('HOME').stand.z] };
const I = VI.vehIslandFromWorld(W, H), G = Dr.vehRoadGraph(I.spec);
const parks = VI.viCarParks(W.premises.rec);
console.log('car parks: ' + parks.map(p => p.id + ' ' + p.name + (G.places[p.id] ? ' (on the network, ' + G.places[p.id].off.toFixed(0) + ' m off a road)' : ' NOT on the network')).join('; '));
const cab = parks.find(p => p.lot.areas.includes('a79'));
if (!cab || !G.places[cab.id]) { console.log('FAIL the cabin car park is not a place'); process.exit(1); }
const car = V.makeVehicle(V.vehicleDef(SHEET), W), P = G.places.HOME;
car.place(P.x, P.z, Dr.vehFaceToward(G, P.x, P.z, Math.atan2(P.dz, P.dx), cab.id)); for (let i = 0; i < 30; i++) car.step(1 / 60);
const D = Dr.makeDriver(car, G, { vCruise: 25, aLatWide: 3, lane: LANE }), a = D.setDest(cab.id);
let t = 0, odo = 0, last = car.refPoint(), soft = 0, nx = 0;
while (t < 3600 && !['ARRIVED', 'STUCK', 'IDLE'].includes(D.phase)) {
  D.step(1 / 60); car.step(1 / 60); t += 1 / 60;
  const q = car.refPoint(); odo += Math.hypot(q[0] - last[0], q[2] - last[2]); last = q;
}
const e = car.refPoint(), dC = Math.hypot(e[0] - cab.lot.c[0], e[2] - cab.lot.c[1]);
const surf = car.footprint().map(c => W.surface(c[0], c[1]));
const ok = a !== 'none' && D.phase === 'ARRIVED' && dC < 1.5 && surf.every(s => s === 5 || s === 6);
console.log((ok ? 'ok   ' : 'FAIL ') + 'HOME -> ' + cab.name + ': setDest ' + a + ', ' + D.phase + ' in ' + (t / 60).toFixed(1) + ' min, ' + (odo / 1000).toFixed(1) + ' km, parked ' + dC.toFixed(2) +
  ' m from the lot\'s middle, the body on surfaces ' + surf.join(',') + ' (5 paved / 6 gravel); x-track ' + D.stats.xtMax.toFixed(2) + ' m max; U-turns ' + D.stats.uturns);
console.log(D.log.slice(-6).map(l => l.t + ' ' + l.what + ': ' + l.msg).join('\n'));
process.exit(ok ? 0 : 1);
