#!/usr/bin/env node
// patch_cook.js - WS-629 (PATCH-COOK, A0 25 Dec): THE PATCH'S HEIGHTS COOKED, so the house worker reads them instead of
// computing terrainHBuild at every 2 m vertex of the boot's patch (the HP's patch stage: 41 s of the page waiting on the
// worker, 57 % of the worker's patch work is these heights - tools/perf/patchf_measure.js).
//
//   node tools/patch_cook.js --report                 # cook in memory, measure, write nothing
//   node tools/patch_cook.js                          # write media/world/<id>/patchg/*.bin + src/core/patch_packs.json
//   node tools/patch_cook.js --variant default|town   # one variant only (the manifest keeps the other's cells)
//
// The page itself (tools/_page_node.js), once a variant: 'default' (the town off, as the page boots it) and 'town' (?town=1,
// its later geometry finished at once): the patch's active chunks as the page holds them (premises.patchCovers over
// premises.patchBounds), every vertex of each ((n + 1)^2, the house worker's order), in 256 m WORLD cells:
//   g   world.terrainHBuild(x, z) rounded to the cm (the drawn ground within 0.5 cm of today's)
//   ex  a bit a vertex: the worker computes it exactly whatever the cook says - here: water within 2 m (waterHBuild > g - 2,
//       the shore); the worker adds the vertices with pavement within sideR1 (the strips' and roads' edges)
// A cell's KEY is world.patchCookKey(ci, cj, { PCH, RES, n, wear }) - the island, the patch's rules and every premises raster
// signature under it: the worker reads a cell only if its own world gives the same key (an edited world: computed).
//
// FILE (after the gunzip, little endian): 'FDPG' u8 1 u8 n u16 PCH | u32 N | N x (i32 ci, i32 cj, u32 offset) | per chunk:
//   u8 mode, ceil((n+1)^2 / 8) bytes ex, then mode 0: i32 cm[0], (n+1)^2 - 1 x i16 delta (from the left, a row's first from
//   above) | mode 1: (n+1)^2 x i32 cm (a delta past +-327 m). Content-addressed (.<sha8>.bin): a cell the same in both
//   variants is one file; a re-cook of an unchanged cell writes nothing.
// THE PRICE (world_prep's rule): every cooked byte stays in git history. Cook when the world or the patch rules change
// (the worker refuses a stale cell - a stale cook is slower, never wrong).
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const MANIFEST = path.join(ROOT, 'src', 'core', 'patch_packs.json');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const REPORT = argv.includes('--report'), ONLY = opt('variant', null);
const VARIANTS = [{ name: 'default', query: '' }, { name: 'town', query: '?town=1' }].filter(v => !ONLY || v.name === ONLY);
const CELL = 256, SHORE = 2;

async function cookVariant(V) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, query: V.query });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  if (W.WORLD.townGeoFinish) W.WORLD.townGeoFinish();
  await P.frames(5);
  const PR = W.WORLD && W.WORLD.premises, world = W.FLIGHT_PROBE.world();
  if (!PR || !PR.patchActive || !PR.patchActive()) throw new Error('no premises patch on the page');
  if (!world.patchCookKey) throw new Error('no world.patchCookKey (the core is older than WS-629)');
  const b = PR.patchBounds(), PCH = 64, RES = 2, n = PCH / RES, N1 = n + 1, per = N1 * N1, mb = Math.ceil(per / 8);
  const wear = world.wearScales ? world.wearScales() : null, KP = { PCH, RES, n, wear };
  const cells = new Map();
  for (let i = Math.floor(b.x0 / PCH) - 1; i <= Math.floor(b.x1 / PCH) + 1; i++)
    for (let j = Math.floor(b.z0 / PCH) - 1; j <= Math.floor(b.z1 / PCH) + 1; j++)
      if (PR.patchCovers((i + 0.5) * PCH, (j + 0.5) * PCH)) {
        const k = Math.floor(i * PCH / CELL) + ',' + Math.floor(j * PCH / CELL);
        if (!cells.has(k)) cells.set(k, []); cells.get(k).push([i, j]);
      }
  const hB = (x, z) => world.terrainHBuild(x, z), wB = world.waterHBuild ? (x, z) => world.waterHBuild(x, z) : () => -Infinity;
  const out = []; let verts = 0, exN = 0, wide = 0;
  for (const [k, list] of cells) {
    const [wi, wj] = k.split(',').map(Number);
    list.sort((p, q) => (p[0] - q[0]) || (p[1] - q[1]));
    const bodies = [];
    for (const [ci, cj] of list) {
      const cm = new Int32Array(per), ex = new Uint8Array(mb), cx0 = ci * PCH, cz0 = cj * PCH;
      for (let jj = 0; jj <= n; jj++) for (let ii = 0; ii <= n; ii++) {
        const kk = jj * N1 + ii, x = cx0 + ii * RES, z = cz0 + jj * RES, g = hB(x, z);
        cm[kk] = Math.round(g * 100);
        if (wB(x, z) > g - SHORE) { ex[kk >> 3] |= 1 << (kk & 7); exN++; }
      }
      verts += per;
      let mode = 0; const d = new Int16Array(per - 1);
      for (let kk = 1; kk < per && !mode; kk++) { const v = cm[kk] - ((kk % N1) ? cm[kk - 1] : cm[kk - N1]); if (v < -32768 || v > 32767) mode = 1; else d[kk - 1] = v; }
      if (mode) wide++;
      const body = Buffer.alloc(1 + mb + (mode ? 4 * per : 4 + 2 * (per - 1)));
      body[0] = mode; Buffer.from(ex.buffer).copy(body, 1);
      if (mode) for (let kk = 0; kk < per; kk++) body.writeInt32LE(cm[kk], 1 + mb + 4 * kk);
      else { body.writeInt32LE(cm[0], 1 + mb); Buffer.from(d.buffer).copy(body, 1 + mb + 4); }
      bodies.push({ ci, cj, body });
    }
    const head = Buffer.alloc(12 + 12 * bodies.length); head.write('FDPG', 0, 'latin1'); head[4] = 1; head[5] = n; head.writeUInt16LE(PCH, 6); head.writeUInt32LE(bodies.length, 8);
    let off = head.length; bodies.forEach((B, t) => { head.writeInt32LE(B.ci, 12 + 12 * t); head.writeInt32LE(B.cj, 16 + 12 * t); head.writeUInt32LE(off, 20 + 12 * t); off += B.body.length; });
    const raw = Buffer.concat([head].concat(bodies.map(B => B.body)));
    out.push({ wi, wj, key: world.patchCookKey(wi, wj, KP), raw, chunks: bodies.length });
  }
  const island = (world.island && world.island.id) || 'jolene';
  P.close();
  return { V, island, PCH, RES, n, wear, cells: out, verts, exN, wide };
}

