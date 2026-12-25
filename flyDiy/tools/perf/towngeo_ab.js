#!/usr/bin/env node
// towngeo_ab.js - WS-632 (3)'s PROOF: THE TOWN'S LATER GROUND AND ROADS FROM THE HOUSE WORKER ARE THE ONES BUILT HERE
//
//   node tools/perf/towngeo_ab.js [--out f.json] [--dist 4000] [--frames 30000]   (the three runs, each in its own process)
//   node tools/perf/towngeo_ab.js --side A|B|NA|NB [--at F]                       (one run; one JSON line)
//
// The page itself (tools/_page_node.js: dev.html's scripts, the real three on a recording GL, the house worker on its own
// thread, the virtual clock), ?town=1 (Metlakatla on: its ground and roads wait for the eye, G2063), the default plane rolled
// out and paused, then put `dist` m from the town's box (premises.geoBox: past render_world's 2.5 km all-at-once, inside
// its 7 km reach) and held there, frame after frame, until the town's geometry is in (premises.geoPending() false).
//   A = the default (the town's roads, polygons and patch fields asked of the worker - WS-632 (3))
//   B = ?towngeow=0 (all of it built here, as before)
//   (WS-635-2: the worker is OFF by default - A asks for it with ?towngeow=1)
//   NA = A, and A REBUILD (premises.rebuild(), what an edit runs) the first frame the worker holds an answer (frame F);
//   NB = B, the same rebuild at the same frame F - A0's condition 2: an answer asked before the rebuild is never taken, so
//        NA's town is NB's (a whole rebuild's merges are not the slices' merges: NA is held to NB, not to B)
// Each run hashes every mesh of the scene whose name says road / pave / patch (its positions to 1 mm, its index), the
// hashes sorted (order-free). PASS: A = B and NA = NB; A asked the worker and took its answers (roads + patch > 0, waits > 0);
// NA had an answer out at its rebuild; B asked nothing.
'use strict';
const path = require('path'), { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null), DIST = +opt('dist', 4000), FRAMES = +opt('frames', 30000), AT = +opt('at', -1);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, query: '?town=1' + (name === 'B' || name === 'NB' ? '&towngeow=0' : '&towngeow=1') });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  await P.frames(30);
  const PR = W.WORLD.premises, FP = W.FLIGHT_PROBE, w = FP.world();
  if (!PR.geoPending || !PR.geoPending()) throw new Error('no town geometry waiting (?town=1 did not defer it)');
  const b = PR.geoBox(), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, cg = FP.sim().cgPos();
  let dx = cg[0] - cx, dz = cg[2] - cz; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
  let lo = 0, hi = 40000; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (PR.geoDist(cx + dx * m, cz + dz * m) < DIST) lo = m; else hi = m; }
  const x = cx + dx * hi, z = cz + dz * hi;
  await FP.place({ at: [x, w.terrainH(x, z) + 150, z], zeroV: true });
  let f = 0, sawOut = false, rebuilt = false, rebuildAt = -1, outAtRebuild = null;
  for (; f < FRAMES && (PR.geoPending() || (name === 'NB' && !rebuilt && f <= AT)); f++) {
    await P.frames(1);
    const T = PR.townGeoW ? PR.townGeoW() : null;
    if (T && T.waits > 0) sawOut = true;
    if (!rebuilt && ((name === 'NA' && sawOut) || (name === 'NB' && f === AT))) { outAtRebuild = T; PR.rebuild(); rebuilt = true; rebuildAt = f; }
  }
  await P.frames(60);   // (the ground's refresh under the new chunks, and what the rebuild left)
  const hashes = [];
  W.WORLD.scene.traverse(m => {
    if (!m.isMesh || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
    if (!/road|pave|patch/i.test(m.name || '')) return;
    const p = m.geometry.attributes.position.array, ix = m.geometry.index ? m.geometry.index.array : null;
    let h = 2166136261;
    for (let i = 0; i < p.length; i++) h = Math.imul(h ^ Math.round(p[i] * 1000), 16777619);
    if (ix) for (let i = 0; i < ix.length; i++) h = Math.imul(h ^ ix[i], 16777619);
    hashes.push((m.name || '') + ':' + p.length + ':' + (h >>> 0).toString(16));
  });
  hashes.sort();
  let H = 2166136261; const all = hashes.join('|'); for (let i = 0; i < all.length; i++) H = Math.imul(H ^ all.charCodeAt(i), 16777619);
  const out = { side: name, frames: f, done: !PR.geoPending(), meshes: hashes.length, sig: (H >>> 0).toString(16), sawOut, rebuilt, rebuildAt, outAtRebuild,
                townGeoW: PR.townGeoW ? PR.townGeoW() : null, townGeo: PR.stats && PR.stats.townGeo ? PR.stats.townGeo : null };
  console.log('TOWNGEO ' + JSON.stringify(out));
  P.close(); process.exit(0);
}

