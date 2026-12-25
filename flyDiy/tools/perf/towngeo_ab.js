#!/usr/bin/env node
// towngeo_ab.js - WS-632 (3)'s PROOF: THE TOWN'S LATER GROUND AND ROADS FROM THE HOUSE WORKER ARE THE ONES BUILT HERE
//
//   node tools/perf/towngeo_ab.js [--out f.json] [--par 3]   (the six runs, --par at a time, each in its own process)
//   node tools/perf/towngeo_ab.js --side A|B|NA|NB|GA|GB      (one run; one JSON line)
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
//   GA = A, and A GROUND-ONLY EDIT (a 'raise' of 3 m over the first town road's first 80 m, the road itself unchanged, then
//        the editor's whole rebuild) the moment the worker's answer for that road is IN BUT NOT YET TAKEN (townGeoW().held);
//   GB = B, the same edit at the first look after the town's build began - A0's row: the road's spec, and so its key, is the
//        same before and after a ground edit, so only the epoch keeps the old-ground answer out; GA = GB (fails on dbf65058bd)
// Each run hashes every mesh of the scene whose name says road / pave / patch (its positions to 1 mm, its index), the
// hashes sorted (order-free). PASS: A = B, NA = NB and GA = GB; A asked the worker and took at least one answer; NA had answers out
// at its rebuild; B asked nothing.
'use strict';
const { spawn } = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null), PAR = +opt('par', 3);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  const P = await openPage({ quiet: true, query: '?town=1' + (name === 'B' || name === 'NB' || name === 'GB' ? '&towngeow=0' : '') });
  const W = P.win, NEG = name === 'NA' || name === 'NB', GED = name === 'GA' || name === 'GB';
  let started = false, rebuilt = false, outAtRebuild = null, looks = 0, PR = null, road = null, edit = null;
  const groundEdit = () => {   // a raise under the first town road's start: the ground moves, the road's spec does not
    const R0 = PR.record(), pre = (W.FLYDIY_TOWN && W.FLYDIY_TOWN.off) || ['mk_'];
    const rd = (R0.layers.roads || []).find(q => q && typeof q.id === 'string' && pre.some(p => q.id.startsWith(p)) && q.ribbon !== false && q.pts && q.pts.length >= 2);
    if (!rd) return null;
    const a = rd.pts[0], b = rd.pts[1], ux = b[0] - a[0], uz = b[1] - a[1], L = Math.hypot(ux, uz) || 1, h = 40;
    const cx = a[0] + ux / L * Math.min(h, L / 2), cz = a[1] + uz / L * Math.min(h, L / 2);
    const R1 = JSON.parse(JSON.stringify(R0));
    R1.layers.terrain.push({ id: 'ws632_proof_raise', kind: 'raise', dh: 3, falloff: 8, poly: [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]] });
    return { rd: rd.id, R1, at: [cx, cz] };
  };
  const watch = () => {   // (called inside every wait's condition: the page's clock stops at each call)
    looks++;
    PR = PR || (W.WORLD && W.WORLD.premises) || null; if (!PR || !PR.townGeoW) return;
    const T = PR.townGeoW();
    if (!started && T.why !== null) started = true;
    if (NEG && started && !rebuilt) { outAtRebuild = T; PR.rebuild(); rebuilt = true; }
    if (GED && started && !rebuilt) {
      if (!edit) { edit = groundEdit(); if (!edit) { rebuilt = true; edit = { none: true }; return; } road = 'road:' + edit.rd; }
      if (name === 'GB' || (T.held || []).indexOf(road) >= 0) { outAtRebuild = T; PR.setRecord(edit.R1); PR.rebuild(null); rebuilt = true; }
    }
  };
  const townIn = () => started && PR && !PR.geoPending() && (!(NEG || GED) || rebuilt);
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
  const out = { side: name, looks: f, started, done: !!(PR && !PR.geoPending()), meshes: hashes.length, sig: (H >>> 0).toString(16), rebuilt, outAtRebuild, edit: edit ? { road: edit.rd, at: edit.at, none: !!edit.none } : null,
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
  const Q = ['A', 'B', 'NA', 'NB', 'GA', 'GB'];
  await Promise.all(Array.from({ length: Math.max(1, PAR) }, async () => { while (Q.length) await one(Q.shift()); }));
  const A = res.A, B = res.B, N = res.NA, NB = res.NB, GA = res.GA, GB = res.GB, rows = [];
  const row = (ok, t) => { rows.push((ok ? '  ok   ' : '  FAIL ') + t); return !!ok; };
  let pass = !A.error && !B.error && !N.error && !NB.error && !GA.error && !GB.error;
  if (pass) {
    const TA = A.townGeoW || {}, TB = B.townGeoW || {}, TN = N.townGeoW || {};
    pass = row(A.started && B.started && N.started && NB.started && A.done && B.done && N.done && NB.done, 'the town\'s later build ran and came in on every run (looks A ' + A.looks + ', B ' + B.looks + ', NA ' + N.looks + ', NB ' + NB.looks + ')') && pass;
    pass = row(A.sig === B.sig && A.meshes === B.meshes, 'the same ground and roads from the worker as built here: A ' + A.sig + ' (' + A.meshes + ' meshes) / B ' + B.sig + ' (' + B.meshes + ')') && pass;
    pass = row(TA.on && TA.roads > 0 && TA.patch > 0 && TA.why === 'asked' && TA.lagged < TA.roads + TA.polys + TA.patch, 'A asked the worker and took its answers (lagged = built here after ' + TA.lagMs + ' ms): ' + JSON.stringify(TA)) && pass;
    pass = row(!TB.on && !TB.roads && !TB.patch, 'B (?towngeow=0) asked nothing: ' + JSON.stringify(TB)) && pass;
    const O1 = N.outAtRebuild || {};
    pass = row(N.rebuilt && O1.why === 'asked' && O1.roads > 0 && NB.rebuilt && N.sig === NB.sig && N.meshes === NB.meshes,
      'NEG: a rebuild with the worker holding the town\'s answers (asked ' + O1.roads + ' roads, ' + O1.polys + ' polygons, ' + O1.patch + ' patch points) - the town stands as the same rebuild without the worker makes it: ' + N.sig + ' (' + N.meshes + ') / ' + NB.sig + ' (' + NB.meshes + '); stale dropped ' + TN.stale + '; after: ' + JSON.stringify(TN)) && pass;
    const O2 = GA.outAtRebuild || {}, TGa = GA.townGeoW || {};
    pass = row(GA.rebuilt && GA.edit && !GA.edit.none && (O2.held || []).indexOf('road:' + GA.edit.road) >= 0 && GB.rebuilt && GB.edit && GA.edit.road === GB.edit.road && GA.sig === GB.sig && GA.meshes === GB.meshes,
      'NEG (A0): a ground-only edit under town road ' + (GA.edit && GA.edit.road) + ' while the worker\'s answer for it is in but not taken (held ' + (O2.held || []).length + ') - the road stands on the new ground as without the worker: ' + GA.sig + ' (' + GA.meshes + ') / ' + GB.sig + ' (' + GB.meshes + '); stale dropped ' + TGa.stale) && pass;
    row(true, 'where the town came in (eye from its box, m): A ' + (A.townGeo && A.townGeo.eyeD) + ' / B ' + (B.townGeo && B.townGeo.eyeD));
  } else rows.push('  FAIL a run did not finish: ' + (A.error || B.error || N.error || NB.error || GA.error || GB.error));
  console.log(rows.join('\n'));
  console.log('TOWNGEO AB: ' + (pass ? 'PASS' : 'FAIL'));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ res, rows, pass }, null, 1));
  process.exit(pass ? 0 : 1);
})();