(async () => {
  const runs = [];
  for (const V of VARIANTS) { const t0 = Date.now(); const r = await cookVariant(V); r.s = (Date.now() - t0) / 1000; runs.push(r);
    console.log('PATCHCOOK ' + V.name + ': ' + r.cells.length + ' cells, ' + r.cells.reduce((a, c) => a + c.chunks, 0) + ' chunks, ' + r.verts + ' vertices, exact (shore) ' + r.exN + ', wide chunks ' + r.wide + ', ' + r.s.toFixed(0) + ' s'); }
  const island = runs[0].island, PCH = runs[0].PCH, RES = runs[0].RES, n = runs[0].n;
  const old = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : { v: 1, islands: [] };
  const prev = (old.islands || []).find(w => w.id === island);
  const keepOther = prev && ONLY ? prev.cells.filter(c => !(c.in || []).includes(ONLY)) : [];
  const files = new Map(); let gzTotal = 0, rawTotal = 0;
  for (const r of runs) for (const c of r.cells) {
    const gz = zlib.gzipSync(c.raw, { level: 9 }), h = crypto.createHash('sha1').update(gz).digest('hex').slice(0, 8);
    const nm = (v => (v < 0 ? 'm' + (-v) : String(v)));
    const src = 'media/world/' + island + '/patchg/h_' + nm(c.wi) + '_' + nm(c.wj) + '.' + h + '.bin', id = src + '|' + c.key;
    if (!files.has(id)) { files.set(id, { c: [c.wi, c.wj], key: c.key, src, raw: c.raw.length, gz: gz.length, chunks: c.chunks, in: [], gzb: gz }); gzTotal += gz.length; rawTotal += c.raw.length; }
    files.get(id).in.push(r.V.name);
  }
  console.log('PATCHCOOK files: ' + files.size + ', raw ' + (rawTotal / 1048576).toFixed(2) + ' MB, gz ' + (gzTotal / 1048576).toFixed(2) + ' MB');
  if (REPORT) { console.log('PATCHCOOK report only: nothing written'); process.exit(0); }
  let wrote = 0;
  for (const F of files.values()) { const p = path.join(ROOT, F.src); if (!fs.existsSync(p)) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, F.gzb); wrote++; } }
  const cells = keepOther.concat(Array.from(files.values(), F => ({ c: F.c, key: F.key, src: F.src, raw: F.raw, gz: F.gz, chunks: F.chunks, in: F.in })))
    .sort((p, q) => (p.c[0] - q.c[0]) || (p.c[1] - q.c[1]) || (p.src < q.src ? -1 : 1));
  const M = { v: 1, note: 'WS-629 PATCH-COOK: the patch heights in 256 m world cells (tools/patch_cook.js; house_worker.js patchCookLoad, ?patchcook=1)',
    islands: (old.islands || []).filter(w => w.id !== island).concat([{ id: island, PCH, RES, n, shore: SHORE, wear: runs[0].wear, cells }]) };
  fs.writeFileSync(MANIFEST, JSON.stringify(M, null, 1) + '\n');
  console.log('PATCHCOOK wrote ' + wrote + ' new files, manifest ' + cells.length + ' cells');
  process.exit(0);
})().catch(e => { console.log('PATCHCOOK FAIL ' + String(e && e.stack || e)); process.exit(1); });
