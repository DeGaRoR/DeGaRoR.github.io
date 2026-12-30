#!/usr/bin/env node
// ws889_count.js - WS-889 (the user 30 Dec: "If grass is hidden, we don't even have to draw it, and that's definitely the case in
// forests"): HOW MUCH OF THE GRASS FIELD'S PLANTING STANDS IN FOREST, counted on the shipped island in node (no browser, no GPU).
//
//   node tools/ws889_count.js [--reach 310,220,160] [--cell 16] [--in 15,40] [--json out.json]
//
// The eye rolls a take-off along HOME (Jolene AFB 13/31) and the Plateau Wild Strip (w15), 2.5 m up, every 20 m from the threshold
// over the roll (home 1000 m, the Plateau the whole strip). Every grass-field cell (16 m, the field's cell) whose centre lies within
// the reach of any of those eyes is one the ring plants during the run (the lead and the size fade's margin left out: a floor, not a
// ceiling). Each cell is read at its centre against the game's own forest-edge field - 28c_biomes edgeField on render_world's test
// (FOREST_FLOOR, no strip clearance; veg_bench.js builds it the same way): edgeD > in[1] = deep forest (WS-889 plants none there),
// in[0]..in[1] = the edge band (thinned), else open. Water and the sea are counted apart (no grass there anyway).
// What it does NOT model: the field's own land / greenness tests (okAt, SET_GRASS), so "open" cells include bare rock, paving and
// built ground; the editor's "no trees" polygons (premTreeEx) are not in the forest test here (veg_bench neither) - a cell in such
// a polygon may read as forest. Read the counts as the share of the planted disc, not of the tufts.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const REACH = opt('reach', '310,220,160').split(',').map(Number), C = +opt('cell', 16), IN = opt('in', '15,40').split(',').map(Number);

const IN_NODE = require(path.join(ROOT, 'tools', 'island_node.js'));
global.GROUND_FIELDS = require(path.join(ROOT, 'src', 'core', '28b_ground_fields.js'));
const BIOMES = require(path.join(ROOT, 'src', 'core', '28c_biomes.js'));
const PACK = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'core', 'trees_pack.json'), 'utf8'));
const fixtureTxt = fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8');
const t0 = Date.now();
const W = IN_NODE.islandWorld('jolene', { premises: fixtureTxt });
const S = W.SURFACE, BIO = BIOMES.make(PACK);
BIO.hold(true);
const edgeD = BIO.edgeField((x, z) => W.treeGround(x, z) === S.FOREST_FLOOR && !W.treeAeroBlocked(x, z));
console.log('world + edge field ready in', Date.now() - t0, 'ms');

const RWY = JSON.parse(fixtureTxt).layers.runways;
const SITES = [{ id: 'HOME', roll: 1000 }, { id: 'w15', roll: Infinity }];
const wet = (x, z) => { const h = W.terrainH(x, z); return h < 1.5 || W.waterH(x, z) > h; };
const out = { cell: C, band: IN, sites: {} };
for (const s of SITES) {
  const r = RWY.find(q => q.id === s.id); if (!r) { console.log('no runway', s.id); continue; }
  const dx = Math.sin(r.hdg), dz = -Math.cos(r.hdg), L = Math.min(r.len, s.roll);   // (heading as the perf tools read it: atan2(dx, -dz))
  const x0 = r.c[0] - dx * r.len / 2, z0 = r.c[1] - dz * r.len / 2, eyes = [];
  for (let d = 0; d <= L; d += 20) eyes.push([x0 + dx * d, z0 + dz * d]);
  out.sites[s.id] = { name: r.name, roll: L, rows: [] };
  for (const R of REACH) {
    const seen = new Set(); let n = 0, deep = 0, band = 0, water = 0;
    for (const [ex, ez] of eyes) {
      const nr = Math.ceil(R / C) + 1, cx0 = Math.floor(ex / C), cz0 = Math.floor(ez / C);
      for (let j = -nr; j <= nr; j++) for (let i = -nr; i <= nr; i++) {
        const cx = cx0 + i, cz = cz0 + j, mx = (cx + 0.5) * C, mz = (cz + 0.5) * C;
        if ((mx - ex) ** 2 + (mz - ez) ** 2 > R * R) continue;
        const k = cx + ',' + cz; if (seen.has(k)) continue; seen.add(k);
        if (wet(mx, mz)) { water++; continue; }
        n++; const e = +edgeD(mx, mz);
        if (e > IN[1]) deep++; else if (e > IN[0]) band++;
      }
    }
    const pc = v => n ? (100 * v / n).toFixed(1) + ' %' : '-';
    const row = { reach: R, cells: n, water, deep, band, open: n - deep - band };
    out.sites[s.id].rows.push(row);
    console.log(`${s.id.padEnd(5)} ${r.name.padEnd(22)} reach ${String(R).padStart(3)} m: ${n} land cells (${water} water) - deep forest ${deep} (${pc(deep)}), edge band ${band} (${pc(band)}), open ${n - deep - band} (${pc(n - deep - band)})`);
  }
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1) + '\n');
