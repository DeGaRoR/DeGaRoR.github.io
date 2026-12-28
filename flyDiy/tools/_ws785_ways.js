#!/usr/bin/env node
// _ws785_ways.js - SCRATCH (WS-785, never in a ready): THE WAY OUT OF EVERY AERODROME, as the pilot plans it from the stand.
// A0 28 Dec: "the row over EVERY aerodrome, before / after, so we see which strips change their way out and that none gets a
// U-turn at an unmarked spot; the Lab keeps its behaviour". Run it in a master tree and in the cure's tree (each with its own
// freshly built tools/flight_core.js) and compare the two outputs line by line.
//   node tools/_ws785_ways.js > ways.txt
// Each land strip with a stand (the analytic world, the Lab's flat field, Jolene), the Cub placed on its stand, three winds
// (calm, 3 m/s along the runway's heading, 3 m/s against it): the route's node ids, its length, the pilot's why, and SLID
// when the route holds a slid node ('@lb...': LAB-BACKTRACK's lane, U-turn and hold moved in from the pattern's own)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const BJ = require(path.join(T, '_bake_joined.js'));
BJ.loadPanel();
const cub = BJ.bakeCard('cub');
const def = C.buildGen(cub.spec);
const landStrips = W => W.aerodromes.filter(a => !a.water && a.kind !== 'water' && (a.spawn || C.siteOf(a.id)));
const out = [];
function run(tag, W) {
  const w0 = W.wind;
  for (const a of landStrips(W)) {
    const site = C.siteOf(a.id);
    if (!site || !site.stand) continue;
    for (const [wk, wv] of [['calm', 0], ['along+3', 3], ['against-3', -3]]) {
      W.wind = () => [Math.cos(a.hdg) * wv, 0, Math.sin(a.hdg) * wv];
      let row = { world: tag, id: a.id, len: Math.round(a.len), wind: wk };
      try {
        const sim = C.makeSim(def, W);
        sim.reset(0); if (sim.stance) sim.stance();
        C.placeAtStand(sim, a, site.stand);
        if (typeof C.seatOnGround === 'function') C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
        const ap = C.makePilot(sim, def, W, {});
        ap.setRoute(a, a); ap.departFrom(a, a, site);
        for (let s = 0; s < 6 && !(ap.path && ap.path.ids); s++) { ap.update(1 / 60); sim.step(1 / 60); }
        const ids = (ap.path && ap.path.ids) || [];
        const PAT = ap.patOf ? ap.patOf(a) : null, nd = id => PAT && PAT.nodes && PAT.nodes.find(q => q.id === id), c0 = nd('c0'), c1 = nd('c1');
        row.joins = c0 && c1 ? Math.round(Math.hypot(c1.x - c0.x, c1.z - c0.z)) + ' m apart' : 'joins ' + (c0 ? 'c0' : '-') + '/' + (c1 ? 'c1' : '-');
        row = Object.assign(row, { phase: ap.phase, ids: ids.join('>'), taxi: ap.path && isFinite(ap.path.len) ? Math.round(ap.path.len) : null, slid: ids.some(i => /^@lb/.test(i)), why: ap.dirWhy || '' });
      } catch (e) { row.err = String(e && e.message || e).slice(0, 160); }
      out.push(row);
    }
  }
  W.wind = w0;
}
run('analytic', C.makeWorld());
run('lab', C.makeWorld(0, { flat: true }));
run('jolene', IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') }));
for (const r of out) console.log([r.world, r.id, r.len + ' m', r.wind, r.err ? 'ERROR ' + r.err : (r.slid ? 'SLID ' : '') + r.ids + ' | ' + r.taxi + ' m | ' + r.phase + ' | ' + r.why + ' | c0-c1 ' + r.joins].join('  '));
console.log('strips x winds: ' + out.length + ', slid: ' + out.filter(r => r.slid).length + ', errors: ' + out.filter(r => r.err).length);
