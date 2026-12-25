#!/usr/bin/env node
// patchcook_ab.js - WS-629 (PATCH-COOK)'s PROOF: THE PATCH DRAWN FROM THE COOKED HEIGHTS IS TODAY'S WITHIN 0.5 cm, EXACT AT
// THE EDGES, AND AN EDITED CELL IS NEVER READ
//
//   node tools/perf/patchcook_ab.js [--out f.json]          (A and B, each in its own process, at once)
//   node tools/perf/patchcook_ab.js --side A|B              (one run; one JSON line)
//
// The page itself (tools/_page_node.js), the default boot (the town off), rolled out and paused:
//   A = ?patchcook=1 (the house worker reads src/core/patch_packs.json's cells - tools/patch_cook.js must have run)
//   B = the default (every height computed)
// Each run dumps every 'premises:patch' mesh's world positions. Rows:
//   - A's worker read the cook (cells > 0, refused 0, used > 0) and B's did not
//   - the same patch (meshes, vertices); the worst |dy| <= 0.005 m (A0: the drawn ground within 0.5 cm)
//   - every vertex that moved is off the pavement band (premises.pavedAt(x, z, sideR1) null) and off the shore (water more
//     than 2 m under it): A0's strip, road and shore edges stay exact (the worst |dy| there is printed: 0)
//   - NEG (A0: an edited world never reads old heights): on A's page, world.patchCookKey of every cooked cell is the
//     manifest's; a 3 m raise put into the record under one cell (and the whole rebuild) moves THAT cell's key, and no key
//     of a cell 1 km away - the key the worker compares before it reads a cell
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SIDE = opt('side', null), OUT = opt('out', null);

