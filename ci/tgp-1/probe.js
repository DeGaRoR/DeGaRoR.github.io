#!/usr/bin/env node
// tgp-1 probe (airfields, row 6 of SMOOTH-BRUTUS-5, A0 30 Dec): THE TOWN'S LATER GROUND AND ROADS, STEP BY STEP, ON THE MAIN THREAD.
// Run from flyDiy/:  node ../ci/tgp-1/probe.js [--dist 6000] [--frames 40000]       (the two sides, each in its own process)
//                    node ../ci/tgp-1/probe.js --side A|B [--dist 6000]              (one side; one TGP line)
// The page as GATE PATCHWORKER opens it (tools/_page_node.js, the HOUSE WORKER on its own thread, idb, the worker's wait):
//   A = ?town=1&towngeow=1 (the town's roads, polygons and patch fields asked of the worker, WS-632 (3))
//   B = ?town=1&towngeow=0 (all of it built here: today's default)
// The default plane rolled out and paused, put `dist` m from the town's box (the home legs' climb: ~6.5 km), held there frame
// after frame until premises.geoPending() is false. Every next() of render_world's geoGen (premises.geoLaterSteps, wrapped on
// the premises object render_world reads it from) is timed; the frame's own wall time is kept beside it.
// REPORT: steps (n, > 4 / 8 / 16 / 33 ms, the longest with their labels), per frame (the steps' sum, its worst), the worker's
// counters, and the town's road / pave / patch meshes hashed (positions to 1 mm + index, order-free) - A's against B's.
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), DIST = +opt('dist', 6000), FRAMES = +opt('frames', 40000);
const now = () => Number(process.hrtime.bigint()) / 1e6;

async function side(name) {
  const { openPage } = require(path.resolve('tools/_page_node.js'));
  const P = await openPage({ quiet: true, query: '?town=1&towngeow=' + (name === 'A' ? '1' : '0'), workers: /house_worker\.js/,
    idb: fs.mkdtempSync(path.join(os.tmpdir(), 'tgp-idb-')), workerWaitMs: 900000 });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 3600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 3600000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  await P.frames(30);
  const PR = W.WORLD.premises, FP = W.FLIGHT_PROBE, w = FP.world();
  if (!PR.geoPending || !PR.geoPending()) throw new Error('no town geometry waiting (?town=1 did not defer it)');
  // the wrap: each next() of the generator render_world drives, timed; its label = the value the step yielded
  const steps = [], frameRows = []; let cur = null, calls = 0;
  const orig = PR.geoLaterSteps;
  PR.geoLaterSteps = function () { calls++; const g = orig.apply(this, arguments); let prev = 'start';
    return { next(v) { const t = now(), r = g.next(v), ms = now() - t; const lab = r.done ? 'done(' + prev + ')' : String(r.value);
        steps.push([+ms.toFixed(2), lab, prev]); if (cur) { cur.s += ms; cur.n++; if (ms > cur.max) cur.max = ms; } if (!r.done) prev = lab; return r; },
      return(v) { return g.return ? g.return(v) : { done: true, value: v }; }, throw(e) { return g.throw(e); }, [Symbol.iterator]() { return this; } }; };
  const b = PR.geoBox(), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, cg = FP.sim().cgPos();
  let dx = cg[0] - cx, dz = cg[2] - cz; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
  let lo = 0, hi = 40000; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (PR.geoDist(cx + dx * m, cz + dz * m) < DIST) lo = m; else hi = m; }
  const x = cx + dx * hi, z = cz + dz * hi;
  await FP.place({ at: [x, w.terrainH(x, z) + 150, z], zeroV: true });
  let f = 0; const t0 = now();
  for (; f < FRAMES && PR.geoPending(); f++) {
    cur = { s: 0, n: 0, max: 0 }; const tf = now();
    await P.frames(1);
    cur.wall = now() - tf; if (cur.n) frameRows.push([f, +cur.s.toFixed(1), cur.n, +cur.max.toFixed(1), +cur.wall.toFixed(1)]); cur = null;
  }
  const spanS = (now() - t0) / 1000;
  await P.frames(60);   // (the ground's refresh under the new chunks)
  const hashes = [];
  W.WORLD.scene.traverse(m => {
    if (!m.isMesh || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
    if (!/road|pave|patch/i.test(m.name || '')) return;
    const p = m.geometry.attributes.position.array, ix = m.geometry.index ? m.geometry.index.array : null;
    if (!p) { hashes.push((m.name || '') + ':freed'); return; }
    let h = 2166136261;
    for (let i = 0; i < p.length; i++) h = Math.imul(h ^ Math.round(p[i] * 1000), 16777619);
    if (ix) for (let i = 0; i < ix.length; i++) h = Math.imul(h ^ ix[i], 16777619);
    hashes.push((m.name || '') + ':' + p.length + ':' + (h >>> 0).toString(16));
  });
  hashes.sort();
  let H = 2166136261; const all = hashes.join('|'); for (let i = 0; i < all.length; i++) H = Math.imul(H ^ all.charCodeAt(i), 16777619);
  const over = t => steps.filter(s => s[0] > t).length;
  const byLab = {}; for (const s of steps) { const k = s[1].replace(/[0-9]+/g, '#'); const e = byLab[k] || (byLab[k] = { n: 0, ms: 0, max: 0 }); e.n++; e.ms += s[0]; if (s[0] > e.max) e.max = s[0]; }
  for (const k of Object.keys(byLab)) { byLab[k].ms = +byLab[k].ms.toFixed(1); byLab[k].max = +byLab[k].max.toFixed(1); }
  const fr = frameRows.slice().sort((a, b2) => b2[1] - a[1]);
  const out = { side: name, dist: DIST, calls, frames: f, spanS: +spanS.toFixed(1), done: !PR.geoPending(), steps: steps.length,
    over4: over(4), over8: over(8), over16: over(16), over33: over(33), maxStep: steps.reduce((m, s) => Math.max(m, s[0]), 0),
    sumMs: +steps.reduce((m, s) => m + s[0], 0).toFixed(1), longest: steps.slice().sort((a, b2) => b2[0] - a[0]).slice(0, 25), byLab,
    framesWithSteps: frameRows.length, worstFrames: fr.slice(0, 15), framesOver33: frameRows.filter(r => r[1] > 33).length,
    meshes: hashes.length, sig: (H >>> 0).toString(16), townGeoW: PR.townGeoW ? PR.townGeoW() : null, townGeo: PR.stats && PR.stats.townGeo ? PR.stats.townGeo : null,
    hw: W.HOUSE_WORKER && W.HOUSE_WORKER.stats ? W.HOUSE_WORKER.stats() : null };
  console.log('TGP ' + JSON.stringify(out));
  P.close(); process.exit(0);
}

