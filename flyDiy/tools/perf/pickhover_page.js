#!/usr/bin/env node
// tools/perf/pickhover_page.js - a MEASUREMENT (World, 27 Dec, A0's cockpit list item 1; not a gate): the cockpit's hover pick, stock
// (three's whole recursive cast) against Astra's ?pickhover=1 (codex/cockpit-pick be81245e03: the passive meshes cast only after a
// control was hit), in the real page in node, from the seat, over a grid of reticle points, both answers compared point by point.
//   node tools/perf/pickhover_page.js [--build a.json,b.json] [--out file.json]
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const BUILDS = opt('build', 'builds/cessna172r_2026-11-08.json,builds/cub_2026-09-20_corrected.json').split(',');
async function page(build, out) {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0&pickhover=1' });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, THREE = W.THREE, CK = W.FLYDIY_COCKPIT_I; FP.camMode('cockpit'); await P.frames(30);
  const cam = FP.camera(), model = FP.model();
  let casts = 0; const mr = THREE.Mesh.prototype.raycast; THREE.Mesh.prototype.raycast = function () { casts++; return mr.apply(this, arguments); };
  const key = h => h ? (h.pick || (h.c && h.c.law) || 'g') + ':' + (h.obj && (h.obj.name || h.obj.uuid)) + (h.u != null ? ':' + h.u.toFixed(4) + ',' + h.v.toFixed(4) : '') : 'none';
  const ns = () => Number(process.hrtime.bigint()) / 1e6;
  const rec = { build, pts: 0, same: 0, hitPts: 0, bad: [], stock: { ms: [], casts: 0 }, fast: { ms: [], casts: 0 }, stockHit: [], fastHit: [], stockMiss: [], fastMiss: [] };
  const pts = []; for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) pts.push([-0.95 + 1.9 * i / 15, -0.95 + 1.9 * j / 11]);
  // v2 (pickmeasure-1 hit no control from the 192-point grid: the controls are small): every gauge's and pick's own centre on screen, and 4 points 0.6 % round it
  const v3 = new THREE.Vector3(), box = new THREE.Box3(); let aimed = 0;
  for (const o of [...(model.gauges || []).map(g => g.obj), ...((model.picks || []).map(p => p.obj))]) { if (!o) continue; o.updateWorldMatrix(true, true); box.setFromObject(o); if (box.isEmpty()) continue; box.getCenter(v3); v3.project(cam); if (!(v3.z < 1 && Math.abs(v3.x) < 1 && Math.abs(v3.y) < 1)) continue;
    aimed++; for (const [dx, dy] of [[0, 0], [0.006, 0], [-0.006, 0], [0, 0.006], [0, -0.006]]) pts.push([v3.x + dx, v3.y + dy]); }
  rec.aimed = aimed;
  for (let rep = 0; rep < 3; rep++) for (const [x, y] of pts) {
    let c0 = casts, t0 = ns(); const a = CK.pick(cam, x, y, model, false); const ta = ns() - t0, ca = casts - c0;
    c0 = casts; t0 = ns(); const b = CK.pick(cam, x, y, model, true); const tb = ns() - t0, cb = casts - c0;
    if (rep === 0) { rec.pts++; if (key(a) === key(b)) rec.same++; else if (rec.bad.length < 12) rec.bad.push([x, y, key(a), key(b)]); if (a) rec.hitPts++; if (b) rec.fastHitPts = (rec.fastHitPts || 0) + 1; }
    if (rep > 0) { rec.stock.ms.push(ta); rec.fast.ms.push(tb); rec.stock.casts += ca; rec.fast.casts += cb; (a ? rec.stockHit : rec.stockMiss).push(ta); (a ? rec.fastHit : rec.fastMiss).push(tb); }
  }
  const q = (v, p) => { const s = v.slice().sort((m, n) => m - n); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(4) : null; }, mean = v => v.length ? +(v.reduce((m, n) => m + n, 0) / v.length).toFixed(4) : null;
  for (const k of ['stock', 'fast']) { const v = rec[k].ms; rec[k] = { p50: q(v, 0.5), p90: q(v, 0.9), max: q(v, 1), mean: mean(v), castsPerPick: +(rec[k].casts / v.length).toFixed(1) }; }
  for (const k of ['stockHit', 'fastHit', 'stockMiss', 'fastMiss']) rec[k] = { n: rec[k].length, p50: q(rec[k], 0.5), mean: mean(rec[k]) };
  fs.writeFileSync(out, JSON.stringify(rec));
}
(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  const out = opt('out', path.join(require('os').tmpdir(), 'pickhover_page.json')), res = [];
  for (const b of BUILDS) {
    const f = out.replace(/\.json$/, '') + '_' + path.basename(b, '.json') + '.json';
    const code = await new Promise(r => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', b, f], { stdio: 'inherit' }); c.on('exit', r); });
    const r = code === 0 && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { build: b, failed: code };
    res.push(r); console.log('PICKHOVER ' + JSON.stringify(r));
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
})();