async function side(name) {
  const { openPage } = require('../_page_node.js');
  // the house worker on both sides (GATE PATCHWORKER's door): the patch is the worker's on A and B, the cook read only on A
  const os = require('os');
  const P = await openPage({ quiet: true, query: '?patchw=1&roadw=1' + (name === 'A' ? '&patchcook=1' : ''), workers: /house_worker\.js/,
    idb: fs.mkdtempSync(path.join(os.tmpdir(), 'pc-idb-')), workerWaitMs: 900000 });
  const W = P.win;
  // (ws629-2's NO VERDICT: the worker posts its stats after each stage and the page keeps only the LAST post - a later
  // stage's (the roads') has no patchCook, so the end read null. The cook's stats are caught as they pass, from the first frame)
  const seen = { pc: null, posts: 0 };
  const watch = () => { const s = W.HOUSE_WORKER && W.HOUSE_WORKER.stats ? W.HOUSE_WORKER.stats() : null; if (s && s.patchCook) { seen.pc = s.patchCook; seen.posts++; } return true; };
  await P.until(() => watch() && W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click();
  await P.until(() => watch() && W.BOOT.state === 'gone' && W.BOOT.set === 'rollout', 900000);
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  await P.frames(30);
  const PR = W.WORLD.premises, world = W.FLIGHT_PROBE.world();
  const pos = [];
  W.WORLD.scene.updateMatrixWorld(true);
  W.WORLD.scene.traverse(m => {
    if (!m.isMesh || m.name !== 'premises:patch' || !m.geometry || !m.geometry.attributes.position) return;
    const a = m.geometry.attributes.position.array, e = m.matrixWorld.elements;
    const f = new Float64Array(a.length);
    for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2];
      f[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; f[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; f[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    pos.push(Array.from(f));
  });
  watch(); const hw = (W.HOUSE_WORKER && W.HOUSE_WORKER.stats()) || {};   // (house_worker.js: the worker's last stats; patchCook as caught by watch)
  const out = { side: name, meshes: pos.length, verts: pos.reduce((s, p) => s + p.length / 3, 0), patchCook: hw.patchCook || seen.pc || null, pcSeen: seen.posts, patchw: W.FLYDIY_PATCHW ? Object.assign({}, W.FLYDIY_PATCHW) : null };
  if (name === 'A') {
    const M = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'core', 'patch_packs.json'), 'utf8'));
    const pi = M.islands.find(w => w.id === ((world.island && world.island.id) || 'jolene'));
    const KP = { PCH: pi.PCH, RES: pi.RES, n: pi.n, wear: world.wearScales ? world.wearScales() : null };
    const cells = pi.cells.filter(c => !c.in || c.in.indexOf('default') >= 0);
    const before = cells.map(c => world.patchCookKey(c.c[0], c.c[1], KP));
    out.keysMatch = before.filter((k, i) => k === cells[i].key).length; out.keysN = cells.length;
    // the edit: a raise under the middle of the first cell's chunks
    const c0 = cells[Math.floor(cells.length / 2)], R0 = typeof PR.record === 'function' ? PR.record() : PR.record, F = world.premises.overlay.frame;
    const wx = (c0.c[0] + 0.5) * 256, wz = (c0.c[1] + 0.5) * 256, L = F.toLocal(wx, wz), h = 30;
    const far = cells.find(c => Math.hypot(c.c[0] - c0.c[0], c.c[1] - c0.c[1]) * 256 > 1000);
    const R1 = JSON.parse(JSON.stringify(R0));
    R1.layers.terrain.push({ id: 'ws629_proof_raise', kind: 'raise', dh: 3, falloff: 8, poly: [[L[0] - h, L[1] - h], [L[0] + h, L[1] - h], [L[0] + h, L[1] + h], [L[0] - h, L[1] + h]] });
    PR.setRecord(R1); PR.rebuild(null); await P.frames(5);
    out.neg = { cell: c0.c, moved: world.patchCookKey(c0.c[0], c0.c[1], KP) !== before[cells.indexOf(c0)],
                far: far ? far.c : null, farSame: far ? world.patchCookKey(far.c[0], far.c[1], KP) === before[cells.indexOf(far)] : null };
    PR.setRecord(R0); PR.rebuild(null); await P.frames(5);
  }
  const file = path.join(require('os').tmpdir(), 'patchcook_' + name + '_' + process.pid + '.json');
  fs.writeFileSync(file, JSON.stringify(pos));
  out.file = file;
  // the edge and shore tests of A's moved vertices need a page: B answers them for A's file after both ran (--edges)
  console.log('PATCHCOOK ' + JSON.stringify(out));
  if (name === 'B' && process.env.PC_EDGES) {
    const A = JSON.parse(fs.readFileSync(process.env.PC_EDGES, 'utf8')), sideR1 = PR.tuck.sideR1;
    let worst = 0, worstEdge = 0, moved = 0, onEdge = 0, onShore = 0, same = A.length === pos.length;
    for (let m = 0; same && m < pos.length; m++) { const a = A[m], b = pos[m]; if (a.length !== b.length) { same = false; break; }
      for (let i = 0; i < b.length; i += 3) { const dy = Math.abs(a[i + 1] - b[i + 1]); if (dy > worst) worst = dy;
        if (dy > 1e-9) { moved++; const x = b[i], z = b[i + 2];
          const e = PR.pavedAt(x, z, sideR1), wv = world.waterHBuild ? world.waterHBuild(x, z) : -Infinity, gg = world.terrainHBuild(x, z);
          if (e) { onEdge++; if (dy > worstEdge) worstEdge = dy; } else if (wv > gg - 2) { onShore++; if (dy > worstEdge) worstEdge = dy; } } } }
    console.log('PATCHCOOK_EDGES ' + JSON.stringify({ same, worst, moved, onEdge, onShore, worstEdge }));
  }
  P.close(); process.exit(0);
}

const run = (sd, env) => new Promise(done => {
  const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--side', sd], { stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, env || {}) });
  let so = '', se = ''; c.stdout.on('data', d => so += d); c.stderr.on('data', d => { se += d; if (se.length > 200000) se = se.slice(-100000); });
  c.on('close', code => done({ so, se: se.slice(-2000), code }));
});
const line = (so, tag) => { const l = so.split('\n').find(x => x.startsWith(tag + ' ')); return l ? JSON.parse(l.slice(tag.length + 1)) : null; };

