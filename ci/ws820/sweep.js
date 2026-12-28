#!/usr/bin/env node
// ws820 sweep (* Engines · heat, 28 Dec 2026; WS-820, A0: "which strips on Jolene slope enough to suffer while moving?").
// Every land aerodrome on Jolene (premises, the raster on - the game's world), a C172R at its stand (else placed at the
// aerodrome), 600 frames standing then the pilot's departure for 1200 frames; each frame = ap.update + sim.step, timed.
// Per strip: the ground reads a step (out.gndSampled) standing / departing (median, max over 10-s groups), the ms a step
// (median, a rough node reading - the reads are the count that matters), the slope at the start (the ground's gradient over
// +-5 m, %), the strip's fall along its length and across, and a hash of the end state.
//   node ci/ws820/sweep.js [--ids=w17,w5] [--grid=0|1]   (--grid=0: FLYDIY_CEILGRID=0, the master ceiling) -> JSON lines
'use strict';
const arg = k => { const x = process.argv.find(s => s.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : null; };
if (arg('grid') === '0') process.env.FLYDIY_CEILGRID = '0';
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), { loadBuild } = require(path.join(T, '_load_build.js'));
const boot = IN.islandBoot('jolene');
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const W = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
const spec = loadBuild(path.join(process.cwd(), 'builds', 'cessna172r_2026-11-08.json')).spec;
const only = arg('ids') ? arg('ids').split(',') : null;
const out = o => process.stdout.write(JSON.stringify(o) + '\n');
const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const hash = sim => crypto.createHash('sha1').update(Buffer.from(new Float64Array(sim.p).buffer)).update(Buffer.from(new Float64Array(sim.v).buffer)).digest('hex').slice(0, 12);
const H = (x, z) => W.terrainH(x, z);
for (const a of W.aerodromes) {
  if (a.kind === 'water' || (only && !only.includes(a.id))) continue;
  try {
    const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
    const site = C.siteOf(a.id);
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
    const g = sim.cgPos(), e = 5, gx = (H(g[0] + e, g[2]) - H(g[0] - e, g[2])) / (2 * e), gz = (H(g[0], g[2] + e) - H(g[0], g[2] - e)) / (2 * e);
    const ux = Math.cos(a.hdg || 0), uz = Math.sin(a.hdg || 0), L = (a.len || 300) / 2, Wd = (a.wid || 20) / 2;
    const along = (H(a.x + ux * L, a.z + uz * L) - H(a.x - ux * L, a.z - uz * L)) / (2 * L), across = (H(a.x - uz * Wd, a.z + ux * Wd) - H(a.x + uz * Wd, a.z - ux * Wd)) / (2 * Wd);
    const G = { STAND: { r: [], ms: [] } }; let ap = null, cur = G.STAND, maxR = 0;
    for (let k = 0; k < 1800; k++) {
      if (k === 600) { ap = C.makePilot(sim, def, W, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); }
      if (k >= 600 && (k - 600) % 600 === 0) { cur = G['DEP' + ((k - 600) / 60 + 10)] = { r: [], ms: [] }; }
      const t = process.hrtime.bigint(); if (ap) ap.update(1 / 60); sim.step(1 / 60); const ms = Number(process.hrtime.bigint() - t) / 1e6;
      const r = (sim.out && sim.out.gndSampled) || 0; cur.r.push(r); cur.ms.push(ms); if (k >= 600 && r > maxR) maxR = r;
    }
    const sum = {}; for (const k of Object.keys(G)) sum[k] = { rMed: med(G[k].r), rMean: +(G[k].r.reduce((s, x) => s + x, 0) / G[k].r.length).toFixed(0), msMed: +med(G[k].ms).toFixed(2) };
    const g1 = sim.cgPos();
    out({ id: a.id, grid: process.env.FLYDIY_CEILGRID === '0' ? 0 : 1, n: sim.n, slopeStartPct: +(100 * Math.hypot(gx, gz)).toFixed(1), alongPct: +(100 * along).toFixed(1), acrossPct: +(100 * across).toFixed(1),
      moved: +Math.hypot(g1[0] - g[0], g1[2] - g[2]).toFixed(0), depMaxR: maxR, groups: sum, hash: hash(sim) });
  } catch (err) { out({ id: a.id, err: String(err && err.message || err).slice(0, 200) }); }
}
out({ done: true });
