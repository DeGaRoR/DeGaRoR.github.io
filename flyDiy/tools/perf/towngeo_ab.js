#!/usr/bin/env node
// towngeo_ab.js - WS-632 (3)'s PROOF: THE TOWN'S LATER GROUND AND ROADS FROM THE HOUSE WORKER ARE THE ONES BUILT HERE
//
//   node tools/perf/towngeo_ab.js [--out f.json]     (the four runs at once, each in its own process)
//   node tools/perf/towngeo_ab.js --side A|B|NA|NB   (one run; one JSON line)
//
// The page itself (tools/_page_node.js: dev.html's scripts, the real three on a recording GL, the house worker on its own
// thread, the virtual clock), ?town=1 (Metlakatla on: its ground and roads wait for the eye, G2063). The default home is
// ~6.9 km from the town's box, inside render_world's 7 km reach: the town's later build starts at the reveal by itself
// (as on the 1060's lowHOME, eyeD 6940). Every run is watched from its first frame (inside each wait's condition), the
// plane rolled out only if the town is not in yet, and held until the town's geometry is in (premises.geoPending() false).
//   A = the default (the town's roads, polygons and patch fields asked of the worker - WS-632 (3))
//   B = ?towngeow=0 (all of it built here, as before)
//   NA = A, and A REBUILD (premises.rebuild(), what an edit runs) at the first look after the town's build began: the
//        worker holds every answer then (an answer comes back between tasks, never inside the frame that asked)
//   NB = B, the same rebuild at the same point - A0's condition 2: an answer asked before the rebuild is never taken, so
//        NA's town is NB's (a rebuild near home builds the town whole: NA is held to NB, not to B)
// Each run hashes every mesh of the scene whose name says road / pave / patch (its positions to 1 mm, its index), the
// hashes sorted (order-free). PASS: A = B and NA = NB; A asked the worker and took at least one answer; NA had answers out
// at its rebuild; B asked nothing.
'use strict';
const { spawn } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, query: '?town=1' + (name === 'B' || name === 'NB' ? '&towngeow=0' : '') });
  const W = P.win, NEG = name === 'NA' || name === 'NB';
  let started = false, rebuilt = false, outAtRebuild = null, looks = 0, PR = null;
  const watch = () => {   // (called inside every wait's condition: the page's clock stops at each call)
    looks++;
    PR = PR || (W.WORLD && W.WORLD.premises) || null; if (!PR || !PR.townGeoW) return;
    const T = PR.townGeoW();
    if (!started && T.why !== null) started = true;
    if (NEG && started && !rebuilt) { outAtRebuild = T; PR.rebuild(); rebuilt = true; }
  };
  const townIn = () => started && PR && !PR.geoPending() && (!NEG || rebuilt);
  await P.until(() => (watch(), W.BOOT && W.BOOT.state === 'gone'), 600000);
  if (!townIn()) {
    W.document.getElementById('bGo').click();
    await P.until(() => (watch(), townIn() || (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout')), 900000);
    const bP = W.document.getElementById('bPause'); if (bP && !townIn()) bP.click();
  }
  await P.until(() => (watch(), townIn()), 3600000);
  const f = looks;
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
  const out = { side: name, looks: f, started, done: !!(PR && !PR.geoPending()), meshes: hashes.length, sig: (H >>> 0).toString(16), rebuilt, outAtRebuild,
                townGeoW: PR.townGeoW ? PR.townGeoW() : null, townGeo: PR.stats && PR.stats.townGeo ? PR.stats.townGeo : null };
  console.log('TOWNGEO ' + JSON.stringify(out));
  P.close(); process.exit(0);
}

if (SIDE) side(SIDE).catch(e => { console.log('TOWNGEO ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else (async () => {
  const res = {};
  const one = sd => new Promise(done => {
    const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--side', sd], { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = ''; c.stdout.on('data', d => so += d); c.stderr.on('data', d => { se += d; if (se.length > 200000) se = se.slice(-100000); });
    c.on('close', code => { const line = so.split('\n').find(l => l.startsWith('TOWNGEO '));
      res[sd] = line ? JSON.parse(line.slice(8)) : { side: sd, error: 'no result line', exit: code, tail: se.slice(-2000) };
      console.log(sd + ': ' + JSON.stringify(res[sd])); done(); });
  });
  await Promise.all(['A', 'B', 'NA', 'NB'].map(one));
  const A = res.A, B = res.B, N = res.NA, NB = res.NB, rows = [];
  const row = (ok, t) => { rows.push((ok ? '  ok   ' : '  FAIL ') + t); return !!ok; };
  let pass = !A.error && !B.error && !N.error && !NB.error;
  if (pass) {
    const TA = A.townGeoW || {}, TB = B.townGeoW || {}, TN = N.townGeoW || {};
    pass = row(A.started && B.started && N.started && NB.started && A.done && B.done && N.done && NB.done, 'the town\'s later build ran and came in on every run (looks A ' + A.looks + ', B ' + B.looks + ', NA ' + N.looks + ', NB ' + NB.looks + ')') && pass;
    pass = row(A.sig === B.sig && A.meshes === B.meshes, 'the same ground and roads from the worker as built here: A ' + A.sig + ' (' + A.meshes + ' meshes) / B ' + B.sig + ' (' + B.meshes + ')') && pass;
    pass = row(TA.on && TA.roads > 0 && TA.patch > 0 && TA.why === 'asked' && TA.lagged < TA.roads + TA.polys + TA.patch, 'A asked the worker and took its answers (lagged = built here after ' + TA.lagMs + ' ms): ' + JSON.stringify(TA)) && pass;
    pass = row(!TB.on && !TB.roads && !TB.patch, 'B (?towngeow=0) asked nothing: ' + JSON.stringify(TB)) && pass;
    const O1 = N.outAtRebuild || {};
    pass = row(N.rebuilt && O1.why === 'asked' && O1.roads > 0 && NB.rebuilt && N.sig === NB.sig && N.meshes === NB.meshes,
      'NEG: a rebuild with the worker holding the town\'s answers (asked ' + O1.roads + ' roads, ' + O1.polys + ' polygons, ' + O1.patch + ' patch points) - the town stands as the same rebuild without the worker makes it: ' + N.sig + ' (' + N.meshes + ') / ' + NB.sig + ' (' + NB.meshes + '); stale dropped ' + TN.stale + '; after: ' + JSON.stringify(TN)) && pass;
    row(true, 'where the town came in (eye from its box, m): A ' + (A.townGeo && A.townGeo.eyeD) + ' / B ' + (B.townGeo && B.townGeo.eyeD));
  } else rows.push('  FAIL a run did not finish: ' + (A.error || B.error || N.error || NB.error));
  console.log(rows.join('\n'));
  console.log('TOWNGEO AB: ' + (pass ? 'PASS' : 'FAIL'));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ res, rows, pass }, null, 1));
  process.exit(pass ? 0 : 1);
})();
