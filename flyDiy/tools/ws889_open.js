#!/usr/bin/env node
// ws889_open.js - WS-889 follow-up (A0 31 Dec, the user: at home they "almost don't see any grass"): WHAT THE OPEN GROUND OF THE TAKE-OFF
// ROLL IS. ws889_count.js found 96-97 % of the field's cells there open by the forest-edge field; this reads what stands on that ground.
//
//   node tools/ws889_open.js [--reach 160] [--cell 16] [--n 4] [--json out.json]
//
// The same eyes and cells as ws889_count.js (HOME 13/31 the first 1000 m, the Plateau strip whole, 2.5 m up, every 20 m), the cells
// within the reach, the forest band and water left out. Each open cell is read at n x n points; each point is ONE of, in this order
// (the grass field's own order, cover_ring buildField): paved / killed (premises kill >= 1), a strip's running surface (surf), MOWN
// (cut > 0.5: the field keeps mownK 0 of its tufts there - none - and the lawn ring is Ultra's alone), a plot's lawn / none (kind),
// no biome (no mix: sea, snow, built - the field plants no row there unless the ground is green), else WILD, by its biome mix. A wild
// point also says whether trees stand over it (the island's canopy > 0 there: scattered trees, a grove) and its type's row from
// cover_ring FIELD_TYPES (h, dens) when the mix has one of those names. NOT modelled: the land test's slope / sand / lake margin
// (okAt), the imagery's greenness (GRASS ON GREEN), the type's patches - so "wild" is the ground that MAY carry tufts, not tufts.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const R = +opt('reach', 160), C = +opt('cell', 16), NP = +opt('n', 4);

const IN_NODE = require(path.join(ROOT, 'tools', 'island_node.js'));
global.GROUND_FIELDS = require(path.join(ROOT, 'src', 'core', '28b_ground_fields.js'));
const BIOMES = require(path.join(ROOT, 'src', 'core', '28c_biomes.js'));
const PACK = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'core', 'trees_pack.json'), 'utf8'));
const fixtureTxt = fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8');
const t0 = Date.now();
const W = IN_NODE.islandWorld('jolene', { premises: fixtureTxt });
const I = W.island, S = W.SURFACE, BIO = BIOMES.make(PACK);
BIO.hold(true);
const O = W.premises && W.premises.overlay; if (O && O.vegAt) BIO.over = (x, z) => O.vegAt(x, z);
const edgeD = BIO.edgeField((x, z) => W.treeGround(x, z) === S.FOREST_FLOOR && !W.treeAeroBlocked(x, z));
console.log('world + edge field ready in', Date.now() - t0, 'ms; premises overlay', !!O);

// ---- the biome code at a point (tools/veg_bench.js, verbatim from render_world) ----
const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263 + 1013904223) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, z, cell, seed) => { const fx = x / cell, fz = z / cell, ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = fx - ix, tz = fz - iz, sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz), n = (a, b) => hsh(a * 7 + seed * 131, b * 13 + seed * 17);
  return (n(ix, iz) * (1 - sx) + n(ix + 1, iz) * sx) * (1 - sz) + (n(ix, iz + 1) * (1 - sx) + n(ix + 1, iz + 1) * sx) * sz; };
const H = (x, z) => W.terrainH(x, z), WOB = 8;
const ttypeAt = (x, z) => { const wx = x + (vnoise(x, z, 23, 5) - 0.5) * 2 * WOB, wz = z + (vnoise(x + 77, z - 77, 23, 6) - 0.5) * 2 * WOB; const k = I.cellAt(wx, wz); return k < 0 ? -1 : I.ttype[k]; };
const slopeAt = (x, z, d) => Math.hypot(H(x + d, z) - H(x - d, z), H(x, z + d) - H(x, z - d)) / (2 * d);
const codeAt = (x, z, r) => { const tt = ttypeAt(x, z); if (tt < 0) return -1; return BIO.codeOf(tt, Math.atan(slopeAt(x, z, 8)) * 180 / Math.PI, I.canopyAt(x, z), r); };
// cover_ring FIELD_TYPES (h, dens), copied for the report only
const FT = { grassland: [0.30, 1.0], muskeg: [0.40, 0.8], conifer_scrub: [0.35, 0.9], conifer: [0.20, 0.35], conifer_young: [0.20, 0.35], conifer_steep: [0.20, 0.35],
  deciduous: [0.25, 0.5], borders: [0.40, 1.1], village: [0.18, 0.6], city_trees: [0.15, 0.5], subalpine: [0.50, 1.1], shore: [0.45, 0.15], scree: [0.15, 0.2], shingle: [0.30, 0.1], lakeshore: [0.85, 1.8] };