if (SIDE) side(SIDE).catch(e => { console.log('TOWNGEO ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else {
  const res = {};
  for (const s of ['A', 'B', 'NA', 'NB']) {
    const at = s === 'NB' && res.NA && res.NA.rebuildAt >= 0 ? res.NA.rebuildAt : -1;
    const r = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--side', s, '--dist', String(DIST), '--frames', String(FRAMES), '--at', String(at)], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const line = (r.stdout || '').split('\n').find(l => l.startsWith('TOWNGEO '));
    res[s] = line ? JSON.parse(line.slice(8)) : { side: s, error: 'no result line', exit: r.status, tail: (r.stderr || '').slice(-2000) };
    console.log(s + ': ' + JSON.stringify(res[s]));
  }
  const A = res.A, B = res.B, N = res.NA, NB = res.NB, rows = [];
  const row = (ok, t) => { rows.push((ok ? '  ok   ' : '  FAIL ') + t); return !!ok; };
  let pass = !A.error && !B.error && !N.error && !NB.error;
  if (pass) {
    const TA = A.townGeoW || {}, TB = B.townGeoW || {}, TN = N.townGeoW || {};
    pass = row(A.done && B.done && N.done && NB.done, 'the town\'s geometry came in on every run (frames A ' + A.frames + ', B ' + B.frames + ', NA ' + N.frames + ', NB ' + NB.frames + ')') && pass;
    pass = row(A.sig === B.sig && A.meshes === B.meshes, 'the same ground and roads from the worker as built here: A ' + A.sig + ' (' + A.meshes + ' meshes) / B ' + B.sig + ' (' + B.meshes + ')') && pass;
    pass = row(TA.on && TA.roads > 0 && TA.patch > 0 && TA.waits > 0 && TA.why === 'asked', 'A asked the worker: ' + JSON.stringify(TA)) && pass;
    pass = row(!TB.on && !TB.roads && !TB.patch, 'B (?towngeow=0) asked nothing: ' + JSON.stringify(TB)) && pass;
    const O1 = N.outAtRebuild || {};
    pass = row(N.rebuilt && O1.waits > 0 && NB.rebuilt && N.rebuildAt === NB.rebuildAt && N.sig === NB.sig && N.meshes === NB.meshes,
      'NEG: a rebuild at frame ' + N.rebuildAt + ' with the worker holding answers (waits ' + O1.waits + ') - the town stands as the same rebuild without the worker makes it: ' + N.sig + ' (' + N.meshes + ') / ' + NB.sig + ' (' + NB.meshes + '); after: ' + JSON.stringify(TN)) && pass;
    row(true, 'where the town came in (eye from its box, m): A ' + (A.townGeo && A.townGeo.eyeD) + ' / B ' + (B.townGeo && B.townGeo.eyeD) + ' (the eye held at ' + DIST + ' m: the 1060 A/B measures it flying)');
  } else rows.push('  FAIL a run did not finish: ' + (A.error || B.error || N.error || NB.error));
  console.log(rows.join('\n'));
  console.log('TOWNGEO AB: ' + (pass ? 'PASS' : 'FAIL'));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ res, rows, pass }, null, 1));
  process.exit(pass ? 0 : 1);
}
