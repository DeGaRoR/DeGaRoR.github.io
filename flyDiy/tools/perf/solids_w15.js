#!/usr/bin/env node
// tools/perf/solids_w15.js - a READING (World, 28 Dec, A0: Pilot's 14 DC-3 legs at w15 - the same track to the cm on every PC, but at
// along 467 m, 16 m off the centre on the drift side, every Retro leg is damaged and every Gamer leg flies on). Not a gate, no verdict.
// For each graphics preset (?gfx=<p>) the real page in node (tools/_page_node.js), the aeroplane held on w15 at the spot, the world left
// to plant round it; then EVERY SOLID the solver can meet in a box round the spot, by its source:
//   world.treeHits (29_obstacles.js TREE_HITS: the fill's trunks 'fill:cx,cz:part', the cover's rocks 'rocks:' / 'rocks0:', the woodland,
//   the premises' trees, the poles ...) - each trunk x z y0 r top;   world.obstacles (houses, props, cars, masts, parked aeroplanes,
//   'settle' ...) - each record's tag, place and footprint;   world's woodland cylinders (setWoodSolid) - on or off.
// The strip's frame: u along from end 0 (D = cos/sin of hdg), n across (N = -D.z, D.x); the box u 300..640, |n| <= 70.
// Writes one JSON per preset and prints the list, then the DIFFERENCE between the presets (a solid in one and not the other, by source).
//   node tools/perf/solids_w15.js [--presets retro,gamer] [--build builds/candidates/dc3_2026-10.json] [--u 467] [--frames 600] [--out dir]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const PRESETS = opt('presets', 'retro,gamer').split(','), BUILD = opt('build', 'builds/candidates/dc3_2026-10.json');
const U = +opt('u', 467), FR = +opt('frames', 600), OUT = opt('out', path.join(os.tmpdir(), 'solids_w15'));
const A = { x: 781.68, z: -9000.33, hdg: -0.1843, len: 746.1, wid: 42.5 }, D = [Math.cos(A.hdg), Math.sin(A.hdg)], N = [-D[1], D[0]];
const P = (u, n) => [A.x + D[0] * (u - A.len / 2) + N[0] * n, A.z + D[1] * (u - A.len / 2) + N[1] * n];
const UN = (x, z) => { const dx = x - A.x, dz = z - A.z; return [dx * D[0] + dz * D[1] + A.len / 2, dx * N[0] + dz * N[1]]; };
const BOX = { u0: 300, u1: 640, n: 70 };
const r2 = v => Math.round(v * 100) / 100;

async function page(preset, out) {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const Pg = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'simw=0&gfx=' + preset });
  const W = Pg.win;
  await Pg.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await Pg.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await Pg.frames(30);
  const FP = W.FLIGHT_PROBE, w = FP.world(), s = FP.sim(), at = P(U, 0);
  const pb = W.document.getElementById('bPause'); if (pb && /pause/i.test(pb.textContent)) pb.click();
  const cg = s.cgPos(); await FP.place({ by: [at[0] - cg[0], w.terrainH(at[0], at[1]) + 3 - cg[1], at[1] - cg[2]], zeroV: true });
  await Pg.frames(FR);
  const rec = { preset, gfx: W.GFX && W.GFX.get ? (() => { const g = W.GFX.get(); return { preset: g.preset, cover: g.cover, density: g.density, scenery: g.scenery, bands: g.bands }; })() : null,
    cg: s.cgPos().map(r2), woodSolid: w.woodSolid, hits: [], obst: [], sets: {} };
  const H = w.treeHits;
  if (H) for (const key of H.keys()) {
    const a = H.get(key); if (!a) continue; const src = key.split(':')[0]; let kept = 0;
    for (let i = 0; i + 4 < a.length; i += 5) { const [u, n] = UN(a[i], a[i + 1]); if (u < BOX.u0 || u > BOX.u1 || Math.abs(n) > BOX.n) continue;
      kept++; rec.hits.push({ src, key, u: r2(u), n: r2(n), r: r2(a[i + 3]), up: r2(a[i + 4] - a[i + 2]), foot: r2(a[i + 2] - w.terrainH(a[i], a[i + 1])) }); }
    rec.sets[key] = { n: a.length / 5, inBox: kept };
  }
  const R = w.obstacles;
  if (R && R.list) for (const o of R.list()) { const [u, n] = UN(o.x, o.z); const xr = o.shape && (o.shape.xr || 0);
    if (u < BOX.u0 - xr || u > BOX.u1 + xr || Math.abs(n) > BOX.n + xr) continue;
    rec.obst.push({ tag: o.tag, u: r2(u), n: r2(n), yaw: r2(o.yaw || 0), xr: r2(xr), top: r2(o.shape ? o.shape.top : 0), y0g: r2(o.y0 - w.terrainH(o.x, o.z)) }); }
  rec.errors = (Pg.errors || []).slice(0, 4).map(e => String(e).slice(0, 300));
  fs.writeFileSync(out, JSON.stringify(rec));
}