const wet = (x, z) => { const h = W.terrainH(x, z); return h < 1.5 || W.waterH(x, z) > h; };
const RWY = JSON.parse(fixtureTxt).layers.runways;
const out = { reach: R, cell: C, n: NP, sites: {} };
for (const s of [{ id: 'HOME', roll: 1000 }, { id: 'w15', roll: Infinity }]) {
  const r = RWY.find(q => q.id === s.id); if (!r) { console.log('no runway', s.id); continue; }
  const dx = Math.sin(r.hdg), dz = -Math.cos(r.hdg), L = Math.min(r.len, s.roll), x0 = r.c[0] - dx * r.len / 2, z0 = r.c[1] - dz * r.len / 2;
  const eyes = []; for (let d = 0; d <= L; d += 20) eyes.push([x0 + dx * d, z0 + dz * d]);
  const seen = new Set(), cls = {}, mixes = {}; let cellsN = 0, pts = 0, wildTree = 0, wildN = 0;
  const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const [ex, ez] of eyes) {
    const nr = Math.ceil(R / C) + 1, cx0 = Math.floor(ex / C), cz0 = Math.floor(ez / C);
    for (let j = -nr; j <= nr; j++) for (let i = -nr; i <= nr; i++) {
      const cx = cx0 + i, cz = cz0 + j, mx = (cx + 0.5) * C, mz = (cz + 0.5) * C;
      if ((mx - ex) ** 2 + (mz - ez) ** 2 > R * R) continue;
      const k = cx + ',' + cz; if (seen.has(k)) continue; seen.add(k);
      if (wet(mx, mz) || +edgeD(mx, mz) > 15) continue;   // water and the forest band: ws889_count's
      cellsN++;
      for (let b = 0; b < NP; b++) for (let a = 0; a < NP; a++) {
        const x = cx * C + (a + 0.5) * C / NP, z = cz * C + (b + 0.5) * C / NP; pts++;
        if (wet(x, z)) { add(cls, 'water'); continue; }
        const c = W.coverAt ? W.coverAt(x, z) : null;
        if (c && c.kill >= 1) { add(cls, 'paved / killed'); continue; }
        if (c && c.surf) { add(cls, 'strip surface'); continue; }
        if (c && c.cut > 0.5) { add(cls, 'MOWN (no field tufts, lawn Ultra only)'); continue; }
        if (c && (c.kind === 'lawn' || c.kind === 'none' || c.kind === 1 || c.kind === 3)) { add(cls, 'plot ' + c.kind); continue; }
        const code = BIO.subAt ? BIO.subAt(codeAt(x, z, hsh(cx, cz)), x, z) : codeAt(x, z, hsh(cx, cz));
        const mix = BIO.mixHere(code, x, z);
        if (!mix) { add(cls, 'no biome (built, sea, snow...)'); continue; }
        add(cls, 'WILD'); add(mixes, mix); wildN++; if (I.canopyAt(x, z) > 0) wildTree++;
      }
    }
  }
  const pc = v => (100 * v / Math.max(1, pts)).toFixed(1) + ' %';
  console.log(`${s.id.padEnd(5)} ${r.name}: reach ${R} m, ${cellsN} open land cells, ${pts} points`);
  for (const [k, v] of Object.entries(cls).sort((p, q) => q[1] - p[1])) console.log(`   ${k.padEnd(40)} ${String(v).padStart(6)}  ${pc(v)}`);
  console.log(`   of the wild points, under trees (canopy > 0): ${wildTree} (${(100 * wildTree / Math.max(1, wildN)).toFixed(1)} %)`);
  for (const [m, v] of Object.entries(mixes).sort((p, q) => q[1] - p[1])) console.log(`     mix ${m.padEnd(22)} ${String(v).padStart(6)}  ${pc(v)}${FT[m] ? '  (field row h ' + FT[m][0] + ' m, dens ' + FT[m][1] + ')' : ''}`);
  out.sites[s.id] = { name: r.name, cells: cellsN, points: pts, classes: cls, mixes, wildUnderTrees: wildTree };
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1) + '\n');