if (SIDE) side(SIDE).catch(e => { console.log('PATCHCOOK ' + JSON.stringify({ side: SIDE, error: String(e && e.stack || e) })); process.exit(1); });
else (async () => {
  const ra = await run('A');
  const A = line(ra.so, 'PATCHCOOK') || { error: 'no line', tail: ra.se };
  console.log('A: ' + JSON.stringify(A));
  const rb = await run('B', A.file ? { PC_EDGES: A.file } : {});
  const B = line(rb.so, 'PATCHCOOK') || { error: 'no line', tail: rb.se }, E = line(rb.so, 'PATCHCOOK_EDGES');
  console.log('B: ' + JSON.stringify(B)); console.log('edges: ' + JSON.stringify(E));
  const rows = [], row = (ok, t) => { rows.push((ok ? '  ok   ' : '  FAIL ') + t); return !!ok; };
  let pass = !A.error && !B.error && !!E;
  // A0's GUARDS: the worker made the patch on both sides and A read the cook - else the rows compare nothing: NO VERDICT
  const guards = [], guard = (ok, t) => { guards.push((ok ? '  ok   ' : '  OFF  ') + t); return !!ok; };
  let valid = pass;
  if (pass) {
    for (const r of [A, B]) { const w = r.patchw || {}; valid = guard(w.on === true && w.why === 'asked' && w.used > 0, r.side + ': the patch from the worker (on ' + w.on + ', why ' + w.why + ', asked ' + w.asked + ', used ' + w.used + ')') && valid; }
    const PA = A.patchCook || {}; valid = guard(PA.cells > 0 && PA.used > 0, 'A read cooked heights (cells ' + PA.cells + ', used ' + PA.used + ', exact ' + PA.exact + ')') && valid;
    valid = guard(!B.patchCook || !B.patchCook.cells, 'B read none (' + JSON.stringify(B.patchCook) + ')') && valid;
  }
  console.log('guards:\n' + guards.join('\n'));
  if (pass) {
    const PA = A.patchCook || {};
    pass = row(PA.cells > 0 && PA.refused === 0 && PA.used > 0 && !B.patchCook, 'A read the cook (' + JSON.stringify(PA) + '); B did not') && pass;
    pass = row(E.same && A.meshes === B.meshes && A.verts === B.verts, 'the same patch: ' + A.meshes + ' meshes, ' + A.verts + ' vertices / ' + B.meshes + ', ' + B.verts) && pass;
    pass = row(E.worst <= 0.005 + 1e-9, 'the drawn ground within 0.5 cm of today\'s: worst |dy| ' + (E.worst * 100).toFixed(3) + ' cm over ' + E.moved + ' moved vertices') && pass;
    pass = row(E.onEdge === 0 && E.onShore === 0, 'strip, road and shore edges exact: moved there ' + E.onEdge + ' (pavement) / ' + E.onShore + ' (shore), worst there ' + (E.worstEdge * 100).toFixed(3) + ' cm') && pass;
    pass = row(A.keysMatch === A.keysN && A.neg && A.neg.moved && A.neg.farSame === true, 'NEG: every cooked cell\'s key is its world\'s (' + A.keysMatch + '/' + A.keysN + '); a 3 m raise under cell ' + JSON.stringify(A.neg && A.neg.cell) + ' moves its key, cell ' + JSON.stringify(A.neg && A.neg.far) + ' 1 km off keeps its own') && pass;
  } else rows.push('  FAIL a run did not finish: ' + (A.error || B.error || 'no edge line') + ' ' + (A.tail || B.tail || ''));
  console.log(rows.join('\n'));
  const verdict = !valid ? 'NO VERDICT (a guard is off)' : pass ? 'PASS' : 'FAIL';
  console.log('PATCHCOOK AB: ' + verdict);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ A, B, E, guards, rows, pass: valid && pass, verdict }, null, 1));
  try { if (A.file) fs.unlinkSync(A.file); if (B.file) fs.unlinkSync(B.file); } catch (e) {}
  process.exit(!valid ? 2 : pass ? 0 : 1);
})();