const show = r => {
  console.log('== ' + r.preset + ' ' + JSON.stringify(r.gfx) + ' cg ' + JSON.stringify(r.cg) + ' woodSolid ' + r.woodSolid);
  const near = r.hits.filter(h => h.u > U - 40 && h.u < U + 40 && Math.abs(h.n) > 8 && Math.abs(h.n) < 45).sort((a, b) => a.u - b.u);
  console.log('   trunks/rocks in the box: ' + r.hits.length + ' (' + Object.entries(r.hits.reduce((m, h) => (m[h.src] = (m[h.src] || 0) + 1, m), {})).map(e => e.join(' ')).join(', ') + '); obstacles: ' + r.obst.length);
  console.log('   NEAR THE SPOT (u ' + (U - 40) + '..' + (U + 40) + ', 8 < |n| < 45):');
  for (const h of near) console.log('     ' + h.src.padEnd(8) + ' u ' + h.u + ' n ' + h.n + ' r ' + h.r + ' up ' + h.up + ' foot ' + h.foot + '  [' + h.key + ']');
  for (const o of r.obst.filter(o => o.u > U - 60 && o.u < U + 60)) console.log('     OBST ' + o.tag + ' u ' + o.u + ' n ' + o.n + ' xr ' + o.xr + ' top ' + o.top);
  if (r.errors.length) console.log('   page errors: ' + r.errors.join(' | '));
};
(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  fs.mkdirSync(OUT, { recursive: true }); const R = {};
  for (const p of PRESETS) {
    const f = path.join(OUT, 'solids_' + p + '.json');
    const code = await new Promise(r => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', p, f], { stdio: 'inherit' }); c.on('exit', r); });
    if (code !== 0 || !fs.existsSync(f)) { console.log('SOLIDS ' + p + ' FAILED (exit ' + code + ')'); continue; }
    R[p] = JSON.parse(fs.readFileSync(f, 'utf8')); show(R[p]);
  }
  const ks = Object.keys(R); if (ks.length < 2) return;
  const [a, b] = ks, key = h => h.src + '@' + Math.round(h.u * 2) / 2 + ',' + Math.round(h.n * 2) / 2;
  const sa = new Set(R[a].hits.map(key)), sb = new Set(R[b].hits.map(key));
  const only = (r, other) => r.hits.filter(h => !other.has(key(h)));
  for (const [p, o] of [[a, sb], [b, sa]]) { const L = only(R[p], o), byS = L.reduce((m, h) => (m[h.src] = (m[h.src] || 0) + 1, m), {});
    console.log('ONLY IN ' + p + ': ' + L.length + ' solids in the box (' + Object.entries(byS).map(e => e.join(' ')).join(', ') + ')');
    for (const h of L.filter(h => h.u > U - 40 && h.u < U + 40 && Math.abs(h.n) > 8 && Math.abs(h.n) < 45).sort((x, y) => x.u - y.u)) console.log('   ' + h.src + ' u ' + h.u + ' n ' + h.n + ' r ' + h.r + ' up ' + h.up); }
  const oa = new Set(R[a].obst.map(o => o.tag + '@' + Math.round(o.u) + ',' + Math.round(o.n))), ob = new Set(R[b].obst.map(o => o.tag + '@' + Math.round(o.u) + ',' + Math.round(o.n)));
  console.log('OBSTACLES only in ' + a + ': ' + [...oa].filter(k => !ob.has(k)).join(' ') + ' | only in ' + b + ': ' + [...ob].filter(k => !oa.has(k)).join(' '));
})();
