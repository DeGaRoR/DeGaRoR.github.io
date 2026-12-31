#!/usr/bin/env node
// _rwycone_census.js - WHAT SOLID THING STANDS IN A CLIMB-OUT (WS-811, A0 28 Dec; not a gate row). RWYSRC-1 keeps the viewer's streamed
// houses, masts and cars out of the runway model (they load with the page); A0: "streamed houses and masts are real things a plane can
// hit. Where they stand is fixed data ... list every strip with a house, mast or hangar inside the climb-out cone, with its height
// against the plane's path, C172 and DC-3". This reads the SHIPPED record the page streams from - the cooked places (premises_packs.json,
// media/world/<island>/premises/p_*.bin: houses, outbuildings, items with their props, cars, boats, placed objects, parked aeroplanes),
// GATE TAXICLEAR's own reader (_taxiclear_lib islandObstacles) - and for every land aerodrome, both ways, every one inside the climb-out
// cone of siteRunwayModel (straight past the far end out to 1500 m, the strip's half width + its 25 m shoulder + the canopy's 20 m
// either side). Masts are not in the record: scenery_life places them clear of every runway's funnel (150 m either side, 600 m past
// the ends) by construction.
// The plane's path (WS-809's law, as the plan flies it): from the start end, the run to lift-off at 1.25 Vs (0.85 of the sheet's
// take-off run, the plan's own), then the climb at the go-around gradient (0.8 of the sheet's, gammaGA) - its height over the far
// end's ground at each object, against the object's top. MATTERS: under 15 m of clearance.
//   node tools/_rwycone_census.js [--variant=town] [--all]   (--all: every object in a cone, not only those under 60 m of clearance)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const L = require(path.join(T, '_taxiclear_lib.js'));
const arg = (k, d) => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const VARIANT = arg('variant', 'town'), ALL = process.argv.includes('--all');
const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const PLANES = [['C172', 'builds/cessna172r_2026-11-08.json'], ['DC-3', 'builds/candidates/dc3_2026-10.json']];
const perf = {};
for (const [nm, f] of PLANES) {
  const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)), S = C.machineSheet ? C.machineSheet(def, {}) : null;
  perf[nm] = { lift: S && S.TORun ? 0.85 * S.TORun : null, g: S && S.gammaClimb ? 0.8 * S.gammaClimb : null };
  console.log('  ' + nm + ': lift-off ' + (perf[nm].lift ? Math.round(perf[nm].lift) + ' m' : '-') + ' from the start end, climb ' + (perf[nm].g ? (100 * perf[nm].g).toFixed(1) + ' %' : '-') + ' (0.8 of the sheet\'s)');
}
const OBJ = L.islandObstacles(C, 'jolene', VARIANT);
console.log('  the record (' + VARIANT + '): ' + OBJ.length + ' solid things');
const tops = s => (isFinite(s.y0) ? s.y0 : W.terrainH(s.x, s.z)) + (s.top || 0);
const rows = [];
for (const a of W.aerodromes.filter(q => q.len > 0 && q.surface !== 4 && !q.hydro && !q.water)) {
  for (const sg of [1, -1]) {
    const ux = Math.cos(a.hdg) * sg, uz = Math.sin(a.hdg) * sg, ex = a.x + ux * a.len / 2, ez = a.z + uz * a.len / 2, farH = W.terrainH(ex, ez);
    const half = (a.wid || 20) / 2 + 25 + 20;
    for (const s of OBJ) {
      const dx = s.x - ex, dz = s.z - ez, d = dx * ux + dz * uz, c = -dx * uz + dz * ux, rr = s.r || 0;
      if (d + rr < 0 || d - rr > 1500 || Math.abs(c) - rr > half) continue;
      const top = tops(s) - farH, dN = Math.max(0, d - rr);
      const row = { a: a.id, name: a.name, len: Math.round(a.len), way: sg > 0 ? '+hdg' : '-hdg', tag: s.tag, id: s.id, d: Math.round(dN), c: Math.round(c), top: +top.toFixed(1) };
      for (const [nm] of PLANES) {
        const P = perf[nm];
        if (!P.lift || !P.g) continue;
        const h = Math.max(0, a.len + dN - P.lift) * P.g;   // over the far end's ground
        row[nm] = +(h - top).toFixed(1);
      }
      rows.push(row);
    }
  }
}
const worst = r => Math.min(r['C172'] ?? Infinity, r['DC-3'] ?? Infinity);
rows.sort((p, q) => worst(p) - worst(q));
const show = ALL ? rows : rows.filter(r => worst(r) < 60);
for (const r of show) console.log('  ' + (worst(r) < 15 ? 'MATTERS ' : 'ok      ') + r.a + ' ' + r.way + ' (' + r.name + ', ' + r.len + ' m): ' + r.tag + ' ' + r.id + ' ' + r.d + ' m past the end, ' + r.c + ' m across, top ' + r.top + ' m over the end | clear C172 ' + r['C172'] + ' m, DC-3 ' + r['DC-3'] + ' m');
const strips = new Set(rows.map(r => r.a + ' ' + r.way)), bad = new Set(rows.filter(r => worst(r) < 15).map(r => r.a + ' ' + r.way));
console.log('RWYCONE: ' + rows.length + ' things in ' + strips.size + ' climb-outs; ' + bad.size + ' climb-out(s) with one under 15 m: ' + [...bad].join(', '));