if (SIDE) side(SIDE).catch(e => { console.log('TGP ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else {
  const res = {};
  for (const s of ['B', 'A']) {
    const t = Date.now();
    const r = spawnSync(process.execPath, ['--max-old-space-size=8192', __filename, '--side', s, '--dist', String(DIST), '--frames', String(FRAMES)], { encoding: 'utf8', maxBuffer: 1 << 27 });
    const line = (r.stdout || '').split('\n').find(l => l.startsWith('TGP '));
    res[s] = line ? JSON.parse(line.slice(4)) : { side: s, error: 'no result line', exit: r.status, tail: (r.stderr || '').slice(-3000) + (r.stdout || '').slice(-2000) };
    console.log('== side ' + s + ' (' + Math.round((Date.now() - t) / 1000) + ' s)\n' + JSON.stringify(res[s], null, 1));
  }
  const A = res.A, B = res.B;
  if (!A.error && !B.error) {
    const TA = A.townGeoW || {};
    console.log('TGP SAME ' + (A.sig === B.sig && A.meshes === B.meshes ? 'yes' : 'NO') + ': A ' + A.sig + ' (' + A.meshes + ') / B ' + B.sig + ' (' + B.meshes + ')');
    console.log('TGP WORKER USED on A: roads ' + TA.roads + ' polys ' + TA.polys + ' patch ' + TA.patch + ' waits ' + TA.waits + ' lagged ' + TA.lagged + ' stale ' + TA.stale + ' why ' + TA.why);
    for (const s of [B, A]) console.log('TGP STEPS ' + s.side + ': n ' + s.steps + ' >4 ' + s.over4 + ' >8 ' + s.over8 + ' >16 ' + s.over16 + ' >33 ' + s.over33 + ' max ' + s.maxStep + ' sum ' + s.sumMs + ' ms; frames with steps ' + s.framesWithSteps + ', over 33 ms ' + s.framesOver33 + ', worst ' + JSON.stringify(s.worstFrames.slice(0, 3)));
  } else console.log('TGP NO VERDICT: ' + (A.error || B.error));
  process.exit(0);
}
